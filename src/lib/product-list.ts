// The admin product list keeps its page and filters in the page address,
// so Refresh and Back return to the same place. Defaults are left out.
export const PAGE_SIZES = [50, 100, 200] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

export type ProductListSearch = {
  q?: string | undefined;
  cat?: string | undefined;
  stock?: "in-stock" | "out-of-stock" | undefined;
  status?: "published" | "draft" | undefined;
  sort?: "recently-edited" | undefined;
  size?: 100 | 200 | undefined;
  page?: number | undefined;
};

const text = (value: unknown) => {
  const result = typeof value === "string" || typeof value === "number" ? String(value) : "";
  return result.slice(0, 200) || undefined;
};

export function parseProductListSearch(s: Record<string, unknown>): ProductListSearch {
  const page = Number(s["page"]);
  const size = Number(s["size"]);
  const cat = text(s["cat"]);
  return {
    q: text(s["q"]),
    cat: cat === "all" ? undefined : cat,
    stock: s["stock"] === "in-stock" || s["stock"] === "out-of-stock" ? s["stock"] : undefined,
    status: s["status"] === "published" || s["status"] === "draft" ? s["status"] : undefined,
    sort: s["sort"] === "recently-edited" ? "recently-edited" : undefined,
    size: size === 100 || size === 200 ? size : undefined,
    page: Number.isSafeInteger(page) && page > 1 ? page : undefined,
  };
}
