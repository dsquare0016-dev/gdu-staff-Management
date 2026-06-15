import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { StatCard } from "@/components/StatCard";
import { SectionCard } from "@/components/SectionCard";
import { useAuth } from "@/lib/auth";
import { useCollection } from "@/lib/store";
import { Users, CheckCircle2, Clock, XCircle, Wallet, Bell, Cake, LogOut, TrendingUp, Activity } from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/dashboard")({ component: DashboardPage });

function DashboardPage() {
  const { user } = useAuth();
  const [staff] = useCollection("staff");
  const [attendance] = useCollection("attendance");
  const [allowances] = useCollection("allowances");
  const [announcements] = useCollection("announcements");
  const [departments] = useCollection("departments");

  const today = new Date().toISOString().slice(0, 10);
  const todays = attendance.filter((a) => a.date === today);
  const present = todays.filter((a) => a.status === "Present").length;
  const late = todays.filter((a) => a.status === "Late").length;
  const absent = todays.filter((a) => a.status === "Absent").length;
  const pct = todays.length ? Math.round(((present + late) / todays.length) * 100) : 0;
  const pending = allowances.filter((a) => a.status === "Pending").length;
  const approved = allowances.filter((a) => a.status === "Approved" || a.status === "Paid").length;

  // chart data
  const trend = Array.from({ length: 14 }).map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (13 - i));
    const ds = d.toISOString().slice(0, 10);
    const day = attendance.filter((a) => a.date === ds);
    const p = day.filter((a) => a.status !== "Absent").length;
    return { day: d.toLocaleDateString("en", { weekday: "short" }), value: day.length ? Math.round((p / day.length) * 100) : 0 };
  });

  const byDept = departments.map((d) => ({ name: d.name.replace(" and ", " & "), staff: staff.filter((s) => s.department === d.name).length }));
  const statusData = ["Pending","Approved","Paid","Declined","Processing"].map((s) => ({
    name: s, value: allowances.filter((a) => a.status === s).length,
  }));
  const COLORS = ["#1f2a55", "#d4af37", "#7c4dff", "#ef4444", "#10b981"];

  const birthdays = staff.slice(0, 3).map((s) => ({ name: s.fullName, date: s.dob.slice(5) }));
  const retirements = staff.slice(3, 6).map((s) => ({ name: s.fullName, in: `${1 + Math.floor(Math.random()*9)} mo` }));

  return (
    <AppShell title={`Welcome back, ${user?.name.split(" ")[0]}`}>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard label="Total Staff" value={staff.length} icon={Users} accent="navy" trend="+3 this month" delay={0} />
        <StatCard label="Present Today" value={present} icon={CheckCircle2} accent="green" delay={0.05} />
        <StatCard label="Late Today" value={late} icon={Clock} accent="gold" delay={0.1} />
        <StatCard label="Absent Today" value={absent} icon={XCircle} accent="red" delay={0.15} />
        <StatCard label="Attendance %" value={`${pct}%`} icon={TrendingUp} accent="navy" trend="Monthly target 80%" delay={0.2} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
        <StatCard label="Pending Allowances" value={pending} icon={Wallet} accent="gold" />
        <StatCard label="Approved / Paid" value={approved} icon={CheckCircle2} accent="green" />
        <StatCard label="Active Users" value={8} icon={Activity} accent="navy" trend="Live now" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-6">
        <SectionCard title="Attendance trend (14d)" className="lg:col-span-2">
          <div className="h-72">
            <ResponsiveContainer>
              <LineChart data={trend} margin={{ left: -20, right: 12, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="day" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Line type="monotone" dataKey="value" stroke="#1f2a55" strokeWidth={3} dot={{ r: 3, fill: "#d4af37" }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
        <SectionCard title="Allowance status">
          <div className="h-72">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" outerRadius={80} innerRadius={45}>
                  {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
        <SectionCard title="Staff by department" className="lg:col-span-2">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={byDept} margin={{ left: -10, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="name" fontSize={10} interval={0} angle={-15} textAnchor="end" height={60} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Bar dataKey="staff" fill="#d4af37" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard title="Pinned announcements">
          <ul className="space-y-3">
            {announcements.slice(0, 3).map((a) => (
              <li key={a.id} className="p-3 rounded-lg border bg-card/50">
                <div className="flex items-center gap-2">
                  <Bell className="size-4 text-gold" />
                  <span className="font-medium text-sm">{a.title}</span>
                  {a.pinned && <Badge variant="outline" className="ml-auto text-[10px] border-gold/40 text-gold">Pinned</Badge>}
                </div>
                <p className="text-xs text-muted-foreground mt-1.5">{a.body}</p>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        <SectionCard title="Birthday reminders">
          <ul className="space-y-2">
            {birthdays.map((b) => (
              <li key={b.name} className="flex items-center gap-3 text-sm">
                <div className="size-9 rounded-full bg-gold/15 text-gold flex items-center justify-center"><Cake className="size-4" /></div>
                <div className="flex-1">{b.name}</div>
                <span className="text-muted-foreground text-xs">{b.date}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
        <SectionCard title="Retirement reminders">
          <ul className="space-y-2">
            {retirements.map((b) => (
              <li key={b.name} className="flex items-center gap-3 text-sm">
                <div className="size-9 rounded-full bg-navy/10 text-navy flex items-center justify-center"><LogOut className="size-4" /></div>
                <div className="flex-1">{b.name}</div>
                <span className="text-muted-foreground text-xs">in {b.in}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </AppShell>
  );
}
