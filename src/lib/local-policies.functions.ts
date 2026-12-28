import { createServerFn } from "@tanstack/react-start";
import * as z from "zod";
import { localDb } from "./local-db.server";
import { requireLocalAdmin } from "./local-admin.server";
import type { PolicyKey, SavedPolicies } from "./policies";

const saveSchema = z.object({
  key: z.enum(["shipping", "privacy", "terms"]),
  body: z
    .string()
    .max(100000, "This policy is too long.")
    .refine(
      (body) => body.replace(/<[^>]*>|&nbsp;/g, "").trim().length > 0,
      "Write the policy text first.",
    ),
});

async function readPolicies(): Promise<SavedPolicies> {
  const rows = await localDb`SELECT policy_key, body, updated_at FROM public.site_policies`;
  return Object.fromEntries(
    rows.map((row) => [
      row["policy_key"] as PolicyKey,
      { body: row["body"] as string, updatedAt: new Date(row["updated_at"]).toISOString() },
    ]),
  );
}

export const listSitePolicies = createServerFn({ method: "GET" }).handler(async () => {
  try {
    return await readPolicies();
  } catch (error) {
    console.error("Policies could not be loaded", error);
    return {} as SavedPolicies;
  }
});

export const listAdminPolicies = createServerFn({ method: "GET" }).handler(async () => {
  await requireLocalAdmin();
  return readPolicies();
});

export const saveSitePolicy = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => saveSchema.parse(input))
  .handler(async ({ data }) => {
    const actor = await requireLocalAdmin();
    await localDb`
      INSERT INTO public.site_policies (policy_key, body, updated_by)
      VALUES (${data.key}, ${data.body}, ${actor.userId})
      ON CONFLICT (policy_key) DO UPDATE
      SET body = EXCLUDED.body, updated_by = EXCLUDED.updated_by, updated_at = NOW()
    `;
    return { success: true };
  });
