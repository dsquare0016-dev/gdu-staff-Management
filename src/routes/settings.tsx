import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useBranding, fileToDataUrl, type Branding } from "@/lib/branding";
import { useAuth } from "@/lib/auth";
import { Upload, RotateCcw, Mail, Image as ImageIcon, Palette, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useState, useRef } from "react";

export const Route = createFileRoute("/settings")({ component: SettingsPage });

function LogoUploader({
  label, description, currentUrl, onChange, recommended,
}: { label: string; description: string; currentUrl: string; onChange: (url: string) => void; recommended: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const handle = async (f?: File | null) => {
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) { toast.error("Image must be under 2 MB"); return; }
    const url = await fileToDataUrl(f);
    onChange(url);
    toast.success(`${label} updated`);
  };
  return (
    <div className="rounded-xl border bg-card p-4 flex flex-col items-center text-center">
      <div className="size-24 rounded-full bg-white ring-2 ring-gold/60 p-2 shadow-md flex items-center justify-center overflow-hidden">
        {currentUrl ? <img src={currentUrl} alt={label} className="size-full object-contain" /> : <ImageIcon className="size-8 text-muted-foreground" />}
      </div>
      <div className="mt-3 font-semibold text-sm">{label}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5">{description}</div>
      <div className="text-[10px] text-muted-foreground mt-0.5">Recommended: {recommended}</div>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/svg+xml" className="hidden" onChange={(e) => handle(e.target.files?.[0])} />
      <Button size="sm" variant="outline" className="mt-3" onClick={() => ref.current?.click()}>
        <Upload className="size-3.5 mr-1.5" />Upload
      </Button>
    </div>
  );
}

function SettingsPage() {
  const { user } = useAuth();
  const { branding, update, reset } = useBranding();
  const [draft, setDraft] = useState<Branding>(branding);
  const canManage = user?.role === "super_admin" || user?.role === "ict";

  const save = () => { update(draft); toast.success("Settings saved"); };
  const set = (patch: Partial<Branding>) => setDraft((d) => ({ ...d, ...patch }));

  // Non-admin users only see their personal account settings.
  if (!canManage) {
    return <PersonalAccountSettings />;
  }

  return (
    <AppShell title="Portal Settings & Branding">
      <Tabs defaultValue="branding">
        <TabsList className="mb-4">
          <TabsTrigger value="branding"><Palette className="size-4 mr-1.5" />Branding & Logos</TabsTrigger>
          <TabsTrigger value="login"><ImageIcon className="size-4 mr-1.5" />Login Page</TabsTrigger>
          <TabsTrigger value="smtp"><Mail className="size-4 mr-1.5" />SMTP / Email</TabsTrigger>
          <TabsTrigger value="security"><ShieldCheck className="size-4 mr-1.5" />Security</TabsTrigger>
        </TabsList>

        <TabsContent value="branding" className="space-y-4">
          <Card className="p-5">
            <h3 className="font-semibold mb-1">Portal Logos</h3>
            <p className="text-xs text-muted-foreground mb-4">
              Upload the three official emblems shown on the login page and across the portal. They appear in the exact order below — left, centre (largest), right.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <LogoUploader label="Nigeria Coat of Arms" description="Left emblem on login screen" recommended="512×512 PNG (transparent)"
                currentUrl={draft.nigeriaCoatUrl} onChange={(url) => set({ nigeriaCoatUrl: url })} />
              <LogoUploader label="Kogi State Seal" description="Centre emblem — the largest" recommended="512×512 PNG (transparent)"
                currentUrl={draft.kogiSealUrl} onChange={(url) => set({ kogiSealUrl: url })} />
              <LogoUploader label="GDU Logo" description="Right emblem & app icon" recommended="512×512 PNG (transparent)"
                currentUrl={draft.gduLogoUrl} onChange={(url) => set({ gduLogoUrl: url })} />
            </div>
            <div className="mt-5 rounded-xl gradient-navy text-navy-foreground p-5">
              <div className="text-[10px] uppercase tracking-widest text-gold mb-3">Live preview</div>
              <div className="flex items-end justify-center gap-4">
                <img src={draft.nigeriaCoatUrl} className="size-14 rounded-full bg-white p-1 ring-2 ring-gold/70" alt="" />
                <img src={draft.kogiSealUrl} className="size-20 rounded-full bg-white p-1 ring-2 ring-gold/80 -translate-y-1" alt="" />
                <img src={draft.gduLogoUrl} className="size-14 rounded-full bg-white p-1 ring-2 ring-gold/70" alt="" />
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-semibold mb-3">Portal identity</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div><Label className="text-xs">Portal name</Label><Input value={draft.portalName} onChange={(e) => set({ portalName: e.target.value })} /></div>
              <div><Label className="text-xs">Tagline</Label><Input value={draft.tagline} onChange={(e) => set({ tagline: e.target.value })} /></div>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="login" className="space-y-4">
          <Card className="p-5">
            <h3 className="font-semibold mb-3">Login page text</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div><Label className="text-xs">Hero title</Label><Input value={draft.heroTitle} onChange={(e) => set({ heroTitle: e.target.value })} /></div>
              <div><Label className="text-xs">Hero subtitle</Label><Input value={draft.heroSubtitle} onChange={(e) => set({ heroSubtitle: e.target.value })} /></div>
              <div className="md:col-span-2"><Label className="text-xs">Motto</Label><Input value={draft.motto} onChange={(e) => set({ motto: e.target.value })} /></div>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="smtp" className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-semibold">SMTP / Email server</h3>
                <p className="text-xs text-muted-foreground">Used to send notifications, password resets and announcements.</p>
              </div>
              <Badge variant="outline">{draft.smtpHost ? "Configured" : "Not configured"}</Badge>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div><Label className="text-xs">SMTP host</Label><Input value={draft.smtpHost} onChange={(e) => set({ smtpHost: e.target.value })} placeholder="smtp.example.com" /></div>
              <div><Label className="text-xs">SMTP port</Label><Input value={draft.smtpPort} onChange={(e) => set({ smtpPort: e.target.value })} placeholder="587" /></div>
              <div><Label className="text-xs">Username</Label><Input value={draft.smtpUser} onChange={(e) => set({ smtpUser: e.target.value })} /></div>
              <div><Label className="text-xs">Password</Label><Input type="password" value={draft.smtpPassword} onChange={(e) => set({ smtpPassword: e.target.value })} placeholder="••••••" /></div>
              <div><Label className="text-xs">From name</Label><Input value={draft.smtpFromName} onChange={(e) => set({ smtpFromName: e.target.value })} /></div>
              <div><Label className="text-xs">From email</Label><Input value={draft.smtpFromEmail} onChange={(e) => set({ smtpFromEmail: e.target.value })} /></div>
              <div className="flex items-center justify-between md:col-span-2 p-3 border rounded-lg">
                <div><div className="text-sm font-medium">Use TLS / SSL</div><div className="text-xs text-muted-foreground">Recommended for ports 465 / 587</div></div>
                <Switch checked={draft.smtpSecure} onCheckedChange={(v) => set({ smtpSecure: v })} />
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <Button variant="outline" size="sm" onClick={() => toast.success("Test email queued (demo)")}>Send test email</Button>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-4">
          <Card className="p-5"><h3 className="font-semibold mb-3">Security</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between"><div><div className="text-sm font-medium">Default password</div><div className="text-xs text-muted-foreground">For newly onboarded staff</div></div><Input defaultValue="GDU@123" className="w-40" /></div>
              <div className="flex items-center justify-between"><div className="text-sm">Enforce 2FA</div><Switch /></div>
              <div className="flex items-center justify-between"><div className="text-sm">Maintenance mode</div><Switch /></div>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex justify-end gap-2 mt-6">
        <Button variant="outline" onClick={() => { reset(); setDraft({ ...branding }); toast.success("Branding reset to defaults"); }}>
          <RotateCcw className="size-4 mr-2" />Reset to defaults
        </Button>
        <Button className="bg-navy text-navy-foreground hover:bg-navy/90" onClick={save}>Save settings</Button>
      </div>
    </AppShell>
  );
}

