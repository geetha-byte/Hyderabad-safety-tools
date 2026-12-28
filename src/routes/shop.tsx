import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Grid2X2, List, SlidersHorizontal, X } from "lucide-react";
import { categoryName, filterProducts, type SortKey } from "@/lib/catalog";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listLocalCategories } from "@/lib/local-categories.functions";
import { ProductCard } from "@/components/site/ProductCard";
import { useSuspenseQuery } from "@tanstack/react-query";
import { productsQueryOptions } from "@/lib/products";

const categorySeo: Record<string, { title: string; description: string }> = {
  ppe: {
    title: "PPE Kits & Industrial Safety Equipment in Hyderabad | Manoj Enterprises",
    description:
      "Explore personal protective equipment for workers, including hi-visibility safety jackets, coveralls and raincoats. Request bulk PPE quotations in Hyderabad.",
  },
  "head-protection": {
    title: "Safety Helmets & Welding Helmets in Hyderabad | Manoj Enterprises",
    description:
      "Find safety helmets in Hyderabad, ratchet and nape helmets, welding helmets, welding masks and welding shields. Check product details and prices.",
  },
  "eye-face": {
    title: "Safety Goggles & Industrial Safety Glasses | Manoj Enterprises",
    description:
      "Browse safety goggles in Hyderabad, industrial safety glasses, eye protection glasses, welding face shields and chemical safety goggles.",
  },
  "hand-protection": {
    title: "Electrical & Industrial Safety Gloves in Hyderabad | Manoj Enterprises",
    description:
      "Explore electrical safety gloves, leather hand gloves, rubber gloves and industrial safety hand gloves for workplace applications.",
  },
  "safety-shoes": {
    title: "Safety Shoes & Steel Toe Shoes in Hyderabad | Manoj Enterprises",
    description:
      "Browse industrial safety shoes, steel toe shoes, high ankle safety shoes, safety boots and safety gumboots. Check available sizes and prices.",
  },
  respiratory: {
    title: "N95 Masks & Industrial Respirators in Hyderabad | Manoj Enterprises",
    description:
      "Explore N95 masks, industrial dust masks, half face and full face respirators, reusable respirator masks and filter cartridges.",
  },
  "fire-safety": {
    title: "Fire Extinguishers & Fire Safety Equipment in Hyderabad | Manoj Enterprises",
    description:
      "Browse CO2 fire extinguishers and other fire safety products for factories and workplaces. Check extinguisher types, specifications and prices.",
  },
  "fall-protection": {
    title: "Safety Belts & Fall Protection Equipment | Manoj Enterprises",
    description:
      "Explore safety belts, full body safety harnesses and fall protection equipment for work at height. Enquire about product details and prices.",
  },
  "electrical-safety": {
    title: "Electrical Safety Equipment & Rubber Gloves | Manoj Enterprises",
    description:
      "Browse electrical safety equipment, insulated gloves and electrical protection products for industrial and workplace requirements.",
  },
  "road-safety": {
    title: "Traffic Cones & Road Safety Products in Hyderabad | Manoj Enterprises",
    description:
      "Find traffic cones, orange safety cones, traffic warning cones, road delineators and plastic safety barriers for construction and road works.",
  },
  "first-aid": {
    title: "First Aid Boxes & Emergency Supplies | Manoj Enterprises",
    description:
      "Browse first aid boxes, first aid kits and emergency supplies for workplaces, construction sites, factories and commercial facilities.",
  },
  "industrial-tools": {
    title: "Epoxy Flooring Tools & Industrial Equipment | Manoj Enterprises",
    description:
      "Explore epoxy flooring spike shoes, epoxy spike rollers, floor paint rollers, paint mixing machines and industrial safety tools.",
  },
  lifting: {
    title: "Lifting & Material Handling Equipment | Manoj Enterprises",
    description:
      "Browse material handling and storage products, including glass suction lifters and pallets. Contact us for availability and quotations.",
  },
  signs: {
    title: "Safety Signs, Caution Tape & Reflective Tape | Manoj Enterprises",
    description:
      "Explore safety signs, caution tape, barricade tape, anti-skid tape, reflective tape and sign boards for workplace hazard identification.",
  },
};

// Categories added in the admin have no entry above; build theirs from the name and description.
function adminCategorySeo(category: { name: string; description?: string | null }) {
  return {
    title: `${category.name} in Hyderabad | Manoj Enterprises`,
    description:
      category.description?.trim() ||
      `Browse ${category.name} products from Manoj Enterprises in Hyderabad. Request prices and bulk quotes, with delivery across India.`,
  };
}

function metaDescription(text: string) {
  if (text.length <= 160) return text;
  const cut = text.slice(0, 157);
  return `${cut.slice(0, cut.lastIndexOf(" "))}...`;
}

