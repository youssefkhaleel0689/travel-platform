"use client";

// Reads the pathname for one small piece of the app shell, inside its own <Suspense>.
//
// With Cache Components, usePathname() suspends while prerendering a route whose dynamic
// param is not known at build time (e.g. /flights/[flightId]). Called directly in the shell,
// it blocked the whole layout and left those routes with an empty static shell. Here the read
// is pushed down to the leaf that needs it, as the Next.js docs recommend
// (node_modules/next/dist/docs/messages/blocking-prerender-client-hook.md, "Push the hook
// read down to the leaf"): only that leaf falls back, the rest of the shell prerenders.
//
// The fallback is the same element rendered with `pathname` null (no active state), so it has
// the same size and markup: no layout shift. On routes known at build time the pathname
// resolves during prerendering and the real state is in the static HTML. Our Proxy
// (next-intl, localePrefix "always") never rewrites a prefixed path, so the server and browser
// pathnames agree and there is no hydration mismatch to defer around.

import { Suspense, type ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";

type RenderWithPathname = (pathname: string | null) => ReactNode;

/** Renders `children(pathname)`, or `children(null)` until the pathname is known. */
export function WithPathname({ children }: { children: RenderWithPathname }) {
  return (
    <Suspense fallback={children(null)}>
      <PathnameReader render={children} />
    </Suspense>
  );
}

function PathnameReader({ render }: { render: RenderWithPathname }) {
  const pathname = usePathname();
  return render(pathname);
}
