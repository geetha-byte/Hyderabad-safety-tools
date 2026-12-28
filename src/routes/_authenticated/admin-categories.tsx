import { createFileRoute } from "@tanstack/react-router";
import { CatalogueManager } from "@/components/admin/CatalogueManager";

export const Route = createFileRoute("/_authenticated/admin-categories")({
  head: () => ({
    meta: [
      { title: "Categories – Manoj Enterprises Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => <CatalogueManager view="categories" />,
});
