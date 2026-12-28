import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { LogOut, RotateCcw } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  errorText,
  Field,
  FormError,
  privatePage,
  submitClass,
} from "@/components/site/AccountCard";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { accountQueryOptions } from "@/lib/account";
import { localLogout } from "@/lib/local-auth-api.functions";
import { listMyQuotesFn, saveMyDetailsFn } from "@/lib/local-customers.functions";
import { productsQueryOptions } from "@/lib/products";
import { quoteStatusClass, quoteStatusNames } from "@/lib/quote-status";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/account")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const account = await context.queryClient.fetchQuery({ ...accountQueryOptions, staleTime: 0 });
    if (!account) throw redirect({ to: "/login", search: { from: "/account" } });
    if (account.role !== "user") throw redirect({ to: "/admin" });
  },
  head: () => privatePage("My Account", "Your quote requests and details."),
  component: AccountPage,
});

type Quote = Awaited<ReturnType<typeof listMyQuotesFn>>[number];

function AccountPage() {
  const { data: account } = useQuery(accountQueryOptions);
  const quotes = useQuery({
    queryKey: ["my-quotes"],
    queryFn: () => listMyQuotesFn(),
    staleTime: 0,
  });
  const { data: products } = useQuery(productsQueryOptions);
  const { add, clear } = useStore();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  if (!account) return null;

  async function logOut() {
    await localLogout();
    queryClient.setQueryData(accountQueryOptions.queryKey, null);
    queryClient.removeQueries({ queryKey: ["my-quotes"] });
    clear();
    await navigate({ to: "/" });
  }

  function requestAgain(quote: Quote) {
    const lines = quote.lines.filter((line) => products?.some((p) => p.id === line.productId));
    if (lines.length === 0) {
      toast.error("These products are no longer available.");
      return;
    }
    for (const line of lines) {
      add(line.productId, line.quantity, line.size || undefined, line.colour || undefined);
    }
    if (lines.length < quote.lines.length)
      toast.info("Some products are no longer available and were left out.");
    void navigate({ to: "/quote" });
  }

  return (
    <div className="container-x py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold">My account</h1>
          <p className="mt-1 break-words text-sm text-muted-foreground">{account.email}</p>
        </div>
        <Button variant="outline" className="rounded-none" onClick={() => void logOut()}>
          <LogOut /> Log out
        </Button>
      </div>
      <div className="grid items-start gap-8 xl:grid-cols-[3fr_2fr]">
        <section>
          <h2 className="mb-4 text-xl font-bold">My quote requests</h2>
          {quotes.isPending && <p className="text-sm text-muted-foreground">Loading…</p>}
          {quotes.isError && (
            <FormError message="Your requests could not be loaded. Please refresh the page." />
          )}
          {quotes.data?.length === 0 && (
            <p className="border border-border bg-card p-6 text-sm">
              No requests yet.{" "}
              <Link to="/shop" className="font-semibold underline">
                See all products
              </Link>
            </p>
          )}
          <div className="space-y-4">
            {quotes.data?.map((quote) => (
              <article key={quote.id} className="border border-border bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-semibold">
                    {new Date(quote.createdAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                  <span
                    className={`px-2 py-1 text-xs font-semibold ${quoteStatusClass[quote.status]}`}
                  >
                    {quoteStatusNames[quote.status]}
                  </span>
                </div>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                  {quote.lines.map((line, index) => (
                    <li key={index}>
                      {line.name} × {line.quantity}
                      <span className="text-muted-foreground">
                        {line.size && ` · Size ${line.size}`}
                        {line.colour && ` · ${line.colour}`}
                      </span>
                    </li>
                  ))}
                </ul>
                <Button
                  variant="outline"
                  disabled={!products}
                  className="mt-4 rounded-none"
                  onClick={() => requestAgain(quote)}
                >
                  <RotateCcw /> Request again
                </Button>
              </article>
            ))}
          </div>
        </section>
        <DetailsForm key={account.id} account={account} />
      </div>
    </div>
  );
}

function DetailsForm({
  account,
}: {
  account: { fullName: string; mobile: string; companyName: string; deliveryAddress: string };
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    fullName: account.fullName,
    mobile: account.mobile,
    companyName: account.companyName,
    deliveryAddress: account.deliveryAddress,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await saveMyDetailsFn({ data: form });
      queryClient.setQueryData(accountQueryOptions.queryKey, (old) =>
        old ? { ...old, ...form } : old,
      );
      toast.success("Details saved");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="border border-border bg-card p-6">
      <h2 className="text-xl font-bold">My details</h2>
      <p className="mb-5 mt-1 text-sm text-muted-foreground">
        Filled in for you on the quote form.
      </p>
      <form onSubmit={(event) => void save(event)} className="space-y-5">
        <Field
          id="my-name"
          label="Full name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
          value={form.fullName}
          onChange={(e) => set("fullName", e.target.value)}
        />
        <Field
          id="my-mobile"
          label="Mobile number"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          required
          maxLength={10}
          value={form.mobile}
          onChange={(e) => set("mobile", e.target.value)}
        />
        <Field
          id="my-company"
          label="Company name"
          autoComplete="organization"
          maxLength={160}
          value={form.companyName}
          onChange={(e) => set("companyName", e.target.value)}
        />
        <div className="space-y-2">
          <Label htmlFor="my-address">Delivery address</Label>
          <textarea
            id="my-address"
            rows={3}
            maxLength={500}
            autoComplete="street-address"
            className="w-full border border-input bg-background p-3 text-base outline-none focus:border-accent"
            value={form.deliveryAddress}
            onChange={(e) => set("deliveryAddress", e.target.value)}
          />
        </div>
        <FormError message={error} />
        <Button type="submit" disabled={busy} className={submitClass}>
          {busy ? "Saving…" : "Save details"}
        </Button>
      </form>
      <p className="mt-4 text-sm">
        <Link to="/forgot-password" className="underline">
          Change password
        </Link>
      </p>
    </section>
  );
}
