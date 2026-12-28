import * as z from "zod";
import { getLocalSession } from "./local-auth.server";
import { getLocalUserRole, hashPassword } from "./local-auth-service.server";
import { localDb } from "./local-db.server";
import {
  hashToken,
  issueToken,
  LINK_NOTE,
  sendAccountEmail,
  sendPasswordLink,
} from "./local-user-accounts.server";
import type { CartLine } from "./product-options";
import type { QuoteStatus } from "./quote-status";
import { limitAttempts } from "./rate-limit.server";

const SITE = "https://manojenterprises.shop";

export type CustomerDetails = {
  fullName: string;
  mobile: string;
  companyName: string;
  deliveryAddress: string;
};

const findUser = async (email: string) =>
  (
    await localDb`
      SELECT u.id, u.email_verified, u.is_active,
        EXISTS (
          SELECT 1 FROM public.user_roles r
          WHERE r.user_id = u.id AND r.role IN ('admin', 'editor')
        ) AS is_staff
      FROM public.users u WHERE lower(u.email) = ${email}
    `
  )[0];

async function sendConfirmation(userId: string, email: string) {
  await sendAccountEmail({
    to: email,
    subject: "Confirm your email address",
    intro: "Thank you for registering with Manoj Enterprises. Please confirm your email address.",
    action: "Confirm my email",
    link: `${SITE}/verify-email#token=${await issueToken(userId)}`,
    outro: LINK_NOTE,
  });
}

// The answer is the same whether or not the email is already known.
export async function registerCustomer(
  input: CustomerDetails & { email: string; password: string },
) {
  const email = input.email.trim().toLowerCase();
  limitAttempts(`mail:${email}`, 4, 60);
  const passwordHash = await hashPassword(input.password);
  const existing = await findUser(email);
  if (existing && (existing["email_verified"] || existing["is_staff"] || !existing["is_active"])) {
    if (existing["email_verified"] && existing["is_active"]) {
      await sendAccountEmail({
        to: email,
        subject: "You already have an account",
        intro:
          "Someone tried to register with this email, but you already have an account with us.",
        action: "Log in",
        link: `${SITE}/login`,
        outro:
          "If you forgot your password, choose Forgot password on the login page. If this was not you, you can ignore this email.",
      });
    }
    return { success: true };
  }
  const userId = await localDb.begin(async (tx) => {
    const rows = existing
      ? await tx`
          UPDATE public.users
          SET password_hash = ${passwordHash}, full_name = ${input.fullName}, updated_at = NOW()
          WHERE id = ${existing["id"]} AND NOT email_verified RETURNING id
        `
      : await tx`
          INSERT INTO public.users (email, password_hash, full_name)
          VALUES (${email}, ${passwordHash}, ${input.fullName}) RETURNING id
        `;
    const id = rows[0]?.["id"] as string | undefined;
    if (!id) throw new Error("Could not register. Please try again.");
    await tx`
      INSERT INTO public.customer_profiles (user_id, mobile, company_name, delivery_address)
      VALUES (${id}, ${input.mobile}, ${input.companyName}, ${input.deliveryAddress})
      ON CONFLICT (user_id) DO UPDATE SET mobile = EXCLUDED.mobile,
        company_name = EXCLUDED.company_name,
        delivery_address = EXCLUDED.delivery_address, updated_at = NOW()
    `;
    return id;
  });
  try {
    await sendConfirmation(userId, email);
  } catch (error) {
    console.error("Customer confirmation email failed", error);
    throw new Error("We could not send the confirmation email. Please try again.");
  }
  return { success: true };
}

export async function resendConfirmation(rawEmail: string) {
  const email = rawEmail.trim().toLowerCase();
  limitAttempts(`mail:${email}`, 4, 60);
  const user = await findUser(email);
  if (user && user["is_active"] && !user["email_verified"] && !user["is_staff"]) {
    await sendConfirmation(user["id"], email);
  }
  return { success: true };
}

export async function requestPasswordReset(rawEmail: string) {
  const email = rawEmail.trim().toLowerCase();
  limitAttempts(`mail:${email}`, 4, 60);
  const user = await findUser(email);
  if (user?.["is_active"]) {
    await sendPasswordLink(user["id"]).catch((error: unknown) =>
      console.error("Password reset email failed", error),
    );
  }
  return { success: true };
}

