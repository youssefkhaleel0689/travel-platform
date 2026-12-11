# Design system

The design system as built in `frontend/`. Live reference: **/en/ui** (development only; it returns 404 in production builds). Check /ar/ui for RTL.

## Identity

- The site is called **Safarny** (always in Latin letters, in every language).
- Dark, Apple-style: black and white, with red as the only accent. Only the logo image is green; it is never used as a UI colour.
- Dark is the default theme. `next-themes` sets the `dark` class on `<html>` (`defaultTheme="dark"`, `enableSystem={false}`, see `src/components/providers.tsx`).
- Light tokens exist in `:root`; the theme switch in TopNav (`theme-toggle.tsx`) moves between them.

## Logo

Files in `public/brand/` (transparent PNG, do not edit):

| File | Content | Use |
|---|---|---|
| `safarny-logo-light.png` / `safarny-logo-dark.png` | Mark and wordmark, 192px tall | TopNav from `sm` up (32px tall), Footer (40px tall) |
| `safarny-mark-light.png` / `safarny-mark-dark.png` | Mark only, 256px tall | TopNav below `sm` (32px), site icon (`src/app/icon.png`) |

- Render with `next/image` and the rendered `width`/`height`, `alt="Safarny"`, `preload` in TopNav.
- The `-light` file is for the light theme and the `-dark` file for the dark theme. Render both and switch them with the theme class (`dark:hidden` on the light one, `hidden dark:block` on the dark one), never with JavaScript, so there is no hydration mismatch and no flash.

## Colour tokens

Defined in `src/app/globals.css`: light values in `:root`, dark values in `.dark`, mapped to Tailwind colours in `@theme inline`. Each token has a matching `-foreground` token where it is a surface (for example `card-foreground`, `brand-foreground`).

| Token | Dark (default) | Light | Use |
|---|---|---|---|
| `background` | `#000000` | `#ffffff` | Page background |
| `foreground` | `#fafafa` | `#0a0a0a` | Body text |
| `card` | `#161616` | `#ffffff` | Cards |
| `popover` | `#1f1f1f` | `#ffffff` | Menus, dialogs, tooltips, toasts |
| `primary` | `#fafafa` | `#0a0a0a` | Default button (white on black in dark) |
| `secondary` | `#1f1f1f` | `#f4f4f5` | Secondary buttons and surfaces |
| `muted` | `#1f1f1f` | `#f4f4f5` | Subtle backgrounds, skeletons |
| `muted-foreground` | `#a1a1aa` | `#52525b` | Secondary text, inactive icons |
| `accent` | `#262626` | `#f4f4f5` | Hover and focus backgrounds in menus |
| `border` | `#262626` | `#e4e4e7` | Borders and separators |
| `input` | `#6b6b73` | `#8a8a93` | Form control borders |
| `ring` | `#fafafa` | `#0a0a0a` | Focus rings |
| `brand` | `#f0444f` | `#c8102e` | The red accent |
| `brand-foreground` | `#0a0a0a` | `#ffffff` | Text on `brand` |
| `success` | `#4cc38a` | `#15803d` | Confirmed, success states |
| `warning` | `#f0b44c` | `#a16207` | Pending, warnings |
| `info` | `#86b8dd` | `#1e5a85` | Informational states |
| `destructive` | `#f0444f` | `#c8102e` | Errors, destructive actions (same as `brand`) |
| `seat-available` | `#262626` | `#ffffff` | Seat map: free seat |
| `seat-taken` | `#3f3f46` | `#d4d4d8` | Seat map: taken seat |
| `seat-selected` | `#f0444f` | `#c8102e` | Seat map: selected seat |

Also defined: `chart-1` to `chart-5` (charts), `sidebar-*` (used by SideNav), and `--radius: 0.625rem` with `radius-sm` to `radius-4xl` derived from it.

Rules:

- Use token classes only (`bg-brand`, `text-muted-foreground`, `border-border`). Never hex values or Tailwind palette colours (`bg-red-500`, `text-gray-400`) in components.
- Red marks at most one or two things per screen: the active nav item, the payment button, the selected cabin or seat.
- `destructive` is the same red as `brand`, so an error is never shown by colour alone: always add an icon and words.

## Typography

