import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { MessageCircle, Minus, Plus } from "lucide-react";
import { accountQueryOptions } from "@/lib/account";
import { useStore } from "@/lib/store";
import { cartLineKey } from "@/lib/product-options";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { productsQueryOptions } from "@/lib/products";
import { submitLocalQuote, createQuoteDownloadReference } from "@/lib/local-quotes.functions";
import { downloadQuotePdf } from "@/lib/quote-pdf";

export const Route = createFileRoute("/quote")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { product?: string; size?: string; colour?: string } => {
    const text = (key: string) => {
      const value = s[key];
      return typeof value === "string" || typeof value === "number" ? String(value) : "";
    };
    // Older links joined the choices to the name: "Name · Size 8 · Colour Black".
    const old = /^(.*?)(?: · Size (.*?))?(?: · Colour (.*))?$/.exec(text("product"));
    const product = old?.[1] ?? "";
    const size = text("size") || old?.[2] || "";
    const colour = text("colour") || old?.[3] || "";
    return {
      ...(product ? { product } : {}),
      ...(size ? { size } : {}),
      ...(colour ? { colour } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Request a Bulk Quote – Manoj Enterprises" },
      {
        name: "description",
        content: "Get bulk and corporate pricing on PPE and industrial safety equipment.",
      },
    ],
  }),
  component: Quote,
});

const field =
  "h-12 w-full rounded-none border border-input bg-card px-4 text-sm outline-none focus:border-accent";

const MAX_QTY = 100000;

