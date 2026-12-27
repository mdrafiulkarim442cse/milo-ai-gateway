"use client";

import { Activity, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState, ErrorBanner, PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch, type Model, type RequestRow, type User } from "@/lib/api";
import { formatNumber } from "@/lib/utils";

type Overview = { users: number; models: number; active_models: number; requests: number; failed_requests: number; total_tokens: number; provider_configured: boolean };

export default function AdminPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const [o, u, m, r] = await Promise.all([
        apiFetch<Overview>("/api/admin/overview"),
        apiFetch<User[]>("/api/admin/users"),
        apiFetch<Model[]>("/api/admin/models"),
        apiFetch<RequestRow[]>("/api/admin/requests?limit=25"),
      ]);
      setOverview(o); setUsers(u); setModels(m); setRequests(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Admin data failed to load");
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function patchModel(model: Model, patch: Partial<Model>) {
    await apiFetch(`/api/admin/models/${model.model_id}`, { method: "PATCH", body: JSON.stringify(patch) });
    load();
  }
  const triState = (value: boolean | null) => value === null ? "unknown" : String(value);
  const parseTriState = (value: string) => value === "unknown" ? null : value === "true";

  if (error) return <ErrorBanner message={error} />;
  if (!overview) return (
    <div className="space-y-6" aria-busy="true">
      <div className="h-16 w-72 animate-pulse rounded-2xl bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Admin"
        description="Users, registry, provider state, health, and request monitoring."
        actions={
        <Button onClick={async () => {
          setMessage("Syncing NVIDIA catalog…");
          try {
            const result = await apiFetch<{ remote_models: number }>("/api/admin/models/sync", { method: "POST" });
            setMessage(`Synced ${result.remote_models} models from NVIDIA.`);
            load();
          } catch (err) {
            setMessage(err instanceof Error ? err.message : "Sync failed");
          }
        }}><RefreshCw /> Sync NVIDIA models</Button>
        }
      />
      {message && <p className="rounded-md border border-border bg-muted p-3 text-sm">{message}</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Users", overview.users], ["Active models", overview.active_models],
          ["Requests", overview.requests], ["Tokens", overview.total_tokens],
        ].map(([label, value]) => (
          <Card key={String(label)} className="relative overflow-hidden">
            <span className="absolute inset-x-0 top-0 h-[3px] bg-primary/80" aria-hidden />
            <CardHeader className="pb-5 pt-5">
              <CardDescription><span className="eyebrow text-[10px]">{label}</span></CardDescription>
              <CardTitle className="pt-1 text-[34px] font-bold leading-none tracking-tight">{formatNumber(Number(value))}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>System health</CardTitle><CardDescription>Provider credential is read from backend environment variables only.</CardDescription></CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Badge className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"><span className="pulse-dot size-1.5 rounded-full bg-emerald-500" aria-hidden /> Database reachable</Badge>
          <Badge className={overview.provider_configured ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"}>
            NVIDIA_API_KEY {overview.provider_configured ? "configured" : "not configured"}
          </Badge>
          <Badge>{overview.failed_requests} failed requests</Badge>
        </CardContent>
      </Card>
      <Card><CardHeader><CardTitle>Users</CardTitle></CardHeader><CardContent className="p-0">
        <Table><TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Name</TableHead><TableHead>Role</TableHead><TableHead>Active</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
        <TableBody>{users.map((user) => (
          <TableRow key={user.id}>
            <TableCell>{user.email}</TableCell><TableCell>{user.full_name ?? "—"}</TableCell><TableCell><Badge>{user.role}</Badge></TableCell><TableCell>{user.is_active ? "Yes" : "No"}</TableCell>
            <TableCell className="space-x-2">
              <Button size="sm" variant="outline" onClick={async () => { await apiFetch(`/api/admin/users/${user.id}`, { method: "PATCH", body: JSON.stringify({ role: user.role === "admin" ? "user" : "admin" }) }); load(); }}>
                Make {user.role === "admin" ? "user" : "admin"}
              </Button>
              <Button size="sm" variant="ghost" onClick={async () => { await apiFetch(`/api/admin/users/${user.id}`, { method: "PATCH", body: JSON.stringify({ is_active: !user.is_active }) }); load(); }}>
                {user.is_active ? "Deactivate" : "Activate"}
              </Button>
            </TableCell>
          </TableRow>
        ))}</TableBody></Table>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Model management</CardTitle><CardDescription>Set capabilities only after verifying them against the provider.</CardDescription></CardHeader><CardContent className="p-0">
        <Table><TableHeader><TableRow><TableHead>Model</TableHead><TableHead>Active</TableHead><TableHead>Streaming</TableHead><TableHead>Tools</TableHead><TableHead>Vision</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
        <TableBody>{models.map((model) => (
          <TableRow key={model.model_id}>
            <TableCell><p className="font-medium">{model.display_name}</p><p className="font-mono text-xs text-muted-foreground">{model.model_id}</p></TableCell>
            <TableCell><input type="checkbox" className="size-4 accent-[hsl(var(--primary))]" checked={model.is_active} onChange={(e) => patchModel(model, { is_active: e.target.checked })} /></TableCell>
            {(["supports_streaming", "supports_tools", "supports_vision"] as const).map((field) => (
              <TableCell key={field}>
                <select className="h-9 rounded-[9px] border border-input bg-background px-2.5 text-sm transition-colors hover:border-foreground/25 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/35" value={triState(model[field])} onChange={(e) => patchModel(model, { [field]: parseTriState(e.target.value) })}>
                  <option value="unknown">Unknown</option><option value="true">Yes</option><option value="false">No</option>
                </select>
              </TableCell>
            ))}
            <TableCell><Badge>{model.status}</Badge></TableCell>
          </TableRow>
        ))}</TableBody></Table>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Recent requests</CardTitle></CardHeader><CardContent className="p-0">
        <Table><TableHeader><TableRow><TableHead>Time</TableHead><TableHead>Model</TableHead><TableHead>Protocol</TableHead><TableHead>Status</TableHead><TableHead>Latency</TableHead><TableHead>Error</TableHead></TableRow></TableHeader>
        <TableBody>{requests.map((row) => (
          <TableRow key={row.id}><TableCell>{row.created_at ? new Date(row.created_at).toLocaleString() : "—"}</TableCell><TableCell className="font-mono text-xs">{row.model_id}</TableCell><TableCell>{row.protocol}</TableCell><TableCell>{row.status_code}</TableCell><TableCell>{row.latency_ms ?? "—"} ms</TableCell><TableCell>{row.error_code ?? "—"}</TableCell></TableRow>
        ))}</TableBody></Table>
      </CardContent></Card>
    </div>
  );
}
