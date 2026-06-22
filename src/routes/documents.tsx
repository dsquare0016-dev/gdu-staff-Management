import { createFileRoute } from "@tanstack/react-router";
import insforgeClient from "@/lib/insforgeClient";
import { AppShell } from "@/components/AppShell";
import { useCollection, uid } from "@/lib/store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/lib/auth";
import {
  Upload,
  Download,
  File,
  Eye,
  Trash2,
  ShieldAlert,
  Lock,
  Users,
  Globe,
  Search,
} from "lucide-react";
import { useState } from "react";
import { Loader } from "@/components/Loader";
import { toast } from "sonner";

export const Route = createFileRoute("/documents")({ component: DocumentsPage });

function DocumentsPage() {
  const { user } = useAuth();
  const [docs, setDocs, loading, error] = useCollection("documents");
  const [staff] = useCollection("staff");

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Policy");
  const [accessControl, setAccessControl] = useState<"Only Me" | "Selected Users" | "All Users">(
    "All Users",
  );
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [searchStaff, setSearchStaff] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Modal States
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  // File picker handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("File exceeds maximum 5MB size limit.");
      e.target.value = "";
      return;
    }

    setSelectedFile(file);
    if (!name) {
      setName(file.name);
    }
  };

  const handleUpload = async () => {
    if (!name || !selectedFile) {
      toast.error("Please enter a document name or choose a file");
      return;
    }

    let publicUrl = "";

    if (selectedFile) {
      const ext = selectedFile.name.split(".").pop();
      const filePath = `documents/${uid()}.${ext}`;

      const { error: uploadError } = await insforgeClient.storage
        .from("attachments")
        .upload(filePath, selectedFile, { upsert: true });

      if (uploadError) {
        toast.error("Failed to upload file to storage.");
        return;
      }

      const { data } = insforgeClient.storage
        .from("attachments")
        .getPublicUrl(filePath);
        
      publicUrl = data?.publicUrl || "";
    }

    const newDoc = {
      id: uid(),
      name,
      category,
      owner: user?.name || "System",
      uploadedAt: new Date().toISOString(),
      status: "Approved" as "Pending" | "Approved" | "Rejected",
      accessControl,
      allowedUsers: accessControl === "Selected Users" ? selectedUsers : [],
      fileContent: publicUrl,
      fileSize: selectedFile?.size || 0,
      fileType: selectedFile?.type || "application/octet-stream",
    };

    setDocs([newDoc, ...docs]);
    setName("");
    setSelectedFile(null);
    setSelectedUsers([]);
    setAccessControl("All Users");
    setIsUploadOpen(false);
    toast.success("Document uploaded successfully!");
  };

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this document?")) {
      setDocs(docs.filter((d) => d.id !== id));
      toast.success("Document deleted");
    }
  };

  // Filter staff for sharing selection list
  const filteredStaff = staff.filter(
    (s) =>
      s.staffId !== user?.staffId &&
      (s.fullName.toLowerCase().includes(searchStaff.toLowerCase()) ||
        s.staffId.toLowerCase().includes(searchStaff.toLowerCase())),
  );

  const toggleSelectUser = (staffId: string) => {
    setSelectedUsers((prev) =>
      prev.includes(staffId) ? prev.filter((id) => id !== staffId) : [...prev, staffId],
    );
  };

  // Visibility Filter
  // Only show document if:
  // 1. Owner is the current user (owner matches user.name or is literally "You" or owner matches user.staffId)
  // 2. OR accessControl is "All Users"
  // 3. OR accessControl is "Selected Users" and current user's staffId is in allowedUsers
  const visibleDocs = docs.filter((d) => {
    if (d.owner === user?.name || d.owner === "You" || d.owner === user?.staffId) {
      return true;
    }
    if (d.accessControl === "All Users") {
      return true;
    }
    if (d.accessControl === "Selected Users" && d.allowedUsers?.includes(user?.staffId || "")) {
      return true;
    }
    return false;
  });

  if (!user) {
    return <Loader />;
  }

  if (loading) {
    return <Loader />;
  }

  if (error) {
    return (
      <div className="p-4 text-red-600 bg-red-100 rounded">Failed to load documents: {error}</div>
    );
  }

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const handleDownload = (doc: any) => {
    if (!doc.fileContent) {
      toast.info("No file content attached to this document.");
      return;
    }
    
    // For URL-based content
    if (doc.fileContent.startsWith("http")) {
      window.open(doc.fileContent, '_blank');
      return;
    }

    const link = document.createElement("a");
    link.href = doc.fileContent;
    link.download = doc.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <AppShell title="Documents & Shared Resources">
      <div className="flex justify-between items-center gap-4 mb-6">
        <p className="text-sm text-muted-foreground">
          Upload and share documents, guides, circulars, and certificates with selected staff
          members or the entire portal securely.
        </p>
        <Button
          onClick={() => setIsUploadOpen(true)}
          className="bg-navy text-navy-foreground hover:bg-navy/90"
        >
          <Upload className="size-4 mr-2" /> Upload Document
        </Button>
      </div>

      {/* Document grid / table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b">
              <tr>
                <th className="text-left p-4">Name</th>
                <th className="text-left p-4">Category</th>
                <th className="text-left p-4">Owner</th>
                <th className="text-left p-4">Access Scope</th>
                <th className="text-left p-4">Size</th>
                <th className="text-right p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleDocs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center p-8 text-muted-foreground">
                    No documents found matching your permissions.
                  </td>
                </tr>
              ) : (
                visibleDocs.map((d) => (
                  <tr key={d.id} className="border-b hover:bg-muted/30 transition-colors">
                    <td className="p-4 flex items-center gap-3 font-medium text-foreground">
                      <File className="size-5 text-navy" />
                      <div>
                        <div>{d.name}</div>
                        <div className="text-[10px] text-muted-foreground mt-0.5">
                          Uploaded: {new Date(d.uploadedAt).toLocaleDateString()}
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <Badge
                        variant="outline"
                        className="bg-navy/5 border-navy/20 text-navy font-normal"
                      >
                        {d.category}
                      </Badge>
                    </td>
                    <td className="p-4 text-muted-foreground">
                      {d.owner === "You" ? user?.name : d.owner}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5 text-xs">
                        {d.accessControl === "Only Me" && (
                          <span className="flex items-center gap-1 text-rose-600 bg-rose-50 dark:bg-rose-950/20 px-2 py-0.5 rounded-full font-medium">
                            <Lock className="size-3" /> Private (Owner Only)
                          </span>
                        )}
                        {d.accessControl === "Selected Users" && (
                          <span className="flex items-center gap-1 text-amber-700 bg-amber-50 dark:bg-amber-950/20 px-2 py-0.5 rounded-full font-medium">
                            <Users className="size-3" /> Shared ({d.allowedUsers?.length || 0}{" "}
                            users)
                          </span>
                        )}
                        {d.accessControl === "All Users" && (
                          <span className="flex items-center gap-1 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-0.5 rounded-full font-medium">
                            <Globe className="size-3" /> Public (All Users)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-muted-foreground">
                      {d.fileSize ? formatBytes(d.fileSize) : "N/A"}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setPreviewDoc(d)}
                          title="Preview"
                        >
                          <Eye className="size-4 text-muted-foreground hover:text-foreground" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDownload(d)}
                          title="Download"
                        >
                          <Download className="size-4 text-navy hover:text-navy/80" />
                        </Button>
                        {(d.owner === "You" || d.owner === user?.name) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(d.id)}
                            title="Delete"
                          >
                            <Trash2 className="size-4 text-rose-500 hover:text-rose-600" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Upload Dialog Modal */}
      <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Upload Document & Configure Access</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 my-2">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Select File (Max 5MB)
              </label>
              <Input
                type="file"
                onChange={handleFileChange}
                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.txt"
                className="cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Document Display Name
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kogi Workforce Standard.pdf"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Category
                </label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["Policy", "Reports", "Staff", "Certificates"].map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Access Sharing
                </label>
                <Select value={accessControl} onValueChange={(v: any) => setAccessControl(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All Users">Public (All Staff)</SelectItem>
                    <SelectItem value="Selected Users">Shared (Selected Users)</SelectItem>
                    <SelectItem value="Only Me">Private (Only Me)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Checklist of staff members if Shared mode is selected */}
            {accessControl === "Selected Users" && (
              <Card className="p-3 border space-y-2 bg-muted/20">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-xs font-bold text-muted-foreground uppercase">
                    Share With Staff
                  </span>
                  <div className="relative w-40">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
                    <Input
                      placeholder="Search name/ID..."
                      value={searchStaff}
                      onChange={(e) => setSearchStaff(e.target.value)}
                      className="pl-7 h-7 text-xs bg-background"
                    />
                  </div>
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1 border rounded p-2 bg-background scrollbar-thin">
                  {filteredStaff.length === 0 ? (
                    <div className="text-[11px] text-muted-foreground text-center py-4">
                      No other staff members found.
                    </div>
                  ) : (
                    filteredStaff.map((s) => (
                      <div
                        key={s.staffId}
                        className="flex items-center gap-2 hover:bg-muted/50 p-1.5 rounded transition"
                      >
                        <Checkbox
                          id={`share-staff-${s.staffId}`}
                          checked={selectedUsers.includes(s.staffId)}
                          onCheckedChange={() => toggleSelectUser(s.staffId)}
                        />
                        <label
                          htmlFor={`share-staff-${s.staffId}`}
                          className="text-xs leading-none font-medium text-foreground cursor-pointer flex-1"
                        >
                          {s.fullName}{" "}
                          <span className="text-muted-foreground text-[10px]">({s.staffId})</span>
                        </label>
                      </div>
                    ))
                  )}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {selectedUsers.length} staff member(s) selected for share access.
                </div>
              </Card>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsUploadOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              className="bg-navy text-navy-foreground hover:bg-navy/90"
            >
              Complete Upload
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog Modal */}
      <Dialog open={!!previewDoc} onOpenChange={() => setPreviewDoc(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="truncate">{previewDoc?.name}</DialogTitle>
          </DialogHeader>
          <div className="my-4 border rounded-lg bg-slate-50 dark:bg-slate-900 p-4 min-h-[300px] max-h-[500px] overflow-auto flex flex-col items-center justify-center">
            {previewDoc?.fileContent ? (
              previewDoc.fileType.startsWith("image/") ? (
                <img
                  src={previewDoc.fileContent}
                  alt={previewDoc.name}
                  className="max-w-full max-h-[400px] object-contain rounded shadow"
                />
              ) : previewDoc.fileType.startsWith("text/") || previewDoc.name.endsWith(".txt") ? (
                previewDoc.fileContent.startsWith("http") ? (
                  <iframe src={previewDoc.fileContent} className="w-full h-full min-h-[400px] border-0" />
                ) : (
                  <pre className="w-full text-left font-mono text-xs whitespace-pre-wrap leading-relaxed text-foreground bg-background p-4 rounded border">
                    {atob(previewDoc.fileContent.split(",")[1] || "")}
                  </pre>
                )
              ) : (
                <div className="text-center p-6 space-y-4">
                  <div className="size-16 rounded-2xl bg-navy/10 flex items-center justify-center mx-auto text-navy">
                    <File className="size-8" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">{previewDoc.name}</h3>
                    <p className="text-xs text-muted-foreground mt-1">
                      File type: {previewDoc.fileType} · Size: {formatBytes(previewDoc.fileSize)}
                    </p>
                  </div>
                  <p className="text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/20 px-3 py-1.5 rounded-lg flex items-center gap-1.5 justify-center max-w-sm mx-auto">
                    <ShieldAlert className="size-4 shrink-0" /> Inline preview not available for
                    this file type.
                  </p>
                </div>
              )
            ) : (
              <div className="text-center text-muted-foreground p-8">
                No file binary content stored for this document.
              </div>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setPreviewDoc(null)}>
              Close
            </Button>
            <Button
              onClick={() => handleDownload(previewDoc)}
              className="bg-navy text-navy-foreground hover:bg-navy/90"
            >
              <Download className="size-4 mr-2" /> Download File
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