function QuantityBox({
  name,
  value,
  disabled,
  onChange,
}: {
  name: string;
  value: number;
  disabled: boolean;
  onChange: (qty: number) => void;
}) {
  // Holds what is being typed, so the box can be empty for a moment.
  const [draft, setDraft] = useState<string | null>(null);
  const change = (qty: number) => {
    setDraft(null);
    onChange(Math.min(MAX_QTY, Math.max(1, qty)));
  };
  const button = "grid h-11 w-11 place-items-center disabled:opacity-40";
  return (
    <div className="flex shrink-0 items-center border border-border bg-card">
      <button
        type="button"
        aria-label={`Decrease quantity of ${name}`}
        disabled={disabled || value <= 1}
        onClick={() => change(value - 1)}
        className={button}
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        aria-label={`Quantity of ${name}`}
        inputMode="numeric"
        disabled={disabled}
        value={draft ?? String(value)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
          setDraft(digits);
          if (Number(digits) > 0) onChange(Math.min(MAX_QTY, Number(digits)));
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(e) => {
          // Enter confirms the number instead of sending the form.
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        className="h-11 w-16 bg-transparent text-center text-base font-bold outline-none focus:ring-2 focus:ring-accent"
      />
      <button
        type="button"
        aria-label={`Increase quantity of ${name}`}
        disabled={disabled || value >= MAX_QTY}
        onClick={() => change(value + 1)}
        className={button}
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

function Quote() {
  const { product, size, colour } = Route.useSearch();
  const { cart, setQty, add } = useStore();
  const [selectedQty, setSelectedQty] = useState(1);
  const { data: products } = useSuspenseQuery(productsQueryOptions);

  const [form, setForm] = useState({
    name: "",
    company: "",
    email: "",
    mobile: "",
    notes: "",
    address: "",
  });
  const { data: account } = useQuery(accountQueryOptions);
  // Fills in the saved details, but never over something already typed.
  useEffect(() => {
    if (!account) return;
    setForm((current) => ({
      ...current,
      name: current.name || account.fullName,
      company: current.company || account.companyName,
      email: current.email || account.email,
      mobile: current.mobile || account.mobile,
      address: current.address || account.deliveryAddress,
    }));
  }, [account]);

  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedQuote, setSavedQuote] = useState("");

  const cartItems = cart
    .map((line) => {
      const p = products.find((item) => item.id === line.id);
      if (!p) return null;

      return {
        id: line.id,
        name: p.name,
        sku: p.sku,
        qty: line.qty,
        size: line.size,
        colour: line.colour,
      };
    })
    .filter((item) => item !== null);

  const selectedProduct = product
    ? products.find((p) => p.slug === product || p.name === product)
    : undefined;

  const selectedItem = selectedProduct && {
    id: selectedProduct.id,
    name: selectedProduct.name,
    sku: selectedProduct.sku,
    qty: selectedQty,
    size,
    colour,
  };
  const items =
    selectedItem && !cartItems.some((item) => cartLineKey(item) === cartLineKey(selectedItem))
      ? [selectedItem, ...cartItems]
      : cartItems;

  useEffect(() => {
    setSavedQuote("");
  }, [cart]);

  const loggedOut = account === null;
  // The chosen product goes into the cart, so logging in or registering never loses it.
  function keepProducts() {
    if (selectedItem && items.includes(selectedItem)) {
      add(selectedItem.id, selectedItem.qty, selectedItem.size, selectedItem.colour);
    }
    localStorage.setItem("hst-quote-next", String(Date.now()));
  }

  const set =
    (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((current) => ({ ...current, [key]: e.target.value }));

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");

    if (!/^[6-9]\d{9}$/.test(form.mobile)) {
      setErr("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    if (items.length === 0) {
      setErr("Please add products to your cart before requesting a quote.");
      return;
    }

    try {
      setSaving(true);

      const result = await submitLocalQuote({
        data: {
          customerName: form.name,
          companyName: form.company,
          email: form.email,
          mobile: form.mobile,
          notes: form.notes,
          deliveryAddress: form.address,
          items: items.map((item) => ({
            id: item.id,
            qty: item.qty,
            ...(item.size ? { size: item.size } : {}),
            ...(item.colour ? { colour: item.colour } : {}),
          })),
        },
      });
      const { downloadNumber } = await createQuoteDownloadReference({
        data: { quoteId: result.id },
      });

      await downloadQuotePdf({ ...result, downloadNumber });

      setSavedQuote(result.id);
    } catch (error) {
      setErr(
        error instanceof Error
          ? error.message
          : "Unable to submit your quotation request. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <section className="bg-hero border-b border-border py-16 text-foreground">
        <div className="container-x">
          <h1 className="text-4xl font-extrabold md:text-5xl">Request a Bulk Quote</h1>
          <p className="mt-3 max-w-xl opacity-80">
            Tell us what your team needs. We'll reply with pricing and availability.
          </p>
        </div>
      </section>

      <form
        onSubmit={send}
        className="container-x -mt-8 mb-20 grid max-w-3xl gap-5 rounded-none bg-card p-8 shadow-lift"
      >
        {loggedOut && (
          <div className="border border-accent bg-accent/10 p-5">
            <p className="font-bold">Log in to send your quote request</p>
            <p className="mt-1 text-sm">Your products stay saved while you log in or register.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                to="/login"
                search={{ from: "/quote" }}
                onClick={keepProducts}
                className="bg-accent px-6 py-3 font-bold text-accent-foreground"
              >
                Log in
              </Link>
              <Link
                to="/register"
                onClick={keepProducts}
                className="border border-border bg-card px-6 py-3 font-bold"
              >
                Create an account
              </Link>
            </div>
          </div>
        )}
        <div hidden={loggedOut} className="grid gap-4 sm:grid-cols-2">
          <input
            required
            minLength={2}
            placeholder="Full Name"
            className={field}
            value={form.name}
            onChange={set("name")}
          />
          <input
            placeholder="Company Name"
            className={field}
            value={form.company}
            onChange={set("company")}
          />
          <input
            required
            type="email"
            placeholder="Email"
            className={field}
            value={form.email}
            onChange={set("email")}
          />
          <input
            required
            inputMode="numeric"
            maxLength={10}
            placeholder="Mobile Number"
            className={field}
            value={form.mobile}
            onChange={set("mobile")}
          />
        </div>

        <div>
          <p className="mb-3 font-bold">Products requested</p>

          {items.length === 0 ? (
            <p className="rounded border border-border p-4 text-sm text-muted-foreground">
              No product selected yet. Open a product and press "Request price".{" "}
              <Link to="/shop" className="font-semibold text-accent underline">
                See all products
              </Link>
            </p>
          ) : (
            <div className="space-y-3">
              {items.map((item, index) => (
                <div
                  key={`${item.id}-${index}`}
                  className="flex items-start justify-between gap-3 border border-border p-3"
                >
                  <div>
                    <p className="font-semibold">{item.name}</p>

                    {item.size && <p className="text-xs">Size: {item.size}</p>}
                    {item.colour && <p className="text-xs">Colour: {item.colour}</p>}
                  </div>
                  <QuantityBox
                    name={item.name}
                    value={item.qty}
                    disabled={saving}
                    onChange={(qty) => {
                      if (item === selectedItem) {
                        setSelectedQty(qty);
                        setSavedQuote("");
                      } else {
                        setQty(item.id, item.size, qty, item.colour);
                      }
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <textarea
          hidden={loggedOut}
          aria-label="Delivery address (optional)"
          placeholder="Delivery address (optional)"
          rows={2}
          maxLength={500}
          autoComplete="street-address"
          className="w-full rounded-none border border-input bg-card p-4 text-sm outline-none focus:border-accent"
          value={form.address}
          onChange={set("address")}
        />

        <textarea
          hidden={loggedOut}
          placeholder="Additional requirements"
          rows={4}
          className="w-full rounded-none border border-input bg-card p-4 text-sm outline-none focus:border-accent"
          value={form.notes}
          onChange={set("notes")}
        />

        {err && <p className="text-sm font-semibold text-destructive">{err}</p>}

        {savedQuote && (
          <div className="border border-green-600 p-4 text-sm">
            <p className="font-bold text-green-700">Quotation request submitted successfully!</p>
            <p className="mt-1">Reference: {savedQuote}</p>
            <p className="mt-1">
              Your request has been saved. We will contact you with the quotation.
            </p>
          </div>
        )}

        <button
          type="submit"
          hidden={loggedOut}
          disabled={saving || items.length === 0 || !!savedQuote}
          className="bg-accent-gradient flex items-center justify-center gap-2 rounded-none py-4 font-bold text-accent-foreground shadow-glow disabled:opacity-50"
        >
          <MessageCircle className="h-5 w-5" />
          {saving ? "Submitting..." : savedQuote ? "Request Submitted" : "Submit Quote Request"}
        </button>

        <p className="text-center text-xs text-muted-foreground">
          Your cart products, quantities, sizes and colours are included automatically.
        </p>
      </form>
    </div>
  );
}
