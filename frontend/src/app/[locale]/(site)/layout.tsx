import { Footer } from "@/components/layout/footer";
import { PasswordChangeGate } from "@/features/auth/components/password-change-gate";
import { EmailVerificationBanner } from "@/features/email-verification/components/email-verification-banner";
import { SessionProvider } from "@/features/auth/components/session-provider";
import { SessionSideNav, SessionTopNav } from "@/features/auth/components/session-nav";

// App shell for the public site. The role comes from GET /api/auth/me, asked once in the
// browser by SessionProvider (Taher, C2: ACC-04, ACC-11); the prerendered shell is the GUEST one.
export default function SiteLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <SessionProvider>
      {/* SideNav (the phone tab bar) first: both are z-40, so TopNav's full-screen menu panel
          paints over it. On md and up the main links are in TopNav. */}
      <SessionSideNav />
      <SessionTopNav />
      {/* pt-16 clears TopNav. */}
      <main className="flex flex-1 flex-col pt-16">
        {/* ACC-02 (Ahmed): only for a signed-in account whose email is not verified. */}
        <EmailVerificationBanner />
        <PasswordChangeGate>{children}</PasswordChangeGate>
      </main>
      <Footer />
    </SessionProvider>
  );
}
