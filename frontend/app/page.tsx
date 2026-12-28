import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Braces,
  Check,
  KeyRound,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { CodeBlock } from "@/components/code-block";
import { CreditLine, Logo } from "@/components/logo";
import { Magnetic, Marquee, Reveal, ScrollProgress, Spotlight, Tilt } from "@/components/motion";
import { CountUp } from "@/components/count-up";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GATEWAY_URL, type Model } from "@/lib/api";
import { capability, formatContext } from "@/lib/utils";

async function getModels(): Promise<Model[]> {
  try {
    const backend =
      process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || "https://milo-ai-gateway-api.vercel.app";
    const response = await fetch(`${backend.replace(/\/$/, "")}/api/models`, { cache: "no-store" });
    if (!response.ok) return [];
    return (await response.json()) as Model[];
  } catch {
    return [];
  }
}

const features = [
  {
    icon: Braces,
    title: "OpenAI-compatible API",
    text: "POST /v1/chat/completions with streaming, verified tool calling, and standard error shapes your existing SDK already understands.",
  },
  {
    icon: Terminal,
    title: "Anthropic-compatible API",
    text: "POST /v1/messages translated to NVIDIA's OpenAI-compatible API — system prompts, tool use, images, and SSE events included.",
  },
  {
    icon: KeyRound,
    title: "Keys you control",
    text: "MILO keys are shown once and stored as HMAC hashes, with per-key model allowlists, rate limits, expiry, and instant revocation.",
  },
  {
    icon: BarChart3,
    title: "Auditable usage",
    text: "Every request records status, latency, protocol, model, and provider-reported tokens. Prompt bodies are never stored.",
  },
  {
    icon: Boxes,
    title: "Honest model registry",
    text: "Capabilities come from the provider or admin verification. Unknown stays labelled unknown — never invented, never oversold.",
  },
  {
    icon: ShieldCheck,
    title: "Provider credential isolation",
    text: "The NVIDIA credential lives only in backend environment variables. It never reaches a browser or a client app.",
  },
];

function CapabilityCell({ value }: { value: boolean | null }) {
  if (value === true)
    return (
      <span className="inline-flex items-center gap-1.5 text-sm">
        <Check className="size-3.5 text-success" aria-hidden /> Yes
      </span>
    );
  if (value === false) return <span className="text-sm text-muted-foreground">No</span>;
  return <span className="text-sm text-muted-foreground">{capability(value)}</span>;
}

