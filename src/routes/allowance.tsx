import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, useAppSettings, uid } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { useRolesAndPermissions } from "@/lib/rolesStore";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Wallet,
  CheckCircle2,
  XCircle,
  Send,
  Play,
  ClipboardCheck,
  Ban,
  Landmark,
  RefreshCw,
  Settings2,
  ShieldAlert,
  UserCircle,
} from "lucide-react";
import { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";
import { Loader } from "@/components/Loader";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import type { Staff } from "@/lib/types";

export const Route = createFileRoute("/allowance")({ component: AllowancePage });

const statusStyle = (s: string) =>
  s === "Approved"
    ? "bg-emerald-500/15 text-emerald-700 border-emerald-500/30"
    : s === "Paid"
      ? "bg-teal-600/15 text-teal-800 border-teal-600/30"
      : s === "Declined"
        ? "bg-rose-500/15 text-rose-700 border-rose-500/30"
        : s === "Processing"
          ? "bg-blue-500/15 text-blue-700 border-blue-500/30"
          : s === "Verified"
            ? "bg-purple-500/15 text-purple-700 border-purple-500/30"
            : "bg-amber-500/15 text-amber-800 border-amber-500/30";

interface AllowanceRules {
  amount: number;
  minAttendance: number;
  eligibleRoles: string[];
  eligibleDepartments: string[];
}

const DEFAULT_RULES: AllowanceRules = {
  amount: 80000,
  minAttendance: 80,
  eligibleRoles: ["staff", "ict", "admin", "accounts", "technical_assistant", "dg"],
  eligibleDepartments: [
    "ICT Department",
    "Accounts & Finance",
    "Executive Office",
    "Human Resources",
    "DG Office",
    "Registry & Records",
  ],
};

export const getAllowanceForStaff = (s: any, baseAmount: number) => {
  const level = parseInt(s.gradeLevel?.replace(/\D/g, "")) || 8;
  const step = parseInt(s.step?.replace(/\D/g, "")) || 1;
  return baseAmount + (level - 8) * 5000 + (step - 1) * 1000;
};

function AllowancePage() {
  const { user } = useAuth();
  const [allowances, setAllowances, loadingAllowances, errorAllowances] =
    useCollection("allowances");
  const [attendance, _updateAttendance, loadingAttendance, errorAttendance] =
    useCollection("attendance");
  const [departments, _updateDepartments, loadingDepartments, errorDepartments] =
    useCollection("departments");
  const [staff, _updateStaff, loadingStaff, errorStaff] = useCollection("staff");
  const { roles } = useRolesAndPermissions();

  const [viewingStaff, setViewingStaff] = useState<Staff | null>(null);

  const [rules, updateRules, loadingRules] = useAppSettings<AllowanceRules>(
    "allowance_rules",
    DEFAULT_RULES,
  );

  // Admin Config Panel States
  const [cfgAmount, setCfgAmount] = useState(rules.amount);
  const [cfgMinAttendance, setCfgMinAttendance] = useState(rules.minAttendance);
  const [cfgRoles, setCfgRoles] = useState<string[]>(rules.eligibleRoles);
  const [cfgDepts, setCfgDepts] = useState<string[]>(rules.eligibleDepartments);

  useEffect(() => {
    setCfgAmount(rules.amount);
    setCfgMinAttendance(rules.minAttendance);
    setCfgRoles(rules.eligibleRoles);
    setCfgDepts(rules.eligibleDepartments);
  }, [rules]);

  const handleSaveRules = async () => {
    const nextRules: AllowanceRules = {
      amount: cfgAmount,
      minAttendance: cfgMinAttendance,
      eligibleRoles: cfgRoles,
      eligibleDepartments: cfgDepts,
    };
    try {
      await updateRules(nextRules);
      toast.success("Allowance system rules saved securely to database!");
    } catch (err) {
      toast.error("Failed to save rules.");
    }
  };

  const staffMember = staff.find((s) => s.staffId === user?.staffId);
  const myAllowance = staffMember ? getAllowanceForStaff(staffMember, rules.amount) : rules.amount;

  // Eligibility Evaluation based on current rules
  const myAtt = user ? attendance.filter((a) => a.staffId === user.staffId) : [];
  const present = myAtt.filter((a) => a.status !== "Absent").length;
  const pct = myAtt.length ? Math.round((present / myAtt.length) * 100) : 0;

  const hasAttendanceMatch = pct >= rules.minAttendance;
  const hasRoleMatch = user ? rules.eligibleRoles.includes(user.role) : false;
  const hasDeptMatch = user ? rules.eligibleDepartments.includes(user.department) : false;
  const eligible = hasAttendanceMatch && hasRoleMatch && hasDeptMatch;

  // Managers/Approvers who see the full history list
  const isManager = user
    ? ["accounts", "super_admin", "dg", "admin", "ict", "technical_assistant"].includes(user.role)
    : false;

  // Non-approvers (staff, adhoc) see only their own history
  const visible = user
    ? isManager
      ? allowances
      : allowances.filter((a) => a.staffId === user.staffId)
    : [];

  const loading =
    loadingAllowances || loadingAttendance || loadingDepartments || loadingStaff || loadingRules;
  const error = errorAllowances || errorAttendance || errorDepartments || errorStaff;

  if (!user || loading) {
    return <Loader />;
  }

  if (error) {
    return (
      <AppShell title="Monthly Allowances">
        <div className="p-4 text-red-600 bg-red-100 rounded">
          Failed to load allowance dashboard: {error}
        </div>
      </AppShell>
    );
  }

  const request = () => {
    if (!hasRoleMatch) {
      toast.error(
        `Your role (${user.role}) is not eligible for this monthly allowance under active rules.`,
      );
      return;
    }
    if (!hasDeptMatch) {
      toast.error(
        `Your department (${user.department}) is not eligible for this allowance under active rules.`,
      );
      return;
    }
    if (!hasAttendanceMatch) {
      toast.error(
        `You are not eligible. Your attendance is ${pct}%, but the minimum required is ${rules.minAttendance}%.`,
      );
      return;
    }

    const currentMonth = new Date().toISOString().slice(0, 7);
    if (allowances.find((a) => a.staffId === user!.staffId && a.month === currentMonth)) {
      toast.error("You have already submitted an allowance request for this month.");
      return;
    }

    setAllowances([
      {
        id: uid(),
        staffId: user!.staffId,
        staffName: user!.name,
        month: currentMonth,
        attendancePct: pct,
        amount: myAllowance,
        status: "Pending",
        createdAt: new Date().toISOString(),
      },
      ...allowances,
    ]);
    toast.success("Allowance request submitted — awaiting verification");
  };

  const setStatus = (id: string, status: any, reason?: string) => {
    setAllowances(
      allowances.map((a) =>
        a.id === id ? { ...a, status, declineReason: reason || undefined } : a,
      ),
    );
    toast.success(`Request marked as ${status}`);
  };

  const handleDecline = (id: string) => {
    const reason = prompt("Please enter the reason for declining this allowance:");
    if (reason === null) return; // cancelled
    if (!reason.trim()) {
      toast.error("Decline reason is required.");
      return;
    }
    setStatus(id, "Declined", reason);
  };

  const toggleCfgRole = (roleKey: string) => {
    setCfgRoles((prev) =>
      prev.includes(roleKey) ? prev.filter((r) => r !== roleKey) : [...prev, roleKey],
    );
  };

  const toggleCfgDept = (deptName: string) => {
    setCfgDepts((prev) =>
      prev.includes(deptName) ? prev.filter((d) => d !== deptName) : [...prev, deptName],
    );
  };

  return (
    <AppShell title="Monthly Allowances">
      {/* Super Admin Allowance Configuration Panel */}
      {user.role === "super_admin" && (
        <Card className="p-6 mb-6 border border-navy/20 bg-muted/10 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Settings2 className="size-5 text-navy" />
            <h3 className="font-bold text-foreground">
              Monthly Allowance Rules (Super Admin only)
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-start">
            <div>
              <label className="block text-xs font-bold uppercase text-muted-foreground mb-1">
                Allowance Amount (₦)
              </label>
              <Input
                type="number"
                value={cfgAmount}
                onChange={(e) => setCfgAmount(Number(e.target.value))}
                placeholder="Amount in Naira"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-muted-foreground mb-1">
                Min. Attendance Required (%)
              </label>
              <Input
                type="number"
                value={cfgMinAttendance}
                onChange={(e) => setCfgMinAttendance(Number(e.target.value))}
                min={0}
                max={100}
                placeholder="e.g. 80"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-muted-foreground mb-1">
                Eligible Roles
              </label>
              <div className="border rounded-md p-2 bg-background max-h-32 overflow-y-auto space-y-1.5 scrollbar-thin">
                {roles.map((r) => (
                  <div key={r.role} className="flex items-center gap-2">
                    <Checkbox
                      id={`cfg-role-${r.role}`}
                      checked={cfgRoles.includes(r.role)}
                      onCheckedChange={() => toggleCfgRole(r.role)}
                    />
                    <label
                      htmlFor={`cfg-role-${r.role}`}
                      className="text-xs font-medium cursor-pointer"
                    >
                      {r.label}
                    </label>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-muted-foreground mb-1">
                Eligible Departments
              </label>
              <div className="border rounded-md p-2 bg-background max-h-32 overflow-y-auto space-y-1.5 scrollbar-thin">
                {departments.map((d) => (
                  <div key={d.id} className="flex items-center gap-2">
                    <Checkbox
                      id={`cfg-dept-${d.id}`}
                      checked={cfgDepts.includes(d.name)}
                      onCheckedChange={() => toggleCfgDept(d.name)}
                    />
                    <label
                      htmlFor={`cfg-dept-${d.id}`}
                      className="text-xs font-medium cursor-pointer"
                    >
                      {d.name}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              onClick={handleSaveRules}
              className="bg-navy text-navy-foreground hover:bg-navy/90"
            >
              Save Allowance Rules
            </Button>
          </div>
        </Card>
      )}

      {/* Employee Eligibility Checker Card */}
      <Card className="p-5 mb-6 bg-gradient-to-br from-gold/10 to-transparent ring-1 ring-gold/30">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="size-14 rounded-2xl gradient-navy text-navy-foreground flex items-center justify-center">
            <Wallet className="size-6 text-white" />
          </div>
          <div className="flex-1 min-w-48">
            <div className="text-xs text-muted-foreground">My Attendance Rate</div>
            <div className="text-2xl font-bold font-display">{pct}%</div>
            <div className="mt-1 flex flex-col gap-0.5">
              <span
                className={`text-xs ${hasAttendanceMatch ? "text-emerald-700" : "text-rose-700"} font-medium`}
              >
                {hasAttendanceMatch
                  ? "✓ Attendance satisfies rules threshold"
                  : `✗ Attendance is below required threshold (${rules.minAttendance}%)`}
              </span>
              <span
                className={`text-xs ${hasRoleMatch ? "text-emerald-700" : "text-rose-700"} font-medium`}
              >
                {hasRoleMatch ? "✓ Role is eligible" : "✗ Role is not eligible"}
              </span>
              <span
                className={`text-xs ${hasDeptMatch ? "text-emerald-700" : "text-rose-700"} font-medium`}
              >
                {hasDeptMatch ? "✓ Department is eligible" : "✗ Department is not eligible"}
              </span>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="text-xs text-muted-foreground">
              Allowance Payout:{" "}
              <span className="font-bold text-foreground">₦{myAllowance.toLocaleString()}</span>
            </div>
            <Button
              onClick={request}
              disabled={!eligible}
              className="bg-navy text-navy-foreground hover:bg-navy/90 rounded-full px-6"
            >
              <Send className="size-4 mr-2" /> Request Allowance
            </Button>
          </div>
        </div>
      </Card>

      {/* Allowance Requests Table Dashboard */}
      <Card className="p-0 overflow-hidden border">
        <div className="p-4 border-b flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-foreground">
              {isManager ? "Allowance Workflow Dashboard" : "My Allowance Requests"}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Track reviews, authorizations, and disbursal progress logs
            </p>
          </div>
          {!isManager && (
            <span className="text-xs text-muted-foreground">Showing only your records</span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b">
              <tr>
                <th className="text-left p-4">Staff Name</th>
                <th className="text-left p-4">Month</th>
                <th className="text-left p-4">Attendance</th>
                <th className="text-left p-4">Amount</th>
                <th className="text-left p-4">Workflow Status</th>
                <th className="text-right p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground">
                    No allowance records found.
                  </td>
                </tr>
              )}
              {visible.map((a) => {
                const isAccounts = user!.role === "accounts" || user!.role === "super_admin";
                const isDgorTa = ["dg", "technical_assistant", "super_admin"].includes(user!.role);

                return (
                  <tr key={a.id} className="border-b hover:bg-muted/30 transition-colors">
                    <td className="p-4">
                      {isManager ? (
                        <div>
                          <button
                            onClick={() => {
                              const emp = staff.find((s) => s.staffId === a.staffId);
                              if (emp) {
                                setViewingStaff(emp);
                              } else {
                                toast.error("Staff record not found.");
                              }
                            }}
                            className="font-bold text-left text-navy hover:underline focus:outline-none"
                            title="Click to view payment profile details"
                          >
                            {a.staffName}
                          </button>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                            {a.staffId}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="font-medium text-foreground">{a.staffName}</div>
                          <div className="text-[10px] text-muted-foreground font-mono mt-0.5">
                            {a.staffId}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="p-4 font-medium">{a.month}</td>
                    <td className="p-4 font-semibold text-foreground">{a.attendancePct}%</td>
                    <td className="p-4 font-semibold text-foreground">
                      ₦{a.amount.toLocaleString()}
                    </td>
                    <td className="p-4">
                      <Badge variant="outline" className={statusStyle(a.status)}>
                        {a.status}
                      </Badge>
                      {a.declineReason && (
                        <div className="text-[11px] text-rose-600 bg-rose-50/50 p-1.5 rounded border border-rose-200/50 mt-1.5 max-w-xs flex items-start gap-1">
                          <ShieldAlert className="size-3.5 shrink-0 mt-0.5" />
                          <div>
                            <strong>Reason:</strong> {a.declineReason}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-1.5 flex-wrap">
                        {/* Accounts actions */}
                        {isAccounts && a.status === "Pending" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 border-blue-500/40 text-blue-700 hover:bg-blue-50"
                            onClick={() => setStatus(a.id, "Processing")}
                          >
                            <Play className="size-3.5 mr-1" /> Process
                          </Button>
                        )}
                        {isAccounts && a.status === "Processing" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 border-purple-500/40 text-purple-700 hover:bg-purple-50"
                              onClick={() => setStatus(a.id, "Verified")}
                            >
                              <ClipboardCheck className="size-3.5 mr-1" /> Verify
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 text-rose-600 hover:bg-rose-50"
                              onClick={() => handleDecline(a.id)}
                            >
                              <Ban className="size-3.5" />
                            </Button>
                          </>
                        )}
                        {isAccounts && a.status === "Approved" && (
                          <Button
                            size="sm"
                            className="h-8 bg-teal-600 hover:bg-teal-700 text-white"
                            onClick={() => setStatus(a.id, "Paid")}
                          >
                            <Landmark className="size-3.5 mr-1" /> Disburse Payment
                          </Button>
                        )}

                        {/* DG / TA actions */}
                        {isDgorTa && a.status === "Verified" && (
                          <>
                            <Button
                              size="sm"
                              className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
                              onClick={() => setStatus(a.id, "Approved")}
                            >
                              <CheckCircle2 className="size-3.5 mr-1" /> Authorize
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 text-rose-600 hover:bg-rose-50"
                              onClick={() => handleDecline(a.id)}
                            >
                              <Ban className="size-3.5" />
                            </Button>
                          </>
                        )}

                        {/* Fallback reset for Super Admin testing */}
                        {user!.role === "super_admin" &&
                          (a.status === "Paid" || a.status === "Declined") && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 text-muted-foreground"
                              onClick={() => setStatus(a.id, "Pending")}
                            >
                              <RefreshCw className="size-3" /> Reset
                            </Button>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Dialog for viewing staff payment details */}
      <Dialog
        open={!!viewingStaff}
        onOpenChange={(open) => {
          if (!open) setViewingStaff(null);
        }}
      >
        <DialogContent className="max-w-md bg-white rounded-3xl p-6 border-slate-100 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <UserCircle className="size-5 text-navy" />
              Employee Payment Profile
            </DialogTitle>
          </DialogHeader>

          {viewingStaff && (
            <div className="space-y-5 pt-3">
              {/* Profile Brief Info */}
              <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div className="size-12 rounded-full gradient-navy text-navy-foreground flex items-center justify-center font-bold text-base shadow-sm">
                  {viewingStaff.fullName
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")}
                </div>
                <div>
                  <div className="font-extrabold text-slate-900">{viewingStaff.fullName}</div>
                  <div className="text-xs text-slate-500 font-semibold mt-0.5">
                    {viewingStaff.position} • {viewingStaff.department}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                    ID: {viewingStaff.staffId}
                  </div>
                </div>
              </div>

              {/* Bank Details section */}
              <div className="space-y-3">
                <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider">
                  Bank & Payment Accounts
                </h4>
                <div className="border border-slate-100 rounded-2xl p-4 bg-white shadow-inner space-y-3 text-sm">
                  <div className="flex justify-between items-center py-0.5 border-b border-slate-50">
                    <span className="text-slate-400 font-medium">Bank Name</span>
                    <span className="font-bold text-slate-900">
                      {viewingStaff.bankName || "N/A"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-0.5 border-b border-slate-50">
                    <span className="text-slate-400 font-medium">Account Name</span>
                    <span className="font-bold text-slate-900">
                      {viewingStaff.accountName || "N/A"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-0.5">
                    <span className="text-slate-400 font-medium">Account Number</span>
                    <span className="font-mono font-bold text-slate-900 text-base">
                      {viewingStaff.accountNumber || "N/A"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Staff Details brief */}
              <div className="space-y-3">
                <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider">
                  Employment Details
                </h4>
                <div className="border border-slate-100 rounded-2xl p-4 bg-white shadow-inner space-y-3 text-sm">
                  <div className="flex justify-between items-center py-0.5 border-b border-slate-50">
                    <span className="text-slate-400 font-medium">Email Address</span>
                    <span className="font-bold text-slate-900 truncate max-w-[200px]">
                      {viewingStaff.email}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-0.5 border-b border-slate-50">
                    <span className="text-slate-400 font-medium">Grade Level / Step</span>
                    <span className="font-bold text-slate-900">
                      {viewingStaff.gradeLevel} / Step {viewingStaff.step}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-0.5">
                    <span className="text-slate-400 font-medium">Staff Status</span>
                    <span className="font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full text-xs">
                      {viewingStaff.status}
                    </span>
                  </div>
                </div>
              </div>

              <DialogFooter className="pt-2">
                <Button
                  onClick={() => setViewingStaff(null)}
                  className="w-full gradient-navy text-white hover:opacity-90 rounded-xl h-10 font-semibold text-xs"
                >
                  Close Details
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
