import { Footer } from "@/components/layout/footer";
import { PasswordChangeGate } from "@/features/auth/components/password-change-gate";
import { SessionProvider } from "@/features/auth/components/session-provider";
import { SessionSideNav, SessionTopNav } from "@/features/auth/components/session-nav";

// App shell for the public site. The role comes from GET /api/auth/me, asked once in the
// browser by SessionProvider (Taher, C2: ACC-04, ACC-11); the prerendered shell is the GUEST one.
export default function SiteLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <SessionProvider>
      {/* SideNav first: both are z-40, so TopNav's full-screen menu panel paints over the rail. */}
      <SessionSideNav />
      <SessionTopNav />
      {/* pt-16 clears TopNav; md:ps-24 clears the desktop rail. */}
      <main className="flex flex-1 flex-col pt-16 md:ps-24">
        <PasswordChangeGate>{children}</PasswordChangeGate>
      </main>
      <Footer />
    </SessionProvider>
  );
}
