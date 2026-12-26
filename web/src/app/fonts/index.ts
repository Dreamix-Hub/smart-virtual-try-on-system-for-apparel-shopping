import localFont from "next/font/local";

// Self-hosted because Google Fonts times out at build time on our network.
// Variable woff2 files, Latin subset, from Google Fonts (both SIL Open Font License 1.1).

/** Display serif for headings: high-contrast, editorial. */
const playfair = localFont({
  src: "./playfair-display-latin-variable.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-playfair",
  display: "swap",
  fallback: ["Georgia", "Times New Roman", "serif"],
});

/** Geometric sans for body and UI. */
const jost = localFont({
  src: "./jost-latin-variable.woff2",
  weight: "300 700",
  style: "normal",
  variable: "--font-jost",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "sans-serif"],
});

/** Class names that define the font CSS variables; put on <html>. */
export const fonts = `${playfair.variable} ${jost.variable}`;
