import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { generateOtp } from "@/functions/otpGenerate";
import { verifyOtp } from "@/functions/otpVerify";
import insforgeClient from "@/lib/insforgeClient";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Mail, Lock, Eye, EyeOff, Shield, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { useBranding } from "@/lib/branding";
import { ROLES_LIST, DEMO_USERS, DEMO_PASSWORD } from "@/lib/mock/seed";
import type { Role } from "@/lib/types";
import leftBg from "@/assets/login_left_bg.png";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign in — GDU Staff Portal · Kogi State" },
      { name: "description", content: "Sign in to the Government Delivery Unit Staff Portal." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { user, login } = useAuth();
  const { branding } = useBranding();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>("staff");
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);

  // Forgot password flow state
  const [isResetting, setIsResetting] = useState(false);
  const [resetStep, setResetStep] = useState(1); // 1: Email, 2: OTP, 3: New Pass, 4: Success
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    if (user) navigate({ to: "/dashboard" });
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await login(email, pwd, role);
    if (!r.ok) {
      toast.error(r.error ?? "Sign-in failed");
      return;
    }
    if (remember) localStorage.setItem("gdu:remember", email);
    toast.success(`Welcome, ${r.user!.name.split(" ")[0]}`);
    navigate({ to: "/dashboard" });
  };

  // Forgot password flow handlers
  const [resetStaffId, setResetStaffId] = useState("");
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) return;

    // Find staff by email or staff ID
    try {
      let staffId = "";
      const { data: staff, error: staffErr } = await insforgeClient.database
        .from("staff")
        .select("id")
        .or(`email.ilike.${resetEmail},staff_id.ilike.${resetEmail}`)
        .maybeSingle();

      if (staff) {
        staffId = staff.id;
      } else {
        // Fallback to local storage sync
        let localStaffList: any[] = [];
        try {
          const raw = localStorage.getItem("gdu:staff");
          if (raw) localStaffList = JSON.parse(raw);
        } catch {}

        let foundLocally = null;
        if (!resetEmail.includes("@")) {
          foundLocally = localStaffList.find(
            (s) =>
              s.staffId?.toLowerCase() === resetEmail.toLowerCase() ||
              s.staff_id?.toLowerCase() === resetEmail.toLowerCase(),
          );
        } else {
          foundLocally = localStaffList.find(
            (s) => s.email?.toLowerCase() === resetEmail.toLowerCase(),
          );
        }

        if (foundLocally) {
          const profile = {
            id: foundLocally.id || String(Math.random()),
            staff_id: foundLocally.staffId || foundLocally.staff_id,
            full_name: foundLocally.fullName || foundLocally.full_name || foundLocally.name,
            email: foundLocally.email,
            phone: foundLocally.phone || "",
            role: foundLocally.role || "staff",
            department: foundLocally.department || "",
            position: foundLocally.position || "",
            status: foundLocally.status || "Active",
          };
          try {
            await insforgeClient.database.from("staff").upsert([profile]);
            staffId = profile.id;
          } catch (err) {
            console.error("Failed to auto-sync local staff for OTP:", err);
          }
        }
      }

      if (!staffId) {
        toast.error("Account not found. Please verify your email or staff ID.");
        return;
      }

      setResetStaffId(staffId);
      // Generate OTP
      const { success, error } = await generateOtp(staffId);
      if (!success) {
        toast.error(error ?? "Failed to send OTP");
        return;
      }
      setResetStep(2);
      toast.success("Verification code sent successfully! Check your inbox.");
    } catch (e: any) {
      toast.error(e.message ?? "Error during OTP generation");
    }
  };

  const handleOtpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetStaffId) return;
    const { success, error } = await verifyOtp(resetStaffId, resetOtp);
    if (success) {
      setResetStep(3);
      toast.success("OTP verified. You can now set a new password.");
    } else {
      toast.error(error ?? "Invalid verification code.");
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    if (!resetStaffId) return;
    // Verify OTP again with new password to set it
    const { success, error } = await verifyOtp(resetStaffId, resetOtp, newPassword);
    if (!success) {
      toast.error(error ?? "Failed to reset password");
      return;
    }
    setResetStep(4);
    toast.success("Password reset completed successfully!");
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left brand panel */}
      <div
        className="relative hidden lg:flex flex-col justify-between p-12 text-navy-foreground overflow-hidden"
        style={{
          backgroundImage: `url(${leftBg})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      >
        <div className="absolute inset-0 bg-navy/65 backdrop-blur-[1px] z-0" />
        <div
          className="absolute inset-0 opacity-20 z-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 30% 20%, rgba(255,255,255,0.15) 0%, transparent 40%), radial-gradient(circle at 70% 80%, rgba(212,175,55,0.18) 0%, transparent 40%)",
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.06] z-0"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.4) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <img
            src={branding.gduLogoUrl || "/favicon.ico"}
            alt="GDU"
            className="size-12 rounded-full object-contain bg-white/5 ring-2 ring-gold/60"
          />
          <div>
            <div className="text-sm font-semibold tracking-wide">Government Delivery Unit</div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-gold">
              {branding.tagline}
            </div>
          </div>
        </div>

        <div className="relative z-10 bg-navy/45 backdrop-blur-md border border-white/10 p-8 rounded-2xl shadow-2xl max-w-xl">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex items-end justify-start gap-5 mb-8"
          >
            <img
              src={branding.nigeriaCoatUrl}
              alt="Coat of Arms of Nigeria"
              className="size-16 rounded-full object-contain bg-white p-1 ring-2 ring-gold/70 shadow-lg"
            />
            <img
              src={branding.kogiSealUrl}
              alt="Kogi State Seal"
              className="size-24 rounded-full object-contain bg-white p-1 ring-4 ring-gold/80 shadow-xl -translate-y-1"
            />
            <img
              src={branding.gduLogoUrl}
              alt="GDU Logo"
              className="size-16 rounded-full object-contain bg-white p-1 ring-2 ring-gold/70 shadow-lg"
            />
          </motion.div>
          <h1 className="font-display text-3xl xl:text-4xl font-extrabold leading-tight uppercase text-white">
            {branding.heroTitle}
          </h1>
          <div className="mt-2 text-gold tracking-[0.25em] text-xs font-semibold uppercase">
            {branding.heroSubtitle}
          </div>
          <div className="mt-6 flex items-center gap-4 text-xs">
            <div className="flex-1 h-px bg-gold/30" />
            <Star className="size-3 text-gold fill-gold" />
            <div className="flex-1 h-px bg-gold/30" />
          </div>
          <p className="mt-4 italic text-white/90 text-sm font-medium">{branding.motto}</p>
        </div>

        <div className="relative z-10 text-[11px] text-white/60">
          {branding.footerText ||
            `© ${new Date().getFullYear()} Government Delivery Unit. All rights reserved.`}
        </div>
      </div>

      {/* Right form panel */}
      <div
        className="flex items-center justify-center p-6 lg:p-12 bg-background relative"
        style={
          branding.loginBgUrl
            ? {
                backgroundImage: `url(${branding.loginBgUrl})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }
            : undefined
        }
      >
        {branding.loginBgUrl && (
          <div className="absolute inset-0 bg-background/90 backdrop-blur-sm z-0" />
        )}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md relative z-10"
        >
          {!isResetting ? (
            <>
              <div className="text-center mb-8">
                <img
                  src={branding.gduLogoUrl}
                  alt="GDU"
                  className="mx-auto size-20 rounded-full object-contain bg-white p-1 ring-2 ring-gold/60 shadow-[var(--shadow-gold)] mb-4"
                />
                <h2 className="text-2xl font-bold font-display">
                  {branding.loginTitle || "GDU staff Login section"}
                </h2>
                <p className="text-sm text-muted-foreground mt-2">
                  {branding.loginSubtitle ||
                    "Access and manage the Government Delivery Unit administration system."}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label className="text-xs font-medium">User Role</Label>
                  <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                    <SelectTrigger className="mt-1.5 rounded-full border-gold/40 h-11">
                      <Shield className="size-4 text-gold mr-2" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLES_LIST.map((r) => (
                        <SelectItem key={r.role} value={r.role}>
                          {r.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs font-medium">Email Address or Staff ID</Label>
                  <div className="relative mt-1.5">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@gdu.gov.ng or GDU001"
                      className="pl-11 h-11 rounded-full"
                      required
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-xs font-medium">Password</Label>
                  <div className="relative mt-1.5">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                      value={pwd}
                      onChange={(e) => setPwd(e.target.value)}
                      type={show ? "text" : "password"}
                      placeholder="••••••••"
                      className="pl-11 pr-11 h-11 rounded-full"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShow(!show)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground"
                    >
                      {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox checked={remember} onCheckedChange={(v) => setRemember(!!v)} />
                    <span className="text-muted-foreground">Remember me</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsResetting(true);
                      setResetStep(1);
                      setResetEmail(email);
                    }}
                    className="text-gold hover:underline font-medium"
                  >
                    Forgot password?
                  </button>
                </div>

                <Button
                  type="submit"
                  className="w-full h-12 rounded-full bg-navy text-navy-foreground hover:bg-navy/90 font-semibold"
                >
                  Sign In to Portal
                </Button>
                <p className="text-center text-[11px] text-muted-foreground pt-2">
                  {branding.footerText ||
                    `© ${new Date().getFullYear()} Kogi State Government. All rights reserved.`}
                </p>
              </form>
            </>
          ) : (
            <Card className="p-6 border border-slate-100 dark:border-slate-800 shadow-xl rounded-2xl bg-card">
              <div className="text-center mb-6">
                <img
                  src={branding.gduLogoUrl}
                  alt="GDU"
                  className="mx-auto size-16 rounded-full object-contain bg-white p-1 ring-2 ring-gold/60 mb-3"
                />
                <h2 className="text-xl font-bold font-display">Reset Password</h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Follow the prompts to reset your portal password.
                </p>
              </div>

              {resetStep === 1 && (
                <form onSubmit={handleEmailSubmit} className="space-y-4">
                  <div>
                    <Label className="text-xs font-medium">Enter Email or Staff ID</Label>
                    <div className="relative mt-1.5">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                      <Input
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="name@gdu.gov.ng or GDU001"
                        className="pl-11 h-11 rounded-full text-sm"
                        required
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsResetting(false)}
                      className="flex-1 rounded-full"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1 bg-navy text-navy-foreground hover:bg-navy/90 rounded-full font-semibold"
                    >
                      Send OTP
                    </Button>
                  </div>
                </form>
              )}

              {resetStep === 2 && (
                <form onSubmit={handleOtpVerify} className="space-y-4">
                  <div className="text-center text-xs text-muted-foreground bg-amber-50/50 p-2.5 rounded-xl border border-amber-200/40">
                    Enter the verification code sent to{" "}
                    <strong className="text-foreground">{resetEmail}</strong>.<br />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Verification Code (OTP)</Label>
                    <Input
                      value={resetOtp}
                      onChange={(e) => setResetOtp(e.target.value)}
                      placeholder="Enter 4-digit code"
                      className="h-11 rounded-full text-center font-bold tracking-[0.4em] text-lg"
                      maxLength={4}
                      required
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setResetStep(1)}
                      className="flex-1 rounded-full"
                    >
                      Back
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1 bg-navy text-navy-foreground hover:bg-navy/90 rounded-full font-semibold"
                    >
                      Verify OTP
                    </Button>
                  </div>
                </form>
              )}

              {resetStep === 3 && (
                <form onSubmit={handlePasswordReset} className="space-y-4">
                  <div>
                    <Label className="text-xs font-medium">New Password</Label>
                    <div className="relative mt-1.5">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                      <Input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="pl-11 h-11 rounded-full text-sm"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Confirm New Password</Label>
                    <div className="relative mt-1.5">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                      <Input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="pl-11 h-11 rounded-full text-sm"
                        required
                      />
                    </div>
                  </div>
                  <Button
                    type="submit"
                    className="w-full h-11 bg-navy text-navy-foreground hover:bg-navy/90 rounded-full font-semibold"
                  >
                    Save New Password
                  </Button>
                </form>
              )}

              {resetStep === 4 && (
                <div className="text-center space-y-4">
                  <div className="size-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto text-lg font-bold">
                    ✓
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Your password has been successfully reset! You can now log in using your new
                    password.
                  </div>
                  <Button
                    type="button"
                    onClick={() => {
                      setIsResetting(false);
                      setPwd("");
                    }}
                    className="w-full h-11 bg-navy text-navy-foreground hover:bg-navy/90 rounded-full font-semibold"
                  >
                    Back to Login
                  </Button>
                </div>
              )}
            </Card>
          )}
        </motion.div>
      </div>
    </div>
  );
}
