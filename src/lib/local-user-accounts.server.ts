import { createHash, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import { localDb } from "./local-db.server";
import { hashPassword } from "./local-auth-service.server";

const OWNER_EMAIL = "manojenterprisesinfo@gmail.com";
const SETUP_URL = "https://manojenterprises.shop/auth/setup";
const LINK_HOURS = 24;

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function sendAccountEmail(mail: {
  to: string;
  subject: string;
  intro: string;
  action: string;
  link: string;
  outro: string;
}) {
  const host = process.env["SMTP_HOST"];
  const user = process.env["SMTP_USER"];
  const pass = process.env["SMTP_PASS"];
  const from = process.env["SMTP_FROM"] || user;
  if (!host || !user || !pass || !from) throw new Error("SMTP configuration is incomplete.");
  await nodemailer
    .createTransport({
      host,
      port: Number(process.env["SMTP_PORT"] || 587),
      secure: process.env["SMTP_SECURE"] === "true",
      auth: { user, pass },
    })
    .sendMail({
      from: `"Manoj Enterprises" <${from}>`,
      to: mail.to,
      subject: mail.subject,
      text: `${mail.intro}\n\n${mail.action}: ${mail.link}\n\n${mail.outro}`,
      html: `<p>${mail.intro}</p><p><a href="${mail.link}">${mail.action}</a></p><p>${mail.outro}</p>`,
    });
}

export const LINK_NOTE = `This link works once and expires in ${LINK_HOURS} hours. If you were not expecting this email, you can ignore it.`;

async function sendSetupEmail(to: string, token: string, kind: "invite" | "reset") {
  await sendAccountEmail({
    to,
    subject: kind === "invite" ? "Your Manoj Enterprises staff account" : "Reset your password",
    intro:
      kind === "invite"
        ? "You have been invited to help manage the Manoj Enterprises online store."
        : "A password reset was requested for your Manoj Enterprises account.",
    action: kind === "invite" ? "Set your password" : "Choose a new password",
    // The token sits after # so browsers never send it to servers or in referrers.
    link: `${SETUP_URL}#token=${token}`,
    outro: LINK_NOTE,
  });
}

export async function issueToken(userId: string) {
  const token = randomBytes(32).toString("hex");
  await localDb`DELETE FROM public.password_reset_tokens WHERE user_id = ${userId}`;
  await localDb`
    INSERT INTO public.password_reset_tokens (user_id, token_hash, expires_at)
    VALUES (${userId}, ${hashToken(token)}, NOW() + (${LINK_HOURS} * INTERVAL '1 hour'))
  `;
  return token;
}

export async function inviteEditor(data: { email: string; fullName: string }) {
  const email = data.email.trim().toLowerCase();
  // Unusable random password; the account cannot sign in until the emailed link is used.
  const placeholder = await hashPassword(randomBytes(32).toString("hex"));
  const userId = await localDb.begin(async (tx) => {
    const created = await tx`
      INSERT INTO public.users (email, password_hash, full_name)
      SELECT ${email}, ${placeholder}, ${data.fullName.trim()}
      WHERE NOT EXISTS (SELECT 1 FROM public.users WHERE lower(email) = ${email})
      RETURNING id
    `;
    const id = created[0]?.["id"] as string | undefined;
    if (!id) throw new Error("A user with this email already exists.");
    await tx`INSERT INTO public.user_roles (user_id, role) VALUES (${id}, 'editor')`;
    return id;
  });
  try {
    await sendSetupEmail(email, await issueToken(userId), "invite");
  } catch (error) {
    console.error("Staff invitation email failed", error);
    await localDb`DELETE FROM public.users WHERE id = ${userId}`;
    throw new Error("The email could not be sent, so the user was not added.");
  }
  return { success: true };
}

export async function sendPasswordLink(userId: string) {
  const rows = await localDb`
    SELECT email, email_verified, is_active FROM public.users WHERE id = ${userId}
  `;
  const user = rows[0];
  if (!user) throw new Error("User not found.");
  if (!user["is_active"]) throw new Error("Activate this user first.");
  try {
    const token = await issueToken(userId);
    await sendSetupEmail(user["email"], token, user["email_verified"] ? "reset" : "invite");
  } catch (error) {
    console.error("Staff password email failed", error);
    await localDb`DELETE FROM public.password_reset_tokens WHERE user_id = ${userId}`;
    throw new Error("The email could not be sent.");
  }
  return { success: true };
}

async function changeAccount(actorId: string, userId: string, action: "on" | "off" | "delete") {
  await localDb.begin(async (tx) => {
    // Same lock as role changes, so the last administrator can never be removed.
    await tx`SELECT pg_advisory_xact_lock(73190421, 1)`;
    const rows = await tx`SELECT email FROM public.users WHERE id = ${userId} FOR UPDATE`;
    const target = rows[0];
    if (!target) throw new Error("User not found.");
    if (actorId === userId) throw new Error("You cannot do this to your own account.");
    if (String(target["email"]).toLowerCase() === OWNER_EMAIL)
      throw new Error("The store owner's account cannot be changed.");
    if (action === "on") {
      await tx`UPDATE public.users SET is_active = TRUE, updated_at = NOW() WHERE id = ${userId}`;
      return;
    }
    const others = await tx`
      SELECT 1 FROM public.user_roles r JOIN public.users u ON u.id = r.user_id
      WHERE r.role = 'admin' AND u.is_active AND u.email_verified AND u.id <> ${userId}
      LIMIT 1
    `;
    if (others.length === 0) throw new Error("At least one administrator must remain.");
    await tx`DELETE FROM public.sessions WHERE user_id = ${userId}`;
    await tx`DELETE FROM public.password_reset_tokens WHERE user_id = ${userId}`;
    if (action === "off") {
      await tx`UPDATE public.users SET is_active = FALSE, updated_at = NOW() WHERE id = ${userId}`;
    } else {
      await tx`DELETE FROM public.users WHERE id = ${userId}`;
    }
  });
  return { success: true };
}

export const setAccountActive = (actorId: string, userId: string, active: boolean) =>
  changeAccount(actorId, userId, active ? "on" : "off");

export const deleteAccount = (actorId: string, userId: string) =>
  changeAccount(actorId, userId, "delete");

export async function completePasswordSetup(token: string, password: string) {
  await localDb.begin(async (tx) => {
    const rows = await tx`
      SELECT t.user_id FROM public.password_reset_tokens t
      JOIN public.users u ON u.id = t.user_id
      WHERE t.token_hash = ${hashToken(token)} AND t.used_at IS NULL
        AND t.expires_at > NOW() AND u.is_active
      FOR UPDATE OF t
    `;
    const userId = rows[0]?.["user_id"] as string | undefined;
    if (!userId) throw new Error("This link has expired or was already used. Ask for a new one.");
    const passwordHash = await hashPassword(password);
    await tx`
      UPDATE public.users
      SET password_hash = ${passwordHash}, email_verified = TRUE, updated_at = NOW()
      WHERE id = ${userId}
    `;
    await tx`UPDATE public.password_reset_tokens SET used_at = NOW() WHERE user_id = ${userId}`;
    await tx`DELETE FROM public.sessions WHERE user_id = ${userId}`;
  });
  return { success: true };
}
