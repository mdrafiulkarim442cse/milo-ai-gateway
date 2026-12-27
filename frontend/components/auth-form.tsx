"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { SocialLogin } from "@/components/social-login";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";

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
    <main className="grid min-h-screen place-items-center px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <Link href="/" className="mb-4 flex items-center gap-3 font-semibold">
            <span className="grid size-9 place-items-center rounded-lg bg-emerald-500 font-black text-zinc-950">M</span>
            MILO AI GATEWAY
          </Link>
          <CardTitle className="text-2xl">{mode === "login" ? "Welcome back" : "Create your account"}</CardTitle>
          <CardDescription>
            {mode === "register"
              ? "The first account becomes admin unless disabled in backend settings."
              : "Sign in to manage keys, models, and usage."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <SocialLogin mode={mode} />
          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && <Input name="full_name" placeholder="Full name" autoComplete="name" />}
            <Input name="email" type="email" placeholder="Email" required autoComplete="email" />
            <Input name="password" type="password" placeholder="Password (10+ characters)" required minLength={10} autoComplete={mode === "login" ? "current-password" : "new-password"} />
            {error && <p className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-500">{error}</p>}
            <Button className="w-full" disabled={loading}>{loading ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</Button>
          </form>
          <p className="mt-5 text-center text-sm text-muted-foreground">
            {mode === "login" ? <>New here? <Link className="text-emerald-500" href="/register">Create account</Link></> : <>Already registered? <Link className="text-emerald-500" href="/login">Log in</Link></>}
          </p>
        </CardContent>
      </Card>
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
