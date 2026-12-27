"use client";

import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch, type Model } from "@/lib/api";
import { capability, formatContext } from "@/lib/utils";

export default function ModelsPage() {
  const [models, setModels] = useState<Model[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { apiFetch<Model[]>("/api/models").then(setModels).catch((err) => setError(err.message)); }, []);
  const filtered = useMemo(
    () => models.filter((m) => `${m.display_name} ${m.model_id} ${m.provider}`.toLowerCase().includes(query.toLowerCase())),
    [models, query]
  );
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Model catalog</h1>
        <p className="mt-1 text-muted-foreground">NVIDIA NIM models in the MILO registry. Unknown capabilities are not advertised as supported.</p>
      </div>
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search models…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {error && <p className="text-red-500">{error}</p>}
      <Card><CardContent className="p-0">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Model</TableHead><TableHead>Provider</TableHead><TableHead>Context</TableHead>
            <TableHead>Streaming</TableHead><TableHead>Tools</TableHead><TableHead>Vision</TableHead>
            <TableHead>Protocols</TableHead><TableHead>Status</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {filtered.map((model) => (
              <TableRow key={model.model_id}>
                <TableCell><p className="font-medium">{model.display_name}</p><p className="font-mono text-xs text-muted-foreground">{model.model_id}</p>{model.description && <p className="mt-1 max-w-md text-xs text-muted-foreground">{model.description}</p>}</TableCell>
                <TableCell>{model.provider}</TableCell>
                <TableCell>{formatContext(model.context_length)}</TableCell>
                <TableCell>{capability(model.supports_streaming)}</TableCell>
                <TableCell>{capability(model.supports_tools)}</TableCell>
                <TableCell>{capability(model.supports_vision)}</TableCell>
                <TableCell>{model.protocols.join(", ")}</TableCell>
                <TableCell><Badge>{model.status}</Badge></TableCell>
              </TableRow>
            ))}
            {!filtered.length && <TableRow><TableCell colSpan={8} className="text-muted-foreground">No models found. An admin can sync the NVIDIA catalog.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </CardContent></Card>
    </div>
  );
}
