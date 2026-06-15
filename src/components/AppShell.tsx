import { type ReactNode, useEffect, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, Users, CalendarCheck, Wallet, Building2, Shield, FileText,
  MessageSquare, LifeBuoy, Megaphone, Bell, FolderClosed, Network, BarChart3,
  UserCircle, Settings, ScrollText, BadgeCheck, LogOut, Search, Menu, X,
  Sparkles, ChevronDown,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AIAssistant } from "@/components/AIAssistant";
import { motion, AnimatePresence } from "framer-motion";
import { ROLES_LIST, PERMISSION_MATRIX } from "@/lib/mock/seed";

const NAV: { to: string; label: string; icon: any; perm?: string }[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/staff", label: "Staff Management", icon: Users, perm: "manage_staff" },
  { to: "/attendance", label: "Attendance", icon: CalendarCheck, perm: "manage_attendance" },
  { to: "/allowance", label: "Allowance & Payroll", icon: Wallet },
  { to: "/departments", label: "Departments", icon: Building2 },
  { to: "/roles", label: "Roles & Permissions", icon: Shield, perm: "manage_roles" },
  { to: "/nominal-roll", label: "Nominal Roll", icon: ScrollText },
  { to: "/chat", label: "Communication", icon: MessageSquare, perm: "chat_access" },
  { to: "/helpdesk", label: "ICT Helpdesk", icon: LifeBuoy },
  { to: "/announcements", label: "Announcements", icon: Megaphone },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/documents", label: "Documents", icon: FolderClosed },
  { to: "/organogram", label: "Organogram", icon: Network },
  { to: "/reports", label: "Reports & Analytics", icon: BarChart3, perm: "view_reports" },
  { to: "/profile", label: "Profile", icon: UserCircle },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/audit-logs", label: "Audit Logs", icon: FileText, perm: "manage_settings" },
  { to: "/verify", label: "Public Verification", icon: BadgeCheck },
];

export function AppShell({ children, title }: { children: ReactNode; title?: string }) {
  const { user, logout, loading } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/" });
  }, [loading, user, navigate]);

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  }

  const allowed = new Set(PERMISSION_MATRIX[user.role]);
  const nav = NAV.filter((n) => {
    if (n.to === "/nominal-roll" && (user.role === "staff" || user.role === "adhoc")) return false;
    return !n.perm || allowed.has(n.perm) || user.role === "super_admin" || user.role === "dg";
  });
  const roleLabel = ROLES_LIST.find((r) => r.role === user.role)?.label ?? user.role;

  return (
    <div className="min-h-screen flex bg-background">
      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 z-40 h-screen w-72 shrink-0 bg-sidebar text-sidebar-foreground transition-transform ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex items-center gap-3 px-5 h-16 border-b border-sidebar-border">
          <div className="size-10 rounded-xl gradient-gold flex items-center justify-center font-bold text-navy">G</div>
          <div className="leading-tight">
            <div className="font-display font-bold text-base">GDU Portal</div>
            <div className="text-[10px] uppercase tracking-widest text-gold">Kogi State</div>
          </div>
          <button className="ml-auto lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="size-5" />
          </button>
        </div>
        <nav className="px-3 py-4 space-y-0.5 overflow-y-auto h-[calc(100vh-4rem)] scrollbar-thin">
          {nav.map((item) => {
            const active = pathname === item.to || pathname.startsWith(item.to + "/");
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                  active
                    ? "bg-sidebar-accent text-sidebar-primary font-medium ring-1 ring-sidebar-primary/40"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                }`}
              >
                <Icon className="size-4" />
                <span className="truncate">{item.label}</span>
                {active && <span className="ml-auto size-1.5 rounded-full bg-sidebar-primary" />}
              </Link>
            );
          })}
        </nav>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-20 h-16 border-b border-border bg-background/80 backdrop-blur-xl flex items-center gap-3 px-4 lg:px-6">
          <button className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="size-5" />
          </button>
          <div className="hidden md:flex items-center gap-2 max-w-md w-full">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input placeholder="Search staff, tickets, documents…" className="pl-9 bg-muted/50 border-transparent focus-visible:bg-card" />
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="icon" className="relative" asChild>
              <Link to="/notifications">
                <Bell className="size-5" />
                <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-gold" />
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 p-1 pr-3 rounded-full hover:bg-muted">
                  <div className="size-9 rounded-full gradient-navy text-navy-foreground flex items-center justify-center font-semibold text-sm">
                    {user.name.split(" ").map(n => n[0]).slice(0, 2).join("")}
                  </div>
                  <div className="hidden sm:block text-left leading-tight">
                    <div className="text-xs font-medium">{user.name}</div>
                    <div className="text-[10px] text-muted-foreground">{roleLabel}</div>
                  </div>
                  <ChevronDown className="size-4 text-muted-foreground hidden sm:block" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="font-medium">{user.name}</div>
                  <div className="text-xs text-muted-foreground">{user.email}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate({ to: "/profile" })}>
                  <UserCircle className="size-4 mr-2" /> Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate({ to: "/settings" })}>
                  <Settings className="size-4 mr-2" /> Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => { logout(); navigate({ to: "/" }); }} className="text-destructive">
                  <LogOut className="size-4 mr-2" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8">
          {title && (
            <div className="mb-6 flex items-center justify-between flex-wrap gap-3">
              <div>
                <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">{title}</h1>
                <p className="text-sm text-muted-foreground mt-1">
                  {roleLabel} · {user.department}
                </p>
              </div>
              <Badge variant="outline" className="border-gold/40 text-gold gap-1">
                <Sparkles className="size-3" /> Live workspace
              </Badge>
            </div>
          )}
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <AIAssistant />
    </div>
  );
}
