"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

const STORAGE_KEY = "analysis-room-sidebar";

type SidebarValue = {
  desktopOpen: boolean;
  setDesktopOpen: (open: boolean) => void;
  sheetOpen: boolean;
  setSheetOpen: (open: boolean) => void;
  reveal: () => void;
};

const SidebarContext = createContext<SidebarValue | null>(null);
const listeners = new Set<() => void>();
let memory: boolean | null = null;

function writeSidebar(open: boolean) {
  memory = open;
  try {
    localStorage.setItem(STORAGE_KEY, open ? "open" : "closed");
    if (open) {
      delete document.documentElement.dataset.sidebar;
    } else {
      document.documentElement.dataset.sidebar = "closed";
    }
  } catch {
    // The in-memory choice still applies for this visit.
  }
}

function readSidebarOpen(): boolean {
  if (memory !== null) {
    return memory;
  }
  if (typeof document === "undefined") {
    return true;
  }
  return document.documentElement.dataset.sidebar !== "closed";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export function SidebarProvider({ children }: { children: ReactNode }) {
  const desktopOpen = useSyncExternalStore(subscribe, readSidebarOpen, () => true);
  const [sheetOpen, setSheetOpen] = useState(false);

  const setDesktopOpen = useCallback((open: boolean) => {
    writeSidebar(open);
    emit();
  }, []);

  const reveal = useCallback(() => {
    const narrow = window.matchMedia("(max-width: 767px)").matches;
    if (narrow) {
      setSheetOpen(true);
      return;
    }
    writeSidebar(true);
    emit();
  }, []);

  const value = useMemo(
    () => ({ desktopOpen, setDesktopOpen, sheetOpen, setSheetOpen, reveal }),
    [desktopOpen, setDesktopOpen, sheetOpen, reveal],
  );

  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
}

export function useSidebar(): SidebarValue {
  const value = useContext(SidebarContext);
  if (!value) {
    throw new Error("useSidebar must be used inside SidebarProvider.");
  }
  return value;
}
