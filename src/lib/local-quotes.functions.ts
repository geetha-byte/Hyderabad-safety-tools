import { createServerFn } from "@tanstack/react-start";
import * as z from "zod";
import { quoteInput } from "./quote-input";
import {
  createLocalQuote,
  createQuoteDownloadReference as generateQuoteDownloadReference,
} from "./local-quotes.server";

export const submitLocalQuote = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => quoteInput.parse(input))
  .handler(async ({ data }) => {
    return await createLocalQuote(data);
  });

export const createQuoteDownloadReference = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ quoteId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    return await generateQuoteDownloadReference(data.quoteId);
  });

export const notifyQuoteDownload = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        quoteId: z.string().uuid(),
        downloadNumber: z.string().min(1),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { sendQuoteDownloadNotification } = await import("./quote-notification.server");

    try {
      await sendQuoteDownloadNotification(data.quoteId, data.downloadNumber);
      console.info("[quote-email] Notification sent:", data.downloadNumber);
      return { success: true };
    } catch (error) {
      console.error(
        "[quote-email] Notification failed:",
        error instanceof Error ? error.message : error,
      );
      throw error;
    }
  });
