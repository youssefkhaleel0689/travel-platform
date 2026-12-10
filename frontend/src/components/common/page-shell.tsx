// Layout pieces shared by every traveller page (flights, hotels, ...), so the pages line up: the
// same container width as the app shell (1200px), the same header type scale.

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

type SectionHeadingProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Rendered at the end of the heading row, e.g. a count or a link. */
  aside?: React.ReactNode;
  className?: string;
};

/** h2 of a page section, with an optional description and end-aligned aside. */
export function SectionHeading({ title, description, aside, className }: SectionHeadingProps) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-2", className)}>
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {aside}
    </div>
  );
}

/** Small uppercase label above a value, as on a boarding pass. */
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
