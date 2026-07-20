import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, uid } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, LifeBuoy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Loader } from "@/components/Loader";

export const Route = createFileRoute("/helpdesk")({ component: HelpdeskPage });

const prio = (p: string) =>
  p === "Critical"
    ? "bg-rose-600 text-white"
    : p === "High"
      ? "bg-rose-500/15 text-rose-700"
      : p === "Medium"
        ? "bg-amber-500/15 text-amber-700"
        : "bg-emerald-500/15 text-emerald-700";

const stat = (s: string) =>
  s === "Resolved"
    ? "bg-emerald-500/15 text-emerald-700"
    : s === "Escalated"
      ? "bg-rose-500/15 text-rose-700"
      : s === "In Progress"
        ? "bg-blue-500/15 text-blue-700"
        : "bg-gold/20 text-amber-800";

function HelpdeskPage() {
  const { user } = useAuth();
  const [tickets, setTickets, loadingTickets, errorTickets] = useCollection("tickets");
  const [staff] = useCollection("staff");

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    subject: "",
    category: "Software",
    priority: "Medium" as any,
    description: "",
  });

  if (!user) {
    return <Loader />;
  }

  if (loadingTickets) {
    return <Loader text="LOADING HELPDESK DATA..." />;
  }

  if (errorTickets) {
    return (
      <AppShell title="ICT Helpdesk">
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-700 rounded-xl text-sm mb-4">
          <p className="font-semibold">Failed to retrieve support data</p>
          <p className="text-xs mt-1 text-rose-600">{errorTickets}</p>
        </div>
      </AppShell>
    );
  }

  const submit = () => {
    setTickets([
      {
        id: uid(),
        subject: form.subject,
        category: form.category,
        priority: form.priority,
        status: "Open",
        description: form.description,
        raisedBy: user!.staffId,
        createdAt: new Date().toISOString(),
        read: false,
      },
      ...tickets,
    ]);
    setOpen(false);
    setForm({ subject: "", category: "Software", priority: "Medium", description: "" });
    toast.success("Ticket submitted");
  };

  const updateStatus = (id: string, status: any) => {
    setTickets(tickets.map((t) => (t.id === id ? { ...t, status, read: false } : t)));
    toast.success(`Ticket ${status}`);
  };

  const isAdmin = user.role === "ict" || user.role === "super_admin";
  const visibleTickets = isAdmin ? tickets : tickets.filter((t) => t.raisedBy === user.staffId);

  return (
    <AppShell title="ICT Helpdesk">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        {["Open", "In Progress", "Resolved", "Escalated"].map((s) => (
          <Card key={s} className="p-4">
            <div className="text-xs uppercase text-muted-foreground">{s}</div>
            <div className="text-2xl font-bold mt-1">
              {tickets.filter((t) => t.status === s).length}
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-4 mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl gradient-gold flex items-center justify-center text-navy">
            <LifeBuoy className="size-5" />
          </div>
          <div>
            <div className="font-semibold">Need help?</div>
            <div className="text-xs text-muted-foreground">
              Submit a ticket and ICT will respond shortly.
            </div>
          </div>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-navy text-navy-foreground hover:bg-navy/90">
              <Plus className="size-4 mr-2" />
              New ticket
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Submit a support ticket</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Input
                placeholder="Subject"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm({ ...form, category: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["Login", "Email", "Software", "Hardware", "Account", "Network"].map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={form.priority}
                  onValueChange={(v) => setForm({ ...form, priority: v as any })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["Low", "Medium", "High", "Critical"].map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Textarea
                placeholder="Describe the issue…"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button onClick={submit} className="bg-navy text-navy-foreground">
                Submit ticket
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left p-3">Subject</th>
                <th className="text-left p-3">Category</th>
                <th className="text-left p-3">Priority</th>
                <th className="text-left p-3">Status</th>
                <th className="text-left p-3">By</th>
                <th className="text-right p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleTickets.map((t) => (
                <tr key={t.id} className="border-t">
                  <td className="p-3">
                    <div className="font-medium">{t.subject}</div>
                    <div className="text-xs text-muted-foreground line-clamp-1">
                      {t.description}
                    </div>
                  </td>
                  <td className="p-3">{t.category}</td>
                  <td className="p-3">
                    <Badge className={prio(t.priority)}>{t.priority}</Badge>
                  </td>
                  <td className="p-3">
                    <Badge className={stat(t.status)}>{t.status}</Badge>
                  </td>
                  <td className="p-3 text-xs">
                    <div className="font-semibold">{staff.find((s) => s.staffId === t.raisedBy)?.fullName || t.raisedBy}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">{t.raisedBy}</div>
                  </td>
                  <td className="p-3 text-right">
                    {isAdmin && (
                      <Select onValueChange={(v) => updateStatus(t.id, v)}>
                        <SelectTrigger className="w-36 ml-auto">
                          <SelectValue placeholder="Update" />
                        </SelectTrigger>
                        <SelectContent>
                          {["Open", "In Progress", "Resolved", "Escalated"].map((s) => (
                            <SelectItem key={s} value={s}>
                              {s}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  );
}
