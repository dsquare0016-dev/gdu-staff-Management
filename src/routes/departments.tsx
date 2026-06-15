import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, uid } from "@/lib/store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Building2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/departments")({ component: DepartmentsPage });

function DepartmentsPage() {
  const [depts, setDepts] = useCollection("departments");
  const [name, setName] = useState("");

  const add = () => {
    if (!name) return;
    setDepts([{ id: uid(), name, head: "—", description: "", staffCount: 0, status: "Active" }, ...depts]);
    setName(""); toast.success("Department added");
  };

  return (
    <AppShell title="Departments">
      <Card className="p-4 mb-4 flex gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New department name" />
        <Button onClick={add} className="bg-navy text-navy-foreground hover:bg-navy/90"><Plus className="size-4 mr-2" />Add</Button>
      </Card>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {depts.map((d) => (
          <Card key={d.id} className="p-5 hover:shadow-lg transition">
            <div className="flex items-start gap-3">
              <div className="size-12 rounded-xl gradient-navy text-navy-foreground flex items-center justify-center"><Building2 className="size-5" /></div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{d.name}</div>
                <div className="text-xs text-muted-foreground mt-0.5">Head: {d.head}</div>
                <p className="text-xs mt-2 text-muted-foreground line-clamp-2">{d.description}</p>
              </div>
              <Badge variant="outline" className={d.status === "Active" ? "border-emerald-500/40 text-emerald-700" : ""}>{d.status}</Badge>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm">
              <div className="text-muted-foreground">Staff</div>
              <div className="font-bold text-lg text-navy">{d.staffCount}</div>
            </div>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
