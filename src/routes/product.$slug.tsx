import { smallImage } from "@/lib/small-image";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Heart, MessageCircle, Minus, Plus, ShoppingCart, Truck } from "lucide-react";
import { toast } from "sonner";
import { useSuspenseQuery } from "@tanstack/react-query";
import { categoryName, discountOf, inr, priceOf, productPriceLabel } from "@/lib/catalog";
import { useStore, WHATSAPP } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { cartLineKey, colourOptions } from "@/lib/product-options";
import { ProductCard } from "@/components/site/ProductCard";
import { productsQueryOptions } from "@/lib/products";
import { ProductDescription, descriptionToText } from "@/components/site/ProductDescription";

export const Route = createFileRoute("/product/$slug")({
  loader: async ({ params, context }) => {
    const products = await context.queryClient.ensureQueryData(productsQueryOptions);
    const product = products.find((item) => item.slug === params.slug);
    if (!product) throw notFound();
    return product;
  },
  head: ({ loaderData: p }) => {
    const image = p?.images[0]?.startsWith("https://") ? p.images[0] : undefined;
    const description = p ? descriptionToText(p.description) : "";
    return {
      meta: p
        ? [
            { title: `${p.name} – Manoj Enterprises` },
            { name: "description", content: description },
            { property: "og:title", content: p.name },
            { property: "og:description", content: description },
            { property: "og:type", content: "product" },
            { name: "twitter:card", content: "summary_large_image" },
            ...(image
              ? [
                  { property: "og:image", content: image },
                  { name: "twitter:image", content: image },
                ]
              : []),
          ]
        : [{ title: "Product unavailable" }, { name: "robots", content: "noindex" }],
      // Google needs a real price (or reviews) in Product data, so
      // "Price on request" products do not get it.
      scripts:
        p && !p.priceOnRequest && priceOf(p) > 0
          ? [
              {
                type: "application/ld+json",
                children: JSON.stringify({
                  "@context": "https://schema.org",
                  "@type": "Product",
                  name: p.name,
                  sku: p.sku,
                  ...(p.brand ? { brand: { "@type": "Brand", name: p.brand } } : {}),
                  image: p.images.map((src) => new URL(src, "https://manojenterprises.shop").href),
                  description,
                  offers: {
                    "@type": "Offer",
                    url: `https://manojenterprises.shop/product/${encodeURIComponent(p.slug)}`,
                    priceCurrency: "INR",
                    price: priceOf(p),
                    availability:
                      p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
                  },
                }),
              },
            ]
          : [],
    };
  },
  notFoundComponent: () => (
    <div className="container-x py-24 text-center">
      <h1 className="text-2xl font-bold">Product not found</h1>
      <Link to="/shop" className="mt-4 inline-block text-accent">
        Back to shop
      </Link>
    </div>
  ),
  component: ProductPage,
});

