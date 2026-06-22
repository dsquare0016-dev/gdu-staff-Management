import { type ReactNode, useEffect, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Wallet,
  Building2,
  Shield,
  FileText,
  MessageSquare,
  LifeBuoy,
  Megaphone,
  Bell,
  FolderClosed,
  Network,
  BarChart3,
  UserCircle,
  Settings,
  ScrollText,
  BadgeCheck,
  LogOut,
  Search,
  Menu,
  X,
  Sparkles,
  ChevronDown,
  Sun,
  Moon,
  Laptop,
  Wrench,
  CircleDot,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AIAssistant } from "@/components/AIAssistant";
import { motion, AnimatePresence } from "framer-motion";
import { useBranding } from "@/lib/branding";
import { useCollection } from "@/lib/store";
import { useRolesAndPermissions } from "@/lib/rolesStore";
import { Card } from "@/components/ui/card";
import { Loader } from "@/components/Loader";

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
  const { branding } = useBranding();
  const [staff] = useCollection("staff");
  const [chatMessages] = useCollection("chatMessages");
  const [tickets] = useCollection("tickets");
  const { matrix, roles } = useRolesAndPermissions();

  // Unread badge counts calculation
  const unreadChatsCount = user
    ? chatMessages.filter((m) => m.to === user.staffId && !m.read).length
    : 0;

  const isTicketManager = user
    ? ["super_admin", "admin", "ict", "dg", "technical_assistant"].includes(user.role)
    : false;
  const pendingTicketsCount = user
    ? tickets.filter(
        (t) =>
          !t.read &&
          (t.status === "Open" || t.status === "In Progress" || t.status === "Escalated") &&
          (isTicketManager || t.raisedBy === user.staffId),
      ).length
    : 0;
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Global Theme Toggling
  const [theme, setTheme] = useState<"light" | "dark" | "system">(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("gdu:theme") as any) || "system";
    }
    return "system";
  });

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");
    if (theme === "system") {
      const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      root.classList.add(dark ? "dark" : "light");
    } else {
      root.classList.add(theme);
    }
    localStorage.setItem("gdu:theme", theme);
  }, [theme]);

  useEffect(() => {
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => {
      const root = window.document.documentElement;
      root.classList.remove("light", "dark");
      root.classList.add(media.matches ? "dark" : "light");
    };
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [theme]);

  // Inject Primary / Secondary Brand Colors dynamically
  useEffect(() => {
    let el = document.getElementById("gdu-custom-theme-colors");
    if (!el) {
      el = document.createElement("style");
      el.id = "gdu-custom-theme-colors";
      document.head.appendChild(el);
    }
    el.innerHTML = `
      :root {
        --primary-custom: ${branding.primaryColor || "#1e3a8a"};
        --secondary-custom: ${branding.secondaryColor || "#b45309"};
      }
      .gradient-navy {
        background: linear-gradient(135deg, var(--primary-custom) 0%, #0f172a 100%) !important;
      }
      .bg-navy {
        background-color: var(--primary-custom) !important;
      }
      .text-navy {
        color: var(--primary-custom) !important;
      }
      .border-navy {
        border-color: var(--primary-custom) !important;
      }
      .gradient-gold {
        background: linear-gradient(135deg, var(--secondary-custom) 0%, #78350f 100%) !important;
      }
      .text-gold {
        color: var(--secondary-custom) !important;
      }
      .bg-sidebar {
        background-color: #0f172a !important;
      }
    `;
  }, [branding.primaryColor, branding.secondaryColor]);

  const [maintenanceMode, setMaintenanceMode] = useState(false);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const insforgeClient = (await import("@/lib/insforgeClient")).default;
        const { data } = await insforgeClient.database
          .from("app_settings")
          .select("value")
          .eq("key", "maintenance.full.enabled")
          .maybeSingle();

        if (active && data) {
          setMaintenanceMode(data.value === true || data.value === "true");
        } else if (active) {
          setMaintenanceMode(localStorage.getItem("gdu:maintenance_mode") === "true");
        }
      } catch {
        if (active) setMaintenanceMode(localStorage.getItem("gdu:maintenance_mode") === "true");
      }
    };

    check();
    window.addEventListener("storage", check);
    const interval = setInterval(check, 15000); // Poll every 15 seconds
    return () => {
      active = false;
      window.removeEventListener("storage", check);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/" });
  }, [loading, user, navigate]);

  if (loading || !user) {
    return <Loader />;
  }

  // Check dynamic role permissions matrix
  const isBypassRole = ["super_admin", "admin", "ict"].includes(user.role);
  if (maintenanceMode && !isBypassRole) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 gradient-navy text-navy-foreground">
        <Card className="max-w-lg p-10 text-center bg-card text-foreground shadow-2xl rounded-2xl border border-slate-100 dark:border-slate-800">
          <div className="size-20 rounded-2xl gradient-gold text-navy flex items-center justify-center mx-auto shadow-lg">
            <Wrench className="size-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold font-display mt-6 tracking-tight">
            Scheduled maintenance
          </h1>
          <p className="text-muted-foreground mt-4 leading-relaxed text-sm">
            The GDU Staff Portal is currently undergoing scheduled maintenance. Please check back
            shortly. Critical operations will resume by 02:00 WAT.
          </p>
        </Card>
      </div>
    );
  }

  const allowed = new Set(matrix[user.role] || []);
  const nav = NAV.filter((n) => {
    if (n.to === "/nominal-roll" && (user.role === "staff" || user.role === "adhoc")) return false;
    if (n.to === "/reports" && (user.role === "staff" || user.role === "adhoc")) return false;
    return !n.perm || allowed.has(n.perm) || user.role === "super_admin" || user.role === "dg";
  });

  const roleLabel = roles.find((r) => r.role === user.role)?.label ?? user.role;

  // Resolve current user avatar passport
  const me = staff.find((s) => s.staffId === user.staffId);
  const avatarUrl = me?.passport || user.avatar;

  return (
    <div className="min-h-screen flex bg-background">
      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 z-40 max-h-screen overflow-y-auto w-72 shrink-0 bg-sidebar text-sidebar-foreground transition-transform ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex items-center gap-3 px-5 h-16 border-b border-sidebar-border">
          <img
            src={branding.gduLogoUrl || "/favicon.ico"}
            className="size-10 rounded-xl object-contain bg-white/5 ring-2 ring-gold/40"
            alt="GDU Logo"
          />
          <div className="leading-tight">
            <div className="font-display font-bold text-base">
              {branding.portalName || "GDU Portal"}
            </div>
            <div className="text-[10px] uppercase tracking-widest text-gold">
              {branding.tagline || "Kogi State"}
            </div>
          </div>
          <button className="ml-auto lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="size-5" />
          </button>
        </div>
        <nav className="px-3 py-4 space-y-0.5 overflow-y-auto h-[calc(100vh-4rem)] scrollbar-thin">
          {nav.map((item) => {
            const active = pathname === item.to || pathname.startsWith(item.to + "/");
            const Icon = item.icon;

            let badgeCount = 0;
            if (item.to === "/chat") {
              badgeCount = unreadChatsCount;
            } else if (item.to === "/helpdesk") {
              badgeCount = pendingTicketsCount;
            }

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
                {badgeCount > 0 && (
                  <span className="ml-auto bg-amber-500 text-white font-extrabold text-[10px] px-2 py-0.5 rounded-full min-w-[20px] text-center shadow-sm shrink-0">
                    {badgeCount}
                  </span>
                )}
                {active && badgeCount === 0 && (
                  <span className="ml-auto size-1.5 rounded-full bg-sidebar-primary" />
                )}
              </Link>
            );
          })}
        </nav>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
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
              <Input
                placeholder="Search staff, tickets, documents…"
                className="pl-9 bg-muted/50 border-transparent focus-visible:bg-card"
              />
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {/* Global Theme Switcher */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="hover:bg-muted rounded-full">
                  {theme === "light" && <Sun className="size-5 text-muted-foreground" />}
                  {theme === "dark" && <Moon className="size-5 text-muted-foreground" />}
                  {theme === "system" && <Laptop className="size-5 text-muted-foreground" />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-32">
                <DropdownMenuItem
                  onClick={() => setTheme("light")}
                  className="gap-2 cursor-pointer"
                >
                  <Sun className="size-4 text-orange-500" /> Light
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTheme("dark")} className="gap-2 cursor-pointer">
                  <Moon className="size-4 text-blue-500" /> Dark
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setTheme("system")}
                  className="gap-2 cursor-pointer"
                >
                  <Laptop className="size-4 text-slate-500" /> System
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button variant="ghost" size="icon" className="relative" asChild>
              <Link to="/notifications">
                <Bell className="size-5" />
                <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-gold" />
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 p-1 pr-3 rounded-full hover:bg-muted">
                  <div className="size-9 rounded-full gradient-navy text-navy-foreground flex items-center justify-center font-semibold text-sm overflow-hidden">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={user.name} className="size-full object-cover" />
                    ) : (
                      user.name
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")
                    )}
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
                <DropdownMenuItem
                  onClick={() => navigate({ to: "/profile" })}
                  className="cursor-pointer"
                >
                  <UserCircle className="size-4 mr-2" /> Profile
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => navigate({ to: "/settings" })}
                  className="cursor-pointer"
                >
                  <Settings className="size-4 mr-2" /> Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    await logout();
                    navigate({ to: "/", replace: true });
                  }}
                  className="text-destructive cursor-pointer"
                >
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
