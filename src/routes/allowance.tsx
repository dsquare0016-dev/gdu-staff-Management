import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, uid } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Wallet, CheckCircle2, XCircle, Send, Play, ClipboardCheck, Ban, Landmark, RefreshCw } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/allowance")({ component: AllowancePage });

const statusStyle = (s: string) =>
  s === "Approved" ? "bg-emerald-500/15 text-emerald-700 border-emerald-500/30"
  : s === "Paid" ? "bg-teal-600/15 text-teal-800 border-teal-600/30"
  : s === "Declined" ? "bg-rose-500/15 text-rose-700 border-rose-500/30"
  : s === "Processing" ? "bg-blue-500/15 text-blue-700 border-blue-500/30"
  : s === "Verified" ? "bg-purple-500/15 text-purple-700 border-purple-500/30"
  : "bg-amber-500/15 text-amber-800 border-amber-500/30";

function AllowancePage() {
  const { user } = useAuth();
  const [allowances, setAllowances] = useCollection("allowances");
  const [attendance] = useCollection("attendance");

  const myAtt = user ? attendance.filter((a) => a.staffId === user.staffId) : [];
  const present = myAtt.filter((a) => a.status !== "Absent").length;
  const pct = myAtt.length ? Math.round((present / myAtt.length) * 100) : 0;
  const eligible = pct >= 80;

  // Managers/Approvers who see the full history list
  const isManager = user ? ["accounts", "super_admin", "dg", "admin", "ict", "technical_assistant"].includes(user.role) : false;
  
  // Non-approvers (staff, adhoc) see only their own history
  const visible = user ? (isManager ? allowances : allowances.filter((a) => a.staffId === user.staffId)) : [];

  if (!user) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  }

  const request = () => {
    if (!eligible) {
      toast.error("You are not eligible because your monthly attendance is below 80%.");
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
        amount: 80000,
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
        a.id === id ? { ...a, status, declineReason: reason || undefined } : a
      )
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

  return (
    <AppShell title="Monthly Allowance & Payroll">
      <Card className="p-5 mb-4 bg-gradient-to-br from-gold/10 to-transparent ring-1 ring-gold/30">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="size-14 rounded-2xl gradient-gold flex items-center justify-center text-navy">
            <Wallet className="size-6" />
          </div>
          <div className="flex-1 min-w-48">
            <div className="text-sm text-muted-foreground">Your monthly attendance</div>
            <div className="text-2xl font-bold font-display">{pct}%</div>
            <div className={`text-sm mt-1 ${eligible ? "text-emerald-700 font-medium" : "text-rose-700 font-medium"}`}>
              {eligible ? "✓ You are eligible for monthly allowance." : "✗ Not eligible — attendance below 80%."}
            </div>
          </div>
          <Button onClick={request} disabled={!eligible} className="bg-navy text-navy-foreground hover:bg-navy/90 rounded-full px-6">
            <Send className="size-4 mr-2" />Request allowance
          </Button>
        </div>
      </Card>

      <Card className="p-0 overflow-hidden">
        <div className="p-4 border-b flex items-center justify-between">
          <h3 className="font-semibold">{isManager ? "Allowance Workflow Dashboard" : "My Allowance Requests"}</h3>
          {!isManager && <span className="text-xs text-muted-foreground">Showing only your records</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left p-3">Staff</th>
                <th className="text-left p-3">Month</th>
                <th className="text-left p-3">Attendance</th>
                <th className="text-left p-3">Amount</th>
                <th className="text-left p-3">Workflow Status</th>
                <th className="text-right p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-muted-foreground">
                    No allowance records found.
                  </td>
                </tr>
              )}
              {visible.map((a) => {
                const isAccounts = user!.role === "accounts" || user!.role === "super_admin";
                const isDgorTa = ["dg", "technical_assistant", "super_admin"].includes(user!.role);

                return (
                  <tr key={a.id} className="border-t hover:bg-muted/30">
                    <td className="p-3">
                      <div className="font-medium">{a.staffName}</div>
                      <div className="text-xs text-muted-foreground font-mono">{a.staffId}</div>
                    </td>
                    <td className="p-3 font-medium">{a.month}</td>
                    <td className="p-3 font-semibold">{a.attendancePct}%</td>
                    <td className="p-3 font-semibold">₦{a.amount.toLocaleString()}</td>
                    <td className="p-3">
                      <Badge variant="outline" className={statusStyle(a.status)}>
                        {a.status}
                      </Badge>
                      {a.declineReason && (
                        <div className="text-[11px] text-rose-600 bg-rose-50/50 p-1.5 rounded border border-rose-200/50 mt-1 max-w-xs">
                          <strong>Reason:</strong> {a.declineReason}
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex justify-end gap-1.5 flex-wrap">
                        {/* Accounts actions */}
                        {isAccounts && a.status === "Pending" && (
                          <Button size="sm" variant="outline" className="h-8 border-blue-500/40 text-blue-700 hover:bg-blue-50" onClick={() => setStatus(a.id, "Processing")}>
                            <Play className="size-3.5 mr-1" /> Process
                          </Button>
                        )}
                        {isAccounts && a.status === "Processing" && (
                          <>
                            <Button size="sm" variant="outline" className="h-8 border-purple-500/40 text-purple-700 hover:bg-purple-50" onClick={() => setStatus(a.id, "Verified")}>
                              <ClipboardCheck className="size-3.5 mr-1" /> Verify
                            </Button>
                            <Button size="sm" variant="ghost" className="h-8 text-rose-600 hover:bg-rose-50" onClick={() => handleDecline(a.id)}>
                              <Ban className="size-3.5" />
                            </Button>
                          </>
                        )}
                        {isAccounts && a.status === "Approved" && (
                          <Button size="sm" className="h-8 bg-teal-600 hover:bg-teal-700 text-white" onClick={() => setStatus(a.id, "Paid")}>
                            <Landmark className="size-3.5 mr-1" /> Disburse Payment
                          </Button>
                        )}

                        {/* DG / TA actions */}
                        {isDgorTa && a.status === "Verified" && (
                          <>
                            <Button size="sm" className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => setStatus(a.id, "Approved")}>
                              <CheckCircle2 className="size-3.5 mr-1" /> Authorize
                            </Button>
                            <Button size="sm" variant="ghost" className="h-8 text-rose-600 hover:bg-rose-50" onClick={() => handleDecline(a.id)}>
                              <Ban className="size-3.5" />
                            </Button>
                          </>
                        )}

                        {/* Fallback reset for Super Admin testing */}
                        {user!.role === "super_admin" && (a.status === "Paid" || a.status === "Declined") && (
                          <Button size="sm" variant="ghost" className="h-8 text-muted-foreground" onClick={() => setStatus(a.id, "Pending")}>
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
    </AppShell>
  );
}
