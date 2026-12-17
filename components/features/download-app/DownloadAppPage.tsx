import React from "react";
import HeroSection from "./HeroSection";
import FeaturesSection from "./FeaturesSection";
import GettingStartedSection from "./GettingStartedSection";
import FaqSection from "./FaqSection";

export default function DownloadAppPage() {
  return (
    <main className="min-h-screen bg-white text-zinc-900">
      <HeroSection />
      <FeaturesSection />
      <GettingStartedSection />
      <FaqSection />
    </main>
  );
}
