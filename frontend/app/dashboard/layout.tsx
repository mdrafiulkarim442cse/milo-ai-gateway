"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, BookOpen, Boxes, KeyRound, LayoutDashboard, LogOut, Shield } from "lucide-react";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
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
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="border-b border-border bg-card lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between p-5">
          <Link href="/" className="flex items-center gap-3 font-semibold">
            <span className="grid size-9 place-items-center rounded-lg bg-emerald-500 font-black text-zinc-950">M</span>
            MILO
          </Link>
          <ThemeToggle />
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-4 lg:flex-col lg:overflow-visible">
          {nav.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex shrink-0 items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
                pathname === link.href && "bg-muted text-foreground"
              )}
            >
              <link.icon className="size-4" /> {link.label}
            </Link>
          ))}
        </nav>
        <div className="hidden border-t border-border p-5 lg:block">
          <p className="truncate text-sm font-medium">{user?.full_name || user?.email || "Loading…"}</p>
          <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
          <Button
            variant="ghost"
            className="mt-3 w-full justify-start"
            onClick={async () => {
              await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
              router.push("/login");
            }}
          >
            <LogOut /> Log out
          </Button>
        </div>
      </aside>
      <main className="min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
