import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, FileText, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { ProductDescriptionEditor } from "@/components/admin/ProductDescriptionEditor";
import { Button } from "@/components/ui/button";
import { listAdminPolicies, saveSitePolicy } from "@/lib/local-policies.functions";
import { policies, policyDate, policyKeys, type PolicyKey } from "@/lib/policies";

export const Route = createFileRoute("/_authenticated/admin-policies")({
  head: () => ({
    meta: [
      { title: "Policies – Manoj Enterprises Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: PoliciesAdminPage,
});

function PoliciesAdminPage() {
  const client = useQueryClient();
  const [key, setKey] = useState<PolicyKey>("shipping");
  const [drafts, setDrafts] = useState<Partial<Record<PolicyKey, string>>>({});
  const [busy, setBusy] = useState(false);
  const { data, error, isLoading } = useQuery({
    queryKey: ["admin-policies"],
    queryFn: () => listAdminPolicies(),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const saved = data?.[key];
  const draft = drafts[key];
  const current = draft ?? saved?.body ?? policies[key].body;

  async function save() {
    if (draft === undefined) return;
    setBusy(true);
    try {
      await saveSitePolicy({ data: { key, body: draft } });
      await client.invalidateQueries({ queryKey: ["admin-policies"] });
      setDrafts((all) => {
        const rest = { ...all };
        delete rest[key];
        return rest;
      });
      toast.success(`${policies[key].title} is now live`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the policy.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <header className="border-b border-border bg-card">
        <div className="container-x flex flex-wrap items-center justify-between gap-4 py-5">
          <h1 className="flex items-center gap-3 text-2xl font-bold">
            <FileText className="text-accent" />
            Policies
          </h1>
        </div>
      </header>
      <main className="container-x space-y-5 py-8">
        {isLoading && (
          <LoaderCircle className="animate-spin text-accent" aria-label="Loading policies" />
        )}
        {error && (
          <p role="alert" className="text-destructive">
            {error.message}
          </p>
        )}
        {data && (
          <>
            <div className="flex flex-wrap gap-2">
              {policyKeys.map((k) => (
                <Button
                  key={k}
                  variant={k === key ? "default" : "outline"}
                  aria-pressed={k === key}
                  disabled={busy}
                  onClick={() => setKey(k)}
                >
                  {policies[k].title}
                  {drafts[k] !== undefined && " (not saved)"}
                </Button>
              ))}
            </div>
            <div className="space-y-4 border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">
                {saved
                  ? `Last saved ${policyDate(saved.updatedAt)}.`
                  : "Showing the original text."}{" "}
                Customers see your changes as soon as you save.
              </p>
              <ProductDescriptionEditor
                key={key}
                value={current}
                onChange={(value) => setDrafts((all) => ({ ...all, [key]: value }))}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={busy || draft === undefined}
                  onClick={() => void save()}
                  className="bg-accent text-accent-foreground hover:bg-accent/90"
                >
                  {busy ? "Saving…" : "Save and publish"}
                </Button>
                <Button variant="outline" asChild>
                  <a href={`/policies?p=${key}`} target="_blank" rel="noreferrer">
                    View page <ExternalLink />
                  </a>
                </Button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
