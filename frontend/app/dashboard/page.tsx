"use client";

import Link from "next/link";
import { Activity, Boxes, CheckCircle2, Coins, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { EmptyState, ErrorBanner, PageHeader, Skeleton } from "@/components/page-header";
import { CountUp } from "@/components/count-up";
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
    <div className="space-y-6" aria-busy="true" aria-label="Loading overview">
      <Skeleton className="h-14 w-72" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-[104px]" />
        ))}
      </div>
      <Skeleton className="h-72" />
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
        title="Overview"
        description="Real usage from your MILO database records."
        actions={<Button asChild><Link href="/dashboard/keys">Create API key</Link></Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card, i) => (
          <Card key={card.label} className="hover-lift reveal" style={{ animationDelay: `${i * 80}ms` }}>
            <CardHeader className="p-4 pb-4">
              <CardDescription className="flex items-center justify-between text-sm">
                {card.label}
                <card.icon className="size-4 text-muted-foreground" aria-hidden />
              </CardDescription>
              <CardTitle className="tnum pt-1 text-2xl font-semibold leading-none tracking-tight"><CountUp value={card.value} /></CardTitle>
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
                {data.daily_requests.map((row, i) => (
                  <div key={row.date} className="flex flex-1 flex-col items-center gap-2" title={`${row.date}: ${row.requests}`}>
                    <div className="chart-bar w-full rounded-t-sm bg-primary/70 transition-colors duration-150 hover:bg-primary" style={{ height: `${Math.max(4, (row.requests / max) * 160)}px`, "--i": i } as React.CSSProperties} />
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
                {data.recent_activity.map((row, i) => (
                  <TableRow key={row.id} className="row-in" style={{ "--i": i } as React.CSSProperties}>
                    <TableCell className="max-w-56 truncate font-mono text-xs">{row.model_id}</TableCell>
                    <TableCell>{row.protocol}</TableCell>
                    <TableCell><Badge tone={row.status === "success" ? "success" : "danger"} dot>{row.status_code}</Badge></TableCell>
                    <TableCell className="tnum">{formatNumber(row.total_tokens)}</TableCell>
                    <TableCell className="tnum">{row.latency_ms ?? "—"} ms</TableCell>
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
