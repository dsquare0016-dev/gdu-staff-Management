import { createClient } from "@insforge/sdk";
import { DATABASE_MODE } from "@/config/databaseMode";

const client = createClient({
  baseUrl:
    (import.meta.env?.VITE_INSFORGE_URL as string) || "https://4id29p5k.us-east.insforge.app",
  anonKey:
    (import.meta.env?.VITE_INSFORGE_ANON_KEY as string) ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub25iLCJpYXQiOjE3ODE1ODY3MDV9.V1lPDORh7qu-hpzuVm0IgiK2rpO3ulxcR0bzgXRURWc",
});

/**
 * Permanently deletes a staff member and all associated child records from the database.
 *
 * Deletion order (child records first to avoid FK constraint violations):
 *   1. staff_otps          – OTP/verification tokens
 *   2. attendance          – Attendance records
 *   3. allowances          – Allowance / payment requests
 *   4. payment_history     – Payment history rows
 *   5. notifications       – Notification records
 *   6. audit_logs          – Audit trail (staff-specific)
 *   7. tickets             – Support tickets raised by this staff
 *   8. documents           – Documents linked to this staff
 *   9. chat_messages       – Chat messages (soft cleanup: keep message, clear sender reference)
 *  10. staff               – Main staff profile record
 *
 * In mock mode the function returns success immediately; deletion from the
 * UI list is handled by the caller (`staff.tsx`).
 *
 * @param staffId The InsForge `id` (UUID) of the staff record to delete.
 */
export async function deleteStaffPermanently(
  staffId: string,
): Promise<{ success: boolean; error?: string }> {
  if (!staffId) {
    return { success: false, error: "Invalid staff ID." };
  }

  // In mock/local mode just return success; the UI handles the list removal.
  if (DATABASE_MODE === "mock") {
    return { success: true };
  }

  try {
    // ── Step 1: OTP records ──────────────────────────────────────────────────
    const { error: otpErr } = await client.database
      .from("staff_otps")
      .delete()
      .eq("staff_id", staffId);
    if (otpErr) {
      console.error("deleteStaffPermanently: failed to delete staff_otps", otpErr);
      // Non-fatal: continue if the table doesn't exist or has no rows
    }

    // ── Step 2: Attendance records ───────────────────────────────────────────
    const { error: attendanceErr } = await client.database
      .from("attendance")
      .delete()
      .eq("staff_id", staffId);
    if (attendanceErr) {
      console.error("deleteStaffPermanently: failed to delete attendance", attendanceErr);
    }

    // ── Step 3: Allowance / payment requests ─────────────────────────────────
    const { error: allowancesErr } = await client.database
      .from("allowances")
      .delete()
      .eq("staff_id", staffId);
    if (allowancesErr) {
      console.error("deleteStaffPermanently: failed to delete allowances", allowancesErr);
    }

    // ── Step 4: Payment history ───────────────────────────────────────────────
    const { error: paymentErr } = await client.database
      .from("payment_history")
      .delete()
      .eq("staff_id", staffId);
    if (paymentErr) {
      console.error("deleteStaffPermanently: failed to delete payment_history", paymentErr);
    }

    // ── Step 5: Notifications ─────────────────────────────────────────────────
    const { error: notifErr } = await client.database
      .from("notifications")
      .delete()
      .eq("staff_id", staffId);
    if (notifErr) {
      console.error("deleteStaffPermanently: failed to delete notifications", notifErr);
    }

    // ── Step 6: Audit logs (staff-specific) ───────────────────────────────────
    const { error: auditErr } = await client.database
      .from("audit_logs")
      .delete()
      .eq("staff_id", staffId);
    if (auditErr) {
      console.error("deleteStaffPermanently: failed to delete audit_logs", auditErr);
    }

    // ── Step 7: Support tickets ───────────────────────────────────────────────
    const { error: ticketsErr } = await client.database
      .from("tickets")
      .delete()
      .eq("staff_id", staffId);
    if (ticketsErr) {
      console.error("deleteStaffPermanently: failed to delete tickets", ticketsErr);
    }

    // ── Step 8: Documents ─────────────────────────────────────────────────────
    const { error: docsErr } = await client.database
      .from("documents")
      .delete()
      .eq("staff_id", staffId);
    if (docsErr) {
      console.error("deleteStaffPermanently: failed to delete documents", docsErr);
    }

    // ── Step 9: Chat messages (soft cleanup – nullify sender, keep message) ───
    // We intentionally do NOT delete chat messages to preserve conversation history.
    // Instead we clear the sender reference so existing threads remain intact.
    await client.database
      .from("chat_messages")
      .update({ from_staff_id: null })
      .eq("from_staff_id", staffId)
      .then(({ error: chatErr }) => {
        if (chatErr) {
          console.error("deleteStaffPermanently: failed to nullify chat_messages sender", chatErr);
        }
      });

    // ── Step 10: Main staff profile (Hard delete) ───────────
    const { error: staffErr } = await client.database.from("staff").delete().eq("id", staffId);

    if (staffErr) {
      console.error("deleteStaffPermanently: failed to deactivate staff record", staffErr);
      throw staffErr;
    }

    // Also update audit log to show deactivation
    await client.database.from("audit_logs").insert([
      {
        id: crypto.randomUUID(),
        user: "Super Admin",
        action: "Deactivated User",
        module: "Staff Management",
        datetime: new Date().toISOString(),
        status: "Success",
        ip: "127.0.0.1",
      },
    ]);

    return { success: true };
  } catch (e: any) {
    console.error("deleteStaffPermanently error:", e);
    return {
      success: false,
      error: "Unable to delete staff. Please try again.",
    };
  }
}
