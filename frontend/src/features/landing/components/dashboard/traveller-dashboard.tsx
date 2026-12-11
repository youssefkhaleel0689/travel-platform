"use client";

// The traveller dashboard under the scroll story (PR 14). A signed-in USER sees "Your trips."
// and "Stay somewhere good." with their real bookings, itineraries and notifications; a guest
// sees one card that leads to sign-in and back here; other roles (and a session the backend
// could not confirm) see nothing. While the session or the lists load, skeletons keep the
// same layout, so nothing jumps.
//
// Cache Components: the prerender has no session ("loading"), so the static HTML holds the
// skeleton and every list loads in the browser (traveller-data.tsx).

import { useTranslations } from "next-intl";
import { SignInPrompt } from "@/components/common/state-panels";
import { signInHref } from "@/features/flights/customer/lib/routes";
import { StaysSection, StaysSkeleton } from "./stays-section";
import { useNowMinute, useTravellerData } from "./traveller-data";
import { TripsSection, TripsSkeleton } from "./trips-section";

export function TravellerDashboard() {
  const t = useTranslations("Landing.dashboard.guest");
  const { access } = useTravellerData();
  const now = useNowMinute();

  if (access === "off") return null;
  if (access === "guest") {
    return (
      <Frame>
        <SignInPrompt
          title={t("title")}
          description={t("description")}
          signInLabel={t("signIn")}
          href={signInHref("/")}
          className="rounded-2xl bg-card text-card-foreground"
        />
      </Frame>
    );
  }

  return (
    <Frame>
      {access === "loading" || now === null ? (
        <>
          <TripsSkeleton />
          <StaysSkeleton />
        </>
      ) : (
        <>
          <TripsSection now={now} />
          <StaysSection />
        </>
      )}
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-20 px-6 py-16 md:gap-28 md:py-24">
      {children}
    </div>
  );
}
