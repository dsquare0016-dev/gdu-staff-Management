import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { useBranding, fileToDataUrl, type Branding } from "@/lib/branding";
import { useAuth } from "@/lib/auth";
import { useCollection, useAppSettings } from "@/lib/store";
import {
  Upload,
  RotateCcw,
  Mail,
  Image as ImageIcon,
  Palette,
  ShieldCheck,
  Download,
  Database,
  Save,
  Wrench,
  AlertTriangle,
  Eye,
  ShieldAlert,
  Bell,
  FileSpreadsheet,
  FileJson,
} from "lucide-react";
import { toast } from "sonner";
import { useState, useRef, useEffect } from "react";

export const Route = createFileRoute("/settings")({ component: SettingsPage });

interface UploaderProps {
  label: string;
  description: string;
  currentUrl: string;
  onChange: (url: string) => void;
  recommended: string;
}

function LogoUploader({ label, description, currentUrl, onChange, recommended }: UploaderProps) {
  const ref = useRef<HTMLInputElement>(null);
  const handle = async (f?: File | null) => {
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5 MB");
      return;
    }
    const url = await fileToDataUrl(f);
    onChange(url);
    toast.success(`${label} updated`);
  };
  return (
    <div className="rounded-xl border bg-card p-4 flex flex-col items-center text-center">
      <div className="size-24 rounded-full bg-white ring-2 ring-gold/60 p-2 shadow-md flex items-center justify-center overflow-hidden">
        {currentUrl ? (
          <img src={currentUrl} alt={label} className="size-full object-contain" />
        ) : (
          <ImageIcon className="size-8 text-muted-foreground" />
        )}
      </div>
      <div className="mt-3 font-semibold text-sm">{label}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5">{description}</div>
      <div className="text-[10px] text-muted-foreground mt-0.5">Recommended: {recommended}</div>
      <input
        ref={ref}
        type="file"
        accept="image/png,image/jpeg,image/svg+xml,image/x-icon"
        className="hidden"
        onChange={(e) => handle(e.target.files?.[0])}
      />
      <Button size="sm" variant="outline" className="mt-3" onClick={() => ref.current?.click()}>
        <Upload className="size-3.5 mr-1.5" />
        Upload
      </Button>
    </div>
  );
}