function PersonalAccountSettings() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState("");
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifySMS, setNotifySMS] = useState(false);
  const [oldPwd, setOldPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");

  const saveProfile = () => toast.success("Profile updated");
  const changePwd = () => {
    if (!oldPwd || !newPwd) return toast.error("Enter both passwords");
    setOldPwd(""); setNewPwd("");
    toast.success("Password changed");
  };

  return (
    <AppShell title="Account Settings">
      <Tabs defaultValue="profile">
        <TabsList className="mb-4">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="password">Password</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
        </TabsList>
        <TabsContent value="profile">
          <Card className="p-5 space-y-3 max-w-xl">
            <div><Label className="text-xs">Full name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><Label className="text-xs">Email</Label><Input value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div><Label className="text-xs">Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234…" /></div>
            <div className="pt-2"><Button onClick={saveProfile} className="bg-navy text-navy-foreground">Save profile</Button></div>
          </Card>
        </TabsContent>
        <TabsContent value="password">
          <Card className="p-5 space-y-3 max-w-xl">
            <div><Label className="text-xs">Current password</Label><Input type="password" value={oldPwd} onChange={(e) => setOldPwd(e.target.value)} /></div>
            <div><Label className="text-xs">New password</Label><Input type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} /></div>
            <div className="pt-2"><Button onClick={changePwd} className="bg-navy text-navy-foreground">Change password</Button></div>
          </Card>
        </TabsContent>
        <TabsContent value="notifications">
          <Card className="p-5 space-y-3 max-w-xl">
            <div className="flex items-center justify-between"><div className="text-sm">Email notifications</div><Switch checked={notifyEmail} onCheckedChange={setNotifyEmail} /></div>
            <div className="flex items-center justify-between"><div className="text-sm">SMS notifications</div><Switch checked={notifySMS} onCheckedChange={setNotifySMS} /></div>
          </Card>
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}
