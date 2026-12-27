"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, BookOpen, Boxes, KeyRound, LayoutDashboard, LogOut, Shield } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { apiFetch, type User } from "@/lib/api";
import { cn } from "@/lib/utils";

const links = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/models", label: "Models", icon: Boxes },
  { href: "/dashboard/keys", label: "API Keys", icon: KeyRound },
  { href: "/dashboard/usage", label: "Usage", icon: BarChart3 },
  { href: "/docs", label: "Documentation", icon: BookOpen },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    apiFetch<User>("/api/auth/me").then(setUser).catch(() => router.push("/login"));
  }, [router]);
  const nav = user?.role === "admin" ? [...links, { href: "/dashboard/admin", label: "Admin", icon: Shield }] : links;
  const initials = (user?.full_name || user?.email || "M")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  async function logout() {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      {/* Sidebar — always ink, in both themes: the switchboard panel */}
      <aside className="relative overflow-hidden bg-ink text-ink-foreground lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <div
          className="bg-blueprint-ink pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_90%_55%_at_0%_0%,black,transparent)]"
          aria-hidden
        />
        <div className="relative flex items-center justify-between px-5 pb-2 pt-5">
          <Logo dark sub="Console" />
          <span className="[&_button]:text-white/60 [&_button:hover]:bg-white/10 [&_button:hover]:text-white">
            <ThemeToggle />
          </span>
        </div>

        <p className="eyebrow relative hidden px-5 pb-2 pt-6 text-white/35 lg:block">Gateway</p>
        <nav className="relative flex gap-1 overflow-x-auto px-3 pb-4 lg:flex-col lg:overflow-visible lg:px-3 lg:pb-0">
          {nav.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex shrink-0 items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-white/[0.09] text-white" : "text-white/55 hover:bg-white/[0.05] hover:text-white"
                )}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-primary" aria-hidden />
                )}
                <link.icon className={cn("size-[18px]", active ? "text-primary" : "text-white/40 group-hover:text-white/70")} />
                {link.label}
                {link.href === "/dashboard/admin" && (
                  <span className="ml-auto hidden rounded-full bg-primary/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary lg:inline">
                    Admin
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="relative mt-auto hidden p-4 lg:block">
          <div className="rounded-2xl bg-white/[0.05] p-4 ring-1 ring-white/[0.08]">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary font-mono text-sm font-bold text-primary-foreground">
                {initials || "M"}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">
                  {user?.full_name || user?.email || "Loading…"}
                </p>
                <p className="truncate text-xs text-white/45">{user?.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-[10px] border border-white/12 px-3 py-2 text-sm font-medium text-white/70 transition-colors hover:border-white/25 hover:bg-white/[0.06] hover:text-white"
            >
              <LogOut className="size-4" aria-hidden /> Log out
            </button>
          </div>
          <p className="eyebrow mt-4 flex items-center gap-2 px-1 text-[9px] text-white/30">
            <span className="pulse-dot size-1.5 rounded-full bg-emerald-400" aria-hidden />
            One API · Multiple Models
          </p>
        </div>
      </aside>

      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
