import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export const Route = createFileRoute("/settings")({ component: SettingsPage });

function SettingsPage() {
  return (
    <AppShell title="Portal Settings">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5"><h3 className="font-semibold mb-3">Branding</h3>
          <div className="space-y-3">
            <div><Label className="text-xs">Portal name</Label><Input defaultValue="GDU Staff Management Portal" /></div>
            <div><Label className="text-xs">Logo upload</Label><Input type="file" /></div>
            <div><Label className="text-xs">Login hero image</Label><Input type="file" /></div>
          </div>
        </Card>

        <Card className="p-5"><h3 className="font-semibold mb-3">Theme</h3>
          <div className="flex gap-2">
            {[["Navy","#1f2a55"],["Gold","#d4af37"],["Silver","#c5cbd6"]].map(([n,c]) => (
              <div key={n} className="flex-1 p-3 border rounded-lg text-center"><div className="size-10 rounded-full mx-auto" style={{background: c}} /><div className="mt-2 text-xs">{n}</div></div>
            ))}
          </div>
        </Card>

        <Card className="p-5"><h3 className="font-semibold mb-3">Security</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between"><div><div className="text-sm font-medium">Default password</div><div className="text-xs text-muted-foreground">For newly onboarded staff</div></div><Input defaultValue="GDU@123" className="w-40" /></div>
            <div className="flex items-center justify-between"><div className="text-sm">Enforce 2FA</div><Switch /></div>
            <div className="flex items-center justify-between"><div className="text-sm">Maintenance mode</div><Switch /></div>
          </div>
        </Card>

        <Card className="p-5"><h3 className="font-semibold mb-3">Integrations</h3>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between p-3 border rounded-lg"><div><div className="font-medium">SMTP</div><div className="text-xs text-muted-foreground">smtp.gdu.gov.ng (placeholder)</div></div><Badge variant="outline">Disabled</Badge></div>
            <div className="flex items-center justify-between p-3 border rounded-lg"><div><div className="font-medium">Supabase backend</div><div className="text-xs text-muted-foreground">Will be available in a future release</div></div><Badge variant="outline">Not connected</Badge></div>
            <div className="flex items-center justify-between p-3 border rounded-lg"><div><div className="font-medium">Backup & restore</div><div className="text-xs text-muted-foreground">Manual export and import</div></div><Button variant="outline" size="sm" onClick={() => toast.info("Backup queued (demo)")}>Run backup</Button></div>
          </div>
        </Card>
      </div>
      <div className="flex justify-end mt-4"><Button className="bg-navy text-navy-foreground" onClick={() => toast.success("Settings saved (demo)")}>Save settings</Button></div>
    </AppShell>
  );
}
