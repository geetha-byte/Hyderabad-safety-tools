import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export type BrandingKind = "logo" | "favicon";

// The website always uses these two addresses. What the admin uploads is kept in
// .branding (outside the build, not in git); the originals are in branding.
const files = {
  logo: { url: "/images/manoj-enterprises-logo.png", name: "logo.png", type: "image/png" },
  favicon: { url: "/favicon.ico", name: "favicon.ico", type: "image/x-icon" },
} as const;
const uploadDir = path.join(process.cwd(), ".branding");
const originalDir = path.join(process.cwd(), "branding");

const uploadedAt = async (kind: BrandingKind) => {
  const info = await stat(path.join(uploadDir, files[kind].name)).catch(() => null);
  return info ? Math.round(info.mtimeMs) : 0;
};

// 0 means the original is in use.
export async function readBrandingVersions() {
  const [logo, favicon] = await Promise.all([uploadedAt("logo"), uploadedAt("favicon")]);
  return { logo, favicon };
}

export async function serveBranding(request: Request): Promise<Response | null> {
  const { pathname } = new URL(request.url);
  const file = Object.values(files).find((item) => item.url === pathname);
  if (!file) return null;
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }
  for (const dir of [uploadDir, originalDir]) {
    const source = path.join(dir, file.name);
    const info = await stat(source).catch(() => null);
    if (!info) continue;
    // Browsers check each time, so a new logo shows on the next page load.
    const headers = {
      ETag: `"${Math.round(info.mtimeMs)}-${info.size}"`,
      "Cache-Control": "public, no-cache",
    };
    if (request.headers.get("if-none-match")?.includes(headers.ETag)) {
      return new Response(null, { status: 304, headers });
    }
    const body = await readFile(source);
    return new Response(request.method === "HEAD" ? null : new Uint8Array(body), {
      headers: {
        ...headers,
        "Content-Type": file.type,
        "Content-Length": String(body.length),
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  return new Response("Not found", { status: 404 });
}

// An .ico file holding one PNG per size.
function buildIco(images: { size: number; png: Buffer }[]) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    const at = 6 + index * 16;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(png.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}

async function convert(kind: BrandingKind, input: Buffer) {
  const info = await sharp(input, { limitInputPixels: 60_000_000 })
    .metadata()
    .catch(() => null);
  if (!info || !["jpeg", "png", "webp"].includes(info.format ?? "")) {
    throw new Error("Please choose a PNG, JPG or WebP image.");
  }
  const width = info.width ?? 0;
  const height = info.height ?? 0;
  if (kind === "logo") {
    if (Math.max(width, height) < 150) {
      throw new Error("This logo is too small. Please use one at least 150 pixels wide.");
    }
    return sharp(input)
      .rotate()
      .resize(1200, 600, { fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();
  }
  if (Math.min(width, height) < 48) {
    throw new Error("This icon is too small. Please use one at least 48 x 48 pixels.");
  }
  const images = await Promise.all(
    [16, 32, 48].map(async (size) => ({
      size,
      png: await sharp(input)
        .rotate()
        .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .ensureAlpha()
        .png()
        .toBuffer(),
    })),
  );
  return buildIco(images);
}

// The file being replaced is renamed, not deleted, so it can be recovered on the server.
async function setAside(kind: BrandingKind) {
  const target = path.join(uploadDir, files[kind].name);
  await rename(target, path.join(uploadDir, `old-${Date.now()}-${files[kind].name}`)).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
    },
  );
}

export async function saveBranding(kind: BrandingKind, input: Buffer) {
  const output = await convert(kind, input);
  await mkdir(uploadDir, { recursive: true });
  const target = path.join(uploadDir, files[kind].name);
  await writeFile(`${target}.tmp`, output);
  await setAside(kind);
  await rename(`${target}.tmp`, target);
  return readBrandingVersions();
}

export async function restoreBranding(kind: BrandingKind) {
  await setAside(kind);
  return readBrandingVersions();
}
