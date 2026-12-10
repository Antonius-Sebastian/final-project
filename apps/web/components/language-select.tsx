"use client";

import { ChevronDownIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";

import { useI18n } from "@/lib/i18n";
import { fill, type Language } from "@/lib/messages";
import { cn } from "@/lib/utils";

const OPTIONS: { value: Language; label: string }[] = [
  { value: "en", label: "English" },
  { value: "id", label: "Bahasa Indonesia" },
  { value: "ms", label: "Bahasa Malaysia" },
];

export function LanguageSelect({
  id,
  labelledBy,
  align = "end",
}: {
  id?: string;
  labelledBy?: string;
  align?: "start" | "end";
}) {
  const { language, languageError, setLanguage, t } = useI18n();
  const reactId = useId();
  const buttonId = id ?? `language-${reactId}`;
  const listId = `${buttonId}-list`;
  const errorId = languageError ? `${buttonId}-error` : undefined;
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(language);
  const current = OPTIONS.find((option) => option.value === language) ?? OPTIONS[0];

  useEffect(() => {
    if (!open) {
      return;
    }
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    listRef.current?.focus();
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function choose(next: Language) {
    setOpen(false);
    if (next !== language) {
      void setLanguage(next);
    }
  }

  function onButtonKey(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setActive(language);
      setOpen(true);
    }
  }

  function onListKey(event: ReactKeyboardEvent<HTMLUListElement>) {
    const index = OPTIONS.findIndex((option) => option.value === active);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = OPTIONS[(index + step + OPTIONS.length) % OPTIONS.length];
      setActive(next.value);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(active);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className="relative flex w-max max-w-full flex-col gap-1">
      <button
        id={buttonId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={fill(t("lang.current"), { language: current.label })}
        aria-describedby={errorId}
        className="flex h-11 w-max max-w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors duration-150 hover:bg-accent focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        onClick={() => {
          setActive(language);
          setOpen((value) => !value);
        }}
        onKeyDown={onButtonKey}
      >
        <span>{current.label}</span>
        <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-labelledby={labelledBy ?? buttonId}
          ref={listRef}
          tabIndex={-1}
          className={cn(
            "absolute top-full z-40 mt-1 w-max min-w-full rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md",
            align === "end" ? "right-0" : "left-0",
          )}
          onKeyDown={onListKey}
        >
          {OPTIONS.map((option) => {
            const selected = option.value === language;
            return (
              <li key={option.value} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={cn(
                    "flex min-h-11 w-full items-center rounded-md px-2.5 text-left text-sm outline-none transition-colors duration-150 hover:bg-accent focus-visible:bg-accent",
                    option.value === active && "bg-accent",
                    selected && "font-medium text-foreground",
                  )}
                  onClick={() => choose(option.value)}
                >
                  {option.label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {languageError ? (
        <p id={errorId} role="alert" className="max-w-64 text-xs text-destructive">
          {languageError}
        </p>
      ) : null}
    </div>
  );
}
