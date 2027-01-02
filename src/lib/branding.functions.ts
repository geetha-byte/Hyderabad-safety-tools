import { createServerFn } from "@tanstack/react-start";
import * as z from "zod";
import { readBrandingVersions, restoreBranding, saveBranding } from "./branding.server";
import { requireLocalAdmin } from "./local-admin.server";

const kind = z.enum(["logo", "favicon"]);
const saveSchema = z.object({
  kind,
  base64: z.string().min(1).max(7_000_000, "Image must be smaller than 5 MB."),
});

export const getBranding = createServerFn({ method: "GET" }).handler(() => readBrandingVersions());

export const uploadBranding = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => saveSchema.parse(input))
  .handler(async ({ data }) => {
    await requireLocalAdmin();
    return saveBranding(data.kind, Buffer.from(data.base64, "base64"));
  });

export const resetBranding = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ kind }).parse(input))
  .handler(async ({ data }) => {
    await requireLocalAdmin();
    return restoreBranding(data.kind);
  });
