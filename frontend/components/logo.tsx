import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * MILO brand mark (v2): an orbit ring around a bold geometric "M" —
 * every model orbiting one gateway, with a single amber satellite node
 * on the ring marking the live route. Ink-green tile, emerald ring,
 * paper-white monogram. Used in header, sidebar, auth, docs and footer.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "logo-mark relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-[10px] text-white shadow-[0_8px_20px_-8px_hsl(var(--primary)/.7)] ring-1 ring-white/15",
        className
      )}
      style={{
        background:
          "radial-gradient(120% 120% at 18% 8%, hsl(158 72% 26%) 0%, hsl(166 76% 13%) 52%, hsl(172 82% 8%) 100%)",
      }}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* orbit ring, broken at the satellite */}
        <path
          d="M17.9 5.1A9.4 9.4 0 1 0 20.6 9.2"
          stroke="hsl(152 76% 58%)"
          strokeWidth="1.7"
          opacity="0.95"
        />
        {/* geometric M monogram */}
        <path d="M7.2 16.6V9.4l4.8 4.4 4.8-4.4v7.2" stroke="currentColor" strokeWidth="2.15" />
      </svg>
      {/* amber satellite node on the orbit */}
      <span className="absolute right-[3.5px] top-[4.5px] size-[5px] rounded-full bg-amber-300 shadow-[0_0_7px_2px_rgba(252,211,77,.8)]" />
    </span>
  );
}

export function Logo({
  href = "/",
  sub,
  className,
}: {
  href?: string;
  sub?: string;
  className?: string;
  dark?: boolean;
}) {
  return (
    <Link href={href} className={cn("group flex items-center gap-2.5 rounded-md", className)} aria-label="MILO AI Gateway home">
      <LogoMark />
      <span className="flex items-baseline gap-2 leading-none">
        <span className="text-[16px] font-extrabold tracking-[0.18em]">
          MIL<span className="text-primary">O</span>
        </span>
        <span className="hidden items-center gap-2 text-[13px] font-medium text-muted-foreground sm:flex">
          <span className="size-1 rounded-full bg-amber-400" aria-hidden />
          {sub ?? "AI Gateway"}
        </span>
      </span>
    </Link>
  );
}

/** Site credit, shown in landing/auth/dashboard/docs footers. */
export function CreditLine({ className }: { className?: string }) {
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      Development and Design by{" "}
      <span className="font-semibold text-foreground/80">Md. Rafiul Karim</span>
    </p>
  );
}
