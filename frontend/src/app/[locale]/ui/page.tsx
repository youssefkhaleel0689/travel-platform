// Developer-only UI showcase: every shared component in our tokens, in dark mode and in RTL.
// It returns 404 in production builds, so it never ships to users.
// Hard-coded English text is allowed ONLY here; real pages must use next-intl messages.

import { notFound } from "next/navigation";
import { InboxIcon, PlaneIcon, PlusIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { OverlaysDemo, ToastDemo } from "./showcase-client";

const buttonVariantNames = [
  "default",
  "brand",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "link",
] as const;

const buttonSizeNames = ["sm", "default", "lg"] as const;

const bookingStatuses = [
  { status: "PENDING_PAYMENT", className: "text-warning" },
  { status: "CONFIRMED", className: "text-success" },
  { status: "COMPLETED", className: "text-info" },
  { status: "CANCELLED", className: "text-destructive" },
  { status: "EXPIRED", className: "text-muted-foreground" },
] as const;

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="text-sm font-medium text-muted-foreground">{children}</h3>;
}

export default function UiShowcasePage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <main className="flex-1 bg-background text-start text-foreground">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-16 px-6 py-16">
        <header className="flex flex-col gap-2">
          <p className="text-sm font-medium text-brand">Developer only</p>
          <h1 className="text-4xl font-semibold tracking-tight">UI showcase</h1>
          <p className="text-muted-foreground">
            Every shared component in our tokens. Open /ar/ui to check RTL.
          </p>
        </header>

        {/* 1. Buttons */}
        <Section title="Buttons" description="Every variant in sizes sm, default and lg.">
          <div className="flex flex-col gap-6">
            {buttonSizeNames.map((size) => (
              <div key={size} className="flex flex-col gap-3">
                <SubHeading>size=&quot;{size}&quot;</SubHeading>
                <div className="flex flex-wrap items-center gap-3">
                  {buttonVariantNames.map((variant) => (
                    <Button key={variant} variant={variant} size={size}>
                      {variant}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex flex-col gap-3">
              <SubHeading>shape=&quot;pill&quot;, size=&quot;lg&quot;</SubHeading>
              <div className="flex flex-wrap items-center gap-3">
                <Button shape="pill" size="lg">
                  Search flights
                </Button>
                <Button variant="brand" shape="pill" size="lg">
                  Pay $424.00
                </Button>
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <SubHeading>Disabled, icon and icon button</SubHeading>
              <div className="flex flex-wrap items-center gap-3">
                <Button disabled>Disabled</Button>
                <Button variant="outline">
                  <PlaneIcon data-icon="inline-start" />
                  Book flight
                </Button>
                <Button size="icon" aria-label="Add passenger">
                  <PlusIcon />
                </Button>
              </div>
            </div>
          </div>
        </Section>

        <Separator />

        {/* 2. Form fields */}
        <Section title="Form fields" description="Field with label, description and error.">
          <FieldGroup className="max-w-md">
            <Field>
              <FieldLabel htmlFor="showcase-email">Email</FieldLabel>
              <Input id="showcase-email" type="email" placeholder="name@example.com" />
              <FieldDescription>We send your e-ticket to this address.</FieldDescription>
            </Field>
            <Field data-invalid="true">
              <FieldLabel htmlFor="showcase-passport">Passport number</FieldLabel>
              <Input
                id="showcase-passport"
                defaultValue="A12"
                aria-invalid="true"
                aria-describedby="showcase-passport-error"
              />
              <FieldError id="showcase-passport-error">
                Passport number must be 6 to 9 characters.
              </FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="showcase-notes">Special requests</FieldLabel>
              <Textarea id="showcase-notes" placeholder="Wheelchair assistance, meal preference…" />
            </Field>
            <Field>
              <FieldLabel htmlFor="showcase-cabin">Cabin class</FieldLabel>
              <Select defaultValue="economy">
                <SelectTrigger id="showcase-cabin" className="w-full">
                  <SelectValue placeholder="Choose a cabin" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="economy">Economy</SelectItem>
                  <SelectItem value="business">Business</SelectItem>
                  <SelectItem value="first">First</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field orientation="horizontal">
              <Checkbox id="showcase-terms" />
              <FieldLabel htmlFor="showcase-terms">I accept the fare rules and terms</FieldLabel>
            </Field>
          </FieldGroup>
        </Section>

        <Separator />

        {/* 3. Status badges */}
        <Section title="Status badges" description="Booking states as outline badges.">
          <div className="flex flex-wrap items-center gap-3">
            {bookingStatuses.map(({ status, className }) => (
              <Badge key={status} variant="outline" className={className}>
                {status}
              </Badge>
            ))}
          </div>
        </Section>

        <Separator />

        {/* 4. Feedback */}
        <Section title="Feedback" description="Skeletons, empty state and toasts.">
          <div className="grid gap-8 md:grid-cols-2">
            <div className="flex flex-col gap-3">
              <SubHeading>Skeleton lines</SubHeading>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
            </div>
            <div className="flex flex-col gap-3">
              <SubHeading>Card skeleton</SubHeading>
              <Card>
                <CardHeader>
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-4 w-1/3" />
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-4/5" />
                </CardContent>
                <CardFooter>
                  <Skeleton className="h-10 w-28 rounded-lg" />
                </CardFooter>
              </Card>
            </div>
          </div>
          <Empty className="border border-border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <InboxIcon />
              </EmptyMedia>
              <EmptyTitle>No bookings yet</EmptyTitle>
              <EmptyDescription>
                When you book a flight it appears here with its status and e-ticket.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="brand">Search flights</Button>
            </EmptyContent>
          </Empty>
          <div className="flex flex-col gap-3">
            <SubHeading>Toasts</SubHeading>
            <ToastDemo />
          </div>
        </Section>

        <Separator />

        {/* 5. Overlays */}
        <Section
          title="Overlays"
          description="Dialog, alert dialog, dropdown menu and tooltip."
        >
          <OverlaysDemo />
        </Section>

        <Separator />

        {/* 6. Navigation */}
        <Section title="Navigation" description="Pagination (page 2 of 5), card and separator.">
          <Pagination className="justify-start">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious href="#" />
              </PaginationItem>
              <PaginationItem>
                <PaginationLink href="#">1</PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationLink href="#" isActive>
                  2
                </PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationLink href="#">3</PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
              <PaginationItem>
                <PaginationLink href="#">5</PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationNext href="#" />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle>Cairo → Riyadh</CardTitle>
              <CardDescription>Fri, 12 Dec · 1 adult · Economy</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4 font-mono text-sm">
                <span>CAI 08:40</span>
                <span className="text-muted-foreground">3h 15m</span>
                <span>RUH 11:55</span>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Total</span>
                <span className="text-lg font-semibold">$424.00</span>
              </div>
            </CardContent>
            <CardFooter className="gap-3">
              <Button variant="brand" className="flex-1">
                Pay now
              </Button>
              <Button variant="outline">Details</Button>
            </CardFooter>
          </Card>
        </Section>

        <Separator />

        {/* 7. Typography */}
        <Section title="Typography" description="font-sans stack, Arabic, German and font-mono.">
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <SubHeading>font-sans</SubHeading>
              <p className="font-sans text-lg">
                The quick brown fox jumps over the lazy dog. 0123456789
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <SubHeading>Arabic</SubHeading>
              <p lang="ar" dir="rtl" className="font-sans text-lg">
                احجز رحلتك القادمة بأسعار واضحة ودعم على مدار الساعة.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <SubHeading>German</SubHeading>
              <p lang="de" className="font-sans text-lg">
                Günstige Flüge für Ihre nächste Reise: schnell, übersichtlich und zuverlässig.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <SubHeading>font-mono</SubHeading>
              <p dir="ltr" className="font-mono text-lg whitespace-pre">
                {"CAI 08:40 → RUH 11:55  $424.00"}
              </p>
            </div>
          </div>
        </Section>
      </div>
    </main>
  );
}
