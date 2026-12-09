export type JourneyStep = {
  href: string;
  label: string;
  short: string;
};

/** Product journey: watchlist → brief → analysis → paper → journal → backtest. */
export const JOURNEY: JourneyStep[] = [
  { href: "/watchlist", label: "Watchlist", short: "1" },
  { href: "/brief", label: "Brief", short: "2" },
  { href: "/analysis", label: "Analysis", short: "3" },
  { href: "/paper", label: "Paper trade", short: "4" },
  { href: "/journal", label: "Journal", short: "5" },
  { href: "/backtest", label: "Backtest", short: "6" },
];

export function journeyIndex(pathname: string): number {
  const exact = JOURNEY.findIndex((step) => step.href === pathname);
  if (exact >= 0) {
    return exact;
  }
  if (pathname === "/") {
    return 0;
  }
  return -1;
}
