import { createServerFn } from "@tanstack/react-start";
import * as z from "zod";
import { getLocalSession } from "./local-auth.server";
import { quoteInput } from "./quote-input";
import {
  createLocalQuote,
  createQuoteDownloadReference as generateQuoteDownloadReference,
} from "./local-quotes.server";
import { notifyNewQuote } from "./quote-notification.server";

export const submitLocalQuote = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => quoteInput.parse(input))
  .handler(async ({ data }) => {
    const session = await getLocalSession();
    if (!session) throw new Error("Please log in to send your quote request.");
    const quote = await createLocalQuote(data, session["user_id"]);
    void notifyNewQuote(quote.id);
    return quote;
  });

export const createQuoteDownloadReference = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ quoteId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    return await generateQuoteDownloadReference(data.quoteId);
  });
