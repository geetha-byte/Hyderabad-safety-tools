import nodemailer from "nodemailer";
import { localDb } from "./local-db.server";

type QuoteItems = {
  lines: {
    name: string;
    sku: string;
    quantity: number;
    total: number;
    needsPrice?: boolean;
  }[];
  grandTotal: number;
};

type QuoteRecord = {
  id: string;
  customer_name: string;
  company_name: string;
  email: string;
  mobile: string;
  notes: string;
  delivery_address: string;
  items: QuoteItems | string;
  created_at: Date;
};

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char]!,
  );

export async function sendNewQuoteNotification(quoteId: string) {
  const [quote] = await localDb<QuoteRecord[]>`
    SELECT id, customer_name, company_name, email, mobile,
           notes, delivery_address, items, created_at
    FROM public.quote_requests
    WHERE id = ${quoteId}::uuid
  `;

  if (!quote) {
    throw new Error("Quotation not found.");
  }

  const quoteItems: QuoteItems =
    typeof quote.items === "string" ? (JSON.parse(quote.items) as QuoteItems) : quote.items;

  if (!Array.isArray(quoteItems.lines)) {
    throw new Error("Quotation items data is invalid.");
  }

  const host = process.env["SMTP_HOST"];
  const port = Number(process.env["SMTP_PORT"] || 587);
  const user = process.env["SMTP_USER"];
  const pass = process.env["SMTP_PASS"];
  const from = process.env["SMTP_FROM"] || user;

  if (!host || !user || !pass || !from) {
    throw new Error("SMTP configuration is incomplete.");
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env["SMTP_SECURE"] === "true",
    auth: { user, pass },
  });

  const money = (amount: number) =>
    `Rs. ${Number(amount).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const unpriced = quoteItems.lines.filter((line) => line.needsPrice).length;
  const totalText =
    unpriced === quoteItems.lines.length
      ? "Needs price"
      : unpriced > 0
        ? `${money(quoteItems.grandTotal)} (${unpriced} of ${quoteItems.lines.length} products need a price and are not included)`
        : money(quoteItems.grandTotal);

  // The server clock is UTC; the store works in Indian time.
  const sentAt = new Date(quote.created_at).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });

  // Shows who sent the request; the address stays ours, because mail services block fakes.
  const senderName =
    quote.customer_name
      .replace(/[^\p{L}\p{M}\p{N} .'-]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60) || "Customer";

  const productRows = quoteItems.lines
    .map(
      (line) => `
    <tr>
      <td>${escapeHtml(line.name)}</td>
      <td>${escapeHtml(line.sku)}</td>
      <td>${escapeHtml(line.quantity)}</td>
      <td>${line.needsPrice ? "<strong>Needs price</strong>" : money(line.total)}</td>
    </tr>
  `,
    )
    .join("");

  await transporter.sendMail({
    from: { name: `${senderName} (website)`, address: from },
    to: "manojenterprisesinfo@gmail.com",
    replyTo: quote.email,
    subject: `New quote request – ${quote.customer_name}`.replace(/[\r\n]+/g, " "),
    text: [
      "A customer has sent a new quote request.",
      `Reference: ${quote.id}`,
      `Customer: ${quote.customer_name}`,
      `Company: ${quote.company_name || "Not provided"}`,
      `Email: ${quote.email}`,
      `Mobile: ${quote.mobile}`,
      `Total: ${totalText}`,
      `Delivery address: ${quote.delivery_address || "Not provided"}`,
      `Date: ${sentAt}`,
      `Notes: ${quote.notes || "None"}`,
    ].join("\n"),
    html: `
      <h2>New quote request</h2>
      <p>A customer has sent a new quote request. <a href="https://manojenterprises.shop/admin-quotes">Open it in the admin</a></p>
      <p><strong>Reference:</strong> ${escapeHtml(quote.id)}</p>
      <p><strong>Customer:</strong> ${escapeHtml(quote.customer_name)}</p>
      <p><strong>Company:</strong> ${escapeHtml(quote.company_name || "Not provided")}</p>
      <p><strong>Email:</strong> ${escapeHtml(quote.email)}</p>
      <p><strong>Mobile:</strong> ${escapeHtml(quote.mobile)}</p>
      <p><strong>Delivery address:</strong> ${escapeHtml(quote.delivery_address || "Not provided")}</p>
      <p><strong>Date:</strong> ${escapeHtml(sentAt)}</p>
      <h3>Products</h3>
      <table border="1" cellpadding="8" cellspacing="0">
        <tr><th>Product</th><th>SKU</th><th>Quantity</th><th>Total</th></tr>
        ${productRows}
      </table>
      <h3>Grand Total: ${totalText}</h3>
      <p><strong>Customer notes:</strong> ${escapeHtml(quote.notes || "None")}</p>
    `,
  });
}

// Runs in the background so the customer never waits for, or sees errors from, email.
export async function notifyNewQuote(quoteId: string) {
  for (const waitSeconds of [0, 30, 120]) {
    await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000));
    try {
      await sendNewQuoteNotification(quoteId);
      console.info("[quote-email] Sent for request", quoteId);
      return;
    } catch (error) {
      console.error("[quote-email] Failed:", error instanceof Error ? error.message : error);
    }
  }
}
