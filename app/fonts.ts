import { Inter, Oswald } from "next/font/google";

// Numbers are the hero: a grotesque with tabular figures for scoreboard-style
// set rows (weight x reps must align like a scoreboard, per CLAUDE.md §5).
export const oswald = Oswald({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

// Body/labels: clean humanist sans, sentence case, comfortable size.
export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});