export const Route = createFileRoute("/shop")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { q?: string | undefined; cat?: string | undefined } => ({
    q: typeof s["q"] === "string" && s["q"] ? s["q"] : undefined,
    cat: typeof s["cat"] === "string" && s["cat"] ? s["cat"] : undefined,
  }),
  loaderDeps: ({ search }) => ({ cat: search.cat }),
  loader: async ({ context, deps }) => {
    const all = await context.queryClient
      .ensureQueryData({
        queryKey: ["storefront-categories"],
        queryFn: () => listLocalCategories(),
      })
      .catch(() => []);
    const found = all.find((c) => c.slug === deps.cat);
    return { category: found ? { name: found.name, description: found.description } : null };
  },
  head: ({ match, loaderData }) => {
    const slug = match.search.cat;
    const added = loaderData?.category;
    const seo = slug
      ? (categorySeo[slug] ?? (added ? adminCategorySeo(added) : undefined))
      : undefined;
    const title = seo?.title ?? "Shop Industrial Safety Products in Hyderabad | Manoj Enterprises";
    const description = metaDescription(
      seo?.description ??
        "Browse industrial safety equipment, PPE, fire safety products, safety shoes and workplace protection supplies from Manoj Enterprises.",
    );
    const canonical =
      seo && slug
        ? `https://manojenterprises.shop/shop?cat=${encodeURIComponent(slug)}`
        : "https://manojenterprises.shop/shop";

    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonical },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
      ],
      links: [{ rel: "canonical", href: canonical }],
    };
  },
  component: Shop,
});

const PER_PAGE = 12;
// How far the visitor got, so Back from a product returns to the same place.
let lastSeen = { key: "", shown: PER_PAGE };

