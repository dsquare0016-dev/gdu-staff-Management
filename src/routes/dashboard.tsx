import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { StatCard } from "@/components/StatCard";
import { SectionCard } from "@/components/SectionCard";
import { useAuth, useActiveUserCount } from "@/lib/auth";
import { useCollection, uid, useAppSettings } from "@/lib/store";
import {
  Users,
  CheckCircle2,
  Clock,
  XCircle,
  Wallet,
  Bell,
  Cake,
  LogOut,
  TrendingUp,
  Activity,
  UserCircle,
  Landmark,
  Search,
  ShieldCheck,
  ArrowUpDown,
  ShieldAlert,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
  BarChart,
  Bar,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { useState, useMemo } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { DEPARTMENTS } from "@/lib/mock/seed";
import { QRCode } from "@/components/QRCode";
import { Loader } from "@/components/Loader";

export const Route = createFileRoute("/dashboard")({ component: DashboardPage });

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

// Helper to calculate dynamic salaries
const getSalaryForStaff = (s: any) => {
  const level = parseInt(s.gradeLevel?.replace(/\D/g, "")) || 8;
  const step = parseInt(s.step?.replace(/\D/g, "")) || 1;
  const base = level * 18000 + 60000;
  return base + step * 5000;
};

const getActiveSalaryForStaff = (s: any, attendanceRecords: any[]) => {
  const baseSalary = getSalaryForStaff(s);
  const staffAtt = attendanceRecords.filter((a) => a.staffId === s.staffId);
  if (staffAtt.length === 0) return 0;
  const present = staffAtt.filter((a) => a.status === "Present" || a.status === "Late").length;
  const pct = present / staffAtt.length;
  return Math.round(baseSalary * pct);
};

function SystemBroadcastPanel() {
  const [broadcast, setBroadcast] = useAppSettings<{
    id: string;
    message: string;
    enableRibbons: boolean;
    createdAt: string;
  } | null>("system_broadcast", null);

  const [message, setMessage] = useState("");
  const [enableRibbons, setEnableRibbons] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    if (!message.trim()) {
      toast.error("Please enter a broadcast message.");
      return;
    }
    setLoading(true);
    try {
      const newBroadcast = {
        id: uid(),
        message: message.trim(),
        enableRibbons,
        createdAt: new Date().toISOString(),
      };
      setBroadcast(newBroadcast);
      toast.success("System broadcast published successfully!");
      setMessage("");
      setEnableRibbons(false);
    } catch (err: any) {
      toast.error("Failed to publish broadcast: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    setLoading(true);
    try {
      setBroadcast(null);
      toast.success("Active broadcast cleared.");
    } catch (err: any) {
      toast.error("Failed to clear broadcast: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground leading-relaxed">
        Publish an official announcement to all portal users. The message will pop up as an interceptor modal immediately when they navigate or log in.
      </p>
      
      <div className="space-y-2">
        <Label className="text-xs font-semibold">Broadcast Message</Label>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Type the official message here..."
          className="w-full min-h-[100px] p-3 text-sm rounded-lg border bg-background text-foreground focus:ring-1 focus:ring-gold outline-none resize-y"
        />
      </div>

      <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
        <div className="space-y-0.5">
          <Label className="text-xs font-semibold block cursor-pointer" htmlFor="ribbon-toggle">Enable Celebration Ribbons</Label>
          <span className="text-[10px] text-muted-foreground block">
            Animate falling ribbons/confetti over the user's screen during the announcement.
          </span>
        </div>
        <Checkbox
          id="ribbon-toggle"
          checked={enableRibbons}
          onCheckedChange={(checked) => setEnableRibbons(!!checked)}
          className="border-gold/50 data-[state=checked]:bg-gold data-[state=checked]:text-navy"
        />
      </div>

      <div className="flex gap-2 justify-end">
        {broadcast && (
          <Button
            variant="outline"
            onClick={handleClear}
            disabled={loading}
            className="border-red-500/30 text-red-500 hover:bg-red-500/10 hover:text-red-500 h-9 px-4 text-xs font-semibold"
          >
            Clear Active Broadcast
          </Button>
        )}
        <Button
          onClick={handleSend}
          disabled={loading}
          className="bg-gold text-navy hover:bg-gold/90 h-9 px-6 text-xs font-bold"
        >
          Send Broadcast
        </Button>
      </div>

      {broadcast && (
        <div className="mt-4 p-3.5 rounded-lg border border-gold/10 bg-gold/5 text-xs space-y-1">
          <div className="font-semibold text-gold uppercase tracking-wider text-[9px]">Active Broadcast</div>
          <div className="text-muted-foreground font-mono text-[10px]">ID: {broadcast.id}</div>
          <div className="text-foreground whitespace-pre-wrap mt-1 text-sm bg-background/50 p-2.5 rounded border">{broadcast.message}</div>
          <div className="text-muted-foreground text-[10px] pt-1">
            Ribbons: {broadcast.enableRibbons ? "Enabled 🌟" : "Disabled"} · Published: {new Date(broadcast.createdAt).toLocaleString()}
          </div>
        </div>
      )}
    </div>
  );
}

function DashboardPage() {
  const { user } = useAuth();
  const activeUserCount = useActiveUserCount();
  const [staff, setStaff] = useCollection("staff");
  const [attendance] = useCollection("attendance");
  const [allowances] = useCollection("allowances");
  const [announcements] = useCollection("announcements");
  const [departments] = useCollection("departments");
  const activeDepts = departments && departments.length > 0 ? departments : DEPARTMENTS;
  const [paymentHistory, setPaymentHistory, loadingPayments, errorPayments] =
    useCollection("paymentHistory");

  const today = new Date().toISOString().slice(0, 10);

  // Dashboard access roles
  const hasFullDashboard = user
    ? ["admin", "dg", "ict", "technical_assistant", "super_admin"].includes(user.role)
    : false;
  const isAccounts = user ? user.role === "accounts" : false;

  // Check if bypass is enabled in localStorage
  const isBypassEnabled = useMemo(() => {
    try {
      const raw = localStorage.getItem("gdu:security_policies");
      if (raw) {
        return !!JSON.parse(raw).allowUnverifiedAdminLogin;
      }
    } catch {}
    return false;
  }, []);

  // State for toggling dashboard view mode
  const [viewMode, setViewMode] = useState<"org" | "accounts" | "personal">(() => {
    if (hasFullDashboard) return "org";
    if (isAccounts) return "accounts";
    return "personal";
  });

  // Accounts Dashboard filtering & search states
  const [searchQ, setSearchQ] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [payFilter, setPayFilter] = useState("all");
  const [approveFilter, setApproveFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name");

  // Dialog / Modal states
  const [viewingStaff, setViewingStaff] = useState<any | null>(null);
  const [processingStaff, setProcessingStaff] = useState<any | null>(null);
  const [bankChecked, setBankChecked] = useState(false);
  const [paymentVerified, setPaymentVerified] = useState(false);
  const [paymentAction, setPaymentAction] = useState<
    "Processing" | "Paid" | "SubmitApproval" | "Declined"
  >("Processing");
  const [actionReason, setActionReason] = useState("");

  // 1. Calculations for Org View
  const todays = attendance.filter((a) => a.date === today);
  const orgPresent = todays.filter((a) => a.status === "Present").length;
  const orgLate = todays.filter((a) => a.status === "Late").length;
  const orgAbsent = todays.filter((a) => a.status === "Absent").length;
  const orgPct = todays.length ? Math.round(((orgPresent + orgLate) / todays.length) * 100) : 0;
  const orgPending = allowances.filter((a) => a.status === "Pending").length;
  const orgApproved = allowances.filter(
    (a) => a.status === "Approved" || a.status === "Paid",
  ).length;

  const orgTrend = Array.from({ length: 14 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const ds = d.toISOString().slice(0, 10);
    const day = attendance.filter((a) => a.date === ds);
    const p = day.filter((a) => a.status !== "Absent").length;
    return {
      day: d.toLocaleDateString("en", { weekday: "short" }),
      value: day.length ? Math.round((p / day.length) * 100) : 0,
    };
  });

  const byDept = departments.map((d: any) => ({
    name: d.name.replace(" and ", " & "),
    staff: staff.filter((s) => s.department === d.name).length,
  }));
  const statusData = ["Pending", "Approved", "Paid", "Declined", "Processing"].map((s) => ({
    name: s,
    value: allowances.filter((a) => a.status === s).length,
  }));
  const COLORS = ["#1f2a55", "#d4af37", "#7c4dff", "#ef4444", "#10b981"];

  const birthdays = staff
    .filter((s) => s.dob)
    .slice(0, 3)
    .map((s) => ({ name: s.fullName, date: s.dob.slice(5) }));
  const retirements = staff
    .slice(3, 6)
    .map((s) => ({ name: s.fullName, in: `${1 + Math.floor(Math.random() * 9)} mo` }));

  // 2. Calculations for Personal View
  const myStaffRecord = user ? staff.find((s) => s.staffId === user.staffId) : undefined;
  const myAtt = user ? attendance.filter((a) => a.staffId === user.staffId) : [];
  const myPresent = myAtt.filter((a) => a.status === "Present").length;
  const myLate = myAtt.filter((a) => a.status === "Late").length;
  const myAbsent = myAtt.filter((a) => a.status === "Absent").length;
  const myPct = myAtt.length ? Math.round(((myPresent + myLate) / myAtt.length) * 100) : 0;

  const myAllowances = user ? allowances.filter((a) => a.staffId === user.staffId) : [];
  const myPending = myAllowances.filter((a) => a.status === "Pending").length;
  const myPaidAndApproved = myAllowances.filter(
    (a) => a.status === "Approved" || a.status === "Paid",
  ).length;

  const myTrend = Array.from({ length: 14 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const ds = d.toISOString().slice(0, 10);
    const dayRecord = myAtt.find((a) => a.date === ds);
    let score = 0;
    if (dayRecord) {
      if (dayRecord.status === "Present") score = 100;
      else if (dayRecord.status === "Late") score = 70;
    }
    return { day: d.toLocaleDateString("en", { weekday: "short" }), value: score };
  });

  const myStatusData = ["Pending", "Approved", "Paid", "Declined", "Processing"]
    .map((s) => ({
      name: s,
      value: myAllowances.filter((a) => a.status === s).length,
    }))
    .filter((x) => x.value > 0);

  // 3. Accounts Dashboard Calculations & Filtering
  const totalPayrollBudget = useMemo(
    () => staff.reduce((acc, curr) => acc + getActiveSalaryForStaff(curr, attendance), 0),
    [staff, attendance],
  );
  const totalDisbursedSalaries = useMemo(
    () =>
      staff
        .filter((s) => s.paymentStatus === "Paid")
        .reduce((acc, curr) => acc + getActiveSalaryForStaff(curr, attendance), 0),
    [staff, attendance],
  );
  const pendingPaymentsCount = useMemo(
    () => staff.filter((s) => (s.paymentStatus || "Pending") === "Pending").length,
    [staff],
  );
  const disbursedAllowancesSum = useMemo(
    () => allowances.filter((a) => a.status === "Paid").reduce((acc, curr) => acc + curr.amount, 0),
    [allowances],
  );

  const filteredStaffAccounts = useMemo(() => {
    return staff
      .filter((s) => {
        const matchesQ =
          searchQ === "" ||
          s.fullName.toLowerCase().includes(searchQ.toLowerCase()) ||
          s.staffId.toLowerCase().includes(searchQ.toLowerCase());
        const matchesDept = deptFilter === "all" || s.department === deptFilter;
        const matchesPay = payFilter === "all" || (s.paymentStatus || "Pending") === payFilter;
        const matchesApprove =
          approveFilter === "all" || (s.approvalStatus || "Pending") === approveFilter;
        return matchesQ && matchesDept && matchesPay && matchesApprove;
      })
      .sort((a: any, b: any) => {
        if (sortBy === "salary") return getActiveSalaryForStaff(b, attendance) - getActiveSalaryForStaff(a, attendance);
        if (sortBy === "id") return a.staffId.localeCompare(b.staffId);
        return a.fullName.localeCompare(b.fullName);
      });
  }, [staff, attendance, searchQ, deptFilter, payFilter, approveFilter, sortBy]);

  if (!user) {
    return <Loader />;
  }

  if (loadingPayments) {
    return <Loader text="LOADING PAYROLL HISTORY..." />;
  }

  if (errorPayments) {
    return (
      <AppShell title="Dashboard">
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-700 rounded-xl text-sm mb-4">
          <p className="font-semibold">Failed to retrieve payroll history</p>
          <p className="text-xs mt-1 text-rose-600">{errorPayments}</p>
        </div>
      </AppShell>
    );
  }

  // Execute payment/approval update
  const executePaymentAction = () => {
    if (!processingStaff) return;
    if (paymentAction === "Declined" && !actionReason.trim()) {
      toast.error("Please provide a reason for declining payment.");
      return;
    }

    const todayDateStr = new Date().toISOString().slice(0, 10);
    const amount = getActiveSalaryForStaff(processingStaff, attendance);

    // Prepare state variables
    let finalPayStatus: any = processingStaff.paymentStatus || "Pending";
    let finalApproveStatus: any = processingStaff.approvalStatus || "Pending";
    let lastPaid = processingStaff.lastPaymentDate || "";

    if (paymentAction === "Processing") {
      finalPayStatus = "Processing";
    } else if (paymentAction === "Paid") {
      finalPayStatus = "Paid";
      finalApproveStatus = "Approved";
      lastPaid = todayDateStr;

      // Log payment history event
      const logRecord = {
        id: uid(),
        staffId: processingStaff.staffId,
        staffName: processingStaff.fullName,
        amount: amount,
        status: "Paid",
        actionBy: user!.email,
        createdAt: new Date().toISOString(),
      };
      setPaymentHistory([logRecord, ...paymentHistory]);
    } else if (paymentAction === "SubmitApproval") {
      finalApproveStatus = "Pending";
    } else if (paymentAction === "Declined") {
      finalApproveStatus = "Declined";
      finalPayStatus = "Pending"; // reset payment status
    }

    // Save updated staff list
    setStaff(
      staff.map((s) =>
        s.staffId === processingStaff.staffId
          ? {
              ...s,
              paymentStatus: finalPayStatus,
              approvalStatus: finalApproveStatus,
              lastPaymentDate: lastPaid,
            }
          : s,
      ),
    );

    toast.success(`Payroll status updated successfully for ${processingStaff.fullName}.`);

    // Reset modal states
    setProcessingStaff(null);
    setBankChecked(false);
    setPaymentVerified(false);
    setPaymentAction("Processing");
    setActionReason("");
  };

  const handleOpenProcess = (s: any) => {
    setProcessingStaff(s);
    setBankChecked(false);
    setPaymentVerified(false);
    setPaymentAction("Processing");
  };

  return (
    <AppShell title={`Welcome back, ${user?.name.split(" ")[0]}`}>
      {user?.role === "super_admin" && isBypassEnabled && (
        <div className="mb-6 p-4 bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 rounded-xl text-xs flex items-center gap-2 font-medium">
          <ShieldAlert className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>Email verification bypass is enabled for admin roles.</span>
        </div>
      )}
      {/* View Segmented Tabs */}
      {(hasFullDashboard || isAccounts) && (
        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as any)} className="mb-6">
          <TabsList className="bg-muted p-1 rounded-full border border-gold/20 flex w-fit flex-wrap">
            {hasFullDashboard && (
              <TabsTrigger value="org" className="rounded-full px-5">
                Organization Overview
              </TabsTrigger>
            )}
            {isAccounts && (
              <TabsTrigger value="accounts" className="rounded-full px-5">
                Accounts & Payroll
              </TabsTrigger>
            )}
            <TabsTrigger value="personal" className="rounded-full px-5">
              My Personal View
            </TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {viewMode === "org" && hasFullDashboard && (
        /* ==================== 1. ORGANIZATION OVERVIEW ==================== */
        <div className="space-y-6 animate-fadeIn">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
            <StatCard
              label="Total Staff"
              value={staff.length}
              icon={Users}
              accent="navy"
              trend="+3 this month"
              delay={0}
            />
            <StatCard
              label="Present Today"
              value={orgPresent}
              icon={CheckCircle2}
              accent="green"
              delay={0.05}
            />
            <StatCard label="Late Today" value={orgLate} icon={Clock} accent="gold" delay={0.1} />
            <StatCard
              label="Absent Today"
              value={orgAbsent}
              icon={XCircle}
              accent="red"
              delay={0.15}
            />
            <StatCard
              label="Attendance %"
              value={`${orgPct}%`}
              icon={TrendingUp}
              accent="navy"
              trend="Monthly target 80%"
              delay={0.2}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard label="Pending Allowances" value={orgPending} icon={Wallet} accent="gold" />
            <StatCard
              label="Approved / Paid"
              value={orgApproved}
              icon={CheckCircle2}
              accent="green"
            />
            <StatCard
              label="Active Users"
              value={activeUserCount}
              icon={Activity}
              accent="navy"
              trend="Live now"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <SectionCard title="Attendance trend (14d)" className="lg:col-span-2">
              <div className="h-72">
                <ResponsiveContainer>
                  <LineChart data={orgTrend} margin={{ left: -20, right: 12, top: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="day" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#1f2a55"
                      strokeWidth={3}
                      dot={{ r: 3, fill: "#d4af37" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
            <SectionCard title="Allowance status">
              <div className="h-72">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="value"
                      nameKey="name"
                      outerRadius={80}
                      innerRadius={45}
                    >
                      {statusData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <SectionCard title="Staff by department" className="lg:col-span-2">
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={byDept} margin={{ left: -10, right: 12 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis
                      dataKey="name"
                      fontSize={10}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                      height={60}
                    />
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
                      {a.pinned && (
                        <Badge
                          variant="outline"
                          className="ml-auto text-[10px] border-gold/40 text-gold"
                        >
                          Pinned
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1.5">{a.body}</p>
                  </li>
                ))}
              </ul>
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SectionCard title="Birthday reminders">
              <ul className="space-y-2">
                {birthdays.map((b) => (
                  <li key={b.name} className="flex items-center gap-3 text-sm">
                    <div className="size-9 rounded-full bg-gold/15 text-gold flex items-center justify-center">
                      <Cake className="size-4" />
                    </div>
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
                    <div className="size-9 rounded-full bg-navy/10 text-navy flex items-center justify-center">
                      <LogOut className="size-4" />
                    </div>
                    <div className="flex-1">{b.name}</div>
                    <span className="text-muted-foreground text-xs">in {b.in}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          </div>

          {user?.role === "super_admin" && (
            <SectionCard title="System Update Broadcast Panel" className="border border-red-500/20 bg-slate-950/20">
              <SystemBroadcastPanel />
            </SectionCard>
          )}
        </div>
      )}

      {viewMode === "accounts" && isAccounts && (
        /* ==================== 2. ACCOUNTS & PAYROLL DASHBOARD ==================== */
        <div className="space-y-6 animate-fadeIn">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard
              label="Total Staff Enrolled"
              value={staff.length}
              icon={Users}
              accent="navy"
              trend="Active payroll"
            />
            <StatCard
              label="Monthly Payroll Budget"
              value={`₦${totalPayrollBudget.toLocaleString()}`}
              icon={Landmark}
              accent="gold"
              trend="Calculated salaries"
            />
            <StatCard
              label="Disbursed Salary"
              value={`₦${totalDisbursedSalaries.toLocaleString()}`}
              icon={CheckCircle2}
              accent="green"
              trend="Paid status"
            />
            <StatCard
              label="Disbursed Allowances"
              value={`₦${disbursedAllowancesSum.toLocaleString()}`}
              icon={Wallet}
              accent="navy"
              trend="Allowance payroll"
            />
          </div>

          {/* Filtering and Table list */}
          <Card className="p-4 space-y-4">
            <div className="flex flex-col md:flex-row gap-2.5 items-end justify-between">
              {/* Left filter options */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 w-full md:max-w-4xl">
                <div>
                  <Label className="text-[11px] text-muted-foreground">Search Staff</Label>
                  <div className="relative mt-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                      value={searchQ}
                      onChange={(e) => setSearchQ(e.target.value)}
                      placeholder="Name or ID..."
                      className="pl-9 h-9"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-[11px] text-muted-foreground">Department</Label>
                  <div className="mt-1">
                    <Select value={deptFilter} onValueChange={setDeptFilter}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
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
                  </div>
                </div>
                <div>
                  <Label className="text-[11px] text-muted-foreground">Payment Status</Label>
                  <div className="mt-1">
                    <Select value={payFilter} onValueChange={setPayFilter}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Statuses</SelectItem>
                        <SelectItem value="Pending">Pending</SelectItem>
                        <SelectItem value="Processing">Processing</SelectItem>
                        <SelectItem value="Paid">Paid</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label className="text-[11px] text-muted-foreground">Approval Status</Label>
                  <div className="mt-1">
                    <Select value={approveFilter} onValueChange={setApproveFilter}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Statuses</SelectItem>
                        <SelectItem value="Pending">Pending</SelectItem>
                        <SelectItem value="Approved">Approved</SelectItem>
                        <SelectItem value="Declined">Declined</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Sort selector */}
              <div className="w-full md:w-44">
                <Label className="text-[11px] text-muted-foreground">Sort By</Label>
                <div className="mt-1">
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger className="h-9">
                      <ArrowUpDown className="size-3.5 mr-1 text-muted-foreground" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="name">Full Name</SelectItem>
                      <SelectItem value="salary">Salary (High-Low)</SelectItem>
                      <SelectItem value="id">Staff ID</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Responsive Table */}
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 text-xs uppercase text-muted-foreground font-semibold">
                  <tr className="border-b">
                    <th className="text-left p-3">Staff Profile</th>
                    <th className="text-left p-3">Department & Position</th>
                    <th className="text-left p-3">Base Salary</th>
                    <th className="text-left p-3">Bank Details</th>
                    <th className="text-left p-3">Payment</th>
                    <th className="text-left p-3">Approval</th>
                    <th className="text-left p-3">Last Paid</th>
                    <th className="text-right p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredStaffAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-muted-foreground">
                        No staff accounts match the filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredStaffAccounts.map((s) => (
                      <tr key={s.id} className="hover:bg-muted/20">
                        <td className="p-3">
                          <div className="font-semibold text-navy">{s.fullName}</div>
                          <div className="text-xs text-muted-foreground font-mono">{s.staffId}</div>
                        </td>
                        <td className="p-3">
                          <div className="text-xs font-medium">{s.department}</div>
                          <div className="text-[11px] text-muted-foreground">{s.position}</div>
                        </td>
                        <td className="p-3 font-semibold text-emerald-700">
                          <div>₦{getActiveSalaryForStaff(s, attendance).toLocaleString()}</div>
                          <div className="text-[10px] text-muted-foreground font-normal">Base: ₦{getSalaryForStaff(s).toLocaleString()}</div>
                        </td>
                        <td className="p-3">
                          <div className="text-xs font-semibold truncate max-w-[120px]">
                            {s.bankName}
                          </div>
                          <div className="text-xs text-muted-foreground font-mono">
                            {s.accountNumber}
                          </div>
                        </td>
                        <td className="p-3">
                          <Badge
                            variant="outline"
                            className={statusStyle(s.paymentStatus || "Pending")}
                          >
                            {s.paymentStatus || "Pending"}
                          </Badge>
                        </td>
                        <td className="p-3">
                          <Badge
                            variant="outline"
                            className={statusStyle(s.approvalStatus || "Pending")}
                          >
                            {s.approvalStatus || "Pending"}
                          </Badge>
                        </td>
                        <td className="p-3 text-xs font-mono">{s.lastPaymentDate || "—"}</td>
                        <td className="p-3 text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 rounded-full"
                              onClick={() => setViewingStaff(s)}
                            >
                              Details
                            </Button>
                            <Button
                              size="sm"
                              className="h-8 bg-navy text-navy-foreground hover:bg-navy/90 rounded-full"
                              onClick={() => handleOpenProcess(s)}
                            >
                              Pay / Status
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {viewMode === "personal" && (
        /* ==================== 3. PERSONAL DASHBOARD ==================== */
        <div className="space-y-6 animate-fadeIn">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <StatCard
              label="My Attendance %"
              value={`${myPct}%`}
              icon={TrendingUp}
              accent="navy"
              trend="Goal: ≥80% for Allowance"
              delay={0}
            />
            <StatCard
              label="Days Present"
              value={myPresent}
              icon={CheckCircle2}
              accent="green"
              delay={0.05}
            />
            <StatCard label="Days Late" value={myLate} icon={Clock} accent="gold" delay={0.1} />
            <StatCard
              label="Days Absent"
              value={myAbsent}
              icon={XCircle}
              accent="red"
              delay={0.15}
            />
            <StatCard
              label="My Pending Allowances"
              value={myPending}
              icon={Wallet}
              accent="gold"
              delay={0.2}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <SectionCard title="My Profile Overview" className="lg:col-span-1">
              <div className="flex flex-col items-center text-center p-4">
                <div className="size-20 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-2xl font-bold mb-3 shadow-md">
                  {user?.name
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")}
                </div>
                <h3 className="font-bold text-lg">{user?.name}</h3>
                <p className="text-xs text-muted-foreground mb-4">
                  {user?.position} · {user?.department}
                </p>
                <div className="w-full space-y-2.5 text-xs text-left border-t pt-4">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Staff ID:</span>
                    <span className="font-mono font-semibold">{user?.staffId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Grade:</span>
                    <span>
                      {myStaffRecord?.gradeLevel || "GL 8"} · {myStaffRecord?.step || "Step 1"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Employment Date:</span>
                    <span>{myStaffRecord?.employmentDate || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Bank:</span>
                    <span>{myStaffRecord?.bankName || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Account Number:</span>
                    <span>{myStaffRecord?.accountNumber || "—"}</span>
                  </div>
                </div>
                {/* Personal QR Code */}
                <div className="mt-4 pt-4 border-t flex flex-col items-center gap-2">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                    My Attendance QR Code
                  </span>
                  <QRCode value={user?.staffId || "GDU000"} size={100} />
                  <span className="text-[10px] font-mono font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded">
                    {user?.staffId}
                  </span>
                  <p className="text-[10px] text-muted-foreground text-center leading-tight">
                    Present this QR code for contactless attendance verification
                  </p>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="My Pinned Announcements" className="lg:col-span-2">
              {announcements.length === 0 ? (
                <div className="text-center p-6 text-muted-foreground text-sm">
                  No announcements at the moment.
                </div>
              ) : (
                <ul className="space-y-3">
                  {announcements
                    .filter((a) => a.audience === "All" || a.audience === user?.role)
                    .slice(0, 4)
                    .map((a) => (
                      <li
                        key={a.id}
                        className="p-3.5 rounded-xl border bg-card/60 hover:shadow-sm transition"
                      >
                        <div className="flex items-center gap-2">
                          <Bell className="size-4 text-gold" />
                          <span className="font-semibold text-sm">{a.title}</span>
                          {a.pinned && (
                            <Badge
                              variant="outline"
                              className="ml-auto text-[10px] border-gold/40 text-gold"
                            >
                              Pinned
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                          {a.body}
                        </p>
                        <div className="text-[10px] text-muted-foreground mt-3 text-right">
                          {new Date(a.createdAt).toLocaleDateString()}
                        </div>
                      </li>
                    ))}
                </ul>
              )}
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <SectionCard title="My Attendance History (14d)" className="lg:col-span-2">
              <div className="h-72">
                <ResponsiveContainer>
                  <LineChart data={myTrend} margin={{ left: -20, right: 12, top: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="day" fontSize={11} />
                    <YAxis domain={[0, 100]} ticks={[0, 50, 100]} fontSize={11} />
                    <Tooltip
                      formatter={(value) => [
                        value === 100 ? "Present" : value === 70 ? "Late" : "Absent",
                        "Status",
                      ]}
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#1f2a55"
                      strokeWidth={3}
                      dot={{ r: 4, fill: "#d4af37" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard title="My Allowance Breakdown">
              {myAllowances.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-muted-foreground text-sm text-center p-4">
                  <Wallet className="size-10 text-muted-foreground/40 mb-2" />
                  No allowances requested yet.
                </div>
              ) : (
                <div className="h-72 flex flex-col justify-between">
                  <div className="h-44">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie
                          data={myStatusData}
                          dataKey="value"
                          nameKey="name"
                          outerRadius={70}
                          innerRadius={40}
                        >
                          {myStatusData.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="border-t pt-3 flex justify-around text-center text-xs">
                    <div>
                      <div className="text-muted-foreground">Total Requests</div>
                      <div className="font-bold text-lg">{myAllowances.length}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Approved / Paid</div>
                      <div className="font-bold text-lg text-emerald-600">{myPaidAndApproved}</div>
                    </div>
                  </div>
                </div>
              )}
            </SectionCard>
          </div>
        </div>
      )}

      {/* ==================== view details dialog modal ==================== */}
      <Dialog open={!!viewingStaff} onOpenChange={() => setViewingStaff(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Staff Account Details & History</DialogTitle>
          </DialogHeader>
          {viewingStaff && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-4 space-y-3 bg-muted/20">
                <h4 className="font-semibold border-b pb-2 text-navy flex items-center gap-2 text-sm">
                  <UserCircle className="size-4 text-gold" /> Profile & Job Info
                </h4>
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Name:</span>{" "}
                    <span className="font-medium">{viewingStaff.fullName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Staff ID:</span>{" "}
                    <span className="font-mono font-medium">{viewingStaff.staffId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Department:</span>{" "}
                    <span className="font-medium">{viewingStaff.department}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Position:</span>{" "}
                    <span className="font-medium">{viewingStaff.position}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Grade Level:</span>{" "}
                    <span className="font-medium">
                      {viewingStaff.gradeLevel} · {viewingStaff.step}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Gender / DOB:</span>{" "}
                    <span className="font-medium">
                      {viewingStaff.gender} · {viewingStaff.dob}
                    </span>
                  </div>
                </div>
              </Card>

              <Card className="p-4 space-y-3 bg-muted/20">
                <h4 className="font-semibold border-b pb-2 text-navy flex items-center gap-2 text-sm">
                  <Landmark className="size-4 text-gold" /> Bank & Salary Details
                </h4>
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Bank Name:</span>{" "}
                    <span className="font-semibold">{viewingStaff.bankName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Account Number:</span>{" "}
                    <span className="font-mono font-medium">{viewingStaff.accountNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Account Name:</span>{" "}
                    <span className="font-medium">{viewingStaff.accountName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Monthly Salary:</span>{" "}
                    <span className="font-semibold text-emerald-700">
                      ₦{getActiveSalaryForStaff(viewingStaff, attendance).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Payment Status:</span>{" "}
                    <Badge
                      variant="outline"
                      className={statusStyle(viewingStaff.paymentStatus || "Pending")}
                    >
                      {viewingStaff.paymentStatus || "Pending"}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Approval Status:</span>{" "}
                    <Badge
                      variant="outline"
                      className={statusStyle(viewingStaff.approvalStatus || "Pending")}
                    >
                      {viewingStaff.approvalStatus || "Pending"}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Last Paid Date:</span>{" "}
                    <span className="font-medium">{viewingStaff.lastPaymentDate || "—"}</span>
                  </div>
                </div>
              </Card>

              <Card className="p-4 md:col-span-2 space-y-3">
                <h4 className="font-semibold border-b pb-2 text-navy flex items-center gap-2 text-sm">
                  <Clock className="size-4 text-gold" /> Disbursed Salary Logs
                </h4>
                <div className="max-h-40 overflow-y-auto rounded-lg border">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-muted text-muted-foreground">
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">Amount</th>
                        <th className="p-2.5">Status</th>
                        <th className="p-2.5">Processed By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {paymentHistory.filter((h) => h.staffId === viewingStaff.staffId).length ===
                      0 ? (
                        <tr>
                          <td colSpan={4} className="p-4 text-center text-muted-foreground">
                            No payroll disbursement records found.
                          </td>
                        </tr>
                      ) : (
                        paymentHistory
                          .filter((h) => h.staffId === viewingStaff.staffId)
                          .map((h) => (
                            <tr key={h.id}>
                              <td className="p-2.5 font-medium">
                                {new Date(h.createdAt).toLocaleDateString()}{" "}
                                {new Date(h.createdAt).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </td>
                              <td className="p-2.5 font-bold text-emerald-700">
                                ₦{h.amount.toLocaleString()}
                              </td>
                              <td className="p-2.5">
                                <Badge className={statusStyle(h.status)}>{h.status}</Badge>
                              </td>
                              <td className="p-2.5 font-mono text-muted-foreground">
                                {h.actionBy}
                              </td>
                            </tr>
                          ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ==================== process payroll stepper dialog modal ==================== */}
      <Dialog open={!!processingStaff} onOpenChange={() => setProcessingStaff(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Process Payroll & Update Status</DialogTitle>
          </DialogHeader>
          {processingStaff && (
            <div className="space-y-4 pt-2">
              {!paymentVerified ? (
                /* Step 1: Verification */
                <div className="space-y-4">
                  <div className="p-3.5 bg-blue-50/50 rounded-xl border border-blue-200 text-xs space-y-2.5">
                    <p className="font-semibold text-blue-800 flex items-center gap-1.5">
                      <ShieldCheck className="size-4" /> Please verify staff account information:
                    </p>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Staff Member:</span>{" "}
                      <strong>
                        {processingStaff.fullName} ({processingStaff.staffId})
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Bank Name:</span>{" "}
                      <strong>{processingStaff.bankName}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Account Number:</span>{" "}
                      <strong className="font-mono">{processingStaff.accountNumber}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Account Holder:</span>{" "}
                      <strong>{processingStaff.accountName}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Calculated Salary:</span>{" "}
                      <strong className="text-emerald-700 text-sm">
                        ₦{getSalaryForStaff(processingStaff).toLocaleString()}
                      </strong>
                    </div>
                  </div>
                  <label className="flex items-start gap-2.5 cursor-pointer p-1">
                    <Checkbox
                      checked={bankChecked}
                      onCheckedChange={(v) => setBankChecked(!!v)}
                      className="mt-0.5"
                    />
                    <span className="text-xs text-muted-foreground leading-snug">
                      I confirm that I have verified the staff banking details and computed monthly
                      salary are correct for disbursement.
                    </span>
                  </label>
                  <DialogFooter className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setProcessingStaff(null)}
                      className="rounded-full"
                    >
                      Cancel
                    </Button>
                    <Button
                      disabled={!bankChecked}
                      onClick={() => setPaymentVerified(true)}
                      className="bg-navy text-navy-foreground hover:bg-navy/90 rounded-full px-5"
                    >
                      Verify & Continue
                    </Button>
                  </DialogFooter>
                </div>
              ) : (
                /* Step 2: Action details */
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Select Payroll Status Action</Label>
                    <Select value={paymentAction} onValueChange={(v) => setPaymentAction(v as any)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Processing">Mark Processing</SelectItem>
                        <SelectItem value="Paid">
                          Disburse & Mark Paid (Logs Payroll Event)
                        </SelectItem>
                        <SelectItem value="SubmitApproval">Submit for Approval</SelectItem>
                        <SelectItem value="Declined">Decline Payment</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {paymentAction === "Declined" && (
                    <div className="space-y-2 animate-fadeIn">
                      <Label className="text-xs font-semibold">Mandatory Decline Reason</Label>
                      <Input
                        value={actionReason}
                        onChange={(e) => setActionReason(e.target.value)}
                        placeholder="e.g. Invalid account details or compliance flag"
                        required
                      />
                    </div>
                  )}

                  <div className="p-3 bg-amber-50/50 text-[11px] text-amber-900 rounded-xl border border-amber-200 leading-normal">
                    <strong>Warning:</strong> Confirming this action will update active system
                    records and insert a timestamped audit entry in the payroll logs.
                  </div>

                  <DialogFooter className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setPaymentVerified(false)}
                      className="rounded-full"
                    >
                      Back
                    </Button>
                    <Button
                      onClick={executePaymentAction}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-full px-5"
                    >
                      Authorize & Execute
                    </Button>
                  </DialogFooter>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
