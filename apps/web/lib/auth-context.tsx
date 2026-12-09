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
  logout: () => Promise<void>;
  noteSignedOut: () => void;
};

const AuthContext = createContext<AuthValue | null>(null);

function errorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object" || !("detail" in body)) {
    return fallback;
  }
  const detail = (body as { detail: unknown }).detail;
  if (typeof detail === "string" && detail) {
    return detail;
  }
  if (Array.isArray(detail)) {
    const first = detail[0];
    if (
      first &&
      typeof first === "object" &&
      "msg" in first &&
      typeof first.msg === "string"
    ) {
      return first.msg;
    }
  }
  return fallback;
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    return errorMessage(await response.json(), fallback);
  } catch {
    return fallback;
  }
}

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
        return "The account service is unavailable.";
      }
      if (!response.ok) {
        return readError(response, "Could not create the account.");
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
      return { error: "The account service is unavailable.", challenge: "" };
    }
    if (!response.ok) {
      return { error: await readError(response, "Could not sign in."), challenge: "" };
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
      return "The account service is unavailable.";
    }
    if (!response.ok) {
      return readError(response, "Could not sign in.");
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
        return "The account service is unavailable.";
      }
      if (response.status === 401) {
        const message = await readError(response, "Could not change the password.");
        if (message === "Sign in to continue.") {
          setUser(null);
        }
        return message;
      }
      if (!response.ok) {
        return readError(response, "Could not change the password.");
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
      if (response.ok) {
        setUser(null);
      }
    } catch {
      setUser(null);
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
