import { LandingHero } from "@/features/landing/components/landing-hero";
import { ScrollStory } from "@/features/landing/components/scroll-story";

// The home page (PR 13): the full-screen video hero, then the scroll story.
export default function Home() {
  return (
    <>
      <LandingHero />
      <ScrollStory />
    </>
  );
}
