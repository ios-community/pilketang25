'use client';

import {
  neonBacklight,
  RetroButton,
  slowFloatingAnimation,
  textGlowAnimation,
} from '@pilketang/ui';
import { motion } from 'framer-motion';
import Image from 'next/image';

const GOOGLE_AUTH_URL = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/auth/google`;

export const HeroSection = () => {
  const handleStartScroll = () => {
    const section = document.getElementById('candidate-section');
    if (section) section.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="hero-section"
      className="relative flex flex-col min-h-screen container mx-auto py-10 items-center justify-center overflow-x-hidden pt-20"
    >
      <motion.div
        initial="hidden"
        animate="visible"
        variants={{
          hidden: { opacity: 0 },
          visible: { opacity: 1, transition: { staggerChildren: 0.2, delayChildren: 0.1 } },
        }}
        className="flex flex-col gap-8 lg:gap-20 w-full items-center"
      >
        <div className="flex flex-col items-center gap-14 lg:flex-row lg:justify-center lg:gap-24 w-full">
          <motion.div
            variants={{
              hidden: { opacity: 0, scale: 0.8 },
              visible: {
                opacity: 1,
                scale: 1,
                transition: { type: 'spring', stiffness: 100, damping: 15 },
              },
            }}
            className="relative z-10"
          >
            <motion.div
              variants={neonBacklight}
              animate="animate"
              className="absolute top-0 left-0 w-full h-full rounded-full bg-magenta/60 z-0 blur-[30px] md:blur-[50px]"
            />
            <motion.div
              animate={slowFloatingAnimation}
              className="relative z-10 bg-white rounded-full h-48 w-48 sm:h-64 sm:w-64 lg:h-80 lg:w-80 flex items-center justify-center border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] lg:shadow-[10px_10px_0px_0px_rgba(0,0,0,1)]"
            >
              <Image
                src="/images/logo_pemiket.png"
                alt="Logo Pemiket"
                fill
                className="object-contain p-6 lg:p-10"
                priority
              />
              <div className="absolute top-6 right-8 w-8 h-4 bg-white/50 rounded-full rotate-45 blur-[2px]" />
            </motion.div>
          </motion.div>

          <div className="flex flex-col gap-4 lg:gap-8 items-center lg:items-start">
            <motion.div
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
              }}
              className="relative -rotate-6"
            >
              <motion.div
                animate={{
                  y: [0, -15, 0],
                  transition: { duration: 4, repeat: Infinity, ease: 'easeInOut' },
                }}
              >
                <div className="absolute -left-2 -top-2 w-5 h-5 lg:-left-4 lg:-top-4 lg:w-8 lg:h-8 bg-blue-600 rotate-6 [clip-path:polygon(50%_0%,61%_35%,98%_35%,68%_57%,79%_91%,50%_70%,21%_91%,32%_57%,2%_35%,39%_35%)]" />
                <div className="absolute -right-2 -bottom-2 lg:left-1 lg:bottom-5 w-5 h-5 lg:translate-x-70.5 lg:translate-y-8 lg:w-8 lg:h-8 bg-blue-600 rotate-6 [clip-path:polygon(50%_0%,61%_35%,98%_35%,68%_57%,79%_91%,50%_70%,21%_91%,32%_57%,2%_35%,39%_35%)]" />
                <div className="bg-magenta px-3 py-1 lg:px-4 lg:py-2 rounded-lg text-sm lg:text-2xl shadow-lg border-2 border-black">
                  <span className="text-white font-retro whitespace-nowrap">
                    Satu Suara, Satu Angkatan!!
                  </span>
                </div>
              </motion.div>
            </motion.div>

            <motion.div
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
              }}
              className="flex flex-col font-roster text-4xl sm:text-5xl lg:text-7xl font-bold text-center lg:text-left leading-tight"
            >
              <motion.div animate={textGlowAnimation} className="text-center">
                <div className="text-black">Selamat</div>
                <div className="text-black">Datang Di</div>
                <div className="text-magenta mt-1 lg:mt-2">Peduli Hati</div>
              </motion.div>
            </motion.div>
          </div>
        </div>

        <motion.div
          variants={{
            hidden: { opacity: 0, y: 20 },
            visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
          }}
          className="flex justify-center gap-6 lg:gap-16 font-retro w-full mt-4 lg:mt-8"
        >
          <RetroButton
            text="Mulai"
            colorClass="bg-green"
            onClick={handleStartScroll}
            className="w-32 h-12"
          />
          <a href={GOOGLE_AUTH_URL}>
            <RetroButton text="Voting" colorClass="bg-navy" className="w-32 h-12" />
          </a>
        </motion.div>
      </motion.div>
    </section>
  );
};
