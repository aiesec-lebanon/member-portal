import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Statistics from "@/components/Statistics";
import WhatWeDo from "@/components/WhatWeDo";
import LeadershipJourney from "@/components/LeadershipJourney";
import EventsSection from "@/components/EventsSection";
import TestimonialsSection from "@/components/TestimonialsSection";
import CTABanner from "@/components/CTABanner";
import Footer from "@/components/Footer";

export default function HomePage() {
  return (
    <>
      <Navbar />

      <Hero />

      <Statistics />

      <WhatWeDo />

      <LeadershipJourney />

      <EventsSection />

      <TestimonialsSection />

      <CTABanner />

      <Footer />
    </>
  );
}