- Font stack (`--font-app`, used by `font-sans`): `-apple-system`, `BlinkMacSystemFont`, SF Pro Display / SF Pro Text (Apple devices), then Inter, then Noto Sans Arabic for Arabic glyphs, then Helvetica Neue, Arial. Inter, Noto Sans Arabic and Geist Mono are loaded with `next/font/google` in `src/app/[locale]/layout.tsx`.
- `font-mono` is Geist Mono. Use it for data: times, airport codes, flight numbers, prices, seats, booking references. Inside Arabic pages put that data in an element with `dir="ltr"` so it does not reorder:
  ```tsx
  <span dir="ltr" className="font-mono">CAI 08:40 → RUH 11:55</span>
  ```
- Arabic base size is scaled in `globals.css` with `html:lang(ar) { font-size: 109.375%; }`. Every `rem` size (text, spacing, icons, the 64px TopNav) is about 9% larger on Arabic pages.

## Buttons

`src/components/ui/button.tsx`: `variant`, `size` and `shape` props.

| Variant | Use |
|---|---|
| `default` | The main action. One per view. |
| `brand` | Payment only (Pay, Confirm and pay). |
| `outline` | Secondary actions next to a main action. |
| `secondary` | Lower-emphasis actions on cards and toolbars. |
| `ghost` | Icon buttons, toolbar and menu triggers. |
| `destructive` | Cancel booking, delete. Always behind an `AlertDialog` confirmation. |
| `link` | Inline text actions. |

| Size | Height |
|---|---|
| `xs` | 24px |
| `sm` | 28px |
| `default` | 40px |
| `lg` | 48px |
| `icon-xs` / `icon-sm` / `icon` / `icon-lg` | 24 / 28 / 32 / 36px square |

- `shape="pill"` (`rounded-full`) for Apple-style main calls to action, for example `<Button variant="brand" size="lg" shape="pill">`.
- Icons inside a button use `data-icon="inline-start"` or `"inline-end"` for correct padding.
- Icon buttons (32px) are shorter than the 40px default button; size them up when they sit next to text buttons.

## Components

All in `src/components/ui` (shadcn/ui, style `radix-nova`, `rtl: true`). Do not edit these files to style one screen; pass `className` instead.

| File | Purpose | Requirement |
|---|---|---|
| `alert-dialog.tsx` | Confirmation before a destructive or irreversible action | GEN-03 |
| `badge.tsx` | Status labels | GEN-11 (see below) |
| `../common/booking-status-badge.tsx` | Booking state badge, translated (`BookingStatusBadge`) | GEN-11 (see below) |
| `../common/confirm-dialog.tsx` | Confirmation that waits for the action (`ConfirmDialog`) | GEN-03 (see below) |
| `button.tsx` | Buttons (see above) | |
| `card.tsx` | Card with header, content, footer | |
| `checkbox.tsx` | Checkbox | |
| `dialog.tsx` | Modal dialog for forms and details | |
| `direction.tsx` | `DirectionProvider` and `useDirection` for RTL (wired in Providers) | RTL |
| `dropdown-menu.tsx` | Menus (LocaleSwitcher uses it) | |
| `empty.tsx` | Empty state: icon, title, description, action | GEN-04 |
| `field.tsx` | Form field: label, control, description, error message. `FieldError` adds the warning icon itself; pass only the words | GEN-02 |
| `input.tsx`, `textarea.tsx`, `select.tsx`, `label.tsx` | Form controls | GEN-02 |
| `pagination.tsx` | Page links. The backend pages lists at a fixed 10 items | GEN-05 |
| `separator.tsx` | Horizontal or vertical rule | |
| `skeleton.tsx` | Loading placeholders, also as `<Suspense>` fallbacks | GEN-16 |
| `sonner.tsx` | Toasts (`toast.success`, `toast.error`, `toast`); `<Toaster>` is already in Providers | GEN-16 |
| `tooltip.tsx` | Tooltips; `TooltipProvider` is already in Providers | |

Confirmations (GEN-03): use `<ConfirmDialog>` from `@/components/common/confirm-dialog` for every destructive or irreversible action. It keeps the dialog open and disables both buttons until `onConfirm` finishes, closes on success and stays open on failure. `onConfirm` must show its own error (for example `toast.error`) before it throws or rejects. Pass `trigger` for a button, or `open` and `onOpenChange` (controlled mode) to open it from a menu item. Do not build confirmations from `AlertDialog` by hand.

