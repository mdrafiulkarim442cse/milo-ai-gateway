"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code");
    if (!code) { setError("Missing sign-in code."); return; }
    window.history.replaceState(null, "", "/auth/callback");
    apiFetch("/api/auth/oauth/exchange", { method: "POST", body: JSON.stringify({ code }) })
      .then(() => router.replace("/dashboard"))
      .catch((e) => setError(e instanceof Error ? e.message : "Sign-in failed."));
  }, [router]);
  return <main className="flex min-h-screen items-center justify-center p-6 text-center">
    <p className="text-sm text-muted-foreground">{error ? `${error} ` : "Completing sign-in…"}{error && <a className="underline" href="/login">Back to login</a>}</p>
  </main>;
}
