"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { readApiError } from "@/lib/api-error";
import { useAuth } from "@/lib/auth-context";
import {
  isLanguage,
  messages,
  type Language,
  type MessageKey,
} from "@/lib/messages";

type I18nValue = {
  language: Language;
  languageError: string;
  t: (key: MessageKey) => string;
  setLanguage: (next: Language) => Promise<void>;
};

const I18nContext = createContext<I18nValue | null>(null);

function writeDocument(next: Language) {
  if (typeof document === "undefined") {
    return;
  }
  document.documentElement.lang = next;
  document.cookie = `analysis-room-language=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export function I18nProvider({
  initialLanguage,
  children,
}: {
  initialLanguage: Language;
  children: ReactNode;
}) {
  const { user, replaceUser } = useAuth();
  const userId = user?.id ?? null;
  const accountLanguage =
    user && isLanguage(user.language) ? user.language : null;
  const [picked, setPicked] = useState<{
    userId: number | null;
    language: Language;
  } | null>(null);
  const [languageError, setLanguageError] = useState("");
  const language =
    picked && picked.userId === userId
      ? picked.language
      : (accountLanguage ?? initialLanguage);

  useEffect(() => {
    writeDocument(language);
  }, [language]);

  const setLanguage = useCallback(
    async (next: Language) => {
      setPicked({ userId, language: next });
      writeDocument(next);
      setLanguageError("");
      if (!user) {
        return;
      }
      const fallback =
        messages[next]["errors.language"] ?? messages.en["errors.language"];
      try {
        const response = await fetch("/api/auth/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language: next }),
        });
        if (!response.ok) {
          setLanguageError(await readApiError(response, fallback));
          return;
        }
        replaceUser((await response.json()) as typeof user);
      } catch {
        setLanguageError(fallback);
      }
    },
    [replaceUser, user, userId],
  );

  const value = useMemo<I18nValue>(
    () => ({
      language,
      languageError,
      t: (key) => messages[language][key] ?? messages.en[key] ?? key,
      setLanguage,
    }),
    [language, languageError, setLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) {
    throw new Error("useI18n must be used inside I18nProvider.");
  }
  return value;
}
