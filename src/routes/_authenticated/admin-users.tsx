import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, LoaderCircle, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import {
  changeLocalUserRole,
  deleteLocalUser,
  inviteLocalUser,
  listLocalAdminUsers,
  sendLocalPasswordLink,
  setLocalUserActive,
} from "@/lib/local-admin-users.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/admin-users")({
  head: () => ({
    meta: [
      { title: "Users & Roles – Manoj Enterprises" },
      { name: "description", content: "Manage store staff accounts and roles." },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: UsersPage,
});

const OWNER_EMAIL = "manojenterprisesinfo@gmail.com";
const roleNames = { user: "No access", editor: "Product editor", admin: "Admin" } as const;
const roleHelp = {
  user: "They will not be able to manage anything.",
  editor: "They can add and edit products and categories, but cannot delete them or manage users.",
  admin: "They get full access, including deleting products and managing users.",
} as const;
type Role = keyof typeof roleNames;
type Pending = {
  title: string;
  text: string;
  label: string;
  done: string;
  run: () => Promise<unknown>;
};

const dateTime = (value: Date | string) =>
  new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

function UsersPage() {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [adding, setAdding] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const { data, error, isLoading } = useQuery({
    queryKey: ["admin-users", page],
    queryFn: () => listLocalAdminUsers({ data: { page } }),
    retry: false,
  });

  async function perform(run: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await run();
      toast.success(done);
      await client.invalidateQueries({ queryKey: ["admin-users"] });
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function invite(event: FormEvent) {
    event.preventDefault();
    const sent = await perform(
      () => inviteLocalUser({ data: { email, fullName } }),
      `Setup link sent to ${email}`,
    );
    if (!sent) return;
    setFullName("");
    setEmail("");
    setAdding(false);
  }

  return (
    <div>
      <header className="border-b border-border bg-card">
        <div className="container-x flex flex-wrap items-center justify-between gap-4 py-5">
          <h1 className="flex items-center gap-3 text-2xl font-bold">
            <Users className="text-accent" />
            Users & roles
          </h1>
          <div className="flex flex-wrap gap-2">
            {data && (
              <Button
                onClick={() => setAdding(!adding)}
                className="bg-accent text-accent-foreground hover:bg-accent/90"
              >
                <UserPlus />
                Add user
              </Button>
            )}
          </div>
        </div>
      </header>
      <main className="container-x space-y-5 py-8">
        {adding && (
          <form
            onSubmit={(event) => void invite(event)}
            className="space-y-4 border border-border bg-card p-5"
          >
            <div>
              <h2 className="font-bold">Add a product editor</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                We email them a link to set their own password. {roleHelp.editor} To make someone an
                admin, change their role after they have set their password.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="staff-name">Full name</Label>
                <Input
                  id="staff-name"
                  required
                  maxLength={120}
                  autoComplete="off"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="staff-email">Email</Label>
                <Input
                  id="staff-email"
                  type="email"
                  required
                  autoComplete="off"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy}>
                {busy ? "Sending…" : "Send setup link"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </div>
          </form>
        )}
        {isLoading && (
          <LoaderCircle className="animate-spin text-accent" aria-label="Loading users" />
        )}
        {error && (
          <p role="alert" className="text-destructive">
            {error.message}
          </p>
        )}
        {data && (
          <>
            <div className="divide-y divide-border border border-border bg-card">
              {data.users.map((user) => {
                const isOwner = user.email.toLowerCase() === OWNER_EMAIL;
                const locked = isOwner || user.id === data.actorId;
                const status = !user.active
                  ? "Deactivated"
                  : user.verified
                    ? "Active"
                    : "Waiting for password setup";
                return (
                  <div
                    key={user.id}
                    className="flex flex-wrap items-center justify-between gap-4 p-5"
                  >
                    <div className="min-w-0">
                      <p className="break-all font-semibold">
                        {user.fullName || user.email}
                        {isOwner && <span className="ml-2 text-xs text-accent">Owner</span>}
                      </p>
                      {user.fullName && (
                        <p className="break-all text-sm text-muted-foreground">{user.email}</p>
                      )}
                      <p className="mt-1 text-sm text-muted-foreground">
                        {status} · Last sign-in:{" "}
                        {user.lastSignInAt ? dateTime(user.lastSignInAt) : "not recorded yet"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Select
                        value={user.role}
                        disabled={busy || locked}
                        onValueChange={(value) => {
                          if (!(value in roleNames) || value === user.role) return;
                          const role = value as Role;
                          setPending({
                            title: `Change role to ${roleNames[role]}?`,
                            text: `${user.email}: ${roleHelp[role]}`,
                            label: "Change role",
                            done: "Role changed",
                            run: () => changeLocalUserRole({ data: { userId: user.id, role } }),
                          });
                        }}
                      >
                        <SelectTrigger aria-label={`Role for ${user.email}`} className="w-40">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="editor">{roleNames.editor}</SelectItem>
                          <SelectItem value="admin" disabled={!user.verified}>
                            {roleNames.admin}
                          </SelectItem>
                          <SelectItem value="user">{roleNames.user}</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        variant="outline"
                        disabled={busy || !user.active}
                        onClick={() =>
                          setPending({
                            title: user.verified
                              ? "Send a password reset link?"
                              : "Send the setup link again?",
                            text: `We will email a new link to ${user.email}. It works once, for 24 hours. Older links stop working.`,
                            label: "Send link",
                            done: `Link sent to ${user.email}`,
                            run: () => sendLocalPasswordLink({ data: { userId: user.id } }),
                          })
                        }
                      >
                        {user.verified ? "Reset password" : "Resend link"}
                      </Button>
                      {!locked && (
                        <>
                          <Button
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              setPending({
                                title: user.active
                                  ? "Deactivate this user?"
                                  : "Activate this user?",
                                text: user.active
                                  ? `${user.email} will be signed out and cannot sign in until you activate them again.`
                                  : `${user.email} will be able to sign in again.`,
                                label: user.active ? "Deactivate" : "Activate",
                                done: user.active ? "User deactivated" : "User activated",
                                run: () =>
                                  setLocalUserActive({
                                    data: { userId: user.id, active: !user.active },
                                  }),
                              })
                            }
                          >
                            {user.active ? "Deactivate" : "Activate"}
                          </Button>
                          <Button
                            variant="outline"
                            className="text-destructive"
                            disabled={busy}
                            onClick={() =>
                              setPending({
                                title: "Delete this user?",
                                text: `${user.email} will be removed permanently. Products they added stay in the store.`,
                                label: "Delete user",
                                done: "User deleted",
                                run: () => deleteLocalUser({ data: { userId: user.id } }),
                              })
                            }
                          >
                            Delete
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-end gap-4">
              <Button
                variant="outline"
                size="icon"
                aria-label="Previous page"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft />
              </Button>
              <span className="text-sm">Page {page}</span>
              <Button
                variant="outline"
                size="icon"
                aria-label="Next page"
                disabled={!data.hasNext}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          </>
        )}
      </main>
      <AlertDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setPending(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pending?.title}</AlertDialogTitle>
            <AlertDialogDescription>{pending?.text}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                if (pending) void perform(pending.run, pending.done).then(() => setPending(null));
              }}
            >
              {busy ? "Please wait…" : pending?.label}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
