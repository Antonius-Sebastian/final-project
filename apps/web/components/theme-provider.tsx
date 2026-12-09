"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type ColorMode = "dark" | "light";

export const THEME_STORAGE_KEY = "analysis-room-theme";

const THEME_EVENT = "analysis-room-theme-change";

type ThemeContextValue = {
  mode: ColorMode;
  setMode: (mode: ColorMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isLightStorage(value: string | null): boolean {
  return value === "light" || value === "graphite-day";
}

export function applyColorMode(mode: ColorMode) {
  const root = document.documentElement;
  const light = mode === "light";
  root.dataset.theme = light ? "graphite-day" : "graphite-night";
  root.classList.toggle("dark", !light);
  root.style.colorScheme = light ? "light" : "dark";
}

function readStoredMode(): ColorMode {
  if (typeof window === "undefined") {
    return "dark";
  }
  return isLightStorage(window.localStorage.getItem(THEME_STORAGE_KEY))
    ? "light"
    : "dark";
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener(THEME_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(THEME_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const mode = useSyncExternalStore(subscribe, readStoredMode, () => "dark" as const);

  useLayoutEffect(() => {
    applyColorMode(readStoredMode());
  }, [mode]);

  const setMode = useCallback((next: ColorMode) => {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    applyColorMode(next);
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const value = useMemo(() => ({ mode, setMode }), [mode, setMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error("useTheme must be used inside ThemeProvider.");
  }
  return value;
}
