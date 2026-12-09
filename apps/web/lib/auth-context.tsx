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
import type { Language } from "@/lib/messages";

export type SessionUser = {
  id: number;
  email: string;
  username: string | null;
  language: Language;
  is_superuser: boolean;
  totp_enabled: boolean;
  byok_last4: string | null;
  byok_allowed: boolean;
};

type AuthValue = {
  user: SessionUser | null;
  ready: boolean;
  register: (
    email: string,
    password: string,
    extras?: { username?: string; language?: Language },
  ) => Promise<string>;
  login: (email: string, password: string) => Promise<{ error: string; challenge: string }>;
  completeTotp: (challenge: string, code: string) => Promise<string>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<string>;
  replaceUser: (next: SessionUser | null) => void;
  logout: () => Promise<string>;
  noteSignedOut: () => void;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/auth/session");
        if (cancelled) {
          return;
        }
        if (!response.ok) {
          setUser(null);
          setReady(true);
          return;
        }
        setUser((await response.json()) as SessionUser);
      } catch {
        if (!cancelled) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setReady(true);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const register = useCallback(
    async (
      email: string,
      password: string,
      extras?: { username?: string; language?: Language },
    ) => {
      let response: Response;
      try {
        response = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            password,
            username: extras?.username || null,
            language: extras?.language,
          }),
        });
      } catch {
        return "The account service did not respond. Try again.";
      }
      if (!response.ok) {
        return readApiError(
          response,
          "The account was not created. Check the email and password, then try again.",
        );
      }
      setUser((await response.json()) as SessionUser);
      return "";
    },
    [],
  );

  const login = useCallback(async (email: string, password: string) => {
    let response: Response;
    try {
      response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
    } catch {
      return { error: "The account service did not respond. Try again.", challenge: "" };
    }
    if (!response.ok) {
      return {
        error: await readApiError(
          response,
          "Sign-in did not complete. Check the email and password, then try again.",
        ),
        challenge: "",
      };
    }
    const body = (await response.json()) as SessionUser & {
      totp_required?: boolean;
      challenge?: string;
    };
    if (body.totp_required && body.challenge) {
      return { error: "", challenge: body.challenge };
    }
    setUser(body);
    return { error: "", challenge: "" };
  }, []);

  const completeTotp = useCallback(async (challenge: string, code: string) => {
    let response: Response;
    try {
      response = await fetch("/api/auth/login/totp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challenge, code }),
      });
    } catch {
      return "The account service did not respond. Try again.";
    }
    if (!response.ok) {
      return readApiError(response, "That authenticator code was not accepted. Try again.");
    }
    setUser((await response.json()) as SessionUser);
    return "";
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      let response: Response;
      try {
        response = await fetch("/api/auth/password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            current_password: currentPassword,
            new_password: newPassword,
          }),
        });
      } catch {
        return "The account service did not respond. Try again.";
      }
      if (response.status === 401) {
        const message = await readApiError(response, "The password was not changed. Try again.");
        if (message === "Sign in to continue.") {
          setUser(null);
        }
        return message;
      }
      if (!response.ok) {
        return readApiError(response, "The password was not changed. Try again.");
      }
      return "";
    },
    [],
  );

  const replaceUser = useCallback((next: SessionUser | null) => {
    setUser(next);
  }, []);

  const logout = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        return readApiError(response, "Log out did not finish. Try again.");
      }
      setUser(null);
      return "";
    } catch {
      return "Log out did not finish. The service did not respond. Try again.";
    }
  }, []);

  const noteSignedOut = useCallback(() => {
    setUser(null);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      ready,
      register,
      login,
      completeTotp,
      changePassword,
      replaceUser,
      logout,
      noteSignedOut,
    }),
    [
      user,
      ready,
      register,
      login,
      completeTotp,
      changePassword,
      replaceUser,
      logout,
      noteSignedOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return value;
}
