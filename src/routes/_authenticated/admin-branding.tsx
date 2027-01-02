import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Image as ImageIcon, LoaderCircle, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { brandingQueryOptions, faviconUrl, logoUrl, type BrandingVersions } from "@/lib/branding";
import { getBranding, resetBranding, uploadBranding } from "@/lib/branding.functions";

export const Route = createFileRoute("/_authenticated/admin-branding")({
  head: () => ({
    meta: [
      { title: "Logo & favicon \u2013 Manoj Enterprises Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: BrandingPage,
});

const readBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("This file could not be read."));
    reader.readAsDataURL(file);
  });

function BrandingPage() {
  const { data, error, isLoading } = useQuery({
    queryKey: ["admin-branding"],
    queryFn: () => getBranding(),
    retry: false,
  });
  return (
    <div>
      <header className="border-b border-border bg-card">
        <div className="container-x py-5">
          <h1 className="flex items-center gap-3 text-2xl font-bold">
            <ImageIcon className="text-accent" />
            Logo & favicon
          </h1>
        </div>
      </header>
      <main className="container-x space-y-5 py-8">
        {isLoading && <LoaderCircle className="animate-spin text-accent" aria-label="Loading" />}
        {error && (
          <p role="alert" className="text-destructive">
            {error.message}
          </p>
        )}
        {data && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <BrandingCard kind="logo" version={data.logo} />
            <BrandingCard kind="favicon" version={data.favicon} />
          </div>
        )}
      </main>
    </div>
  );
}

const text = {
  logo: {
    title: "Website logo",
    where: "Shown at the top and bottom of the website and on quote PDFs.",
    tip: "PNG with a transparent background works best. At least 400 pixels wide, up to 5 MB.",
  },
  favicon: {
    title: "Favicon",
    where: "The small icon shown in the browser tab.",
    tip: "Use a square PNG, 512 x 512 pixels is ideal. Simple shapes stay clear at this size.",
  },
};

function BrandingCard({ kind, version }: { kind: "logo" | "favicon"; version: number }) {
  const client = useQueryClient();
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const name = kind === "logo" ? "logo" : "favicon";

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choose(chosen: File | undefined) {
    if (!chosen) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(chosen.type)) {
      toast.error("Please choose a PNG, JPG or WebP image.");
    } else if (chosen.size > 5 * 1024 * 1024) {
      toast.error("Image must be smaller than 5 MB.");
    } else {
      setFile(chosen);
    }
  }

  async function run(action: () => Promise<BrandingVersions>, done: string) {
    setBusy(true);
    try {
      const versions = await action();
      client.setQueryData(["admin-branding"], versions);
      client.setQueryData(brandingQueryOptions.queryKey, versions);
      setFile(null);
      toast.success(done);
      await router.invalidate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `Could not change the ${name}.`);
    } finally {
      setBusy(false);
    }
  }

  const shown = preview ?? (kind === "logo" ? logoUrl(version) : faviconUrl(version));
  return (
    <section className="space-y-4 border border-border bg-card p-5">
      <div>
        <h2 className="text-lg font-bold">{text[kind].title}</h2>
        <p className="text-sm text-muted-foreground">{text[kind].where}</p>
      </div>
      <div className="flex min-h-32 items-center justify-center border border-border bg-white p-5">
        {kind === "logo" ? (
          <img src={shown} alt="Logo preview" className="h-20 w-auto max-w-full object-contain" />
        ) : (
          <div className="flex items-center gap-6">
            <img src={shown} alt="Favicon preview" className="h-12 w-12 object-contain" />
            <span className="flex items-center gap-2 rounded-t-lg border border-border bg-muted px-3 py-2 text-xs text-foreground">
              <img src={shown} alt="" className="h-4 w-4 object-contain" />
              Manoj Enterprises
            </span>
          </div>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        {file
          ? `Preview of ${file.name}. Not on the website yet.`
          : version
            ? `Your uploaded ${name} is on the website.`
            : `The original ${name} is on the website.`}
      </p>
      <div className="flex flex-wrap gap-2">
        {file ? (
          <>
            <Button
              disabled={busy}
              className="bg-accent text-accent-foreground hover:bg-accent/90"
              onClick={() =>
                void run(
                  async () => uploadBranding({ data: { kind, base64: await readBase64(file) } }),
                  `The new ${name} is now live`,
                )
              }
            >
              {busy ? "Saving..." : "Save and publish"}
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => setFile(null)}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            <Button asChild variant="outline">
              <label className="cursor-pointer focus-within:ring-2 focus-within:ring-ring">
                <Upload /> Choose new {name}
                <input
                  type="file"
                  className="sr-only"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={busy}
                  onChange={(event) => {
                    choose(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </label>
            </Button>
            {version > 0 && (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() =>
                  void run(() => resetBranding({ data: { kind } }), `The original ${name} is back`)
                }
              >
                Use original {name}
              </Button>
            )}
          </>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{text[kind].tip}</p>
    </section>
  );
}
