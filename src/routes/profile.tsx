import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth";
import { useCollection } from "@/lib/store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { ROLES_LIST } from "@/lib/mock/seed";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { useRef, useState } from "react";
import { fileToDataUrl } from "@/lib/branding";
import { QRCode } from "@/components/QRCode";
import { Loader } from "@/components/Loader";

export const Route = createFileRoute("/profile")({ component: ProfilePage });

function ProfilePage() {
  const { user } = useAuth();
  const [staff, setStaff] = useCollection("staff");
  const me = user ? (staff.find((s) => s.staffId === user.staffId) ?? null) : null;

  const passportRef = useRef<HTMLInputElement>(null);
  const signatureRef = useRef<HTMLInputElement>(null);

  const [localName, setLocalName] = useState(user?.name || "");
  const [localPhone, setLocalPhone] = useState(me?.phone || "");
  const [localAccountName, setLocalAccountName] = useState(me?.accountName || "");
  const [localBankName, setLocalBankName] = useState(me?.bankName || "");
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [localAccountNumber, setLocalAccountNumber] = useState(me?.accountNumber || "");

  const [localNokName, setLocalNokName] = useState(me?.nextOfKin || "");
  const [localNokPhone, setLocalNokPhone] = useState(me?.nextOfKinPhone || "");
  const [localNokRel, setLocalNokRel] = useState(me?.nextOfKinRelationship || "");
  const [localNokAddress, setLocalNokAddress] = useState(me?.nextOfKinAddress || "");

  if (!user) {
    return <Loader />;
  }

  const handleUpload = async (file: File | undefined, type: "passport" | "signature") => {
    if (!file) return;

    // Check size limit: 5MB
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size exceeds the 5MB maximum limit.");
      return;
    }

    try {
      const dataUrl = await fileToDataUrl(file);

      // Update staff collection
      const nextStaff = staff.map((s) => {
        if (s.staffId === user.staffId) {
          return {
            ...s,
            [type]: dataUrl,
          };
        }
        return s;
      });
      setStaff(nextStaff);

      // If passport, update auth session avatar
      if (type === "passport") {
        const sessionKey = "gdu:session";
        const raw = localStorage.getItem(sessionKey);
        if (raw) {
          const sessionUser = JSON.parse(raw);
          sessionUser.avatar = dataUrl;
          localStorage.setItem(sessionKey, JSON.stringify(sessionUser));
          // Refresh page session by dispatching custom storage event or updating auth user
          window.dispatchEvent(new Event("storage"));
        }
      }

      toast.success(
        `${type === "passport" ? "Passport photograph" : "Signature"} updated successfully!`,
      );
    } catch (err) {
      console.error(err);
      toast.error("Failed to upload image.");
    }
  };

  const handleSaveProfile = () => {
    // Save personal information edits to staff list
    const nextStaff = staff.map((s) => {
      if (s.staffId === user.staffId) {
        return {
          ...s,
          fullName: localName,
          phone: localPhone,
          accountName: localAccountName,
          bankName: localBankName,
          accountNumber: localAccountNumber,
          nextOfKin: localNokName,
          nextOfKinPhone: localNokPhone,
          nextOfKinRelationship: localNokRel,
          nextOfKinAddress: localNokAddress,
        };
      }
      return s;
    });
    setStaff(nextStaff);
    toast.success("Profile details saved successfully!");
  };

  const roleLabel = ROLES_LIST.find((r) => r.role === user!.role)?.label ?? user!.role;

  return (
    <AppShell title="My Profile">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Side: Avatar Card */}
        <Card className="p-6 text-center flex flex-col items-center">
          <div className="size-28 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-3xl font-bold overflow-hidden shadow-md">
            {me?.passport ? (
              <img src={me.passport} alt={user.name} className="size-full object-cover" />
            ) : (
              user.name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")
            )}
          </div>
          <div className="mt-4 font-bold text-lg">{localName}</div>
          <div className="text-sm text-muted-foreground">{me?.position || user.position}</div>
          <Badge variant="outline" className="mt-3 border-gold/40 text-gold">
            {roleLabel}
          </Badge>

          <input
            type="file"
            ref={passportRef}
            accept="image/*"
            className="hidden"
            onChange={(e) => handleUpload(e.target.files?.[0], "passport")}
          />
          <input
            type="file"
            ref={signatureRef}
            accept="image/*"
            className="hidden"
            onChange={(e) => handleUpload(e.target.files?.[0], "signature")}
          />

          <Button
            className="mt-6 w-full"
            variant="outline"
            onClick={() => passportRef.current?.click()}
          >
            <Upload className="size-4 mr-2" />
            Update passport
          </Button>
          <Button
            className="mt-2 w-full"
            variant="outline"
            onClick={() => signatureRef.current?.click()}
          >
            <Upload className="size-4 mr-2" />
            Update signature
          </Button>

          {me?.signature && (
            <div className="mt-4 w-full p-2.5 border rounded-xl bg-slate-50/50 dark:bg-slate-900/50">
              <span className="text-[10px] text-muted-foreground uppercase block font-semibold">
                User Signature
              </span>
              <img
                src={me.signature}
                alt="Signature"
                className="h-10 mx-auto object-contain mt-1"
              />
            </div>
          )}
        </Card>

        {/* Right Side: Profile Details form */}
        <Card className="p-6 lg:col-span-2">
          <h3 className="font-semibold mb-4 text-base">Personal details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Full name</Label>
              <Input value={localName} onChange={(e) => setLocalName(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Email</Label>
              <Input value={user.email} disabled className="bg-muted/40 cursor-not-allowed" />
            </div>
            <div>
              <Label className="text-xs">Staff ID</Label>
              <Input value={user.staffId} disabled className="bg-muted/40 cursor-not-allowed" />
            </div>
            <div>
              <Label className="text-xs">Department</Label>
              <Input value={user.department} disabled className="bg-muted/40 cursor-not-allowed" />
            </div>
            <div>
              <Label className="text-xs">Phone</Label>
              <Input
                value={localPhone}
                onChange={(e) => setLocalPhone(e.target.value)}
                placeholder="+234…"
              />
            </div>
            <div>
              <Label className="text-xs">Grade & Step</Label>
              <Input
                value={me ? `${me.gradeLevel} · ${me.step}` : "—"}
                disabled
                className="bg-muted/40 cursor-not-allowed"
              />
            </div>
          </div>

          <h3 className="font-semibold mt-6 mb-3 text-base">Payment details</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs">Account name</Label>
              <Input
                value={localAccountName}
                onChange={(e) => setLocalAccountName(e.target.value)}
                placeholder="e.g. ADEBAYO JOHNSON"
              />
            </div>
            <div>
              <Label className="text-xs">Bank</Label>
              <Input
                value={localBankName}
                onChange={(e) => setLocalBankName(e.target.value)}
                placeholder="e.g. Zenith Bank"
              />
            </div>
            <div>
              <Label className="text-xs">Account no.</Label>
              <Input
                value={localAccountNumber}
                onChange={(e) => setLocalAccountNumber(e.target.value)}
                placeholder="e.g. 1012345678"
              />
            </div>
          </div>

          <h3 className="font-semibold mt-6 mb-3 text-base">Next of Kin Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Next of Kin Name</Label>
              <Input
                value={localNokName}
                onChange={(e) => setLocalNokName(e.target.value)}
                placeholder="e.g. Mary Johnson"
              />
            </div>
            <div>
              <Label className="text-xs">Relationship</Label>
              <Input
                value={localNokRel}
                onChange={(e) => setLocalNokRel(e.target.value)}
                placeholder="e.g. Spouse, Sibling"
              />
            </div>
            <div>
              <Label className="text-xs">Phone Number</Label>
              <Input
                value={localNokPhone}
                onChange={(e) => setLocalNokPhone(e.target.value)}
                placeholder="+234..."
              />
            </div>
            <div>
              <Label className="text-xs">Address</Label>
              <Input
                value={localNokAddress}
                onChange={(e) => setLocalNokAddress(e.target.value)}
                placeholder="Full address"
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-2">
            <ChangePasswordModal
              open={showChangePassword}
              onOpenChange={setShowChangePassword}
              staffId={user?.id}
            />
            <Button variant="outline" onClick={() => setShowChangePassword(true)}>
              Change password
            </Button>
            <Button
              className="bg-navy text-navy-foreground hover:bg-navy/95"
              onClick={handleSaveProfile}
            >
              Save changes
            </Button>
          </div>
        </Card>

        {/* Digital ID Card */}
        <Card className="p-6 lg:col-span-3 bg-gradient-to-br from-navy to-navy/90 text-navy-foreground shadow-lg relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_120%,rgba(212,175,55,0.15),transparent_50%)] pointer-events-none" />
          <div className="flex items-center justify-between flex-wrap gap-4 relative z-10">
            <div className="flex items-center gap-4">
              <div className="size-16 rounded-2xl bg-white/10 ring-2 ring-gold/40 text-navy flex items-center justify-center font-bold text-2xl overflow-hidden shrink-0">
                {me?.passport ? (
                  <img src={me.passport} alt={user.name} className="size-full object-cover" />
                ) : (
                  <span className="text-gold">G</span>
                )}
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-widest text-gold font-bold">
                  Kogi State Government · GDU
                </div>
                <div className="text-xl font-bold font-display mt-0.5">
                  {me?.fullName || user.name}
                </div>
                <div className="text-xs opacity-80">
                  {me?.position || user.position} · {user.department}
                </div>
                <div className="text-xs font-mono mt-1 opacity-80">{user.staffId}</div>
              </div>
            </div>
            <div className="p-3.5 bg-white rounded-xl flex items-center gap-3.5 shadow-md">
              <QRCode value={user.staffId} size={70} />
              <div className="text-xs text-slate-800">
                <div className="text-gold font-bold uppercase tracking-wider text-[9px]">
                  Staff ID Card
                </div>
                <div className="font-semibold mt-0.5">{user.staffId}</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">Scan to verify</div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
