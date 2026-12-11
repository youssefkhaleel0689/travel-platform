import { LandingHero } from "@/features/landing/components/landing-hero";
import { ScrollStory } from "@/features/landing/components/scroll-story";
import { SkyFilm } from "@/features/landing/components/sky-film";

// The home page (PR 13): the 3D film, the full-screen video hero, then the scroll story.
export default function Home() {
  return (
    <>
      <SkyFilm />
      <LandingHero />
      <ScrollStory />
    </>
  );
}
