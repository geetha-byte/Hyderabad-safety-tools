import * as z from "zod";
function parseImageAssignments(
  value: Record<string, string> | string | null,
): Record<string, string> {
  if (!value) return {};

  let parsed: unknown = value;

  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return {};
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(parsed).filter(
      ([key, image]) => !/^\d+$/.test(key) && typeof image === "string" && image.trim().length > 0,
    ),
  );
}
import { localDb } from "./local-db.server";
import { requireLocalAdmin, requireLocalStaff } from "./local-admin.server";
import { slugify, type Product, type ProductVariant } from "./catalog";
import { productInput, type ProductInput } from "./product-input";
import { parseProductCsv, findImportDuplicates } from "./product-csv";

type LocalProductRow = {
  id: string;
  slug: string;
  name: string;
  sku: string;
  category: string;
  brand: string;
  description: string;
  price: string | number;
  sale_price: string | number | null;
  images: string[];
  colour_images: Record<string, string> | string | null;
  size_images: Record<string, string> | string | null;
  stock: number;
  sizes: string[];
  material: string;
  colour: string;
  features: string[];
  added_days: number;
  sold: number;
  featured: boolean;
  is_demo: boolean;
  price_on_request: boolean;
  gst_rate: string | number;
  is_published: boolean;
  track_variant_stock: boolean;
  track_variant_pricing: boolean;
  created_at: Date | string;
  updated_at: Date | string;
  variants?: ProductVariant[] | null;
};

function mapLocalProduct(row: LocalProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    sku: row.sku,
    category: row.category,
    brand: row.brand,
    description: row.description,
    price: Number(row.price),
    gstRate: Number(row.gst_rate),
    priceOnRequest: row.price_on_request,
    ...(row.sale_price === null ? {} : { salePrice: Number(row.sale_price) }),
    colourImages: parseImageAssignments(row.colour_images),
    sizeImages: parseImageAssignments(row.size_images),
    stock: row.stock,
    trackVariantStock: row.track_variant_stock,
    trackVariantPricing: row.track_variant_pricing,
    variants: row.variants ?? [],
    sizes: row.sizes,
    material: row.material,
    colour: row.colour,
    features: row.features,
    addedDays: row.added_days,
    sold: row.sold,
    featured: row.featured,
    isDemo: row.is_demo,
    isPublished: row.is_published,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    images: row.images,
    imagePaths: row.images,
  };
}

export async function listLocalPublicProducts(): Promise<Product[]> {
  const rows = await localDb<LocalProductRow[]>`
    SELECT p.*,
      COALESCE((
        SELECT json_agg(json_build_object(
          'id', v.id, 'colour', v.colour, 'size', v.size, 'stock', v.stock,
          'price', v.price, 'salePrice', v.sale_price
        ) ORDER BY v.colour, v.size)
        FROM public.product_variants v WHERE v.product_id = p.id
      ), '[]'::json) AS variants
    FROM public.products p
    WHERE p.is_published = TRUE
    ORDER BY p.created_at DESC
  `;
  return rows.map(mapLocalProduct);
}

export async function listLocalAdminProducts(): Promise<Product[]> {
  await requireLocalStaff();
  const rows = await localDb<LocalProductRow[]>`
    SELECT p.*,
      COALESCE((
        SELECT json_agg(json_build_object(
          'id', v.id, 'colour', v.colour, 'size', v.size, 'stock', v.stock,
          'price', v.price, 'salePrice', v.sale_price
        ) ORDER BY v.colour, v.size)
        FROM public.product_variants v WHERE v.product_id = p.id
      ), '[]'::json) AS variants
    FROM public.products p
    ORDER BY p.created_at DESC
  `;
  return rows.map(mapLocalProduct);
}

async function requireActiveCategory(slug: string) {
  const result = await localDb<{ slug: string }[]>`
    SELECT slug
    FROM public.categories
    WHERE slug = ${slug} AND is_active = TRUE
  `;

  if (result.length === 0) {
    throw new Error("Please choose an active product category.");
  }
}

