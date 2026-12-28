import { createFileRoute } from "@tanstack/react-router";
import { CatalogueManager } from "@/components/admin/CatalogueManager";

export const Route = createFileRoute("/_authenticated/admin-products")({
  validateSearch: (s: Record<string, unknown>): { stock?: "out-of-stock" | undefined } => ({
    stock: s["stock"] === "out-of-stock" ? "out-of-stock" : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Products – Manoj Enterprises Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: function ProductsPage() {
    const { stock = "all" } = Route.useSearch();
    return <CatalogueManager key={stock} view="products" initialStock={stock} />;
  },
});
