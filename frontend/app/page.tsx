import Link from "next/link";
import { ArrowRight, Boxes, Braces, KeyRound, ShieldCheck, Terminal, Workflow } from "lucide-react";
import { CodeBlock } from "@/components/code-block";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { API_URL, GATEWAY_URL, type Model } from "@/lib/api";
import { capability, formatContext } from "@/lib/utils";

async function getModels(): Promise<Model[]> {
  try {
    const response = await fetch(`${API_URL}/api/models`, { cache: "no-store" });
    if (!response.ok) return [];
    return (await response.json()) as Model[];
  } catch {
    return [];
  }
}

const features = [
  { icon: Braces, title: "OpenAI-compatible", text: "POST /v1/chat/completions with streaming, tools where verified, and standard errors." },
  { icon: Terminal, title: "Anthropic-compatible", text: "POST /v1/messages translated to NVIDIA's OpenAI-compatible API, including SSE tool events." },
  { icon: KeyRound, title: "Your own keys", text: "MILO keys are shown once and stored as HMAC hashes. NVIDIA credentials never reach the browser." },
  { icon: Workflow, title: "Coding tools", text: "Documented setup for Claude Code and OpenCode using the same gateway key." },
  { icon: Boxes, title: "Live model registry", text: "Sync NVIDIA's catalog and keep unknown capabilities labelled unknown — never invented." },
  { icon: ShieldCheck, title: "Usage you can audit", text: "Every gateway request records status, latency, protocol, model, and provider-reported tokens." },
];

export default async function LandingPage() {
  const models = await getModels();
  const curl = `curl ${GATEWAY_URL}/v1/chat/completions \
  -H "Authorization: Bearer $MILO_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "moonshotai/kimi-k3.1-pro",
    "messages": [{"role": "user", "content": "Explain this code."}],
    "stream": true
  }'`;
  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3 font-semibold tracking-tight">
            <span className="grid size-9 place-items-center rounded-lg bg-emerald-500 font-black text-zinc-950">M</span>
            MILO AI GATEWAY
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a href="#models" className="hover:text-foreground">Models</a>
            <a href="#features" className="hover:text-foreground">Features</a>
            <Link href="/docs" className="hover:text-foreground">Docs</Link>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="ghost"><Link href="/login">Log in</Link></Button>
            <Button asChild><Link href="/register">Get started</Link></Button>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-28">
        <div>
          <Badge className="border-emerald-500/40 text-emerald-500">NVIDIA NIM · OpenAI + Anthropic interfaces</Badge>
          <h1 className="mt-6 text-5xl font-semibold tracking-tight sm:text-6xl">One API. Multiple Models. One Gateway.</h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground">
            MILO connects NVIDIA API Catalog models to your apps and AI coding tools through one
            authenticated gateway, with keys, usage analytics, and a model registry you control.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link href="/register">Create account <ArrowRight /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/docs">Read documentation</Link></Button>
          </div>
          <p className="mt-5 text-sm text-muted-foreground">
            Personal / open-source learning project. Respect NVIDIA terms, quotas, and model licences.
          </p>
        </div>
        <CodeBlock code={curl} />
      </section>

      <section id="features" className="border-y border-border bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight">Built like infrastructure, not a mockup</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <Card key={feature.title}>
                <CardHeader>
                  <feature.icon className="size-6 text-emerald-500" />
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription>{feature.text}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="models" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">Model catalog</h2>
            <p className="mt-2 text-muted-foreground">Loaded from the MILO database. Unknown means the provider has not stated it.</p>
          </div>
          <Button asChild variant="outline"><Link href="/dashboard/models">Open catalog</Link></Button>
        </div>
        {models.length ? (
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {models.slice(0, 9).map((model) => (
              <Card key={model.model_id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <CardTitle>{model.display_name}</CardTitle>
                    <Badge>{model.status}</Badge>
                  </div>
                  <CardDescription className="break-all font-mono text-xs">{model.model_id}</CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-3 gap-3 text-sm">
                  <div><p className="text-muted-foreground">Context</p><p className="font-medium">{formatContext(model.context_length)}</p></div>
                  <div><p className="text-muted-foreground">Tools</p><p className="font-medium">{capability(model.supports_tools)}</p></div>
                  <div><p className="text-muted-foreground">Vision</p><p className="font-medium">{capability(model.supports_vision)}</p></div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="mt-8"><CardContent className="p-6 text-muted-foreground">
            The backend catalog is not reachable from this frontend yet. Start FastAPI, run migrations, then sync models from the admin panel.
          </CardContent></Card>
        )}
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 px-4 py-8 text-sm text-muted-foreground sm:px-6">
          <span>MILO AI GATEWAY</span>
          <span>NVIDIA-hosted models are not Anthropic Claude models.</span>
        </div>
      </footer>
    </main>
  );
}