export async function saveLocalProduct(input: ProductInput) {
  await requireLocalStaff();
  const data = productInput.parse(input);
  await requireActiveCategory(data.category);

  const variants = data.trackVariantStock || data.trackVariantPricing ? (data.variants ?? []) : [];
  const totalStock = data.trackVariantStock
    ? variants.reduce((total, variant) => total + variant.stock, 0)
    : data.stock;

  const values = {
    slug: slugify(data.slug || data.name),
    name: data.name,
    sku: data.sku,
    category: data.category,
    brand: data.brand,
    description: data.description,
    price: data.price,
    gst_rate: data.gstRate,
    price_on_request: data.priceOnRequest ?? false,
    sale_price: data.salePrice,
    images: data.images,
    colour_images: JSON.stringify(parseImageAssignments(data.colourImages ?? {})),
    size_images: JSON.stringify(parseImageAssignments(data.sizeImages ?? {})),
    stock: totalStock,
    track_variant_stock: data.trackVariantStock ?? false,
    track_variant_pricing: data.trackVariantPricing ?? false,
    sizes: data.sizes,
    material: data.material,
    colour: data.colour,
    features: data.features,
    added_days: data.addedDays,
    sold: data.sold,
    featured: data.featured,
    is_demo: false,
    updated_at: new Date(),
  };

  await localDb.begin(async (tx) => {
    let productId: string;

    if (data.id) {
      const result = await tx`
        UPDATE public.products SET
          slug = ${values.slug}, name = ${values.name}, sku = ${values.sku},
          category = ${values.category}, brand = ${values.brand},
          description = ${values.description}, price = ${values.price},
          gst_rate = ${values.gst_rate}, price_on_request = ${values.price_on_request},
          sale_price = ${values.sale_price}, images = ${values.images},
          colour_images = ${values.colour_images}::jsonb,
          size_images = ${values.size_images}::jsonb,
          stock = ${values.stock},
          track_variant_stock = ${values.track_variant_stock},
          track_variant_pricing = ${values.track_variant_pricing},
          sizes = ${values.sizes},
          material = ${values.material}, colour = ${values.colour},
          features = ${values.features}, added_days = ${values.added_days},
          sold = ${values.sold}, featured = ${values.featured},
          is_demo = ${values.is_demo}, updated_at = ${values.updated_at}
        WHERE id = ${data.id}
        RETURNING id
      `;
      const updatedProduct = result[0];
      if (!updatedProduct) throw new Error("Product not found");
      productId = updatedProduct["id"];
    } else {
      const result = await tx`
        INSERT INTO public.products (
          slug, name, sku, category, brand, description, price, gst_rate,
          price_on_request, sale_price, images, colour_images, size_images, stock, sizes, material,
          colour, features, added_days, sold, featured, is_demo,
          track_variant_stock, track_variant_pricing, is_published, updated_at
        ) VALUES (
          ${values.slug}, ${values.name}, ${values.sku}, ${values.category},
          ${values.brand}, ${values.description}, ${values.price}, ${values.gst_rate},
          ${values.price_on_request}, ${values.sale_price}, ${values.images}, ${values.colour_images}::jsonb, ${values.size_images}::jsonb,
          ${values.stock}, ${values.sizes}, ${values.material}, ${values.colour},
          ${values.features}, ${values.added_days}, ${values.sold},
          ${values.featured}, ${values.is_demo},
          ${values.track_variant_stock}, ${values.track_variant_pricing},
          false, ${values.updated_at}
        ) RETURNING id
      `;
      const insertedProduct = result[0];
      if (!insertedProduct) throw new Error("Product insert failed");
      productId = insertedProduct["id"];
    }

    await tx`DELETE FROM public.product_variants WHERE product_id = ${productId}`;

    if (data.trackVariantStock || data.trackVariantPricing) {
      for (const variant of variants) {
        await tx`
          INSERT INTO public.product_variants
            (product_id, colour, size, stock, price, sale_price)
          VALUES (
            ${productId}, ${variant.colour}, ${variant.size},
            ${data.trackVariantStock ? variant.stock : 0},
            ${data.trackVariantPricing ? (variant.price ?? null) : null},
            ${data.trackVariantPricing ? (variant.salePrice ?? null) : null}
          )
        `;
      }
    }
  });

  return { success: true };
}

export async function setLocalProductPublished(input: { id: string; isPublished: boolean }) {
  await requireLocalStaff();

  const data = z
    .object({
      id: z.string().uuid(),
      isPublished: z.boolean(),
    })
    .parse(input);

  const result = await localDb`
    UPDATE public.products
    SET is_published = ${data.isPublished},
        updated_at = NOW()
    WHERE id = ${data.id}
    RETURNING id
  `;

  if (result.length === 0) {
    throw new Error("Product not found");
  }

  return { success: true };
}

export async function deleteLocalProduct(input: { id: string }) {
  await requireLocalAdmin();
  const data = z.object({ id: z.string().uuid() }).parse(input);
  const result = await localDb`
    DELETE FROM public.products
    WHERE id = ${data.id}
    RETURNING id
  `;
  if (result.length === 0) throw new Error("Product not found");
  return { success: true };
}

export async function importLocalProductCsv(csv: string) {
  await requireLocalStaff();

  const activeCategories = await localDb<{ slug: string; name: string }[]>`
  SELECT slug, name FROM public.categories WHERE is_active = TRUE
`;
  const preview = parseProductCsv(csv, activeCategories);

  if (preview.errors.length) {
    return { count: 0, errors: preview.errors };
  }

  const existing = await localDb<{ sku: string; slug: string }[]>`
    SELECT sku, slug FROM public.products
  `;

  const duplicates = findImportDuplicates(preview.rows, existing);

  if (duplicates.length) {
    return { count: 0, errors: duplicates };
  }

  const products = preview.rows.map(({ product }) => productInput.parse(product));

  await localDb.begin(async (tx) => {
    for (const data of products) {
      await tx`
        INSERT INTO public.products (
          slug, name, sku, category, brand, description, price, gst_rate,
price_on_request, sale_price, images, stock, sizes, material,
          colour, features, added_days, sold, featured, is_demo, is_published, updated_at
        ) VALUES (
          ${slugify(data.slug || data.name)}, ${data.name}, ${data.sku},
          ${data.category}, ${data.brand}, ${data.description}, ${data.price}, ${data.gstRate},
${data.priceOnRequest ?? false}, ${data.salePrice}, ${data.images},
          ${data.stock}, ${data.sizes}, ${data.material}, ${data.colour},
          ${data.features}, ${data.addedDays}, ${data.sold}, ${data.featured},
          false, false, NOW()
        )
      `;
    }
  });

  return { count: products.length, errors: [] };
}
