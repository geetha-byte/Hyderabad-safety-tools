import { defineEventHandler, setHeader } from "h3";
import { listLocalPublicProducts } from "../../src/lib/local-products.server";

const SITE_URL = "https://manojenterprises.shop";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export default defineEventHandler(async (event) => {
  const products = await listLocalPublicProducts();

  const urls = [
    `${SITE_URL}/`,
    `${SITE_URL}/shop`,
    ...products.map((product) => `${SITE_URL}/product/${encodeURIComponent(product.slug)}`),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`).join("\n")}
</urlset>`;

  setHeader(event, "Content-Type", "application/xml; charset=utf-8");
  setHeader(event, "Cache-Control", "public, max-age=3600");
  return xml;
});