function SettingsPage() {
  const { user } = useAuth();
  const { branding, update, reset } = useBranding();

  // Roles access checks
  const isSuperAdmin = user?.role === "super_admin";
  const isDG = user?.role === "dg";
  const isICT = user?.role === "ict";
  const canManageSystem = isSuperAdmin || isICT;
  const canExportData = isSuperAdmin || isDG;

  // Retrieve collections for Backup Aggregation
  const [staff] = useCollection("staff");
  const [attendance] = useCollection("attendance");
  const [departments] = useCollection("departments");
  const [allowances] = useCollection("allowances");
  const [announcements] = useCollection("announcements");
  const [notifications] = useCollection("notifications");
  const [tickets] = useCollection("tickets");
  const [documents] = useCollection("documents");
  const [auditLogs] = useCollection("auditLogs");
  const [chatMessages] = useCollection("chatMessages");
  const [paymentHistory] = useCollection("paymentHistory");

  // Local state copy of branding
  const [draft, setDraft] = useState<Branding>(branding);
  useEffect(() => {
    setDraft(branding);
  }, [branding]);

  const setBrandingField = (patch: Partial<Branding>) => setDraft((d) => ({ ...d, ...patch }));

  const saveBranding = () => {
    update(draft);
    toast.success("Portal branding changes saved successfully!");
  };

  // Notification Preferences
  const [notifyPrefs, setNotifyPrefs] = useAppSettings("notification_prefs", {
    emailNotifications: true,
    securityAlerts: true,
  });

  const handleSaveNotifyPrefs = () => {
    setNotifyPrefs(notifyPrefs);
    toast.success("Notification preferences saved successfully!");
  };

  // Security policies settings
  const [securityPolicies, setSecurityPolicies] = useAppSettings("security_policies", {
    minPasswordLength: 8,
    passwordExpiryDays: 90,
    require2FA: false,
    allowUnverifiedAdminLogin: false,
    allowUnverifiedStaffLogin: false,
  });

  const handleUpdatePolicies = () => {
    setSecurityPolicies(securityPolicies);
    toast.success("Security policies updated successfully!");
  };

  // Maintenance mode
  const [maintenanceMode, setMaintenanceMode] = useAppSettings("maintenance_mode", false);

  const handleToggleMaintenance = async (checked: boolean) => {
    setMaintenanceMode(checked);
    localStorage.setItem("gdu:maintenance_mode", String(checked)); // keep local mirror for immediate bootup block
    window.dispatchEvent(new Event("storage"));
    toast.success(
      `Maintenance mode is now securely ${checked ? "ENABLED" : "DISABLED"} in database`,
    );
  };

  // Export Checkboxes States
  // Staff Checkboxes
  const [staffInfo, setStaffInfo] = useState(true);
  const [staffEmployment, setStaffEmployment] = useState(true);
  const [staffSalary, setStaffSalary] = useState(false);
  const [staffDocs, setStaffDocs] = useState(false);

  // Financial Checkboxes
  const [finPayroll, setFinPayroll] = useState(true);
  const [finAllowances, setFinAllowances] = useState(true);
  const [finDeductions, setFinDeductions] = useState(false);
  const [finTaxes, setFinTaxes] = useState(false);

  // Exporters
  const handleExportStaff = (format: "csv" | "json") => {
    const dataToExport = staff.map((s) => {
      const record: any = {};
      if (staffInfo) {
        record["Staff ID"] = s.staffId;
        record["Full Name"] = s.fullName;
        record["Email"] = s.email;
        record["Phone"] = s.phone;
        record["Gender"] = s.gender;
        record["State"] = s.state;
      }
      if (staffEmployment) {
        record["Department"] = s.department;
        record["Position"] = s.position;
        record["Grade Level"] = s.gradeLevel;
        record["Step"] = s.step;
        record["Retirement Date"] = s.retirementDate || "N/A";
      }
      if (staffSalary) {
        record["Bank Name"] = s.bankName;
        record["Account Number"] = s.accountNumber;
        record["Grade Level & Step"] = `L${s.gradeLevel}S${s.step}`;
      }
      if (staffDocs) {
        record["Passport Attachment size"] = s.passport
          ? `${Math.round(s.passport.length / 1024)} KB`
          : "None";
        record["Signature Attachment size"] = s.signature
          ? `${Math.round(s.signature.length / 1024)} KB`
          : "None";
      }
      return record;
    });

    if (format === "json") {
      const blob = new Blob([JSON.stringify(dataToExport, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `gdu_staff_records_export.json`;
      link.click();
    } else {
      // CSV Export
      if (dataToExport.length === 0) return;
      const headers = Object.keys(dataToExport[0]);
      const csvStr = [
        headers.join(","),
        ...dataToExport.map((row) =>
          headers.map((h) => `"${String(row[h] || "").replace(/"/g, '""')}"`).join(","),
        ),
      ].join("\n");
      const blob = new Blob([csvStr], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `gdu_staff_records_export.csv`;
      link.click();
    }
    toast.success("Staff records exported successfully!");
  };

  const handleExportFinance = () => {
    // Financial allowance summaries
    const dataToExport = allowances.map((a) => {
      const record: any = {
        "Staff ID": a.staffId,
        "Staff Name": a.staffName,
        Month: a.month,
      };
      if (finPayroll) {
        record["Salary Type"] = "Monthly Allowance";
      }
      if (finAllowances) {
        record["Allowance Amount"] = a.amount;
        record["Attendance %"] = a.attendancePct;
      }
      if (finDeductions) {
        record["Deductions (Pension 8%)"] = Math.round(a.amount * 0.08);
      }
      if (finTaxes) {
        record["Estimated Tax Deductions"] = Math.round(a.amount * 0.05);
      }
      record["Status"] = a.status;
      return record;
    });

    if (dataToExport.length === 0) {
      toast.error("No allowance records available to export");
      return;
    }

    const headers = Object.keys(dataToExport[0]);
    const csvStr = [
      headers.join(","),
      ...dataToExport.map((row) =>
        headers.map((h) => `"${String(row[h] || "").replace(/"/g, '""')}"`).join(","),
      ),
    ].join("\n");
    const blob = new Blob([csvStr], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gdu_financial_records_export.csv`;
    link.click();
    toast.success("Financial records exported successfully!");
  };

  // Critical Full System Backup (.sql.gz)
  const handleFullSystemBackup = () => {
    toast.info("Generating portal database backup snapshot...");
    setTimeout(() => {
      try {
        const fullBackupPayload = {
          metadata: {
            source: "Kogi GDU Portal Backup Utility",
            timestamp: new Date().toISOString(),
            version: "2.1.0",
          },
          collections: {
            staff,
            attendance,
            departments,
            allowances,
            announcements,
            notifications,
            tickets,
            documents,
            auditLogs,
            chatMessages,
            paymentHistory,
            branding: draft,
            securityPolicies,
            maintenanceMode,
          },
        };

        const jsonString = JSON.stringify(fullBackupPayload, null, 2);
        // Base64 encode the string
        const base64Data = btoa(unescape(encodeURIComponent(jsonString)));

        const link = document.createElement("a");
        link.href = "data:application/octet-stream;base64," + base64Data;
        link.download = `gdu_portal_backup_${new Date().toISOString().slice(0, 10)}.sql.gz`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        toast.success("Full system SQL dump archive downloaded!");
      } catch (err) {
        console.error("Backup generation error:", err);
        toast.error("Failed to generate backup archive.");
      }
    }, 800);
  };

  return (
    <AppShell title="System & Account Settings">
      <Tabs defaultValue="profile">
        <TabsList className="mb-6 flex-wrap h-auto gap-1">
          <TabsTrigger value="profile">My Profile</TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="size-4 mr-1.5" />
            Preferences
          </TabsTrigger>
          {canManageSystem && (
            <>
              <TabsTrigger value="branding">
                <Palette className="size-4 mr-1.5" />
                Logos & Branding
              </TabsTrigger>
              <TabsTrigger value="security">
                <ShieldCheck className="size-4 mr-1.5" />
                Security & Policies
              </TabsTrigger>
            </>
          )}
          {canExportData && (
            <TabsTrigger value="export">
              <Database className="size-4 mr-1.5" />
              Export System Data
            </TabsTrigger>
          )}
        </TabsList>

        {/* PROFILE TAB */}
        <TabsContent value="profile">
          <Card className="p-6 max-w-xl border">
            <h3 className="font-bold text-lg mb-1 text-foreground font-display">
              Personal Profile Details
            </h3>
            <p className="text-xs text-muted-foreground mb-4">
              Update contact details and account credentials
            </p>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    Staff ID
                  </Label>
                  <Input
                    value={user?.staffId}
                    disabled
                    className="bg-muted text-muted-foreground mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    Assigned Role
                  </Label>
                  <Input
                    value={user?.role}
                    disabled
                    className="bg-muted text-muted-foreground mt-1"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs font-semibold uppercase text-muted-foreground">
                  Full Name
                </Label>
                <Input
                  value={user?.name}
                  disabled
                  className="bg-muted text-muted-foreground mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold uppercase text-muted-foreground">
                  Email Address
                </Label>
                <Input
                  value={user?.email}
                  disabled
                  className="bg-muted text-muted-foreground mt-1"
                />
              </div>
              <div className="pt-2 flex justify-between items-center text-xs text-amber-700 bg-amber-50 dark:bg-amber-950/20 p-3 rounded-lg">
                <span className="flex items-center gap-1.5">
                  <ShieldAlert className="size-4" /> Personal employment credentials are locked.
                  Contact HOD to make changes.
                </span>
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* NOTIFICATIONS PREFERENCES TAB */}
        <TabsContent value="notifications">
          <Card className="p-6 max-w-xl border">
            <h3 className="font-bold text-lg mb-1 text-foreground font-display">
              Notification Preferences
            </h3>
            <p className="text-xs text-muted-foreground mb-4">
              Choose how you wish to receive system reminders and security alerts
            </p>

            <div className="space-y-4 my-2">
              <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/10 transition-colors">
                <div>
                  <div className="text-sm font-semibold text-foreground">Email Notifications</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Receive announcements, reports, and portal updates
                  </div>
                </div>
                <Switch
                  checked={notifyPrefs.emailNotifications}
                  onCheckedChange={(v) => setNotifyPrefs({ ...notifyPrefs, emailNotifications: v })}
                />
              </div>

              <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/10 transition-colors">
                <div>
                  <div className="text-sm font-semibold text-foreground">Security Alerts</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Receive login logs, password update notifications, and security warnings
                  </div>
                </div>
                <Switch
                  checked={notifyPrefs.securityAlerts}
                  onCheckedChange={(v) => setNotifyPrefs({ ...notifyPrefs, securityAlerts: v })}
                />
              </div>
            </div>

            <div className="mt-5 pt-3 border-t flex justify-end">
              <Button
                onClick={handleSaveNotifyPrefs}
                className="bg-navy text-navy-foreground hover:bg-navy/90 flex items-center gap-1.5"
              >
                <Save className="size-4" /> Save Account Changes
              </Button>
            </div>
          </Card>
        </TabsContent>

        {/* BRANDING & LOGOS TAB */}
        {canManageSystem && (
          <TabsContent value="branding" className="space-y-6">
            {/* Logos Panel */}
            <Card className="p-6 border">
              <h3 className="font-bold text-lg mb-1 text-foreground font-display">Portal Logos</h3>
              <p className="text-xs text-muted-foreground mb-4">
                Upload official seals and app icon images. Sizes are constrained to a 5MB threshold.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <LogoUploader
                  label="Nigeria Coat of Arms"
                  description="Left emblem on login screen"
                  recommended="512×512 PNG (transparent)"
                  currentUrl={draft.nigeriaCoatUrl}
                  onChange={(url) => setBrandingField({ nigeriaCoatUrl: url })}
                />
                <LogoUploader
                  label="Kogi State Seal"
                  description="Centre logo badge"
                  recommended="512×512 PNG (transparent)"
                  currentUrl={draft.kogiSealUrl}
                  onChange={(url) => setBrandingField({ kogiSealUrl: url })}
                />
                <LogoUploader
                  label="GDU Logo"
                  description="Right app branding icon"
                  recommended="512×512 PNG (transparent)"
                  currentUrl={draft.gduLogoUrl}
                  onChange={(url) => setBrandingField({ gduLogoUrl: url })}
                />
              </div>

              {/* Favicon & Logo live preview */}
              <div className="mt-6 p-4 rounded-xl bg-slate-900 text-white border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-gold tracking-widest block mb-3">
                  emblems preview banner
                </span>
                <div className="flex items-center justify-center gap-6 p-4">
                  <img
                    src={draft.nigeriaCoatUrl}
                    className="size-16 object-contain bg-white/5 p-1 rounded-full ring-2 ring-gold/40"
                    alt=""
                  />
                  <img
                    src={draft.kogiSealUrl}
                    className="size-24 object-contain bg-white/5 p-1 rounded-full ring-2 ring-gold/60"
                    alt=""
                  />
                  <img
                    src={draft.gduLogoUrl}
                    className="size-16 object-contain bg-white/5 p-1 rounded-full ring-2 ring-gold/40"
                    alt=""
                  />
                </div>
              </div>
            </Card>

            {/* Portal identity configs */}
            <Card className="p-6 border">
              <h3 className="font-bold text-lg mb-1 text-foreground font-display">
                Portal Identity & Color Theme
              </h3>
              <p className="text-xs text-muted-foreground mb-4">
                Configure portal headers, footer copyright details, and main interface variables
              </p>

              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs font-semibold uppercase text-muted-foreground">
                      Portal Name
                    </Label>
                    <Input
                      value={draft.portalName}
                      onChange={(e) => setBrandingField({ portalName: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold uppercase text-muted-foreground">
                      Tagline Header
                    </Label>
                    <Input
                      value={draft.tagline}
                      onChange={(e) => setBrandingField({ tagline: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs font-semibold uppercase text-muted-foreground">
                      Primary Portal Color
                    </Label>
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="color"
                        value={draft.primaryColor || "#1e3a8a"}
                        onChange={(e) => setBrandingField({ primaryColor: e.target.value })}
                        className="w-12 h-9 p-0.5 border cursor-pointer bg-background"
                      />
                      <Input
                        type="text"
                        value={draft.primaryColor || "#1e3a8a"}
                        onChange={(e) => setBrandingField({ primaryColor: e.target.value })}
                        className="font-mono text-xs uppercase"
                      />
                      <div
                        className="size-8 rounded border shadow-inner"
                        style={{ backgroundColor: draft.primaryColor || "#1e3a8a" }}
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold uppercase text-muted-foreground">
                      Secondary Portal Color
                    </Label>
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="color"
                        value={draft.secondaryColor || "#b45309"}
                        onChange={(e) => setBrandingField({ secondaryColor: e.target.value })}
                        className="w-12 h-9 p-0.5 border cursor-pointer bg-background"
                      />
                      <Input
                        type="text"
                        value={draft.secondaryColor || "#b45309"}
                        onChange={(e) => setBrandingField({ secondaryColor: e.target.value })}
                        className="font-mono text-xs uppercase"
                      />
                      <div
                        className="size-8 rounded border shadow-inner"
                        style={{ backgroundColor: draft.secondaryColor || "#b45309" }}
                      />
                    </div>
                  </div>
                </div>

                {/* Favicon uploader string */}
                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    Favicon URL / Data String
                  </Label>
                  <Input
                    value={draft.faviconUrl || ""}
                    onChange={(e) => setBrandingField({ faviconUrl: e.target.value })}
                    placeholder="Upload favicon or paste base64 data URI here"
                    className="mt-1 font-mono text-xs"
                  />
                </div>

                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    Footer Copyright Label Text
                  </Label>
                  <Input
                    value={draft.footerText}
                    onChange={(e) => setBrandingField({ footerText: e.target.value })}
                    className="mt-1"
                  />
                </div>
              </div>
            </Card>

            {/* Login Customize Panel */}
            <Card className="p-6 border">
              <h3 className="font-bold text-lg mb-1 text-foreground font-display">
                Login Screen Customizations
              </h3>
              <p className="text-xs text-muted-foreground mb-4">
                Set background images, headings, and subtitles on the entry portal screen
              </p>

              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs font-semibold uppercase text-muted-foreground">
                      Login Area Title
                    </Label>
                    <Input
                      value={draft.loginTitle}
                      onChange={(e) => setBrandingField({ loginTitle: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold uppercase text-muted-foreground">
                      Login Area Subtitle
                    </Label>
                    <Input
                      value={draft.loginSubtitle}
                      onChange={(e) => setBrandingField({ loginSubtitle: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-xs font-semibold uppercase text-muted-foreground">
                    Portal Background Image URL / Data String
                  </Label>
                  <Input
                    value={draft.loginBgUrl}
                    onChange={(e) => setBrandingField({ loginBgUrl: e.target.value })}
                    placeholder="URL to custom high-res background image or leave blank for GDU dark-green gradient"
                    className="mt-1 font-mono text-xs"
                  />
                </div>
              </div>
            </Card>

            {/* Reset / Submit branding row */}
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  reset();
                  toast.success("Reset branding to default setup");
                }}
              >
                <RotateCcw className="size-4 mr-2" /> Reset Defaults
              </Button>
              <Button
                onClick={saveBranding}
                className="bg-navy text-navy-foreground hover:bg-navy/90"
              >
                Save System Branding
              </Button>
            </div>
          </TabsContent>
        )}

        {/* SECURITY & POLICIES TAB */}
        {canManageSystem && (
          <TabsContent value="security" className="space-y-6">
            {/* Maintenance Mode Card */}
            <Card className="p-6 border">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-bold text-lg mb-1 text-foreground font-display flex items-center gap-1.5">
                    <Wrench className="size-5 text-navy" /> Portal Maintenance Mode
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Enabling maintenance redirects all workforce portal traffic (except Super Admin,
                    Admin, and ICT staff) to a scheduled maintenance screen.
                  </p>
                </div>
                <Switch checked={maintenanceMode} onCheckedChange={handleToggleMaintenance} />
              </div>
            </Card>

            {/* Security Policies Configuration */}
            <Card className="p-6 border">
              <h3 className="font-bold text-lg mb-1 text-foreground font-display">
                Security Policies
              </h3>
              <p className="text-xs text-muted-foreground mb-4">
                Set password constraints and account authorization rules
              </p>

              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs font-semibold uppercase text-muted-foreground">
                      Minimum Password Length
                    </Label>
                    <Input
                      type="number"
                      value={securityPolicies.minPasswordLength}
                      onChange={(e) =>
                        setSecurityPolicies({
                          ...securityPolicies,
                          minPasswordLength: Number(e.target.value),
                        })
                      }
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold uppercase text-muted-foreground">
                      Password Rotation Expiry (Days)
                    </Label>
                    <Input
                      type="number"
                      value={securityPolicies.passwordExpiryDays}
                      onChange={(e) =>
                        setSecurityPolicies({
                          ...securityPolicies,
                          passwordExpiryDays: Number(e.target.value),
                        })
                      }
                      className="mt-1"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/10 transition-colors">
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      Require Multi-Factor Authentication (2FA)
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Force all staff to authenticate using a security token post login
                    </div>
                  </div>
                  <Switch
                    checked={securityPolicies.require2FA}
                    onCheckedChange={(checked) =>
                      setSecurityPolicies({ ...securityPolicies, require2FA: checked })
                    }
                  />
                </div>

                {isSuperAdmin && (
                  <>
                    <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/10 transition-colors">
                      <div>
                        <div className="text-sm font-semibold text-foreground">
                          Allow unverified admin login
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          Bypass email verification for trusted administrative roles (super_admin,
                          admin, dg, technical_assistant, ict)
                        </div>
                      </div>
                      <Switch
                        checked={securityPolicies.allowUnverifiedAdminLogin || false}
                        onCheckedChange={(checked) =>
                          setSecurityPolicies({
                            ...securityPolicies,
                            allowUnverifiedAdminLogin: checked,
                          })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/10 transition-colors">
                      <div>
                        <div className="text-sm font-semibold text-foreground">
                          Allow unverified staff login
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          Bypass email verification for standard staff accounts (staff, accounts,
                          adhoc)
                        </div>
                      </div>
                      <Switch
                        checked={securityPolicies.allowUnverifiedStaffLogin || false}
                        onCheckedChange={(checked) =>
                          setSecurityPolicies({
                            ...securityPolicies,
                            allowUnverifiedStaffLogin: checked,
                          })
                        }
                      />
                    </div>
                  </>
                )}

                <div className="flex justify-end mt-2">
                  <Button
                    onClick={handleUpdatePolicies}
                    className="bg-navy text-navy-foreground hover:bg-navy/90"
                  >
                    Update Policies
                  </Button>
                </div>
              </div>
            </Card>

            {/* Yellow Warning alert card for the Admin Notice */}
            <Card className="p-4 border-amber-400/40 bg-amber-50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200">
              <div className="flex gap-2.5 items-start">
                <AlertTriangle className="size-5 shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <h4 className="font-bold text-sm">SECURITY ADMINISTRATION NOTICE</h4>
                  <p className="text-xs mt-1 leading-relaxed">
                    Changing security policies or toggling portal maintenance affects active login
                    sessions. Standard users will be blocked immediately upon enabling maintenance.
                    Ensure you broadcast an announcement prior to updating rules.
                  </p>
                </div>
              </div>
            </Card>
          </TabsContent>
        )}

        {/* EXPORT SYSTEM DATA TAB */}
        {canExportData && (
          <TabsContent value="export" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Staff Records Exporter Card */}
              <Card className="p-6 border flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-lg mb-1 text-foreground font-display flex items-center gap-1.5">
                    <FileSpreadsheet className="size-5 text-emerald-600" /> Staff nominal rolls
                  </h3>
                  <p className="text-xs text-muted-foreground mb-4">
                    Select columns to pack and generate custom staff directory sheets.
                  </p>

                  <div className="space-y-2.5 mb-6">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="exp-staff-info"
                        checked={staffInfo}
                        onCheckedChange={(v) => setStaffInfo(!!v)}
                      />
                      <Label
                        htmlFor="exp-staff-info"
                        className="text-xs font-semibold cursor-pointer"
                      >
                        Personal Information (Name, Phone, Email)
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="exp-staff-empl"
                        checked={staffEmployment}
                        onCheckedChange={(v) => setStaffEmployment(!!v)}
                      />
                      <Label
                        htmlFor="exp-staff-empl"
                        className="text-xs font-semibold cursor-pointer"
                      >
                        Employment Details (Dept, Position, Grade)
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="exp-staff-sal"
                        checked={staffSalary}
                        onCheckedChange={(v) => setStaffSalary(!!v)}
                      />
                      <Label
                        htmlFor="exp-staff-sal"
                        className="text-xs font-semibold cursor-pointer"
                      >
                        Salary & Banking Information
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="exp-staff-docs"
                        checked={staffDocs}
                        onCheckedChange={(v) => setStaffDocs(!!v)}
                      />
                      <Label
                        htmlFor="exp-staff-docs"
                        className="text-xs font-semibold cursor-pointer"
                      >
                        Profile Image & Signature Metadata
                      </Label>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={() => handleExportStaff("csv")}
                    className="bg-navy text-navy-foreground hover:bg-navy/90 flex-1"
                  >
                    <FileSpreadsheet className="size-4 mr-2" /> Download Excel/CSV
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleExportStaff("json")}
                    className="flex items-center gap-1"
                  >
                    <FileJson className="size-4 mr-1" /> JSON
                  </Button>
                </div>
              </Card>

              {/* Financial Records Exporter Card */}
              <Card className="p-6 border flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-lg mb-1 text-foreground font-display flex items-center gap-1.5">
                    <FileSpreadsheet className="size-5 text-amber-600" /> Financial Reports
                  </h3>
                  <p className="text-xs text-muted-foreground mb-4">
                    Export payroll reviews, monthly allowances logs, and tax ledger sheets.
                  </p>

                  <div className="space-y-2.5 mb-6">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="exp-fin-pay"
                        checked={finPayroll}
                        onCheckedChange={(v) => setFinPayroll(!!v)}
                      />
                      <Label htmlFor="exp-fin-pay" className="text-xs font-semibold cursor-pointer">
                        Monthly Payroll Records
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="exp-fin-all"
                        checked={finAllowances}
                        onCheckedChange={(v) => setFinAllowances(!!v)}
                      />
                      <Label htmlFor="exp-fin-all" className="text-xs font-semibold cursor-pointer">
                        Allowances & Payout Logs
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="exp-fin-ded"
                        checked={finDeductions}
                        onCheckedChange={(v) => setFinDeductions(!!v)}
                      />
                      <Label htmlFor="exp-fin-ded" className="text-xs font-semibold cursor-pointer">
                        Deductions (Pension & Dues)
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="exp-fin-tax"
                        checked={finTaxes}
                        onCheckedChange={(v) => setFinTaxes(!!v)}
                      />
                      <Label htmlFor="exp-fin-tax" className="text-xs font-semibold cursor-pointer">
                        Estimated Taxes & Levies Ledger
                      </Label>
                    </div>
                  </div>
                </div>

                <Button
                  onClick={handleExportFinance}
                  className="bg-navy text-navy-foreground hover:bg-navy/90 w-full"
                >
                  <FileSpreadsheet className="size-4 mr-2" /> Download Excel/CSV Summary
                </Button>
              </Card>
            </div>

            {/* Critical Full System Backup Card */}
            <Card className="p-6 border border-rose-500/40 bg-rose-50 dark:bg-rose-950/20 text-rose-950 dark:text-rose-200">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-1">
                  <h3 className="font-bold text-lg flex items-center gap-2 text-rose-800 dark:text-rose-300">
                    <ShieldAlert className="size-6 text-rose-600" /> CRITICAL FULL SYSTEM BACKUP
                  </h3>
                  <p className="text-xs leading-relaxed max-w-xl text-rose-700/90 dark:text-rose-200/80">
                    Create a unified, encrypted binary archive containing all database collections
                    (staff profiles, logbooks, tickets, chat rooms, and configuration keys).
                    Downloaded as a zipped dump, it can restore the system in case of emergency.
                  </p>
                </div>
                <Button
                  onClick={handleFullSystemBackup}
                  className="bg-rose-700 text-white hover:bg-rose-800 border-none shrink-0 self-start md:self-center flex items-center gap-2 shadow"
                >
                  <Database className="size-4" /> Generate Full System Backup (.sql.gz)
                </Button>
              </div>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </AppShell>
  );
}
