import { createClient } from "@insforge/sdk";
import bcrypt from "bcryptjs";

const client = createClient({
  baseUrl:
    import.meta.env?.VITE_INSFORGE_URL ||
    process.env.VITE_INSFORGE_URL ||
    "https://4id29p5k.us-east.insforge.app",
  anonKey:
    import.meta.env?.VITE_INSFORGE_ANON_KEY ||
    process.env.VITE_INSFORGE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE1ODY3MDV9.V1lPDORh7qu-hpzuVm0IgiK2rpO3ulxcR0bzgXRURWc",
});

function generateSafeToken(length = 32): string {
  const bytes = new Uint8Array(length);
  if (typeof window !== "undefined" && window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else if (
    typeof globalThis !== "undefined" &&
    globalThis.crypto &&
    globalThis.crypto.getRandomValues
  ) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Verify the OTP for a given staff ID and optionally set a new password.
 * Returns a signed JWT token (placeholder) on success.
 */
export async function verifyOtp(
  staffId: string,
  otp: string,
  newPassword?: string,
): Promise<{ success: boolean; error?: string; token?: string }> {
  try {
    // Fetch OTP record for the staff
    const { data: record, error: fetchError } = await client.database
      .from("staff_otps")
      .select("id, otp_hash, expires_at, used")
      .eq("staff_id", staffId)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!record) return { success: false, error: "Invalid OTP." };
    if (record.used) return { success: false, error: "OTP already used." };
    if (new Date(record.expires_at) < new Date()) return { success: false, error: "OTP expired." };

    // Verify bcrypt hash
    const isMatch = await bcrypt.compare(otp, record.otp_hash);
    if (!isMatch) return { success: false, error: "Invalid OTP." };

    // Mark OTP as used
    const { error: updateError } = await client.database
      .from("staff_otps")
      .update({ used: true })
      .eq("id", record.id);
    if (updateError) throw updateError;

    // Update password if provided
    if (newPassword) {
      // Record password change intent in DB
      await client.database
        .from("staff")
        .update({ password_reset_at: new Date().toISOString() })
        .eq("id", staffId)
        .then(({ error }) => {
          if (error) console.warn("otpVerify: could not record password change", error);
        });

      // Actually update the auth user's password via admin client
      try {
        const admin = await import("../../src/lib/adminClient").then((m) => m.default);
        const { error: updateError } = await (admin.auth as any).admin.updateUserById(staffId, {
          password: newPassword,
        });
        if (updateError) throw updateError;
      } catch (adminError: any) {
        console.error(
          "Failed to update staff auth password via admin client during OTP verify:",
          adminError,
        );
        return {
          success: false,
          error: "Failed to update credentials. Please contact an administrator.",
        };
      }
    }

    // Generate a simple token (in real world use JWT signed with server secret)
    const token = generateSafeToken(32);
    return { success: true, token };
  } catch (e: any) {
    console.error("verifyOtp error", e);
    return { success: false, error: e.message };
  }
}
