import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  Maximize2,
  Move,
  Lock,
  Unlock,
  Network as NetIcon,
} from "lucide-react";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/lib/auth";
import { useCollection } from "@/lib/store";
import type { OrganogramNode as OrgNode } from "@/lib/store";
import { DEMO_USERS, DEPARTMENTS } from "@/lib/mock/seed";
import { toast } from "sonner";

// Import React Flow components and styles
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  BackgroundVariant,
  Panel,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

export const Route = createFileRoute("/organogram")({ component: OrganogramPage });

// Default Seed Data
const SEED: OrgNode[] = (() => {
  const dg = DEMO_USERS.find((u) => u.role === "dg") || { name: "Unassigned" };
  const ta = DEMO_USERS.find((u) => u.role === "technical_assistant") || { name: "Unassigned" };

  const nodes: OrgNode[] = [
    {
      id: "n_dg",
      name: dg.name,
      role: "Director General",
      department: "Executive",
      parentId: null,
    },
    {
      id: "n_ta",
      name: ta.name,
      role: "Technical Adviser",
      department: "Technical Office",
      parentId: "n_dg",
    },
  ];

  DEPARTMENTS.slice(0, 3).forEach((d, i) =>
    nodes.push({
      id: `n_d${i}`,
      name: d.head || "Unassigned",
      role: "Accounts Department Head",
      department: d.name,
      parentId: "n_ta",
    }),
  );
  return nodes;
})();

// Layout function to compute hierarchical tree positioning
function calculateTreeLayout(nodes: OrgNode[]) {
  const parentMap: Record<string, OrgNode[]> = {};
  nodes.forEach((n) => {
    if (n.parentId) {
      if (!parentMap[n.parentId]) parentMap[n.parentId] = [];
      parentMap[n.parentId].push(n);
    }
  });

  const roots = nodes.filter((n) => !n.parentId);
  const flowNodes: any[] = [];
  const flowEdges: any[] = [];

  const subtreeWidths: Record<string, number> = {};
  const NODE_WIDTH = 280;
  const GAP_X = 60;
  const LEVEL_Y = 160;

  function calculateWidth(nodeId: string): number {
    const kids = parentMap[nodeId] || [];
    if (kids.length === 0) {
      subtreeWidths[nodeId] = NODE_WIDTH;
      return NODE_WIDTH;
    }
    const sum =
      kids.reduce((acc, kid) => acc + calculateWidth(kid.id), 0) + (kids.length - 1) * GAP_X;
    subtreeWidths[nodeId] = sum;
    return sum;
  }

  // Calculate widths for all root subtrees
  roots.forEach((r) => calculateWidth(r.id));

  // Traversal to assign node coordinates
  function positionNode(node: OrgNode, x: number, y: number) {
    flowNodes.push({
      id: node.id,
      type: "orgNode",
      position: { x: x - NODE_WIDTH / 2, y },
      data: { node },
    });

    const kids = parentMap[node.id] || [];
    if (kids.length === 0) return;

    const totalWidth = subtreeWidths[node.id];
    let startX = x - totalWidth / 2;

    kids.forEach((kid) => {
      const kidWidth = subtreeWidths[kid.id];
      const kidX = startX + kidWidth / 2;
      const kidY = y + LEVEL_Y;

      flowEdges.push({
        id: `e_${node.id}_${kid.id}`,
        source: node.id,
        target: kid.id,
        type: "smoothstep",
        style: { stroke: "#cbd5e1", strokeWidth: 2 },
      });

      positionNode(kid, kidX, kidY);
      startX += kidWidth + GAP_X;
    });
  }

  // Render roots horizontally side-by-side
  let currentRootX = 400;
  roots.forEach((r) => {
    const rootWidth = subtreeWidths[r.id];
    positionNode(r, currentRootX, 50);
    currentRootX += rootWidth + GAP_X * 2;
  });

  return { flowNodes, flowEdges };
}

