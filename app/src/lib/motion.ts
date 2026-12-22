// Scrolling that glides, unless the person asked their phone for less motion.
export const glide = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
