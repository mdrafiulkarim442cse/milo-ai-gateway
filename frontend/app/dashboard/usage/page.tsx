"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";
import { EmptyState, ErrorBanner, PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch, type RequestRow } from "@/lib/api";
import { formatNumber } from "@/lib/utils";

type Usage = {
  total: number;
  requests: RequestRow[];
  by_model: { model_id: string; requests: number; successful: number; average_latency_ms: number; total_tokens: number }[];
  daily: { date: string; requests: number }[];
  errors: { error_code: string; requests: number }[];
};

export default function UsagePage() {
  const [data, setData] = useState<Usage | null>(null);
  const [error, setError] = useState("");
  const load = useCallback((query = "") => {
    apiFetch<Usage>(`/api/usage${query}`).then(setData).catch((err) => setError(err.message));
  }, []);
  useEffect(() => load(), [load]);
  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const key of ["start_date", "end_date", "model"]) {
      const value = String(form.get(key) ?? "").trim();
      if (value) params.set(key, value);
    }
    load(params.size ? `?${params}` : "");
  }
  const max = Math.max(1, ...(data?.daily.map((row) => row.requests) ?? [1]));
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analytics"
        title="Usage & analytics"
        description="Request history, tokens, latency, and errors from real gateway records."
      />
      <form onSubmit={filter} className="grid items-end gap-4 rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5 md:grid-cols-[180px_180px_1fr_auto]">
        <label className="block">
          <span className="eyebrow mb-2 block text-muted-foreground">From</span>
          <Input name="start_date" type="date" aria-label="Start date" />
        </label>
        <label className="block">
          <span className="eyebrow mb-2 block text-muted-foreground">To</span>
          <Input name="end_date" type="date" aria-label="End date" />
        </label>
        <label className="block">
          <span className="eyebrow mb-2 block text-muted-foreground">Model</span>
          <Input name="model" placeholder="Exact model ID" />
        </label>
        <Button className="h-11">Filter</Button>
      </form>
      {error && <ErrorBanner message={error} />}
      {!data ? <div className="space-y-4" aria-busy="true"><div className="h-64 animate-pulse rounded-2xl bg-muted" /><div className="h-64 animate-pulse rounded-2xl bg-muted" /></div> : (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Daily requests</CardTitle></CardHeader>
              <CardContent>
                {data.daily.length ? <div className="flex h-44 items-end gap-2">{data.daily.map((row) => (
                  <div key={row.date} className="flex flex-1 flex-col items-center gap-2" title={`${row.date}: ${row.requests}`}>
                    <div className="w-full rounded-t-md bg-gradient-to-t from-primary/55 to-primary transition-all hover:from-primary hover:to-primary" style={{ height: `${Math.max(4, (row.requests / max) * 140)}px` }} />
                    <span className="hidden text-[10px] text-muted-foreground xl:block">{row.date.slice(5)}</span>
                  </div>))}</div> : <EmptyState icon={BarChart3} title="No usage in this range" text="Gateway requests in the selected period will chart here." />}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Errors</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {data.errors.map((row) => <div key={row.error_code} className="flex justify-between text-sm"><code>{row.error_code}</code><span>{row.requests}</span></div>)}
                {!data.errors.length && <p className="text-sm text-muted-foreground">No recorded errors in this range.</p>}
              </CardContent>
            </Card>
          </div>
          <Card><CardHeader><CardTitle>By model</CardTitle></CardHeader><CardContent className="p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Model</TableHead><TableHead>Requests</TableHead><TableHead>Successful</TableHead><TableHead>Tokens</TableHead><TableHead>Avg latency</TableHead></TableRow></TableHeader>
              <TableBody>{data.by_model.map((row) => (
                <TableRow key={row.model_id}><TableCell className="font-mono text-xs">{row.model_id}</TableCell><TableCell>{row.requests}</TableCell><TableCell>{row.successful}</TableCell><TableCell>{formatNumber(row.total_tokens)}</TableCell><TableCell>{row.average_latency_ms} ms</TableCell></TableRow>
              ))}</TableBody>
            </Table>
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Request history ({data.total})</CardTitle></CardHeader><CardContent className="p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Time</TableHead><TableHead>Model</TableHead><TableHead>Protocol</TableHead><TableHead>Status</TableHead><TableHead>Tokens</TableHead><TableHead>Latency</TableHead><TableHead>Error</TableHead></TableRow></TableHeader>
              <TableBody>{data.requests.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.created_at ? new Date(row.created_at).toLocaleString() : "—"}</TableCell>
                  <TableCell className="font-mono text-xs">{row.model_id}</TableCell>
                  <TableCell>{row.protocol}{row.streamed ? " · stream" : ""}</TableCell>
                  <TableCell><Badge className={row.status === "success" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"}>{row.status_code}</Badge></TableCell>
                  <TableCell>{formatNumber(row.total_tokens)}</TableCell>
                  <TableCell>{row.latency_ms ?? "—"} ms</TableCell>
                  <TableCell>{row.error_code ?? "—"}</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </CardContent></Card>
        </>
      )}
    </div>
  );
}
