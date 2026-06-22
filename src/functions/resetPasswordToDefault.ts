import { createClient } from "@insforge/sdk";
import bcrypt from "bcryptjs";
import { sendDefaultPasswordEmail } from "../lib/emailService";
import { DATABASE_MODE } from "@/config/databaseMode";

const client = createClient({
  baseUrl:
    (import.meta.env?.VITE_INSFORGE_URL as string) || "https://4id29p5k.us-east.insforge.app",
  anonKey:
    (import.meta.env?.VITE_INSFORGE_ANON_KEY as string) ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE1ODY3MDV9.V1lPDORh7qu-hpzuVm0IgiK2rpO3ulxcR0bzgXRURWc",
});

const DEFAULT_PASSWORD = "GDU@123";

/**
 * Reset a staff member's password to the default (GDU@123).
 * Records the reset in DB and emails the staff their new login details.
 * Returns emailSent flag so UI can warn if email delivery fails.
 */
export async function resetPasswordToDefault(
  staffId: string,
): Promise<{ success: boolean; emailSent: boolean; error?: string }> {
  if (DATABASE_MODE === "mock") return { success: true, emailSent: false };

  try {
    // 1. Get staff record
    const { data: staff, error: staffErr } = await client.database
      .from("staff")
      .select("id, email, full_name, staff_id")
      .eq("id", staffId)
      .maybeSingle();
    if (staffErr) throw staffErr;
    if (!staff) return { success: false, emailSent: false, error: "Staff not found." };

    // 2. Record the default password reset in DB
    const hash = await bcrypt.hash(DEFAULT_PASSWORD, 10);
    await client.database
      .from("staff")
      .update({
        password_reset_at: new Date().toISOString(),
        password_reset_to_default: true,
        password_hash: hash,
      })
      .eq("id", staffId)
      .then(({ error }) => {
        if (error) {
          console.warn("[resetPasswordToDefault] DB update warn:", error);
        }
      });

    // 3. Email the staff their default credentials
    const origin = typeof window !== "undefined" ? window.location.origin : "https://gdu.gov.ng";
    const { sent, error: emailErr } = await sendDefaultPasswordEmail({
      email: staff.email,
      fullName: staff.full_name || "Staff Member",
      staffId: staff.staff_id || staffId,
      defaultPassword: DEFAULT_PASSWORD,
      portalUrl: origin,
    });

    if (!sent) {
      console.error("[resetPasswordToDefault] Email not delivered:", emailErr);
    }

    return { success: true, emailSent: sent };
  } catch (e: any) {
    console.error("[resetPasswordToDefault] error:", e);
    return {
      success: false,
      emailSent: false,
      error: "Unable to reset password. Please try again.",
    };
  }
}
