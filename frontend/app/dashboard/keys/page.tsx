"use client";

import { Copy, KeyRound, Trash2 } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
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
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">API keys</h1>
        <p className="mt-1 text-muted-foreground">Keys are shown once and stored only as hashes.</p>
      </div>
      {error && <p className="text-red-500">{error}</p>}
      {created?.api_key && (
        <Card className="border-emerald-500/50">
          <CardHeader>
            <CardTitle>Copy your new key now</CardTitle>
            <CardDescription>MILO cannot show it again. Store it in a secret manager or environment variable.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <code className="break-all rounded-md bg-muted px-3 py-2 text-sm">{created.api_key}</code>
            <Button variant="outline" onClick={() => navigator.clipboard.writeText(created.api_key!)}><Copy /> Copy</Button>
            <Button variant="ghost" onClick={() => setCreated(null)}>Done</Button>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="size-5 text-emerald-500" /> Generate key</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-[1fr_1.4fr_180px_auto]">
            <Input name="name" placeholder="Key name, e.g. Claude Code" required />
            <Input name="allowed_models" placeholder="Allowed models, comma-separated (optional)" />
            <Input name="rate_limit" type="number" min="1" placeholder="Req/min (optional)" />
            <Button>Create</Button>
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
                <TableCell><Badge className={key.revoked_at ? "text-red-500" : "text-emerald-500"}>{key.revoked_at ? "Revoked" : "Active"}</Badge></TableCell>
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
            {!keys.length && <TableRow><TableCell colSpan={8} className="text-muted-foreground">No API keys yet.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </CardContent></Card>
    </div>
  );
}
