"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, BookOpen, Boxes, KeyRound, LayoutDashboard, LogOut, Search, Shield } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { CreditLine, Logo } from "@/components/logo";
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
  const current = nav.find((link) => link.href === pathname);

  async function logout() {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    router.push(query ? `/dashboard/models?q=${encodeURIComponent(query)}` : "/dashboard/models");
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-border bg-sidebar lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo sub="Console" />
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible lg:pb-0" aria-label="Console">
          <p className="hidden px-2 pb-1.5 pt-2 text-xs font-medium text-muted-foreground lg:block">Gateway</p>
          {nav.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                data-active={active}
                className={cn(
                  "nav-link flex shrink-0 items-center gap-2.5 rounded-md px-2.5 py-2 text-base font-medium transition-all duration-300 hover:translate-x-0.5",
                  active
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <link.icon className={cn("size-4", active ? "text-foreground" : "text-muted-foreground")} aria-hidden />
                {link.label}
                {link.href === "/dashboard/admin" && (
                  <span className="ml-auto hidden rounded-full border border-border bg-background px-1.5 py-px text-[11px] font-medium text-muted-foreground lg:inline">
                    Admin
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden border-t border-border p-3 lg:block">
          <CreditLine className="px-1.5 pb-2.5 leading-relaxed" />
          <div className="flex items-center gap-2.5 px-1.5 py-1">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary transition-transform duration-500 hover:scale-110" aria-hidden>
              {initials || "M"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium leading-tight">{user?.full_name || user?.email || "Loading…"}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              aria-label="Log out"
              title="Log out"
              className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-all duration-200 hover:bg-muted hover:text-foreground"
            >
              <LogOut className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <span className="hidden sm:inline">Console</span>
            <span className="hidden sm:inline" aria-hidden>/</span>
            <span className="font-medium text-foreground">{current?.label ?? "Overview"}</span>
          </nav>
          <form onSubmit={search} className="relative ml-auto hidden w-full max-w-xs sm:block" role="search">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              name="q"
              type="search"
              placeholder="Search models…"
              aria-label="Search models"
              className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-base shadow-card transition-all duration-200 placeholder:text-muted-foreground/70 hover:border-muted-foreground/50 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            />
          </form>
          <div className="ml-auto sm:ml-0">
            <ThemeToggle />
          </div>
          <button
            type="button"
            onClick={logout}
            aria-label="Log out"
            className="grid size-9 place-items-center rounded-md text-muted-foreground transition-all duration-200 hover:bg-muted hover:text-foreground lg:hidden"
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div key={pathname} className="page-enter mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
