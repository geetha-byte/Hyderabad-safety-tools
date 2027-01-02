import { queryOptions } from "@tanstack/react-query";
import { getBranding } from "./branding.functions";

export type BrandingVersions = { logo: number; favicon: number };

// The version in the address makes browsers fetch a newly uploaded image.
export const logoUrl = (version: number | undefined) =>
  `/images/manoj-enterprises-logo.png${version ? `?v=${version}` : ""}`;
export const faviconUrl = (version: number | undefined) =>
  `/favicon.ico${version ? `?v=${version}` : ""}`;

export const brandingQueryOptions = queryOptions({
  queryKey: ["branding"],
  // A problem here must never stop a page from opening.
  queryFn: (): Promise<BrandingVersions> => getBranding().catch(() => ({ logo: 0, favicon: 0 })),
  staleTime: Infinity,
});
