"use client";

import { Copy, KeyRound, Trash2 } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorBanner, PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
        eyebrow="Access"
        title="API keys"
        description="Keys are shown once and stored only as hashes. Revoke any key instantly."
      />
      {error && <ErrorBanner message={error} />}
      {created?.api_key && (
        <Card className="border-primary/50 shadow-signal">
          <CardHeader>
            <CardTitle>Copy your new key now</CardTitle>
            <CardDescription>MILO cannot show it again. Store it in a secret manager or environment variable.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <code className="break-all rounded-[10px] bg-ink px-4 py-3 text-sm text-primary">{created.api_key}</code>
            <Button variant="outline" onClick={() => navigator.clipboard.writeText(created.api_key!)}><Copy /> Copy</Button>
            <Button variant="ghost" onClick={() => setCreated(null)}>Done</Button>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="size-5 text-primary" /> Generate key</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={create} className="grid items-end gap-4 md:grid-cols-[1fr_1.4fr_180px_auto]">
            <label className="block">
              <span className="eyebrow mb-2 block text-muted-foreground">Key name</span>
              <Input name="name" placeholder="e.g. Claude Code" required />
            </label>
            <label className="block">
              <span className="eyebrow mb-2 block text-muted-foreground">Allowed models (optional)</span>
              <Input name="allowed_models" placeholder="Comma-separated model IDs" />
            </label>
            <label className="block">
              <span className="eyebrow mb-2 block text-muted-foreground">Req / min (optional)</span>
              <Input name="rate_limit" type="number" min="1" placeholder="Default" />
            </label>
            <Button className="h-11">Create key</Button>
          </form>
        </CardContent>
      </Card>
      <Card><CardContent className="p-0">
        <Table>
          <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Prefix</TableHead><TableHead>Created</TableHead><TableHead>Last used</TableHead><TableHead>Requests</TableHead><TableHead>Tokens</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {keys.map((key) => (
              <TableRow key={key.id}>
                <TableCell className="font-medium">{key.name}</TableCell>
                <TableCell className="font-mono text-xs">{key.prefix}…</TableCell>
                <TableCell>{new Date(key.created_at).toLocaleDateString()}</TableCell>
                <TableCell>{key.last_used_at ? new Date(key.last_used_at).toLocaleString() : "Never"}</TableCell>
                <TableCell>{formatNumber(key.request_count)}</TableCell>
                <TableCell>{formatNumber(key.total_tokens)}</TableCell>
                <TableCell><Badge className={key.revoked_at ? "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"}>{key.revoked_at ? "Revoked" : "Active"}</Badge></TableCell>
                <TableCell>
                  {!key.revoked_at && (
                    <Button variant="ghost" size="icon" aria-label={`Revoke ${key.name}`} onClick={async () => {
                      if (!confirm(`Revoke "${key.name}"? This cannot be undone.`)) return;
                      await apiFetch(`/api/keys/${key.id}`, { method: "DELETE" });
                      load();
                    }}><Trash2 className="text-red-500" /></Button>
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
