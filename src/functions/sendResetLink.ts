import { createClient } from "@insforge/sdk";
import { sendPasswordResetLinkEmail } from "../lib/emailService";
import { DATABASE_MODE } from "@/config/databaseMode";

const client = createClient({
  baseUrl:
    (import.meta.env?.VITE_INSFORGE_URL as string) || "https://4id29p5k.us-east.insforge.app",
  anonKey:
    (import.meta.env?.VITE_INSFORGE_ANON_KEY as string) ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub25iLCJpYXQiOjE3ODE1ODY3MDV9.V1lPDORh7qu-hpzuVm0IgiK2rpO3ulxcR0bzgXRURWc",
});

/**
 * Send a secure password‑reset link to a staff member's email.
 * The link points to the `/invite` page where the OTP is verified and a new password is set.
 */
export async function sendResetLink(
  email: string,
): Promise<{ success: boolean; emailSent: boolean; error?: string }> {
  if (DATABASE_MODE === "mock") return { success: true, emailSent: false };

  try {
    // Find staff record by email to get staffId and name for the email template
    const { data: staff, error: staffErr } = await client.database
      .from("staff")
      .select("id, staff_id, full_name")
      .eq("email", email)
      .maybeSingle();

    if (staffErr) throw staffErr;
    if (!staff) return { success: false, emailSent: false, error: "Staff not found" };

    const { sent, error: emailErr } = await sendPasswordResetLinkEmail({
      email,
      fullName: staff.full_name || "Staff Member",
      staffId: staff.staff_id || staff.id,
    });

    if (!sent) {
      console.error("[sendResetLink] Email not delivered:", emailErr);
    }

    return { success: true, emailSent: sent };
  } catch (e: any) {
    console.error("sendResetLink error", e);
    return { success: false, emailSent: false, error: e.message };
  }
}
