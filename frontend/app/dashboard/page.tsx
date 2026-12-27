"use client";

import Link from "next/link";
import { Activity, Boxes, CheckCircle2, Coins, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch, type RequestRow } from "@/lib/api";
import { formatNumber } from "@/lib/utils";

type Summary = {
  total_requests: number;
  successful_requests: number;
  failed_requests: number;
  total_tokens: number;
  input_tokens: number;
  output_tokens: number;
  available_models: number;
  daily_requests: { date: string; requests: number }[];
  recent_activity: RequestRow[];
};

export default function DashboardPage() {
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    apiFetch<Summary>("/api/dashboard/summary").then(setData).catch((err) => setError(err.message));
  }, []);
  if (error) return <p className="text-red-500">{error}</p>;
  if (!data) return <p className="text-muted-foreground">Loading dashboard…</p>;
  const cards = [
    { label: "Total requests", value: data.total_requests, icon: Activity },
    { label: "Successful", value: data.successful_requests, icon: CheckCircle2 },
    { label: "Failed", value: data.failed_requests, icon: XCircle },
    { label: "Tokens", value: data.total_tokens, icon: Coins },
    { label: "Available models", value: data.available_models, icon: Boxes },
  ];
  const max = Math.max(1, ...data.daily_requests.map((row) => row.requests));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Overview</h1>
          <p className="mt-1 text-muted-foreground">Real usage from your MILO database records.</p>
        </div>
        <Button asChild><Link href="/dashboard/keys">Create API key</Link></Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between">{card.label}<card.icon className="size-4 text-emerald-500" /></CardDescription>
              <CardTitle className="text-3xl">{formatNumber(card.value)}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader><CardTitle>Requests — last 14 days</CardTitle><CardDescription>{formatNumber(data.input_tokens)} input · {formatNumber(data.output_tokens)} output tokens</CardDescription></CardHeader>
          <CardContent>
            {data.daily_requests.length ? (
              <div className="flex h-48 items-end gap-2">
                {data.daily_requests.map((row) => (
                  <div key={row.date} className="flex flex-1 flex-col items-center gap-2" title={`${row.date}: ${row.requests}`}>
                    <div className="w-full rounded-t bg-emerald-500" style={{ height: `${Math.max(4, (row.requests / max) * 160)}px` }} />
                    <span className="hidden text-[10px] text-muted-foreground xl:block">{row.date.slice(5)}</span>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-muted-foreground">No requests yet. Create a key and make your first gateway call.</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Model</TableHead><TableHead>Protocol</TableHead><TableHead>Status</TableHead><TableHead>Tokens</TableHead><TableHead>Latency</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.recent_activity.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="max-w-56 truncate font-mono text-xs">{row.model_id}</TableCell>
                    <TableCell>{row.protocol}</TableCell>
                    <TableCell><Badge className={row.status === "success" ? "text-emerald-500" : "text-red-500"}>{row.status_code}</Badge></TableCell>
                    <TableCell>{formatNumber(row.total_tokens)}</TableCell>
                    <TableCell>{row.latency_ms ?? "—"} ms</TableCell>
                  </TableRow>
                ))}
                {!data.recent_activity.length && <TableRow><TableCell colSpan={5} className="text-muted-foreground">No API activity yet.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
