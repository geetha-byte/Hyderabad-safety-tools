import { smallImage } from "@/lib/small-image";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Grid2X2,
  ShieldCheck,
  MessageCircle,
  Phone,
  Factory,
  Truck,
  HardHat,
  BadgeCheck,
} from "lucide-react";
import worker from "@/assets/worker-navy.jpg";
import fire from "@/assets/fire.jpg";
import hero from "@/assets/hero.jpg";
import { categories } from "@/lib/catalog";
import { ProductCard } from "@/components/site/ProductCard";
import { categoryIcons } from "@/components/site/CategoryNav";
import { Button } from "@/components/ui/button";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { productsQueryOptions } from "@/lib/products";
import { listLocalCategories } from "@/lib/local-categories.functions";
import { WHATSAPP } from "@/lib/store";

// Same list (and cache key) as the side menu: active categories from the admin.
const storefrontCategoriesOptions = queryOptions({
  queryKey: ["storefront-categories"],
  queryFn: () => listLocalCategories(),
});

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.prefetchQuery(storefrontCategoriesOptions),
  head: () => ({
    meta: [
      { title: "Safety Equipment & PPE Supplier in Hyderabad | Manoj Enterprises" },
      {
        name: "description",
        content:
          "Buy PPE, safety shoes, helmets, gloves and fire safety equipment in Hyderabad. Bulk quotes and delivery across India. WhatsApp or call Manoj Enterprises.",
      },
      {
        name: "keywords",
        content:
          "industrial safety equipment supplier in Hyderabad, PPE supplier in Hyderabad, safety products supplier in Hyderabad, industrial safety equipment Telangana, industrial safety products India, bulk safety equipment supplier Telangana, safety helmets, safety shoes, safety gloves, safety goggles, fire safety equipment",
      },
      {
        property: "og:title",
        content: "Safety Equipment & PPE Supplier in Hyderabad – Manoj Enterprises",
      },
      {
        property: "og:description",
        content:
          "Explore PPE, fire safety equipment, safety shoes and industrial safety products. Serving businesses across India.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://manojenterprises.shop/" },
      {
        property: "og:image",
        content: "https://manojenterprises.shop/images/manoj-enterprises-logo.png",
      },
      { property: "og:image:width", content: "1125" },
      { property: "og:image:height", content: "623" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "twitter:image",
        content: "https://manojenterprises.shop/images/manoj-enterprises-logo.png",
      },
    ],
    links: [{ rel: "canonical", href: "https://manojenterprises.shop/" }],
  }),
  component: Home,
});

const banners = [
  {
    image: worker,
    title: "Manoj Enterprises",
    text: "Personal protection. Workplace safety. Everything you need.",
    cat: "ppe",
    position: "object-right",
  },
  {
    image: fire,
    title: "Fire Safety Equipment",
    text: "Explore fire safety products and workplace essentials.",
    cat: "fire-safety",
    position: "object-center",
  },
  {
    image: hero,
    title: "Personal Protective Equipment",
    text: "Safety essentials for your team, from head to toe.",
    cat: "ppe",
    position: "object-center",
  },
];

const categoryDescriptions: Record<string, string> = {
  ppe: "Hi-visibility safety jackets, coveralls and raincoats for site and factory teams. Ask us about quantities for your workforce.",
  "head-protection":
    "Safety helmets, including ratchet and nape helmets, along with welding helmets and ear muffs for suitable work environments.",
  "eye-face":
    "Clear safety goggles and face shields for work involving cutting, grinding and other eye or face hazards.",
  "hand-protection":
    "Leather gloves, electrical gloves and general-purpose gloves for different workplace tasks. Choose according to the job requirements.",
  "safety-shoes":
    "Low-ankle and high-ankle safety shoes for site and factory use. Check product details to find footwear suited to your work.",
  respiratory:
    "N95 and surgical masks and other respiratory protection products for workplace requirements.",
  "fire-safety":
    "Browse fire extinguishers and available fire safety products. Contact us if you need help identifying a suitable option.",
  "fall-protection":
    "Safety belts and fall protection products for work at height. Contact us for product details and pricing.",
  "electrical-safety":
    "Electrical safety products, including insulated gloves and other equipment for electrical work.",
  "road-safety":
    "Traffic cones, safety barricades, spring posts and traffic baton lights for roads, site entrances and parking areas.",
  "first-aid":
    "First aid boxes and emergency supplies for workplaces, construction sites and facilities.",
  "industrial-tools":
    "Epoxy flooring tools, spike rollers, spike shoes, paint mixing equipment, measuring tapes and other industrial tools.",
  lifting:
    "Material handling and storage products, including glass suction lifters and pallets. Contact us for availability and pricing.",
  signs:
    "Caution tape, barricade tape, anti-skid tape, reflective tape and sign boards to identify hazards and guide people around a site.",
};

