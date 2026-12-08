/** Shared layout and type helpers for page components (no copy lives here). */

/** Horizontal page gutter, used by every section so edges line up. */
export const PAD = "px-6 md:pr-28 md:pl-12 xl:pr-36 xl:pl-20";

/** Symmetric gutter for fixed chrome (header) that should span the whole window. */
export const EDGE = "px-6 md:px-12 xl:px-20";

/** Text column and wide plates share this grid: number in the first third, the rest in two-thirds. */
export const GRID = "md:grid md:grid-cols-12 md:gap-x-8";
export const MAIN_COL = "md:col-span-8 md:col-start-5";

/** Ultra-light wide numerals, for numbers that are big but smaller than display. */
export const THIN =
  "font-[100] [font-stretch:151%] [font-variation-settings:'wdth'_151] leading-[0.9] tracking-[-0.01em] tabular-nums";

/** Two-digit chapter code: 0 -> "01". */
export const code = (i: number) => String(i + 1).padStart(2, "0");
