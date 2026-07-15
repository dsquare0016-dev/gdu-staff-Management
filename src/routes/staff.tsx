// Trigger Vercel rebuild to deploy correct ShieldAlert imports
import { createFileRoute } from "@tanstack/react-router";
import { generateOtp } from "@/functions/otpGenerate";
import { resendOtp } from "@/functions/resendOtp";
import { resetPassword } from "@/functions/resetPassword";
import { resetPasswordToDefault } from "@/functions/resetPasswordToDefault";
import { sendResetLink } from "@/functions/sendResetLink";
import { deleteStaffPermanently } from "@/functions/deleteStaffPermanently";
import { disableAccount } from "@/functions/disableAccount";
import { sendLoginDetailsEmail } from "@/functions/sendLoginDetailsEmail";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal, type ConfirmVariant } from "@/components/ConfirmModal";
import { useCollection, uid } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { useMemo, useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Search,
  Plus,
  FileDown,
  Eye,
  Pencil,
  Trash2,
  UserCircle,
  Building2,
  Landmark,
  RefreshCw,
  Key,
  MoreHorizontal,
  ShieldOff,
  ShieldCheck,
  Mail,
  Link as LinkIcon,
  RotateCcw,
  Lock,
  UserMinus,
  Loader2,
  MailCheck,
  ShieldAlert,
} from "lucide-react";
import { DEPARTMENTS, ROLES_LIST } from "@/lib/mock/seed";
import { toast } from "sonner";
import type { Staff, Role } from "@/lib/types";
import { QRCode } from "@/components/QRCode";
import { fileToDataUrl } from "@/lib/branding";
import { Loader } from "@/components/Loader";
import insforgeClient from "@/lib/insforgeClient";
import { DATABASE_MODE } from "@/config/databaseMode";

export const Route = createFileRoute("/staff")({ component: StaffPage });

// Roles who can see the FULL staff list and view detailed records.
const FULL_ACCESS = ["super_admin", "admin", "dg", "ict", "technical_assistant"] as const;
// Roles who can add, edit, or toggle staff status.
const CAN_EDIT_STAFF = ["super_admin", "ict", "dg", "technical_assistant"] as const;
// Roles who can reassign roles / permissions.
const CAN_REASSIGN_ROLES = ["super_admin", "ict", "dg", "technical_assistant"] as const;

const maskSensitive = (val?: string) => {
  if (!val) return "—";
  if (val.length <= 4) return val;
  return "*".repeat(val.length - 4) + val.slice(-4);
};

