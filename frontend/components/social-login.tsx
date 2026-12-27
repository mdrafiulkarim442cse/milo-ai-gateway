"use client";

import { useEffect, useState } from "react";
import { API_URL } from "@/lib/api";

type ProviderSlug = "google" | "facebook" | "instagram" | "x";

// Simple text/SVG marks drawn for this UI — no copied brand logos.
const PROVIDERS: { slug: ProviderSlug; label: string; mark: React.ReactNode; className: string }[] = [
  {
    slug: "google",
    label: "Google",
    mark: <span className="font-black">G</span>,
    className: "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800",
  },
  {
    slug: "facebook",
    label: "Facebook",
    mark: <span className="font-black italic">f</span>,
    className: "border-transparent bg-[#1877f2] text-white hover:bg-[#1667d9]",
  },
  {
    slug: "instagram",
    label: "Instagram",
    mark: (
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" stroke="none" />
      </svg>
    ),
    className: "border-transparent bg-gradient-to-r from-[#833ab4] via-[#fd1d1d] to-[#fcb045] text-white hover:opacity-90",
  },
  {
    slug: "x",
    label: "X",
    mark: <span className="font-black">𝕏</span>,
    className: "border-transparent bg-black text-white hover:bg-zinc-800 dark:border-zinc-700",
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
      <div className="grid grid-cols-2 gap-2">
        {PROVIDERS.map((provider) => {
          const enabled = configured?.[provider.slug] === true;
          const label = `${mode === "login" ? "Continue" : "Sign up"} with ${provider.label}`;
          const classes = `flex items-center justify-center gap-2 rounded-md border px-3 py-2.5 text-sm font-medium transition ${provider.className}`;
          return enabled ? (
            <a key={provider.slug} href={`${API_URL}/api/auth/oauth/${provider.slug}/start`} className={classes}>
              {provider.mark}
              {provider.label}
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
              {provider.label}
            </button>
          );
        })}
      </div>
      {configured !== null && !Object.values(configured).some(Boolean) && (
        <p className="text-center text-xs text-muted-foreground">
          Social login is not configured on the server yet.
        </p>
      )}
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or with email
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
