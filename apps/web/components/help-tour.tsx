"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useSidebar } from "@/components/sidebar-context";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { MessageKey } from "@/lib/messages";

const STEPS: { target: string; title: MessageKey; body: MessageKey }[] = [
  { target: "dashboard", title: "tour.dashTitle", body: "tour.dashBody" },
  { target: "journal", title: "tour.journalTitle", body: "tour.journalBody" },
  { target: "account", title: "tour.accountTitle", body: "tour.accountBody" },
  { target: "settings", title: "tour.settingsTitle", body: "tour.settingsBody" },
  { target: "help", title: "tour.helpTitle", body: "tour.helpBody" },
  { target: "docs", title: "tour.docsTitle", body: "tour.docsBody" },
];

const TourContext = createContext<{ start: () => void } | null>(null);

export function TourProvider({ children }: { children: ReactNode }) {
  const { reveal } = useSidebar();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const value = useMemo(
    () => ({
      start: () => {
        reveal();
        setIndex(0);
        setOpen(true);
      },
    }),
    [reveal],
  );
  return (
    <TourContext.Provider value={value}>
      {children}
      <HelpTour
        open={open}
        index={index}
        setIndex={setIndex}
        onClose={() => setOpen(false)}
      />
    </TourContext.Provider>
  );
}

export function useTour(): { start: () => void } {
  const value = useContext(TourContext);
  if (!value) {
    throw new Error("useTour must be used inside TourProvider.");
  }
  return value;
}

export function HelpTour({
  open,
  index,
  setIndex,
  onClose,
}: {
  open: boolean;
  index: number;
  setIndex: (value: number | ((current: number) => number)) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { desktopOpen } = useSidebar();
  const reduceMotion = useReducedMotion();
  const [box, setBox] = useState<{ top: number; left: number; width: number; height: number } | null>(
    null,
  );
  const step = STEPS[index];

  const measure = useCallback(() => {
    const node = document.querySelector(`[data-tour="${step.target}"]`);
    if (!(node instanceof HTMLElement)) {
      setBox(null);
      return;
    }
    const rect = node.getBoundingClientRect();
    setBox({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
  }, [step.target]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      measure();
    });
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [measure, open]);

  if (!open) {
    return null;
  }

  const last = index === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label={t("tour.skip")}
        className="absolute inset-0 bg-background/70"
        onClick={onClose}
      />
      {box ? (
        <div
          className="pointer-events-none absolute rounded-lg ring-2 ring-primary"
          style={{
            top: box.top - 4,
            left: box.left - 4,
            width: box.width + 8,
            height: box.height + 8,
          }}
        />
      ) : null}
      <motion.div
        key={step.target}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className={cn(
          "absolute right-4 bottom-4 left-4 flex max-w-md flex-col gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-lg md:right-auto md:bottom-auto md:w-96",
          desktopOpen ? "md:left-64" : "md:left-4",
        )}
        style={
          box && window.innerWidth >= 768
            ? { top: Math.min(box.top, window.innerHeight - 220) }
            : undefined
        }
      >
        <div className="flex flex-col gap-1">
          <h2 id="tour-title" className="font-heading text-lg font-semibold">
            {t(step.title)}
          </h2>
          <p className="text-sm text-muted-foreground">{t(step.body)}</p>
        </div>
        <p className="text-xs text-muted-foreground">
          {index + 1} / {STEPS.length}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t("tour.skip")}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={index === 0}
            onClick={() => setIndex((current) => Math.max(0, current - 1))}
          >
            {t("tour.back")}
          </Button>
          <Button
            type="button"
            onClick={() => {
              if (last) {
                onClose();
                return;
              }
              setIndex((current) => current + 1);
            }}
          >
            {last ? t("tour.done") : t("tour.next")}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
