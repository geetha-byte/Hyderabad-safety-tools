import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, MessageCircle, ShieldCheck, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About Us | Manoj Enterprises, Hyderabad" },
      {
        name: "description",
        content:
          "Manoj Enterprises is a safety equipment supplier based in Medipally, Hyderabad. PPE, fire safety and road safety products, delivered across India.",
      },
      { property: "og:title", content: "About Us | Manoj Enterprises, Hyderabad" },
      {
        property: "og:description",
        content: "Safety equipment supplier based in Medipally, Hyderabad. We deliver across India.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://manojenterprises.shop/about" },
    ],
    links: [{ rel: "canonical", href: "https://manojenterprises.shop/about" }],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <div className="px-4 pb-10 pt-4 md:px-6">
      <section
        aria-labelledby="about-heading"
        className="grid gap-4 py-4 md:grid-cols-[1.5fr_1fr] md:gap-10 md:py-6"
      >
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-accent">
            About Manoj Enterprises
          </p>
          <h1 id="about-heading" className="text-2xl font-bold md:text-3xl">
            Safety Equipment Supplier in Medipally, Hyderabad
          </h1>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Manoj Enterprises is a safety equipment supplier based in Medipally, Hyderabad. Our
            catalogue covers personal protective equipment such as helmets, safety shoes, gloves,
            goggles and masks. It also includes fire safety products, road safety products, first
            aid items, safety tapes and industrial tools.
          </p>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Our range is suited to contractors, factory and workshop owners, warehouse and facility
            teams, and purchase managers who need to equip several workers at once. Individual
            purchases are also welcome.
          </p>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Add products to your cart, use the enquiry option on a product page, or send your
            product list and quantities through our Bulk Quote form. Website prices are shown
            excluding GST, and some products are priced on request. We deliver across India.
          </p>
        </div>
        <div className="flex flex-col justify-center gap-4 rounded-lg bg-secondary/60 p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-accent" />
            <div>
              <h2 className="font-semibold">Workplace protection</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Explore safety products for different workplace needs.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Truck className="mt-1 h-5 w-5 shrink-0 text-accent" />
            <div>
              <h2 className="font-semibold">Delivery across India</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Order online and check shipping charges at checkout.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MessageCircle className="mt-1 h-5 w-5 shrink-0 text-accent" />
            <div>
              <h2 className="font-semibold">Simple enquiries</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Contact us for product information and bulk quotations.
              </p>
            </div>
          </div>
          <Button asChild className="w-fit bg-accent text-accent-foreground hover:bg-accent/90">
            <Link to="/quote">
              Request a Quote <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
