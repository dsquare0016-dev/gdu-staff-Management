import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { DEMO_USERS, DEMO_PASSWORD } from "@/lib/mock/seed";
import type { User, Role } from "@/lib/types";
import insforgeClient from "@/lib/insforgeClient";
import { DATABASE_MODE } from "@/config/databaseMode";
import { uid } from "@/lib/store";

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
    let active = true;
    async function restoreSession() {
      try {
        if (DATABASE_MODE === "supabase") {
          // 1. Get current session from InsForge Auth
          const { data: authData } = await insforgeClient.auth.getCurrentUser();
          if (authData && authData.user && active) {
            // Fetch profile
            const { data: profileData } = await insforgeClient.database
              .from("staff")
              .select("*")
              .eq("email", authData.user.email)
              .maybeSingle();

            if (profileData) {
              const u: User = {
                id: profileData.id,
                email: profileData.email,
                name: profileData.full_name,
                role: profileData.role as Role,
                staffId: profileData.staff_id,
                department: profileData.department || "DG Office",
                position: profileData.position || "Staff",
                avatar: profileData.passport || undefined,
              };
              setUser(u);
              localStorage.setItem(SESSION_KEY, JSON.stringify(u));
            }
          } else {
            // Restore from localStorage session as a fallback if present
            const raw = localStorage.getItem(SESSION_KEY);
            if (raw && active) setUser(JSON.parse(raw));
            
            // Seed Super Admin if not present
            const { data: staffCheck } = await insforgeClient.database
              .from("staff")
              .select("id")
              .eq("email", "kogigdu@gmail.com")
              .maybeSingle();
            
            if (!staffCheck && active) {
              console.log("Seeding initial Super Admin auth...");
              let signUpData = null;
              try {
                const res = await insforgeClient.auth.signUp({
                  email: "kogigdu@gmail.com",
                  password: "GDU@kogi2026",
                  name: "GDU Super Admin"
                });
                signUpData = res.data;
              } catch (err) {
                console.error("Sign up failed for initial Super Admin:", err);
              }

              if (signUpData?.user) {
                const staffProfile = {
                  id: signUpData.user.id,
                  staff_id: "GDUADMIN",
                  full_name: "GDU Super Admin",
                  email: "kogigdu@gmail.com",
                  phone: "+2348000000000",
                  role: "super_admin",
                  status: "Active",
                  department: "DG Office",
                  position: "Super Administrator",
                  transfer_status: "Active / In Office",
                  mda: "GDU Office"
                };
                try {
                  await insforgeClient.database.from("staff").insert([staffProfile]);
                  console.log("Initial Super Admin seeded successfully.");
                } catch (err) {
                  console.error("Failed to insert initial Super Admin staff profile:", err);
                }
              }
            }
          }
        } else {
          // Restore mock session from localStorage
          const raw = localStorage.getItem(SESSION_KEY);
          if (raw && active) setUser(JSON.parse(raw));
        }
      } catch (err) {
        console.error("Session restore exception:", err);
      } finally {
        if (active) setLoading(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = async (emailOrId: string, password: string, role?: Role) => {
    let u: User | undefined;

    if (DATABASE_MODE === "supabase") {
      try {
        let email = emailOrId;
        // Resolve email if staffId is provided
        if (!emailOrId.includes("@")) {
          const { data: staffData } = await insforgeClient.database
            .from("staff")
            .select("email")
            .eq("staff_id", emailOrId)
            .maybeSingle();
          if (staffData && staffData.email) {
            email = staffData.email;
          } else {
            return { ok: false, error: `No staff profile found for Staff ID: ${emailOrId}` };
          }
        }

        // Login using InsForge Auth
        let { data: authData, error: authError } = await insforgeClient.auth.signInWithPassword({
          email,
          password
        });

        let bypassAuth = false;
        let profile = null;

        // Fetch profile from staff table to verify their role/staffId
        const { data: profileData } = await insforgeClient.database
          .from("staff")
          .select("*")
          .eq("email", email)
          .maybeSingle();
        profile = profileData;

        // 1. Seed Super Admin on the fly if needed (even if authError is verification error)
        if (email.toLowerCase() === "kogigdu@gmail.com" && password === "GDU@kogi2026") {
          bypassAuth = true;
          if (!profile) {
            console.log("Seeding super admin on first login attempt...");
            let signUpData = null;
            try {
              const res = await insforgeClient.auth.signUp({
                email: "kogigdu@gmail.com",
                password: "GDU@kogi2026",
                name: "GDU Super Admin"
              });
              signUpData = res.data;
            } catch (err) {
              console.error("Sign up failed for super admin:", err);
            }

            const superAdminProfileId = signUpData?.user?.id || uid();
            profile = {
              id: superAdminProfileId,
              staff_id: "GDUADMIN",
              full_name: "GDU Super Admin",
              email: "kogigdu@gmail.com",
              phone: "+2348000000000",
              role: "super_admin",
              status: "Active",
              department: "DG Office",
              position: "Super Administrator",
              transfer_status: "Active / In Office",
              mda: "GDU Office"
            };
            try {
              await insforgeClient.database.from("staff").insert([profile]);
            } catch (err) {
              console.error("Failed to insert super admin staff profile:", err);
            }
          }
        }

        // 2. If not seeded super admin, check if bypass is allowed for this role
        if (!bypassAuth && profile) {
          const isTrustedAdmin = ["super_admin", "admin", "dg", "technical_assistant", "ict"].includes(profile.role);
          let allowAdminBypass = false;
          let allowStaffBypass = false;
          try {
            const raw = localStorage.getItem("gdu:security_policies");
            if (raw) {
              const parsed = JSON.parse(raw);
              allowAdminBypass = !!parsed.allowUnverifiedAdminLogin;
              allowStaffBypass = !!parsed.allowUnverifiedStaffLogin;
            }
          } catch {}

          const isBypassAllowed = (isTrustedAdmin && allowAdminBypass) || (!isTrustedAdmin && allowStaffBypass);
          if (isBypassAllowed) {
            // Check password locally
            let storedPasswords: Record<string, string> = {};
            try {
              const rawPwds = localStorage.getItem("gdu:passwords");
              if (rawPwds) storedPasswords = JSON.parse(rawPwds);
            } catch {}
            const expectedPassword = storedPasswords[email.toLowerCase()] || storedPasswords[profile.staff_id.toLowerCase()] || DEMO_PASSWORD;
            if (password === expectedPassword) {
              bypassAuth = true;
            } else {
              return { ok: false, error: "Invalid password." };
            }
          }
        }

        if (authError && !bypassAuth) {
          return { ok: false, error: authError.message || "Invalid email or password." };
        }

        if ((authData && authData.user) || bypassAuth) {
          // If profile is missing, create it
          if (!profile) {
            profile = {
              id: authData?.user?.id || uid(),
              staff_id: "GDU" + Math.random().toString().slice(2, 5),
              full_name: authData?.user?.name || "GDU User",
              email: email,
              role: "staff",
              status: "Active",
              department: "DG Office",
              position: "Staff",
              transfer_status: "Active / In Office",
              mda: "GDU HQ",
              last_login_at: new Date().toISOString(),
              last_seen_at: new Date().toISOString(),
              login_count: 1,
              is_online: true,
            };
            try {
              await insforgeClient.database.from("staff").insert([profile]);
            } catch (err) {
              console.error("Failed to insert on-the-fly staff profile:", err);
            }
          } else {
            // Update tracking fields for existing staff
            const now = new Date().toISOString();
            await insforgeClient.database.from("staff").update({
              last_login_at: now,
              last_seen_at: now,
              is_online: true,
              login_count: (profile.login_count || 0) + 1,
            }).eq("id", profile.id);
          }

          u = {
            id: profile.id,
            email: profile.email,
            name: profile.full_name,
            role: profile.role as Role,
            staffId: profile.staff_id,
            department: profile.department || "DG Office",
            position: profile.position || "Staff",
            avatar: profile.passport || undefined,
          };
        }
      } catch (err: any) {
        console.error("Database auth exception:", err);
        return { ok: false, error: err.message || String(err) };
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

  const logout = async () => {
    // Update DB to mark user offline
    if (DATABASE_MODE === "supabase" && user) {
      try {
        await insforgeClient.database.from("staff").update({ is_online: false }).eq("id", user.id);
      } catch (e) {
        console.error("Failed to set is_online false on logout:", e);
      }
    }
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
    if (DATABASE_MODE === "supabase") {
      insforgeClient.auth.signOut().catch(err => console.error(err));
    }
  };

  return <Ctx.Provider value={{ user, loading, login, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}

export function useActiveUserCount() {
  const [count, setCount] = useState<number>(0);
  useEffect(() => {
    if (DATABASE_MODE !== "supabase") return;
    async function fetchCount() {
      const { count: c } = await insforgeClient.database
        .from("staff")
        .select("*", { count: "exact", head: true })
        .eq("is_online", true);
      if (c !== null) setCount(c);
    }
    fetchCount();
  }, []);
  return count;
}
