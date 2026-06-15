import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, uid } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Search, Plus, FileDown, Eye, UserMinus, Pencil, QrCode, Trash2 } from "lucide-react";
import { DEPARTMENTS, ROLES_LIST } from "@/lib/mock/seed";
import { toast } from "sonner";
import type { Staff, Role } from "@/lib/types";

export const Route = createFileRoute("/staff")({ component: StaffPage });

// Roles who can see the FULL staff list and view detailed records.
const FULL_ACCESS = ["super_admin", "admin", "dg", "ict", "technical_assistant"] as const;
// Roles who can add, edit, or toggle staff status.
const CAN_EDIT_STAFF = ["super_admin", "ict", "dg", "technical_assistant"] as const;
// Roles who can reassign roles / permissions.
const CAN_REASSIGN_ROLES = ["super_admin", "ict", "dg", "technical_assistant"] as const;

function StaffPage() {
  const { user } = useAuth();
  const [staff, setStaff] = useCollection("staff");
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("all");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [viewing, setViewing] = useState<Staff | null>(null);
  const [editing, setEditing] = useState<Staff | null>(null);
  const [adding, setAdding] = useState(false);

  const hasFullAccess = user ? FULL_ACCESS.includes(user.role as any) : false;
  const canEditStaff = user ? CAN_EDIT_STAFF.includes(user.role as any) : false;
  const canReassignRoles = user ? CAN_REASSIGN_ROLES.includes(user.role as any) : false;

  // Non-privileged users only see their own record.
  const scoped = user ? (hasFullAccess ? staff : staff.filter((s) => s.staffId === user.staffId)) : [];

  const filtered = useMemo(() => scoped.filter((s) =>
    (q === "" || s.fullName.toLowerCase().includes(q.toLowerCase()) || s.staffId.toLowerCase().includes(q.toLowerCase())) &&
    (dept === "all" || s.department === dept) &&
    (role === "all" || s.role === role) &&
    (status === "all" || s.status === status)
  ), [scoped, q, dept, role, status]);

  if (!user) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  }

  const addStaff = (data: Partial<Staff>) => {
    const newS: Staff = {
      id: uid(),
      staffId: `GDU${String(staff.length + 1).padStart(3, "0")}`,
      fullName: data.fullName || "New Staff",
      email: data.email || "new@gdu.gov.ng",
      phone: data.phone || "",
      rank: data.rank || "Officer II",
      gradeLevel: data.gradeLevel || "GL 8",
      step: data.step || "Step 1",
      department: data.department || "Administration",
      position: data.position || "Officer",
      role: (data.role as Role) || "staff",
      employmentDate: new Date().toISOString().slice(0, 10),
      qualification: data.qualification || "B.Sc",
      gender: (data.gender as any) || "Male",
      dob: data.dob || "1990-01-01",
      state: data.state || "Kogi",
      lga: data.lga || "Lokoja",
      address: data.address || "",
      nextOfKin: data.nextOfKin || "",
      accountName: data.accountName || "",
      bankName: data.bankName || "",
      accountNumber: data.accountNumber || "",
      status: "Active",
    };
    setStaff([newS, ...staff]);
    toast.success("Staff added");
    setAdding(false);
  };

  const toggleStatus = (s: Staff) => {
    setStaff(staff.map((x) => x.id === s.id ? { ...x, status: x.status === "Active" ? "Inactive" : "Active" } : x));
    toast.success(`${s.fullName} ${s.status === "Active" ? "deactivated" : "activated"}`);
  };

  const saveEdit = (data: Partial<Staff>) => {
    if (!editing) return;
    setStaff(staff.map((x) => x.id === editing.id ? { ...x, ...data } as Staff : x));
    toast.success("Staff updated");
    setEditing(null);
  };

  const deleteStaff = (s: Staff) => {
    if (!confirm(`Delete ${s.fullName}? This cannot be undone.`)) return;
    setStaff(staff.filter((x) => x.id !== s.id));
    toast.success("Staff deleted");
  };

  return (
    <AppShell title={hasFullAccess ? "Staff Management" : "My Staff Record"}>
      {!hasFullAccess && (
        <Card className="p-3 mb-4 text-xs text-muted-foreground bg-muted/30">
          You can only view your own staff record. Contact Admin or ICT for changes.
        </Card>
      )}
      {hasFullAccess && (
        <Card className="p-4 mb-4">
          <div className="flex flex-col lg:flex-row gap-2 lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or staff ID…" className="pl-9" />
            </div>
            <Select value={dept} onValueChange={setDept}><SelectTrigger className="w-48"><SelectValue placeholder="Department" /></SelectTrigger>
              <SelectContent><SelectItem value="all">All Departments</SelectItem>{DEPARTMENTS.map((d) => <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={role} onValueChange={setRole}><SelectTrigger className="w-40"><SelectValue placeholder="Role" /></SelectTrigger>
              <SelectContent><SelectItem value="all">All Roles</SelectItem>{ROLES_LIST.map((r) => <SelectItem key={r.role} value={r.role}>{r.label}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={status} onValueChange={setStatus}><SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All Status</SelectItem><SelectItem value="Active">Active</SelectItem><SelectItem value="Inactive">Inactive</SelectItem></SelectContent>
            </Select>
            <Button variant="outline" onClick={() => toast.info("PDF export (demo)")}><FileDown className="size-4 mr-2" />PDF</Button>
            <Button variant="outline" onClick={() => toast.info("Excel export (demo)")}><FileDown className="size-4 mr-2" />Excel</Button>
            {canEditStaff && (
              <Dialog open={adding} onOpenChange={setAdding}>
                <DialogTrigger asChild><Button className="bg-navy text-navy-foreground hover:bg-navy/90"><Plus className="size-4 mr-2" />Add Staff</Button></DialogTrigger>
                <AddStaffDialog onSubmit={addStaff} canReassignRoles={canReassignRoles} />
              </Dialog>
            )}
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
              <tr><th className="text-left p-3">Staff</th><th className="text-left p-3">Staff ID</th><th className="text-left p-3">Department</th><th className="text-left p-3">Grade</th><th className="text-left p-3">Role</th><th className="text-left p-3">Status</th><th className="text-right p-3">Actions</th></tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-t hover:bg-muted/30">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <div className="size-9 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-xs font-semibold">
                        {s.fullName.split(" ").map(n => n[0]).slice(0, 2).join("")}
                      </div>
                      <div><div className="font-medium">{s.fullName}</div><div className="text-xs text-muted-foreground">{s.email}</div></div>
                    </div>
                  </td>
                  <td className="p-3 font-mono text-xs">{s.staffId}</td>
                  <td className="p-3">{s.department}</td>
                  <td className="p-3">{s.gradeLevel} · {s.step}</td>
                  <td className="p-3"><Badge variant="outline">{ROLES_LIST.find(r => r.role === s.role)?.label ?? s.role}</Badge></td>
                  <td className="p-3"><Badge className={s.status === "Active" ? "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20" : "bg-rose-500/15 text-rose-700"}>{s.status}</Badge></td>
                  <td className="p-3 text-right">
                    <Button variant="ghost" size="icon" onClick={() => setViewing(s)} title="View"><Eye className="size-4" /></Button>
                    {canEditStaff && <Button variant="ghost" size="icon" onClick={() => setEditing(s)} title="Edit"><Pencil className="size-4" /></Button>}
                    {canEditStaff && <Button variant="ghost" size="icon" onClick={() => toggleStatus(s)} title="Toggle status"><UserMinus className="size-4" /></Button>}
                    {canEditStaff && user!.role === "super_admin" && <Button variant="ghost" size="icon" onClick={() => deleteStaff(s)} title="Delete"><Trash2 className="size-4 text-rose-600" /></Button>}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No staff match the filters.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={!!viewing} onOpenChange={() => setViewing(null)}>
        <DialogContent className="max-w-2xl">
          {viewing && (
            <>
              <DialogHeader><DialogTitle>Staff Profile</DialogTitle></DialogHeader>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-4 col-span-1 text-center">
                  <div className="size-24 mx-auto rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-2xl font-bold">
                    {viewing.fullName.split(" ").map(n => n[0]).slice(0, 2).join("")}
                  </div>
                  <div className="mt-3 font-semibold">{viewing.fullName}</div>
                  <div className="text-xs text-muted-foreground">{viewing.position}</div>
                  <div className="mt-3 p-2 bg-muted rounded flex items-center justify-center gap-2 text-xs">
                    <QrCode className="size-4" /> {viewing.staffId}
                  </div>
                </Card>
                <Card className="p-4 col-span-2 grid grid-cols-2 gap-3 text-sm">
                  {Object.entries({
                    Email: viewing.email, Phone: viewing.phone, Department: viewing.department,
                    Rank: viewing.rank, Grade: `${viewing.gradeLevel} · ${viewing.step}`,
                    Employed: viewing.employmentDate, Qualification: viewing.qualification,
                    Gender: viewing.gender, DOB: viewing.dob, State: viewing.state,
                    LGA: viewing.lga, "Next of Kin": viewing.nextOfKin,
                    "Account Name": viewing.accountName, Bank: viewing.bankName,
                    "Account No.": viewing.accountNumber,
                  }).map(([k, v]) => (
                    <div key={k}><div className="text-[10px] uppercase tracking-wider text-muted-foreground">{k}</div><div className="font-medium">{v || "—"}</div></div>
                  ))}
                </Card>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <StaffFormDialog title="Edit staff" initial={editing} onSubmit={saveEdit} submitLabel="Save changes" canReassignRoles={canReassignRoles} />}
      </Dialog>
    </AppShell>
  );
}

function StaffFormDialog({ title, initial, onSubmit, submitLabel, canReassignRoles = false }: { title: string; initial?: Partial<Staff>; onSubmit: (d: Partial<Staff>) => void; submitLabel: string; canReassignRoles?: boolean }) {
  const [data, setData] = useState<Partial<Staff>>(initial ?? {});
  return (
    <DialogContent className="max-w-xl">
      <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
      <div className="grid grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto pr-1">
        {[
          ["fullName","Full name"],["email","Email"],["phone","Phone"],["position","Position"],
          ["rank","Rank"],["gradeLevel","Grade level"],["step","Step"],["qualification","Qualification"],
          ["state","State"],["lga","LGA"],["nextOfKin","Next of kin"],["dob","Date of birth"],
          ["accountName","Account name"],["bankName","Bank"],["accountNumber","Account number"],
        ].map(([k, label]) => (
          <div key={k}><Label className="text-xs">{label}</Label><Input value={(data as any)[k] ?? ""} onChange={(e) => setData({ ...data, [k]: e.target.value })} /></div>
        ))}
        <div className="col-span-2"><Label className="text-xs">Department</Label>
          <Select value={data.department} onValueChange={(v) => setData({ ...data, department: v })}>
            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="col-span-2">
          <Label className="text-xs">Role {!canReassignRoles && <span className="text-muted-foreground">(only Super Admin / ICT / DG / TA can reassign)</span>}</Label>
          <Select value={data.role} onValueChange={(v) => setData({ ...data, role: v as Role })} disabled={!canReassignRoles}>
            <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
            <SelectContent>{ROLES_LIST.map((r) => <SelectItem key={r.role} value={r.role}>{r.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      <DialogFooter><Button onClick={() => onSubmit(data)} className="bg-navy text-navy-foreground">{submitLabel}</Button></DialogFooter>
    </DialogContent>
  );
}

function AddStaffDialog({ onSubmit, canReassignRoles }: { onSubmit: (d: Partial<Staff>) => void; canReassignRoles: boolean }) {
  return <StaffFormDialog title="Add new staff" onSubmit={onSubmit} submitLabel="Add staff" canReassignRoles={canReassignRoles} />;
}
