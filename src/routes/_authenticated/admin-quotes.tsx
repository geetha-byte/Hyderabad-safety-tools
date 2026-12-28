import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, LoaderCircle, Mail, MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { listQuoteRequests, setQuoteStatus } from "@/lib/local-dashboard.functions";
import {
  quoteStatusClass,
  quoteStatuses,
  quoteStatusNames,
  type QuoteStatus,
} from "@/lib/quote-status";

export const Route = createFileRoute("/_authenticated/admin-quotes")({
  head: () => ({
    meta: [
      { title: "Quote requests – Manoj Enterprises Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: QuotesPage,
});

const dateTime = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });

// Indian mobile numbers only; anything else gets no WhatsApp button.
function whatsappNumber(mobile: string) {
  const digits = mobile.replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? `91${digits}` : null;
}

function QuotesPage() {
  const client = useQueryClient();
  const [status, setStatus] = useState<"all" | QuoteStatus>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState<string | null>(null);
  const { data, error, isLoading } = useQuery({
    queryKey: ["admin-quotes", "list", status, search, page],
    queryFn: () => listQuoteRequests({ data: { status, search, page } }),
    placeholderData: keepPreviousData,
    retry: false,
    gcTime: 0,
  });
  const total = Object.values(data?.counts ?? {}).reduce((sum, count) => sum + count, 0);

  async function changeStatus(id: string, next: QuoteStatus) {
    setSaving(id);
    try {
      await setQuoteStatus({ data: { id, status: next } });
      await client.invalidateQueries({ queryKey: ["admin-quotes"] });
      toast.success(`Marked as ${quoteStatusNames[next]}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change the status.");
    } finally {
      setSaving(null);
    }
  }

  return (
    <main className="container-x space-y-5 py-8">
      <div>
        <h1 className="text-2xl font-bold">Quote requests</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Requests sent from the Bulk Quote page. Newest first.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(["all", ...quoteStatuses] as const).map((value) => (
          <Button
            key={value}
            size="sm"
            variant={value === status ? "default" : "outline"}
            aria-pressed={value === status}
            onClick={() => {
              setStatus(value);
              setPage(1);
            }}
          >
            {value === "all" ? "All" : quoteStatusNames[value]}{" "}
            {data && `(${value === "all" ? total : (data.counts[value] ?? 0)})`}
          </Button>
        ))}
      </div>
      <input
        type="search"
        aria-label="Search quote requests"
        placeholder="Search name, company, phone or email..."
        maxLength={100}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
        className="w-full border border-border bg-card px-4 py-3 text-sm sm:max-w-md"
      />
      {isLoading && (
        <LoaderCircle className="animate-spin text-accent" aria-label="Loading quote requests" />
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error.message}
        </p>
      )}
      {data?.quotes.length === 0 && (
        <p className="rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">
          No quote requests found.
        </p>
      )}
      {data?.quotes.map((quote) => {
        const whatsapp = whatsappNumber(quote.mobile);
        return (
          <article key={quote.id} className="rounded-lg border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-bold">
                  {quote.name}
                  <span
                    className={`ml-2 inline-block rounded px-2 py-0.5 text-xs font-semibold ${quoteStatusClass[quote.status]}`}
                  >
                    {quoteStatusNames[quote.status]}
                  </span>
                </h2>
                {quote.company && <p className="text-sm">{quote.company}</p>}
                <p className="mt-1 text-sm text-muted-foreground">{dateTime(quote.createdAt)}</p>
              </div>
              <label className="text-sm">
                <span className="mr-2 text-muted-foreground">Status</span>
                <select
                  value={quote.status}
                  disabled={saving === quote.id}
                  onChange={(event) =>
                    void changeStatus(quote.id, event.target.value as QuoteStatus)
                  }
                  className="border border-border bg-background px-3 py-2"
                >
                  {quoteStatuses.map((value) => (
                    <option key={value} value={value}>
                      {quoteStatusNames[value]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {quote.mobile && (
                <Button asChild size="sm" variant="outline">
                  <a href={`tel:${quote.mobile}`}>
                    <Phone /> {quote.mobile}
                  </a>
                </Button>
              )}
              {whatsapp && (
                <Button asChild size="sm" variant="outline">
                  <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">
                    <MessageCircle /> WhatsApp
                  </a>
                </Button>
              )}
              {quote.email && (
                <Button asChild size="sm" variant="outline">
                  <a href={`mailto:${quote.email}`}>
                    <Mail /> {quote.email}
                  </a>
                </Button>
              )}
            </div>
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer font-semibold">
                {quote.lines.length} {quote.lines.length === 1 ? "product" : "products"}
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {quote.lines.map((line, index) => (
                  <li key={index}>
                    {line.name} × {line.quantity}
                    {line.sku && <span className="text-muted-foreground"> · {line.sku}</span>}
                    {line.needsPrice && (
                      <span className="ml-2 bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                        Needs price
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </details>
            {quote.deliveryAddress && (
              <p className="mt-3 whitespace-pre-line text-sm">
                Deliver to: {quote.deliveryAddress}
              </p>
            )}
            {quote.notes && (
              <p className="mt-3 whitespace-pre-line text-sm text-muted-foreground">
                Notes: {quote.notes}
              </p>
            )}
          </article>
        );
      })}
      {data && (page > 1 || data.hasNext) && (
        <div className="flex items-center justify-end gap-4">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous page"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </Button>
          <span className="text-sm">Page {page}</span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next page"
            disabled={!data.hasNext}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      )}
    </main>
  );
}
