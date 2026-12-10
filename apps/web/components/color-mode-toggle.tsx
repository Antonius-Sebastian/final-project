"use client";

import { MoonIcon, SunIcon } from "lucide-react";

import { useTheme, type ColorMode } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export function ColorModeToggle() {
  const { mode, setMode } = useTheme();
  const { t } = useI18n();
  const next: ColorMode = mode === "dark" ? "light" : "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="min-h-11 min-w-11 shrink-0"
      aria-label={mode === "dark" ? t("shell.light") : t("shell.dark")}
      onClick={() => setMode(next)}
    >
      <SunIcon className="[[data-theme=graphite-day]_&]:hidden" />
      <MoonIcon className="hidden [[data-theme=graphite-day]_&]:block" />
    </Button>
  );
}
