import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ClipboardList,
  ExternalLink,
  FileText,
  LayoutDashboard,
  LoaderCircle,
  Image as ImageIcon,
  LogOut,
  Menu,
  Package,
  Tags,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { localCurrentSession, localLogout } from "@/lib/local-auth-api.functions";

const links = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, adminOnly: false },
  { to: "/admin-quotes", label: "Quote requests", icon: ClipboardList, adminOnly: true },
  { to: "/admin-products", label: "Products", icon: Package, adminOnly: false },
  { to: "/admin-categories", label: "Categories", icon: Tags, adminOnly: false },
  { to: "/admin-policies", label: "Policies", icon: FileText, adminOnly: true },
  { to: "/admin-branding", label: "Logo & favicon", icon: ImageIcon, adminOnly: true },
  { to: "/admin-users", label: "Users & roles", icon: Users, adminOnly: true },
] as const;

const itemClass = "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold";

export function AdminShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Only decides what is shown; the server checks the role again on every action.
  const { data: me, isLoading } = useQuery({
    queryKey: ["admin-me"],
    queryFn: () => localCurrentSession(),
    gcTime: 0,
  });
  const hasAccess = me?.role === "admin" || me?.role === "editor";

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await localLogout();
    navigate({ to: "/auth", replace: true });
  }

  const menu = (
    <div className="flex h-full flex-col bg-navy-deep text-navy-deep-foreground">
      <div className="border-b border-white/10 px-5 py-5">
        <p className="font-extrabold">Manoj Enterprises</p>
        <p className="mt-0.5 text-xs uppercase tracking-widest text-accent">Admin</p>
      </div>
      <nav aria-label="Admin" className="flex-1 space-y-1 overflow-y-auto p-3">
        {hasAccess &&
          links
            .filter((link) => !link.adminOnly || me?.role === "admin")
            .map(({ to, label, icon: Icon }) => {
              const active = location.pathname === to;
              return (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMenuOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`${itemClass} ${active ? "bg-accent text-accent-foreground" : "hover:bg-white/10"}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </Link>
              );
            })}
      </nav>
      <div className="space-y-1 border-t border-white/10 p-3">
        <a href="/" target="_blank" rel="noreferrer" className={`${itemClass} hover:bg-white/10`}>
          <ExternalLink className="h-4 w-4 shrink-0" />
          View website
        </a>
        <button
          type="button"
          onClick={() => void signOut()}
          className={`${itemClass} hover:bg-white/10`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Sign out
        </button>
        {me && <p className="truncate px-3 pt-2 text-xs text-navy-deep-muted">{me.email}</p>}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background lg:pl-60">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">{menu}</aside>
      <div className="sticky top-0 z-30 flex items-center gap-3 bg-navy-deep px-4 py-3 text-navy-deep-foreground lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open admin menu"
          onClick={() => setMenuOpen(true)}
        >
          <Menu />
        </Button>
        <span className="font-bold">Manoj Enterprises Admin</span>
      </div>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-64 border-0 p-0 text-navy-deep-foreground">
          <SheetTitle className="sr-only">Admin menu</SheetTitle>
          <SheetDescription className="sr-only">Links to the admin pages</SheetDescription>
          {menu}
        </SheetContent>
      </Sheet>
      {isLoading ? (
        <div className="grid min-h-64 place-items-center">
          <LoaderCircle className="h-8 w-8 animate-spin text-accent" aria-label="Loading" />
        </div>
      ) : hasAccess ? (
        children
      ) : (
        <div className="container-x py-16 text-center">
          <h1 className="text-2xl font-bold">No access</h1>
          <p className="mt-3 text-muted-foreground">
            This account cannot manage the store. Ask an administrator to change your role.
          </p>
          <Button variant="outline" className="mt-6" onClick={() => void signOut()}>
            Sign in with another account
          </Button>
        </div>
      )}
    </div>
  );
}
