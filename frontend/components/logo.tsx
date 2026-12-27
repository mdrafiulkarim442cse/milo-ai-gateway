import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * MILO mark: three route nodes feeding one gateway node — the product in one glyph.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative grid size-9 shrink-0 place-items-center rounded-[10px] bg-ink text-ink-foreground shadow-card ring-1 ring-white/10",
        className
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M4 5.5h5.2a3.3 3.3 0 0 1 3.3 3.3v.4" className="text-primary" stroke="hsl(var(--primary))" />
        <path d="M4 12h8.5" stroke="hsl(var(--primary))" />
        <path d="M4 18.5h5.2a3.3 3.3 0 0 0 3.3-3.3v-.4" stroke="hsl(var(--primary))" />
        <circle cx="4" cy="5.5" r="1.15" fill="currentColor" stroke="none" />
        <circle cx="4" cy="12" r="1.15" fill="currentColor" stroke="none" />
        <circle cx="4" cy="18.5" r="1.15" fill="currentColor" stroke="none" />
        <circle cx="17.5" cy="12" r="2.6" fill="hsl(var(--primary))" stroke="none" />
        <path d="M12.5 12h2.4" stroke="hsl(var(--primary))" />
      </svg>
    </span>
  );
}

export function Logo({
  href = "/",
  sub,
  className,
  dark = false,
}: {
  href?: string;
  sub?: string;
  className?: string;
  dark?: boolean;
}) {
  return (
    <Link href={href} className={cn("group flex items-center gap-3", className)}>
      <LogoMark />
      <span className="leading-none">
        <span className={cn("block text-[17px] font-bold tracking-[0.08em]", dark && "text-ink-foreground")}>
          MILO
        </span>
        <span className={cn("eyebrow mt-1 block text-[9px] text-muted-foreground", dark && "text-white/50")}>
          {sub ?? "AI Gateway"}
        </span>
      </span>
    </Link>
  );
}
