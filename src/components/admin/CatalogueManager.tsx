import { smallImage } from "@/lib/small-image";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Edit, FileUp, LoaderCircle, PackagePlus, Trash2, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import {
  deleteLocalProduct,
  listLocalAdminProducts,
  setLocalProductPublished,
} from "@/lib/local-products.functions";
import {
  listLocalAdminCategories,
  createLocalCategoryFn,
  updateLocalCategoryFn,
  setLocalCategoryStatusFn,
  deleteLocalCategoryFn,
} from "@/lib/local-categories.functions";
import { productPriceLabel, type Product } from "@/lib/catalog";
import { localCurrentSession } from "@/lib/local-auth-api.functions";
import { ProductPager } from "@/components/admin/ProductPager";
import type { PageSize, ProductListSearch } from "@/lib/product-list";
import { ProductForm } from "@/components/admin/ProductForm";
import { CsvImport } from "@/components/admin/CsvImport";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type Props = {
  view: "products" | "categories";
  list?: ProductListSearch;
  onListChange?: (change: ProductListSearch, options?: { replace?: boolean }) => void;
};

const noFilters: ProductListSearch = {};

export function CatalogueManager({ view, list = noFilters, onListChange }: Props) {
  const fetchProducts = useServerFn(listLocalAdminProducts);
  const createCategory = useServerFn(createLocalCategoryFn);
  const updateCategory = useServerFn(updateLocalCategoryFn);
  const changeCategoryStatus = useServerFn(setLocalCategoryStatusFn);
  const removeCategory = useServerFn(deleteLocalCategoryFn);
  const fetchCategories = useServerFn(listLocalAdminCategories);
  const removeProduct = useServerFn(deleteLocalProduct);
  const changeProductPublication = useServerFn(setLocalProductPublished);
  const queryClient = useQueryClient();
  // Only hides buttons; the server checks the role again on every action.
  const { data: me } = useQuery({
    queryKey: ["admin-me"],
    queryFn: () => localCurrentSession(),
    gcTime: 0,
  });
  const isAdmin = me?.role === "admin";
  const {
    data: products,
    isLoading,
    error,
  } = useQuery({ queryKey: ["admin-products"], queryFn: () => fetchProducts() });
  const {
    data: categories = [],
    isLoading: categoriesLoading,
    error: categoriesError,
  } = useQuery({
    queryKey: ["admin-categories"],
    queryFn: () => fetchCategories(),
  });
  const [editor, setEditor] = useState<{ product: Product | null } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingPublication, setUpdatingPublication] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<{
    id: string;
    name: string;
    description: string;
  } | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [categoryDescription, setCategoryDescription] = useState("");
  const [categorySaving, setCategorySaving] = useState(false);
  const categoryFilter = list.cat ?? "all";
  const stockFilter = list.stock ?? "all";
  const statusFilter = list.status ?? "all";
  const draftCount = (products ?? []).filter((product) => !product.isPublished).length;
  const publishedCount = (products ?? []).length - draftCount;
  const productSort = list.sort ?? "recently-added";
  const pageSize: PageSize = list.size ?? 50;
  const listTop = useRef<HTMLDivElement>(null);

  // Typing filters at once; the page address follows after a short pause.
  const [productSearch, setProductSearch] = useState(list.q ?? "");
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopSearchTimer = () => {
    if (searchTimer.current === null) return false;
    clearTimeout(searchTimer.current);
    searchTimer.current = null;
    return true;
  };
  useEffect(() => {
    if (searchTimer.current === null) setProductSearch(list.q ?? "");
  }, [list.q]);
  useEffect(
    () => () => {
      if (searchTimer.current !== null) clearTimeout(searchTimer.current);
    },
    [],
  );
  const changeSearch = (value: string) => {
    setProductSearch(value);
    stopSearchTimer();
    searchTimer.current = setTimeout(() => {
      searchTimer.current = null;
      onListChange?.({ q: value || undefined, page: undefined }, { replace: true });
    }, 300);
  };
  const changeList = (change: ProductListSearch) =>
    onListChange?.(stopSearchTimer() ? { q: productSearch || undefined, ...change } : change);
  const filteredProducts = (products ?? [])
    .filter((product) => {
      const search = productSearch.trim().toLowerCase();

      const matchesSearch =
        !search ||
        [product.name, product.sku, product.brand].some((value) =>
          String(value ?? "")
            .toLowerCase()
            .includes(search),
        );

      const matchesCategory = categoryFilter === "all" || product.category === categoryFilter;

      const matchesStock =
        stockFilter === "all" ||
        (stockFilter === "in-stock" ? product.stock > 0 : product.stock <= 0);

      const matchesStatus =
        statusFilter === "all" || (statusFilter === "published") === Boolean(product.isPublished);

      return matchesSearch && matchesCategory && matchesStock && matchesStatus;
    })
    .sort((a, b) => {
      const dateA =
        new Date(
          String(productSort === "recently-edited" ? (a.updatedAt ?? "") : (a.createdAt ?? "")),
        ).getTime() || 0;
      const dateB =
        new Date(
          String(productSort === "recently-edited" ? (b.updatedAt ?? "") : (b.createdAt ?? "")),
        ).getTime() || 0;
      return dateB - dateA;
    });
  const totalPages = Math.ceil(filteredProducts.length / pageSize);
  const currentPage = Math.min(list.page ?? 1, totalPages || 1);
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const firstProduct = filteredProducts.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const lastProduct = Math.min(currentPage * pageSize, filteredProducts.length);
  const pager = {
    first: firstProduct,
    last: lastProduct,
    total: filteredProducts.length,
    page: currentPage,
    totalPages,
    size: pageSize,
    onPage: (page: number) => changeList({ page: page > 1 ? page : undefined }),
    // Stay on the page that holds the first row now on screen.
    onSize: (size: PageSize) => {
      const page = Math.floor((firstProduct - 1) / size) + 1;
      changeList({ size: size === 50 ? undefined : size, page: page > 1 ? page : undefined });
    },
  };

  async function confirmDelete(id: string) {
    setDeleting(true);
    try {
      await removeProduct({ data: { id } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
      ]);
      toast.success("Product removed from the storefront");
    } catch (deleteError) {
      toast.error(deleteError instanceof Error ? deleteError.message : "Could not delete product");
    } finally {
      setDeleting(false);
    }
  }

  async function toggleProductPublication(product: Product) {
    const isPublished = !product.isPublished;
    setUpdatingPublication(product.id);
    try {
      await changeProductPublication({
        data: { id: product.id, isPublished },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
      ]);
      toast.success(isPublished ? "Product published successfully" : "Product moved to Draft");
    } catch (publicationError) {
      toast.error(
        publicationError instanceof Error
          ? publicationError.message
          : "Could not update product status",
      );
    } finally {
      setUpdatingPublication(null);
    }
  }
  function openNewCategory() {
    setEditingCategory(null);
    setCategoryName("");
    setCategoryDescription("");
    setCategoryDialogOpen(true);
  }

  function openEditCategory(category: { id: string; name: string; description: string }) {
    setEditingCategory(category);
    setCategoryName(category.name);
    setCategoryDescription(category.description);
    setCategoryDialogOpen(true);
  }

  async function saveCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCategorySaving(true);

    try {
      const data = {
        name: categoryName.trim(),
        description: categoryDescription.trim(),
      };

      if (editingCategory) {
        await updateCategory({ data: { ...data, id: editingCategory.id } });
        toast.success("Category updated successfully");
      } else {
        await createCategory({ data });
        toast.success("Category created successfully");
      }

      await queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      setCategoryDialogOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save category");
    } finally {
      setCategorySaving(false);
    }
  }
  async function toggleCategory(category: { id: string; is_active: boolean }) {
    try {
      await changeCategoryStatus({
        data: {
          id: category.id,
          isActive: !category.is_active,
        },
      });

      await queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });

      toast.success(category.is_active ? "Category deactivated" : "Category activated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update category");
    }
  }

  async function deleteCategory(id: string) {
    if (!window.confirm("Are you sure you want to delete this category?")) {
      return;
    }

    try {
      await removeCategory({ data: { id } });

      await queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });

      toast.success("Category deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete category");
    }
  }
  return (
    <div>
      <main className="container-x py-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h1 className="text-2xl font-bold">
              {view === "products" ? "Products" : "Categories"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Changes are saved online and applied to the storefront.
            </p>
          </div>
          {!error && view === "categories" && (
            <Button
              onClick={openNewCategory}
              className="bg-accent text-accent-foreground hover:bg-accent/90"
            >
              Add category
            </Button>
          )}
          {!error && view === "products" && (
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={isLoading}
                variant="outline"
                onClick={() => setImportOpen(true)}
                className="h-12 rounded-none"
              >
                <FileUp />
                Import CSV
              </Button>
              <Button
                onClick={() => setEditor({ product: null })}
                className="h-12 rounded-none bg-accent px-6 font-bold text-accent-foreground hover:bg-accent/90"
              >
                <PackagePlus />
                Add product
              </Button>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="grid min-h-64 place-items-center">
            <LoaderCircle className="h-8 w-8 animate-spin text-accent" />
            <span className="sr-only">Loading products</span>
          </div>
        ) : error ? (
          <div className="mt-10 border border-destructive/40 bg-card p-8 text-center">
            <h2 className="text-xl font-bold">Products could not be loaded</h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Refresh the page. If this keeps happening, sign out and sign in again.
            </p>
          </div>
        ) : (
          <>
            {view === "categories" && (
              <section className="mt-6 rounded-lg border border-border bg-card px-6 py-2">
                <div>
                  {categoriesLoading ? (
                    <p className="text-sm text-muted-foreground">Loading categories...</p>
                  ) : categoriesError ? (
                    <p className="text-sm text-destructive">Could not load categories.</p>
                  ) : (
                    <div className="divide-y divide-border">
                      {categories.map((category) => (
                        <div
                          key={category.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-4"
                        >
                          <div>
                            <p className="font-semibold">{category.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {category.slug} · {category.is_active ? "Active" : "Inactive"}
                            </p>
                            {category.description && (
                              <p className="mt-1 text-sm text-muted-foreground">
                                {category.description}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditCategory(category)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => toggleCategory(category)}
                            >
                              {category.is_active ? "Deactivate" : "Activate"}
                            </Button>
                            {isAdmin && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => deleteCategory(category.id)}
                              >
                                Delete
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                      {categories.length === 0 && (
                        <p className="py-6 text-center text-sm text-muted-foreground">
                          No categories found.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}
            {view === "products" && (
              <>
                <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(event) => changeSearch(event.target.value)}
                    placeholder="Search name, SKU or brand..."
                    className="w-full border border-border bg-card px-4 py-3 text-sm"
                  />

                  <select
                    value={categoryFilter}
                    onChange={(event) =>
                      changeList({
                        cat: event.target.value === "all" ? undefined : event.target.value,
                        page: undefined,
                      })
                    }
                    className="w-full border border-border bg-card px-4 py-3 text-sm"
                  >
                    <option value="all">All categories</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.slug}>
                        {category.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(event) => {
                      const value = event.target.value;
                      changeList({
                        status: value === "published" || value === "draft" ? value : undefined,
                        page: undefined,
                      });
                    }}
                    className="w-full border border-border bg-card px-4 py-3 text-sm"
                    aria-label="Filter by status"
                  >
                    <option value="all">Published and drafts</option>
                    <option value="published">Published ({publishedCount})</option>
                    <option value="draft">Drafts ({draftCount})</option>
                  </select>

                  <select
                    value={stockFilter}
                    onChange={(event) => {
                      const value = event.target.value;
                      changeList({
                        stock: value === "in-stock" || value === "out-of-stock" ? value : undefined,
                        page: undefined,
                      });
                    }}
                    className="w-full border border-border bg-card px-4 py-3 text-sm"
                  >
                    <option value="all">All stock statuses</option>
                    <option value="in-stock">In stock</option>
                    <option value="out-of-stock">Out of stock</option>
                  </select>

                  <select
                    value={productSort}
                    onChange={(event) =>
                      changeList({
                        sort:
                          event.target.value === "recently-edited" ? "recently-edited" : undefined,
                        page: undefined,
                      })
                    }
                    className="w-full border border-border bg-card px-4 py-3 text-sm"
                    aria-label="Sort products"
                  >
                    <option value="recently-added">Recently Added</option>
                    <option value="recently-edited">Recently Edited</option>
                  </select>
                </div>
                <div
                  ref={listTop}
                  className="mt-6 scroll-mt-24 overflow-hidden border border-border bg-card"
                >
                  {filteredProducts.length > 0 && <ProductPager {...pager} className="border-b" />}
                  <div className="hidden grid-cols-[80px_1fr_140px_100px_110px] gap-4 border-b border-border px-5 py-3 text-xs font-bold uppercase tracking-wider text-muted-foreground md:grid">
                    <span>Photo</span>
                    <span>Product</span>
                    <span>Price</span>
                    <span>Stock</span>
                    <span>Actions</span>
                  </div>
                  <div className="divide-y divide-border">
                    {paginatedProducts.map((product) => (
                      <div
                        key={product.id}
                        className="grid gap-4 p-5 md:grid-cols-[80px_1fr_140px_100px_190px] md:items-center"
                      >
                        <img
                          src={smallImage(product.images[0])}
                          alt=""
                          className="h-20 w-20 bg-product-surface object-contain mix-blend-multiply p-2"
                        />
                        <div>
                          <Link
                            to="/product/$slug"
                            params={{ slug: product.slug }}
                            target="_blank"
                            className="font-bold hover:text-accent"
                          >
                            {product.name}
                          </Link>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {product.sku} · {product.brand}
                            {product.isDemo ? " · Sample" : ""}
                          </p>
                          <span
                            className={`mt-2 inline-block px-2 py-1 text-xs font-semibold ${product.isPublished ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}
                          >
                            {product.isPublished ? "Published" : "Draft"}
                          </span>
                        </div>
                        <p className="font-semibold">{productPriceLabel(product)}</p>
                        <p
                          className={
                            product.priceOnRequest
                              ? "text-muted-foreground"
                              : product.stock > 0
                                ? "text-success"
                                : "text-destructive"
                          }
                        >
                          {product.priceOnRequest ? "Confirm stock" : `${product.stock} in stock`}
                        </p>
                        <div className="flex flex-wrap items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 px-2 text-xs"
                            disabled={updatingPublication === product.id}
                            onClick={() => toggleProductPublication(product)}
                          >
                            {product.isPublished ? (
                              <>
                                <EyeOff className="mr-1 h-3 w-3" />
                                Draft
                              </>
                            ) : (
                              <>
                                <Eye className="mr-1 h-3 w-3" />
                                Publish
                              </>
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${product.name}`}
                            onClick={() => setEditor({ product })}
                          >
                            <Edit />
                          </Button>
                          {isAdmin && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Delete ${product.name}`}
                                  className="text-destructive"
                                >
                                  <Trash2 />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent className="rounded-none">
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete this product?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    “{product.name}” will be removed from the storefront. This
                                    cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel className="rounded-none">
                                    Cancel
                                  </AlertDialogCancel>
                                  <AlertDialogAction
                                    disabled={deleting}
                                    onClick={() => confirmDelete(product.id)}
                                    className="rounded-none bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Delete product
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  {filteredProducts.length === 0 && (
                    <p className="p-12 text-center text-muted-foreground">
                      {products?.length
                        ? "No products match your search and filters."
                        : "No products yet. Add your first product to show it on the storefront."}
                    </p>
                  )}
                  {filteredProducts.length > 0 && (
                    <ProductPager
                      {...pager}
                      className="border-t"
                      onPage={(page) => {
                        pager.onPage(page);
                        listTop.current?.scrollIntoView({ block: "start" });
                      }}
                    />
                  )}
                </div>
              </>
            )}
          </>
        )}
      </main>
      <Dialog
        open={editor !== null}
        onOpenChange={(open) => {
          if (!open) setEditor(null);
        }}
      >
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto rounded-none">
          <DialogHeader>
            <DialogTitle className="text-2xl">
              {editor?.product ? "Edit product" : "Add a new product"}
            </DialogTitle>
          </DialogHeader>
          {editor && (
            <ProductForm
              product={editor.product}
              onClose={() => setEditor(null)}
              categories={categories.filter((category) => category.is_active)}
              brands={[
                ...new Set((products ?? []).map((item) => item.brand.trim()).filter(Boolean)),
              ].sort((a, b) => a.localeCompare(b))}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto rounded-none">
          <DialogHeader>
            <DialogTitle className="text-2xl">Import safety products</DialogTitle>
          </DialogHeader>
          {importOpen && (
            <CsvImport
              existing={products ?? []}
              categories={categories.filter((category) => category.is_active)}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={categoryDialogOpen}
        onOpenChange={(open) => {
          setCategoryDialogOpen(open);
          if (!open) {
            setEditingCategory(null);
            setCategoryName("");
            setCategoryDescription("");
          }
        }}
      >
        <DialogContent className="max-w-lg rounded-none">
          <DialogHeader>
            <DialogTitle>{editingCategory ? "Edit Category" : "Add New Category"}</DialogTitle>
          </DialogHeader>

          <form onSubmit={saveCategory} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-semibold">Category Name</label>
              <input
                type="text"
                value={categoryName}
                onChange={(event) => setCategoryName(event.target.value)}
                placeholder="Enter category name"
                minLength={2}
                maxLength={100}
                required
                className="w-full border border-border bg-background p-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">Description</label>
              <textarea
                value={categoryDescription}
                onChange={(event) => setCategoryDescription(event.target.value)}
                placeholder="Enter category description"
                maxLength={500}
                rows={4}
                className="w-full border border-border bg-background p-3 text-sm"
              />
            </div>

            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setCategoryDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={categorySaving}>
                {categorySaving ? "Saving..." : "Save Category"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
