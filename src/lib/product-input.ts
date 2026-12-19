import * as z from "zod";
export const productInput = z
  .object({
    id: z.string().uuid().optional(),
    slug: z.string().optional(),
    name: z.string().trim().min(2).max(160),
    sku: z.string().trim().min(2).max(60),
    category: z.string().trim().min(2).max(80),
    brand: z.string().trim().min(2).max(80),
    description: z.string().trim().min(10).max(3000),
    price: z.number().nonnegative().max(100000000),
    priceOnRequest: z.boolean().optional(),
    gstRate: z.number().min(0).max(100).default(18),
    salePrice: z.number().nonnegative().max(100000000).nullable(),
    images: z.array(z.string().min(1)).min(1).max(8),
    stock: z.number().int().nonnegative().max(100000000),
    sizes: z.array(z.string().trim().min(1).max(30)).max(30),
    material: z.string().trim().max(120),
    colour: z.string().trim().max(80),
    trackVariantStock: z.boolean().optional(),
    variants: z
      .array(
        z.object({
          colour: z.string().trim().min(1).max(40),
          size: z.string().trim().min(1).max(30),
          stock: z.number().int().nonnegative().max(100000000),
        }),
      )
      .max(900)
      .optional(),
    features: z.array(z.string().trim().min(1).max(200)).max(30),
    addedDays: z.number().int().nonnegative().max(100000),
    sold: z.number().int().nonnegative().max(100000000),
    featured: z.boolean(),
  })
  .refine((value) => value.salePrice === null || value.salePrice <= value.price, {
    message: "Sale price must not be higher than the regular price",
    path: ["salePrice"],
  })
  .superRefine((value, ctx) => {
    if (!value.trackVariantStock) return;

    const colours = value.colour
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const sizes = value.sizes.map((item) => item.trim()).filter(Boolean);
    const uniqueColours = new Set(colours.map((item) => item.toLowerCase()));
    const uniqueSizes = new Set(sizes.map((item) => item.toLowerCase()));

    if (!colours.length || !sizes.length) {
      ctx.addIssue({
        code: "custom",
        path: ["colour"],
        message: "Variant stock requires at least one colour and one size.",
      });
      return;
    }
    if (uniqueColours.size !== colours.length) {
      ctx.addIssue({ code: "custom", path: ["colour"], message: "Remove duplicate colour names." });
    }
    if (uniqueSizes.size !== sizes.length) {
      ctx.addIssue({ code: "custom", path: ["sizes"], message: "Remove duplicate sizes." });
    }

    const variants = value.variants ?? [];
    const keys = new Set<string>();

    for (const variant of variants) {
      const key = `${variant.colour.trim().toLowerCase()}|${variant.size.trim().toLowerCase()}`;
      if (keys.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["variants"],
          message: "Each colour and size combination must be unique.",
        });
      }
      keys.add(key);
    }

    if (variants.length !== colours.length * sizes.length) {
      ctx.addIssue({
        code: "custom",
        path: ["variants"],
        message: "Enter stock for every colour and size combination.",
      });
    }

    for (const colour of colours) {
      for (const size of sizes) {
        const key = `${colour.toLowerCase()}|${size.toLowerCase()}`;
        if (!keys.has(key)) {
          ctx.addIssue({
            code: "custom",
            path: ["variants"],
            message: `Missing stock for ${colour} / ${size}.`,
          });
        }
      }
    }

    const totalStock = variants.reduce((total, variant) => total + variant.stock, 0);
    if (totalStock > 100000000 || value.stock !== totalStock) {
      ctx.addIssue({
        code: "custom",
        path: ["stock"],
        message: "Total stock must equal the sum of all variant stock quantities.",
      });
    }
  });

export type ProductInput = z.infer<typeof productInput>;
