import { LandingHero } from "@/features/landing/components/landing-hero";
import { ScrollStory } from "@/features/landing/components/scroll-story";
import { SkyFilm } from "@/features/landing/components/sky-film";
import { TravellerDashboard } from "@/features/landing/components/dashboard/traveller-dashboard";
import { TravellerDataProvider } from "@/features/landing/components/dashboard/traveller-data";

// The home page (PR 13, PR 14): the 3D film, the full-screen video hero, the scroll story and
// the traveller dashboard. The hero's summary line and the dashboard share one data provider,
// so the traveller's lists are fetched once.
export default function Home() {
  return (
    <>
      <SkyFilm />
      <TravellerDataProvider>
        <LandingHero />
        <ScrollStory />
        <TravellerDashboard />
      </TravellerDataProvider>
    </>
  );
}
