// Product cards show photos at about 250px, so they use a small copy of the original.
// Anything that is not one of our own photos is returned unchanged.
export const SMALL_IMAGE_NAME = /^[A-Za-z0-9][A-Za-z0-9._ -]*\.(?:jpe?g|png|webp)$/i;

export function smallImage(src: string | undefined) {
  const match = /^\/images\/(products|catalogue)\/([^/?#]+)$/.exec(src ?? "");
  if (!match?.[1] || !match[2] || !SMALL_IMAGE_NAME.test(match[2])) return src;
  return `/images/small/${match[1]}/${encodeURIComponent(match[2])}`;
}
