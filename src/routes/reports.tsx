import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, useAppSettings } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Users,
  Calendar,
  Wallet,
  BarChart3,
  RefreshCw,
  FileDown,
  TrendingUp,
  Activity,
  UserCheck,
  Circle,
} from "lucide-react";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

export const Route = createFileRoute("/reports")({ component: ReportsPage });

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

const getAllowanceForStaff = (s: any, baseAmount: number) => {
  const level = parseInt(s.gradeLevel?.replace(/\D/g, "")) || 8;
  const step = parseInt(s.step?.replace(/\D/g, "")) || 1;
  return baseAmount + (level - 8) * 5000 + (step - 1) * 1000;
};

const getActiveAllowanceForStaff = (s: any, baseAmount: number, attendanceRecords: any[]) => {
  const baseAllowance = getAllowanceForStaff(s, baseAmount);
  const staffAtt = attendanceRecords.filter((a: any) => a.staffId === s.staffId);
  if (staffAtt.length === 0) return 0;
  const present = staffAtt.filter((a: any) => a.status === "Present" || a.status === "Late").length;
  const pct = present / staffAtt.length;
  return Math.round(baseAllowance * pct);
};

const PIE_COLORS = [
  "#1f2a55",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#14b8a6",
  "#f43f5e",
  "#a855f7",
];

