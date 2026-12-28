import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { completeLocalPasswordSetup } from "@/lib/local-admin-users.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth_/setup")({
  head: () => ({
    meta: [
      { title: "Set Your Password – Manoj Enterprises" },
      { name: "description", content: "Set the password for your Manoj Enterprises account." },
      { name: "robots", content: "noindex,nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: SetupPage,
});

function SetupPage() {
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const found = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (found && /^[a-f0-9]{64}$/.test(found)) setToken(found);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!token) return;
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await completeLocalPasswordSetup({ data: { token, password } });
      window.history.replaceState(window.history.state, "", window.location.pathname);
      setPassword("");
      setConfirm("");
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not set your password. Ask for a new link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container-x grid min-h-[70vh] place-items-center py-12">
      <div className="w-full max-w-md">
        <h1 className="mb-6 text-3xl font-bold">{done ? "Password saved" : "Set your password"}</h1>
        {done ? (
          <Button asChild>
            <Link to="/auth">Go to sign in</Link>
          </Button>
        ) : !token ? (
          <p className="text-muted-foreground">
            Open the link from your email to set your password. If it does not work, ask your store
            administrator for a new one.
          </p>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="new-password">New password (at least 8 characters)</Label>
              <Input
                id="new-password"
                type="password"
                minLength={8}
                maxLength={200}
                required
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm password</Label>
              <Input
                id="confirm-password"
                type="password"
                minLength={8}
                maxLength={200}
                required
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save password"}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