const categoryTitles: Record<string, string> = {
  ppe: "Personal Protective Equipment",
  "head-protection": "Head Protection",
  "eye-face": "Eye & Face Protection",
  "hand-protection": "Hand Protection",
  "safety-shoes": "Safety Shoes & Footwear",
  respiratory: "Respiratory Protection",
  "fire-safety": "Fire Safety Equipment",
  "fall-protection": "Fall Protection Equipment",
  "electrical-safety": "Electrical Safety",
  "road-safety": "Road Safety Equipment",
  "first-aid": "First Aid & Emergency",
  "industrial-tools": "Industrial Safety Tools",
  lifting: "Lifting & Material Handling",
  signs: "Safety Signs & Accessories",
};

const industries = [
  {
    title: "Construction sites",
    text: "Helmets, safety shoes, jackets, gloves, goggles and barricades.",
    icon: HardHat,
  },
  {
    title: "Manufacturing and factories",
    text: "PPE for shop-floor teams, fire safety products and first aid supplies.",
    icon: Factory,
  },
  {
    title: "Infrastructure and road works",
    text: "Traffic cones, barricades, spring posts, reflective tape and sign boards.",
    icon: Truck,
  },
  {
    title: "Warehousing and logistics",
    text: "Pallets, caution tapes, hi-visibility jackets and safety shoes.",
    icon: BadgeCheck,
  },
  {
    title: "Industrial facilities and workshops",
    text: "Gloves, goggles, face shields, ear muffs and welding helmets.",
    icon: ShieldCheck,
  },
  {
    title: "Flooring and epoxy contractors",
    text: "Spike rollers, dotted rollers, spike shoes and paint mixing tools.",
    icon: Factory,
  },
];

const faqs = [
  {
    question: "What products does Manoj Enterprises supply?",
    answer:
      "We supply PPE, safety shoes, helmets, gloves, goggles and masks, fire safety products, road safety products, first aid items, safety tapes and sign boards, lifting and pallet products, and industrial tools including epoxy flooring tools.",
  },
  {
    question: "Do you accept bulk orders?",
    answer:
      "Yes. Bulk orders are welcome. Send your product names and quantities through our Bulk Quote page or message us on WhatsApp.",
  },
  {
    question: "Do you deliver outside Hyderabad?",
    answer:
      "Yes. We deliver across India. Shipping charges are shown at checkout. For more details, read our Shipping & Returns page.",
  },
  {
    question: "Are the prices on the website inclusive of GST?",
    answer:
      "No. Prices shown on the website exclude GST. Some products are priced on request, so send us your requirement for a quotation.",
  },
  {
    question: "How can I enquire about a product on WhatsApp?",
    answer:
      "Open the product page and use the WhatsApp Enquiry option, or message us directly on WhatsApp at +91 8978433246.",
  },
  {
    question: "Where is Manoj Enterprises located?",
    answer:
      "We are located at P&T Colony, Pillar No. 102, Opp: Tirumala Bank, Medipally, Medchal-Malkajgiri (Dist), Telangana – 500098.",
  },
  {
    question: "How do I choose the right PPE for my site?",
    answer:
      "Start by identifying workplace hazards, then match each product to the task. Check product details and your site requirements. Contact us if you need help.",
  },
  {
    question: "Can I buy a single item, or only bulk quantities?",
    answer:
      "You can order available products individually through the website. For larger quantities, use the Bulk Quote form.",
  },
];

