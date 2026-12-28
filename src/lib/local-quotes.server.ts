import { localDb } from "./local-db.server";
import type { QuoteInput } from "./quote-input";

type QuoteProductRow = {
  id: string;
  name: string;
  sku: string;
  price: string | number;
  sale_price: string | number | null;
  gst_rate: string | number;
  price_on_request: boolean;
  track_variant_stock: boolean;
  track_variant_pricing: boolean;
};

type QuoteVariantRow = {
  product_id: string;
  colour: string;
  size: string;
  stock: number | string;
  price: string | number | null;
  sale_price: string | number | null;
};

const toPaise = (amount: number) => Math.round(amount * 100);
const fromPaise = (amount: number) => amount / 100;

export async function createLocalQuote(input: QuoteInput, userId: string | null = null) {
  const ids = [...new Set(input.items.map((item) => item.id))];

  const products = await localDb<QuoteProductRow[]>`
    SELECT id, name, sku, price, sale_price, gst_rate, price_on_request,
           track_variant_stock, track_variant_pricing
    FROM public.products
    WHERE id = ANY(${ids}::uuid[])
      AND is_published = TRUE
  `;

  const productMap = new Map(products.map((product) => [product.id, product]));

  const variantRows = await localDb<QuoteVariantRow[]>`
    SELECT product_id, colour, size, stock, price, sale_price
    FROM public.product_variants
    WHERE product_id = ANY(${ids}::uuid[])
  `;

  const variantMap = new Map(
    variantRows.map((variant) => [
      `${variant.product_id}|${variant.colour.trim().toLowerCase()}|${variant.size.trim().toLowerCase()}`,
      variant,
    ]),
  );

  const requestedVariantQuantities = new Map<
    string,
    { productName: string; colour: string; size: string; quantity: number; stock: number }
  >();

  for (const item of input.items) {
    const product = productMap.get(item.id);
    if (!product) continue;

    if (!product.track_variant_stock && !product.track_variant_pricing) continue;

    const colour = item.colour?.trim() ?? "";
    const size = item.size?.trim() ?? "";

    if (!colour || !size) {
      throw new Error(`Please select both colour and size for ${product.name}.`);
    }

    const key = `${item.id}|${colour.toLowerCase()}|${size.toLowerCase()}`;
    const selectedVariant = variantMap.get(key);

    if (!selectedVariant) {
      throw new Error(`The selected colour and size are unavailable for ${product.name}.`);
    }

    if (product.track_variant_stock && !product.price_on_request) {
      const available = Number(selectedVariant.stock);
      const previous = requestedVariantQuantities.get(key);

      requestedVariantQuantities.set(key, {
        productName: product.name,
        colour,
        size,
        quantity: (previous?.quantity ?? 0) + item.qty,
        stock: available,
      });
    }
  }

  for (const requested of requestedVariantQuantities.values()) {
    if (requested.quantity > requested.stock) {
      throw new Error(
        `Only ${requested.stock} available for ${requested.productName} (${requested.colour}, size ${requested.size}).`,
      );
    }
  }

  const lines = input.items.map((item) => {
    const product = productMap.get(item.id);

    if (!product) {
      throw new Error("One or more selected products are unavailable.");
    }

    const variantKey = `${item.id}|${(item.colour ?? "").trim().toLowerCase()}|${(item.size ?? "").trim().toLowerCase()}`;
    const selectedVariant = product.track_variant_pricing ? variantMap.get(variantKey) : undefined;

    if (product.track_variant_pricing && !selectedVariant) {
      throw new Error(`Please select a valid colour and size for ${product.name}.`);
    }

    const storedPrice = Number(
      product.track_variant_pricing
        ? (selectedVariant!.sale_price ?? selectedVariant!.price)
        : (product.sale_price ?? product.price),
    );
    // Never send a hidden or missing price to the customer.
    const needsPrice = product.price_on_request || storedPrice === 0;
    const unitPrice = needsPrice ? 0 : storedPrice;
    const gstRate = Number(product.gst_rate);

    if (
      !Number.isFinite(unitPrice) ||
      unitPrice < 0 ||
      !Number.isFinite(gstRate) ||
      gstRate < 0 ||
      gstRate > 100
    ) {
      throw new Error(`Invalid price or GST for ${product.name}.`);
    }

    const unitPricePaise = toPaise(unitPrice);
    const subtotalPaise = unitPricePaise * item.qty;
    const gstPaise = Math.round((subtotalPaise * gstRate) / 100);

    return {
      productId: product.id,
      name: product.name,
      sku: product.sku,
      quantity: item.qty,
      size: item.size ?? "",
      colour: item.colour ?? "",
      needsPrice,
      unitPrice: fromPaise(unitPricePaise),
      gstRate,
      subtotal: fromPaise(subtotalPaise),
      gstAmount: fromPaise(gstPaise),
      total: fromPaise(subtotalPaise + gstPaise),
    };
  });

  const subtotalPaise = lines.reduce((sum, line) => sum + toPaise(line.subtotal), 0);
  const gstPaise = lines.reduce((sum, line) => sum + toPaise(line.gstAmount), 0);
  const grandTotalPaise = subtotalPaise + gstPaise;

  const snapshot = {
    currency: "INR",
    lines,
    subtotal: fromPaise(subtotalPaise),
    gstAmount: fromPaise(gstPaise),
    grandTotal: fromPaise(grandTotalPaise),
  };

  const saved = await localDb<{ id: string; created_at: Date }[]>`
    INSERT INTO public.quote_requests (
      customer_name, company_name, email, mobile, notes, delivery_address, user_id, items
    ) VALUES (
      ${input.customerName},
      ${input.companyName},
      ${input.email},
      ${input.mobile},
      ${input.notes},
      ${input.deliveryAddress},
      ${userId},
      ${JSON.stringify(snapshot)}::jsonb
    )
    RETURNING id, created_at
  `;

  const savedQuote = saved[0];

  if (!savedQuote) {
    throw new Error("Unable to save the quotation request.");
  }

  return {
    id: savedQuote.id,
    createdAt: savedQuote.created_at,
    ...snapshot,
  };
}

export async function createQuoteDownloadReference(quoteId: string) {
  const rows = await localDb<{ download_number: string }[]>`
    WITH counter AS (
      SELECT
        nextval('public.quote_download_number_seq') AS value,
        now() AT TIME ZONE 'Asia/Kolkata' AS local_time
    ),
    numbered AS (
      SELECT
        'ME' ||
        to_char(local_time, 'YY') || '-' ||
        to_char(local_time, 'DDMM') || '-' ||
        CASE
          WHEN value < 1000 THEN lpad(value::text, 3, '0')
          ELSE value::text
        END AS download_number
      FROM counter
    ),
    inserted AS (
      INSERT INTO public.quote_downloads (download_number, quote_id)
      SELECT download_number, ${quoteId}::uuid
      FROM numbered
      RETURNING download_number
    )
    SELECT download_number FROM inserted
  `;

  if (!rows[0]) {
    throw new Error("Unable to generate quotation download number.");
  }

  return { downloadNumber: rows[0].download_number };
}
