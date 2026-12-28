import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { localCurrentSession } from "@/lib/local-auth-api.functions";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const user = await localCurrentSession();

    if (!user) {
      throw redirect({
        to: "/auth",
        search: { redirect: location.href },
      });
    }
    // Customers have their own page and never see the admin.
    if (user.role === "user") throw redirect({ to: "/account" });
  },
  component: () => (
    <AdminShell>
      <Outlet />
    </AdminShell>
  ),
});
