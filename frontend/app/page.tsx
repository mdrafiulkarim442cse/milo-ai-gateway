import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Braces,
  Check,
  KeyRound,
  ShieldCheck,
  Terminal,
  Workflow,
} from "lucide-react";
import { CodeBlock } from "@/components/code-block";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  {
    n: "01",
    icon: Braces,
    title: "OpenAI-compatible",
    text: "POST /v1/chat/completions with streaming, tools where verified, and standard errors your existing SDK already understands.",
  },
  {
    n: "02",
    icon: Terminal,
    title: "Anthropic-compatible",
    text: "POST /v1/messages translated to NVIDIA's OpenAI-compatible API — system prompts, tool use, images, and SSE events included.",
  },
  {
    n: "03",
    icon: KeyRound,
    title: "Your own keys",
    text: "MILO keys are shown once and stored as HMAC hashes. The NVIDIA credential never reaches a browser or a client app.",
  },
  {
    n: "04",
    icon: Workflow,
    title: "Coding tools",
    text: "One gateway key powers Claude Code and OpenCode. Documented setup, thinking on/off, model aliases that just work.",
  },
  {
    n: "05",
    icon: Boxes,
    title: "Live model registry",
    text: "Sync NVIDIA's catalog into your own database. Unknown capabilities stay labelled unknown — never invented, never oversold.",
  },
  {
    n: "06",
    icon: ShieldCheck,
    title: "Usage you can audit",
    text: "Every request records status, latency, protocol, model, and provider-reported tokens. No prompt bodies stored, ever.",
  },
];

function CapabilityPill({ label, value }: { label: string; value: boolean | null }) {
  const text = capability(value);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-medium">
      <span
        className={
          value === true
            ? "size-1.5 rounded-full bg-emerald-500"
            : value === false
              ? "size-1.5 rounded-full bg-red-500"
              : "size-1.5 rounded-full bg-muted-foreground/50"
        }
        aria-hidden
      />
      {label} · {text}
    </span>
  );
}

