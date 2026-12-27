"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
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
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Usage & analytics</h1>
        <p className="mt-1 text-muted-foreground">Request history, tokens, latency, and errors from real gateway records.</p>
      </div>
      <form onSubmit={filter} className="grid gap-3 md:grid-cols-[180px_180px_1fr_auto]">
        <Input name="start_date" type="date" aria-label="Start date" />
        <Input name="end_date" type="date" aria-label="End date" />
        <Input name="model" placeholder="Exact model ID" />
        <Button>Filter</Button>
      </form>
      {error && <p className="text-red-500">{error}</p>}
      {!data ? <p className="text-muted-foreground">Loading usage…</p> : (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Daily requests</CardTitle></CardHeader>
              <CardContent>
                {data.daily.length ? <div className="flex h-44 items-end gap-2">{data.daily.map((row) => (
                  <div key={row.date} className="flex flex-1 flex-col items-center gap-2" title={`${row.date}: ${row.requests}`}>
                    <div className="w-full rounded-t bg-emerald-500" style={{ height: `${Math.max(4, (row.requests / max) * 140)}px` }} />
                    <span className="hidden text-[10px] text-muted-foreground xl:block">{row.date.slice(5)}</span>
                  </div>))}</div> : <p className="text-sm text-muted-foreground">No usage in this range.</p>}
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
                  <TableCell><Badge className={row.status === "success" ? "text-emerald-500" : "text-red-500"}>{row.status_code}</Badge></TableCell>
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
