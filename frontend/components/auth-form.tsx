"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { FormEvent, Suspense, useState } from "react";
import { CreditLine, Logo } from "@/components/logo";
import { SocialLogin } from "@/components/social-login";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { FieldHint, Input, Label } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";

function Field({
  label,
  hint,
  id,
  ...props
}: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...props} />
      {hint && <FieldHint>{hint}</FieldHint>}
    </div>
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
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-muted/40"><div className="hero-wash pointer-events-none absolute inset-0" aria-hidden /><div className="orb orb-a" aria-hidden /><div className="orb orb-b" aria-hidden /><div className="dot-grid pointer-events-none absolute inset-0" aria-hidden />
      <header className="relative flex items-center justify-between px-4 py-4 sm:px-6">
        <Logo />
        <ThemeToggle />
      </header>
      <div className="relative flex flex-1 items-start justify-center px-4 pb-16 pt-8 sm:pt-14">
        <div className="reveal w-full max-w-[400px]">
          <div className="glow-card pop-in rounded-2xl border border-border bg-card/95 p-6 shadow-xl shadow-black/5 backdrop-blur sm:p-8">
            <h1 className="font-display text-[26px] font-medium tracking-tight">
              {mode === "login" ? "Log in to MILO" : "Create your account"}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {mode === "register"
                ? "The first account becomes admin unless disabled in backend settings."
                : "Manage API keys, models, and usage."}
            </p>
            <div className="mt-6">
              <SocialLogin mode={mode} />
            </div>
            <form onSubmit={submit} className="mt-5 space-y-4">
              {mode === "register" && (
                <Field id="full_name" label="Full name" name="full_name" placeholder="Your name" autoComplete="name" />
              )}
              <Field id="email" label="Email" name="email" type="email" placeholder="you@example.com" required autoComplete="email" />
              <Field
                id="password"
                label="Password"
                name="password"
                type="password"
                placeholder="••••••••••"
                required
                minLength={10}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                hint={mode === "register" ? "At least 10 characters." : undefined}
              />
              {error && (
                <p role="alert" className="shake toast-in rounded-md border border-danger/30 bg-danger-bg px-3.5 py-2.5 text-sm text-danger">
                  {error}
                </p>
              )}
              <Button className="h-10 w-full" disabled={loading} aria-busy={loading}>
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden /> Please wait…
                  </>
                ) : mode === "login" ? (
                  "Log in"
                ) : (
                  "Create account"
                )}
              </Button>
            </form>
          </div>
          <p className="mt-5 text-center text-sm text-muted-foreground">
            {mode === "login" ? (
              <>
                New to MILO?{" "}
                <Link className="font-medium text-primary hover:underline" href="/register">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <Link className="font-medium text-primary hover:underline" href="/login">
                  Log in
                </Link>
              </>
            )}
          </p>
          <CreditLine className="mt-8 text-center" />
          <p className="mt-1.5 text-center text-xs text-muted-foreground">
            NVIDIA-hosted models are not Anthropic Claude models.
          </p>
        </div>
      </div>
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
