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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, Pin, Megaphone, Trash2, Power } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Loader } from "@/components/Loader";

export const Route = createFileRoute("/announcements")({ component: AnnouncementsPage });

const CAN_PUBLISH = ["super_admin", "admin", "dg", "technical_assistant", "ict"];

function AnnouncementsPage() {
  const { user } = useAuth();
  const [anns, setAnns, loading, error] = useCollection("announcements");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", body: "" });
  const canPublish = user ? CAN_PUBLISH.includes(user.role) : false;

  if (!user) {
    return <Loader />;
  }

  if (loading) {
    return <Loader />;
  }

  if (error) {
    return (
      <div className="p-4 text-red-600 bg-red-100 rounded">
        Failed to load announcements: {error}
      </div>
    );
  }

  const create = () => {
    setAnns([
      {
        id: uid(),
        title: form.title,
        body: form.body,
        audience: "All",
        pinned: false,
        published: true,
        createdAt: new Date().toISOString(),
      },
      ...anns,
    ]);
    setOpen(false);
    setForm({ title: "", body: "" });
    toast.success("Announcement published");
  };
  const togglePin = (id: string) => {
    if (!canPublish) return;
    setAnns(anns.map((a) => (a.id === id ? { ...a, pinned: !a.pinned } : a)));
  };

  const deleteAnn = (id: string) => {
    if (!canPublish) return;
    const confirmDelete = window.confirm("Are you sure you want to delete this announcement?");
    if (!confirmDelete) return;
    setAnns(anns.filter((a) => a.id !== id));
    toast.success("Announcement deleted successfully");
  };

  const togglePublish = (id: string) => {
    if (!canPublish) return;
    const target = anns.find((a) => a.id === id);
    if (!target) return;

    if (target.published) {
      const confirmDeactivate = window.confirm("Are you sure you want to deactivate and permanently delete this announcement?");
      if (!confirmDeactivate) return;
      setAnns(anns.filter((a) => a.id !== id));
      toast.success("Announcement deactivated and permanently deleted");
    } else {
      setAnns(
        anns.map((a) => (a.id === id ? { ...a, published: true } : a))
      );
      toast.success("Announcement activated");
    }
  };

  const visibleAnns = canPublish ? anns : anns.filter((a) => a.published);

  return (
    <AppShell title="Announcements">
      {canPublish && (
        <div className="flex justify-end mb-4">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-navy text-navy-foreground hover:bg-navy/90">
                <Plus className="size-4 mr-2" />
                New announcement
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create announcement</DialogTitle>
              </DialogHeader>
              <Input
                placeholder="Title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
              <Textarea
                placeholder="Body"
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
              />
              <DialogFooter>
                <Button onClick={create} className="bg-navy text-navy-foreground">
                  Publish
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleAnns.map((a) => (
          <Card
            key={a.id}
            className={`p-5 ${a.pinned ? "ring-1 ring-gold/40 bg-gradient-to-br from-gold/5 to-transparent" : ""} ${!a.published ? "opacity-60 bg-muted/20" : ""}`}
          >
            <div className="flex items-start gap-3">
              <div className="size-10 rounded-xl gradient-gold flex items-center justify-center text-navy shrink-0">
                <Megaphone className="size-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-semibold truncate">{a.title}</h3>
                  {a.pinned && (
                    <Badge variant="outline" className="border-gold/40 text-gold text-[10px]">
                      Pinned
                    </Badge>
                  )}
                  {canPublish && (
                    <Badge
                      variant="outline"
                      className={
                        a.published
                          ? "border-emerald-500/30 text-emerald-700 bg-emerald-50 text-[10px]"
                          : "border-slate-500/30 text-slate-700 bg-slate-50 text-[10px]"
                      }
                    >
                      {a.published ? "Active" : "Disabled"}
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground mt-2 whitespace-pre-wrap">{a.body}</p>
                <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground gap-2 flex-wrap">
                  <span>{new Date(a.createdAt).toLocaleString()}</span>
                  <div className="flex items-center gap-1">
                    {canPublish && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => togglePublish(a.id)}
                          className={a.published ? "text-amber-700 hover:text-amber-800" : "text-emerald-700 hover:text-emerald-800"}
                        >
                          <Power className="size-3 mr-1" />
                          {a.published ? "Disable" : "Activate"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteAnn(a.id)}
                          className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="size-3 mr-1" />
                          Delete
                        </Button>
                      </>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => togglePin(a.id)}>
                      <Pin className="size-3 mr-1" />
                      {a.pinned ? "Unpin" : "Pin"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
