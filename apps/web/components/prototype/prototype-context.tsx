"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";

import { parseVariant, type VariantId } from "@/lib/prototype-data";

type PrototypeContextValue = {
  variant: VariantId;
  setVariant: (next: VariantId) => void;
  href: (pathname: string) => string;
  focusSymbol: string | null;
  setFocusSymbol: (symbol: string) => void;
};

const PrototypeContext = createContext<PrototypeContextValue | null>(null);

export function PrototypeProvider({ children }: { children: ReactNode }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const variant = parseVariant(searchParams.get("variant"));
  const focusSymbol = searchParams.get("focus")?.toUpperCase() ?? null;

  const href = useCallback(
    (path: string) => {
      const params = new URLSearchParams();
      params.set("variant", variant);
      if (focusSymbol) {
        params.set("focus", focusSymbol);
      }
      return `${path}?${params.toString()}`;
    },
    [focusSymbol, variant],
  );

  const setVariant = useCallback(
    (next: VariantId) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("variant", next);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const setFocusSymbol = useCallback(
    (symbol: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("variant", variant);
      params.set("focus", symbol.toUpperCase());
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams, variant],
  );

  const value = useMemo(
    () => ({ variant, setVariant, href, focusSymbol, setFocusSymbol }),
    [focusSymbol, href, setFocusSymbol, setVariant, variant],
  );

  return (
    <PrototypeContext.Provider value={value}>{children}</PrototypeContext.Provider>
  );
}

export function usePrototype(): PrototypeContextValue {
  const value = useContext(PrototypeContext);
  if (!value) {
    throw new Error("usePrototype must be used inside PrototypeProvider.");
  }
  return value;
}