function ReportsPage() {
  const { user } = useAuth();
  const [staff] = useCollection("staff");
  const [attendance] = useCollection("attendance");
  const [allowances] = useCollection("allowances");
  const [departments] = useCollection("departments");

  const [rules] = useAppSettings<AllowanceRules>("allowance_rules", DEFAULT_RULES);
  const baseAllowanceAmount = rules?.amount ?? 80000;

  // Tab State
  const [activeTab, setActiveTab] = useState<"overview" | "staff" | "attendance" | "allowance">(
    "overview",
  );
  const [timeFilter, setTimeFilter] = useState("This Month");

  // Data calculations
  const totalStaffCount = staff.length;
  const activeStaffCount = staff.filter((s: any) => s.status === "Active").length;

  const today = new Date().toISOString().slice(0, 10);
  const todayAtt = attendance.filter((a: any) => a.date === today);
  const presentToday = todayAtt.filter(
    (a: any) => a.status === "Present" || a.status === "Late",
  ).length;
  const todayPct = totalStaffCount > 0 ? Math.round((presentToday / totalStaffCount) * 100) : 0;

  const monthlyAllowanceSum = useMemo(() => {
    return staff
      .filter(
        (s: any) =>
          s.status === "Active" &&
          (rules.eligibleRoles?.includes(s.role) ?? true) &&
          (rules.eligibleDepartments?.includes(s.department) ?? true),
      )
      .reduce((sum: number, s: any) => sum + getAllowanceForStaff(s, baseAllowanceAmount), 0);
  }, [staff, baseAllowanceAmount, rules]);

  const activeUsersCount = useMemo(() => {
    return staff.filter((s: any) => s.status === "Active").length;
  }, [staff]);

  // Chart 1: Attendance Trend (Weekly) from database records
  const attendanceTrendData = useMemo(() => {
    const weeks = [
      { name: "Week 1", Present: 0, Absent: 0, Late: 0 },
      { name: "Week 2", Present: 0, Absent: 0, Late: 0 },
      { name: "Week 3", Present: 0, Absent: 0, Late: 0 },
      { name: "Week 4", Present: 0, Absent: 0, Late: 0 },
    ];

    if (!attendance || attendance.length === 0) {
      return weeks;
    }

    const now = new Date();
    const oneDay = 24 * 60 * 60 * 1000;

    attendance.forEach((a: any) => {
      if (!a.date) return;
      const recordDate = new Date(a.date);
      const diffDays = Math.floor((now.getTime() - recordDate.getTime()) / oneDay);
      
      let weekIdx = -1;
      if (diffDays >= 0 && diffDays < 7) {
        weekIdx = 3; // Week 4 (current week)
      } else if (diffDays >= 7 && diffDays < 14) {
        weekIdx = 2; // Week 3
      } else if (diffDays >= 14 && diffDays < 21) {
        weekIdx = 1; // Week 2
      } else if (diffDays >= 21 && diffDays < 28) {
        weekIdx = 0; // Week 1
      }

      if (weekIdx !== -1) {
        if (a.status === "Present") {
          weeks[weekIdx].Present += 1;
        } else if (a.status === "Late") {
          weeks[weekIdx].Late += 1;
        } else if (a.status === "Absent") {
          weeks[weekIdx].Absent += 1;
        }
      }
    });

    return weeks;
  }, [attendance]);

  // Chart 2: Staff Distribution (By Department Donut Chart)
  const deptDistributionData = useMemo(() => {
    return departments.map((d: any) => {
      const count = staff.filter((s: any) => s.department === d.name).length;
      return { name: d.name, value: count };
    }).filter((x: any) => x.value > 0);
  }, [staff, departments]);

  // Chart 3: Allowance Trend (Monthly paid/approved expenditure) from DB
  const allowanceTrendData = useMemo(() => {
    const paidAllowances = allowances.filter((a: any) => a.status === "Paid" || a.status === "Approved");
    const monthsMap: Record<string, number> = {};
    
    paidAllowances.forEach((a: any) => {
      const m = a.month; // e.g. "2026-07"
      monthsMap[m] = (monthsMap[m] || 0) + Number(a.amount);
    });
    
    const monthsKeys = Object.keys(monthsMap).sort();
    if (monthsKeys.length === 0) {
      // Return 0 for the last 5 months
      const defaultMonths = [];
      for (let i = 4; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const label = d.toLocaleString("default", { month: "short" });
        defaultMonths.push({ name: label, Expenditure: 0 });
      }
      return defaultMonths;
    }
    
    return monthsKeys.map((m) => {
      const [year, monthStr] = m.split("-");
      const d = new Date(parseInt(year), parseInt(monthStr) - 1, 1);
      const name = d.toLocaleString("default", { month: "short" }) + " " + year.slice(-2);
      return {
        name,
        Expenditure: monthsMap[m]
      };
    });
  }, [allowances]);

  if (!user || user.role === "staff" || user.role === "adhoc") {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center min-h-[400px]">
          <Card className="max-w-md p-8 text-center border-slate-100 shadow-xl rounded-3xl bg-white">
            <h2 className="text-xl font-black text-rose-600 tracking-tight">Access Denied</h2>
            <p className="text-sm text-slate-500 font-medium mt-2 leading-relaxed">
              You do not have the required administrative permissions to access the workforce
              reports and analytics dashboard.
            </p>
          </Card>
        </div>
      </AppShell>
    );
  }

  const handleRefresh = () => {
    toast.success("Analytics data refreshed successfully.");
  };

  const handleExport = () => {
    // Generate simple reports CSV/Excel simulation
    const content = `GDU Workforce Analytics Report - ${timeFilter}\nRun Date: ${new Date().toLocaleString()}\n\nTotal Staff: ${totalStaffCount}\nToday Attendance: ${todayPct}%\nMonthly Allowances: ₦${monthlyAllowanceSum.toLocaleString()}\nActive Users: ${activeUsersCount}\n`;
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `GDU_Workforce_Analytics_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Analytics report downloaded successfully!");
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Main Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-white">
              Reports & Analytics
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Workforce insights and performance metrics
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto">
            <Select value={timeFilter} onValueChange={setTimeFilter}>
              <SelectTrigger className="w-36 h-9 rounded-lg">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Today">Today</SelectItem>
                <SelectItem value="This Week">This Week</SelectItem>
                <SelectItem value="This Month">This Month</SelectItem>
                <SelectItem value="This Quarter">This Quarter</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              className="h-9 gap-1.5 rounded-lg"
            >
              <RefreshCw className="size-4" /> Refresh
            </Button>
            <Button
              onClick={handleExport}
              className="h-9 gap-1.5 bg-navy text-white hover:bg-navy/95 rounded-lg px-4 font-semibold"
            >
              <FileDown className="size-4" /> Export Report
            </Button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Total Staff */}
          <Card className="shadow-sm border-slate-100 bg-slate-50/50 dark:bg-slate-900/40 dark:border-slate-800 p-4 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-muted-foreground block">Total Staff</span>
              <span className="text-3xl font-extrabold font-display tracking-tight text-slate-800 dark:text-white mt-1 block">
                {totalStaffCount}
              </span>
            </div>
            <div className="size-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400">
              <Users className="size-5" />
            </div>
          </Card>

          {/* Card 2: Today Attendance */}
          <Card className="shadow-sm border-slate-100 bg-emerald-50/20 dark:bg-emerald-950/10 dark:border-emerald-950/20 p-4 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-muted-foreground block">
                Today Attendance
              </span>
              <span className="text-3xl font-extrabold font-display tracking-tight text-emerald-600 dark:text-emerald-400 mt-1 block">
                {todayPct}%
              </span>
            </div>
            <div className="size-10 rounded-full bg-emerald-100/40 dark:bg-emerald-900/20 flex items-center justify-center text-emerald-600">
              <Calendar className="size-5" />
            </div>
          </Card>

          {/* Card 3: Monthly Allowances */}
          <Card className="shadow-sm border-slate-100 bg-amber-50/20 dark:bg-amber-950/10 dark:border-amber-950/20 p-4 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-muted-foreground block">
                Monthly Allowances
              </span>
              <span className="text-2xl font-extrabold font-display tracking-tight text-amber-600 dark:text-amber-400 mt-1 block">
                ₦{monthlyAllowanceSum.toLocaleString()}
              </span>
            </div>
            <div className="size-10 rounded-full bg-amber-100/40 dark:bg-amber-900/20 flex items-center justify-center text-amber-600">
              <Wallet className="size-5" />
            </div>
          </Card>

          {/* Card 4: Active Users */}
          <Card className="shadow-sm border-slate-100 bg-blue-50/20 dark:bg-blue-950/10 dark:border-blue-950/20 p-4 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-muted-foreground block">
                Active Users
              </span>
              <span className="text-3xl font-extrabold font-display tracking-tight text-blue-600 dark:text-blue-400 mt-1 block">
                {activeUsersCount}
              </span>
            </div>
            <div className="size-10 rounded-full bg-blue-100/40 dark:bg-blue-900/20 flex items-center justify-center text-blue-600">
              <BarChart3 className="size-5" />
            </div>
          </Card>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-slate-200 dark:border-slate-800">
          {[
            { id: "overview", label: "Overview" },
            { id: "staff", label: "Staff Analytics" },
            { id: "attendance", label: "Attendance" },
            { id: "allowance", label: "Allowance Summary" },
          ].map((tab: any) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 text-xs font-semibold uppercase tracking-wider border-b-2 -mb-px transition duration-200 ${
                activeTab === tab.id
                  ? "border-navy text-navy font-bold dark:border-gold dark:text-gold"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Contents */}
        {activeTab === "overview" && (
          <div className="grid grid-cols-12 gap-6">
            {/* 1. Attendance Trend Card */}
            <Card className="col-span-12 lg:col-span-6 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold text-slate-800 dark:text-slate-100">
                  Attendance Trend
                </CardTitle>
                <p className="text-xs text-muted-foreground">Weekly attendance overview</p>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={attendanceTrendData} margin={{ left: -20 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
                      <XAxis dataKey="name" fontSize={9} />
                      <YAxis fontSize={9} />
                      <Tooltip contentStyle={{ fontSize: "11px", borderRadius: "8px" }} />
                      <Legend wrapperStyle={{ fontSize: "10px" }} />
                      <Bar dataKey="Present" fill="#10b981" />
                      <Bar dataKey="Late" fill="#f59e0b" />
                      <Bar dataKey="Absent" fill="#ef4444" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* 2. Staff Distribution Card */}
            <Card className="col-span-12 lg:col-span-6 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold text-slate-800 dark:text-slate-100">
                  Staff Distribution
                </CardTitle>
                <p className="text-xs text-muted-foreground">By department</p>
              </CardHeader>
              <CardContent className="pt-4 flex flex-col items-center justify-center">
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={deptDistributionData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={60}
                        outerRadius={90}
                        paddingAngle={3}
                      >
                        {deptDistributionData.map((entry: any, index: number) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={PIE_COLORS[index % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => [`${value} Staff`, "Count"]}
                        contentStyle={{ fontSize: "11px" }}
                      />
                      <Legend
                        layout="vertical"
                        align="right"
                        verticalAlign="middle"
                        wrapperStyle={{ fontSize: "10px" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* 3. Allowance Trend Card */}
            <Card className="col-span-12 lg:col-span-6 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold text-slate-800 dark:text-slate-100">
                  Allowance Trend
                </CardTitle>
                <p className="text-xs text-muted-foreground">Monthly allowance expenditure</p>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={allowanceTrendData} margin={{ left: -10 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
                      <XAxis dataKey="name" fontSize={9} />
                      <YAxis fontSize={9} />
                      <Tooltip
                        formatter={(value) => [`₦${value.toLocaleString()}`, "Expenditure"]}
                        contentStyle={{ fontSize: "11px" }}
                      />
                      <Bar dataKey="Expenditure" fill="#1f2a55" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* 4. Quick Stats Card */}
            <Card className="col-span-12 lg:col-span-6 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold text-slate-800 dark:text-slate-100">
                  Quick Stats
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 space-y-4">
                <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-900/30 rounded-xl border border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="size-8 rounded-full bg-emerald-100/40 text-emerald-600 flex items-center justify-center shrink-0">
                      <UserCheck className="size-4" />
                    </div>
                    <div>
                      <span className="font-semibold text-xs text-slate-700 dark:text-slate-300 block">
                        Total Active Staff
                      </span>
                      <span className="text-[10px] text-muted-foreground">Currently active</span>
                    </div>
                  </div>
                  <span className="font-bold text-lg font-mono">{activeStaffCount}</span>
                </div>

                <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-900/30 rounded-xl border border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="size-8 rounded-full bg-blue-100/40 text-blue-600 flex items-center justify-center shrink-0">
                      <Activity className="size-4" />
                    </div>
                    <div>
                      <span className="font-semibold text-xs text-slate-700 dark:text-slate-300 block">
                        Logged In Users
                      </span>
                      <span className="text-[10px] text-muted-foreground">In system</span>
                    </div>
                  </div>
                  <span className="font-bold text-lg font-mono">{activeUsersCount}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Tab 2: Staff Details */}
        {activeTab === "staff" && (
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-bold">Department Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900 text-xs font-semibold uppercase text-muted-foreground">
                    <tr className="border-b">
                      <th className="text-left p-4">Department</th>
                      <th className="text-left p-4">Staff Count</th>
                      <th className="text-left p-4">Allowance Distribution</th>
                      <th className="text-left p-4">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {departments.length === 0 ? (
                      <tr><td colSpan={4} className="p-4 text-center text-muted-foreground">No report data available yet</td></tr>
                    ) : (
                    departments.map((d: any) => {
                      const count = staff.filter((s: any) => s.department === d.name).length;
                      const deptStaffIds = staff
                        .filter((s: any) => s.department === d.name)
                        .map((s: any) => s.staffId);
                      const deptPaidAllowances = allowances.filter(
                        (a: any) => deptStaffIds.includes(a.staffId) && a.status === "Paid"
                      );
                      const deptAllowance = deptPaidAllowances.reduce(
                        (sum: number, a: any) => sum + Number(a.amount),
                        0
                      );
                      return (
                        <tr key={d.id} className="border-b hover:bg-slate-50/40">
                          <td className="p-4 font-semibold text-slate-800 dark:text-slate-200">
                            {d.name}
                          </td>
                          <td className="p-4 font-mono font-medium">{count} Staff</td>
                          <td className="p-4 font-mono font-semibold text-emerald-700">
                            ₦{deptAllowance.toLocaleString()}
                          </td>
                          <td className="p-4">
                            <Badge className="bg-emerald-500/10 text-emerald-700">Active</Badge>
                          </td>
                        </tr>
                      );
                    }))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tab 3: Attendance Sheet */}
        {activeTab === "attendance" && (
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-bold">Attendance Statistics</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900 text-xs font-semibold uppercase text-muted-foreground">
                    <tr className="border-b">
                      <th className="text-left p-4">Date</th>
                      <th className="text-center p-4">Present</th>
                      <th className="text-center p-4">Late</th>
                      <th className="text-center p-4">Absent</th>
                      <th className="text-right p-4">Compliance Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 7 }).map((_, i: number) => {
                      const d = new Date();
                      d.setDate(d.getDate() - i);
                      const ds = d.toISOString().slice(0, 10);
                      const dayAtt = attendance.filter((a: any) => a.date === ds);
                      const present = dayAtt.filter((a: any) => a.status === "Present").length;
                      const late = dayAtt.filter((a: any) => a.status === "Late").length;
                      const absent = dayAtt.filter((a: any) => a.status === "Absent").length;
                      return (
                        <tr key={i} className="border-b hover:bg-slate-50/40">
                          <td className="p-4 font-semibold">
                            {d.toLocaleDateString(undefined, {
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                            })}
                          </td>
                          <td className="p-4 text-center text-emerald-600 font-bold">
                            {present}
                          </td>
                          <td className="p-4 text-center text-amber-600 font-bold">
                            {late}
                          </td>
                          <td className="p-4 text-center text-rose-600 font-bold">
                            {absent}
                          </td>
                          <td className="p-4 text-right">
                            <Badge className="bg-emerald-500/10 text-emerald-700">
                              Satisfactory
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tab 4: Allowance Summary */}
        {activeTab === "allowance" && (
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-bold">Allowance Expenditure Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900 text-xs font-semibold uppercase text-muted-foreground">
                    <tr className="border-b">
                      <th className="text-left p-4">Rank Grade</th>
                      <th className="text-left p-4">Staff Count</th>
                      <th className="text-left p-4">Average Allowance</th>
                      <th className="text-right p-4">Subtotal Allowance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {["GL 8", "GL 9", "GL 10", "GL 12", "GL 14", "GL 16"].map((gl: string) => {
                      const count = staff.filter((s: any) =>
                        (s.gradeLevel || "").includes(gl),
                      ).length;
                      
                      const glStaffIds = staff
                        .filter((s: any) => (s.gradeLevel || "").includes(gl))
                        .map((s: any) => s.staffId);
                      
                      const glPaid = allowances.filter(
                        (a: any) => glStaffIds.includes(a.staffId) && a.status === "Paid"
                      );
                      
                      const subtotal = glPaid.reduce((sum: number, a: any) => sum + Number(a.amount), 0);
                      const avg = glPaid.length ? Math.round(subtotal / glPaid.length) : 0;
                      return (
                        <tr key={gl} className="border-b hover:bg-slate-50/40">
                          <td className="p-4 font-semibold">{gl}</td>
                          <td className="p-4 font-mono">{count} Staff</td>
                          <td className="p-4 font-mono font-semibold">₦{avg.toLocaleString()}</td>
                          <td className="p-4 text-right font-mono font-bold text-slate-800 dark:text-slate-100">
                            ₦{subtotal.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