export async function confirmCustomerEmail(token: string) {
  await localDb.begin(async (tx) => {
    const rows = await tx`
      SELECT t.id, t.user_id FROM public.password_reset_tokens t
      JOIN public.users u ON u.id = t.user_id
      WHERE t.token_hash = ${hashToken(token)} AND t.used_at IS NULL
        AND t.expires_at > NOW() AND u.is_active
      FOR UPDATE OF t
    `;
    const row = rows[0];
    if (!row)
      throw new Error(
        "This link has expired or was already used. Please log in or ask for a new link.",
      );
    await tx`UPDATE public.users SET email_verified = TRUE, updated_at = NOW() WHERE id = ${row["user_id"]}`;
    await tx`UPDATE public.password_reset_tokens SET used_at = NOW() WHERE id = ${row["id"]}`;
  });
  return { success: true };
}

const cartLine = z.object({
  id: z.string().uuid(),
  qty: z.number().int().min(1).max(100000),
  size: z.string().max(30).optional(),
  colour: z.string().max(80).optional(),
});

// Keeps the good entries, so one broken line never blocks saving the rest.
function cleanCart(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 200).flatMap((line) => {
    const parsed = cartLine.safeParse(line);
    if (!parsed.success) return [];
    const { id, qty, size, colour } = parsed.data;
    return [{ id, qty, ...(size ? { size } : {}), ...(colour ? { colour } : {}) }];
  });
}

function cleanWishlist(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 500).filter((id) => z.string().uuid().safeParse(id).success) as string[];
}

async function requireCustomer() {
  const session = await getLocalSession();
  if (!session) throw new Error("Please log in to continue.");
  return { id: session["user_id"] as string, email: session["email"] as string };
}

export async function getMyAccount() {
  const session = await getLocalSession();
  if (!session) return null;
  const id = session["user_id"] as string;
  const profile = (await localDb`SELECT * FROM public.customer_profiles WHERE user_id = ${id}`)[0];
  return {
    id,
    email: session["email"] as string,
    role: await getLocalUserRole(id),
    fullName: (session["full_name"] ?? "") as string,
    mobile: (profile?.["mobile"] ?? "") as string,
    companyName: (profile?.["company_name"] ?? "") as string,
    deliveryAddress: (profile?.["delivery_address"] ?? "") as string,
    cart: cleanCart(profile?.["cart"]),
    wishlist: cleanWishlist(profile?.["wishlist"]),
  };
}

export async function saveMyDetails(data: CustomerDetails) {
  const { id } = await requireCustomer();
  await localDb.begin(async (tx) => {
    await tx`UPDATE public.users SET full_name = ${data.fullName}, updated_at = NOW() WHERE id = ${id}`;
    await tx`
      INSERT INTO public.customer_profiles (user_id, mobile, company_name, delivery_address)
      VALUES (${id}, ${data.mobile}, ${data.companyName}, ${data.deliveryAddress})
      ON CONFLICT (user_id) DO UPDATE SET mobile = EXCLUDED.mobile,
        company_name = EXCLUDED.company_name,
        delivery_address = EXCLUDED.delivery_address, updated_at = NOW()
    `;
  });
  return { success: true };
}

export async function saveMyBasket(data: { cart: unknown[]; wishlist: unknown[] }) {
  const { id } = await requireCustomer();
  const cart = localDb.json(cleanCart(data.cart));
  const wishlist = localDb.json(cleanWishlist(data.wishlist));
  await localDb`
    INSERT INTO public.customer_profiles (user_id, cart, wishlist)
    VALUES (${id}, ${cart}, ${wishlist})
    ON CONFLICT (user_id) DO UPDATE SET cart = EXCLUDED.cart,
      wishlist = EXCLUDED.wishlist, updated_at = NOW()
  `;
  return { success: true };
}

type SavedLine = {
  productId?: string;
  name?: string;
  sku?: string;
  quantity?: number;
  size?: string;
  colour?: string;
};

// Requests sent before registering are matched by the confirmed email address.
export async function listMyQuotes() {
  const { id, email } = await requireCustomer();
  const rows = await localDb`
    SELECT id, status, created_at, items FROM public.quote_requests
    WHERE user_id = ${id} OR (user_id IS NULL AND lower(email) = ${email.toLowerCase()})
    ORDER BY created_at DESC LIMIT 50
  `;
  return rows.map((row) => {
    const raw = row["items"] as unknown;
    const items = (typeof raw === "string" ? JSON.parse(raw) : raw) as {
      lines?: SavedLine[];
    } | null;
    return {
      id: row["id"] as string,
      status: row["status"] as QuoteStatus,
      createdAt: new Date(row["created_at"] as Date).toISOString(),
      lines: (Array.isArray(items?.lines) ? items.lines : []).map((line) => ({
        productId: String(line.productId ?? ""),
        name: String(line.name ?? ""),
        quantity: Number(line.quantity ?? 1),
        size: String(line.size ?? ""),
        colour: String(line.colour ?? ""),
      })),
    };
  });
}
