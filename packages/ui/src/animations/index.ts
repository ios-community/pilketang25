import type { TargetAndTransition, Variants } from 'framer-motion';

/**
 * Floating animation for living portrait effect
 */
export const photoFloatAnimation: TargetAndTransition = {
  y: [0, -8, 0],
  transition: {
    duration: 4,
    repeat: Infinity,
    ease: 'easeInOut',
  },
};

/**
 * Triangle bounce animation for alert indicator
 */
export const triangleBounce: TargetAndTransition = {
  x: [0, 5, 0],
  transition: {
    duration: 0.8,
    repeat: Infinity,
    ease: 'easeInOut',
  },
};

/**
 * Slow floating animation for larger elements
 */
export const slowFloatingAnimation: TargetAndTransition = {
  y: [-10, 10, -10],
  transition: {
    duration: 6,
    repeat: Infinity,
    ease: 'easeInOut',
  },
};

/**
 * Breathing scale animation
 */
export const breathingAnimation: TargetAndTransition = {
  scale: [1, 1.02, 1],
  transition: {
    duration: 3,
    repeat: Infinity,
    ease: 'easeInOut',
  },
};

/**
 * CRT idle animation with glow pulse
 */
export const crtIdleAnimation: TargetAndTransition = {
  opacity: [0.98, 1, 0.97, 1],
  boxShadow: [
    '0 0 20px rgba(0, 255, 0, 0.1)',
    '0 0 25px rgba(0, 255, 0, 0.2)',
    '0 0 20px rgba(0, 255, 0, 0.1)',
  ],
  transition: {
    duration: 3,
    repeat: Infinity,
    ease: 'easeInOut',
  },
};

/**
 * Status pulse animation for non-OK states
 */
export const statusPulse: TargetAndTransition = {
  opacity: [1, 0.4, 1],
  transition: {
    duration: 1.5,
    repeat: Infinity,
    ease: 'easeInOut',
  },
};

/**
 * Neon backlight flicker animation
 */
export const neonBacklight: Variants = {
  animate: {
    opacity: [0.4, 1, 0.5, 0.2, 0.8, 0.4, 1],
    scale: [0.95, 1.1, 0.98, 1.05, 0.95],
    transition: {
      duration: 3,
      repeat: Infinity,
      repeatType: 'reverse',
      ease: 'linear',
    },
  },
};

/**
 * Text glow animation for headings
 */
export const textGlowAnimation: TargetAndTransition = {
  scale: [1, 1.02, 1],
  textShadow: [
    '0px 0px 0px rgba(214, 101, 141, 0)',
    '0px 0px 20px rgba(214, 101, 141, 0.6)',
    '0px 0px 0px rgba(214, 101, 141, 0)',
  ],
  transition: {
    duration: 3,
    repeat: Infinity,
    ease: 'easeInOut',
  },
};

/**
 * Container stagger variants
 */
export const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.2,
      delayChildren: 0.1,
    },
  },
};

/**
 * Fade in up variants
 */
export const fadeInUpVariants: Variants = {
  hidden: { opacity: 0, y: 50 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut' },
  },
};

/**
 * Pop up variants
 */
export const popUpVariants: Variants = {
  hidden: { opacity: 0, scale: 0.8 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { type: 'spring', stiffness: 100, damping: 15 },
  },
};

/**
 * Section variants
 */
export const sectionVariants: Variants = {
  hidden: { opacity: 0, y: 32 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: 'easeOut',
      when: 'beforeChildren',
      staggerChildren: 0.15,
    },
  },
};

/**
 * Card variants
 */
export const cardVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.45,
      ease: 'easeOut',
    },
  },
};
