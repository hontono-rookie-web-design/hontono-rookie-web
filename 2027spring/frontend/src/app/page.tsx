import ParticipationCardEntry from "@/components/sections/ParticipationCardEntry";
import About from "@/components/About";
import Hero from "@/components/Hero";
import Rules from "@/components/Rules";
import Schedule from "@/components/Schedule";

import Footer from "@/components/Footer";
import Contact from "@/components/sections/Contact";
import PastEventLink from "@/components/sections/PastEventLink";
import RelatedLinks from "@/components/sections/RelatedLinks";
import Sponsors from "@/components/sections/Sponsors";

export default function Home() {
  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col items-center">
      <Hero />

      <ParticipationCardEntry />

      <About />

      <Rules />

      <Schedule />

      <RelatedLinks />
      <PastEventLink />

      <Sponsors />

      <Contact />

      <Footer />
    </div>
  );
}