Booking states (GEN-11): render `<BookingStatusBadge status={...} />` from `@/components/common/booking-status-badge`. It draws an outline badge with a dot and the translated label (`BookingStatus` namespace in `messages/*.json`) and sets `data-status`. Never build status badges by hand. Status strings from the API are plain `string`: narrow them with `isBookingStatus` from `@/lib/booking-status` before passing them in. That file mirrors the backend enum and must stay in sync with it. The colours, for reference:

| State | Class |
|---|---|
| `PENDING_PAYMENT` | `text-warning` |
| `CONFIRMED` | `text-success` |
| `COMPLETED` | `text-info` |
| `CANCELLED` | `text-destructive` |
| `EXPIRED` | `text-muted-foreground` |

## App shell

- Pages inside the `src/app/[locale]/(site)/` route group get the shell from `(site)/layout.tsx`: `SideNav`, `TopNav`, `<main>` and `Footer` (`src/components/layout/`). The group does not appear in URLs.
- `<main>` has `pt-16` (TopNav height) and no side offset: pages are full width at every size. The footer has `pb-28 md:pb-0` (mobile bottom bar).
- TopNav: fixed 64px header with the Safarny logo, the main links (md and up), the notification bell and account menu, the language menu, the theme switch and the full-screen menu (GSAP).
  - The main links are `getNavItems(role, "side")` in a row: icon and label from `lg`, icon only from `md` to `lg` (label as tooltip and `aria-label`). The active page (the most specific match only) gets a `bg-accent` pill. If they do not fit, the row scrolls inside the bar; the full menu still lists everything (`getNavItems(role, "menu")`).
- SideNav: the bottom tab bar on phones (below `md`), with the same items; hidden from `md` up.
- Footer: the Safarny logo, link groups, copyright, currency, language.
- Links come only from `src/lib/navigation.ts`: `mainNav` (`roles`, `inSideNav`), `getNavItems(role, "side" | "menu")`, `footerNav`, `isNavItemActive`. Never hard-code navigation links in components.
- The role is `"GUEST"` everywhere until auth is wired. Taher (C2) owns the admin and moderator entries and the route guards.
- Placeholder pages to be replaced by their owners: `flights` (Khaled, A1), `hotels` (Youssef, B2), `itineraries` (Abdelrahman, D1), `blog` (Fares, D2).

## RTL and i18n

- Locales: `en`, `ar` (RTL), `de`. Every URL has a locale prefix (`/en`, `/ar`, `/de`); `src/proxy.ts` (next-intl middleware) redirects paths without one.
- No hard-coded UI text. Add strings to `messages/en.json`, `messages/ar.json` and `messages/de.json` with the same keys. `en.json` is the source of the types (`src/global.d.ts`), so a missing or misspelled key fails `tsc`.
- Logical classes only: `ms-`/`me-`, `ps-`/`pe-`, `start-`/`end-`, `text-start`/`text-end`, `border-s`/`border-e`. Never `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`.
- Mixed-direction user content (an English hotel name on an Arabic page) goes in `<bdi>` or an element with `dir="auto"`.
- Directional icons (arrows, chevrons) get `rtl:rotate-180`.
- Backend errors carry a `code` (for example `VALIDATION_FAILED`, `UNAUTHENTICATED`). Translate by code; never show the raw backend `message` on Arabic or German pages.
- Use `Link`, `redirect`, `useRouter`, `usePathname` from `@/i18n/navigation`, never from `next/link` or `next/navigation`. `notFound` still comes from `next/navigation`.

## Motion

- GSAP only for the TopNav menu and future scroll stories. CSS transitions everywhere else.
- Always respect `prefers-reduced-motion`: add `motion-reduce:transition-none` to transitions, and give GSAP code a reduced-motion path (TopNav uses a 0.2s fade).

## Banned

- Purple, blue or orange accents.
- Gradients on text or buttons.
- Glass effects (blur, translucent layers) anywhere except SideNav.
- Emoji as icons. Use `lucide-react`.
- Icons inside coloured circles.
- Cards with a coloured left (start) border.
- A second component library (MUI, Chakra, Mantine...).
- Hex values in components.
