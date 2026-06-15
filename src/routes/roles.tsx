import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { ROLES_LIST, PERMISSIONS, PERMISSION_MATRIX } from "@/lib/mock/seed";
import { Card } from "@/components/ui/card";
import { Check, X, Shield } from "lucide-react";

export const Route = createFileRoute("/roles")({ component: RolesPage });

function RolesPage() {
  return (
    <AppShell title="Roles & Permissions">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {ROLES_LIST.map((r) => (
          <Card key={r.role} className="p-4">
            <div className="flex items-center gap-2"><div className="size-9 rounded-lg gradient-gold flex items-center justify-center text-navy"><Shield className="size-4" /></div>
              <div className="font-semibold text-sm">{r.label}</div></div>
            <p className="text-xs text-muted-foreground mt-2">{r.description}</p>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 border-b"><h3 className="font-semibold">Permissions matrix</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50"><tr><th className="text-left p-3 text-xs uppercase text-muted-foreground">Permission</th>
              {ROLES_LIST.map((r) => <th key={r.role} className="p-2 text-[10px] uppercase text-muted-foreground">{r.label}</th>)}
            </tr></thead>
            <tbody>
              {PERMISSIONS.map((p) => (
                <tr key={p} className="border-t">
                  <td className="p-3 font-mono text-xs">{p}</td>
                  {ROLES_LIST.map((r) => (
                    <td key={r.role} className="p-2 text-center">
                      {PERMISSION_MATRIX[r.role].includes(p) ? <Check className="size-4 mx-auto text-emerald-600" /> : <X className="size-4 mx-auto text-muted-foreground/40" />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  );
}
