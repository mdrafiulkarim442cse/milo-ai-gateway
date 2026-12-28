"use client";

import { Boxes, Check, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EmptyState, ErrorBanner, PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch, type Model } from "@/lib/api";
import { capability, formatContext } from "@/lib/utils";

function Capability({ value }: { value: boolean | null }) {
  if (value === true)
    return (
      <span className="inline-flex items-center gap-1.5 text-sm">
        <Check className="size-3.5 text-success" aria-hidden /> Yes
      </span>
    );
  return <span className="text-sm text-muted-foreground">{capability(value)}</span>;
}

export default function ModelsPage() {
  const [models, setModels] = useState<Model[]>([]);
  const [query, setQuery] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setQuery(q);
  }, []);
  const [error, setError] = useState("");
  useEffect(() => { apiFetch<Model[]>("/api/models").then(setModels).catch((err) => setError(err.message)); }, []);
  const filtered = useMemo(
    () => models.filter((m) => `${m.display_name} ${m.model_id} ${m.provider}`.toLowerCase().includes(query.toLowerCase())),
    [models, query]
  );
  return (
    <div className="space-y-6">
      <PageHeader
        title="Model catalog"
        description="NVIDIA NIM models in the MILO registry. Unknown capabilities are not advertised as supported."
      />
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input className="pl-9" type="search" aria-label="Search models" placeholder="Search by name, ID, or provider…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {error && <ErrorBanner message={error} />}
      <Card><CardContent className="p-0">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Model</TableHead><TableHead>Provider</TableHead><TableHead>Context</TableHead>
            <TableHead>Streaming</TableHead><TableHead>Tools</TableHead><TableHead>Vision</TableHead>
            <TableHead>Protocols</TableHead><TableHead>Status</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {filtered.map((model, i) => (
              <TableRow key={model.model_id} className="row-in" style={{ "--i": i } as React.CSSProperties}>
                <TableCell><p className="font-medium">{model.display_name}</p><p className="font-mono text-xs text-muted-foreground">{model.model_id}</p>{model.description && <p className="mt-1 max-w-md text-xs text-muted-foreground">{model.description}</p>}</TableCell>
                <TableCell>{model.provider}</TableCell>
                <TableCell className="tnum font-medium">{formatContext(model.context_length)}</TableCell>
                <TableCell><Capability value={model.supports_streaming} /></TableCell>
                <TableCell><Capability value={model.supports_tools} /></TableCell>
                <TableCell><Capability value={model.supports_vision} /></TableCell>
                <TableCell>{model.protocols.join(", ")}</TableCell>
                <TableCell><Badge tone="success" dot>{model.status}</Badge></TableCell>
              </TableRow>
            ))}
            {!filtered.length && <TableRow><TableCell colSpan={8}><EmptyState icon={Boxes} title="No models found" text="Try a different search, or ask an admin to sync the NVIDIA catalog." /></TableCell></TableRow>}
          </TableBody>
        </Table>
      </CardContent></Card>
    </div>
  );
}
