import { createClient } from "@insforge/sdk";

const client = createClient({
  baseUrl:
    (import.meta.env?.VITE_INSFORGE_URL as string) || "https://4id29p5k.us-east.insforge.app",
  anonKey:
    (import.meta.env?.VITE_INSFORGE_ANON_KEY as string) ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE1ODY3MDV9.V1lPDORh7qu-hpzuVm0IgiK2rpO3ulxcR0bzgXRURWc",
});

/**
 * Update a staff member's password directly using the admin SDK.
 */
export async function updateStaffPassword(
  staffId: string,
  newPassword: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!staffId || !newPassword) {
      return { success: false, error: "Missing staffId or newPassword" };
    }

    if (newPassword.length < 6) {
      return { success: false, error: "Password must be at least 6 characters long" };
    }

    // 1. Get the staff record from DB to verify they exist
    const { data: staff, error: staffErr } = await client.database
      .from("staff")
      .select("id, email, staff_id")
      .eq("id", staffId)
      .maybeSingle();

    if (staffErr) throw staffErr;
    if (!staff) {
      return { success: false, error: "Staff profile not found" };
    }

    // 2. Update the Auth credential using the admin client
    try {
      const admin = await import("../../src/lib/adminClient").then((m) => m.default);
      const { error: updateError } = await (admin.auth as any).admin.updateUserById(staff.id, {
        password: newPassword,
      });

      if (updateError) {
        throw updateError;
      }
    } catch (adminError: any) {
      console.error("Failed to update staff auth password via admin client:", adminError);
      return {
        success: false,
        error: "Failed to securely update credentials. Admin access required.",
      };
    }

    // 3. Log the password reset action (optional)
    await client.database
      .from("staff")
      .update({ password_reset_at: new Date().toISOString(), password_reset_to_default: false })
      .eq("id", staff.id);

    return { success: true };
  } catch (e: any) {
    console.error("[updateStaffPassword] error:", e);
    return { success: false, error: e.message || "Server error occurred" };
  }
}
