"use client";

import { useEffect, useState } from "react";
import { API_URL } from "@/lib/api";

type ProviderSlug = "google";

// Simple text/SVG marks drawn for this UI — no copied brand logos.
const PROVIDERS: { slug: ProviderSlug; label: string; mark: React.ReactNode; className: string }[] = [
  {
    slug: "google",
    label: "Google",
    mark: (
      <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden>
        <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.81z" />
        <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.92l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24z" />
        <path fill="#FBBC05" d="M5.29 14.28A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.28V6.62H1.29a12 12 0 0 0 0 10.76l4-3.1z" />
        <path fill="#EA4335" d="M12 4.77c1.76 0 3.35.61 4.6 1.8l3.42-3.42A11.98 11.98 0 0 0 12 0 12 12 0 0 0 1.29 6.62l4 3.1C6.23 6.88 8.88 4.77 12 4.77z" />
      </svg>
    ),
    className: "border-border bg-card text-foreground shadow-card hover:border-foreground/25 hover:bg-muted/60",
  },
];

export function SocialLogin({ mode }: { mode: "login" | "register" }) {
  const [configured, setConfigured] = useState<Record<string, boolean> | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/api/auth/oauth/providers`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) setConfigured(data?.providers ?? {});
      })
      .catch(() => {
        if (!cancelled) setConfigured({});
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2">
        {PROVIDERS.map((provider) => {
          const enabled = configured?.[provider.slug] === true;
          const label = `${mode === "login" ? "Continue" : "Sign up"} with ${provider.label}`;
          const classes = `flex h-12 items-center justify-center gap-3 rounded-[11px] border px-4 text-[15px] font-semibold transition-all duration-150 active:translate-y-px ${provider.className}`;
          return enabled ? (
            <a key={provider.slug} href={`${API_URL}/api/auth/oauth/${provider.slug}/start`} className={classes}>
              {provider.mark}
              {label}
            </a>
          ) : (
            <button
              key={provider.slug}
              type="button"
              disabled
              title={`${provider.label} login is not configured yet`}
              aria-label={`${label} (not configured yet)`}
              className={`${classes} cursor-not-allowed opacity-40`}
            >
              {provider.mark}
              {label}
            </button>
          );
        })}
      </div>
      {configured !== null && !Object.values(configured).some(Boolean) && (
        <p className="text-center text-xs text-muted-foreground">
          Social login is not configured on the server yet.
        </p>
      )}
      <div className="flex items-center gap-4">
        <span className="h-px flex-1 bg-border" />
        <span className="eyebrow text-muted-foreground">or with email</span>
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
