"use client";

import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n";
import type { Language } from "@/lib/messages";

export function LanguageSelect({
  id = "language",
  compact = false,
}: {
  id?: string;
  compact?: boolean;
}) {
  const { language, setLanguage, t } = useI18n();

  if (compact) {
    return (
      <select
        id={id}
        aria-label={t("lang.label")}
        value={language}
        onChange={(event) => {
          void setLanguage(event.target.value as Language);
        }}
        className="h-8 max-w-36 rounded-lg border border-input bg-transparent px-2 text-sm text-foreground outline-none transition-colors duration-150 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <option value="en">{t("lang.en")}</option>
        <option value="id">{t("lang.id")}</option>
        <option value="ms">{t("lang.ms")}</option>
      </select>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{t("lang.label")}</Label>
      <select
        id={id}
        value={language}
        onChange={(event) => {
          void setLanguage(event.target.value as Language);
        }}
        className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground outline-none transition-colors duration-150 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <option value="en">{t("lang.en")}</option>
        <option value="id">{t("lang.id")}</option>
        <option value="ms">{t("lang.ms")}</option>
      </select>
    </div>
  );
}
