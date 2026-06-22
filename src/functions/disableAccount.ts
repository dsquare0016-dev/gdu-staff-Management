import { createClient } from "@insforge/sdk";

const client = createClient({
  baseUrl:
    import.meta.env?.VITE_INSFORGE_URL ||
    process.env.VITE_INSFORGE_URL ||
    "https://4id29p5k.us-east.insforge.app",
  anonKey:
    import.meta.env?.VITE_INSFORGE_ANON_KEY ||
    process.env.VITE_INSFORGE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub25iLCJpYXQiOjE3ODE1ODY3MDV9.V1lPDORh7qu-hpzuVm0IgiK2rpO3ulxcR0bzgXRURWc",
});

/**
 * Disable or enable a staff account.
 * @param staffId The ID of the staff record (InsForge `id` field).
 * @param disable Pass `true` to disable the account, `false` to enable.
 */
export async function disableAccount(
  staffId: string,
  disable: boolean,
): Promise<{ success: boolean; error?: string }> {
  try {
    // 1. Update the `disabled` flag in the `staff` table.
    const { error: dbError } = await client.database
      .from("staff")
      .update({ disabled: disable })
      .eq("id", staffId);
    if (dbError) throw dbError;

    // 2. Optionally update Auth metadata – InsForge currently supports admin metadata updates via the auth service.
    //    If such an endpoint exists, you could call it like:
    // await client.auth.adminUpdateUser(staffId, { disabled });
    // For now we only toggle the DB flag.

    return { success: true };
  } catch (e: any) {
    console.error("disableAccount error", e);
    return { success: false, error: e.message };
  }
}
