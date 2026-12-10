@AGENTS.md

Read DESIGN.md before writing UI.

# Rules for Claude Code sessions

## Setup

- Open Claude Code from the `frontend/` folder, so this file and `.mcp.json` (the shadcn MCP server) load.
- Use the shadcn MCP to find components and examples instead of writing them from memory.
- Add components with `npx shadcn@latest add <name>`. Never pass `--overwrite`; if the CLI asks to overwrite a file, answer no and tell the user.

## Scope

- Only edit files in your own feature: `src/app/[locale]/(site)/<your route>/` and `src/features/<your feature>/` (create the folder when you need it).
- Ask the owner before changing `src/components/ui`, `src/components/layout`, `src/lib/navigation.ts`, `src/app/globals.css` or the structure of `messages/*.json`. Adding your own keys to all three message files is fine.
- Never touch `../backend`.

## Cache Components

`cacheComponents: true` is on (`next.config.ts`).

- Data is dynamic by default. Wrap uncached server data and anything that reads cookies or headers in `<Suspense>` with a `Skeleton` fallback.
- Never call `new Date()` or `Date.now()` in a prerendered Server Component; the prerender fails. See `src/lib/site.ts`.
- Every page under `src/app/[locale]` is prerendered per locale (`generateStaticParams` in `src/app/[locale]/layout.tsx`).
- Shell and other shared components read the path only through `WithPathname` (`src/components/layout/with-pathname.tsx`) or a small leaf inside `<Suspense>`, never with `usePathname()` directly in a component that wraps the whole page. Pages never use `export const instant = false` to work around it.
- Read `node_modules/next/dist/docs/` for any Next.js API you are unsure of (see AGENTS.md).

## API

- Backend: `http://localhost:3000`, all routes under `/api`. Frontend: `http://localhost:3001` (the backend's default CORS origin).
- Auth uses httpOnly cookies: send every request with `credentials: "include"`. Never store tokens in `localStorage` or `sessionStorage`.
- Endpoints and schemas: `../docs/api/openapi.yaml`. Errors carry a `code`; translate by code.
- Lists come in pages of 10 (fixed by the backend).
- If an endpoint you need is missing, stop and tell the user. Do not invent one or mock it silently.

## Quality gate

Before every commit, all three must pass:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

- No `any`.
- Do not install packages, commit or push without the user's approval.

## Known issues

- The dev-only console warning "Encountered a script tag while rendering React component" comes from next-themes' anti-flash script. It is harmless; do not "fix" it.
- After moving or renaming route folders, `tsc` can report errors in `.next/types` or `.next/dev/types` for files that no longer exist. Run `npx next typegen`.
- Windows PowerShell treats `[` `]` as wildcards: read paths like `src/app/[locale]/...` with `Get-Content -LiteralPath`, and stage them with `git add` on a parent folder.

## AI policy

Log every significant Claude use in `../AI_PROMPTS.txt`. Append at the end in the existing format (Date, Student, Tool, Related Requirement, Prompt, How the output was used, then the separator line). Never edit or overwrite other entries.
