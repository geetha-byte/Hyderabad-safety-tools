import { listLocalPublicCategories } from "./lib/local-categories.server";
import { listLocalPublicProducts } from "./lib/local-products.server";
import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { serveBranding } from "./lib/branding.server";
import { serveSmallImage } from "./lib/small-image.server";
import { readFile } from "node:fs/promises";
import path from "node:path";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

const productImageDir = path.join(process.cwd(), "public", "images", "products");

const imageTypes: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

async function serveProductImage(request: Request): Promise<Response | null> {
  const branding = await serveBranding(request);
  if (branding) return branding;
  const small = await serveSmallImage(request);
  if (small) return small;

  const url = new URL(request.url);

  if (!url.pathname.startsWith("/images/products/")) {
    return null;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }

  const fileName = url.pathname.slice("/images/products/".length);

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i.test(
      fileName,
    )
  ) {
    return new Response("Not found", { status: 404 });
  }

  const extension = fileName.split(".").pop()?.toLowerCase();
  const contentType = extension ? imageTypes[extension] : undefined;

  if (!contentType) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const file = await readFile(path.join(productImageDir, fileName));

    return new Response(request.method === "HEAD" ? null : new Uint8Array(file), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(file.length),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return new Response("Not found", { status: 404 });
    }
    throw error;
  }
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function serveSitemap(request: Request): Promise<Response | null> {
  const url = new URL(request.url);

  if (url.pathname !== "/sitemap.xml") return null;
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }

  const products = await listLocalPublicProducts();

  // Active categories from the admin; skip empty ones so no blank pages are listed.
  const usedCategories = new Set(products.map((product) => product.category));
  const categorySlugs = (await listLocalPublicCategories())
    .map((category) => category.slug)
    .filter((slug) => usedCategories.has(slug));

  const urls = [
    "https://manojenterprises.shop/",
    "https://manojenterprises.shop/shop",
    "https://manojenterprises.shop/about",
    ...categorySlugs.map(
      (slug) => `https://manojenterprises.shop/shop?cat=${encodeURIComponent(slug)}`,
    ),
    ...products.map(
      (product) => `https://manojenterprises.shop/product/${encodeURIComponent(product.slug)}`,
    ),
  ];

  const escapeXml = (value: string) =>
    value.replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&apos;",
        })[char]!,
    );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((item) => `  <url><loc>${escapeXml(item)}</loc></url>`).join("\n")}
</urlset>`;

  return new Response(request.method === "HEAD" ? null : xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const sitemapResponse = await serveSitemap(request);
      if (sitemapResponse) return sitemapResponse;

      const imageResponse = await serveProductImage(request);
      if (imageResponse) return imageResponse;

      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
