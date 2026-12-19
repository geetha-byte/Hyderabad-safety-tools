import nodemailer from "nodemailer";
import { localDb } from "./local-db.server";

type QuoteItems = {
  lines: {
    name: string;
    sku: string;
    quantity: number;
    total: number;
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

export async function sendQuoteDownloadNotification(quoteId: string, downloadNumber: string) {
  const [quote] = await localDb<QuoteRecord[]>`
    SELECT id, customer_name, company_name, email, mobile,
           notes, items, created_at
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

  const productRows = quoteItems.lines
    .map(
      (line) => `
    <tr>
      <td>${escapeHtml(line.name)}</td>
      <td>${escapeHtml(line.sku)}</td>
      <td>${escapeHtml(line.quantity)}</td>
      <td>${money(line.total)}</td>
    </tr>
  `,
    )
    .join("");

  await transporter.sendMail({
    from: `"Manoj Enterprises" <${from}>`,
    to: "manojenterprisesinfo@gmail.com",
    replyTo: quote.email,
    subject: `Quotation PDF download – ${downloadNumber}`,
    text: [
      "A customer has requested and initiated a quotation PDF download.",
      `Download No: ${downloadNumber}`,
      `Reference: ${quote.id}`,
      `Customer: ${quote.customer_name}`,
      `Company: ${quote.company_name || "Not provided"}`,
      `Email: ${quote.email}`,
      `Mobile: ${quote.mobile}`,
      `Total: ${money(quoteItems.grandTotal)}`,
      `Notes: ${quote.notes || "None"}`,
    ].join("\n"),
    html: `
      <h2>Quotation PDF Download Notification</h2>
      <p>A customer has requested and initiated a quotation PDF download.</p>
      <p><strong>Download No:</strong> ${escapeHtml(downloadNumber)}</p>
      <p><strong>Reference:</strong> ${escapeHtml(quote.id)}</p>
      <p><strong>Customer:</strong> ${escapeHtml(quote.customer_name)}</p>
      <p><strong>Company:</strong> ${escapeHtml(quote.company_name || "Not provided")}</p>
      <p><strong>Email:</strong> ${escapeHtml(quote.email)}</p>
      <p><strong>Mobile:</strong> ${escapeHtml(quote.mobile)}</p>
      <p><strong>Date:</strong> ${escapeHtml(new Date(quote.created_at).toLocaleString("en-IN"))}</p>
      <h3>Products</h3>
      <table border="1" cellpadding="8" cellspacing="0">
        <tr><th>Product</th><th>SKU</th><th>Quantity</th><th>Total</th></tr>
        ${productRows}
      </table>
      <h3>Grand Total: ${money(quoteItems.grandTotal)}</h3>
      <p><strong>Customer notes:</strong> ${escapeHtml(quote.notes || "None")}</p>
    `,
  });
}
