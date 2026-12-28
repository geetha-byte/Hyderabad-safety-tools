import type { ComponentProps, ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Centred card shared by the login, register and password pages.
export function AccountCard({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="container-x grid min-h-[60vh] place-items-center py-10">
      <div className="w-full max-w-lg border border-border bg-card p-6 shadow-card sm:p-8">
        <h1 className="text-2xl font-extrabold">{title}</h1>
        <p className="mb-6 mt-2 text-sm text-muted-foreground">{intro}</p>
        {children}
      </div>
    </div>
  );
}

export function Field({
  id,
  label,
  ...input
}: { id: string; label: string } & ComponentProps<typeof Input>) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} className="h-12 rounded-none bg-background text-base" {...input} />
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
    >
      {message}
    </p>
  );
}

export const submitClass =
  "h-12 w-full rounded-none bg-accent font-bold text-accent-foreground hover:bg-accent/90";

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

export const privatePage = (title: string, description: string) => ({
  meta: [
    { title: `${title} – Manoj Enterprises` },
    { name: "description", content: description },
    { name: "robots", content: "noindex,nofollow" },
    { name: "referrer", content: "no-referrer" },
  ],
});
