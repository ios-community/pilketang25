'use client';

import { SectionDivider } from '@pilketang/ui';
import { motion } from 'framer-motion';
import { CandidateSection } from '@/components/sections/CandidateSection';
import { FaqSection } from '@/components/sections/FaqSection';
import FeedbackSection from '@/components/sections/FeedbackSection';
import { HeroSection } from '@/components/sections/HeroSection';
import { RundownSection } from '@/components/sections/RundownSection';

export default function Home() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="relative min-h-screen bg-background"
    >
      <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#000_1px,transparent_1px)] bg-size-[20px_20px] pointer-events-none" />
      <main className="container mx-auto px-4 relative z-10">
        <HeroSection />
        <SectionDivider />
        <CandidateSection />
        <SectionDivider />
        <RundownSection />
        <SectionDivider />
        <FeedbackSection />
        <SectionDivider />
        <FaqSection />
      </main>
    </motion.div>
  );
}
