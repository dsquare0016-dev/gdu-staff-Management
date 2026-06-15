import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, uid } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { Calendar, CheckCircle2, Clock, XCircle, FileDown, Lock } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

export const Route = createFileRoute("/attendance")({ component: AttendancePage });

const ADMIN_EDIT_ROLES = ["super_admin", "admin", "ict"] as const;

function AttendancePage() {
  const { user } = useAuth();
  const [staff] = useCollection("staff");
  const [attendance, setAttendance] = useCollection("attendance");
  const [staffId, setStaffId] = useState(staff[0]?.staffId ?? "");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<"Present" | "Late" | "Absent">("Present");
  const canEdit = user ? ADMIN_EDIT_ROLES.includes(user.role as any) : false;

  const mark = () => {
    if (!canEdit) { toast.error("Only Admin / ICT / Super Admin can edit attendance."); return; }
    if (attendance.find((a) => a.staffId === staffId && a.date === date)) {
      toast.error("Already marked for this staff on this date"); return;
    }
    setAttendance([{ id: uid(), staffId, date, status }, ...attendance]);
    toast.success("Attendance recorded");
  };

  const monthStart = new Date(); monthStart.setDate(1);
  const monthRecords = attendance.filter((a) => new Date(a.date) >= monthStart);
  const trend = useMemo(() => Array.from({ length: 14 }).map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (13 - i));
    const ds = d.toISOString().slice(0, 10);
    return {
      day: d.toLocaleDateString("en", { day: "numeric", month: "short" }),
      Present: attendance.filter((a) => a.date === ds && a.status === "Present").length,
      Late: attendance.filter((a) => a.date === ds && a.status === "Late").length,
      Absent: attendance.filter((a) => a.date === ds && a.status === "Absent").length,
    };
  }), [attendance]);

  if (!user) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  }

  const eligibility = staff.map((s) => {
    const recs = monthRecords.filter((a) => a.staffId === s.staffId);
    const present = recs.filter((a) => a.status !== "Absent").length;
    const pct = recs.length ? Math.round((present / recs.length) * 100) : 0;
    return { ...s, pct, eligible: pct >= 80 };
  });

  return (
    <AppShell title="Attendance Management">
      {!canEdit && (
        <Card className="p-3 mb-4 border-amber-400/40 bg-amber-50 text-amber-900 text-sm flex items-center gap-2">
          <Lock className="size-4" /> Attendance records are read-only for your role. Only Admin / ICT / Super Admin can edit.
        </Card>
      )}
      <Card className={`p-4 mb-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end ${!canEdit ? "opacity-60 pointer-events-none" : ""}`}>
        <div className="md:col-span-2">
          <label className="text-xs text-muted-foreground">Staff</label>
          <Select value={staffId} onValueChange={setStaffId}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{staff.map((s) => <SelectItem key={s.id} value={s.staffId}>{s.fullName} ({s.staffId})</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div><label className="text-xs text-muted-foreground">Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full h-9 rounded-md border px-3 text-sm bg-background" />
        </div>
        <div><label className="text-xs text-muted-foreground">Status</label>
          <Select value={status} onValueChange={(v) => setStatus(v as any)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="Present">Present</SelectItem><SelectItem value="Late">Late</SelectItem><SelectItem value="Absent">Absent</SelectItem></SelectContent>
          </Select>
        </div>
        <Button onClick={mark} disabled={!canEdit} className="bg-navy text-navy-foreground hover:bg-navy/90"><Calendar className="size-4 mr-2" />Mark</Button>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-3"><h3 className="font-semibold">Daily breakdown (14 days)</h3>
            <Button variant="outline" size="sm" onClick={() => toast.info("Export (demo)")}><FileDown className="size-4 mr-2" />Export</Button>
          </div>
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="day" fontSize={10} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Bar dataKey="Present" stackId="a" fill="#10b981" />
                <Bar dataKey="Late" stackId="a" fill="#d4af37" />
                <Bar dataKey="Absent" stackId="a" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="font-semibold mb-3">Today summary</h3>
          {[
            ["Present", attendance.filter((a) => a.date === date && a.status === "Present").length, CheckCircle2, "text-emerald-600"],
            ["Late", attendance.filter((a) => a.date === date && a.status === "Late").length, Clock, "text-gold"],
            ["Absent", attendance.filter((a) => a.date === date && a.status === "Absent").length, XCircle, "text-rose-600"],
          ].map(([l, v, I, c]: any) => (
            <div key={l} className="flex items-center gap-3 p-3 rounded-lg border mb-2">
              <I className={`size-5 ${c}`} /><div className="flex-1">{l}</div><div className="font-bold text-lg">{v}</div>
            </div>
          ))}
        </Card>
      </div>

      <Card className="mt-4 p-0 overflow-hidden">
        <div className="p-4 border-b flex items-center justify-between"><h3 className="font-semibold">Monthly eligibility</h3>
          <span className="text-xs text-muted-foreground">≥80% attendance → allowance eligible</span></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr><th className="text-left p-3">Staff</th><th className="text-left p-3">Department</th><th className="text-left p-3">Attendance</th><th className="text-left p-3">Eligibility</th></tr></thead>
            <tbody>
              {eligibility.slice(0, 20).map((s) => (
                <tr key={s.id} className="border-t"><td className="p-3 font-medium">{s.fullName}</td><td className="p-3 text-muted-foreground">{s.department}</td>
                  <td className="p-3"><div className="flex items-center gap-2"><div className="h-2 rounded-full bg-muted flex-1 max-w-32 overflow-hidden"><div className={`h-full ${s.eligible ? "bg-emerald-500" : "bg-rose-500"}`} style={{ width: `${s.pct}%` }} /></div><span className="text-xs font-mono">{s.pct}%</span></div></td>
                  <td className="p-3"><Badge className={s.eligible ? "bg-emerald-500/15 text-emerald-700" : "bg-rose-500/15 text-rose-700"}>{s.eligible ? "Eligible" : "Not eligible"}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  );
}
