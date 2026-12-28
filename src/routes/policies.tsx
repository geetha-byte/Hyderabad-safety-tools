import { createFileRoute, Link } from "@tanstack/react-router";
import { ProductDescription } from "@/components/site/ProductDescription";
import { listSitePolicies } from "@/lib/local-policies.functions";
import { policies, policyDate, policyKeys, type PolicyKey } from "@/lib/policies";

export const Route = createFileRoute("/policies")({
  validateSearch: (s: Record<string, unknown>): { p?: PolicyKey | undefined } => {
    const v = s["p"];
    return { p: v === "privacy" || v === "terms" || v === "shipping" ? v : undefined };
  },
  loader: () => listSitePolicies(),
  head: () => ({
    meta: [
      { title: "Policies – Manoj Enterprises" },
      { name: "description", content: "Shipping, returns, privacy and terms." },
      { property: "og:title", content: "Policies – Manoj Enterprises" },
      { property: "og:description", content: "Shipping, returns, privacy and terms." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: function PoliciesPage() {
    const { p = "shipping" } = Route.useSearch();
    const saved = Route.useLoaderData()[p];
    return (
      <div className="container-x max-w-3xl py-16">
        <div className="mb-8 flex flex-wrap gap-2">
          {policyKeys.map((k) => (
            <Link
              key={k}
              to="/policies"
              search={{ p: k }}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${k === p ? "bg-primary text-primary-foreground" : "bg-card"}`}
            >
              {policies[k].title}
            </Link>
          ))}
        </div>
        <h1 className="text-3xl font-extrabold">{policies[p].title}</h1>
        {saved && (
          <p className="mt-2 text-sm text-muted-foreground">
            Last updated: {policyDate(saved.updatedAt)}
          </p>
        )}
        <ProductDescription description={saved?.body ?? policies[p].body} />
      </div>
    );
  },
});
