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

export type SessionUser = {
  id: number;
  email: string;
};

type AuthValue = {
  user: SessionUser | null;
  ready: boolean;
  register: (email: string, password: string) => Promise<string>;
  login: (email: string, password: string) => Promise<string>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<string>;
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

async function submitAuth(
  path: string,
  email: string,
  password: string,
): Promise<{ user: SessionUser | null; error: string }> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    return { user: null, error: "The account service is unavailable." };
  }
  if (!response.ok) {
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return {
      user: null,
      error: errorMessage(body, "Could not sign in."),
    };
  }
  const user = (await response.json()) as SessionUser;
  return { user, error: "" };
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

  const register = useCallback(async (email: string, password: string) => {
    const result = await submitAuth("/api/auth/register", email, password);
    if (result.user) {
      setUser(result.user);
    }
    return result.error;
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await submitAuth("/api/auth/login", email, password);
    if (result.user) {
      setUser(result.user);
    }
    return result.error;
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
        let body: unknown = null;
        try {
          body = await response.json();
        } catch {
          body = null;
        }
        const message = errorMessage(body, "Could not change the password.");
        if (message === "Sign in to continue.") {
          setUser(null);
        }
        return message;
      }
      if (!response.ok) {
        let body: unknown = null;
        try {
          body = await response.json();
        } catch {
          body = null;
        }
        return errorMessage(body, "Could not change the password.");
      }
      return "";
    },
    [],
  );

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
    () => ({       user, ready, register, login, changePassword, logout, noteSignedOut }),
    [user, ready, register, login, changePassword, logout, noteSignedOut],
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