function Shop() {
  const { data: products } = useSuspenseQuery(productsQueryOptions);
  const fetchCategories = useServerFn(listLocalCategories);
  const { data: categories = [] } = useQuery({
    queryKey: ["storefront-categories"],
    queryFn: () => fetchCategories(),
  });
  const nameOf = (slug: string) =>
    categories.find((c) => c.slug === slug)?.name ?? categoryName(slug);
  const introOf = (slug: string) => {
    const added = categories.find((c) => c.slug === slug);
    return (categorySeo[slug] ?? (added ? adminCategorySeo(added) : undefined))?.description;
  };
  const brands = Array.from(new Set(products.map((p) => p.brand)));
  const { q: q0, cat } = Route.useSearch();
  const [q, setQ] = useState(q0 ?? "");
  const [cats, setCats] = useState<string[]>(cat ? [cat] : []);
  const [bs, setBs] = useState<string[]>([]);
  const [inStock, setInStock] = useState(false);
  const [max, setMax] = useState(6000);
  const [sort, setSort] = useState<SortKey>("featured");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [shown, setShown] = useState(() =>
    lastSeen.key === `${q0}|${cat}` ? lastSeen.shown : PER_PAGE,
  );
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const [drawer, setDrawer] = useState(false);
  const [lastKey, setLastKey] = useState(`${q0}|${cat}`);
  if (`${q0}|${cat}` !== lastKey) {
    setLastKey(`${q0}|${cat}`);
    setQ(q0 ?? "");
    setCats(cat ? [cat] : []);
    setShown(PER_PAGE);
  }

  const list = useMemo(
    () => filterProducts(products, { q, cats, brands: bs, inStock, max, sort }),
    [products, q, cats, bs, inStock, max, sort],
  );
  useEffect(() => {
    lastSeen = { key: lastKey, shown };
  }, [lastKey, shown]);
  // Loads the next products shortly before the visitor reaches the end.
  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setShown((count) => count + PER_PAGE);
      },
      { rootMargin: "3000px 0px 600px 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [shown, list.length]);
  const toggle = (arr: string[], set: (v: string[]) => void, v: string) =>
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const clear = () => {
    setQ("");
    setCats([]);
    setBs([]);
    setInStock(false);
    setMax(6000);
  };
  const chips = [
    ...cats.map((c) => ({ l: nameOf(c), x: () => toggle(cats, setCats, c) })),
    ...bs.map((b) => ({ l: b, x: () => toggle(bs, setBs, b) })),
    ...(inStock ? [{ l: "In stock", x: () => setInStock(false) }] : []),
    ...(max < 6000 ? [{ l: `Under ₹${max}`, x: () => setMax(6000) }] : []),
    ...(q ? [{ l: `"${q}"`, x: () => setQ("") }] : []),
  ];

  const filters = (
    <div className="space-y-7">
      <div>
        <h3 className="mb-3 font-bold">Category</h3>
        <div className="max-h-72 space-y-2 overflow-y-auto pr-2">
          {categories.map((c) => (
            <label key={c.slug} className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-accent"
                checked={cats.includes(c.slug)}
                onChange={() => toggle(cats, setCats, c.slug)}
              />
              {c.name}
            </label>
          ))}
        </div>
      </div>
      <div>
        <h3 className="mb-3 font-bold">Brand</h3>
        <div className="space-y-2">
          {brands.map((b) => (
            <label key={b} className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-accent"
                checked={bs.includes(b)}
                onChange={() => toggle(bs, setBs, b)}
              />
              {b}
            </label>
          ))}
        </div>
      </div>
      <div>
        <h3 className="mb-3 font-bold">Max price: ₹{max}</h3>
        <input
          type="range"
          min={200}
          max={6000}
          step={100}
          value={max}
          onChange={(e) => setMax(+e.target.value)}
          className="w-full accent-accent"
        />
      </div>
    </div>
  );

  return (
    <div className="container-x py-6">
      <nav className="mb-4 text-sm text-muted-foreground">
        <Link to="/" className="hover:text-accent">
          Home
        </Link>{" "}
        / Shop
      </nav>
      <h1 className="mb-2 text-2xl font-bold">
        {cats.length === 1 ? nameOf(cats[0] ?? "") : "All Safety Products"}
      </h1>
      {cats.length === 1 && introOf(cats[0] ?? "") ? (
        <p className="mb-6 max-w-4xl text-sm leading-6 text-muted-foreground">
          {introOf(cats[0] ?? "")}
        </p>
      ) : (
        <div className="mb-6" />
      )}
      <div className="flex gap-8">
        <aside className="sticky top-24 hidden h-fit w-48 shrink-0 border-r border-border pr-4 lg:block">
          {filters}
        </aside>
        <div className="min-w-0 flex-1">
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <button
              onClick={() => setDrawer(true)}
              className="flex items-center gap-2 rounded-none border border-border bg-card px-4 py-2.5 text-sm font-semibold lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" /> Filters
            </button>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search in results…"
              className="h-11 min-w-0 flex-1 rounded-none border border-input bg-card px-4 text-sm outline-none focus:border-accent"
            />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="Sort"
              className="h-11 rounded-none border border-input bg-card px-3 text-sm"
            >
              <option value="featured">Featured</option>
              <option value="best">Best Selling</option>
              <option value="newest">Newest First</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
            <div className="flex rounded-none border border-border bg-card p-1">
              <button
                aria-label="Grid view"
                onClick={() => setView("grid")}
                className={`rounded-none p-2 ${view === "grid" ? "bg-primary text-primary-foreground" : ""}`}
              >
                <Grid2X2 className="h-4 w-4" />
              </button>
              <button
                aria-label="List view"
                onClick={() => setView("list")}
                className={`rounded-none p-2 ${view === "list" ? "bg-primary text-primary-foreground" : ""}`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="mb-5 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">{list.length} products</span>
            {chips.map((c) => (
              <button
                key={c.l}
                onClick={c.x}
                className="flex items-center gap-1 rounded-full bg-accent/10 px-3 py-1 font-medium text-accent"
              >
                {c.l} <X className="h-3 w-3" />
              </button>
            ))}
            {chips.length > 0 && (
              <button onClick={clear} className="font-semibold underline">
                Clear all
              </button>
            )}
          </div>
          {list.length === 0 ? (
            <p className="rounded-none bg-card p-12 text-center text-muted-foreground">
              No products match these filters.
            </p>
          ) : (
            <div
              className={
                view === "grid"
                  ? "grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4"
                  : "flex flex-col gap-4"
              }
            >
              {list.slice(0, shown).map((p) => (
                <ProductCard key={p.id} p={p} list={view === "list"} />
              ))}
            </div>
          )}
          {shown < list.length && (
            <div
              ref={loadMoreRef}
              role="status"
              className="mt-10 text-center text-sm text-muted-foreground [overflow-anchor:none]"
            >
              Loading more products…
            </div>
          )}
        </div>
      </div>
      {drawer && (
        <div
          className="fixed inset-0 z-50 bg-foreground/40 lg:hidden"
          onClick={() => setDrawer(false)}
        >
          <div
            className="ml-auto h-full w-80 overflow-y-auto bg-card p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex justify-between">
              <h2 className="text-lg font-bold">Filters</h2>
              <button aria-label="Close filters" onClick={() => setDrawer(false)}>
                <X />
              </button>
            </div>
            {filters}
            <button
              onClick={() => setDrawer(false)}
              className="mt-8 w-full rounded-none bg-accent py-3 font-bold text-accent-foreground"
            >
              Show {list.length} results
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
