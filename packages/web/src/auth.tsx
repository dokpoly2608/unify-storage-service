import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { clearToken, getToken, setToken } from "./api";

export interface AuthUser {
  id: number;
  username: string;
  role: string;
}

function decodeUser(token: string | null): AuthUser | null {
  if (!token) return null;
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const payload = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))) as {
      sub: number;
      username: string;
      role: string;
    };
    return { id: payload.sub, username: payload.username, role: payload.role };
  } catch {
    return null;
  }
}

interface AuthCtxValue {
  user: AuthUser | null;
  login: (token: string) => void;
  logout: () => void;
}

const AuthCtx = createContext<AuthCtxValue>(null as unknown as AuthCtxValue);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => decodeUser(getToken()));
  const value = useMemo<AuthCtxValue>(
    () => ({
      user,
      login: (token: string) => {
        setToken(token);
        setUser(decodeUser(token));
      },
      logout: () => {
        clearToken();
        setUser(null);
      },
    }),
    [user],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
