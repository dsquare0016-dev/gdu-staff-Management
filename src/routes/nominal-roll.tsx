import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection } from "@/lib/store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FileDown } from "lucide-react";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { Loader } from "@/components/Loader";

export const Route = createFileRoute("/nominal-roll")({ component: NominalRollPage });

function NominalRollPage() {
  const { user } = useAuth();
  const [staff, _, loadingStaff, errorStaff] = useCollection("staff");
  const [departmentsCollection, __, loadingDepts, errorDepts] = useCollection("departments");
  const [dept, setDept] = useState("all");
  const [grade, setGrade] = useState("all");

  const grades = useMemo(() => Array.from(new Set(staff.map((s) => s.gradeLevel))).sort(), [staff]);

  const list = useMemo(
    () =>
      staff.filter(
        (s) =>
          (dept === "all" || s.department === dept) && (grade === "all" || s.gradeLevel === grade),
      ),
    [staff, dept, grade],
  );

  const loading = loadingStaff || loadingDepts;
  const error = errorStaff || errorDepts;

  if (!user || loading) {
    return <Loader />;
  }

  if (error) {
    return (
      <AppShell title="Nominal Roll">
        <div className="p-4 text-red-600 bg-red-100 rounded">
          Failed to load nominal roll: {error}
        </div>
      </AppShell>
    );
  }

  const isRestricted = ["staff", "adhoc"].includes(user.role);

  if (isRestricted) {
    return (
      <AppShell title="Nominal Roll">
        <Card className="p-6 text-center text-rose-600 bg-rose-50 border-rose-200">
          Access Denied. You do not have permissions to view the GDU Nominal Roll.
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell title="Nominal Roll">
      <Card className="p-4 mb-4 flex gap-2 flex-wrap">
        <Select value={dept} onValueChange={setDept}>
          <SelectTrigger className="w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Departments</SelectItem>
            {departmentsCollection.map((d: any) => (
              <SelectItem key={d.id} value={d.name}>
                {d.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={grade} onValueChange={setGrade}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Grades</SelectItem>
            {grades.map((g) => (
              <SelectItem key={g} value={g}>
                {g}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={() => toast.info("PDF (demo)")}>
            <FileDown className="size-4 mr-2" />
            PDF
          </Button>
          <Button variant="outline" onClick={() => toast.info("Excel (demo)")}>
            <FileDown className="size-4 mr-2" />
            Excel
          </Button>
          <Button variant="outline" onClick={() => toast.info("CSV (demo)")}>
            <FileDown className="size-4 mr-2" />
            CSV
          </Button>
        </div>
      </Card>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left p-3">#</th>
                <th className="text-left p-3">Staff ID</th>
                <th className="text-left p-3">Name</th>
                <th className="text-left p-3">Department</th>
                <th className="text-left p-3">Position</th>
                <th className="text-left p-3">Grade</th>
                <th className="text-left p-3">Date of Employment</th>
              </tr>
            </thead>
            <tbody>
              {list.map((s, i) => (
                <tr key={s.id} className="border-t">
                  <td className="p-3 text-muted-foreground">{i + 1}</td>
                  <td className="p-3 font-mono text-xs">{s.staffId}</td>
                  <td className="p-3 font-medium">{s.fullName}</td>
                  <td className="p-3">{s.department}</td>
                  <td className="p-3">{s.position}</td>
                  <td className="p-3">
                    {s.gradeLevel} · {s.step}
                  </td>
                  <td className="p-3">{s.employmentDate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  );
}
