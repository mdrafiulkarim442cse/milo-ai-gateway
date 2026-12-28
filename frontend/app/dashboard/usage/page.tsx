"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";
import { EmptyState, ErrorBanner, PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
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
        title="Usage & analytics"
        description="Request history, tokens, latency, and errors from real gateway records."
      />
      <form onSubmit={filter} className="reveal grid items-end gap-4 rounded-xl border border-border bg-card p-4 shadow-card sm:p-5 md:grid-cols-[180px_180px_1fr_auto]">
        <div>
          <Label htmlFor="usage-from">From</Label>
          <Input id="usage-from" name="start_date" type="date" />
        </div>
        <div>
          <Label htmlFor="usage-to">To</Label>
          <Input id="usage-to" name="end_date" type="date" />
        </div>
        <div>
          <Label htmlFor="usage-model">Model</Label>
          <Input id="usage-model" name="model" placeholder="Exact model ID" />
        </div>
        <Button>Apply filters</Button>
      </form>
      {error && <ErrorBanner message={error} />}
      {!data ? <div className="space-y-4" aria-busy="true"><div className="h-64 skeleton rounded-lg" /><div className="h-64 skeleton rounded-lg" /></div> : (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Daily requests</CardTitle></CardHeader>
              <CardContent>
                {data.daily.length ? <div className="flex h-44 items-end gap-2">{data.daily.map((row, i) => (
                  <div key={row.date} className="flex flex-1 flex-col items-center gap-2" title={`${row.date}: ${row.requests}`}>
                    <div className="chart-bar w-full rounded-t-sm bg-primary/70 transition-colors duration-150 hover:bg-primary" style={{ height: `${Math.max(4, (row.requests / max) * 140)}px`, "--i": i } as React.CSSProperties} />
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
              <TableBody>{data.by_model.map((row, i) => (
                <TableRow key={row.model_id} className="row-in" style={{ "--i": i } as React.CSSProperties}><TableCell className="font-mono text-xs">{row.model_id}</TableCell><TableCell>{row.requests}</TableCell><TableCell>{row.successful}</TableCell><TableCell>{formatNumber(row.total_tokens)}</TableCell><TableCell>{row.average_latency_ms} ms</TableCell></TableRow>
              ))}</TableBody>
            </Table>
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Request history ({data.total})</CardTitle></CardHeader><CardContent className="p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Time</TableHead><TableHead>Model</TableHead><TableHead>Protocol</TableHead><TableHead>Status</TableHead><TableHead>Tokens</TableHead><TableHead>Latency</TableHead><TableHead>Error</TableHead></TableRow></TableHeader>
              <TableBody>{data.requests.map((row, i) => (
                <TableRow key={row.id} className="row-in" style={{ "--i": Math.min(i, 12) } as React.CSSProperties}>
                  <TableCell>{row.created_at ? new Date(row.created_at).toLocaleString() : "—"}</TableCell>
                  <TableCell className="font-mono text-xs">{row.model_id}</TableCell>
                  <TableCell>{row.protocol}{row.streamed ? " · stream" : ""}</TableCell>
                  <TableCell><Badge tone={row.status === "success" ? "success" : "danger"} dot>{row.status_code}</Badge></TableCell>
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
