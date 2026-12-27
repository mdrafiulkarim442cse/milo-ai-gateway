import { cn } from "@/lib/utils";

/** Consistent dashboard/docs page heading: mono eyebrow, tight title, muted lede. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        <p className="eyebrow flex items-center gap-2 text-primary">
          <span className="inline-block size-1.5 rounded-full bg-primary" aria-hidden />
          {eyebrow}
        </p>
        <h1 className="mt-2 text-[28px] font-bold leading-tight tracking-tight sm:text-[32px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Friendly empty state for tables and panels. */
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
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-5" />
      </span>
      <p className="mt-4 font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Inline error banner shared by dashboard pages. */
export function ErrorBanner({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-lg border border-red-500/35 bg-red-500/[0.08] px-4 py-3 text-sm text-red-600 dark:text-red-400">
      {message}
    </p>
  );
}
