import Link from "next/link";
import { cn } from "@/lib/utils";

/** MILO mark: a plain geometric "M" in a near-black square. No decoration. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn("logo-mark grid size-7 shrink-0 place-items-center rounded-md bg-foreground text-background", className)}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19V5l8 9 8-9v14" />
      </svg>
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
    <Link href={href} className={cn("flex items-center gap-2.5 rounded-md", className)} aria-label="MILO AI Gateway home">
      <LogoMark />
      <span className="flex items-baseline gap-2 leading-none">
        <span className="text-[15px] font-semibold tracking-tight">MILO</span>
        <span className="hidden text-[13px] text-muted-foreground sm:inline">{sub ?? "AI Gateway"}</span>
      </span>
    </Link>
  );
}
