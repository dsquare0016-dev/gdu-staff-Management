import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { DEMO_USERS, DEMO_PASSWORD } from "@/lib/mock/seed";
import type { User, Role } from "@/lib/types";

const SESSION_KEY = "gdu:session";

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (emailOrId: string, password: string, role?: Role) => { ok: boolean; error?: string; user?: User };
  logout: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) setUser(JSON.parse(raw));
    } catch {}
    setLoading(false);
  }, []);

  const login = (emailOrId: string, password: string, role?: Role) => {
    if (password !== DEMO_PASSWORD) return { ok: false, error: "Invalid password. Try GDU@123" };
    const u = DEMO_USERS.find(
      (x) =>
        x.email.toLowerCase() === emailOrId.toLowerCase() ||
        x.staffId.toLowerCase() === emailOrId.toLowerCase(),
    );
    if (!u) return { ok: false, error: "Account not found. Use a demo account." };
    // Super Admin can sign in under any role; everyone else must match their assigned role.
    if (role && u.role !== role && u.role !== "super_admin") {
      return { ok: false, error: "Selected role does not match this account. Pick the role this account is assigned to." };
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(u));
    setUser(u);
    return { ok: true, user: u };
  };

  const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  };

  return <Ctx.Provider value={{ user, loading, login, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}
