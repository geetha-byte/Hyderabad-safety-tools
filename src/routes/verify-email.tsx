import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  AccountCard,
  errorText,
  FormError,
  privatePage,
  submitClass,
} from "@/components/site/AccountCard";
import { Button } from "@/components/ui/button";
import { confirmEmailFn } from "@/lib/local-customers.functions";

export const Route = createFileRoute("/verify-email")({
  head: () => privatePage("Confirm Your Email", "Confirm your email address."),
  component: VerifyPage,
});

function VerifyPage() {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setToken(new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
  }, []);

  // A button press is needed, because some mail programs open links by themselves.
  async function confirm() {
    setBusy(true);
    setError("");
    try {
      await confirmEmailFn({ data: { token } });
      setDone(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AccountCard title="Email confirmed" intro="Your account is ready. You can log in now.">
        <Button asChild className={submitClass}>
          <Link to="/login">Log in</Link>
        </Button>
      </AccountCard>
    );
  }

  return (
    <AccountCard
      title="Confirm your email"
      intro="Only confirm if you created an account with Manoj Enterprises yourself."
    >
      <div className="space-y-5">
        <FormError message={error} />
        <Button disabled={busy || !token} onClick={() => void confirm()} className={submitClass}>
          {busy ? "Please wait…" : "Confirm my email"}
        </Button>
        <p className="text-sm">
          <Link to="/login" className="underline">
            Go to login
          </Link>
        </p>
      </div>
    </AccountCard>
  );
}
