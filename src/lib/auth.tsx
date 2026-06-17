import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { DEMO_USERS, DEMO_PASSWORD } from "@/lib/mock/seed";
import type { User, Role } from "@/lib/types";
import insforgeClient from "@/lib/insforgeClient";
import { DATABASE_MODE } from "@/config/databaseMode";

const SESSION_KEY = "gdu:session";

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (emailOrId: string, password: string, role?: Role) => Promise<{ ok: boolean; error?: string; user?: User }>;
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

  const login = async (emailOrId: string, password: string, role?: Role) => {
    let u: User | undefined;

    if (DATABASE_MODE === "supabase") {
      try {
        const { data, error } = await insforgeClient.database
          .from("staff")
          .select("*")
          .or(`email.ilike.${emailOrId},staff_id.ilike.${emailOrId}`)
          .maybeSingle();

        if (error) {
          console.error("Database auth error:", error);
        } else if (data) {
          u = {
            id: data.id,
            email: data.email,
            name: data.full_name,
            role: data.role as Role,
            staffId: data.staff_id,
            department: data.department || "DG Office",
            position: data.position || "Staff",
            avatar: data.passport || undefined,
          };
        }
      } catch (err) {
        console.error("Database auth exception, falling back to seed users:", err);
      }
    }

    // Fallback/Mock lookup
    if (!u) {
      const found = DEMO_USERS.find(
        (x) =>
          x.email.toLowerCase() === emailOrId.toLowerCase() ||
          x.staffId.toLowerCase() === emailOrId.toLowerCase(),
      );
      if (!found) return { ok: false, error: "Account not found. Use a valid staff email or ID." };
      u = found;
    }

    // Dynamic password verification from local storage
    let storedPasswords: Record<string, string> = {};
    try {
      const rawPwds = localStorage.getItem("gdu:passwords");
      if (rawPwds) storedPasswords = JSON.parse(rawPwds);
    } catch {}

    const customPwd = storedPasswords[u.email.toLowerCase()] || storedPasswords[u.staffId.toLowerCase()];
    const expectedPassword = customPwd || DEMO_PASSWORD;

    if (password !== expectedPassword) {
      return { ok: false, error: `Invalid password. Try ${expectedPassword === DEMO_PASSWORD ? "GDU@123" : "your new password"}` };
    }

    // Verify role locking
    // Only super_admin can login as any role; everyone else MUST match their assigned role.
    if (role && u.role !== role && u.role !== "super_admin") {
      return {
        ok: false,
        error: `Selected role (${role}) does not match this account's assigned role (${u.role}).`,
      };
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
