import { logoUrl } from "@/lib/branding";
import { Link, useNavigate, useLocation, useLoaderData } from "@tanstack/react-router";
import { useState } from "react";
import {
  User,
  Heart,
  Menu,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  ShoppingCart,
  X,
} from "lucide-react";
import { useStore, WHATSAPP } from "@/lib/store";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { accountQueryOptions } from "@/lib/account";
import { productsQueryOptions } from "@/lib/products";
import { Button } from "@/components/ui/button";
import { CategoryNav } from "@/components/site/CategoryNav";

export function Logo() {
  const { branding } = useLoaderData({ from: "__root__" });
  return (
    <Link to="/" className="flex shrink-0 items-center" aria-label="Manoj Enterprises home">
      <img
        src={logoUrl(branding.logo)}
        alt="Manoj Enterprises"
        className="h-12 w-auto max-w-[190px] object-contain"
      />
    </Link>
  );
}
function SearchBox() {
  const { data: products } = useSuspenseQuery(productsQueryOptions);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const hits =
    q.length > 1
      ? products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())).slice(0, 6)
      : [];
  return (
    <form
      className="relative w-full"
      onSubmit={(event) => {
        event.preventDefault();
        setOpen(false);
        navigate({ to: "/shop", search: { q } });
      }}
    >
      <input
        value={q}
        onChange={(event) => {
          setQ(event.target.value);
          setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search safety products…"
        aria-label="Search products"
        className="h-10 w-full rounded-md border border-input bg-background pl-3 pr-12 text-sm outline-none focus:border-accent"
      />
      <Button
        type="submit"
        size="icon"
        aria-label="Search"
        className="absolute right-0 top-0 h-10 w-11 rounded-l-none rounded-r-md bg-primary text-primary-foreground"
      >
        <Search className="h-4 w-4" />
      </Button>
      {open && hits.length > 0 && (
        <div className="absolute inset-x-0 top-12 z-50 overflow-hidden rounded-md border border-border bg-popover shadow-card">
          {hits.map((p) => (
            <Link
              key={p.id}
              to="/product/$slug"
              params={{ slug: p.slug }}
              className="flex items-center gap-3 px-3 py-2 hover:bg-muted"
            >
              <img
                src={p.images[0]}
                alt=""
                className="h-10 w-10 bg-product-surface object-contain mix-blend-multiply p-1"
              />
              <span className="text-sm">{p.name}</span>
            </Link>
          ))}
        </div>
      )}
    </form>
  );
}

export function Header() {
  const { count, wishlist } = useStore();
  const { data: account } = useQuery(accountQueryOptions);
  const staff = !!account && account.role !== "user";
  const accountPage = !account ? "/login" : staff ? "/admin" : "/account";
  const [mobile, setMobile] = useState(false);
  const location = useLocation();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card shadow-card">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-3 lg:h-20 lg:flex-nowrap lg:gap-5 lg:py-0">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open menu"
          onClick={() => setMobile(true)}
          className="h-9 w-9 lg:hidden"
        >
          <Menu />
        </Button>
        <Logo />
        <div className="order-last w-full lg:order-none lg:min-w-40 lg:max-w-md lg:flex-1">
          <SearchBox />
        </div>
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-5 text-xs font-semibold lg:flex"
        >
          <Link to="/" className={location.pathname === "/" ? "text-accent" : "hover:text-accent"}>
            Home
          </Link>
          <Link
            to="/about"
            className={`whitespace-nowrap ${location.pathname === "/about" ? "text-accent" : "hover:text-accent"}`}
          >
            About Us
          </Link>
          <Link to="/shop" className="whitespace-nowrap hover:text-accent">
            All Products
          </Link>
        </nav>
        <a
          href="tel:+918978433246"
          className="ml-auto hidden items-center gap-2 whitespace-nowrap text-sm font-bold hover:text-accent lg:inline-flex"
        >
          <Phone className="h-4 w-4 text-accent" />
          +91 89784 33246
        </a>
        <Button
          asChild
          className="hidden rounded-md bg-accent text-accent-foreground hover:bg-accent/90 xl:inline-flex"
        >
          <Link to="/quote">
            <MessageCircle className="h-4 w-4" />
            Bulk Quote
          </Link>
        </Button>
        <div className="ml-auto flex shrink-0 gap-1 lg:ml-0">
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="text-accent lg:hidden"
            aria-label="Call us"
          >
            <a href="tel:+918978433246">
              <Phone className="h-5 w-5" />
            </a>
          </Button>
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="xl:w-auto xl:px-3"
            aria-label={!account ? "Log in or register" : staff ? "Admin" : "My account"}
          >
            <Link to={accountPage}>
              <User className="h-5 w-5" />
              <span className="hidden xl:inline">
                {!account ? "Log in" : staff ? "Admin" : "Account"}
              </span>
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon" className="relative" aria-label="Wishlist">
            <Link to="/wishlist">
              <Heart className="h-5 w-5" />
              {wishlist.length > 0 && <Badge n={wishlist.length} />}
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon" className="relative" aria-label="Cart">
            <Link to="/cart">
              <ShoppingCart className="h-5 w-5" />
              {count > 0 && <Badge n={count} />}
            </Link>
          </Button>
        </div>
      </div>
      {mobile && (
        <div
          className="fixed inset-0 z-50 bg-foreground/40 lg:hidden"
          onClick={() => setMobile(false)}
        >
          <aside
            className="h-full w-[min(320px,90vw)] overflow-y-auto bg-card"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4">
              <Logo />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close menu"
                onClick={() => setMobile(false)}
              >
                <X />
              </Button>
            </div>
            <div className="flex flex-wrap gap-4 border-y border-border p-4 text-sm font-semibold">
              <Link to="/" onClick={() => setMobile(false)}>
                Home
              </Link>
              <Link to="/about" onClick={() => setMobile(false)}>
                About Us
              </Link>
              {account ? (
                <Link to={accountPage} onClick={() => setMobile(false)}>
                  {staff ? "Admin" : "My Account"}
                </Link>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobile(false)}>
                    Log in
                  </Link>
                  <Link to="/register" onClick={() => setMobile(false)}>
                    Register
                  </Link>
                </>
              )}
              <Link to="/quote" onClick={() => setMobile(false)} className="text-accent">
                Bulk Quote
              </Link>
              <a href={WHATSAPP} target="_blank" rel="noreferrer">
                Contact
              </a>
            </div>
            <CategoryNav onSelect={() => setMobile(false)} />
          </aside>
        </div>
      )}
    </header>
  );
}
function Badge({ n }: { n: number }) {
  return (
    <span className="absolute right-0 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">
      {n}
    </span>
  );
}