function StaffPage() {
  const { user } = useAuth();
  const [staff, setStaff, loading, error] = useCollection("staff");
  const [departments] = useCollection("departments");
  const activeDepts = departments && departments.length > 0 ? departments : DEPARTMENTS;
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("all");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [transferFilter, setTransferFilter] = useState("all");
  const [viewing, setViewing] = useState<Staff | null>(null);
  const [viewingRank, setViewingRank] = useState("");
  const [editing, setEditing] = useState<Staff | null>(null);

  useEffect(() => {
    if (viewing) {
      setViewingRank(viewing.rank || "");
    }
  }, [viewing]);
  const [adding, setAdding] = useState(false);
  // Track which staff row + action is loading
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // ConfirmModal actions state
  const [modalAction, setModalAction] = useState<{
    type:
      | "delete"
      | "reset-password"
      | "reset-default"
      | "otp"
      | "resend-otp"
      | "reset-link"
      | "login-email"
      | "disable-account";
    staff: Staff;
  } | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [customPassword, setCustomPassword] = useState("");
  const [includePasswordInEmail, setIncludePasswordInEmail] = useState(false);

  // Compute ConfirmModal props dynamically based on the current modalAction
  const modalProps = useMemo(() => {
    if (!modalAction) return null;
    const { type, staff: s } = modalAction;
    const isDisabled = (s as any).disabled;

    switch (type) {
      case "delete":
        return {
          title: "Delete Staff Permanently",
          message: `Are you sure you want to permanently delete staff member ${s.fullName}? This action cannot be undone and will delete all related records.`,
          variant: "danger" as const,
          confirmLabel: "Delete Permanently",
          onConfirm: async () => {
            const { success, error } = await deleteStaffPermanently(s.id);
            if (success) {
              setStaff(staff.filter((x) => x.id !== s.id));
              toast.success("Staff permanently deleted");
            } else {
              toast.error(error || "Failed to delete staff.");
            }
          },
        };
      case "reset-password":
        return {
          title: "Reset Password",
          message: `Enter a new password to manually reset the password for ${s.fullName}.`,
          variant: "warning" as const,
          confirmLabel: "Reset Password",
          onConfirm: async () => {
            if (customPassword.length < 8) {
              toast.error("Password must be at least 8 characters.");
              throw new Error("Password too short");
            }
            const res = await resetPassword(s.id, customPassword, includePasswordInEmail);
            if (res.success) {
              // Save to local storage for local/bypass auth check
              let stored: Record<string, string> = {};
              try {
                stored = JSON.parse(localStorage.getItem("gdu:passwords") || "{}");
              } catch {}
              stored[s.email.toLowerCase()] = customPassword;
              stored[s.staffId.toLowerCase()] = customPassword;
              localStorage.setItem("gdu:passwords", JSON.stringify(stored));

              if (res.emailSent === false) {
                toast.warning(
                  "Password updated, but notification email could not be delivered. Please check email settings.",
                );
              } else {
                toast.success(`Password successfully changed and email sent to ${s.email}`);
              }
            } else {
              toast.error(res.error || "Failed to reset password.");
            }
          },
        };
      case "reset-default":
        return {
          title: "Reset to Default Password",
          message: `Are you sure you want to reset ${s.fullName}'s password to the default (GDU@123)? They will be notified by email.`,
          variant: "warning" as const,
          confirmLabel: "Reset to Default",
          onConfirm: async () => {
            const res = await resetPasswordToDefault(s.id);
            if (res.success) {
              // Save to local storage for local/bypass auth check
              let stored: Record<string, string> = {};
              try {
                stored = JSON.parse(localStorage.getItem("gdu:passwords") || "{}");
              } catch {}
              stored[s.email.toLowerCase()] = "GDU@123";
              stored[s.staffId.toLowerCase()] = "GDU@123";
              localStorage.setItem("gdu:passwords", JSON.stringify(stored));

              if (res.emailSent === false) {
                toast.warning(
                  "Password reset to default, but notification email could not be delivered. Please check email settings.",
                );
              } else {
                toast.success(`Password reset to default for ${s.fullName}`);
              }
            } else {
              toast.error(res.error || "Failed to reset password.");
            }
          },
        };
      case "otp":
        return {
          title: "Send Verification OTP",
          message: `Are you sure you want to generate and send a verification OTP to ${s.fullName} via email?`,
          variant: "info" as const,
          confirmLabel: "Send OTP",
          onConfirm: async () => {
            const res = await generateOtp(s.id);
            if (res.success) {
              if (res.emailSent === false) {
                toast.warning(
                  "OTP generated, but email could not be delivered. Please check email settings.",
                );
              } else {
                toast.success(`Verification OTP sent to ${s.email}`);
              }
            } else {
              toast.error(res.error || "Failed to send OTP.");
            }
          },
        };
      case "resend-otp":
        return {
          title: "Resend Verification OTP",
          message: `Resend verification OTP to ${s.fullName}?`,
          variant: "info" as const,
          confirmLabel: "Resend OTP",
          onConfirm: async () => {
            const res = await resendOtp(s.id);
            if (res.success) {
              if (res.emailSent === false) {
                toast.warning(
                  "OTP regenerated, but email could not be delivered. Please check email settings.",
                );
              } else {
                toast.success(`New OTP sent to ${s.email}`);
              }
            } else {
              toast.error(res.error || "Failed to resend OTP.");
            }
          },
        };
      case "reset-link":
        return {
          title: "Send Password Reset Link",
          message: `Send a secure password reset link to ${s.fullName} at ${s.email}?`,
          variant: "info" as const,
          confirmLabel: "Send Reset Link",
          onConfirm: async () => {
            const res = await sendResetLink(s.email);
            if (res.success) {
              if (res.emailSent === false) {
                toast.warning(
                  "Reset link created, but email could not be delivered. Please check email settings.",
                );
              } else {
                toast.success(`Reset link sent to ${s.email}`);
              }
            } else {
              toast.error(res.error || "Failed to send reset link.");
            }
          },
        };
      case "login-email":
        return {
          title: "Send Login Details",
          message: `Send login instructions and portal details to ${s.fullName} at ${s.email}?`,
          variant: "info" as const,
          confirmLabel: "Send Login Details",
          onConfirm: async () => {
            const res = await sendLoginDetailsEmail(s.email, s.fullName);
            if (res.success) {
              if (res.emailSent === false) {
                toast.warning(
                  "Login details generated, but email could not be delivered. Please check email settings.",
                );
              } else {
                toast.success(`Login details sent to ${s.email}`);
              }
            } else {
              toast.error(res.error || "Failed to send login details.");
            }
          },
        };
      case "disable-account":
        return {
          title: `${isDisabled ? "Enable" : "Disable"} Account`,
          message: `Are you sure you want to ${isDisabled ? "enable" : "disable"} the account for ${s.fullName}? ${isDisabled ? "They will be able to log in again." : "They will be blocked from logging in."}`,
          variant: isDisabled ? ("info" as const) : ("warning" as const),
          confirmLabel: isDisabled ? "Enable Account" : "Disable Account",
          onConfirm: async () => {
            const { success, error } = await disableAccount(s.id, !isDisabled);
            if (success) {
              setStaff(
                staff.map((x) => (x.id === s.id ? { ...(x as any), disabled: !isDisabled } : x)),
              );
              toast.success(`Account ${isDisabled ? "enabled" : "disabled"} for ${s.fullName}`);
            } else {
              toast.error(error || "Unable to update account status. Please try again.");
            }
          },
        };
      default:
        return null;
    }
  }, [modalAction, staff, customPassword, includePasswordInEmail]);

  /** Helper: run an async staff action with loading state + toast feedback */
  const runAction = useCallback(
    async (
      key: string,
      fn: () => Promise<{ success: boolean; error?: string }>,
      successMsg: string,
    ) => {
      setActionLoading(key);
      try {
        const { success, error } = await fn();
        if (success) {
          toast.success(successMsg);
        } else {
          console.error(`[${key}] failed:`, error);
          toast.error("Unable to complete action. Please try again.");
        }
      } catch (e: any) {
        console.error(`[${key}] exception:`, e);
        toast.error("Unable to complete action. Please try again.");
      } finally {
        setActionLoading(null);
      }
    },
    [],
  );

  const hasFullAccess = user ? FULL_ACCESS.includes(user.role as any) : false;
  const canEditStaff = user ? CAN_EDIT_STAFF.includes(user.role as any) : false;
  const canReassignRoles = user ? CAN_REASSIGN_ROLES.includes(user.role as any) : false;

  // Non-privileged users only see their own record.
  const scoped = user
    ? hasFullAccess
      ? staff
      : staff.filter((s) => s.staffId === user.staffId)
    : [];

  const filtered = useMemo(
    () =>
      scoped.filter(
        (s) =>
          (q === "" ||
            s.fullName.toLowerCase().includes(q.toLowerCase()) ||
            s.staffId.toLowerCase().includes(q.toLowerCase())) &&
          (dept === "all" || s.department === dept) &&
          (role === "all" || s.role === role) &&
          (status === "all" || s.status === status) &&
          (transferFilter === "all" || s.transferStatus === transferFilter),
      ),
    [scoped, q, dept, role, status, transferFilter],
  );

  if (!user || loading) {
    return <Loader />;
  }

  if (error) {
    return (
      <AppShell title={hasFullAccess ? "Staff Management" : "My Staff Record"}>
        <div className="p-4 text-red-600 bg-red-100 rounded">
          Failed to load staff records: {error}
        </div>
      </AppShell>
    );
  }

  const addStaff = async (data: Partial<Staff>) => {
    const newSId = data.staffId || `GDU${String(staff.length + 1).padStart(3, "0")}`;
    const newS: Staff = {
      id: uid(),
      staffId: newSId,
      fullName: data.fullName || "New Staff",
      email: data.email || "new@gdu.gov.ng",
      phone: data.phone || "",
      rank: data.rank || "Officer II",
      gradeLevel: data.gradeLevel || "GL 8",
      step: data.step || "Step 1",
      department: data.department || "Administration",
      position: data.position || "Officer",
      role: (data.role as Role) || "staff",
      employmentDate: new Date().toISOString().slice(0, 10),
      qualification: data.qualification || "B.Sc",
      gender: (data.gender as any) || "Male",
      dob: data.dob || "1990-01-01",
      state: data.state || "Kogi",
      lga: data.lga || "Lokoja",
      address: data.address || "",
      nextOfKin: data.nextOfKin || "",
      nextOfKinPhone: data.nextOfKinPhone || "",
      nextOfKinRelationship: data.nextOfKinRelationship || "",
      nextOfKinAddress: data.nextOfKinAddress || "",
      accountName: data.accountName || "",
      bankName: data.bankName || "",
      accountNumber: data.accountNumber || "",
      status: "Active",
      mda: data.mda || "",
      psn: data.psn || "",
      nin: data.nin || "",
      bvn: data.bvn || "",
      transferStatus: data.transferStatus || "Active / In Office",
    };

    if (DATABASE_MODE === "supabase") {
      try {
        const tempPassword = "GDU@123";
        toast.loading("Creating staff auth account...", { id: "register-staff" });

        // 1. Create auth user in InsForge Auth
        const { data: authData, error: authError } = await insforgeClient.auth.signUp({
          email: newS.email,
          password: tempPassword,
          name: newS.fullName,
        });
        // Ensure email is marked as verified and set default password (already set)
        if (authData?.user?.id) {
          try {
            const admin = await import("../lib/adminClient").then((m) => m.default);
            await admin.database
              .from("auth.users")
              .update({ email_verified: true })
              .eq("id", authData.user.id);
          } catch (e) {
            console.error("Failed to set email_verified:", e);
          }
        }

        if (authError) {
          toast.error(`Auth creation failed: ${authError.message}`, { id: "register-staff" });
          return;
        }

        if (authData?.user) {
          newS.id = authData.user.id;
        }

        // 2. Add to collection
        setStaff([newS, ...staff]);

        // 3. Generate OTP
        const { success: otpSuccess, error: otpError } = await generateOtp(newS.id);
        if (!otpSuccess) {
          console.error("Failed to generate OTP:", otpError);
        }

        // 4. Send login details email
        const emailRes = await sendLoginDetailsEmail(newS.email, newS.fullName);
        if (emailRes.success) {
          if (emailRes.emailSent === false) {
            toast.warning(
              "Login details generated, but email could not be delivered. Please check SMTP settings.",
            );
          } else {
            toast.success(`Login details sent to ${newS.email}`);
          }
        } else {
          toast.error(emailRes.error || "Failed to send login details email.");
        }

        toast.success(`Staff registered! Temporary Password: ${tempPassword}`, {
          id: "register-staff",
          duration: 10000,
        });
        setAdding(false);
      } catch (err: any) {
        console.error("Staff registration failed:", err);
        toast.error(`Failed to register staff: ${err.message || String(err)}`, {
          id: "register-staff",
        });
      }
    } else {
      setStaff([newS, ...staff]);
      toast.success("Staff added successfully");
      setAdding(false);
    }
  };

  const toggleStatus = (s: Staff) => {
    setStaff(
      staff.map((x) =>
        x.id === s.id ? { ...x, status: x.status === "Active" ? "Inactive" : "Active" } : x,
      ),
    );
    toast.success(`${s.fullName} ${s.status === "Active" ? "deactivated" : "activated"}`);
  };

  const toggleVerification = async (s: Staff) => {
    const nextVal = !s.is_verified;
    setStaff(staff.map((x) => (x.id === s.id ? { ...x, is_verified: nextVal } : x)));

    if (DATABASE_MODE === "supabase" && s.id) {
      try {
        const admin = await import("@/lib/adminClient").then((m) => m.default);
        // depending on what permissions the key has.
        try {
          await admin.database
            .from("auth.users")
            .update({ email_verified: nextVal })
            .eq("id", s.id);
        } catch {}
      } catch (err) {
        console.warn("Failed to update auth.users email_verified flag", err);
      }
    }

    toast.success(`${s.fullName}'s email is now ${nextVal ? "verified" : "unverified"}`);
  };

  const saveEdit = async (data: Partial<Staff>, newPassword?: string) => {
    if (!editing) return;

    if (newPassword && DATABASE_MODE === "supabase") {
      try {
        toast.loading("Updating password securely...", { id: "update-pwd" });
        const { updateStaffPassword } = await import("@/functions/updateStaffPassword");
        const res = await updateStaffPassword(editing.id, newPassword);

        if (!res.success) {
          throw new Error(res.error || "Failed to update password");
        }
        toast.success("Password updated securely via Admin.", { id: "update-pwd" });
      } catch (err: any) {
        console.error("Password update error:", err);
        toast.error(`Failed to update password: ${err.message}`, { id: "update-pwd" });
        return; // Stop if password update fails
      }
    }

    setStaff(staff.map((x) => (x.id === editing.id ? ({ ...x, ...data } as Staff) : x)));
    toast.success("Staff updated");
    setEditing(null);
  };

  const deleteStaff = async (s: Staff) => {
    setModalAction({ type: "delete", staff: s });
  };

  const exportCSV = () => {
    if (filtered.length === 0) {
      toast.error("No staff records to export.");
      return;
    }
    const headers = [
      "Staff ID",
      "Full Name",
      "Email",
      "Phone",
      "Department",
      "Position",
      "Grade Level",
      "Step",
      "Role",
      "Status",
      "Employment Date",
      "Gender",
      "Retirement Date",
    ];
    const rows = filtered.map((s) => [
      s.staffId,
      s.fullName,
      s.email,
      s.phone,
      s.department,
      s.position,
      s.gradeLevel,
      s.step,
      s.role,
      s.status,
      s.employmentDate,
      s.gender,
      s.retirementDate || "N/A",
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gdu_nominal_roll.csv";
    a.click();
    toast.success("Nominal roll exported as CSV!");
  };

  const exportPDF = () => {
    const content = `<html><head><title>GDU Nominal Roll</title><style>body{font-family:Arial,sans-serif;font-size:12px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:6px 8px}th{background:#1e3a8a;color:white}tr:nth-child(even){background:#f5f5f5}</style></head><body><h2 style="color:#1e3a8a">GDU Staff Nominal Roll</h2><p>Generated: ${new Date().toLocaleString()}</p><table><thead><tr><th>Staff ID</th><th>Full Name</th><th>Department</th><th>Position</th><th>Grade</th><th>Role</th><th>Status</th></tr></thead><tbody>${filtered.map((s) => `<tr><td>${s.staffId}</td><td>${s.fullName}</td><td>${s.department}</td><td>${s.position}</td><td>${s.gradeLevel} ${s.step}</td><td>${s.role}</td><td>${s.status}</td></tr>`).join("")}</tbody></table></body></html>`;
    const w = window.open("", "_blank")!;
    w.document.write(content);
    w.document.close();
    w.focus();
    w.print();
    toast.success("Nominal roll print dialog opened!");
  };

  return (
    <AppShell title={hasFullAccess ? "Staff Management" : "My Staff Record"}>
      {!hasFullAccess && (
        <Card className="p-3 mb-4 text-xs text-muted-foreground bg-muted/30">
          You can only view your own staff record. Contact Admin or ICT for changes.
        </Card>
      )}
      {hasFullAccess && (
        <Card className="p-4 mb-4">
          <div className="flex flex-col lg:flex-row gap-2 lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by name or staff ID…"
                className="pl-9"
              />
            </div>
            <Select value={dept} onValueChange={setDept}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {activeDepts.map((d) => (
                  <SelectItem key={d.id} value={d.name}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                {ROLES_LIST.map((r) => (
                  <SelectItem key={r.role} value={r.role}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
            <Select value={transferFilter} onValueChange={setTransferFilter}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Transfer Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Transfer Status</SelectItem>
                <SelectItem value="Active / In Office">Active / In Office</SelectItem>
                <SelectItem value="Transferred In">Transferred In</SelectItem>
                <SelectItem value="Transferred Out">Transferred Out</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={exportPDF} className="h-9 gap-1.5">
              <FileDown className="size-4" />
              PDF
            </Button>
            <Button variant="outline" onClick={exportCSV} className="h-9 gap-1.5">
              <FileDown className="size-4" />
              Excel
            </Button>
            {canEditStaff && (
              <Dialog open={adding} onOpenChange={setAdding}>
                <DialogTrigger asChild>
                  <Button className="bg-navy text-navy-foreground hover:bg-navy/90">
                    <Plus className="size-4 mr-2" />
                    Add Staff
                  </Button>
                </DialogTrigger>
                <StaffFormDialog
                  title="Add New Staff Member"
                  onSubmit={addStaff}
                  submitLabel="Register Staff"
                  canReassignRoles={canReassignRoles}
                  nextStaffId={`GDU${String(staff.length + 1).padStart(3, "000")}`}
                />
              </Dialog>
            )}
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="text-left p-3">Staff</th>
                <th className="text-left p-3">Staff ID</th>
                <th className="text-left p-3">Department</th>
                <th className="text-left p-3">Mother MDA</th>
                <th className="text-left p-3">Grade</th>
                <th className="text-left p-3">Transfer Status</th>
                <th className="text-left p-3">Role</th>
                <th className="text-left p-3">Status</th>
                <th className="text-right p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-t hover:bg-muted/30">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <div className="size-9 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-xs font-semibold overflow-hidden">
                        {s.passport ? (
                          <img
                            src={s.passport}
                            alt={s.fullName}
                            className="size-full object-cover"
                          />
                        ) : (
                          s.fullName
                            .split(" ")
                            .map((n: string) => n[0])
                            .slice(0, 2)
                            .join("")
                        )}
                      </div>
                      <div>
                        <div className="font-medium">{s.fullName}</div>
                        <div className="text-xs text-muted-foreground">{s.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 font-mono text-xs">{s.staffId}</td>
                  <td className="p-3">{s.department}</td>
                  <td className="p-3 text-xs">{s.mda || "—"}</td>
                  <td className="p-3">
                    {s.gradeLevel} · {s.step}
                  </td>
                  <td className="p-3">
                    <Badge
                      variant="outline"
                      className={
                        s.transferStatus === "Active / In Office"
                          ? "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/30"
                          : s.transferStatus === "Transferred In"
                            ? "border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-900 dark:bg-purple-950/30"
                            : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/30"
                      }
                    >
                      {s.transferStatus || "Active / In Office"}
                    </Badge>
                  </td>
                  <td className="p-3">
                    <Badge variant="outline">
                      {ROLES_LIST.find((r) => r.role === s.role)?.label ?? s.role}
                    </Badge>
                  </td>
                  <td className="p-3">
                    <Badge
                      className={
                        s.status === "Active"
                          ? "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20"
                          : "bg-rose-500/15 text-rose-700"
                      }
                    >
                      {s.status}
                    </Badge>
                  </td>
                  <td className="p-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          title="More actions"
                        >
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56">
                        {/* ── View ── */}
                        <DropdownMenuLabel className="text-xs text-muted-foreground font-normal pb-1">
                          Staff Actions
                        </DropdownMenuLabel>
                        <DropdownMenuItem
                          onClick={() => setViewing(s)}
                          className="cursor-pointer gap-2"
                        >
                          <Eye className="size-4" /> View Profile
                        </DropdownMenuItem>

                        {canEditStaff && (
                          <DropdownMenuItem
                            onClick={() => setEditing(s)}
                            className="cursor-pointer gap-2"
                          >
                            <Pencil className="size-4" /> Edit Staff
                          </DropdownMenuItem>
                        )}

                        {canEditStaff && (
                          <DropdownMenuItem
                            onClick={() => toggleStatus(s)}
                            className="cursor-pointer gap-2"
                          >
                            <UserMinus className="size-4" />
                            {s.status === "Active" ? "Deactivate Account" : "Activate Account"}
                          </DropdownMenuItem>
                        )}

                        {/* ── Security actions ── */}
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel className="text-xs text-muted-foreground font-normal pb-1">
                          Security
                        </DropdownMenuLabel>

                        {canEditStaff && (
                          <DropdownMenuItem
                            onClick={() => toggleVerification(s)}
                            className="cursor-pointer gap-2"
                          >
                            <MailCheck className="size-4" />
                            {s.is_verified
                              ? "Revoke Portal Access"
                              : "Verify Portal Access Manually"}
                          </DropdownMenuItem>
                        )}

                        {canEditStaff && (
                          <DropdownMenuItem
                            onClick={() => {
                              setCustomPassword("");
                              setIncludePasswordInEmail(false);
                              setModalAction({ type: "reset-password", staff: s });
                            }}
                            className="cursor-pointer gap-2"
                          >
                            <Lock className="size-4" />
                            Reset Password
                          </DropdownMenuItem>
                        )}

                        {user?.role === "super_admin" && (
                          <DropdownMenuItem
                            onClick={() => {
                              setModalAction({ type: "reset-default", staff: s });
                            }}
                            className="cursor-pointer gap-2"
                          >
                            <RotateCcw className="size-4" />
                            Reset to Default Password
                          </DropdownMenuItem>
                        )}

                        {(user?.role === "super_admin" || canEditStaff) && (
                          <DropdownMenuItem
                            onClick={() => {
                              setModalAction({ type: "otp", staff: s });
                            }}
                            className="cursor-pointer gap-2"
                          >
                            <Key className="size-4" />
                            Send Verification OTP
                          </DropdownMenuItem>
                        )}

                        {canEditStaff && (
                          <DropdownMenuItem
                            onClick={() => {
                              setModalAction({ type: "resend-otp", staff: s });
                            }}
                            className="cursor-pointer gap-2"
                          >
                            <RefreshCw className="size-4" />
                            Resend OTP
                          </DropdownMenuItem>
                        )}

                        {/* ── Email actions ── */}
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel className="text-xs text-muted-foreground font-normal pb-1">
                          Email
                        </DropdownMenuLabel>

                        {user?.role === "super_admin" && (
                          <DropdownMenuItem
                            onClick={() => {
                              setModalAction({ type: "reset-link", staff: s });
                            }}
                            className="cursor-pointer gap-2"
                          >
                            <LinkIcon className="size-4" />
                            Send Password Reset Link
                          </DropdownMenuItem>
                        )}

                        {user?.role === "super_admin" && (
                          <DropdownMenuItem
                            onClick={() => {
                              setModalAction({ type: "login-email", staff: s });
                            }}
                            className="cursor-pointer gap-2"
                          >
                            <Mail className="size-4" />
                            Send Login Details Email
                          </DropdownMenuItem>
                        )}

                        {/* ── Danger zone ── */}
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel className="text-xs text-muted-foreground font-normal pb-1">
                          Danger Zone
                        </DropdownMenuLabel>

                        {user?.role === "super_admin" && (
                          <DropdownMenuItem
                            onClick={() => {
                              setModalAction({ type: "disable-account", staff: s });
                            }}
                            className="cursor-pointer gap-2 text-amber-600 focus:text-amber-700 focus:bg-amber-50 dark:focus:bg-amber-950/30"
                          >
                            {(s as any).disabled ? (
                              <ShieldCheck className="size-4" />
                            ) : (
                              <ShieldOff className="size-4" />
                            )}
                            {(s as any).disabled ? "Enable Account" : "Disable Account"}
                          </DropdownMenuItem>
                        )}

                        {canEditStaff && (
                          <DropdownMenuItem
                            onClick={() => deleteStaff(s)}
                            className="cursor-pointer gap-2 text-rose-600 focus:text-rose-700 focus:bg-rose-50 dark:focus:bg-rose-950/30"
                          >
                            <Trash2 className="size-4" />
                            Delete Staff Permanently
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-muted-foreground">
                    No staff match the filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={!!viewing} onOpenChange={() => setViewing(null)}>
        <DialogContent className="max-w-2xl">
          {viewing && (
            <>
              <DialogHeader>
                <DialogTitle>Staff Profile</DialogTitle>
              </DialogHeader>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-4 col-span-1 text-center flex flex-col items-center">
                  <div className="size-24 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-2xl font-bold overflow-hidden shadow-sm">
                    {viewing.passport ? (
                      <img
                        src={viewing.passport}
                        alt={viewing.fullName}
                        className="size-full object-cover"
                      />
                    ) : (
                      viewing.fullName
                        .split(" ")
                        .map((n: string) => n[0])
                        .slice(0, 2)
                        .join("")
                    )}
                  </div>
                  <div className="mt-3 font-semibold">{viewing.fullName}</div>
                  <div className="text-xs text-muted-foreground">{viewing.position}</div>

                  <div className="mt-3 flex flex-wrap gap-2 justify-center">
                    <Badge
                      variant={viewing.id ? "default" : "secondary"}
                      className={viewing.id ? "bg-green-600 hover:bg-green-700" : ""}
                    >
                      {viewing.id ? "Auth Linked" : "Auth Unlinked"}
                    </Badge>
                    <Badge
                      variant={viewing.is_verified ? "default" : "destructive"}
                      className={viewing.is_verified ? "bg-green-600 hover:bg-green-700" : ""}
                    >
                      {viewing.is_verified ? "Portal Verified" : "Portal Unverified"}
                    </Badge>
                    <Badge
                      variant={viewing.status === "Active" ? "default" : "destructive"}
                      className={
                        viewing.status === "Active" ? "bg-green-600 hover:bg-green-700" : ""
                      }
                    >
                      {viewing.status}
                    </Badge>
                  </div>

                  <div className="mt-4 p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl flex flex-col items-center justify-center gap-2 text-xs w-full shadow-sm">
                    <QRCode value={viewing.staffId} size={85} />
                    <span className="font-mono mt-1 font-semibold text-[10px] bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-700 dark:text-slate-300">
                      {viewing.staffId}
                    </span>
                  </div>
                </Card>
                <Card className="p-4 col-span-2 grid grid-cols-2 gap-3 text-sm">
                  {Object.entries({
                    Email: viewing.email,
                    Phone: viewing.phone,
                    Department: viewing.department,
                    "Mother MDA": viewing.mda || "—",
                    Grade: `${viewing.gradeLevel} · ${viewing.step}`,
                    Employed: viewing.employmentDate,
                    "Retirement Date": viewing.retirementDate || "—",
                    "Transfer Status": viewing.transferStatus || "Active / In Office",
                    Qualification: viewing.qualification,
                    Gender: viewing.gender,
                    DOB: viewing.dob,
                    State: viewing.state,
                    LGA: viewing.lga || "—",
                    "Next of Kin": viewing.nextOfKin,
                    "Account Name": viewing.accountName,
                    Bank: viewing.bankName,
                    "Account No.": viewing.accountNumber,
                    PSN: viewing.psn || "—",
                    NIN:
                      user.role === "super_admin" || user.role === "admin"
                        ? viewing.nin || "—"
                        : maskSensitive(viewing.nin),
                    BVN:
                      user.role === "super_admin" || user.role === "admin"
                        ? viewing.bvn || "—"
                        : maskSensitive(viewing.bvn),
                  }).map(([k, v]) => (
                    <div key={k}>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {k}
                      </div>
                      <div className="font-medium">{v || "—"}</div>
                    </div>
                  ))}
                  {viewing.signature && (
                    <div className="col-span-2 mt-2 pt-2 border-t">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Signature Scan
                      </div>
                      <img
                        src={viewing.signature}
                        className="h-8 object-contain mt-1"
                        alt="Signature"
                      />
                    </div>
                  )}
                </Card>

                {/* Dedicated Separate Form Specific to Rank */}
                <Card className="p-4 col-span-1 md:col-span-3 border border-navy/20 bg-muted/5 shadow-sm mt-2">
                  <h4 className="font-bold text-navy text-xs mb-2">Staff Rank Assignment</h4>
                  <div className="flex gap-3 items-end">
                    <div className="flex-1">
                      <Label className="text-xs text-muted-foreground">Grade Rank Title</Label>
                      <Input
                        value={viewingRank}
                        onChange={(e) => setViewingRank(e.target.value)}
                        placeholder="e.g. Director, Assistant Director, Officer I"
                        className="h-9 mt-1"
                      />
                    </div>
                    <Button
                      onClick={async () => {
                        const { error } = await insforgeClient.database
                          .from("staff")
                          .update({ rank: viewingRank })
                          .eq("id", viewing.id);
                        if (error) {
                          toast.error("Failed to update rank in database.");
                        } else {
                          setStaff(
                            staff.map((s) => (s.id === viewing.id ? { ...s, rank: viewingRank } : s))
                          );
                          setViewing({ ...viewing, rank: viewingRank });
                          toast.success("Staff rank updated successfully!");
                        }
                      }}
                      className="bg-navy text-navy-foreground hover:bg-navy/95 h-9 text-xs"
                    >
                      Update Rank
                    </Button>
                  </div>
                </Card>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && (
          <StaffFormDialog
            title="Edit staff"
            initial={editing}
            onSubmit={saveEdit}
            submitLabel="Save changes"
            canReassignRoles={canReassignRoles}
          />
        )}
      </Dialog>

      {/* Glassmorphism Confirmation Modal */}
      {modalAction && modalProps && (
        <ConfirmModal
          open={!!modalAction}
          title={modalProps.title}
          message={modalProps.message}
          variant={modalProps.variant}
          confirmLabel={modalProps.confirmLabel}
          loading={modalLoading}
          onConfirm={async () => {
            setModalLoading(true);
            try {
              await modalProps.onConfirm();
              setModalAction(null);
            } catch (err) {
              // Stay open on validation/input errors
            } finally {
              setModalLoading(false);
            }
          }}
          onCancel={() => {
            if (!modalLoading) {
              setModalAction(null);
            }
          }}
        >
          {modalAction.type === "reset-password" && (
            <div className="space-y-4 text-left mt-2">
              <div className="space-y-1">
                <Label htmlFor="custom-password-input" className="text-white text-xs">
                  New Password
                </Label>
                <Input
                  id="custom-password-input"
                  type="password"
                  value={customPassword}
                  onChange={(e) => setCustomPassword(e.target.value)}
                  placeholder="Enter new password (at least 8 chars)"
                  className="bg-slate-900 border-white/20 text-white placeholder-slate-500"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="include-email-pwd"
                  checked={includePasswordInEmail}
                  onChange={(e) => setIncludePasswordInEmail(e.target.checked)}
                  className="rounded border-white/20 text-blue-600 bg-slate-900 size-4 cursor-pointer"
                />
                <Label
                  htmlFor="include-email-pwd"
                  className="text-slate-300 text-xs cursor-pointer select-none"
                >
                  Include new password in notification email
                </Label>
              </div>
            </div>
          )}
        </ConfirmModal>
      )}
    </AppShell>
  );
}

function StaffFormDialog({
  title,
  initial,
  onSubmit,
  submitLabel,
  canReassignRoles = false,
  nextStaffId = "GDU001",
}: {
  title: string;
  initial?: Partial<Staff>;
  onSubmit: (d: Partial<Staff>, pwd?: string) => void;
  submitLabel: string;
  canReassignRoles?: boolean;
  nextStaffId?: string;
}) {
  const [departments] = useCollection("departments");
  const activeDepts = departments && departments.length > 0 ? departments : DEPARTMENTS;

  const [data, setData] = useState<Partial<Staff>>(
    initial ?? {
      staffId: nextStaffId,
      employmentDate: new Date().toISOString().slice(0, 10),
      gender: "Male",
      department: "Administration",
      role: "staff",
      transferStatus: "Active / In Office",
    },
  );
  const [newPassword, setNewPassword] = useState("");
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === "super_admin";
  const isEdit = !!initial?.id;
  const canSeeSensitive = isSuperAdmin || currentUser?.role === "admin";

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = () => {
    if (!data.fullName?.trim()) {
      toast.error("Full Name is required");
      return;
    }
    if (!data.email?.trim()) {
      toast.error("Email is required");
      return;
    }
    if (!data.lga?.trim()) {
      toast.error("Local Government Area (LGA) is required");
      return;
    }
    if (!data.mda?.trim()) {
      toast.error("Current/Mother MDA is required");
      return;
    }
    if (!data.transferStatus) {
      toast.error("Transfer Status is required");
      return;
    }
    if (data.nin && !/^\d{11}$/.test(data.nin)) {
      toast.error("NIN must be exactly 11 digits");
      return;
    }
    if (data.bvn && !/^\d{11}$/.test(data.bvn)) {
      toast.error("BVN must be exactly 11 digits");
      return;
    }
    if (newPassword && newPassword.length < 6) {
      toast.error("Password must be at least 6 characters long");
      return;
    }
    onSubmit(data, newPassword);
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Passport photo exceeds the 5MB maximum limit.");
      return;
    }
    try {
      const b64 = await fileToDataUrl(file);
      setData((prev) => ({ ...prev, passport: b64 }));
      toast.success("Passport photograph attached!");
    } catch {
      toast.error("Failed to read image file.");
    }
  };

  return (
    <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl">
      <DialogHeader className="p-5 border-b shrink-0 bg-slate-50/50 dark:bg-slate-900/50">
        <DialogTitle className="text-xl font-bold font-display">{title}</DialogTitle>
        <p className="text-xs text-muted-foreground">
          Fill in the staff details below to save a staff record.
        </p>
      </DialogHeader>

      <div className="flex-1 overflow-y-auto p-5 space-y-6 scrollbar-thin">
        {/* PERSONAL INFORMATION */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-300 flex items-center gap-1.5">
              <UserCircle className="size-4 text-gold" /> Personal Information
            </h4>
            <Badge
              variant="outline"
              className="font-mono text-[10px] bg-slate-50 dark:bg-slate-900 px-2.5 py-0.5 border-slate-200"
            >
              STAFF ID: {data.staffId || nextStaffId}
            </Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-start">
            {/* Passport Photograph widget */}
            <div className="col-span-1 flex flex-col items-center gap-2">
              <span className="text-[10px] uppercase font-bold text-muted-foreground mr-auto">
                Passport Photograph
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="size-28 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col items-center justify-center overflow-hidden hover:bg-slate-100/50 dark:hover:bg-slate-800/50 transition relative group"
              >
                {data.passport ? (
                  <>
                    <img src={data.passport} className="size-full object-cover" alt="Passport" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-[10px] text-white font-semibold">
                      Change
                    </div>
                  </>
                ) : (
                  <>
                    <span className="text-2xl text-slate-400 font-light">+</span>
                    <span className="text-[10px] text-muted-foreground mt-1">Upload</span>
                  </>
                )}
              </button>
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
            </div>

            <div className="col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Full Name</Label>
                <Input
                  value={data.fullName || ""}
                  onChange={(e) => setData({ ...data, fullName: e.target.value })}
                  placeholder="e.g. Adebayo Johnson"
                  required
                />
              </div>
              <div>
                <Label className="text-xs">Email Address</Label>
                <Input
                  value={data.email || ""}
                  onChange={(e) => setData({ ...data, email: e.target.value })}
                  placeholder="name@gdu.gov.ng"
                  type="email"
                  disabled={isEdit}
                  className={isEdit ? "bg-muted/40 cursor-not-allowed" : ""}
                  required
                />
              </div>
              <div>
                <Label className="text-xs">Phone Number</Label>
                <Input
                  value={data.phone || ""}
                  onChange={(e) => setData({ ...data, phone: e.target.value })}
                  placeholder="+234..."
                />
              </div>
              <div>
                <Label className="text-xs">Gender</Label>
                <Select
                  value={data.gender || "Male"}
                  onValueChange={(v) => setData({ ...data, gender: v as any })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Male">Male</SelectItem>
                    <SelectItem value="Female">Female</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Date of Birth</Label>
                <input
                  type="date"
                  value={data.dob || ""}
                  onChange={(e) => setData({ ...data, dob: e.target.value })}
                  className="w-full h-9 rounded-md border px-3 text-sm bg-background"
                />
              </div>
              <div>
                <Label className="text-xs">State of Origin</Label>
                <Input
                  value={data.state || ""}
                  onChange={(e) => setData({ ...data, state: e.target.value })}
                  placeholder="e.g. Kogi"
                />
              </div>
              <div>
                <Label className="text-xs">Local Government (LGA) *</Label>
                <Input
                  value={data.lga || ""}
                  onChange={(e) => setData({ ...data, lga: e.target.value })}
                  placeholder="e.g. Lokoja"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <Label className="text-xs">Qualification</Label>
                <Input
                  value={data.qualification || ""}
                  onChange={(e) => setData({ ...data, qualification: e.target.value })}
                  placeholder="e.g. M.Sc Computer Science"
                />
              </div>
              <div className="sm:col-span-2">
                <Label className="text-xs">Residential Address</Label>
                <Input
                  value={data.address || ""}
                  onChange={(e) => setData({ ...data, address: e.target.value })}
                  placeholder="Full residential address"
                />
              </div>
            </div>
          </div>
        </div>

        {/* EMPLOYMENT DETAILS */}
        <div className="space-y-3 pt-3 border-t">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-300 flex items-center gap-1.5">
            <Building2 className="size-4 text-gold" /> Employment Details
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Department</Label>
              <Select
                value={data.department || ""}
                onValueChange={(v) => setData({ ...data, department: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Department" />
                </SelectTrigger>
                <SelectContent>
                  {activeDepts.map((d) => (
                    <SelectItem key={d.id} value={d.name}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Position</Label>
              <Input
                value={data.position || ""}
                onChange={(e) => setData({ ...data, position: e.target.value })}
                placeholder="e.g. Director of Finance, ICT Specialist"
              />
            </div>
            <div>
              <Label className="text-xs">Rank</Label>
              <Input
                value={data.rank || ""}
                onChange={(e) => setData({ ...data, rank: e.target.value })}
                placeholder="e.g. Director, Assistant Director, Officer I"
              />
            </div>
            <div>
              <Label className="text-xs">System Role</Label>
              <Select
                value={data.role || "staff"}
                onValueChange={(v) => setData({ ...data, role: v as Role })}
                disabled={!canReassignRoles}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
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
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Grade Level</Label>
                <Select
                  value={data.gradeLevel || "GL 8"}
                  onValueChange={(v) => setData({ ...data, gradeLevel: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 17 }).map((_, i) => (
                      <SelectItem key={i} value={`GL ${i + 1}`}>
                        GL {i + 1}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Step</Label>
                <Select
                  value={data.step || "Step 1"}
                  onValueChange={(v) => setData({ ...data, step: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 15 }).map((_, i) => (
                      <SelectItem key={i} value={`Step ${i + 1}`}>
                        Step {i + 1}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs">Employment Date</Label>
              <input
                type="date"
                value={data.employmentDate || ""}
                onChange={(e) => setData({ ...data, employmentDate: e.target.value })}
                className="w-full h-9 rounded-md border px-3 text-sm bg-background"
              />
            </div>
            <div>
              <Label className="text-xs">
                Retirement Date{" "}
                {!isSuperAdmin && (
                  <span className="text-muted-foreground text-[10px]">(Super Admin only)</span>
                )}
              </Label>
              <input
                type="date"
                value={data.retirementDate || ""}
                onChange={(e) => setData({ ...data, retirementDate: e.target.value })}
                disabled={!isSuperAdmin}
                className="w-full h-9 rounded-md border px-3 text-sm bg-background disabled:bg-muted/40 disabled:cursor-not-allowed"
              />
            </div>
            <div>
              <Label className="text-xs">
                Custom Staff ID (Optional){" "}
                {!isSuperAdmin && (
                  <span className="text-muted-foreground text-[10px]">(Super Admin only)</span>
                )}
              </Label>
              <Input
                value={data.staffId || ""}
                onChange={(e) => setData({ ...data, staffId: e.target.value })}
                disabled={!isSuperAdmin || isEdit}
                placeholder="e.g. GDU002"
                className={
                  !isSuperAdmin || isEdit ? "bg-muted/40 cursor-not-allowed font-mono" : "font-mono"
                }
              />
            </div>
            <div>
              <Label className="text-xs">Current/Mother MDA *</Label>
              <Input
                value={data.mda || ""}
                onChange={(e) => setData({ ...data, mda: e.target.value })}
                placeholder="e.g. Ministry of Finance"
                required
              />
            </div>
            <div>
              <Label className="text-xs">Personal Subhead Number (PSN)</Label>
              <Input
                value={data.psn || ""}
                onChange={(e) => setData({ ...data, psn: e.target.value })}
                placeholder="e.g. PSN-12345"
              />
            </div>
            <div>
              <Label className="text-xs">Transfer Status *</Label>
              <Select
                value={data.transferStatus || "Active / In Office"}
                onValueChange={(v) => setData({ ...data, transferStatus: v as any })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select transfer status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active / In Office">Active / In Office</SelectItem>
                  <SelectItem value="Transferred In">Transferred In</SelectItem>
                  <SelectItem value="Transferred Out">Transferred Out</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* NEXT OF KIN DETAILS */}
        <div className="space-y-3 pt-3 border-t">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-300 flex items-center gap-1.5">
            <UserCircle className="size-4 text-gold" /> Next of Kin Details
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Next of Kin Name</Label>
              <Input
                value={data.nextOfKin || ""}
                onChange={(e) => setData({ ...data, nextOfKin: e.target.value })}
                placeholder="e.g. Mary Johnson"
              />
            </div>
            <div>
              <Label className="text-xs">Relationship</Label>
              <Input
                value={data.nextOfKinRelationship || ""}
                onChange={(e) => setData({ ...data, nextOfKinRelationship: e.target.value })}
                placeholder="e.g. Spouse, Sibling"
              />
            </div>
            <div>
              <Label className="text-xs">Phone Number</Label>
              <Input
                value={data.nextOfKinPhone || ""}
                onChange={(e) => setData({ ...data, nextOfKinPhone: e.target.value })}
                placeholder="+234..."
              />
            </div>
            <div>
              <Label className="text-xs">Address</Label>
              <Input
                value={data.nextOfKinAddress || ""}
                onChange={(e) => setData({ ...data, nextOfKinAddress: e.target.value })}
                placeholder="Full address"
              />
            </div>
          </div>
        </div>

        {/* BANK ACCOUNT DETAILS */}
        <div className="space-y-3 pt-3 border-t">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-300 flex items-center gap-1.5">
            <Landmark className="size-4 text-gold" /> Bank Account Details
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <Label className="text-xs">Account Name</Label>
              <Input
                value={data.accountName || ""}
                onChange={(e) => setData({ ...data, accountName: e.target.value })}
                placeholder="e.g. ADEBAYO JOHNSON"
              />
            </div>
            <div>
              <Label className="text-xs">Bank Name</Label>
              <Input
                value={data.bankName || ""}
                onChange={(e) => setData({ ...data, bankName: e.target.value })}
                placeholder="e.g. Zenith Bank"
              />
            </div>
            <div>
              <Label className="text-xs">Account Number</Label>
              <Input
                value={data.accountNumber || ""}
                onChange={(e) => setData({ ...data, accountNumber: e.target.value })}
                placeholder="e.g. 1012345678"
                maxLength={10}
              />
            </div>
          </div>
        </div>

        {/* SENSITIVE INFORMATION */}
        <div className="space-y-3 pt-3 border-t">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-300 flex items-center gap-1.5">
            <UserCircle className="size-4 text-rose-500" /> Sensitive Information (NIN / BVN)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">National Identification Number (NIN)</Label>
              <Input
                value={canSeeSensitive ? data.nin || "" : maskSensitive(data.nin)}
                onChange={(e) => {
                  if (canSeeSensitive) setData({ ...data, nin: e.target.value });
                }}
                disabled={!canSeeSensitive}
                placeholder="11-digit NIN"
                maxLength={11}
              />
            </div>
            <div>
              <Label className="text-xs">Bank Verification Number (BVN)</Label>
              <Input
                value={canSeeSensitive ? data.bvn || "" : maskSensitive(data.bvn)}
                onChange={(e) => {
                  if (canSeeSensitive) setData({ ...data, bvn: e.target.value });
                }}
                disabled={!canSeeSensitive}
                placeholder="11-digit BVN"
                maxLength={11}
              />
            </div>
          </div>
        </div>

        {/* ACCOUNT SECURITY (Super Admin Only) */}
        {isSuperAdmin && isEdit && (
          <div className="space-y-3 pt-3 border-t">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-300 flex items-center gap-1.5">
              <ShieldAlert className="size-4 text-amber-500" /> Account Security
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-amber-700 dark:text-amber-500">
                  Update Password
                </Label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leave blank to keep unchanged"
                  className="border-amber-200 focus-visible:ring-amber-500"
                />
                <p className="text-[10px] text-muted-foreground mt-1">
                  Updates the user's login credential securely in the background.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <DialogFooter className="p-4 border-t bg-slate-50/50 dark:bg-slate-900/50 shrink-0 flex items-center justify-end gap-2">
        <DialogTrigger asChild>
          <Button variant="outline" className="rounded-lg h-9">
            Cancel
          </Button>
        </DialogTrigger>
        <Button
          onClick={handleSubmit}
          className="bg-navy text-navy-foreground hover:bg-navy/90 rounded-lg h-9 px-6 font-semibold"
        >
          {submitLabel}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
