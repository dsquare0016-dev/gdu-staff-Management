import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useCollection } from "@/lib/store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, QrCode, ShieldCheck, ShieldAlert, ArrowLeft } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";

export const Route = createFileRoute("/verify")({
  head: () => ({
    meta: [
      { title: "Public Staff Verification — GDU Kogi" },
      {
        name: "description",
        content: "Verify the identity of any GDU staff member using their Staff ID.",
      },
    ],
  }),
  component: VerifyPage,
});

function VerifyPage() {
  const { user } = useAuth();
  const [staff] = useCollection("staff");
  const [id, setId] = useState("");
  const [result, setResult] = useState<any>(null);
  const [searched, setSearched] = useState(false);

  const search = () => {
    setSearched(true);
    const found = staff.find((s) => s.staffId.toLowerCase() === id.toLowerCase());

    const hasFullAccess = ["super_admin", "admin", "dg", "ict", "technical_assistant"].includes(
      user?.role || "",
    );
    if (user && !hasFullAccess) {
      if (found && found.staffId.toLowerCase() !== user.staffId.toLowerCase()) {
        toast.error("You are only permitted to verify your own record.");
        setResult(null);
        return;
      }
    }
    setResult(found ?? null);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="gradient-navy text-navy-foreground p-6">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <div className="size-10 rounded-xl gradient-gold text-navy flex items-center justify-center font-bold">
            G
          </div>
          <div>
            <div className="font-semibold">GDU Kogi State</div>
            <div className="text-[10px] uppercase tracking-widest text-gold">
              Public staff verification
            </div>
          </div>
          <Link
            to="/"
            className="ml-auto text-xs flex items-center gap-1 opacity-80 hover:opacity-100"
          >
            <ArrowLeft className="size-3" />
            Back to portal
          </Link>
        </div>
      </div>

      <div className="max-w-3xl mx-auto p-6">
        <Card className="p-6">
          <h1 className="text-2xl font-bold font-display">Verify GDU staff</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Enter a Staff ID (e.g. GDU001) to confirm authenticity.
          </p>
          <div className="mt-5 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="Staff ID"
                className="pl-9"
              />
            </div>
            <Button onClick={search} className="bg-navy text-navy-foreground">
              Verify
            </Button>
          </div>

          {searched && result && (
            <Card className="mt-5 p-5 bg-emerald-50 border-emerald-200">
              <div className="flex items-center gap-2 text-emerald-700">
                <ShieldCheck className="size-5" />
                <span className="font-semibold">Verified GDU staff</span>
              </div>
              <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-[10px] uppercase text-muted-foreground">Name</div>
                  <div className="font-medium">{result.fullName}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-muted-foreground">Staff ID</div>
                  <div className="font-mono">{result.staffId}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-muted-foreground">Department</div>
                  <div>{result.department}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-muted-foreground">Position</div>
                  <div>{result.position}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-muted-foreground">Status</div>
                  <Badge className="bg-emerald-500/15 text-emerald-700">{result.status}</Badge>
                </div>
              </div>
              <div className="mt-4 inline-flex items-center gap-2 p-3 bg-white rounded-lg border">
                <QrCode className="size-10" />
                <div className="text-xs">
                  <div className="font-medium">Verification QR</div>
                  <div className="text-muted-foreground">{result.staffId}</div>
                </div>
              </div>
            </Card>
          )}
          {searched && !result && (
            <Card className="mt-5 p-5 bg-rose-50 border-rose-200">
              <div className="flex items-center gap-2 text-rose-700">
                <ShieldAlert className="size-5" />
                <span className="font-semibold">
                  {user &&
                  !["super_admin", "admin", "dg", "ict", "technical_assistant"].includes(
                    user.role,
                  ) &&
                  id.toLowerCase() !== user.staffId.toLowerCase()
                    ? "Verification Restricted"
                    : "No staff record found"}
                </span>
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                {user &&
                !["super_admin", "admin", "dg", "ict", "technical_assistant"].includes(user.role) &&
                id.toLowerCase() !== user.staffId.toLowerCase()
                  ? "Standard staff roles are only permitted to verify their own staff record. Administrative access is required to verify others."
                  : "The Staff ID you entered is not on the GDU active roll."}
              </p>
            </Card>
          )}
        </Card>
      </div>
    </div>
  );
}
