import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, uid } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Wallet, CheckCircle2, XCircle, Send } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/allowance")({ component: AllowancePage });

const statusStyle = (s: string) =>
  s === "Approved" || s === "Paid" ? "bg-emerald-500/15 text-emerald-700"
  : s === "Declined" ? "bg-rose-500/15 text-rose-700"
  : s === "Processing" ? "bg-blue-500/15 text-blue-700"
  : "bg-gold/20 text-amber-800";

function AllowancePage() {
  const { user } = useAuth();
  const [allowances, setAllowances] = useCollection("allowances");
  const [attendance] = useCollection("attendance");

  const myAtt = attendance.filter((a) => a.staffId === user!.staffId);
  const present = myAtt.filter((a) => a.status !== "Absent").length;
  const pct = myAtt.length ? Math.round((present / myAtt.length) * 100) : 0;
  const eligible = pct >= 80;

  const canApprove = ["accounts", "super_admin", "dg", "admin"].includes(user!.role);
  // Adhoc / staff (and other non-approvers) only see THEIR OWN history.
  const visible = canApprove ? allowances : allowances.filter((a) => a.staffId === user!.staffId);

  const request = () => {
    if (!eligible) { toast.error("You are not eligible because your monthly attendance is below 80%."); return; }
    const currentMonth = new Date().toISOString().slice(0, 7);
    if (allowances.find((a) => a.staffId === user!.staffId && a.month === currentMonth)) {
      toast.error("You have already submitted an allowance request for this month."); return;
    }
    setAllowances([{ id: uid(), staffId: user!.staffId, staffName: user!.name, month: currentMonth, attendancePct: pct, amount: 80000, status: "Pending", createdAt: new Date().toISOString() }, ...allowances]);
    toast.success("Allowance request submitted — awaiting approval");
  };

  const setStatus = (id: string, status: any, reason?: string) => {
    setAllowances(allowances.map((a) => a.id === id ? { ...a, status, declineReason: reason } : a));
    toast.success(`Marked ${status}`);
  };

  return (
    <AppShell title="Monthly Allowance & Payroll">
      <Card className="p-5 mb-4 bg-gradient-to-br from-gold/10 to-transparent ring-1 ring-gold/30">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="size-14 rounded-2xl gradient-gold flex items-center justify-center text-navy"><Wallet className="size-6" /></div>
          <div className="flex-1 min-w-48">
            <div className="text-sm text-muted-foreground">Your monthly attendance</div>
            <div className="text-2xl font-bold font-display">{pct}%</div>
            <div className={`text-sm mt-1 ${eligible ? "text-emerald-700" : "text-rose-700"}`}>
              {eligible ? "✓ You are eligible for monthly allowance." : "✗ Not eligible — attendance below 80%."}
            </div>
          </div>
          <Button onClick={request} disabled={!eligible} className="bg-navy text-navy-foreground hover:bg-navy/90"><Send className="size-4 mr-2" />Request allowance</Button>
        </div>
      </Card>

      <Card className="p-0 overflow-hidden">
        <div className="p-4 border-b flex items-center justify-between">
          <h3 className="font-semibold">{canApprove ? "Allowance approvals (all staff)" : "My allowance history"}</h3>
          {!canApprove && <span className="text-xs text-muted-foreground">Showing only your records</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr><th className="text-left p-3">Staff</th><th className="text-left p-3">Month</th><th className="text-left p-3">Attendance</th><th className="text-left p-3">Amount</th><th className="text-left p-3">Status</th><th className="text-right p-3">Actions</th></tr></thead>
            <tbody>
              {visible.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">No allowance records yet.</td></tr>}
              {visible.map((a) => (
                <tr key={a.id} className="border-t">
                  <td className="p-3"><div className="font-medium">{a.staffName}</div><div className="text-xs text-muted-foreground font-mono">{a.staffId}</div></td>
                  <td className="p-3">{a.month}</td>
                  <td className="p-3">{a.attendancePct}%</td>
                  <td className="p-3 font-semibold">₦{a.amount.toLocaleString()}</td>
                  <td className="p-3"><Badge className={statusStyle(a.status)}>{a.status}</Badge>{a.declineReason && <div className="text-[11px] text-muted-foreground mt-1">{a.declineReason}</div>}</td>
                  <td className="p-3 text-right">
                    {canApprove && a.status === "Pending" && (
                      <>
                        <Button size="sm" variant="ghost" onClick={() => setStatus(a.id, "Approved")}><CheckCircle2 className="size-4 text-emerald-600" /></Button>
                        <Button size="sm" variant="ghost" onClick={() => setStatus(a.id, "Declined", "Insufficient documentation")}><XCircle className="size-4 text-rose-600" /></Button>
                      </>
                    )}
                    {canApprove && a.status === "Approved" && <Button size="sm" variant="outline" onClick={() => setStatus(a.id, "Paid")}>Mark Paid</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  );
}
