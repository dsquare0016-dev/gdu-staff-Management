import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { DEMO_USERS, DEMO_PASSWORD } from "@/lib/mock/seed";
import type { User, Role } from "@/lib/types";
import insforgeClient from "@/lib/insforgeClient";
import { DATABASE_MODE } from "@/config/databaseMode";
import { uid } from "@/lib/store";
import bcrypt from "bcryptjs";

const SESSION_KEY = "gdu:session";

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (
    emailOrId: string,
    password: string,
    role?: Role,
  ) => Promise<{ ok: boolean; error?: string; user?: User }>;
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
              // Sync mock ID with actual Auth UUID if they mismatch
              if (profileData.id !== authData.user.id) {
                try {
                  const { syncStaffId } = await import("@/functions/syncStaffId");
                  const syncRes = await syncStaffId({
                    data: {
                      staffId: profileData.staff_id,
                      authUid: authData.user.id,
                    }
                  });
                  if (syncRes.success) {
                    profileData.id = authData.user.id;
                  }
                } catch (e) {
                  console.error("[Auth Restore Sync] Failed:", e);
                }
              }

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
                  name: "GDU Super Admin",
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
                  mda: "GDU Office",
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
    let bypassAuth = false;

    if (DATABASE_MODE === "supabase") {
      try {
        let email = emailOrId;
        console.log(`[Auth Debug] Attempting login. Identifier: ${emailOrId}`);

        let profile = null;

        // If email is provided, try logging in first to bypass RLS issues for new users
        if (emailOrId.includes("@")) {
          console.log(`[Auth Debug] Attempting direct InsForge auth to bypass RLS...`);
          const { data: earlyAuthData, error: earlyAuthError } = await insforgeClient.auth.signInWithPassword({
            email: emailOrId,
            password,
          });
          
          if (!earlyAuthError && earlyAuthData.user) {
            console.log(`[Auth Debug] Early auth successful, fetching profile...`);
            const { data: staffData } = await insforgeClient.database
              .from("staff")
              .select("*")
              .eq("id", earlyAuthData.user.id)
              .maybeSingle();
            profile = staffData;
          }
        }

        // Fetch from DB using anon key if not found yet
        if (!profile) {
          if (!emailOrId.includes("@")) {
            console.log(`[Auth Debug] Searching DB by Staff ID...`);
            const { data: staffData } = await insforgeClient.database
              .from("staff")
              .select("*")
              .ilike("staff_id", emailOrId)
              .maybeSingle();
            profile = staffData;
          } else {
            console.log(`[Auth Debug] Searching DB by Email...`);
            const { data: staffData } = await insforgeClient.database
              .from("staff")
              .select("*")
              .ilike("email", emailOrId)
              .maybeSingle();
            profile = staffData;
          }
        }

        // Fallback to Local Storage if NOT in DB
        if (!profile) {
          console.log(`[Auth Debug] Profile not found in DB. Checking local fallback...`);
          let localStaffList: any[] = [];
          try {
            const raw = localStorage.getItem("gdu:staff");
            if (raw) localStaffList = JSON.parse(raw);
          } catch {}

          let foundLocally = null;
          if (!emailOrId.includes("@")) {
            foundLocally = localStaffList.find(
              (s) =>
                s.staffId?.toLowerCase() === emailOrId.toLowerCase() ||
                s.staff_id?.toLowerCase() === emailOrId.toLowerCase(),
            );
          } else {
            foundLocally = localStaffList.find(
              (s) => s.email?.toLowerCase() === emailOrId.toLowerCase(),
            );
          }

          if (foundLocally) {
            console.log(`[Auth Debug] Staff found locally! Proceeding to auto-sync...`);
            profile = {
              id: foundLocally.id || String(Math.random()),
              staff_id: foundLocally.staffId || foundLocally.staff_id,
              full_name: foundLocally.fullName || foundLocally.full_name || foundLocally.name,
              email: foundLocally.email,
              phone: foundLocally.phone || "",
              role: foundLocally.role || "staff",
              department: foundLocally.department || "",
              position: foundLocally.position || "",
              status: foundLocally.status || "Active",
            };
          }
        }

        if (!profile) {
          console.log(`[Auth Debug] No profile found locally or in DB.`);
          return { ok: false, error: `No staff profile found for: ${emailOrId}` };
        }

        email = profile.email;
        console.log(
          `[Auth Debug] Profile found. Status: ${profile.status}, Saved Role: ${profile.role}, Selected Role: ${role}`,
        );

        if (role && profile.role !== "super_admin" && role !== profile.role) {
          return {
            ok: false,
            error: `Login blocked: Selected role '${role}' does not match your registered role '${profile.role}'. Please select your correct role.`,
          };
        }

        if (profile.status === "Inactive") {
          return { ok: false, error: "Account is inactive." };
        }

        if (profile.is_verified === false) {
          // Allow super admin to bypass verification for bootstrap purposes
          if (profile.role !== "super_admin" && email.toLowerCase() !== "kogigdu@gmail.com") {
            // NOTE: We intentionally use staff.is_verified as the single source of truth for portal access.
            // InsForge Auth email_verified may remain false, but that does not affect portal access.
            return {
              ok: false,
              error:
                "Your portal access is currently unverified. Please contact an administrator to verify your account.",
            };
          }
        }

        // 1. Check Custom Password Hash First
        if (profile.password_hash) {
          const isMatch = await bcrypt.compare(password, profile.password_hash);

          if (isMatch) {
            console.log("[Auth Debug] Custom password hash matched.");
            bypassAuth = true;
          } else {
            return { ok: false, error: "Invalid password." };
          }
        }

        // Login using InsForge Auth
        let { data: authData, error: authError } = await insforgeClient.auth.signInWithPassword({
          email,
          password,
        });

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
                name: "GDU Super Admin",
              });
              signUpData = res.data;
            } catch (err) {
              console.error("Sign up failed for super admin:", err);
            }

            const superAdminProfileId = signUpData?.user?.id || uid();
            profile = {
              id: superAdminProfileId,
              staff_id: "GDU001",
              full_name: "GDU Super Admin",
              email: "kogigdu@gmail.com",
              phone: "+2348000000000",
              role: "super_admin",
              status: "Active",
              department: "DG Office",
              position: "Super Administrator",
              transfer_status: "Active / In Office",
              mda: "GDU Office",
            };
            try {
              await insforgeClient.database.from("staff").insert([profile]);
            } catch (err) {
              console.error("Failed to insert super admin staff profile:", err);
            }
          }
        }

        // 2. Auth Repair / Password Check
        if (!bypassAuth && profile) {
          let storedPasswords: Record<string, string> = {};
          try {
            const rawPwds = localStorage.getItem("gdu:passwords");
            if (rawPwds) storedPasswords = JSON.parse(rawPwds);
          } catch {}
          let expectedPassword =
            storedPasswords[email.toLowerCase()] ||
            storedPasswords[profile.staff_id.toLowerCase()] ||
            DEMO_PASSWORD;

          if (profile.role === "super_admin") {
            expectedPassword = "GDU@kogi2026";
          }

          if (authError) {
            if (
              password === expectedPassword ||
              (profile.role !== "super_admin" && (password === "gdu@123" || password === "GDU@123"))
            ) {
              console.log("Repairing missing auth profile for staff:", profile.email);
              const { data: signUpData, error: signUpError } = await insforgeClient.auth.signUp({
                email: profile.email,
                password: password,
                name: profile.full_name,
              });

              if (signUpData?.user) {
                bypassAuth = true;
                authError = null;
                authData = signUpData as any;
                try {
                  const admin = await import("../lib/adminClient").then((m) => m.default);
                  await admin.database
                    .from("auth.users")
                    .update({ email_verified: true })
                    .eq("id", signUpData.user.id);
                } catch (e) {}

                await insforgeClient.database
                  .from("staff")
                  .update({ id: signUpData.user.id })
                  .eq("staff_id", profile.staff_id);
                profile.id = signUpData.user.id;
              } else if (
                signUpError &&
                (signUpError.message.includes("already registered") ||
                  signUpError.message.includes("User already exists"))
              ) {
                console.log(
                  "[Auth Repair] User already registered in Auth. Bypassing Auth to allow login via fallback password.",
                );
                bypassAuth = true;
                authError = null;
              } else {
                return { ok: false, error: "Invalid password." };
              }
            } else {
              return { ok: false, error: "Invalid password." };
            }
          } else {
            const isTrustedAdmin = [
              "super_admin",
              "admin",
              "dg",
              "technical_assistant",
              "ict",
            ].includes(profile.role);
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

            const isBypassAllowed =
              (isTrustedAdmin && allowAdminBypass) || (!isTrustedAdmin && allowStaffBypass);
            if (isBypassAllowed && password === expectedPassword) {
              bypassAuth = true;
            }
          }
        }

        if (authError && !bypassAuth) {
          if (profile) return { ok: false, error: "Invalid password." };
          return { ok: false, error: "Staff profile not found." };
        }

        if ((authData && authData.user) || bypassAuth) {
          if (!profile) {
            if (email.toLowerCase() === "kogigdu@gmail.com") {
              return {
                ok: false,
                error: "Super Admin profile initialization failed. Please retry.",
              };
            }
            return { ok: false, error: "Your staff profile is missing. Contact Super Admin." };
          } else {
            // Update tracking fields for existing staff
            const now = new Date().toISOString();
            // Sync mock ID with actual Auth UUID if they mismatch
            if (authData?.user && profile.id !== authData.user.id) {
              try {
                const { syncStaffId } = await import("@/functions/syncStaffId");
                const syncRes = await syncStaffId({
                  data: {
                    staffId: profile.staff_id,
                    authUid: authData.user.id,
                  }
                });
                if (syncRes.success) {
                  profile.id = authData.user.id;
                }
              } catch (syncErr) {
                console.error("[Auth Login Sync] Failed:", syncErr);
              }
            }

            await insforgeClient.database
              .from("staff")
              .update({
                last_login_at: now,
                last_seen_at: now,
                is_online: true,
                login_count: (profile.login_count || 0) + 1,
              })
              .eq("id", profile.id);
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

      const customPwd =
        storedPasswords[u.email.toLowerCase()] || storedPasswords[u.staffId?.toLowerCase() || ""];
      const expectedPassword = customPwd || DEMO_PASSWORD;

      if (!bypassAuth && password !== expectedPassword) {
        return {
          ok: false,
          error: `Invalid password. Try ${expectedPassword === DEMO_PASSWORD ? "GDU@123" : "your new password"}`,
        };
      }
    }

    // Verify role locking
    // Only super_admin can login as any role; everyone else MUST match their assigned role.
    if (role && u.role !== "super_admin") {
      const normalizeRole = (r: string) => r.toLowerCase().replace(/ /g, "_");
      const normalizedURole = normalizeRole(u.role);
      const normalizedRole = normalizeRole(role);

      if (normalizedURole !== normalizedRole) {
        return {
          ok: false,
          error: `Selected role does not match your registered profile role. Please select ${u.role}.`,
        };
      }
    }

    localStorage.setItem(SESSION_KEY, JSON.stringify(u));
    setUser(u);
    return { ok: true, user: u };
  };

  const logout = async () => {
    // Step 1: Disconnect all Realtime channels
    try {
      if (DATABASE_MODE === "supabase") {
        await (insforgeClient.realtime as any).removeAllChannels();
      }
    } catch (e) {
      console.warn("Failed to remove channels:", e);
    }

    // Step 2 & 3: Timeout-protected network calls (DB update + Auth Sign Out)
    if (DATABASE_MODE === "supabase" && user) {
      const dbUpdate = insforgeClient.database.from("staff").update({ is_online: false }).eq("id", user.id);
      const signOutAction = insforgeClient.auth.signOut();
      
      const timeout = new Promise((resolve) => setTimeout(() => resolve("timeout"), 3000));
      
      try {
        await Promise.race([Promise.all([dbUpdate, signOutAction]), timeout]);
      } catch (e) {
        console.warn("Logout network operations failed or timed out:", e);
      }
    }

    // Step 4 & 5 & 6: Local Cleanup
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.clear();
    setUser(null);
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
