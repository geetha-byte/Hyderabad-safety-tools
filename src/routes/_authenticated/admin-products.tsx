import { createFileRoute } from "@tanstack/react-router";
import { parseProductListSearch } from "@/lib/product-list";
import { CatalogueManager } from "@/components/admin/CatalogueManager";

export const Route = createFileRoute("/_authenticated/admin-products")({
  validateSearch: parseProductListSearch,
  head: () => ({
    meta: [
      { title: "Products – Manoj Enterprises Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: function ProductsPage() {
    const list = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
      <CatalogueManager
        view="products"
        list={list}
        onListChange={(change, options) =>
          void navigate({
            search: (previous) => ({ ...previous, ...change }),
            replace: options?.replace ?? false,
            resetScroll: false,
          })
        }
      />
    );
  },
});
