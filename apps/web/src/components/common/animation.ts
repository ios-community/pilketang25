import type { TargetAndTransition, Variants } from 'framer-motion';

export const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.2, delayChildren: 0.1 } },
};
export const fadeInUpVariants: Variants = {
  hidden: { opacity: 0, y: 50 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
};
export const popUpVariants: Variants = {
  hidden: { opacity: 0, scale: 0.8 },
  visible: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 100, damping: 15 } },
};
export const sectionVariants: Variants = {
  hidden: { opacity: 0, y: 32 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: 'easeOut', when: 'beforeChildren', staggerChildren: 0.15 },
  },
};
export const cardVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: 'easeOut' } },
};

export const floatingAnimation: TargetAndTransition = {
  y: [0, -15, 0],
  rotate: [0, 1, -1, 0],
  transition: { duration: 4, repeat: Infinity, ease: 'easeInOut' },
};
export const breathingAnimation: TargetAndTransition = {
  scale: [1, 1.02, 1],
  transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
};
export const slowFloatingAnimation: TargetAndTransition = {
  y: [-10, 10, -10],
  transition: { duration: 6, repeat: Infinity, ease: 'easeInOut' },
};
export const crtIdleAnimation: TargetAndTransition = {
  opacity: [0.98, 1, 0.97, 1],
  boxShadow: [
    '0 0 20px rgba(0, 255, 0, 0.1)',
    '0 0 25px rgba(0, 255, 0, 0.2)',
    '0 0 20px rgba(0, 255, 0, 0.1)',
  ],
  transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
};
export const statusPulse: TargetAndTransition = {
  opacity: [1, 0.4, 1],
  transition: { duration: 1.5, repeat: Infinity, ease: 'easeInOut' },
};
export const neonBacklight: Variants = {
  animate: {
    opacity: [0.4, 1, 0.5, 0.2, 0.8, 0.4, 1],
    scale: [0.95, 1.1, 0.98, 1.05, 0.95],
    transition: { duration: 3, repeat: Infinity, repeatType: 'reverse', ease: 'linear' },
  },
};
export const textGlowAnimation: TargetAndTransition = {
  scale: [1, 1.02, 1],
  textShadow: [
    '0px 0px 0px rgba(214, 101, 141, 0)',
    '0px 0px 20px rgba(214, 101, 141, 0.6)',
    '0px 0px 0px rgba(214, 101, 141, 0)',
  ],
  transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
};
