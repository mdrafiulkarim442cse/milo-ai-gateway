import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * MILO brand mark: an "M" whose centre vertex drops into a gateway node —
 * many models routing through one point. Deep-green tile, paper-white stroke,
 * one signal dot. Used in header, sidebar, auth, docs and footer.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "logo-mark relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-[9px] text-white shadow-[0_6px_16px_-6px_hsl(var(--primary)/.65)] ring-1 ring-black/10",
        className
      )}
      style={{ background: "linear-gradient(140deg, hsl(160 84% 30%), hsl(168 78% 16%))" }}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="size-[19px]" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3.5 19.5v-14l8.5 8.2 8.5-8.2v14" />
      </svg>
      <span className="absolute bottom-[5px] left-1/2 size-[5px] -translate-x-1/2 rounded-full bg-emerald-300 shadow-[0_0_6px_2px_rgba(110,231,183,.75)]" />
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
        <span className="text-[16px] font-bold tracking-[0.14em]">MILO</span>
        <span className="hidden text-[13px] font-medium text-muted-foreground sm:inline">{sub ?? "AI Gateway"}</span>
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