function Home() {
  const { data: products } = useSuspenseQuery(productsQueryOptions);
  const { data: storefrontCategories } = useQuery(storefrontCategoriesOptions);
  // Keep the existing display order; newly added categories follow at the end.
  const displayOrder = (slug: string) => {
    const position = categories.findIndex((c) => c.slug === slug);
    return position < 0 ? categories.length : position;
  };
  const cardCategories = [...(storefrontCategories ?? categories)].sort(
    (a, b) => displayOrder(a.slug) - displayOrder(b.slug),
  );
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => setSlide((slide + 1) % banners.length), 6000);
    return () => clearTimeout(timer);
  }, [slide, paused]);

  const groups = categories
    .map((category) => ({
      category,
      products: products.filter((p) => p.category === category.slug),
    }))
    .filter((group) => group.products.length > 0);

  return (
    <div className="px-4 pb-10 pt-4 md:px-6">
      {/* Homepage hero carousel */}
      <section
        aria-roledescription="carousel"
        aria-label="Industrial safety equipment supplier in Hyderabad"
        className="relative overflow-hidden rounded-lg bg-navy-deep text-navy-deep-foreground"
        onPointerEnter={(event) => event.pointerType === "mouse" && setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocus={(event) => event.target.matches(":focus-visible") && setPaused(true)}
        onBlur={() => setPaused(false)}
        onTouchStart={(event) => {
          touchX.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const end = event.changedTouches[0]?.clientX;
          if (touchX.current === null || end === undefined) return;
          const moved = end - touchX.current;
          touchX.current = null;
          if (Math.abs(moved) > 50)
            setSlide((slide + (moved < 0 ? 1 : banners.length - 1)) % banners.length);
        }}
      >
        <div
          className="flex transition-transform duration-700 ease-in-out motion-reduce:transition-none"
          style={{ transform: `translateX(-${slide * 100}%)` }}
        >
          {banners.map((item, index) => (
            <div
              key={item.title}
              inert={index !== slide}
              className="relative flex w-full shrink-0 items-center"
            >
              <img
                src={item.image}
                alt=""
                className={`absolute inset-0 h-full w-full object-cover ${item.position}`}
              />
              <div className="absolute inset-0 bg-navy-deep/60 md:bg-navy-deep/20" />
              <div className="absolute inset-0 bg-gradient-to-r from-navy-deep via-navy-deep/80 to-navy-deep/10" />
              <div className="relative max-w-2xl px-6 pb-14 pt-10 md:px-10 md:pb-16 md:pt-12">
                {index === 0 ? (
                  <>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-accent">
                      Manoj Enterprises · Hyderabad
                    </p>
                    <h1 className="text-2xl font-bold leading-tight md:text-4xl">
                      Industrial Safety Equipment &amp; PPE Supplier in Hyderabad
                    </h1>
                    <p className="mt-3 max-w-xl text-sm text-navy-deep-muted md:text-base">
                      Head-to-toe protection, fire safety, road safety and site tools for
                      contractors, factories and workshops.
                    </p>
                    <p className="mt-2 max-w-xl text-sm text-navy-deep-muted">
                      Based in Medipally, Hyderabad. Browse our catalogue, request a bulk quote or
                      contact us on WhatsApp. We deliver across India.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                      <Button
                        asChild
                        className="rounded-md bg-accent text-accent-foreground hover:bg-accent/90"
                      >
                        <Link to="/quote">
                          Request a Bulk Quote <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button
                        asChild
                        variant="outline"
                        className="rounded-md border-white/40 bg-white/10 text-white hover:bg-white/20"
                      >
                        <Link to="/shop">Browse Safety Products</Link>
                      </Button>
                    </div>
                    <a
                      href={WHATSAPP}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 flex w-fit items-center gap-2 text-sm font-semibold text-white underline underline-offset-4 hover:text-accent"
                    >
                      <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
                    </a>
                  </>
                ) : (
                  <>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-accent">
                      Manoj Enterprises
                    </p>
                    <h2 className="text-2xl font-bold leading-tight md:text-4xl">{item.title}</h2>
                    <p className="mt-3 max-w-xl text-sm text-navy-deep-muted md:text-base">
                      {item.text}
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                      <Button
                        asChild
                        className="rounded-md bg-accent text-accent-foreground hover:bg-accent/90"
                      >
                        <Link to="/shop" search={{ cat: item.cat }}>
                          View Products <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="absolute bottom-3 left-4 flex md:left-8">
          {banners.map((item, index) => (
            <button
              key={item.title}
              type="button"
              aria-label={`Show slide ${index + 1} of ${banners.length}`}
              aria-current={index === slide}
              onClick={() => setSlide(index)}
              className="p-2"
            >
              <span
                className={`block h-2 rounded-full transition-all ${index === slide ? "w-6 bg-accent" : "w-2 bg-white/60"}`}
              />
            </button>
          ))}
        </div>
      </section>

      {/* Combined category cards: image and category name, whole card links to the category */}
      <section aria-labelledby="category-heading" className="py-8">
        <div className="mb-5">
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-accent">
            Explore our catalogue
          </p>
          <h2
            id="category-heading"
            className="flex items-center gap-2 text-xl font-bold md:text-2xl"
          >
            <Grid2X2 className="h-5 w-5 text-accent" />
            Explore Our Safety Equipment Range
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Browse our industrial safety products and PPE categories, with product information and
            enquiry options.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {cardCategories.map((category) => {
            const product = products.find((p) => p.category === category.slug);
            const Icon = categoryIcons[category.slug] ?? ShieldCheck;
            const title = category.name;

            return (
              <Link
                key={category.slug}
                to="/shop"
                search={{ cat: category.slug }}
                className="flex flex-col overflow-hidden rounded-lg border border-border bg-secondary/20 transition-colors hover:border-accent hover:text-accent"
              >
                <div className="flex h-32 items-center justify-center bg-secondary/40 p-3 sm:h-40 sm:p-4">
                  {product?.images[0] ? (
                    <img
                      src={smallImage(product.images[0])}
                      alt={`${title} products`}
                      loading="lazy"
                      className="h-full w-full object-contain mix-blend-multiply"
                    />
                  ) : (
                    <Icon className="h-16 w-16 text-primary" />
                  )}
                </div>
                <div className="flex flex-1 items-center justify-center p-3 text-center sm:p-4">
                  <h3 className="text-sm font-bold leading-snug sm:text-base">{title}</h3>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Existing product sections */}
      {groups.map(({ category, products: items }) => (
        <section key={category.slug} className="border-t border-border py-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold md:text-xl">{category.name}</h2>
            <Button asChild variant="link" className="h-auto shrink-0 p-0 text-xs text-primary">
              <Link to="/shop" search={{ cat: category.slug }}>
                View All <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {items.slice(0, 4).map((product) => (
              <ProductCard key={product.id} p={product} />
            ))}
          </div>
        </section>
      ))}

      {/* Why choose us */}
      <section aria-labelledby="why-heading" className="border-t border-border py-8">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-accent">
          Why Manoj Enterprises
        </p>
        <h2 id="why-heading" className="text-xl font-bold md:text-2xl">
          Why Buy Safety Equipment From Manoj Enterprises?
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            [
              "Many safety products in one place",
              "Explore helmets, shoes, PPE, fire safety, road safety, first aid and industrial tools in one catalogue.",
            ],
            [
              "Clear pricing",
              "Website prices are displayed excluding GST. Where a product is priced on request, contact us for a quotation.",
            ],
            [
              "Easy enquiries",
              "Use the product enquiry option, send a bulk request through the quote form or contact us directly.",
            ],
            [
              "Bulk orders welcome",
              "Share your product list and quantities when equipping a team, factory or construction site.",
            ],
            [
              "Delivery across India",
              "Place your order online and view applicable shipping charges at checkout.",
            ],
            [
              "A local Hyderabad supplier",
              "Visit or contact Manoj Enterprises in Medipally, Hyderabad for your safety equipment requirements.",
            ],
          ].map(([title, description]) => (
            <div key={title} className="rounded-lg bg-secondary/50 p-4">
              <h3 className="font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Industries served */}
      <section aria-labelledby="industries-heading" className="border-t border-border py-8">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-accent">
          Who we serve
        </p>
        <h2 id="industries-heading" className="text-xl font-bold md:text-2xl">
          Safety Products for Construction, Industry and Infrastructure
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Our product range is suited to different workplaces and project requirements, including
          the following industries.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {industries.map(({ title, text, icon: Icon }) => (
            <div key={title} className="flex gap-3 rounded-lg border border-border p-4">
              <Icon className="mt-1 h-5 w-5 shrink-0 text-accent" />
              <div>
                <h3 className="font-bold">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Workplace safety guide */}
      <section aria-labelledby="commitment-heading" className="border-t border-border py-8">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-accent">
          Workplace safety
        </p>
        <h2 id="commitment-heading" className="text-xl font-bold md:text-2xl">
          Our Commitment to Workplace Safety
        </h2>
        <h3 className="mt-4 font-bold">Helping You Choose the Right Safety Equipment</h3>
        <p className="mt-2 max-w-4xl text-sm leading-7 text-muted-foreground">
          Good safety equipment starts with the right choice for the job. Our aim is to make that
          choice easier by providing product information, prices and enquiry options. Always follow
          your workplace risk assessment and applicable safety requirements when selecting
          protective equipment.
        </p>
        <h3 className="mt-5 font-bold">How to Choose the Right Safety Equipment</h3>
        <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm leading-6 text-muted-foreground">
          <li>
            <strong className="text-foreground">Start with the hazard.</strong> Identify what could
            harm workers, such as falling objects, sharp edges, heat, sparks, noise, dust, traffic
            or fire.
          </li>
          <li>
            <strong className="text-foreground">Match the product to the hazard.</strong> Consider
            helmets, ear protection, goggles, face shields, gloves and safety shoes according to the
            task.
          </li>
          <li>
            <strong className="text-foreground">Check site requirements.</strong> Review product
            details and the standards or specifications required by your project or workplace.
          </li>
          <li>
            <strong className="text-foreground">Think about fit and comfort.</strong> Select
            suitable sizes and products that workers can wear correctly throughout their tasks.
          </li>
          <li>
            <strong className="text-foreground">Plan for the whole team.</strong> Consider the
            number of workers, required sizes and spare equipment when preparing an order.
          </li>
          <li>
            <strong className="text-foreground">Replace damaged items.</strong> Inspect equipment
            regularly and replace cracked helmets, worn gloves and damaged footwear.
          </li>
        </ol>
        <p className="mt-4 text-sm text-muted-foreground">
          Not sure what you need?{" "}
          <a
            href={WHATSAPP}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-primary underline underline-offset-4"
          >
            Send us your job details and team requirements on WhatsApp.
          </a>
        </p>
      </section>

      {/* FAQs */}
      <section aria-labelledby="faq-heading" className="border-t border-border py-8">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-accent">
          Customer support
        </p>
        <h2 id="faq-heading" className="text-xl font-bold md:text-2xl">
          Frequently Asked Questions
        </h2>
        <div className="mt-5 divide-y divide-border">
          {faqs.map(({ question, answer }) => (
            <details key={question} className="group py-4">
              <summary className="cursor-pointer list-none font-semibold marker:hidden">
                <span className="flex items-center justify-between gap-4">
                  {question}
                  <span className="text-xl text-accent group-open:rotate-45">+</span>
                </span>
              </summary>
              <p className="mt-3 max-w-4xl text-sm leading-7 text-muted-foreground">{answer}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final call to action */}
      <section
        aria-labelledby="final-cta-heading"
        className="rounded-lg bg-navy-deep px-5 py-8 text-navy-deep-foreground md:px-10 md:py-10"
      >
        <h2 id="final-cta-heading" className="text-xl font-bold md:text-2xl">
          Need Safety Equipment for Your Site or Business?
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-navy-deep-muted">
          Tell us what you need, and we will help you explore suitable products from our catalogue.
          Send your product list and quantities for a bulk quote, or ask us about an individual
          product.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild className="bg-accent text-accent-foreground hover:bg-accent/90">
            <Link to="/quote">
              Request a Bulk Quote <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-white/40 bg-white/10 text-white hover:bg-white/20"
          >
            <a href={WHATSAPP} target="_blank" rel="noreferrer">
              <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
            </a>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-white/40 bg-white/10 text-white hover:bg-white/20"
          >
            <a href="tel:+918978433246">
              <Phone className="h-4 w-4" /> Call +91 8978433246
            </a>
          </Button>
        </div>
        <div className="mt-6 border-t border-white/15 pt-5 text-sm text-navy-deep-muted">
          <p className="font-semibold text-white">Manoj Enterprises</p>
          <p className="mt-1">
            P&T Colony, Pillar No. 102, Opp: Tirumala Bank, Medipally, Medchal-Malkajgiri (Dist),
            Telangana – 500098
          </p>
          <p className="mt-2">
            Phone / WhatsApp: +91 8978433246 · Email: manojenterprisesinfo@gmail.com
          </p>
        </div>
      </section>
    </div>
  );
}