function ProductPage() {
  const p = Route.useLoaderData();
  const { data: products } = useSuspenseQuery(productsQueryOptions);
  const { add, toggleWish, wishlist, cart, setQty: setCartQty } = useStore();
  const nav = useNavigate();
  const [size, setSize] = useState(p.sizes?.[0]);
  const colours = colourOptions(p);
  const [colour, setColour] = useState(colours[0]);
  const [qty, setQty] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);
  const related = products
    .filter((x) => x.category === p.category && x.id !== p.id)
    .concat(products.filter((x) => x.category !== p.category && x.id !== p.id))
    .slice(0, 4);
  const selectedVariant =
    p.trackVariantStock || p.trackVariantPricing
      ? p.variants?.find(
          (variant) =>
            variant.colour.toLowerCase() === (colour ?? "").toLowerCase() &&
            variant.size.toLowerCase() === (size ?? "").toLowerCase(),
        )
      : undefined;
  // "Price on request" products are confirmed by the team, so stock never blocks them.
  const availableStock = p.priceOnRequest
    ? 100000
    : p.trackVariantStock
      ? (selectedVariant?.stock ?? 0)
      : p.stock;
  const out = availableStock === 0 || (Boolean(p.trackVariantPricing) && !selectedVariant);
  const displayedPrice = p.trackVariantPricing
    ? (selectedVariant?.salePrice ?? selectedVariant?.price ?? 0)
    : priceOf(p);
  const regularPrice = p.trackVariantPricing ? selectedVariant?.price : p.price;
  const hasSalePrice = p.trackVariantPricing
    ? selectedVariant?.salePrice != null
    : Boolean(p.salePrice);
  return (
    <div className="container-x py-10">
      <nav className="mb-6 text-sm text-muted-foreground">
        <Link to="/" className="hover:text-accent">
          Home
        </Link>{" "}
        /{" "}
        <Link to="/shop" search={{ cat: p.category }} className="hover:text-accent">
          {categoryName(p.category)}
        </Link>{" "}
        / {p.name}
      </nav>
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="min-w-0">
          {/* Hover zoom: the point under the mouse is the point that is enlarged. */}
          <div
            onMouseMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - box.left) / box.width) * 100;
              const y = ((e.clientY - box.top) / box.height) * 100;
              e.currentTarget.style.setProperty("--zoom-at", `${x}% ${y}%`);
            }}
            className="group/photo relative aspect-square overflow-hidden border border-border bg-product-surface hover:cursor-zoom-in"
          >
            <img
              src={p.images[imageIndex] ?? p.images[0]}
              alt={p.name}
              className="h-full w-full origin-[var(--zoom-at,center)] object-contain mix-blend-multiply p-6 transition-transform duration-300 ease-out group-hover/photo:scale-200 motion-reduce:transition-none md:p-8"
            />
            {discountOf(p) > 0 && (
              <span className="absolute left-4 top-4 rounded-full bg-accent px-3 py-1 text-sm font-bold text-accent-foreground">
                -{discountOf(p)}%
              </span>
            )}
          </div>
          {p.images.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {p.images.map((image, index) => (
                <Button
                  key={image}
                  variant="outline"
                  aria-label={`View product photo ${index + 1}`}
                  aria-pressed={imageIndex === index}
                  onClick={() => {
                    setImageIndex(index);

                    const normalize = (value: string) =>
                      value.trim().replace(/\\/g, "/").toLowerCase();

                    const assignedEntry = Object.entries(p.colourImages ?? {}).find(
                      ([assignedColour, assignedImage]) =>
                        normalize(assignedImage) === normalize(image) &&
                        colours.some(
                          (c) => c.trim().toLowerCase() === assignedColour.trim().toLowerCase(),
                        ),
                    );

                    const matchedColour = assignedEntry
                      ? colours.find(
                          (c) => c.trim().toLowerCase() === assignedEntry[0].trim().toLowerCase(),
                        )
                      : colours.find((c) => normalize(image).includes(c.trim().toLowerCase()));

                    if (matchedColour) {
                      setColour(matchedColour);
                      setQty(1);
                    }
                  }}
                  className={`h-20 w-20 bg-product-surface p-2 ${imageIndex === index ? "border-accent" : "border-border"}`}
                >
                  <img
                    src={smallImage(image)}
                    alt=""
                    className="h-full w-full object-contain mix-blend-multiply"
                  />
                </Button>
              ))}
            </div>
          )}
        </div>
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-accent">{p.brand}</p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight md:text-4xl">{p.name}</h1>
          {p.isDemo && (
            <p className="mt-2 text-sm text-muted-foreground">
              <span className="rounded bg-muted px-1.5">Demo product</span>
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-extrabold">
              {p.priceOnRequest
                ? productPriceLabel(p)
                : p.trackVariantPricing
                  ? selectedVariant
                    ? inr(displayedPrice)
                    : "Select options"
                  : productPriceLabel(p)}
            </span>
            {!p.priceOnRequest && hasSalePrice && regularPrice != null && (
              <span className="text-xl text-muted-foreground line-through">
                {inr(regularPrice)}
              </span>
            )}
          </div>
          {!p.priceOnRequest && (
            <p className="text-xs text-muted-foreground">Prices shown exclude GST</p>
          )}
          <ProductDescription description={p.description} colour={colour} />
          {p.sizes && p.sizes.length > 0 && (
            <div className="mt-6">
              <p className="mb-2 font-bold">Size</p>
              <div className="flex flex-wrap gap-2">
                {p.sizes.map((s) => (
                  <Button
                    type="button"
                    variant="outline"
                    key={s}
                    aria-pressed={size === s}
                    onClick={() => {
                      setSize(s);
                      setQty(1);
                      const assignedImage = p.sizeImages?.[s] ?? p.colourImages?.[colour ?? ""];
                      if (assignedImage) {
                        const matchingImage = p.images.indexOf(assignedImage);
                        if (matchingImage >= 0) setImageIndex(matchingImage);
                      }
                    }}
                    className={`min-w-12 rounded-none border px-4 py-2 font-semibold ${size === s ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card"}`}
                  >
                    {s}
                  </Button>
                ))}
              </div>
            </div>
          )}
          {colours.length > 0 && (
            <div className="mt-6">
              <p className="mb-2 font-bold">Colour</p>
              <div className="flex flex-wrap gap-2">
                {colours.map((c) => (
                  <Button
                    type="button"
                    variant="outline"
                    key={c}
                    aria-pressed={colour === c}
                    onClick={() => {
                      setColour(c);
                      setQty(1);
                      const assignedImage = p.colourImages?.[c] ?? p.sizeImages?.[size ?? ""];
                      if (assignedImage) {
                        const normalize = (value: string) =>
                          value.trim().replace(/\\/g, "/").toLowerCase();
                        const matchingImage = p.images.findIndex(
                          (image) => normalize(image) === normalize(assignedImage),
                        );
                        if (matchingImage >= 0) {
                          setImageIndex(matchingImage);
                        }
                      } else {
                        const matchingImage = p.images.findIndex((image) =>
                          image.toLowerCase().includes(c.toLowerCase()),
                        );
                        if (matchingImage >= 0) setImageIndex(matchingImage);
                      }
                    }}
                    className={`min-w-12 rounded-none border px-4 py-2 font-semibold ${colour === c ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card"}`}
                  >
                    {c}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-none border border-border bg-card">
              <button
                aria-label="Decrease"
                onClick={() => setQty(Math.max(1, qty - 1))}
                className="p-3"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center font-bold">{qty}</span>
              <button
                aria-label="Increase"
                disabled={out || qty >= availableStock}
                onClick={() => setQty(Math.min(availableStock, qty + 1))}
                className="p-3 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <button
              disabled={out || qty > availableStock}
              onClick={() => {
                add(p.id, qty, size, colour);
                toast.success("Added to cart");
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-none bg-primary px-6 py-3.5 font-bold text-primary-foreground hover:bg-accent disabled:opacity-40"
            >
              <ShoppingCart className="h-5 w-5" /> Add to Cart
            </button>
            <button
              disabled={out || qty > availableStock}
              onClick={() => {
                // Already in the cart: use this quantity instead of adding it a second time.
                const key = cartLineKey({ id: p.id, size, colour });
                if (cart.some((line) => cartLineKey(line) === key))
                  setCartQty(p.id, size, qty, colour);
                else add(p.id, qty, size, colour);
                nav({ to: p.priceOnRequest ? "/quote" : "/cart" });
              }}
              className="bg-accent-gradient flex-1 rounded-none px-6 py-3.5 font-bold text-accent-foreground shadow-glow disabled:opacity-40"
            >
              {p.priceOnRequest ? "Request price" : "Buy Now"}
            </button>
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
            <button
              onClick={() => toggleWish(p.id)}
              className="flex items-center gap-2 rounded-none border border-border bg-card px-4 py-2.5"
            >
              <Heart
                className={`h-4 w-4 ${wishlist.includes(p.id) ? "fill-accent text-accent" : ""}`}
              />{" "}
              Wishlist
            </button>
            <a
              href={`${WHATSAPP}?text=${encodeURIComponent(`Enquiry: ${p.name} (${p.sku})${size ? ` · Size: ${size}` : ""}${colour ? ` · Colour: ${colour}` : ""}`)}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 rounded-none border border-border bg-card px-4 py-2.5"
            >
              <MessageCircle className="h-4 w-4 text-success" /> WhatsApp Enquiry
            </a>
            <Link
              to="/quote"
              search={{ product: p.slug, ...(size ? { size } : {}), ...(colour ? { colour } : {}) }}
              className="rounded-none border border-border bg-card px-4 py-2.5"
            >
              Request Bulk Quote
            </Link>
          </div>
          <div className="mt-8 grid gap-6 rounded-none border border-border bg-card p-6 sm:grid-cols-2">
            <div>
              <h2 className="mb-2 font-bold">Features</h2>
              <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                {p.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="mb-2 font-bold">Specifications</h2>
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <dt className="font-bold text-foreground">Material</dt>
                  <dd>{p.material}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="font-bold text-foreground">Colours</dt>
                  <dd className="max-w-[60%] text-right">{colours.join(", ") || "—"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="font-bold text-foreground">Category</dt>
                  <dd>{categoryName(p.category)}</dd>
                </div>
              </dl>
            </div>
            <p className="flex items-center gap-2 text-sm text-muted-foreground sm:col-span-2">
              <Truck className="h-4 w-4 text-accent" /> Delivery across India. Shipping charges
              calculated at checkout.
            </p>
          </div>
        </div>
      </div>
      <section className="mt-20">
        <h2 className="mb-8 text-2xl font-extrabold">Related Products</h2>
        <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
          {related.map((r) => (
            <ProductCard key={r.id} p={r} />
          ))}
        </div>
      </section>
    </div>
  );
}
