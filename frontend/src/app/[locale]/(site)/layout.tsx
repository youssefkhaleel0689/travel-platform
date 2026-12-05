import { TopNav } from "@/components/layout/top-nav";
import { SideNav } from "@/components/layout/side-nav";
import { Footer } from "@/components/layout/footer";

// App shell for the public site. The role is "GUEST" until auth is wired (Taher, C2).
export default function SiteLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <>
      {/* SideNav first: both are z-40, so TopNav's full-screen menu panel paints over the rail. */}
      <SideNav />
      <TopNav />
      {/* pt-16 clears TopNav; md:ps-24 clears the desktop rail. */}
      <main className="flex flex-1 flex-col pt-16 md:ps-24">{children}</main>
      <Footer />
    </>
  );
}
