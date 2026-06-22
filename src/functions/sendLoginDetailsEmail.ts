import { createClient } from "@insforge/sdk";
import { sendLoginDetailsEmailTemplate } from "../lib/emailService";
import { DATABASE_MODE } from "@/config/databaseMode";

const client = createClient({
  baseUrl:
    (import.meta.env?.VITE_INSFORGE_URL as string) || "https://4id29p5k.us-east.insforge.app",
  anonKey:
    (import.meta.env?.VITE_INSFORGE_ANON_KEY as string) ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub25iLCJpYXQiOjE3ODE1ODY3MDV9.V1lPDORh7qu-hpzuVm0IgiK2rpO3ulxcR0bzgXRURWc",
});

/**
 * Send an email containing the staff member's login details.
 * Fetches full staff record from DB to populate the email template.
 */
export async function sendLoginDetailsEmail(
  email: string,
  fullName: string,
): Promise<{ success: boolean; emailSent: boolean; error?: string }> {
  // In mock mode, just return success
  if (DATABASE_MODE === "mock") return { success: true, emailSent: false };

  try {
    // Look up the staff record to get staffId and other details
    const { data: staff, error: staffErr } = await client.database
      .from("staff")
      .select("id, staff_id")
      .eq("email", email)
      .maybeSingle();

    if (staffErr) {
      console.warn("sendLoginDetailsEmail: could not fetch staff record", staffErr);
    }

    const portalUrl = typeof window !== "undefined" ? window.location.origin : "https://gdu.gov.ng";
    const staffId = staff?.staff_id || staff?.id || email;

    const { sent, error: emailErr } = await sendLoginDetailsEmailTemplate({
      email,
      fullName,
      staffId,
      portalUrl,
    });

    if (!sent) {
      console.error("[sendLoginDetailsEmail] Email not delivered:", emailErr);
    }

    return { success: true, emailSent: sent };
  } catch (e: any) {
    console.error("sendLoginDetailsEmail error", e);
    return {
      success: false,
      emailSent: false,
      error: "Unable to send login details email. Please try again.",
    };
  }
}
