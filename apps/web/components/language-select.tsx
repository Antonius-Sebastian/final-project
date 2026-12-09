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
  const { language, languageError, setLanguage, t } = useI18n();
  const errorId = languageError ? `${id}-error` : undefined;

  const select = (
    <select
      id={id}
      aria-label={compact ? t("lang.label") : undefined}
      aria-invalid={languageError ? true : undefined}
      aria-describedby={errorId}
      value={language}
      onChange={(event) => {
        void setLanguage(event.target.value as Language);
      }}
      className={
        compact
          ? "h-8 max-w-36 rounded-lg border border-input bg-transparent px-2 text-sm text-foreground outline-none transition-colors duration-150 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          : "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground outline-none transition-colors duration-150 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      }
    >
      <option value="en">{t("lang.en")}</option>
      <option value="id">{t("lang.id")}</option>
      <option value="ms">{t("lang.ms")}</option>
    </select>
  );

  return (
    <div className={compact ? "flex flex-col items-end gap-1" : "flex flex-col gap-2"}>
      {compact ? null : <Label htmlFor={id}>{t("lang.label")}</Label>}
      {select}
      {languageError ? (
        <p id={errorId} role="alert" className="max-w-48 text-xs text-destructive">
          {languageError}
        </p>
      ) : null}
    </div>
  );
}
