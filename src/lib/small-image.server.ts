import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { SMALL_IMAGE_NAME } from "./small-image";

const PREFIX = /^\/images\/small\/(products|catalogue)\/([^/]+)$/;
const SIZE = 600;
// Outside the build folder, so the copies survive every new version of the website.
const cacheRoot = path.join(process.cwd(), ".image-cache");
const running = new Map<string, Promise<Buffer>>();

async function makeCopy(source: string, target: string) {
  const original = await stat(source);
  const known = await stat(target).catch(() => null);
  if (known && known.mtimeMs >= original.mtimeMs) return readFile(target);
  const copy = await sharp(source, { limitInputPixels: 60_000_000 })
    .rotate()
    .resize(SIZE, SIZE, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.${process.pid}.tmp`;
  await writeFile(temporary, copy);
  await rename(temporary, target);
  return copy;
}

// Makes the small copy on the first request and keeps it. The original is never changed.
export async function serveSmallImage(request: Request): Promise<Response | null> {
  const { pathname } = new URL(request.url);
  const match = PREFIX.exec(pathname);
  if (!match?.[1] || !match[2]) return null;
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }
  let name: string;
  try {
    name = decodeURIComponent(match[2]);
  } catch {
    return new Response("Not found", { status: 404 });
  }
  if (!SMALL_IMAGE_NAME.test(name)) return new Response("Not found", { status: 404 });

  const source = path.join(process.cwd(), "public", "images", match[1], name);
  const target = path.join(cacheRoot, match[1], `${name}.webp`);
  try {
    let job = running.get(target);
    if (!job) {
      job = makeCopy(source, target).finally(() => running.delete(target));
      running.set(target, job);
    }
    const file = await job;
    return new Response(request.method === "HEAD" ? null : new Uint8Array(file), {
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(file.length),
        "Cache-Control": "public, max-age=2592000",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return new Response("Not found", { status: 404 });
    }
    // The visitor still gets a photo: the original one.
    console.error("Small photo failed", name, error);
    return new Response(null, {
      status: 302,
      headers: { Location: `/images/${match[1]}/${encodeURIComponent(name)}` },
    });
  }
}
