"use client";

import Link from "next/link";
import { Activity, Boxes, CheckCircle2, Coins, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { EmptyState, ErrorBanner, PageHeader } from "@/components/page-header";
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
  if (error) return <ErrorBanner message={error} />;
  if (!data) return (
    <div className="space-y-6" aria-busy="true">
      <div className="h-16 w-72 animate-pulse rounded-2xl bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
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
      <PageHeader
        eyebrow="Console"
        title="Overview"
        description="Real usage from your MILO database records."
        actions={<Button asChild><Link href="/dashboard/keys">Create API key</Link></Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => (
          <Card key={card.label} className="relative overflow-hidden">
            <span className="absolute inset-x-0 top-0 h-[3px] bg-primary/80" aria-hidden />
            <CardHeader className="pb-5 pt-5">
              <CardDescription className="flex items-center justify-between">
                <span className="eyebrow text-[10px]">{card.label}</span>
                <span className="grid size-8 place-items-center rounded-lg bg-muted text-primary">
                  <card.icon className="size-4" aria-hidden />
                </span>
              </CardDescription>
              <CardTitle className="pt-1 text-[34px] font-bold leading-none tracking-tight">{formatNumber(card.value)}</CardTitle>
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
                    <div className="w-full rounded-t-md bg-gradient-to-t from-primary/55 to-primary transition-all hover:from-primary hover:to-primary" style={{ height: `${Math.max(4, (row.requests / max) * 160)}px` }} />
                    <span className="hidden text-[10px] text-muted-foreground xl:block">{row.date.slice(5)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Activity}
                title="No requests yet"
                text="Create a key and make your first gateway call — it will show up here."
                action={<Button asChild size="sm"><Link href="/dashboard/keys">Create API key</Link></Button>}
              />
            )}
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
                    <TableCell><Badge className={row.status === "success" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"}>{row.status_code}</Badge></TableCell>
                    <TableCell>{formatNumber(row.total_tokens)}</TableCell>
                    <TableCell>{row.latency_ms ?? "—"} ms</TableCell>
                  </TableRow>
                ))}
                {!data.recent_activity.length && <TableRow><TableCell colSpan={5}><EmptyState icon={Activity} title="No API activity yet" text="Gateway calls made with your MILO keys will appear here." /></TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
