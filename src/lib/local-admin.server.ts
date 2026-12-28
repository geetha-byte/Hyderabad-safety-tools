import { getLocalSession } from "./local-auth.server";
import { getLocalUserRole, type StaffRole } from "./local-auth-service.server";

async function requireRole(allowed: StaffRole[], message: string) {
  const session = await getLocalSession();

  if (!session) {
    throw new Error("Unauthorized: Login required");
  }

  const role = await getLocalUserRole(session["user_id"]);

  if (!allowed.includes(role)) {
    throw new Error(message);
  }

  return {
    userId: session["user_id"],
    email: session["email"],
    fullName: session["full_name"],
    role,
  };
}

export function requireLocalAdmin() {
  return requireRole(["admin"], "Forbidden: Admin access required");
}

// Admins and product editors: catalogue work only, never users or deletions.
export function requireLocalStaff() {
  return requireRole(["admin", "editor"], "Forbidden: Staff access required");
}
