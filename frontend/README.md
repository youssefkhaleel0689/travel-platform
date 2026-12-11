# Travel Platform frontend

Next.js 16 frontend of the Travel Planning & Booking Platform (GIU Software Project I).

- Design system: [DESIGN.md](DESIGN.md)
- Rules for Claude Code sessions: [CLAUDE.md](CLAUDE.md)

## Requirements

- Node.js 20 or newer (`package.json` sets no `engines`; developed with Node 24).
- The backend running on http://localhost:3000 (see `../backend`).

## Setup

```bash
cd frontend
npm install
npm run dev
```

The app runs on http://localhost:3001; `/` redirects to `/en`, `/ar` or `/de` based on the browser language (English by default). The backend's default CORS origin is `http://localhost:3001`, so keep this port.
The hotel search map (Mapbox) needs a public token. Create `frontend/.env.local` (git ignores it) with one line, `NEXT_PUBLIC_MAPBOX_TOKEN=<your pk. token>`, then restart `npm run dev`. Without it the page still works and the map shows "Map unavailable". Ask Youssef for the team's token instead of creating a new account.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3001 |
| `npm run build` | Production build |
| `npm run start` | Serve the production build on port 3001 |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type check |
| `npx next typegen` | Regenerate route types (after moving route folders) |

Run `npx tsc --noEmit`, `npm run lint` and `npm run build` before every commit.

## Stack

| Package | Version |
|---|---|
| Next.js (App Router, Turbopack, Cache Components) | 16.5.0 |
| React | 19.3.1 |
| Tailwind CSS | 4.3.3 |
| shadcn/ui (style `radix-nova`, Radix UI, Lucide icons) | shadcn 4.24.1, radix-ui 1.8.2, lucide-react 1.88.0 |
| next-intl | 4.16.3 |
| next-themes | 0.4.6 |
| GSAP | 3.15.1 |
| Sonner (toasts) | 2.0.8 |
| TypeScript | 5 |

## Folder structure

```
src/
  app/
    globals.css            design tokens (see DESIGN.md)
    [locale]/
      layout.tsx           root layout: fonts, lang/dir, providers
      (site)/              app shell: TopNav, SideNav, Footer
        layout.tsx
        page.tsx           home
        flights/  hotels/  itineraries/  blog/   placeholder pages
      ui/                  component showcase (development only)
  components/
    ui/                    shadcn/ui components
    layout/                TopNav, SideNav, Footer, LocaleSwitcher
    providers.tsx          theme, direction, tooltips, toasts
  i18n/                    next-intl routing, request config, navigation
  lib/
    navigation.ts          nav links by role, footer links
    site.ts                site constants
    utils.ts               cn()
  proxy.ts                 locale redirects (next-intl middleware)
  global.d.ts              typed message keys and locales
messages/                  en.json, ar.json, de.json
```

## Languages

- English (`/en`), Arabic (`/ar`, right to left), German (`/de`).
- Strings live in `messages/*.json`. `en.json` defines the types, so every key must exist in all three files.

## License note

GSAP is used under GSAP's "Standard 'no charge' license" (https://gsap.com/standard-license). It is free, including for commercial use, but it is not MIT.

3D model credits (all from Sketchfab, all modified; shown in the flight cabin explorer and at the end of the home page's film):

- "Qatar Airways 380" by 50HAM (https://sketchfab.com/3d-models/qatar-airways-380-006924d0c082403a85d71e133783c299), CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/), modified (livery changed, logos removed, compressed). `public/models/cabin-plane.glb`.
- "Seat" by shah_max (https://sketchfab.com/3d-models/seat-8336f7cd7d1d438182d349e8e7bdb085), CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/), modified (compressed). `public/models/seat-economy.glb`.
- "Airplane chair" by Yulia_19033 (https://sketchfab.com/3d-models/airplane-chair-7accf751187d4a92a4c5b7de92746314), CC BY-SA 4.0 (http://creativecommons.org/licenses/by-sa/4.0/), modified (decimated, compressed). `public/models/seat-premium.glb`; the modified file stays under CC BY-SA 4.0.
- "Boeing 737-800 Cockpit" by hakai315 (https://sketchfab.com/3d-models/boeing-737-800-cockpit-d463256f98654b36af019d2d88bd5bbe), CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/), modified (compressed). `public/models/cockpit.glb`.

The cloud sprite (`public/landing/cloud.png`) is our own.
