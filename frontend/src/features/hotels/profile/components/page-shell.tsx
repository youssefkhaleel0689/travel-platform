// Layout pieces shared by the hotel profile pages (a copy of the flight pages' shell, so all
// pages line up: 1200px container, the same header type scale).

import { cn } from "@/lib/utils";

/** Page body inside the shell's <main>: 1200px wide, 24px side gutter. */
export function PageContainer({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-[1200px] flex-col gap-10 px-6 py-12 md:py-16",
        className,
      )}
      {...props}
    />
  );
}

type PageHeaderProps = {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Shown after the title on desktop, under it on mobile (badges, secondary links). */
  actions?: React.ReactNode;
};

/** Eyebrow label (12px uppercase), page title and an optional description. */
export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <div className="flex flex-col gap-3">
        {eyebrow ? (
          <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">{title}</h1>
        {description ? (
          <p className="max-w-2xl text-muted-foreground md:text-lg">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}

/** Small uppercase label above a value. */
export function DataLabel({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase",
        className,
      )}
      {...props}
    />
  );
}
