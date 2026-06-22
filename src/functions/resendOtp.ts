import { createClient } from "@insforge/sdk";
import { sendOtpEmail } from "../lib/emailService";
import { DATABASE_MODE } from "@/config/databaseMode";
import bcrypt from "bcryptjs";

const client = createClient({
  baseUrl:
    (import.meta.env?.VITE_INSFORGE_URL as string) || "https://4id29p5k.us-east.insforge.app",
  anonKey:
    (import.meta.env?.VITE_INSFORGE_ANON_KEY as string) ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub25iLCJpYXQiOjE3ODE1ODY3MDV9.V1lPDORh7qu-hpzuVm0IgiK2rpO3ulxcR0bzgXRURWc",
});

/** Browser-safe UUID using the Web Crypto API */
function generateId(): string {
  if (typeof globalThis !== "undefined" && globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  // Fallback: generate a v4-style UUID manually
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Resend OTP for a given staff ID, respecting resend limit.
 * Returns `{ success: boolean; emailSent: boolean; error?: string }`.
 */
export async function resendOtp(
  staffId: string,
): Promise<{ success: boolean; emailSent: boolean; error?: string }> {
  if (DATABASE_MODE === "mock") {
    return { success: true, emailSent: false };
  }

  try {
    // fetch staff record to get email & name
    const { data: staff, error: staffErr } = await client.database
      .from("staff")
      .select("email, full_name, role, department, staff_id")
      .eq("id", staffId)
      .maybeSingle();
    if (staffErr) throw staffErr;
    if (!staff) return { success: false, emailSent: false, error: "Staff not found" };

    // get current OTP record
    const { data: otpRec, error: otpErr } = await client.database
      .from("staff_otps")
      .select("id, resend_count")
      .eq("staff_id", staffId)
      .maybeSingle();
    if (otpErr) throw otpErr;
    const maxResend = 3;
    const currentResend = otpRec?.resend_count ?? 0;
    if (currentResend >= maxResend) {
      return { success: false, emailSent: false, error: "Resend limit reached" };
    }

    // generate new OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const hash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    // update or insert otp record
    if (otpRec) {
      await client.database
        .from("staff_otps")
        .update({
          otp_hash: hash,
          expires_at: expiresAt,
          used: false,
          resend_count: currentResend + 1,
        })
        .eq("id", otpRec.id);
    } else {
      await client.database.from("staff_otps").insert([
        {
          id: generateId(),
          staff_id: staffId,
          otp_hash: hash,
          expires_at: expiresAt,
          used: false,
          resend_count: 1,
        },
      ]);
    }

    // send email
    const { sent, error: emailErr } = await sendOtpEmail({
      email: staff.email,
      fullName: staff.full_name || "Staff Member",
      staffId: staff.staff_id || staffId,
      otp,
      action: "OTP Resend",
    });

    if (!sent) {
      console.error("[resendOtp] Email not delivered:", emailErr);
    }

    return { success: true, emailSent: sent };
  } catch (e: any) {
    console.error("resendOtp error", e);
    return { success: false, emailSent: false, error: e.message };
  }
}
