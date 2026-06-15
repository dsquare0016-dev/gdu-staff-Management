import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection } from "@/lib/store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Bell, CheckCheck } from "lucide-react";

export const Route = createFileRoute("/notifications")({ component: NotificationsPage });

const typeColor: Record<string, string> = {
  success: "bg-emerald-500/15 text-emerald-700",
  info: "bg-blue-500/15 text-blue-700",
  warning: "bg-amber-500/15 text-amber-800",
  alert: "bg-rose-500/15 text-rose-700",
};

function NotificationsPage() {
  const [notifs, setNotifs] = useCollection("notifications");
  const markAll = () => setNotifs(notifs.map((n) => ({ ...n, read: true })));
  return (
    <AppShell title="Notifications">
      <div className="flex justify-end mb-3"><Button variant="outline" onClick={markAll}><CheckCheck className="size-4 mr-2" />Mark all read</Button></div>
      <div className="space-y-2">
        {notifs.map((n) => (
          <Card key={n.id} className={`p-4 flex items-start gap-3 ${!n.read ? "ring-1 ring-gold/30" : "opacity-80"}`}>
            <div className={`size-10 rounded-xl flex items-center justify-center ${typeColor[n.type]}`}><Bell className="size-4" /></div>
            <div className="flex-1"><div className="font-medium text-sm">{n.title}</div><div className="text-xs text-muted-foreground mt-0.5">{n.message}</div></div>
            <div className="text-xs text-muted-foreground">{new Date(n.createdAt).toLocaleString()}</div>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
