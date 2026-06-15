import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, uid } from "@/lib/store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Upload, Download, File } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/documents")({ component: DocumentsPage });

function DocumentsPage() {
  const [docs, setDocs] = useCollection("documents");
  const [name, setName] = useState(""); const [category, setCategory] = useState("Policy");
  const upload = () => {
    if (!name) return;
    setDocs([{ id: uid(), name, category, owner: "You", uploadedAt: new Date().toISOString(), status: "Pending" }, ...docs]);
    setName(""); toast.success("Document uploaded (demo)");
  };
  return (
    <AppShell title="Documents">
      <Card className="p-4 mb-4 flex gap-2 flex-wrap">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Document name (e.g. Q2 Report.pdf)" className="flex-1 min-w-40" />
        <Select value={category} onValueChange={setCategory}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>{["Policy","Reports","Staff","Certificates"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
        <Button onClick={upload} className="bg-navy text-navy-foreground"><Upload className="size-4 mr-2" />Upload</Button>
      </Card>
      <Card className="overflow-hidden"><div className="overflow-x-auto"><table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr><th className="text-left p-3">Name</th><th className="text-left p-3">Category</th><th className="text-left p-3">Owner</th><th className="text-left p-3">Status</th><th className="text-right p-3">Actions</th></tr></thead>
        <tbody>{docs.map((d) => (
          <tr key={d.id} className="border-t"><td className="p-3 flex items-center gap-2"><File className="size-4 text-muted-foreground" />{d.name}</td>
            <td className="p-3"><Badge variant="outline">{d.category}</Badge></td><td className="p-3">{d.owner}</td>
            <td className="p-3"><Badge className={d.status === "Approved" ? "bg-emerald-500/15 text-emerald-700" : d.status === "Rejected" ? "bg-rose-500/15 text-rose-700" : "bg-gold/20 text-amber-800"}>{d.status}</Badge></td>
            <td className="p-3 text-right"><Button variant="ghost" size="sm" onClick={() => toast.info("Download (demo)")}><Download className="size-4 mr-1" />Download</Button></td>
          </tr>))}</tbody></table></div></Card>
    </AppShell>
  );
}
