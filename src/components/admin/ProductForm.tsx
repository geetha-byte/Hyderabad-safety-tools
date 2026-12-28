import { useState, type FormEvent } from "react";
import { ImagePlus, LoaderCircle, Save, X, WandSparkles } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import type { Product } from "@/lib/catalog";
import {
  saveLocalProduct,
  uploadLocalProductImage,
  enhanceLocalProductImage,
  type ProductInput,
} from "@/lib/local-products.functions";
import { createLocalCategoryFn } from "@/lib/local-categories.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ProductDescriptionEditor } from "@/components/admin/ProductDescriptionEditor";

const blank: ProductInput = {
  name: "",
  sku: "",
  category: "ppe",
  brand: "",
  description: "",
  price: 0,
  salePrice: null,
  gstRate: 18,
  images: [],
  colourImages: {},
  sizeImages: {},
  stock: 0,
  sizes: [],
  material: "",
  colour: "",
  features: [],
  addedDays: 0,
  sold: 0,
  featured: false,
  trackVariantStock: false,
  trackVariantPricing: false,
  variants: [],
};

const field = "h-11 rounded-none bg-background";
const split = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
type SupportedImageMime = "image/jpeg" | "image/png" | "image/webp";

async function prepareImageUpload(file: File): Promise<{
  mimeType: SupportedImageMime;
  base64: string;
}> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Each image must be smaller than 5 MB.");
  }

  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());

  let mimeType: SupportedImageMime;

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    mimeType = "image/jpeg";
  } else if (
    bytes.length >= 8 &&
    bytes[0] === 137 &&
    bytes[1] === 80 &&
    bytes[2] === 78 &&
    bytes[3] === 71 &&
    bytes[4] === 13 &&
    bytes[5] === 10 &&
    bytes[6] === 26 &&
    bytes[7] === 10
  ) {
    mimeType = "image/png";
  } else if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    mimeType = "image/webp";
  } else {
    throw new Error(
      "Unsupported image format. Please use JPG, PNG or WebP. Convert HEIC/HEIF photos to JPG first.",
    );
  }

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not read image."));
        return;
      }
      resolve(result.split(",")[1] ?? "");
    };

    reader.onerror = () => reject(new Error("Could not read image."));
    reader.readAsDataURL(file);
  });

  return { mimeType, base64 };
}
export function ProductForm({
  product,
  onClose,
  categories,
  brands,
}: {
  product: Product | null;
  onClose: () => void;
  categories: { slug: string; name: string }[];
  brands: string[];
}) {
  const [form, setForm] = useState<ProductInput>(() =>
    product
      ? {
          id: product.id,
          slug: product.slug,
          name: product.name,
          sku: product.sku,
          category: product.category,
          priceOnRequest: product.priceOnRequest ?? false,
          brand: product.brand,
          description: product.description,
          price: product.price,
          salePrice: product.salePrice ?? null,
          gstRate: product.gstRate ?? 18,
          images: product.imagePaths ?? product.images,
          colourImages: product.colourImages ?? {},
          sizeImages: product.sizeImages ?? {},
          stock: product.stock,
          sizes: product.sizes ?? [],
          material: product.material,
          colour: product.colour,
          features: product.features,
          addedDays: product.addedDays,
          sold: product.sold,
          featured: !!product.featured,
          trackVariantStock: product.trackVariantStock ?? false,
          trackVariantPricing: product.trackVariantPricing ?? false,
          variants: product.variants ?? [],
        }
      : blank,
  );
  const [previews, setPreviews] = useState<string[]>(product?.images ?? []);
  const [sizeText, setSizeText] = useState((product?.sizes ?? []).join(", "));
  const [featureText, setFeatureText] = useState((product?.features ?? []).join(", "));
  const [busy, setBusy] = useState(false);
  const [enhancingIndex, setEnhancingIndex] = useState<number | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [brandOpen, setBrandOpen] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");
  const [categoryBusy, setCategoryBusy] = useState(false);
  const save = useServerFn(saveLocalProduct);
  const enhanceImageFn = useServerFn(enhanceLocalProductImage);
  const createCategory = useServerFn(createLocalCategoryFn);
  const queryClient = useQueryClient();

  const set = <K extends keyof ProductInput>(key: K, value: ProductInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const variantColours = split(form.colour);
  const variantSizes = split(sizeText);

  function syncVariantOptions(nextColourText: string, nextSizeText: string) {
    const colours = split(nextColourText);
    const sizes = split(nextSizeText);
    setForm((current) => {
      const previous = new Map(
        (current.variants ?? []).map((v) => [
          `${v.colour.toLowerCase()}|${v.size.toLowerCase()}`,
          v,
        ]),
      );
      const variants = colours.flatMap((colour) =>
        sizes.map((size) => {
          const old = previous.get(`${colour.toLowerCase()}|${size.toLowerCase()}`);
          return {
            colour,
            size,
            stock: old?.stock ?? 0,
            price: old?.price ?? null,
            salePrice: old?.salePrice ?? null,
          };
        }),
      );
      return {
        ...current,
        colour: nextColourText,
        sizes,
        variants,
        stock: current.trackVariantStock
          ? variants.reduce((sum, variant) => sum + variant.stock, 0)
          : current.stock,
      };
    });
  }

  function updateVariantStock(colour: string, size: string, stock: number) {
    setForm((current) => {
      const variants = (current.variants ?? []).map((variant) =>
        variant.colour.toLowerCase() === colour.toLowerCase() &&
        variant.size.toLowerCase() === size.toLowerCase()
          ? { ...variant, stock }
          : variant,
      );
      return {
        ...current,
        variants,
        stock: variants.reduce((sum, variant) => sum + variant.stock, 0),
      };
    });
  }

  function toggleVariantStock(enabled: boolean) {
    setForm((current) => {
      const variants = split(current.colour).flatMap((colour) =>
        split(sizeText).map((size) => {
          const old = current.variants?.find(
            (v) =>
              v.colour.toLowerCase() === colour.toLowerCase() &&
              v.size.toLowerCase() === size.toLowerCase(),
          );
          return {
            colour,
            size,
            stock: old?.stock ?? 0,
            price: old?.price ?? null,
            salePrice: old?.salePrice ?? null,
          };
        }),
      );
      return {
        ...current,
        trackVariantStock: enabled,
        variants,
        stock: enabled
          ? variants.reduce((sum, v) => sum + v.stock, 0)
          : current.stock,
      };
    });
  }

  function toggleVariantPricing(enabled: boolean) {
    setForm((current) => {
      const variants = split(current.colour).flatMap((colour) =>
        split(sizeText).map((size) => {
          const old = current.variants?.find(
            (v) =>
              v.colour.toLowerCase() === colour.toLowerCase() &&
              v.size.toLowerCase() === size.toLowerCase(),
          );
          return {
            colour,
            size,
            stock: old?.stock ?? 0,
            price: old?.price ?? null,
            salePrice: old?.salePrice ?? null,
          };
        }),
      );
      return { ...current, trackVariantPricing: enabled, variants };
    });
  }

  function updateVariantPricing(
    colour: string,
    size: string,
    field: "price" | "salePrice",
    value: number | null,
  ) {
    setForm((current) => ({
      ...current,
      variants: (current.variants ?? []).map((variant) =>
        variant.colour.toLowerCase() === colour.toLowerCase() &&
        variant.size.toLowerCase() === size.toLowerCase()
          ? { ...variant, [field]: value }
          : variant,
      ),
    }));
  }

  const brandOptions = [
    ...new Set([...brands, form.brand].map((brand) => brand.trim()).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b));

  function handleAddBrand() {
    const brand = newBrandName.trim();

    if (brand.length < 2) {
      toast.error("Brand name must be at least 2 characters.");
      return;
    }

    set("brand", brand);
    setNewBrandName("");
    setBrandOpen(false);
    toast.success("Brand selected. Save the product to keep it.");
  }

  async function handleCreateCategory() {
    if (newCategoryName.trim().length < 2) {
      toast.error("Category name must be at least 2 characters.");
      return;
    }

    setCategoryBusy(true);

    try {
      const category = await createCategory({
        data: {
          name: newCategoryName.trim(),
          description: newCategoryDescription.trim(),
        },
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-categories"] }),
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
      ]);

      const createdSlug = category?.["slug"];

      if (typeof createdSlug !== "string") {
        throw new Error("Category was created, but its slug was not returned.");
      }

      set("category", createdSlug);
      setNewCategoryName("");
      setNewCategoryDescription("");
      setCategoryOpen(false);
      toast.success("Category created and selected.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create category.");
    } finally {
      setCategoryBusy(false);
    }
  }

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);

    try {
      for (const file of Array.from(files)) {
        const { mimeType, base64 } = await prepareImageUpload(file);

        const result = await uploadLocalProductImage({
          data: { mimeType, base64 },
        });

        setForm((current) => ({
          ...current,
          images: [...current.images, result.path],
        }));

        setPreviews((current) => [...current, URL.createObjectURL(file)]);
      }

      toast.success("Product photo uploaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Photo upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function enhanceImage(index: number) {
    const imagePath = form.images[index];

    if (!imagePath) {
      toast.error("Save or upload this image before enhancing it.");
      return;
    }

    setBusy(true);
    setEnhancingIndex(index);

    try {
      const result = await enhanceImageFn({ data: { imagePath } });

       setForm((current) => ({
  ...current,
  images: current.images.map((image, i) => (i === index ? result.path : image)),
  colourImages: Object.fromEntries(
    Object.entries(current.colourImages ?? {}).map(([colour, assignedImage]) => [
      colour,
      assignedImage === imagePath ? result.path : assignedImage,
    ]),
  ),
  sizeImages: Object.fromEntries(
    Object.entries(current.sizeImages ?? {}).map(([size, assignedImage]) => [
      size,
      assignedImage === imagePath ? result.path : assignedImage,
    ]),
  ),
}));
      setPreviews((current) => current.map((image, i) => (i === index ? result.path : image)));

      toast.success(
        `Enhanced image created: ${result.width} × ${result.height}. Original preserved.`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Image enhancement failed.");
    } finally {
      setEnhancingIndex(null);
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.images.length) {
      toast.error("Add at least one product photo.");
      return;
    }
    if (form.salePrice !== null && form.salePrice > form.price) {
      toast.error("Sale price must not be higher than regular price.");
      return;
    }
    setBusy(true);
    try {
      const sizes = split(sizeText);
      const variants = (form.trackVariantStock || form.trackVariantPricing)
        ? (form.variants ?? [])
        : [];
      const stock = form.trackVariantStock
        ? variants.reduce((sum, variant) => sum + variant.stock, 0)
        : form.stock;
      await save({ data: { ...form, stock, sizes, variants, features: split(featureText) } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
      ]);
      toast.success(
        product ? "Product updated on the storefront" : "Product added to the storefront",
      );
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save product");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="product-name">Product name</Label>
          <Input
            id="product-name"
            required
            minLength={2}
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            className={field}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sku">SKU</Label>
          <Input
            id="sku"
            required
            value={form.sku}
            onChange={(e) => set("sku", e.target.value)}
            className={field}
            placeholder="e.g. HST-FE-001"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="brand">Brand</Label>
          <select
            id="brand"
            required
            value={form.brand}
            onChange={(e) => set("brand", e.target.value)}
            className="h-11 w-full rounded-none border border-input bg-background px-3 text-sm"
          >
            <option value="" disabled>
              Select a brand
            </option>
            {brandOptions.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setBrandOpen((open) => !open)}
          >
            {brandOpen ? "Cancel Add Brand" : "+ Add New Brand"}
          </Button>

          {brandOpen && (
            <div className="flex gap-2 border border-border p-3">
              <Input
                placeholder="Enter new brand name"
                value={newBrandName}
                onChange={(e) => setNewBrandName(e.target.value)}
                maxLength={100}
                className={field}
              />
              <Button
                type="button"
                disabled={newBrandName.trim().length < 2}
                onClick={handleAddBrand}
              >
                Add Brand
              </Button>
            </div>
          )}
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="category">Category</Label>
          <select
            id="category"
            value={form.category}
            onChange={(e) => set("category", e.target.value)}
            className="h-11 w-full rounded-none border border-input bg-background px-3 text-sm"
          >
            {categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCategoryOpen((open) => !open)}
          >
            {categoryOpen ? "Cancel Add Category" : "+ Add New Category"}
          </Button>

          {categoryOpen && (
            <div className="space-y-3 border border-border p-4">
              <Input
                placeholder="Category name"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                maxLength={100}
                className={field}
              />
              <Textarea
                placeholder="Category description"
                value={newCategoryDescription}
                onChange={(e) => setNewCategoryDescription(e.target.value)}
                maxLength={500}
                rows={3}
              />
              <Button type="button" disabled={categoryBusy} onClick={handleCreateCategory}>
                {categoryBusy ? "Creating..." : "Save Category"}
              </Button>
            </div>
          )}
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="description">Product Description</Label>
          <ProductDescriptionEditor
            value={form.description}

            onChange={(value) => set("description", value)}

            onUploadImage={async (file) => {
              const { mimeType, base64 } = await prepareImageUpload(file);

              const result = await uploadLocalProductImage({
                data: { mimeType, base64 },
              });

              return result.path;
            }}
          />
        </div>
        <label className="flex items-center gap-3 text-sm font-semibold sm:col-span-2">
          <input
            type="checkbox"
            checked={form.priceOnRequest ?? false}
            onChange={(e) => {
              set("priceOnRequest", e.target.checked);
              if (e.target.checked) set("salePrice", null);
            }}
          />
          Price on request
        </label>
        <div className="space-y-2">
          <Label htmlFor="price">Regular price (₹)</Label>
          <Input
            id="price"
            type="number"
            min="0"
            step="0.01"
            required
            disabled={form.priceOnRequest}
            value={form.price}
            onChange={(e) => set("price", e.target.valueAsNumber || 0)}
            className={field}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sale-price">Sale price (₹, optional)</Label>
          <Input
            id="sale-price"
            type="number"
            min="0"
            step="0.01"
            disabled={form.priceOnRequest}
            value={form.salePrice ?? ""}
            onChange={(e) =>
              set("salePrice", e.target.value === "" ? null : e.target.valueAsNumber)
            }
            className={field}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="gst-rate">GST rate (%)</Label>
          <Input
            id="gst-rate"
            type="number"
            min="0"
            max="100"
            step="0.01"
            required
            value={form.gstRate}
            onChange={(e) => set("gstRate", e.target.valueAsNumber || 0)}
            className={field}
          />
        </div>
        {!form.trackVariantStock && (
          <div className="space-y-2">
            <Label htmlFor="stock">Stock quantity</Label>
            <Input
              id="stock"
              type="number"
              min="0"
              step="1"
              required
              value={form.stock}
              onChange={(e) => set("stock", e.target.valueAsNumber || 0)}
              className={field}
            />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="sold">Units sold</Label>
          <Input
            id="sold"
            type="number"
            min="0"
            step="1"
            required
            value={form.sold}
            onChange={(e) => set("sold", e.target.valueAsNumber || 0)}
            className={field}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="material">Material</Label>
          <Input
            id="material"
            value={form.material}
            onChange={(e) => set("material", e.target.value)}
            className={field}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="colour">Colours (optional)</Label>
          <Input
            id="colour"
            placeholder="Black, Brown"
            maxLength={80}
            value={form.colour}
            onChange={(e) => syncVariantOptions(e.target.value, sizeText)}
            className={field}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="sizes">Sizes (optional)</Label>
          <Input
            id="sizes"
            value={sizeText}
            onChange={(e) => {
              setSizeText(e.target.value);
              syncVariantOptions(form.colour, e.target.value);
            }}
            className={field}
            placeholder="S, M, L, XL or 6, 7, 8, 9"
          />
        </div>
        <div className="sm:col-span-2 rounded-md border border-border p-4 space-y-4">
          <label className="flex items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              className="h-4 w-4 accent-accent"
              checked={!!form.trackVariantStock}
              onChange={(e) => toggleVariantStock(e.target.checked)}
            />
            Track stock separately for each colour and size
          </label>

          <label className="flex items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              className="h-4 w-4 accent-accent"
              checked={!!form.trackVariantPricing}
              onChange={(e) => toggleVariantPricing(e.target.checked)}
            />
            Set different prices for each colour and size
          </label>

          {(form.trackVariantStock || form.trackVariantPricing) && (
            <>
              <p className="text-xs text-muted-foreground">
                Configure each colour and size combination below.
                {form.trackVariantStock && " Stock totals are calculated automatically."}
                {form.trackVariantPricing && " Enter a regular price and an optional sale price."}
              </p>

              {variantColours.length > 0 && variantSizes.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr>
                        <th className="p-2 text-left">Colour / Size</th>
                        {variantSizes.map((size) => (
                          <th key={size} className="p-2 text-center">{size}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {variantColours.map((colour) => (
                        <tr key={colour} className="border-t border-border">
                          <th className="p-2 text-left align-top">{colour}</th>
                          {variantSizes.map((size) => {
                            const variant = form.variants?.find(
                              (v) =>
                                v.colour.toLowerCase() === colour.toLowerCase() &&
                                v.size.toLowerCase() === size.toLowerCase(),
                            );
                            return (
                              <td key={size} className="p-2 align-top">
                                <div className="min-w-[112px] space-y-2">
                                  {form.trackVariantStock && (
                                    <Input
                                      aria-label={`${colour} size ${size} stock`}
                                      type="number"
                                      min="0"
                                      step="1"
                                      value={variant?.stock ?? 0}
                                      onChange={(e) =>
                                        updateVariantStock(colour, size, e.target.valueAsNumber || 0)
                                      }
                                      placeholder="Stock"
                                      className="h-9 text-center"
                                    />
                                  )}
                                  {form.trackVariantPricing && (
                                    <>
                                      <Input
                                        aria-label={`${colour} size ${size} regular price`}
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={variant?.price ?? ""}
                                        onChange={(e) =>
                                          updateVariantPricing(
                                            colour, size, "price",
                                            e.target.value === "" ? null : e.target.valueAsNumber,
                                          )
                                        }
                                        placeholder="Regular price"
                                        className="h-9"
                                      />
                                      <Input
                                        aria-label={`${colour} size ${size} sale price`}
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={variant?.salePrice ?? ""}
                                        onChange={(e) =>
                                          updateVariantPricing(
                                            colour, size, "salePrice",
                                            e.target.value === "" ? null : e.target.valueAsNumber,
                                          )
                                        }
                                        placeholder="Sale price (optional)"
                                        className="h-9"
                                      />
                                    </>
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-destructive">
                  Enter at least one colour and one size to create the variant matrix.
                </p>
              )}

              {form.trackVariantStock && (
                <p className="text-sm font-bold">Total available stock: {form.stock}</p>
              )}
            </>
          )}
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="features">Features, separated by commas</Label>
          <Textarea
            id="features"
            rows={3}
            value={featureText}
            onChange={(e) => setFeatureText(e.target.value)}
            className="rounded-none bg-background"
            placeholder="Steel toe cap, Oil-resistant sole"
          />
        </div>
      </div>

      <div className="space-y-3">
        <Label>Product photos</Label>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {previews.map((image, index) => (
            <div
              key={`${form.images[index]}-${index}`}
              className="relative aspect-square border border-border bg-product-surface"
            >
              <img
                src={image}
                alt={`Product ${index + 1}`}
                className="h-full w-full object-contain mix-blend-multiply p-2"
              />
              <Button
                type="button"
                variant="destructive"
                size="icon"
                aria-label={`Remove photo ${index + 1}`}

                onClick={() => {
  const removedImage = form.images[index];

  setForm((current) => ({
    ...current,
    images: current.images.filter((_, i) => i !== index),
    colourImages: Object.fromEntries(
      Object.entries(current.colourImages ?? {}).filter(
        ([, imagePath]) => imagePath !== removedImage,
      ),
    ),
    sizeImages: Object.fromEntries(
      Object.entries(current.sizeImages ?? {}).filter(
        ([, imagePath]) => imagePath !== removedImage,
      ),
    ),
  }));

  setPreviews((current) => current.filter((_, i) => i !== index));
}}
                className="absolute right-1 top-1 h-7 w-7"
              >
                <X className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => enhanceImage(index)}
                className="absolute bottom-1 left-1 right-1 h-8 gap-1 px-1 text-xs"
              >
                {enhancingIndex === index ? (
                  <LoaderCircle className="h-3 w-3 animate-spin" />
                ) : (
                  <WandSparkles className="h-3 w-3" />
                )}
                {enhancingIndex === index ? "Enhancing..." : "Enhance Resolution"}
              </Button>
            </div>
          ))}
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-input bg-background text-center text-xs text-muted-foreground hover:border-accent">
            <ImagePlus className="h-6 w-6 text-accent" />
            Upload photo
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              onChange={(e) => upload(e.target.files)}
              disabled={busy}
            />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">JPG, PNG or WebP. Up to 5 MB each.</p>

        {variantColours.length > 0 && form.images.length > 0 && (
          <div className="space-y-3 rounded-md border border-border p-4">
            <div>
              <p className="font-semibold">Assign photos to colours</p>
              <p className="text-xs text-muted-foreground">
                Choose which uploaded photo should appear when a customer selects each colour.
              </p>
            </div>
            {variantColours.map((colour) => (
              <div key={colour} className="grid gap-2 sm:grid-cols-[1fr_1fr] sm:items-center">
                <Label htmlFor={`colour-image-${colour}`}>{colour}</Label>
                <select
                  id={`colour-image-${colour}`}
                  value={form.colourImages?.[colour] ?? ""}
                  onChange={(e) =>
                    setForm((current) => {
                      const colourImages = { ...(current.colourImages ?? {}) };
                      if (e.target.value) {
                        colourImages[colour] = e.target.value;
                      } else {
                        delete colourImages[colour];
                      }
                      return { ...current, colourImages };
                    })
                  }
                  className="h-10 w-full border border-input bg-background px-3 text-sm"
                >
                  <option value="">Use default product photo</option>
                  {form.images.map((image, index) => (
                    <option key={`${image}-${index}`} value={image}>
                      Photo {index + 1}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}

        {variantSizes.length > 0 && form.images.length > 0 && (
          <div className="space-y-3 rounded-md border border-border p-4">
            <div>
              <p className="font-semibold">Assign photos to sizes</p>
              <p className="text-xs text-muted-foreground">
                Choose which uploaded photo should appear when a customer selects each size.
              </p>
            </div>
            {variantSizes.map((size) => (
              <div key={size} className="grid gap-2 sm:grid-cols-[1fr_1fr] sm:items-center">
                <Label htmlFor={`size-image-${size}`}>{size}</Label>
                <select
                  id={`size-image-${size}`}
                  value={form.sizeImages?.[size] ?? ""}
                  onChange={(e) =>
                    setForm((current) => {
                      const sizeImages = { ...(current.sizeImages ?? {}) };
                      if (e.target.value) {
                        sizeImages[size] = e.target.value;
                      } else {
                        delete sizeImages[size];
                      }
                      return { ...current, sizeImages };
                    })
                  }
                  className="h-10 w-full border border-input bg-background px-3 text-sm"
                >
                  <option value="">Use default product photo</option>
                  {form.images.map((image, index) => (
                    <option key={`${image}-${index}`} value={image}>
                      Photo {index + 1}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </div>

      <label className="flex items-center gap-3 text-sm font-semibold">
        <input
          type="checkbox"
          className="h-4 w-4 accent-accent"
          checked={form.featured}
          onChange={(e) => set("featured", e.target.checked)}
        />
        Feature this product on the home page
      </label>
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose} className="rounded-none">
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={busy}
          className="rounded-none bg-accent text-accent-foreground hover:bg-accent/90"
        >
          {busy ? <LoaderCircle className="animate-spin" /> : <Save />}
          {product ? "Save changes" : "Add product"}
        </Button>
      </div>
    </form>
  );
}
