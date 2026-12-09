"use client";

import { MoonIcon, SunIcon } from "lucide-react";

import { useTheme, type ColorMode } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";

export function ColorModeToggle() {
  const { mode, setMode } = useTheme();
  const next: ColorMode = mode === "dark" ? "light" : "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="shrink-0"
      aria-label={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setMode(next)}
    >
      <SunIcon className="[[data-theme=graphite-day]_&]:hidden" />
      <MoonIcon className="hidden [[data-theme=graphite-day]_&]:block" />
    </Button>
  );
}
