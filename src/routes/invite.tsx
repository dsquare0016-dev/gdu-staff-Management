import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { verifyOtp } from "@/functions/otpVerify";
import { useSearch } from "@tanstack/react-router";

/**
 * Invitation verification page.
 * The staff receives an email with a link: /invite?staffId=<id>
 * The page asks for the OTP (sent via email) and a new password.
 * On success, it logs the user in (placeholder) and redirects to login.
 */
export const Route = createFileRoute("/invite")({
  component: InvitePage,
});

function InvitePage() {
  // Extract staffId from query params
  const { staffId } = useSearch({ from: "/invite" }) as any;
  const navigate = useNavigate();

  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!staffId) {
      toast.error("Missing staff identifier in invitation link.");
    }
  }, [staffId]);

  const handleSubmit = async () => {
    if (!staffId) return;
    if (otp.trim().length === 0) {
      toast.error("Please enter the OTP you received via email.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const { success, error } = await verifyOtp(staffId as string, otp, newPassword);
      if (success) {
        toast.success("Your account has been verified and password set!");
        // Redirect to login page after a short delay
        setTimeout(() => navigate({ to: "/" }), 1500);
      } else {
        toast.error(error ?? "Verification failed.");
      }
    } catch (e: any) {
      toast.error(e.message ?? "Unexpected error during verification.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 space-y-4">
        <h1 className="text-2xl font-bold text-center">Set Your Password</h1>
        <p className="text-center text-sm text-muted-foreground">
          Enter the verification code sent to your email and choose a new password.
        </p>
        <div className="space-y-2">
          <label className="text-sm font-medium">Verification Code</label>
          <InputOTP maxLength={6} value={otp} onChange={setOtp}>
            <InputOTPGroup>
              <InputOTPSlot index={0} />
              <InputOTPSlot index={1} />
              <InputOTPSlot index={2} />
              <InputOTPSlot index={3} />
              <InputOTPSlot index={4} />
              <InputOTPSlot index={5} />
            </InputOTPGroup>
          </InputOTP>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">New Password</label>
          <Input
            type="password"
            placeholder="At least 8 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Confirm Password</label>
          <Input
            type="password"
            placeholder="Repeat password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
        <Button
          className="w-full bg-navy text-navy-foreground"
          onClick={handleSubmit}
          disabled={loading}
        >
          {loading ? "Verifying…" : "Verify & Set Password"}
        </Button>
      </Card>
    </div>
  );
}
