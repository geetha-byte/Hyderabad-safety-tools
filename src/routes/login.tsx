import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  AccountCard,
  errorText,
  Field,
  FormError,
  privatePage,
  submitClass,
} from "@/components/site/AccountCard";
import { Button } from "@/components/ui/button";
import { accountQueryOptions } from "@/lib/account";
import { localLogin } from "@/lib/local-auth-api.functions";
import { resendConfirmationFn } from "@/lib/local-customers.functions";

export const Route = createFileRoute("/login")({
  // Only addresses on this website are accepted for going back after login.
  validateSearch: (s: Record<string, unknown>): { from?: string } => {
    const from = s["from"];
    return typeof from === "string" && /^\/(?![/\\])/.test(from) ? { from } : {};
  },
  head: () => privatePage("Log In", "Log in to your Manoj Enterprises account."),
  component: LoginPage,
});

function LoginPage() {
  const { from } = Route.useSearch();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const unconfirmed = error.includes("verify your email");
  const { data: account } = useQuery(accountQueryOptions);
  const staffSignedIn = !!account && account.role !== "user";

  // Runs after logging in, and also for a customer who is already logged in.
  useEffect(() => {
    if (!account || account.role !== "user") return;
    // Someone who came from the quote page to register goes back there, for one day.
    const quoteNext = Number(localStorage.getItem("hst-quote-next")) > Date.now() - 86_400_000;
    localStorage.removeItem("hst-quote-next");
    router.history.replace(from ?? (quoteNext ? "/quote" : "/account"));
  }, [account, from, router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await localLogin({ data: { email, password, area: "customer" } });
      // The effect above then opens the right page.
      await queryClient.fetchQuery({ ...accountQueryOptions, staleTime: 0 });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    try {
      await resendConfirmationFn({ data: { email } });
      setError("");
      setNotice(
        "We sent a new confirmation link. Please check your email, including the spam folder.",
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountCard
      title="Log in"
      intro={
        from === "/quote"
          ? "Log in to send your quote request. Your products are saved."
          : "See your quote requests and use your saved details."
      }
    >
      {staffSignedIn && (
        <p className="mb-5 border border-border bg-secondary/40 p-3 text-sm">
          You are signed in to the admin in this browser.{" "}
          <Link to="/admin" className="font-semibold underline">
            Open the admin
          </Link>
        </p>
      )}
      <form onSubmit={(event) => void submit(event)} className="space-y-5">
        <Field
          id="login-email"
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          id="login-password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <FormError message={error} />
        {error.includes("staff account") && (
          <Link to="/auth" className="block text-sm font-semibold underline">
            Go to staff sign-in
          </Link>
        )}
        {unconfirmed && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void resend()}
            className="w-full rounded-none"
          >
            Send a new confirmation link
          </Button>
        )}
        {notice && (
          <p role="status" className="text-sm font-semibold text-green-700">
            {notice}
          </p>
        )}
        <Button type="submit" disabled={busy} className={submitClass}>
          {busy ? "Please wait…" : "Log in"}
        </Button>
      </form>
      <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm">
        <Link to="/forgot-password" className="underline">
          Forgot password?
        </Link>
        <Link to="/register" className="font-semibold underline">
          New here? Create an account
        </Link>
      </div>
    </AccountCard>
  );
}
