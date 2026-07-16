import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import adminClient from "../lib/adminClient";

export const syncStaffId = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      staffId: z.string(),
      authUid: z.string(),
    })
  )
  .handler(async ({ data }) => {
    try {
      console.log(`[syncStaffId] Syncing staff_id ${data.staffId} to auth_uid ${data.authUid}`);
      const { error } = await adminClient.database
        .from("staff")
        .update({ id: data.authUid })
        .eq("staff_id", data.staffId);
      
      if (error) {
        console.error("[syncStaffId] Database update error:", error);
        return { success: false, error: error.message };
      }
      
      return { success: true };
    } catch (e: any) {
      console.error("[syncStaffId] Exception occurred:", e);
      return { success: false, error: e.message || String(e) };
    }
  });