export default async function LandingPage() {
  const models = await getModels();
  const curl = `curl ${GATEWAY_URL}/v1/chat/completions \\
  -H "Authorization: Bearer $MILO_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "qwen/qwen4-35b-a3b",
    "messages": [{"role": "user", "content": "Explain this code."}],
    "stream": true
  }'`;
  return (
    <main className="min-h-screen">
      <ScrollProgress />
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 text-sm text-muted-foreground md:flex" aria-label="Primary">
            <a href="#models" className="link-underline rounded-md px-3 py-1.5 transition-colors duration-150 hover:text-foreground">Models</a>
            <a href="#features" className="link-underline rounded-md px-3 py-1.5 transition-colors duration-150 hover:text-foreground">Features</a>
            <Link href="/docs" className="link-underline rounded-md px-3 py-1.5 transition-colors duration-150 hover:text-foreground">Documentation</Link>
          </nav>
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <Button asChild variant="ghost" className="hidden sm:inline-flex">
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild>
              <Link href="/register">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <Spotlight className="relative overflow-hidden border-b border-border">
        <div className="hero-wash pointer-events-none absolute inset-0" aria-hidden />
        <div className="orb orb-a" aria-hidden />
        <div className="orb orb-b" aria-hidden />
        <div className="dot-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-24">
          <div className="reveal">
            <Badge tone="info" dot>NVIDIA NIM · OpenAI + Anthropic interfaces</Badge>
            <h1 className="font-display mt-5 text-5xl font-medium leading-[1.05] tracking-tight sm:text-6xl lg:text-[68px]">
              <span className="word-mask"><span>One&nbsp;API.</span></span>{" "}
              <span className="word-mask"><span className="italic text-primary" style={{ animationDelay: ".15s" }}>Every&nbsp;model</span></span>{" "}
              <span className="word-mask"><span style={{ animationDelay: ".3s" }}>you&nbsp;route.</span></span>
            </h1>
            <p className="mt-4 max-w-lg text-lg text-muted-foreground">
              MILO is a self-hosted gateway between your applications and NVIDIA API Catalog models — one
              authenticated endpoint, your own keys, and usage analytics for every request.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Magnetic><Button asChild size="lg">
                <Link href="/register">Create account <ArrowRight aria-hidden /></Link>
              </Button></Magnetic>
              <Magnetic><Button asChild size="lg" variant="outline">
                <Link href="/docs">Read the documentation</Link>
              </Button></Magnetic>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              {["Streaming and tool calling", "Claude Code and OpenCode ready", "Keys hashed, shown once"].map((item, i) => (
                <li key={item} className="reveal flex items-center gap-1.5" style={{ animationDelay: `${0.35 + i * 0.12}s` }}>
                  <Check className="size-4 text-success" aria-hidden /> {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="reveal reveal-2">
            <Tilt className="rounded-xl"><CodeBlock code={curl} title="POST /v1/chat/completions" /></Tilt>
            <dl className="mt-4 grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-card shadow-card">
              {[
                ["2", "API dialects"],
                [models.length ? String(models.length) : "—", "models in catalog"],
                ["1", "key to manage"],
              ].map(([value, label]) => (
                <div key={label} className="px-4 py-3.5 text-center">
                  <dt className="order-2 mt-0.5 block text-xs text-muted-foreground">{label}</dt>
                  <dd className="tnum text-xl font-semibold tracking-tight">{value === "—" ? value : <CountUp value={Number(value)} />}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Spotlight>
      <div className="border-b border-border bg-card/60 py-3.5">
        <Marquee items={[...models.map((m) => m.display_name), "OpenAI-compatible", "Anthropic-compatible", "Streaming SSE", "Tool calling", "Claude Code ready", "OpenCode ready"]} />
      </div>

      {/* Model catalog */}
      <Reveal as="section" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6"><div id="models" className="scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Live registry</p><h2 className="font-display mt-2 text-3xl font-medium tracking-tight">Model catalog</h2>
            <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
              Loaded live from the MILO registry. “Unknown” means the provider has not stated the capability —
              MILO does not invent it.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/dashboard/models">Open catalog</Link>
          </Button>
        </div>

        {models.length ? (
          <div className="mt-8 overflow-x-auto rounded-lg border border-border bg-card shadow-card">
            <table className="w-full min-w-[760px] text-base">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-left">
                  {["Model", "Context", "Streaming", "Tools", "Vision", "Status"].map((h) => (
                    <th key={h} scope="col" className="h-9 px-4 text-xs font-medium text-muted-foreground first:pl-5 last:pr-5">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {models.map((model, i) => (
                  <tr key={model.model_id} className="row-in border-b border-border transition-colors duration-200 last:border-0 hover:bg-muted/50" style={{ "--i": i } as React.CSSProperties}>
                    <td className="px-4 py-3 pl-5">
                      <p className="font-medium">{model.display_name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{model.model_id}</p>
                    </td>
                    <td className="tnum px-4 py-3 font-medium">{formatContext(model.context_length)}</td>
                    <td className="px-4 py-3"><CapabilityCell value={model.supports_streaming} /></td>
                    <td className="px-4 py-3"><CapabilityCell value={model.supports_tools} /></td>
                    <td className="px-4 py-3"><CapabilityCell value={model.supports_vision} /></td>
                    <td className="px-4 py-3 pr-5"><Badge tone="success" dot>{model.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-8 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
            <Boxes className="mx-auto size-5 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-medium">Catalog not reachable yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              The backend catalog is not reachable from this frontend yet. Start FastAPI, run migrations, then sync
              models from the admin panel.
            </p>
          </div>
        )}
      </div></Reveal>

      {/* Features */}
      <section id="features" className="scroll-mt-20 border-t border-border bg-muted/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <Reveal><p className="eyebrow">Why MILO</p><h2 className="font-display mt-2 text-3xl font-medium tracking-tight">Infrastructure, not a mockup</h2></Reveal>
          <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
            A real backend, database, and usage ledger. Personal open-source project — respect NVIDIA terms,
            quotas, and model licences.
          </p>
          <div className="mt-10 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, i) => (
              <Reveal key={feature.title} delay={i * 90} variant="scale"><Tilt className="h-full rounded-xl border border-border bg-card p-5">
                <span className="grid size-10 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary transition-transform duration-500 hover:rotate-6 hover:scale-110">
                  <feature.icon className="size-[18px]" aria-hidden />
                </span>
                <h3 className="mt-3.5 text-base font-semibold tracking-tight">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{feature.text}</p>
              </Tilt></Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <Reveal variant="scale"><div className="glow-card relative overflow-hidden rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-card sm:px-12"><div className="orb orb-a" aria-hidden />
          <h2 className="font-display relative mx-auto max-w-xl text-3xl font-medium tracking-tight">
            Put one key between your tools and every model.
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
            Create an account, generate a MILO key, and point Claude Code, OpenCode, or your own application at
            the gateway.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/register">Create account <ArrowRight aria-hidden /></Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/docs">Read the documentation</Link>
            </Button>
          </div>
        </div></Reveal>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-5 text-sm text-muted-foreground" aria-label="Footer">
            <a href="#models" className="transition-colors duration-150 hover:text-foreground">Models</a>
            <a href="#features" className="transition-colors duration-150 hover:text-foreground">Features</a>
            <Link href="/docs" className="transition-colors duration-150 hover:text-foreground">Documentation</Link>
            <Link href="/login" className="transition-colors duration-150 hover:text-foreground">Log in</Link>
          </nav>
          <div className="w-full space-y-1 sm:w-auto sm:text-right">
            <CreditLine />
            <p className="text-xs text-muted-foreground">NVIDIA-hosted models are not Anthropic Claude models.</p>
          </div>
        </div>
      </footer>
    </main>
  );
}
