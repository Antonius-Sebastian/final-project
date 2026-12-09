"use client";

import { CheckIcon, SwatchBookIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";

import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { ThemeId } from "@/lib/themes";

export function ThemePicker() {
  const { themeId, setThemeId, themes, theme } = useTheme();
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  function pick(id: ThemeId) {
    setThemeId(id);
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button variant="outline" size="sm" aria-label="Open theme picker">
            <SwatchBookIcon data-icon="inline-start" />
            Theme
          </Button>
        }
      />
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Theme picker</SheetTitle>
          <SheetDescription>
            Compare looks for Analysis Room. Current: {theme.name}
            {theme.recommended ? " (product default)" : ""}. Choice saves in
            this browser; clearing storage returns to Graphite Night.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-3 px-4 pb-6">
          <AnimatePresence initial={false}>
            {themes.map((item) => {
              const selected = item.id === themeId;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  layout={!reduceMotion}
                  onClick={() => pick(item.id)}
                  className={cn(
                    "flex w-full flex-col gap-2 rounded-xl border p-3 text-left transition-colors",
                    selected
                      ? "border-primary bg-primary/5"
                      : "border-border bg-card hover:bg-muted/60",
                  )}
                  whileTap={reduceMotion ? undefined : { scale: 0.985 }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <span className="font-medium text-foreground">
                        {item.name}
                        {item.recommended ? (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            Recommended
                          </span>
                        ) : null}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {item.description}
                      </span>
                    </div>
                    {selected ? (
                      <CheckIcon className="mt-0.5 size-4 text-primary" />
                    ) : null}
                  </div>
                  <div className="flex gap-2" aria-hidden="true">
                    {item.swatches.map((color) => (
                      <span
                        key={color}
                        className="size-7 rounded-full border border-border"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
      </SheetContent>
    </Sheet>
  );
}
