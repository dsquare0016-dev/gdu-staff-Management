import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, Network as NetIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { read, write } from "@/lib/adapters/localStore";
import { useAuth } from "@/lib/auth";
import { DEMO_USERS, DEPARTMENTS } from "@/lib/mock/seed";
import { toast } from "sonner";

export const Route = createFileRoute("/organogram")({ component: OrganogramPage });

interface OrgNode {
  id: string;
  name: string;
  role: string;
  department?: string;
  parentId: string | null;
}

const SEED: OrgNode[] = (() => {
  const dg = DEMO_USERS.find((u) => u.role === "dg")!;
  const ta = DEMO_USERS.find((u) => u.role === "technical_assistant")!;
  const nodes: OrgNode[] = [
    { id: "n_dg", name: dg.name, role: "Director General", parentId: null },
    { id: "n_ta", name: ta.name, role: "Technical Assistant", parentId: "n_dg" },
  ];
  DEPARTMENTS.slice(0, 9).forEach((d, i) =>
    nodes.push({ id: `n_d${i}`, name: d.head, role: "Department Head", department: d.name, parentId: "n_ta" }),
  );
  return nodes;
})();

function NodeCard({ node, accent, onEdit, onDelete, onAddChild, canManage }: {
  node: OrgNode; accent?: boolean;
  onEdit: () => void; onDelete: () => void; onAddChild: () => void; canManage: boolean;
}) {
  return (
    <div className={`group relative px-4 py-3 text-center min-w-48 rounded-xl shadow-sm ${
      accent ? "gradient-navy text-navy-foreground shadow-[var(--shadow-elegant)]" : "bg-card border"
    }`}>
      <div className={`size-12 rounded-full mx-auto mb-2 flex items-center justify-center font-semibold text-sm ${
        accent ? "bg-gold text-navy" : "gradient-navy text-navy-foreground"
      }`}>
        {node.name.split(" ").map(n => n[0]).slice(0, 2).join("")}
      </div>
      <div className="font-semibold text-sm">{node.name}</div>
      <div className={`text-[11px] ${accent ? "text-gold" : "text-muted-foreground"}`}>{node.role}</div>
      {node.department && <div className="text-[10px] mt-0.5 opacity-70">{node.department}</div>}
      {canManage && (
        <div className="absolute -top-2 -right-2 hidden group-hover:flex gap-1 bg-card border rounded-full px-1 py-0.5 shadow">
          <button onClick={onAddChild} title="Add report"><Plus className="size-3.5 text-emerald-600" /></button>
          <button onClick={onEdit} title="Edit"><Pencil className="size-3.5 text-blue-600" /></button>
          {node.parentId && <button onClick={onDelete} title="Delete"><Trash2 className="size-3.5 text-rose-600" /></button>}
        </div>
      )}
    </div>
  );
}

function OrganogramPage() {
  const { user } = useAuth();
  const canManage = user?.role === "super_admin" || user?.role === "admin" || user?.role === "ict";
  const [nodes, setNodes] = useState<OrgNode[]>(SEED);
  useEffect(() => { setNodes(read("organogram", SEED)); }, []);
  const persist = (n: OrgNode[]) => { setNodes(n); write("organogram", n); };

  const [editing, setEditing] = useState<OrgNode | null>(null);
  const [adding, setAdding] = useState<{ parentId: string | null } | null>(null);

  const children = (id: string | null) => nodes.filter((n) => n.parentId === id);
  const root = useMemo(() => nodes.find((n) => n.parentId === null) ?? null, [nodes]);

  const saveNode = (data: Partial<OrgNode>) => {
    if (editing) {
      persist(nodes.map((n) => n.id === editing.id ? { ...n, ...data } : n));
      toast.success("Node updated");
      setEditing(null);
    } else if (adding) {
      persist([...nodes, { id: `n_${Date.now()}`, name: data.name || "New", role: data.role || "Officer", department: data.department, parentId: adding.parentId }]);
      toast.success("Node added");
      setAdding(null);
    }
  };

  const deleteNode = (id: string) => {
    // also delete descendants
    const toDelete = new Set([id]);
    let added = true;
    while (added) { added = false;
      nodes.forEach((n) => { if (n.parentId && toDelete.has(n.parentId) && !toDelete.has(n.id)) { toDelete.add(n.id); added = true; } });
    }
    persist(nodes.filter((n) => !toDelete.has(n.id)));
    toast.success("Node removed");
  };

  const renderTree = (node: OrgNode, accent = false) => {
    const kids = children(node.id);
    return (
      <div key={node.id} className="flex flex-col items-center">
        <NodeCard node={node} accent={accent} canManage={canManage}
          onEdit={() => setEditing(node)}
          onDelete={() => deleteNode(node.id)}
          onAddChild={() => setAdding({ parentId: node.id })} />
        {kids.length > 0 && (
          <>
            <div className="h-8 w-px bg-border" />
            <div className="flex flex-wrap justify-center gap-6 pt-1 border-t border-dashed border-border/60 px-2">
              {kids.map((k) => <div key={k.id} className="pt-6">{renderTree(k)}</div>)}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <AppShell title="Organogram">
      <Card className="p-6 mb-4 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl gradient-navy text-navy-foreground flex items-center justify-center"><NetIcon className="size-5" /></div>
          <div>
            <div className="font-semibold">Organisational structure</div>
            <div className="text-xs text-muted-foreground">{canManage ? "Hover any node to add reports, edit, or remove." : "Read-only view."}</div>
          </div>
        </div>
        {canManage && !root && (
          <Button onClick={() => setAdding({ parentId: null })} className="bg-navy text-navy-foreground"><Plus className="size-4 mr-2" />Add root</Button>
        )}
      </Card>

      <Card className="p-8 overflow-x-auto">
        <div className="min-w-[640px] lg:min-w-0 flex justify-center">
          {root ? renderTree(root, true) : <div className="text-center text-muted-foreground">No organogram yet.</div>}
        </div>
      </Card>

      <Dialog open={!!editing || !!adding} onOpenChange={(o) => { if (!o) { setEditing(null); setAdding(null); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit node" : "Add node"}</DialogTitle></DialogHeader>
          <NodeForm initial={editing ?? undefined} onSubmit={saveNode} />
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function NodeForm({ initial, onSubmit }: { initial?: OrgNode; onSubmit: (d: Partial<OrgNode>) => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [role, setRole] = useState(initial?.role ?? "");
  const [department, setDepartment] = useState(initial?.department ?? "");
  return (
    <>
      <div className="space-y-3">
        <div><Label className="text-xs">Full name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" /></div>
        <div><Label className="text-xs">Role / position</Label><Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Department Head" /></div>
        <div><Label className="text-xs">Department (optional)</Label><Input value={department} onChange={(e) => setDepartment(e.target.value)} /></div>
      </div>
      <DialogFooter className="mt-4"><Button onClick={() => onSubmit({ name, role, department })} className="bg-navy text-navy-foreground">Save</Button></DialogFooter>
    </>
  );
}
