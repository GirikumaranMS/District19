/**
 * Shared motion helpers usable from server and client components.
 * (Kept out of components/ui/Reveal.tsx: functions exported from a "use client"
 * module are client references and cannot be called during server rendering.)
 */

/** Stagger delay (ms) for the i-th item in a list, capped so long lists don't lag. */
export const staggerDelay = (index: number, step = 80, maxItems = 8) => Math.min(index, maxItems - 1) * step;
