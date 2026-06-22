import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection } from "@/lib/store";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader } from "@/components/Loader";

export const Route = createFileRoute("/audit-logs")({ component: AuditLogsPage });

function AuditLogsPage() {
  const [logs, , loading, error] = useCollection("auditLogs");

  if (loading) {
    return <Loader text="LOADING AUDIT LOGS..." />;
  }

  if (error) {
    return (
      <AppShell title="Audit Logs">
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-700 rounded-xl text-sm mb-4">
          <p className="font-semibold">Failed to retrieve audit logs</p>
          <p className="text-xs mt-1 text-rose-600">{error}</p>
        </div>
      </AppShell>
    );
  }
  return (
    <AppShell title="Audit Logs">
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left p-3">User</th>
                <th className="text-left p-3">Action</th>
                <th className="text-left p-3">Module</th>
                <th className="text-left p-3">Date/time</th>
                <th className="text-left p-3">Status</th>
                <th className="text-left p-3">IP</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-t">
                  <td className="p-3 font-medium">{l.user}</td>
                  <td className="p-3">{l.action}</td>
                  <td className="p-3">{l.module}</td>
                  <td className="p-3">{new Date(l.datetime).toLocaleString()}</td>
                  <td className="p-3">
                    <Badge
                      className={
                        l.status === "Success"
                          ? "bg-emerald-500/15 text-emerald-700"
                          : "bg-rose-500/15 text-rose-700"
                      }
                    >
                      {l.status}
                    </Badge>
                  </td>
                  <td className="p-3 font-mono text-xs">{l.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  );
}
