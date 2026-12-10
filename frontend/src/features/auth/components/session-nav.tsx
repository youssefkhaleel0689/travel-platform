"use client";

// The app shell's navigation with the signed-in user's role (ACC-11). SideNav and TopNav take
// the role as a prop; these leaves read it from the session and pass it on, so the layout
// stays a Server Component and nothing reads cookies or the pathname for the whole page.

import { SideNav } from "@/components/layout/side-nav";
import { TopNav } from "@/components/layout/top-nav";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { AccountMenu } from "./account-menu";
import { useSession } from "./session-provider";

export function SessionSideNav() {
  const { role } = useSession();
  return <SideNav role={role} />;
}

export function SessionTopNav() {
  const { role } = useSession();
  // The header's action slot, before the language menu. The bell (GEN-01) only for a signed-in
  // user, so a visitor's browser never polls the unread count just to get 401.
  return (
    <TopNav
      role={role}
      notificationSlot={
        <>
          {role === "GUEST" ? null : <NotificationBell />}
          <AccountMenu />
        </>
      }
    />
  );
}
