"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Braces, KeyRound, Loader2, Terminal } from "lucide-react";
import { FormEvent, Suspense, useState } from "react";
import { Logo } from "@/components/logo";
import { SocialLogin } from "@/components/social-login";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";

const highlights = [
  { icon: Braces, text: "OpenAI- and Anthropic-compatible endpoints" },
  { icon: Terminal, text: "Claude Code and OpenCode, one key" },
  { icon: KeyRound, text: "Keys shown once, stored only as hashes" },
];

function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="eyebrow mb-2 block text-muted-foreground">{label}</span>
      <Input {...props} />
    </label>
  );
}

function AuthFormInner({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState(searchParams.get("error") ?? "");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await apiFetch(`/api/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
          ...(mode === "register" ? { full_name: form.get("full_name") || null } : {}),
        }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-ink text-ink-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="bg-blueprint-ink pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_80%_70%_at_20%_10%,black,transparent)]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-primary/15 blur-3xl"
          aria-hidden
        />
        <div className="relative">
          <Logo dark />
        </div>
        <div className="relative max-w-md">
          <p className="eyebrow flex items-center gap-2 text-primary">
            <span className="pulse-dot inline-block size-1.5 rounded-full bg-emerald-400" aria-hidden />
            Gateway online
          </p>
          <h2 className="mt-5 text-4xl font-bold leading-[1.12] tracking-tight">
            Every model you route,
            <br />
            behind one key.
          </h2>
          <div className="mt-8 flex items-center gap-3" aria-hidden>
            <span className="eyebrow text-white/40">Apps</span>
            <span className="route-line flex-1" />
            <span className="eyebrow rounded-md bg-white/10 px-2 py-1 text-primary">MILO</span>
            <span className="route-line flex-1" />
            <span className="eyebrow text-white/40">NVIDIA NIM</span>
          </div>
          <ul className="mt-10 space-y-4">
            {highlights.map((item) => (
              <li key={item.text} className="flex items-center gap-3.5 text-sm text-white/75">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/[0.07] text-primary ring-1 ring-white/10">
                  <item.icon className="size-4" aria-hidden />
                </span>
                {item.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/40">
          NVIDIA-hosted models are not Anthropic Claude models.
        </p>
      </aside>

      {/* Form panel */}
      <section className="relative flex flex-col px-4 py-6 sm:px-8">
        <div className="flex items-center justify-between">
          <Logo className="lg:invisible" />
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-12">
          <p className="eyebrow text-primary">{mode === "login" ? "Sign in" : "Get started"}</p>
          <h1 className="mt-3 text-[32px] font-bold leading-tight tracking-tight">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {mode === "register"
              ? "The first account becomes admin unless disabled in backend settings."
              : "Sign in to manage keys, models, and usage."}
          </p>

          <div className="mt-8">
            <SocialLogin mode={mode} />
          </div>

          <form onSubmit={submit} className="mt-5 space-y-4">
            {mode === "register" && (
              <Field label="Full name" name="full_name" placeholder="Your name" autoComplete="name" />
            )}
            <Field label="Email" name="email" type="email" placeholder="you@example.com" required autoComplete="email" />
            <Field
              label="Password"
              name="password"
              type="password"
              placeholder="10+ characters"
              required
              minLength={10}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
            {error && (
              <p role="alert" className="rounded-lg border border-red-500/35 bg-red-500/[0.08] px-4 py-3 text-sm text-red-600 dark:text-red-400">
                {error}
              </p>
            )}
            <Button className="h-12 w-full text-[15px]" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden /> Please wait…
                </>
              ) : (
                <>
                  {mode === "login" ? "Log in" : "Create account"} <ArrowRight aria-hidden />
                </>
              )}
            </Button>
          </form>

          <p className="mt-7 text-center text-sm text-muted-foreground">
            {mode === "login" ? (
              <>
                New here?{" "}
                <Link className="font-semibold text-primary hover:underline" href="/register">
                  Create account
                </Link>
              </>
            ) : (
              <>
                Already registered?{" "}
                <Link className="font-semibold text-primary hover:underline" href="/login">
                  Log in
                </Link>
              </>
            )}
          </p>
        </div>
      </section>
    </main>
  );
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  return (
    <Suspense>
      <AuthFormInner mode={mode} />
    </Suspense>
  );
}
