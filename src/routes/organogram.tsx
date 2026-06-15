import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { DEMO_USERS, DEPARTMENTS } from "@/lib/mock/seed";

export const Route = createFileRoute("/organogram")({ component: OrganogramPage });

function Node({ name, role, dept, accent }: { name: string; role: string; dept?: string; accent?: boolean }) {
  return (
    <Card className={`px-4 py-3 text-center min-w-44 ${accent ? "gradient-navy text-navy-foreground border-0 shadow-[var(--shadow-elegant)]" : "bg-card"}`}>
      <div className={`size-12 rounded-full mx-auto mb-2 flex items-center justify-center font-semibold ${accent ? "bg-gold text-navy" : "gradient-navy text-navy-foreground"}`}>
        {name.split(" ").map(n => n[0]).slice(0, 2).join("")}
      </div>
      <div className="font-semibold text-sm">{name}</div>
      <div className={`text-[11px] ${accent ? "text-gold" : "text-muted-foreground"}`}>{role}</div>
      {dept && <div className="text-[10px] mt-0.5 opacity-70">{dept}</div>}
    </Card>
  );
}

function OrganogramPage() {
  const dg = DEMO_USERS.find((u) => u.role === "dg")!;
  const ta = DEMO_USERS.find((u) => u.role === "technical_assistant")!;
  return (
    <AppShell title="Organogram">
      <Card className="p-8 overflow-x-auto">
        <div className="flex justify-center"><Node name={dg.name} role="Director General" accent /></div>
        <div className="h-8 flex justify-center"><div className="w-px bg-border" /></div>
        <div className="flex justify-center"><Node name={ta.name} role="Technical Assistant" /></div>
        <div className="h-8 flex justify-center"><div className="w-px bg-border" /></div>
        <div className="flex flex-wrap gap-4 justify-center">
          {DEPARTMENTS.slice(0, 9).map((d) => <Node key={d.id} name={d.head} role="Dept. Head" dept={d.name} />)}
        </div>
      </Card>
    </AppShell>
  );
}
