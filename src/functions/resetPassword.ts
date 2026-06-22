import { createClient } from "@insforge/sdk";
import bcrypt from "bcryptjs";
import {
  sendPasswordResetLinkEmail,
  sendPasswordChangedNotificationEmail,
} from "../lib/emailService";
import { DATABASE_MODE } from "@/config/databaseMode";

const client = createClient({
  baseUrl:
    (import.meta.env?.VITE_INSFORGE_URL as string) || "https://4id29p5k.us-east.insforge.app",
  anonKey:
    (import.meta.env?.VITE_INSFORGE_ANON_KEY as string) ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub25iLCJpYXQiOjE3ODE1ODY3MDV9.V1lPDORh7qu-hpzuVm0IgiK2rpO3ulxcR0bzgXRURWc",
});

/**
 * Reset a staff member's password.
 * Records the reset timestamp in DB and emails the staff a reset link (or notification if newPassword is set).
 * Returns emailSent flag so UI can warn if email delivery fails.
 */
export async function resetPassword(
  staffId: string,
  newPassword?: string,
  includePasswordInEmail?: boolean,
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

    // 2. Record reset timestamp and update Auth credential
    let authUpdated = false;
    if (newPassword) {
      try {
        const hash = await bcrypt.hash(newPassword, 10);
        const { error: updateError } = await client.database
          .from("staff")
          .update({
            password_hash: hash,
            password_reset_at: new Date().toISOString(),
          })
          .eq("id", staffId);

        if (!updateError) {
          authUpdated = true;
        } else {
          console.error("[resetPassword] DB password hash update error:", updateError);
        }
      } catch (hashError) {
        console.error("Failed to hash password:", hashError);
      }
    } else {
      await client.database
        .from("staff")
        .update({ password_reset_at: new Date().toISOString() })
        .eq("id", staffId)
        .then(({ error }) => {
          if (error) console.warn("[resetPassword] DB timestamp warn:", error);
        });
    }

    // 3. Send email
    let sent = false;
    let emailErr: string | undefined;

    if (newPassword) {
      const emailRes = await sendPasswordChangedNotificationEmail({
        email: staff.email,
        fullName: staff.full_name || "Staff Member",
        staffId: staff.staff_id || staffId,
        newPassword: includePasswordInEmail ? newPassword : undefined,
      });
      sent = emailRes.sent;
      emailErr = emailRes.error;
    } else {
      const emailRes = await sendPasswordResetLinkEmail({
        email: staff.email,
        fullName: staff.full_name || "Staff Member",
        staffId: staff.staff_id || staffId,
      });
      sent = emailRes.sent;
      emailErr = emailRes.error;
    }

    if (!sent) {
      console.error("[resetPassword] Email not delivered:", emailErr);
    }

    return { success: true, emailSent: sent };
  } catch (e: any) {
    console.error("[resetPassword] error:", e);
    return {
      success: false,
      emailSent: false,
      error: "Unable to reset password. Please try again.",
    };
  }
}
