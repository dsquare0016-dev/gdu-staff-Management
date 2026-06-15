import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection } from "@/lib/store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileDown } from "lucide-react";
import { toast } from "sonner";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend, LineChart, Line } from "recharts";
import { DEPARTMENTS } from "@/lib/mock/seed";

export const Route = createFileRoute("/reports")({ component: ReportsPage });

function ReportsPage() {
  const [staff] = useCollection("staff");
  const [allowances] = useCollection("allowances");
  const [tickets] = useCollection("tickets");

  const byDept = DEPARTMENTS.map((d) => ({ name: d.name.split(" ")[0], count: staff.filter((s) => s.department === d.name).length }));
  const allowStatus = ["Pending","Approved","Paid","Declined"].map((s) => ({ name: s, value: allowances.filter((a) => a.status === s).length }));
  const ticketsTrend = Array.from({ length: 7 }).map((_, i) => ({ d: `D${i+1}`, tickets: 1 + Math.round(Math.random()*5) }));
  const COLORS = ["#1f2a55","#d4af37","#10b981","#ef4444"];

  return (
    <AppShell title="Reports & Analytics">
      <div className="flex justify-end mb-3 gap-2">
        <Button variant="outline" onClick={() => toast.info("PDF (demo)")}><FileDown className="size-4 mr-2" />PDF</Button>
        <Button variant="outline" onClick={() => toast.info("Excel (demo)")}><FileDown className="size-4 mr-2" />Excel</Button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5"><h3 className="font-semibold mb-3">Staff by department</h3>
          <div className="h-64"><ResponsiveContainer><BarChart data={byDept}><CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="name" fontSize={10} /><YAxis fontSize={11} /><Tooltip /><Bar dataKey="count" fill="#1f2a55" radius={[6,6,0,0]} /></BarChart></ResponsiveContainer></div>
        </Card>
        <Card className="p-5"><h3 className="font-semibold mb-3">Allowance status</h3>
          <div className="h-64"><ResponsiveContainer><PieChart><Pie data={allowStatus} dataKey="value" nameKey="name" innerRadius={40} outerRadius={80}>{allowStatus.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}</Pie><Tooltip /><Legend wrapperStyle={{fontSize:11}} /></PieChart></ResponsiveContainer></div>
        </Card>
        <Card className="p-5 lg:col-span-2"><h3 className="font-semibold mb-3">Helpdesk weekly trend ({tickets.length} total)</h3>
          <div className="h-56"><ResponsiveContainer><LineChart data={ticketsTrend}><CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="d" fontSize={11} /><YAxis fontSize={11} /><Tooltip /><Line type="monotone" dataKey="tickets" stroke="#d4af37" strokeWidth={3} dot={{r:4,fill:"#1f2a55"}} /></LineChart></ResponsiveContainer></div>
        </Card>
      </div>
    </AppShell>
  );
}
