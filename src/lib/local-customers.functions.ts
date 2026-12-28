import { createServerFn } from "@tanstack/react-start";
import * as z from "zod";
import {
  confirmCustomerEmail,
  getMyAccount,
  listMyQuotes,
  registerCustomer,
  requestPasswordReset,
  resendConfirmation,
  saveMyBasket,
  saveMyDetails,
} from "./local-customers.server";
import { limitAttempts, visitorAddress } from "./rate-limit.server";

const email = z.string().trim().email("Enter a valid email address.").max(254);
const details = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(120),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number."),
  companyName: z.string().trim().max(160),
  deliveryAddress: z.string().trim().max(500),
});
const registration = details.extend({
  email,
  password: z.string().min(8, "Use at least 8 characters for the password.").max(200),
});

// Shows the first readable message instead of a technical list.
function check<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? "Please check the form.");
  return result.data;
}

const limitVisitor = () => limitAttempts(`account:${visitorAddress()}`, 30, 60);

export const registerCustomerFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => check(registration, input))
  .handler(({ data }) => {
    limitVisitor();
    return registerCustomer(data);
  });

export const resendConfirmationFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => check(z.object({ email }), input))
  .handler(({ data }) => {
    limitVisitor();
    return resendConfirmation(data.email);
  });

export const requestPasswordResetFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => check(z.object({ email }), input))
  .handler(({ data }) => {
    limitVisitor();
    return requestPasswordReset(data.email);
  });

export const confirmEmailFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    check(
      z.object({ token: z.string().regex(/^[a-f0-9]{64}$/, "This link is not complete.") }),
      input,
    ),
  )
  .handler(({ data }) => {
    limitVisitor();
    return confirmCustomerEmail(data.token);
  });

export const getMyAccountFn = createServerFn({ method: "GET" }).handler(() => getMyAccount());

export const listMyQuotesFn = createServerFn({ method: "GET" }).handler(() => listMyQuotes());

export const saveMyDetailsFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => check(details, input))
  .handler(({ data }) => saveMyDetails(data));

export const saveMyBasketFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    check(
      z.object({ cart: z.array(z.unknown()).max(500), wishlist: z.array(z.unknown()).max(1000) }),
      input,
    ),
  )
  .handler(({ data }) => saveMyBasket(data));
