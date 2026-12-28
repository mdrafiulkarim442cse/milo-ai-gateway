import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/** Dashboard page heading: title, one-line description, actions right. */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("reveal flex flex-wrap items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="pop-in flex flex-col items-center px-6 py-10 text-center">
      <span className="grid size-11 place-items-center rounded-full border border-border bg-muted text-muted-foreground transition-transform duration-500 hover:rotate-6 hover:scale-110">
        <Icon className="size-[18px]" />
      </span>
      <p className="mt-3 text-base font-medium">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <p role="alert" className="toast-in flex items-start gap-2.5 rounded-md border border-danger/30 bg-danger-bg px-3.5 py-3 text-sm text-danger">
      <AlertCircle className="mt-px size-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </p>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton rounded-md", className)} />;
}
