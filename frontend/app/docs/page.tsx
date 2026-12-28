import Link from "next/link";
import { CodeBlock } from "@/components/code-block";
import { CreditLine, Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GATEWAY_URL } from "@/lib/api";
import { ScrollProgress } from "@/components/motion";

const sections = [
  ["getting-started", "Getting started"],
  ["authentication", "Authentication"],
  ["openai", "OpenAI API"],
  ["anthropic", "Anthropic API"],
  ["claude-code", "Claude Code"],
  ["opencode", "OpenCode"],
  ["errors", "Errors"],
  ["troubleshooting", "Troubleshooting"],
];

export default function DocsPage() {
  const model = "qwen/qwen4-35b-a3b";
  return (
    <main className="min-h-screen">
      <ScrollProgress />
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo sub="Documentation" />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="outline"><Link href="/dashboard">Dashboard</Link></Button>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[220px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:h-fit">
          <nav className="flex gap-2 overflow-x-auto lg:flex-col">
            <p className="hidden px-2.5 pb-1.5 text-xs font-medium text-muted-foreground lg:block">Documentation</p>
            {sections.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="nav-link shrink-0 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-all duration-300 hover:translate-x-0.5 hover:bg-muted hover:text-foreground">{label}</a>
            ))}
          </nav>
        </aside>
        <article className="min-w-0 max-w-3xl space-y-14 pb-10">
          <section id="getting-started" className="scroll-mt-24 space-y-4">
            <p className="eyebrow">MILO Gateway</p><h1 className="font-display text-4xl font-medium tracking-tight">Documentation</h1>
            <p className="text-lg text-muted-foreground">One API. Multiple Models. One Gateway.</p>
            <ol className="list-decimal space-y-2.5 pl-6 leading-7 text-muted-foreground marker:text-muted-foreground">
              <li>Create an account and sign in.</li>
              <li>Generate a MILO API key in the dashboard. It is shown once.</li>
              <li>Pick an active model ID from the catalog.</li>
              <li>Call the OpenAI- or Anthropic-compatible endpoint below.</li>
            </ol>
            <Card><CardHeader><CardTitle>Base URLs</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
              <p>OpenAI-compatible: <code className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground">{GATEWAY_URL}/v1</code></p>
              <p>Anthropic-compatible root: <code className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground">{GATEWAY_URL}</code> (the client appends <code className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground">/v1/messages</code>)</p>
            </CardContent></Card>
          </section>

          <section id="authentication" className="scroll-mt-24 space-y-4">
            <h2 className="border-t border-border pt-10 text-xl font-semibold tracking-tight">Authentication</h2>
            <p className="text-muted-foreground">Send your MILO key as a bearer token or <code className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground">x-api-key</code>. Never put the NVIDIA provider key in a client.</p>
            <CodeBlock code={`Authorization: Bearer $MILO_API_KEY\n# or\nx-api-key: $MILO_API_KEY`} language="http" />
          </section>

          <section id="openai" className="scroll-mt-24 space-y-4">
            <h2 className="border-t border-border pt-10 text-xl font-semibold tracking-tight">OpenAI-compatible API</h2>
            <CodeBlock code={`curl ${GATEWAY_URL}/v1/chat/completions \\
  -H "Authorization: Bearer $MILO_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"${model}","messages":[{"role":"user","content":"Hello"}],"stream":false}'`} />
            <CodeBlock language="python" code={`from openai import OpenAI

client = OpenAI(
    base_url="${GATEWAY_URL}/v1",
    api_key="YOUR_MILO_API_KEY",
)
response = client.chat.completions.create(
    model="${model}",
    messages=[{"role": "user", "content": "Hello"}],
)
print(response.choices[0].message.content)`} />
            <CodeBlock language="javascript" code={`import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${GATEWAY_URL}/v1",
  apiKey: process.env.MILO_API_KEY,
});
const response = await client.chat.completions.create({
  model: "${model}",
  messages: [{ role: "user", content: "Hello" }],
});
console.log(response.choices[0].message.content);`} />
          </section>

          <section id="anthropic" className="scroll-mt-24 space-y-4">
            <h2 className="border-t border-border pt-10 text-xl font-semibold tracking-tight">Anthropic-compatible API</h2>
            <p className="text-muted-foreground">MILO translates Messages requests, tools, images, and streaming events to NVIDIA's OpenAI-compatible format and back.</p>
            <CodeBlock code={`curl ${GATEWAY_URL}/v1/messages \\
  -H "x-api-key: $MILO_API_KEY" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"${model}","max_tokens":1024,"system":"Be concise.","messages":[{"role":"user","content":"Hello"}]}'`} />
          </section>

          <section id="claude-code" className="scroll-mt-24 space-y-4">
            <h2 className="border-t border-border pt-10 text-xl font-semibold tracking-tight">Claude Code setup</h2>
            <p className="text-muted-foreground">
              Use a model whose catalog entry verifies tool calling. NVIDIA-hosted models are not Anthropic Claude models;
              quality and tool behaviour depend on the selected model.
            </p>
            <h3 className="pt-2 text-base font-semibold tracking-tight">Linux / macOS</h3>
            <CodeBlock code={`export ANTHROPIC_BASE_URL="${GATEWAY_URL}"
export ANTHROPIC_API_KEY="YOUR_MILO_API_KEY"
export ANTHROPIC_MODEL="${model}"
claude`} />
            <h3 className="pt-2 text-base font-semibold tracking-tight">Windows PowerShell</h3>
            <CodeBlock language="powershell" code={`$env:ANTHROPIC_BASE_URL = "${GATEWAY_URL}"
$env:ANTHROPIC_API_KEY = "YOUR_MILO_API_KEY"
$env:ANTHROPIC_MODEL = "${model}"
claude`} />
            <p className="text-sm text-muted-foreground">Do not add <code className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground">/v1</code> to ANTHROPIC_BASE_URL. Do not set both ANTHROPIC_API_KEY and ANTHROPIC_AUTH_TOKEN.</p>
          </section>

          <section id="opencode" className="scroll-mt-24 space-y-4">
            <h2 className="border-t border-border pt-10 text-xl font-semibold tracking-tight">OpenCode setup</h2>
            <p className="text-muted-foreground">OpenCode v1 custom-provider format. Check <code className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground">opencode --version</code>; newer major versions may use a different schema.</p>
            <CodeBlock language="json" code={`{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "milo": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "MILO AI Gateway",
      "options": {
        "baseURL": "${GATEWAY_URL}/v1",
        "apiKey": "{env:MILO_API_KEY}"
      },
      "models": {
        "${model}": { "name": "Qwen4 35B via MILO" }
      }
    }
  },
  "model": "milo/${model}"
}`} />
            <CodeBlock code={`export MILO_API_KEY="YOUR_MILO_API_KEY"
opencode`} />
          </section>

          <section id="errors" className="scroll-mt-24 space-y-4">
            <h2 className="border-t border-border pt-10 text-xl font-semibold tracking-tight">Error codes</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {[
                ["invalid_api_key", "The MILO key is missing, wrong, expired, or revoked."],
                ["model_not_found", "The model is not active in the MILO catalog."],
                ["tool_calling_not_verified", "Tools were sent to a model without verified tool support."],
                ["provider_not_configured", "NVIDIA_API_KEY is missing on the backend."],
                ["provider_rate_limited", "NVIDIA returned 429. MILO does not rotate accounts or keys."],
                ["provider_timeout", "NVIDIA did not answer within the configured timeout."],
              ].map(([code, text]) => (
                <Card key={code} className="hover-lift"><CardHeader><CardTitle className="font-mono text-base">{code}</CardTitle><CardDescription>{text}</CardDescription></CardHeader></Card>
              ))}
            </div>
          </section>

          <section id="troubleshooting" className="scroll-mt-24 space-y-4">
            <h2 className="border-t border-border pt-10 text-xl font-semibold tracking-tight">Troubleshooting</h2>
            <ul className="list-disc space-y-2.5 pl-6 leading-7 text-muted-foreground marker:text-muted-foreground">
              <li>Empty catalog: sign in as admin and sync NVIDIA models.</li>
              <li>401: check the MILO key, not the NVIDIA key.</li>
              <li>Claude Code cannot use tools: choose a tool-verified model.</li>
              <li>Streaming stops on Vercel: use a dedicated backend host for long streams.</li>
              <li>Model disappeared: sync again; retired models are marked not listed.</li>
            </ul>
          </section>
          <footer className="border-t border-border pt-8">
            <Logo sub="Documentation" />
            <CreditLine className="mt-3" />
          </footer>
        </article>
      </div>
    </main>
  );
}
