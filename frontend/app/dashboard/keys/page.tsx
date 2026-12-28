"use client";

import { Copy, KeyRound, Trash2 } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorBanner, PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldHint, Input, Label } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch, type ApiKey } from "@/lib/api";
import { formatNumber } from "@/lib/utils";

export default function KeysPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [created, setCreated] = useState<ApiKey | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    apiFetch<ApiKey[]>("/api/keys").then(setKeys).catch((err) => setError(err.message));
  }, []);
  useEffect(load, [load]);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const allowed = String(form.get("allowed_models") ?? "").split(",").map((v) => v.trim()).filter(Boolean);
    const rate = Number(form.get("rate_limit") || 0);
    try {
      const key = await apiFetch<ApiKey>("/api/keys", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          allowed_models: allowed.length ? allowed : null,
          rate_limit_per_minute: rate || null,
        }),
      });
      setCreated(key);
      event.currentTarget.reset();
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create key");
    }
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="API keys"
        description="Keys are shown once and stored only as hashes. Revoke any key instantly."
      />
      {error && <ErrorBanner message={error} />}
      {created?.api_key && (
        <Card className="pop-in border-primary/40 shadow-lg shadow-primary/10">
          <CardHeader>
            <CardTitle>Copy your new key now</CardTitle>
            <CardDescription>MILO cannot show it again. Store it in a secret manager or environment variable.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <code className="break-all rounded-md border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100">{created.api_key}</code>
            <Button variant="outline" onClick={() => navigator.clipboard.writeText(created.api_key!)}><Copy /> Copy</Button>
            <Button variant="ghost" onClick={() => setCreated(null)}>Done</Button>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle>Generate key</CardTitle><CardDescription>The full key is shown once, immediately after creation.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={create} className="grid items-start gap-4 md:grid-cols-[1fr_1.4fr_180px_auto] md:[&>button]:mt-[26px]">
            <div>
              <Label htmlFor="key-name">Key name</Label>
              <Input id="key-name" name="name" placeholder="e.g. Claude Code" required />
            </div>
            <div>
              <Label htmlFor="key-models">Allowed models <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input id="key-models" name="allowed_models" placeholder="Comma-separated model IDs" />
              <FieldHint>Leave empty to allow every active model.</FieldHint>
            </div>
            <div>
              <Label htmlFor="key-rate">Requests / min <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input id="key-rate" name="rate_limit" type="number" min="1" placeholder="Default" />
            </div>
            <Button>Create key</Button>
          </form>
        </CardContent>
      </Card>
      <Card><CardContent className="p-0">
        <Table>
          <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Prefix</TableHead><TableHead>Created</TableHead><TableHead>Last used</TableHead><TableHead>Requests</TableHead><TableHead>Tokens</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {keys.map((key, i) => (
              <TableRow key={key.id} className="row-in" style={{ "--i": i } as React.CSSProperties}>
                <TableCell className="font-medium">{key.name}</TableCell>
                <TableCell className="font-mono text-xs">{key.prefix}…</TableCell>
                <TableCell>{new Date(key.created_at).toLocaleDateString()}</TableCell>
                <TableCell>{key.last_used_at ? new Date(key.last_used_at).toLocaleString() : "Never"}</TableCell>
                <TableCell className="tnum">{formatNumber(key.request_count)}</TableCell>
                <TableCell className="tnum">{formatNumber(key.total_tokens)}</TableCell>
                <TableCell><Badge tone={key.revoked_at ? "danger" : "success"} dot>{key.revoked_at ? "Revoked" : "Active"}</Badge></TableCell>
                <TableCell>
                  {!key.revoked_at && (
                    <Button variant="ghost" size="icon" aria-label={`Revoke ${key.name}`} onClick={async () => {
                      if (!confirm(`Revoke "${key.name}"? This cannot be undone.`)) return;
                      await apiFetch(`/api/keys/${key.id}`, { method: "DELETE" });
                      load();
                    }}><Trash2 className="text-danger" aria-hidden /></Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {!keys.length && <TableRow><TableCell colSpan={8}><EmptyState icon={KeyRound} title="No API keys yet" text="Generate your first key above to start calling the gateway." /></TableCell></TableRow>}
          </TableBody>
        </Table>
      </CardContent></Card>
    </div>
  );
}
