import { smallImage } from "@/lib/small-image";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Boxes, LoaderCircle, PackageCheck, PackageX, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { localCurrentSession } from "@/lib/local-auth-api.functions";
import { listRecentQuotes } from "@/lib/local-dashboard.functions";
import { listLocalAdminProducts } from "@/lib/local-products.functions";
import { quoteStatusClass, quoteStatusNames } from "@/lib/quote-status";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Dashboard – Manoj Enterprises Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: DashboardPage,
});

const dateTime = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });

function DashboardPage() {
  const { data: me } = useQuery({
    queryKey: ["admin-me"],
    queryFn: () => localCurrentSession(),
    gcTime: 0,
  });
  const isAdmin = me?.role === "admin";
  const products = useQuery({
    queryKey: ["admin-products"],
    queryFn: () => listLocalAdminProducts(),
  });
  const quotes = useQuery({
    queryKey: ["admin-quotes"],
    queryFn: () => listRecentQuotes(),
    enabled: isAdmin,
    gcTime: 0,
  });
  const all = products.data ?? [];
  const outOfStock = all.filter((p) => p.stock <= 0);
  const totals = [
    { label: "Total products", value: all.length, icon: Boxes },
    { label: "In stock", value: all.length - outOfStock.length, icon: PackageCheck },
    { label: "Out of stock", value: outOfStock.length, icon: PackageX },
    { label: "Featured", value: all.filter((p) => p.featured).length, icon: Star },
  ];

  return (
    <main className="container-x space-y-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <Button asChild className="bg-accent text-accent-foreground hover:bg-accent/90">
          <Link to="/admin-products">
            Go to products <ArrowRight />
          </Link>
        </Button>
      </div>
      {products.isLoading && (
        <LoaderCircle className="animate-spin text-accent" aria-label="Loading products" />
      )}
      {products.error && (
        <p role="alert" className="text-destructive">
          Products could not be loaded. Please refresh the page.
        </p>
      )}
      {products.data && (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {totals.map(({ label, value, icon: Icon }) => (
            <div key={label} className="rounded-lg border border-border bg-card p-5">
              <Icon className="h-5 w-5 text-accent" />
              <p className="mt-3 text-3xl font-bold">{value}</p>
              <p className="text-sm text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
      )}
      <div className={`grid items-start gap-6 ${isAdmin ? "xl:grid-cols-[3fr_2fr]" : ""}`}>
        {isAdmin && (
          <section className="rounded-lg border border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
              <h2 className="font-bold">Recent quote requests</h2>
              <Link to="/admin-quotes" className="text-sm font-semibold hover:text-accent">
                View all {quotes.data?.total}
              </Link>
            </div>
            {quotes.isLoading && <p className="p-5 text-sm text-muted-foreground">Loading…</p>}
            {quotes.error && (
              <p role="alert" className="p-5 text-sm text-destructive">
                Quote requests could not be loaded.
              </p>
            )}
            {quotes.data?.quotes.length === 0 && (
              <p className="p-5 text-sm text-muted-foreground">No quote requests yet.</p>
            )}
            <div className="divide-y divide-border">
              {quotes.data?.quotes.map((quote) => (
                <details key={quote.id} className="p-5">
                  <summary className="cursor-pointer text-sm">
                    <span className="font-semibold">{quote.name}</span>
                    {quote.company && ` · ${quote.company}`}
                    <span
                      className={`ml-2 inline-block rounded px-2 py-0.5 text-xs font-semibold ${quoteStatusClass[quote.status]}`}
                    >
                      {quoteStatusNames[quote.status]}
                    </span>
                    <span className="mt-1 block text-muted-foreground">
                      {dateTime(quote.createdAt)} · {quote.lines.length}{" "}
                      {quote.lines.length === 1 ? "product" : "products"}
                    </span>
                  </summary>
                  <div className="mt-4 space-y-3 text-sm">
                    <p className="flex flex-wrap gap-x-4 gap-y-1 font-semibold">
                      {quote.mobile && (
                        <a className="hover:text-accent" href={`tel:${quote.mobile}`}>
                          {quote.mobile}
                        </a>
                      )}
                      {quote.email && (
                        <a className="break-all hover:text-accent" href={`mailto:${quote.email}`}>
                          {quote.email}
                        </a>
                      )}
                    </p>
                    <ul className="list-disc space-y-1 pl-5">
                      {quote.lines.map((line, index) => (
                        <li key={index}>
                          {line.name} × {line.quantity}
                          {line.needsPrice && (
                            <span className="ml-2 bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                              Needs price
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                    {quote.notes && <p className="text-muted-foreground">Notes: {quote.notes}</p>}
                  </div>
                </details>
              ))}
            </div>
          </section>
        )}
        <section className="rounded-lg border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
            <h2 className="font-bold">Out of stock</h2>
            <Link
              to="/admin-products"
              search={{ stock: "out-of-stock" }}
              className="text-sm font-semibold hover:text-accent"
            >
              View all {outOfStock.length}
            </Link>
          </div>
          <div className="divide-y divide-border">
            {outOfStock.slice(0, 8).map((product) => (
              <div key={product.id} className="flex items-center gap-3 p-4">
                <img
                  src={smallImage(product.images[0])}
                  alt=""
                  className="h-10 w-10 object-contain"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{product.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{product.sku}</p>
                </div>
              </div>
            ))}
            {products.data && outOfStock.length === 0 && (
              <p className="p-5 text-sm text-muted-foreground">Everything is in stock.</p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
