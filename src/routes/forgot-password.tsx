import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import {
  AccountCard,
  errorText,
  Field,
  FormError,
  privatePage,
  submitClass,
} from "@/components/site/AccountCard";
import { Button } from "@/components/ui/button";
import { requestPasswordResetFn } from "@/lib/local-customers.functions";

export const Route = createFileRoute("/forgot-password")({
  head: () => privatePage("Forgot Password", "Get a link to choose a new password."),
  component: ForgotPage,
});

function ForgotPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await requestPasswordResetFn({ data: { email } });
      setSent(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountCard title="Forgot password" intro="We will email you a link to choose a new password.">
      {sent ? (
        <p role="status" className="text-sm leading-relaxed">
          If an account exists for {email.trim()}, the link is on its way. Please check the spam
          folder too.
        </p>
      ) : (
        <form onSubmit={(event) => void submit(event)} className="space-y-5">
          <Field
            id="forgot-email"
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <FormError message={error} />
          <Button type="submit" disabled={busy} className={submitClass}>
            {busy ? "Please wait…" : "Send the link"}
          </Button>
        </form>
      )}
      <p className="mt-5 text-sm">
        <Link to="/login" className="underline">
          Back to login
        </Link>
      </p>
    </AccountCard>
  );
}
