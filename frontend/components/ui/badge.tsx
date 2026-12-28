import * as React from "react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "success" | "danger" | "warning" | "info";

const tones: Record<Tone, string> = {
  neutral: "border-border bg-muted text-muted-foreground",
  success: "border-success/25 bg-success-bg text-success",
  danger: "border-danger/25 bg-danger-bg text-danger",
  warning: "border-warning/30 bg-warning-bg text-warning",
  info: "border-primary/25 bg-primary/10 text-primary",
};

export function Badge({
  className,
  tone = "neutral",
  dot = false,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone; dot?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-px text-xs font-medium transition-transform duration-300 hover:scale-105",
        tones[tone],
        className
      )}
      {...props}
    >
      {dot && <span className="live-dot size-1.5 rounded-full bg-current" aria-hidden />}
      {props.children}
    </span>
  );
}
