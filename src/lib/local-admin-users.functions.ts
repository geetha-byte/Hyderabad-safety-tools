import { createServerFn } from "@tanstack/react-start";
import * as z from "zod";
import { localDb } from "./local-db.server";
import { requireLocalAdmin } from "./local-admin.server";
import { changeUserRoleInDatabase } from "./local-admin-role.server";
import {
  completePasswordSetup,
  deleteAccount,
  inviteEditor,
  sendPasswordLink,
  setAccountActive,
} from "./local-user-accounts.server";

const pageSchema = z.object({ page: z.number().int().min(1).max(100000) });
const userSchema = z.object({ userId: z.string().uuid() });
const roleSchema = userSchema.extend({ role: z.enum(["user", "editor", "admin"]) });
const activeSchema = userSchema.extend({ active: z.boolean() });
const inviteSchema = z.object({
  email: z.string().trim().email().max(254),
  fullName: z.string().trim().min(1).max(120),
});
const setupSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password: z.string().min(8).max(200),
});

export const listLocalAdminUsers = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => pageSchema.parse(input))
  .handler(async ({ data }) => {
    const actor = await requireLocalAdmin();
    const offset = (data.page - 1) * 20;
    const rows = await localDb`
      SELECT u.id, u.email, u.full_name, u.email_verified, u.is_active, u.created_at,
        u.last_sign_in_at,
        ARRAY(SELECT r.role FROM public.user_roles r WHERE r.user_id = u.id) AS roles
      FROM public.users u
      ORDER BY u.created_at DESC
      LIMIT 21 OFFSET ${offset}
    `;
    return {
      actorId: actor.userId as string,
      hasNext: rows.length > 20,
      users: rows.slice(0, 20).map((user) => {
        const roles = user["roles"] as string[];
        return {
          id: user["id"] as string,
          email: (user["email"] ?? "") as string,
          fullName: (user["full_name"] ?? "") as string,
          verified: user["email_verified"] as boolean,
          active: user["is_active"] as boolean,
          createdAt: user["created_at"] as Date,
          lastSignInAt: user["last_sign_in_at"] as Date | null,
          role: roles.includes("admin")
            ? ("admin" as const)
            : roles.includes("editor")
              ? ("editor" as const)
              : ("user" as const),
        };
      }),
    };
  });

export const changeLocalUserRole = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => roleSchema.parse(input))
  .handler(async ({ data }) => {
    const actor = await requireLocalAdmin();
    return changeUserRoleInDatabase(localDb, actor.userId, data);
  });

export const inviteLocalUser = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => inviteSchema.parse(input))
  .handler(async ({ data }) => {
    await requireLocalAdmin();
    return inviteEditor(data);
  });

export const sendLocalPasswordLink = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => userSchema.parse(input))
  .handler(async ({ data }) => {
    await requireLocalAdmin();
    return sendPasswordLink(data.userId);
  });

export const setLocalUserActive = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => activeSchema.parse(input))
  .handler(async ({ data }) => {
    const actor = await requireLocalAdmin();
    return setAccountActive(actor.userId, data.userId, data.active);
  });

export const deleteLocalUser = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => userSchema.parse(input))
  .handler(async ({ data }) => {
    const actor = await requireLocalAdmin();
    return deleteAccount(actor.userId, data.userId);
  });

// Public on purpose: the one-time emailed token is the proof of identity.
export const completeLocalPasswordSetup = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => setupSchema.parse(input))
  .handler(async ({ data }) => completePasswordSetup(data.token, data.password));
