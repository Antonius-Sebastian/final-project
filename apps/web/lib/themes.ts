export type ThemeId =
  | "clear-studio"
  | "graphite-night"
  | "porcelain-ink"
  | "evergreen-desk"
  | "contrast-ledger";

export type ThemeDefinition = {
  id: ThemeId;
  name: string;
  description: string;
  appearance: "light" | "dark";
  recommended?: boolean;
  swatches: [string, string, string];
};

export const THEMES: ThemeDefinition[] = [
  {
    id: "clear-studio",
    name: "Clear Studio",
    description: "Cool daylight desk — soft gray ground, teal action.",
    appearance: "light",
    swatches: ["#f3f5f7", "#0f766e", "#171a1f"],
  },
  {
    id: "graphite-night",
    name: "Graphite Night",
    description: "Quiet dark charcoal with a soft sky accent.",
    appearance: "dark",
    recommended: true,
    swatches: ["#121418", "#6ea8fe", "#e8eaed"],
  },
  {
    id: "porcelain-ink",
    name: "Porcelain Ink",
    description: "Near-white paper with deep indigo emphasis.",
    appearance: "light",
    swatches: ["#fbfbfc", "#3730a3", "#12131a"],
  },
  {
    id: "evergreen-desk",
    name: "Evergreen Desk",
    description: "Sage-tinted neutrals with a forest primary.",
    appearance: "light",
    swatches: ["#f2f5f2", "#1f6b4a", "#152019"],
  },
  {
    id: "contrast-ledger",
    name: "Contrast Ledger",
    description: "High-contrast dark ledger with emerald signals.",
    appearance: "dark",
    swatches: ["#0a0b0d", "#10b981", "#f4f5f7"],
  },
];

export const DEFAULT_THEME_ID: ThemeId = "graphite-night";

export const THEME_STORAGE_KEY = "analysis-room-theme";

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}
