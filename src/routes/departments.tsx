import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, uid } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { Badge } from "@/components/ui/badge";
import { Building2, Plus, Pencil, Trash2, ShieldCheck, Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/departments")({ component: DepartmentsPage });

function DepartmentsPage() {
  const { user } = useAuth();
  const [depts, setDepts] = useCollection("departments");
  const [staff] = useCollection("staff");
  const isSuperAdmin = user?.role === "super_admin";

  // Dynamically compute staff count per department from staff collection
  const staffCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    staff.forEach((s) => {
      if (s.status === "Active") {
        map[s.department] = (map[s.department] || 0) + 1;
      }
    });
    return map;
  }, [staff]);

  // Form states
  const [isOpen, setIsOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<any | null>(null);
  const [name, setName] = useState("");
  const [head, setHead] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"Active" | "Inactive">("Active");

  const openCreateModal = () => {
    setEditingDept(null);
    setName("");
    setHead("");
    setDescription("");
    setStatus("Active");
    setIsOpen(true);
  };

  const openEditModal = (dept: any) => {
    setEditingDept(dept);
    setName(dept.name);
    setHead(dept.head);
    setDescription(dept.description);
    setStatus(dept.status);
    setIsOpen(true);
  };

  const handleSave = () => {
    if (!name || !head) {
      toast.error("Name and Head of Department are required.");
      return;
    }

    if (editingDept) {
      // Edit
      setDepts(
        depts.map((d) => (d.id === editingDept.id ? { ...d, name, head, description, status } : d)),
      );
      toast.success("Department updated successfully");
    } else {
      // Create
      const newDept = {
        id: uid(),
        name,
        head,
        description,
        staffCount: 0,
        status,
      };
      setDepts([newDept, ...depts]);
      toast.success("Department created successfully");
    }

    setIsOpen(false);
  };

  const handleDelete = (id: string) => {
    if (
      confirm(
        "Are you sure you want to delete this department? Any linked staff count will be unassigned.",
      )
    ) {
      setDepts(depts.filter((d) => d.id !== id));
      toast.success("Department deleted");
    }
  };

  return (
    <AppShell title="Departments Directory">
      <div className="flex justify-between items-center gap-4 mb-6">
        <p className="text-sm text-muted-foreground">
          View structural units and official departments within the GDU. Only Super Admin has
          authority to create, edit, or remove departments.
        </p>
        {isSuperAdmin && (
          <Button
            onClick={openCreateModal}
            className="bg-navy text-navy-foreground hover:bg-navy/90"
          >
            <Plus className="size-4 mr-2" /> Add Department
          </Button>
        )}
      </div>

      {!isSuperAdmin && (
        <Card className="p-3 mb-6 border-slate-200 bg-slate-50 dark:bg-slate-900/50 text-muted-foreground text-xs flex items-center gap-2">
          <Lock className="size-4 shrink-0 text-slate-400" /> Departments listing is read-only.
          Dynamic structural updates can only be executed by the Super Admin.
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {depts.map((d) => (
          <Card
            key={d.id}
            className="p-5 hover:shadow-md transition relative flex flex-col justify-between border"
          >
            <div>
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="size-12 rounded-xl gradient-navy text-navy-foreground flex items-center justify-center">
                  <Building2 className="size-5 text-white" />
                </div>
                <Badge
                  variant="outline"
                  className={
                    d.status === "Active"
                      ? "border-emerald-500/40 text-emerald-700 font-semibold"
                      : "border-slate-300 text-slate-500"
                  }
                >
                  {d.status}
                </Badge>
              </div>

              <div className="font-semibold text-base text-foreground leading-snug">{d.name}</div>
              <div className="text-xs text-muted-foreground mt-1 font-medium">
                Head of Department: {d.head}
              </div>
              <p className="text-xs mt-3 text-muted-foreground line-clamp-3 leading-relaxed">
                {d.description || "No description provided."}
              </p>
            </div>

            <div className="mt-5 pt-4 border-t flex items-center justify-between text-sm">
              <div className="text-muted-foreground text-xs font-medium uppercase tracking-wider">
                Active Staff Count
              </div>
              <div className="flex items-center gap-4">
                <span className="font-bold text-lg text-navy">{staffCountMap[d.name] ?? d.staffCount ?? 0}</span>
                {isSuperAdmin && (
                  <div className="flex gap-1 border-l pl-3">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      onClick={() => openEditModal(d)}
                      title="Edit"
                    >
                      <Pencil className="size-3.5 text-muted-foreground hover:text-foreground" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      onClick={() => handleDelete(d.id)}
                      title="Delete"
                    >
                      <Trash2 className="size-3.5 text-rose-500 hover:text-rose-600" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Create / Edit Department Modal */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingDept ? "Modify Department" : "Create New Department"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 my-2">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Department Name
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Finance & Audits"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Head of Department (HOD)
              </label>
              <Input
                value={head}
                onChange={(e) => setHead(e.target.value)}
                placeholder="e.g. Dr. Aminu Bello"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Status
              </label>
              <Select value={status} onValueChange={(v: any) => setStatus(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Brief Description
              </label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Outline the responsibilities of this unit..."
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} className="bg-navy text-navy-foreground hover:bg-navy/90">
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
