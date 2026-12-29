/** The person asked their phone or computer for less movement. */
export const prefersLessMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
