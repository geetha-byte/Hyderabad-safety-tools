import { createServerFn } from "@tanstack/react-start";
import * as z from "zod";
import { localDb } from "./local-db.server";
import { requireLocalAdmin } from "./local-admin.server";
import { quoteStatuses, type QuoteStatus } from "./quote-status";

type QuoteLine = {
  name?: string;
  sku?: string;
  quantity?: number;
  unitPrice?: number;
  needsPrice?: boolean;
};

function toQuote(row: Record<string, unknown>) {
  const raw = row["items"];
  const items = (typeof raw === "string" ? JSON.parse(raw) : raw) as { lines?: QuoteLine[] } | null;
  const lines = Array.isArray(items?.lines) ? items.lines : [];
  const text = (key: string) => String(row[key] ?? "");
  return {
    id: text("id"),
    name: text("customer_name"),
    company: text("company_name"),
    email: text("email"),
    mobile: text("mobile"),
    notes: text("notes"),
    deliveryAddress: text("delivery_address"),
    status: text("status") as QuoteStatus,
    createdAt: new Date(row["created_at"] as Date).toISOString(),
    lines: lines.map((line) => ({
      name: String(line.name ?? ""),
      sku: String(line.sku ?? ""),
      quantity: Number(line.quantity ?? 0),
      needsPrice: line.needsPrice ?? !(Number(line.unitPrice) > 0),
    })),
  };
}

// Customer contact details: administrators only, in every function below.
export const listRecentQuotes = createServerFn({ method: "GET" }).handler(async () => {
  await requireLocalAdmin();
  const [rows, totals] = await Promise.all([
    localDb`SELECT * FROM public.quote_requests ORDER BY created_at DESC LIMIT 5`,
    localDb`SELECT count(*)::int AS total FROM public.quote_requests`,
  ]);
  return { total: (totals[0]?.["total"] ?? 0) as number, quotes: rows.map(toQuote) };
});

const listSchema = z.object({
  page: z.number().int().min(1).max(100000),
  status: z.enum(["all", ...quoteStatuses]),
  search: z.string().trim().max(100),
});

export const listQuoteRequests = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => listSchema.parse(input))
  .handler(async ({ data }) => {
    await requireLocalAdmin();
    const like = `%${data.search.replace(/[\\%_]/g, "\\$&")}%`;
    const rows = await localDb`
      SELECT * FROM public.quote_requests
      WHERE (${data.status} = 'all' OR status = ${data.status})
        AND (customer_name ILIKE ${like} OR coalesce(company_name, '') ILIKE ${like}
          OR coalesce(email, '') ILIKE ${like} OR coalesce(mobile, '') ILIKE ${like})
      ORDER BY created_at DESC, id
      LIMIT 21 OFFSET ${(data.page - 1) * 20}
    `;
    const counts = await localDb`
      SELECT status, count(*)::int AS total FROM public.quote_requests GROUP BY status
    `;
    return {
      hasNext: rows.length > 20,
      quotes: rows.slice(0, 20).map(toQuote),
      counts: Object.fromEntries(
        counts.map((row) => [row["status"] as string, row["total"] as number]),
      ),
    };
  });

const statusSchema = z.object({ id: z.string().uuid(), status: z.enum(quoteStatuses) });

export const setQuoteStatus = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => statusSchema.parse(input))
  .handler(async ({ data }) => {
    await requireLocalAdmin();
    const rows = await localDb`
      UPDATE public.quote_requests SET status = ${data.status}, updated_at = NOW()
      WHERE id = ${data.id} RETURNING id
    `;
    if (rows.length === 0) throw new Error("Quote request not found.");
    return { success: true };
  });