export default async function LandingPage() {
  const models = await getModels();
  const curl = `curl ${GATEWAY_URL}/v1/chat/completions \\
  -H "Authorization: Bearer $MILO_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "moonshotai/kimi-k3.1-pro",
    "messages": [{"role": "user", "content": "Explain this code."}],
    "stream": true
  }'`;
  return (
    <main className="min-h-screen overflow-x-clip">
      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 text-sm font-medium text-muted-foreground md:flex">
            <a href="#models" className="rounded-lg px-3 py-2 transition-colors hover:bg-muted hover:text-foreground">
              Models
            </a>
            <a href="#features" className="rounded-lg px-3 py-2 transition-colors hover:bg-muted hover:text-foreground">
              Features
            </a>
            <Link href="/docs" className="rounded-lg px-3 py-2 transition-colors hover:bg-muted hover:text-foreground">
              Docs
            </Link>
          </nav>
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <Button asChild variant="ghost" className="hidden sm:inline-flex">
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild>
              <Link href="/register">
                Get started <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* ── Hero ───────────────────────────────────────────────── */}
      <section className="relative">
        <div className="bg-blueprint pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,black,transparent)]" aria-hidden />
        <div
          className="pointer-events-none absolute -top-32 left-1/2 h-80 w-[42rem] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl"
          aria-hidden
        />
        <div className="relative mx-auto grid max-w-7xl gap-14 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:pb-28 lg:pt-24">
          <div>
            <p className="rise inline-flex items-center gap-2.5 rounded-full border border-border bg-card px-3.5 py-1.5 shadow-card">
              <span className="pulse-dot size-2 rounded-full bg-emerald-500" aria-hidden />
              <span className="eyebrow text-muted-foreground">NVIDIA NIM · OpenAI + Anthropic interfaces</span>
            </p>
            <h1 className="rise rise-1 mt-7 text-[44px] font-bold leading-[1.04] tracking-tight sm:text-6xl lg:text-[68px]">
              One API.
              <br />
              Multiple models.
              <br />
              <span className="relative inline-block">
                One gateway.
                <span className="route-line absolute -bottom-2 left-0 w-full" aria-hidden />
              </span>
            </h1>
            <p className="rise rise-2 mt-7 max-w-xl text-lg leading-8 text-muted-foreground">
              MILO connects NVIDIA API Catalog models to your apps and AI coding tools through a single
              authenticated gateway — your keys, your usage analytics, your model registry.
            </p>
            <div className="rise rise-3 mt-9 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="/register">
                  Create account <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/docs">Read documentation</Link>
              </Button>
            </div>
            <ul className="rise rise-3 mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {["Streaming + tool calling", "Claude Code ready", "Keys hashed, shown once"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="size-4 text-primary" aria-hidden /> {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="rise rise-2 relative">
            {/* Route diagram: clients -> MILO -> models */}
            <div className="mb-5 hidden items-center gap-3 px-1 sm:flex" aria-hidden>
              <span className="eyebrow text-muted-foreground">Your apps</span>
              <span className="route-line flex-1" />
              <span className="eyebrow rounded-md bg-ink px-2 py-1 text-primary">MILO</span>
              <span className="route-line flex-1" />
              <span className="eyebrow text-muted-foreground">NVIDIA NIM</span>
            </div>
            <CodeBlock code={curl} title="POST /v1/chat/completions" />
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              {[
                ["2", "API dialects"],
                [models.length ? String(models.length) : "12+", "models routed"],
                ["1", "key to manage"],
              ].map(([value, label]) => (
                <div key={label} className="rounded-2xl border border-border bg-card px-3 py-4 shadow-card">
                  <p className="text-2xl font-bold tracking-tight">{value}</p>
                  <p className="eyebrow mt-1 text-[9px] text-muted-foreground">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Features ───────────────────────────────────────────── */}
      <section id="features" className="border-y border-border bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="eyebrow flex items-center gap-2 text-primary">
                <span className="inline-block size-1.5 rounded-full bg-primary" aria-hidden /> Why MILO
              </p>
              <h2 className="mt-3 max-w-xl text-3xl font-bold tracking-tight sm:text-4xl">
                Built like infrastructure, not a mockup
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-muted-foreground">
              Real backend, real database, real usage records. Personal / open-source learning project — respect
              NVIDIA terms, quotas, and model licences.
            </p>
          </div>
          <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-border bg-border shadow-card md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <article key={feature.title} className="group bg-card p-6 transition-colors hover:bg-muted/40 sm:p-7">
                <div className="flex items-start justify-between">
                  <span className="grid size-11 place-items-center rounded-xl bg-ink text-primary ring-1 ring-white/10">
                    <feature.icon className="size-5" aria-hidden />
                  </span>
                  <span className="font-mono text-xs text-muted-foreground/70">{feature.n}</span>
                </div>
                <h3 className="mt-5 text-[17px] font-semibold tracking-tight">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{feature.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── Model catalog ──────────────────────────────────────── */}
      <section id="models" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow flex items-center gap-2 text-primary">
              <span className="pulse-dot inline-block size-1.5 rounded-full bg-emerald-500" aria-hidden /> Live registry
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Model catalog</h2>
            <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
              Loaded from the MILO database. “Unknown” means the provider has not stated it — MILO never invents a
              capability.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/dashboard/models">
              Open catalog <ArrowUpRight />
            </Link>
          </Button>
        </div>

        {models.length ? (
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {models.slice(0, 9).map((model) => (
              <article
                key={model.model_id}
                className="group flex flex-col rounded-2xl border border-border bg-card p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lift sm:p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-[17px] font-semibold leading-snug tracking-tight">{model.display_name}</h3>
                  <Badge className="shrink-0 border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    {model.status}
                  </Badge>
                </div>
                <p className="mt-1.5 break-all font-mono text-xs text-muted-foreground">{model.model_id}</p>
                <div className="mt-5 flex items-baseline gap-2 border-t border-dashed border-border pt-4">
                  <span className="text-2xl font-bold tracking-tight">{formatContext(model.context_length)}</span>
                  <span className="eyebrow text-[9px] text-muted-foreground">context window</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  <CapabilityPill label="Tools" value={model.supports_tools} />
                  <CapabilityPill label="Vision" value={model.supports_vision} />
                  <CapabilityPill label="Streaming" value={model.supports_streaming} />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-10 rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center shadow-card">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
              <Boxes className="size-5" aria-hidden />
            </span>
            <p className="mt-4 font-semibold">Catalog not reachable yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
              The backend catalog is not reachable from this frontend yet. Start FastAPI, run migrations, then sync
              models from the admin panel.
            </p>
          </div>
        )}

        {/* CTA band */}
        <div className="relative mt-20 overflow-hidden rounded-3xl bg-ink px-6 py-14 text-center text-ink-foreground shadow-lift sm:px-12">
          <div className="bg-blueprint-ink pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_60%_90%_at_50%_50%,black,transparent)]" aria-hidden />
          <div className="relative">
            <p className="eyebrow text-primary">Route your first request</p>
            <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
              One key between your tools and every model.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-white/60">
              Create an account, generate a MILO key, and point Claude Code, OpenCode, or your own app at the gateway.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg">
                <Link href="/register">
                  Create account <ArrowRight />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"
              >
                <Link href="/docs">Read documentation</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────────── */}
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-9 sm:px-6">
          <Logo sub="One API · Multiple Models" />
          <nav className="flex items-center gap-5 text-sm text-muted-foreground">
            <a href="#models" className="hover:text-foreground">Models</a>
            <a href="#features" className="hover:text-foreground">Features</a>
            <Link href="/docs" className="hover:text-foreground">Docs</Link>
            <Link href="/login" className="hover:text-foreground">Log in</Link>
          </nav>
          <p className="w-full text-xs text-muted-foreground sm:w-auto">
            NVIDIA-hosted models are not Anthropic Claude models.
          </p>
        </div>
      </footer>
    </main>
  );
}