// Custom OrgNode Component for React Flow Canvas
function CustomOrgNode({ data }: { data: any }) {
  const { node, canManage, onEdit, onDelete, onAddChild } = data;

  // Visual cues mapping roles to the legend color coding
  let borderColor = "border-slate-200 hover:border-slate-300";
  let dotColor = "bg-slate-400";
  let avatarBg = "bg-slate-100 text-slate-600";
  const roleLower = (node.role || "").toLowerCase();

  if (roleLower.includes("director general") || roleLower === "dg") {
    borderColor = "border-[#1e293b] shadow-[0_4px_12px_rgba(30,41,59,0.08)]";
    dotColor = "bg-[#1e293b]";
    avatarBg = "bg-[#1e293b]/10 text-[#1e293b]";
  } else if (roleLower.includes("technical assistant") || roleLower.includes("technical adviser")) {
    borderColor = "border-[#f97316] shadow-[0_4px_12px_rgba(249,115,22,0.08)]";
    dotColor = "bg-[#f97316]";
    avatarBg = "bg-[#f97316]/10 text-[#f97316]";
  } else if (roleLower.includes("accounts") || roleLower.includes("accountant")) {
    borderColor = "border-[#22c55e] shadow-[0_4px_12px_rgba(34,197,94,0.08)]";
    dotColor = "bg-[#22c55e]";
    avatarBg = "bg-[#22c55e]/10 text-[#22c55e]";
  }

  const initials =
    node.name && node.name !== "Unassigned"
      ? node.name
          .split(" ")
          .map((n: string) => n[0])
          .slice(0, 2)
          .join("")
      : "U";

  return (
    <div
      className={`relative bg-white border-2 rounded-2xl p-4 flex items-center gap-4 min-w-[270px] group transition-all duration-300 ${borderColor}`}
    >
      {/* React Flow Handles */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2 !h-2 !bg-slate-300 border-none !top-[-1px]"
      />

      {/* Avatar Container */}
      <div
        className={`size-11 rounded-full flex items-center justify-center font-bold text-sm border shrink-0 ${avatarBg}`}
      >
        {initials}
      </div>

      {/* Node Text Information */}
      <div className="flex-1 min-w-0 text-left">
        <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
          NEW POSITION
        </div>
        <div className="text-sm font-extrabold text-slate-900 truncate leading-snug">
          {node.name || "Unassigned"}
        </div>
        <div className="text-xs font-semibold text-slate-500 truncate leading-relaxed">
          {node.role || "General"}
        </div>
      </div>

      {/* Floating Action Menu (Hover overlay) for admins */}
      {canManage && (
        <div className="absolute -top-3 right-4 hidden group-hover:flex items-center gap-1 bg-white border border-slate-200 rounded-full px-2 py-1 shadow-md z-50 animate-in fade-in zoom-in-95 duration-150">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAddChild(node.id);
            }}
            className="hover:bg-slate-50 p-1 rounded-full text-emerald-600 transition-colors"
            title="Add subordinate position"
          >
            <Plus className="size-3.5" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(node);
            }}
            className="hover:bg-slate-50 p-1 rounded-full text-blue-600 transition-colors"
            title="Edit position"
          >
            <Pencil className="size-3.5" />
          </button>
          {node.parentId && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(node.id);
              }}
              className="hover:bg-slate-50 p-1 rounded-full text-rose-600 transition-colors"
              title="Delete position"
            >
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Target Dot visualizer for UI completeness matching the screenshot handles */}
      <div
        className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full border border-white ${dotColor}`}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-2 !h-2 !bg-slate-300 border-none !bottom-[-1px]"
      />
    </div>
  );
}

function OrganogramPage() {
  const { user } = useAuth();
  const [staff] = useCollection("staff");

  // Authorization check
  const canManage = user?.role === "super_admin" || user?.role === "admin" || user?.role === "ict";

  // State Management for OrgNodes
  const [nodes, setNodes] = useState<OrgNode[]>(SEED);
  const [reactFlowNodes, setReactFlowNodes, onNodesChange] = useNodesState<any>([]);
  const [reactFlowEdges, setReactFlowEdges, onEdgesChange] = useEdgesState<any>([]);

  // Lock Canvas state controls
  const [isLocked, setIsLocked] = useState(false);

  // Dialog State Triggers
  const [editing, setEditing] = useState<OrgNode | null>(null);
  const [adding, setAdding] = useState<{ parentId: string | null } | null>(null);

  // Loading initial data
  const [appNodes, setAppNodes] = useCollection("organogramNodes");

  useEffect(() => {
    if (appNodes && appNodes.length > 0) {
      setNodes(appNodes);
    }
  }, [appNodes]);

  // Sync state array to React Flow nodes/edges layout format
  useEffect(() => {
    const { flowNodes, flowEdges } = calculateTreeLayout(nodes);

    // Inject event handlers into custom nodes data
    const interactiveNodes = flowNodes.map((n) => ({
      ...n,
      data: {
        ...n.data,
        canManage,
        onEdit: (node: OrgNode) => setEditing(node),
        onDelete: (id: string) => deleteNode(id),
        onAddChild: (parentId: string) => setAdding({ parentId }),
      },
    }));

    setReactFlowNodes(interactiveNodes);
    setReactFlowEdges(flowEdges);
  }, [nodes, canManage]);

  // Persists node data
  const handleSaveStructure = () => {
    setAppNodes(nodes);
    toast.success("Organizational hierarchy structure saved successfully!");
  };

  // Node editing handler
  const saveNodeChanges = (data: Partial<OrgNode>) => {
    if (editing) {
      const updated = nodes.map((n) => (n.id === editing.id ? { ...n, ...data } : n));
      setNodes(updated);
      toast.success("Position details updated");
      setEditing(null);
    } else if (adding) {
      const newNode: OrgNode = {
        id: `n_${Date.now()}`,
        name: data.name || "Unassigned",
        role: data.role || "General",
        department: data.department || "General",
        parentId: adding.parentId,
      };
      setNodes([...nodes, newNode]);
      toast.success("New position added");
      setAdding(null);
    }
  };

  // Node delete handler recursively deleting child hierarchies
  const deleteNode = (id: string) => {
    const toDelete = new Set([id]);
    let queueExpanded = true;
    while (queueExpanded) {
      queueExpanded = false;
      nodes.forEach((n) => {
        if (n.parentId && toDelete.has(n.parentId) && !toDelete.has(n.id)) {
          toDelete.add(n.id);
          queueExpanded = true;
        }
      });
    }
    const remaining = nodes.filter((n) => !toDelete.has(n.id));
    setNodes(remaining);
    toast.success("Position and its child reporting tree removed");
  };

  // Node type registration mapping for canvas
  const nodeTypes = useMemo(() => ({ orgNode: CustomOrgNode }), []);

  return (
    <AppShell title="Organogram">
      {/* Title & Actions Header section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <NetIcon className="size-5 text-navy" />
            ORGANIZATIONAL HIERARCHY
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Visual structure of GDU leadership and reporting lines.
          </p>
        </div>

        {/* Global Control Actions */}
        {canManage && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setAdding({ parentId: null })}
              className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 h-9 font-semibold text-xs shadow-sm rounded-xl px-4"
            >
              <Plus className="size-4 mr-1.5" />
              Add Position
            </Button>
            <Button
              onClick={handleSaveStructure}
              className="gradient-navy text-white hover:opacity-90 h-9 font-semibold text-xs shadow-sm rounded-xl px-4 flex items-center gap-1.5"
            >
              <Save className="size-4" />
              Save Structure
            </Button>
          </div>
        )}
      </div>

      {/* Main Canvas Workspace Container */}
      <Card className="relative w-full h-[650px] border border-slate-100 rounded-3xl overflow-hidden shadow-[var(--shadow-elegant)] bg-white">
        <ReactFlow
          nodes={reactFlowNodes}
          edges={reactFlowEdges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          fitView
          nodesDraggable={!isLocked}
          nodesConnectable={false}
          className="bg-slate-50/20"
        >
          {/* Background Grid Pattern */}
          <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="#cbd5e1" />

          {/* Dotted legend widget overlay - top right */}
          <Panel
            position="top-right"
            className="bg-white/95 backdrop-blur-md border border-slate-100 rounded-2xl p-4 shadow-lg text-[10px] font-bold text-slate-600 space-y-2.5 min-w-[170px] select-none"
          >
            <div className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full bg-[#1e293b] border-2 border-white ring-1 ring-slate-900/10" />
              DIRECTOR GENERAL
            </div>
            <div className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full bg-[#f97316] border-2 border-white ring-1 ring-orange-500/10" />
              TECHNICAL ADVISER
            </div>
            <div className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full bg-[#22c55e] border-2 border-white ring-1 ring-emerald-500/10" />
              ACCOUNTS
            </div>
          </Panel>

          {/* Interactive lock toggle controls */}
          <Panel
            position="bottom-left"
            className="bg-white border border-slate-100 rounded-xl shadow-md p-1.5 flex gap-1 items-center"
          >
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-lg text-slate-500 hover:text-slate-900"
              onClick={() => setIsLocked(!isLocked)}
              title={isLocked ? "Unlock nodes dragging" : "Lock nodes position"}
            >
              {isLocked ? <Lock className="size-4" /> : <Unlock className="size-4" />}
            </Button>
          </Panel>

          {/* React Flow Controls Overlay */}
          <Controls className="!bg-white !border !border-slate-100 !shadow-lg !rounded-xl overflow-hidden" />

          {/* React Flow Minimap Overlay */}
          <MiniMap
            zoomable
            pannable
            className="!border !border-slate-100 !shadow-lg !rounded-xl !overflow-hidden !bg-white"
            style={{ height: 80, width: 120 }}
          />
        </ReactFlow>
      </Card>

      {/* Position Form Dialog Manager (Adding / Editing) */}
      <Dialog
        open={!!editing || !!adding}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
            setAdding(null);
          }
        }}
      >
        <DialogContent className="max-w-md bg-white rounded-3xl p-6 border-slate-100 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight">
              {editing ? "Edit Position Details" : "Create New Position"}
            </DialogTitle>
          </DialogHeader>
          <NodeForm
            initial={editing ?? undefined}
            staffOptions={staff}
            onSubmit={saveNodeChanges}
            onCancel={() => {
              setEditing(null);
              setAdding(null);
            }}
          />
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

// Dialog Node Customization Form Component
function NodeForm({
  initial,
  staffOptions,
  onSubmit,
  onCancel,
}: {
  initial?: OrgNode;
  staffOptions: any[];
  onSubmit: (d: Partial<OrgNode>) => void;
  onCancel: () => void;
}) {
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [name, setName] = useState(initial?.name ?? "Unassigned");
  const [role, setRole] = useState(initial?.role ?? "General");
  const [department, setDepartment] = useState(initial?.department ?? "General");

  // Handle staff selection and populate details automatically
  const handleSelectStaff = (val: string) => {
    setSelectedStaffId(val);
    if (val === "custom") {
      setName("Unassigned");
      setRole("General");
    } else {
      const selected = staffOptions.find((s) => s.staffId === val);
      if (selected) {
        setName(selected.fullName);
        setRole(selected.position || "General");
        setDepartment(selected.department || "General");
      }
    }
  };

  return (
    <div className="space-y-4 pt-2">
      {/* Quick Staff Selection Selector */}
      <div className="space-y-1.5">
        <Label className="text-xs font-bold text-slate-700">Assign Staff Member</Label>
        <Select value={selectedStaffId} onValueChange={handleSelectStaff}>
          <SelectTrigger className="w-full h-10 rounded-xl border-slate-200">
            <SelectValue placeholder="Select staff member to assign..." />
          </SelectTrigger>
          <SelectContent className="bg-white border border-slate-200 rounded-xl max-h-56">
            <SelectItem value="custom">-- Custom / Unassigned Position --</SelectItem>
            {staffOptions.map((s) => (
              <SelectItem key={s.id} value={s.staffId}>
                {s.fullName} ({s.position || "Staff"})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-3 pt-1 border-t border-slate-100">
        {/* Full Name Override */}
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Display Name</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Director General, or Staff Name"
            className="h-10 rounded-xl border-slate-200"
          />
        </div>

        {/* Position Title Override */}
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Position / Role Title</Label>
          <Input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="e.g. Director General, Accounts Officer"
            className="h-10 rounded-xl border-slate-200"
          />
        </div>

        {/* Department field */}
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-slate-700">Department Name</Label>
          <Input
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="e.g. Administration, Accounts"
            className="h-10 rounded-xl border-slate-200"
          />
        </div>
      </div>

      <DialogFooter className="gap-2 pt-2">
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          className="rounded-xl h-10 font-semibold text-xs border border-slate-200"
        >
          Cancel
        </Button>
        <Button
          type="button"
          onClick={() => onSubmit({ name, role, department })}
          className="gradient-navy text-white hover:opacity-90 rounded-xl h-10 font-semibold text-xs px-5"
        >
          Save Position
        </Button>
      </DialogFooter>
    </div>
  );
}
