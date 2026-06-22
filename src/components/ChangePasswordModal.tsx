"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import client from "@/lib/insforgeClient";

interface ChangePasswordModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staffId: string; // InsForge user ID
}

export function ChangePasswordModal({ open, onOpenChange, staffId }: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  const handleChange = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error("All fields are required");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    try {
      // Get current logged in user from InsForge to ensure valid session
      const { data: authData } = await client.auth.getCurrentUser();

      // Fetch staff profile to get current password_hash
      const { data: profile } = await client.database
        .from("staff")
        .select("*")
        .eq("staff_id", staffId)
        .maybeSingle();

      if (!profile) {
        toast.error("Staff profile not found");
        return;
      }

      // Verify current password
      let isMatch = false;
      if (profile.password_hash) {
        // Compare with bcrypt
        const bcrypt = (await import("bcryptjs")).default;
        isMatch = await bcrypt.compare(currentPassword, profile.password_hash);
      } else {
        // Fallback to legacy password check
        let storedPasswords: Record<string, string> = {};
        try {
          const rawPwds = localStorage.getItem("gdu:passwords");
          if (rawPwds) storedPasswords = JSON.parse(rawPwds);
        } catch {}
        let expectedPassword =
          storedPasswords[profile.email.toLowerCase()] ||
          storedPasswords[profile.staff_id.toLowerCase()] ||
          "gdu@123";
        if (profile.role === "super_admin") {
          expectedPassword = "GDU@kogi2026";
        }
        isMatch =
          currentPassword === expectedPassword ||
          (profile.role !== "super_admin" &&
            (currentPassword === "gdu@123" || currentPassword === "GDU@123"));
      }

      if (!isMatch) {
        toast.error("Current password is incorrect");
        return;
      }

      // Hash new password
      const bcrypt = (await import("bcryptjs")).default;
      const hashedNewPassword = await bcrypt.hash(newPassword, 10);

      // Update password_hash in staff table
      const { error: updateError } = await client.database
        .from("staff")
        .update({ password_hash: hashedNewPassword })
        .eq("staff_id", staffId);

      if (updateError) throw updateError;

      // Also try to update InsForge Auth if user exists there
      if (authData?.user) {
        try {
          await (client.auth as any).updateUser({ password: newPassword });
        } catch (e) {
          console.warn("Could not sync password to auth user, but DB is updated.");
        }
      }

      toast.success("Password changed successfully");
      onOpenChange(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e: any) {
      console.error(e);
      toast.error(e.message ?? "Failed to change password. Please use the Reset Password link.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{/* Trigger handled by parent */}</DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Change Password</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 p-4">
          <div>
            <Label className="text-xs">Current Password</Label>
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <Label className="text-xs">New Password</Label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div>
            <Label className="text-xs">Confirm New Password</Label>
            <Input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="flex justify-end space-x-2 p-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleChange}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
