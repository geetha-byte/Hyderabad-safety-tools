import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ChangeEvent, type FormEvent } from "react";
import {
  AccountCard,
  errorText,
  Field,
  FormError,
  privatePage,
  submitClass,
} from "@/components/site/AccountCard";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { registerCustomerFn } from "@/lib/local-customers.functions";

export const Route = createFileRoute("/register")({
  head: () =>
    privatePage("Create an Account", "Register for a Manoj Enterprises customer account."),
  component: RegisterPage,
});

const empty = {
  fullName: "",
  email: "",
  mobile: "",
  companyName: "",
  deliveryAddress: "",
  password: "",
  confirm: "",
};

function RegisterPage() {
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const bind = (key: keyof typeof empty) => ({
    id: `register-${key}`,
    value: form[key],
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = e.target.value;
      setForm((current) => ({ ...current, [key]: value }));
    },
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (form.password !== form.confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const { confirm: _confirm, ...data } = form;
      await registerCustomerFn({ data });
      setSentTo(form.email.trim());
      setForm(empty);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <AccountCard title="Check your email" intro={`We sent an email to ${sentTo}.`}>
        <p className="text-sm leading-relaxed">
          Open it and press <strong>Confirm my email</strong>, then log in. The link works for 24
          hours. If you do not see the email in a few minutes, please check the spam folder.
        </p>
        <Button asChild className={`mt-6 ${submitClass}`}>
          <Link to="/login">Go to login</Link>
        </Button>
      </AccountCard>
    );
  }

  return (
    <AccountCard
      title="Create an account"
      intro="Follow your quote requests and skip typing your details each time."
    >
      <form onSubmit={(event) => void submit(event)} className="space-y-5">
        <Field
          label="Full name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
          {...bind("fullName")}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Email" type="email" autoComplete="email" required {...bind("email")} />
          <Field
            label="Mobile number"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            required
            maxLength={10}
            {...bind("mobile")}
          />
        </div>
        <Field
          label="Company name (optional)"
          autoComplete="organization"
          maxLength={160}
          {...bind("companyName")}
        />
        <div className="space-y-2">
          <Label htmlFor="register-deliveryAddress">Delivery address (optional)</Label>
          <textarea
            rows={3}
            maxLength={500}
            autoComplete="street-address"
            className="w-full border border-input bg-background p-3 text-base outline-none focus:border-accent"
            {...bind("deliveryAddress")}
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Password (8 or more characters)"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={200}
            {...bind("password")}
          />
          <Field
            label="Repeat password"
            type="password"
            autoComplete="new-password"
            required
            {...bind("confirm")}
          />
        </div>
        <FormError message={error} />
        <Button type="submit" disabled={busy} className={submitClass}>
          {busy ? "Please wait…" : "Create account"}
        </Button>
        <p className="text-xs text-muted-foreground">
          We use these details for your quotes and account. See our{" "}
          <Link to="/policies" className="underline">
            policies
          </Link>
          .
        </p>
      </form>
      <p className="mt-5 text-sm">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold underline">
          Log in
        </Link>
      </p>
    </AccountCard>
  );
}
