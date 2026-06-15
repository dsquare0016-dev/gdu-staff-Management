import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth";
import { useCollection } from "@/lib/store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { QrCode, Upload } from "lucide-react";
import { toast } from "sonner";
import { ROLES_LIST } from "@/lib/mock/seed";

export const Route = createFileRoute("/profile")({ component: ProfilePage });

function ProfilePage() {
  const { user } = useAuth();
  const [staff] = useCollection("staff");
  const me = user ? (staff.find((s) => s.staffId === user.staffId) ?? null) : null;

  if (!user) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  }

  return (
    <AppShell title="My Profile">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-6 text-center">
          <div className="size-28 mx-auto rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-3xl font-bold">{user!.name.split(" ").map(n => n[0]).slice(0,2).join("")}</div>
          <div className="mt-4 font-bold text-lg">{user!.name}</div>
          <div className="text-sm text-muted-foreground">{user!.position}</div>
          <Badge variant="outline" className="mt-3 border-gold/40 text-gold">{ROLES_LIST.find(r => r.role === user!.role)?.label}</Badge>
          <Button className="mt-4 w-full" variant="outline" onClick={() => toast.info("Upload passport (demo)")}><Upload className="size-4 mr-2" />Update passport</Button>
          <Button className="mt-2 w-full" variant="outline" onClick={() => toast.info("Upload signature (demo)")}><Upload className="size-4 mr-2" />Update signature</Button>
        </Card>

        <Card className="p-6 lg:col-span-2">
          <h3 className="font-semibold mb-4">Personal details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[["Full name", user!.name],["Email", user!.email],["Staff ID", user!.staffId],["Department", user!.department],["Phone", me?.phone || "—"],["Grade", me ? `${me.gradeLevel} · ${me.step}` : "—"]].map(([l, v]) => (
              <div key={l}><Label className="text-xs">{l}</Label><Input defaultValue={v as string} /></div>
            ))}
          </div>
          <h3 className="font-semibold mt-6 mb-3">Payment details</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div><Label className="text-xs">Account name</Label><Input defaultValue={me?.accountName} /></div>
            <div><Label className="text-xs">Bank</Label><Input defaultValue={me?.bankName} /></div>
            <div><Label className="text-xs">Account no.</Label><Input defaultValue={me?.accountNumber} /></div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => toast.info("Change password (demo)")}>Change password</Button>
            <Button className="bg-navy text-navy-foreground" onClick={() => toast.success("Profile updated (demo)")}>Save changes</Button>
          </div>
        </Card>

        <Card className="p-6 lg:col-span-3 bg-gradient-to-br from-navy to-navy/90 text-navy-foreground">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="size-16 rounded-2xl gradient-gold text-navy flex items-center justify-center font-bold text-2xl">G</div>
              <div>
                <div className="text-[10px] uppercase tracking-widest text-gold">Kogi State Government · GDU</div>
                <div className="text-xl font-bold font-display">{user!.name}</div>
                <div className="text-xs opacity-80">{user!.position} · {user!.department}</div>
                <div className="text-xs font-mono mt-1 opacity-80">{user!.staffId}</div>
              </div>
            </div>
            <div className="p-3 bg-white/10 rounded-xl flex items-center gap-3">
              <QrCode className="size-16 text-gold" />
              <div className="text-xs"><div className="text-gold">Staff ID Card</div><div className="opacity-80">Scan to verify</div></div>
            </div>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
