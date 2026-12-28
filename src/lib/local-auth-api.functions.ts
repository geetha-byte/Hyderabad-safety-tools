import { createServerFn } from "@tanstack/react-start";
import * as z from "zod";
import { getLocalUserRole, loginLocalUser, logoutLocalUser } from "./local-auth-service.server";
import { getLocalSession } from "./local-auth.server";
import { limitAttempts, visitorAddress } from "./rate-limit.server";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  area: z.enum(["customer", "staff"]).default("staff"),
});

export const localLogin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => loginSchema.parse(input))
  .handler(async ({ data }) => {
    limitAttempts(`login:${data.email.trim().toLowerCase()}:${visitorAddress()}`, 10, 15);
    return await loginLocalUser(data.email, data.password, data.area);
  });

export const localLogout = createServerFn({ method: "POST" }).handler(async () => {
  await logoutLocalUser();
  return { success: true };
});

export const localCurrentSession = createServerFn({ method: "GET" }).handler(async () => {
  const session = await getLocalSession();
  if (!session) return null;
  return {
    id: session["user_id"],
    email: session["email"],
    fullName: session["full_name"],
    role: await getLocalUserRole(session["user_id"]),
  };
});
