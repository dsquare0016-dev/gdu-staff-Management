import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, uid } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import insforgeClient from "@/lib/insforgeClient";
import { DATABASE_MODE } from "@/config/databaseMode";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useState, useMemo, useRef, useEffect } from "react";
import { toast } from "sonner";
import {
  Calendar,
  CheckCircle2,
  Clock,
  XCircle,
  FileDown,
  Lock,
  Camera,
  ShieldCheck,
  AlertCircle,
  UserCircle,
} from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import jsQR from "jsqr";
import type { Staff } from "@/lib/types";
import { Loader } from "@/components/Loader";

export const Route = createFileRoute("/attendance")({ component: AttendancePage });

const ADMIN_EDIT_ROLES = ["super_admin", "admin", "ict"] as const;

function AttendancePage() {
  const { user } = useAuth();
  const [staff, _, loadingStaff, errorStaff] = useCollection("staff");
  const [attendance, setAttendance, loadingAttendance, errorAttendance] =
    useCollection("attendance");
  const [notifications, setNotifications] = useCollection("notifications");
  const [staffId, setStaffId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<"Present" | "Late" | "Absent">("Present");

  // QR Modal scanner states
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scanStaffId, setScanStaffId] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [scanSuccessRecord, setScanSuccessRecord] = useState<{
    name: string;
    id: string;
    timestamp: string;
  } | null>(null);
  const [verifiedStaff, setVerifiedStaff] = useState<Staff | null>(null);
  const [pendingVerificationStaff, setPendingVerificationStaff] = useState<Staff | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canEdit = user ? ADMIN_EDIT_ROLES.includes(user.role as any) : false;

  // Export Modal States
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportTimeframe, setExportTimeframe] = useState<"all" | "daily" | "weekly" | "monthly">("all");
  const [exportDate, setExportDate] = useState(new Date().toISOString().slice(0, 10));
  const [exportMonth, setExportMonth] = useState(new Date().toISOString().slice(0, 7));
  const [exportStartDate, setExportStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return d.toISOString().slice(0, 10);
  });
  const [exportEndDate, setExportEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [exportStatuses, setExportStatuses] = useState({
    Present: true,
    Late: true,
    Absent: true,
  });

  // Sound feedback
  const playBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(1000, audioCtx.currentTime); // 1000Hz
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15); // beep duration
    } catch (err) {
      console.warn("Web Audio API not supported or user gesture required:", err);
    }
  };

  // Text to speech feedback
  const speakText = (text: string) => {
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();
        const englishVoice = voices.find((v) => v.lang.startsWith("en"));
        if (englishVoice) {
          utterance.voice = englishVoice;
        }
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        window.speechSynthesis.speak(utterance);
      }
    } catch (err) {
      console.warn("Speech synthesis error:", err);
    }
  };

  // Webcam control hook
  useEffect(() => {
    if (isScannerOpen) {
      setCameraActive(true);
      setScanSuccessRecord(null);
      setVerifiedStaff(null);
      setScanStaffId(staff[0]?.staffId ?? "");
    } else {
      setCameraActive(false);
    }
  }, [isScannerOpen]);

  // Handle active camera streaming lifecycle
  useEffect(() => {
    let activeStream: MediaStream | null = null;

    if (cameraActive) {
      if (!navigator.mediaDevices) {
        console.error("navigator.mediaDevices is undefined");
        toast.error("Camera access is not supported in this browser or requires a secure connection (HTTPS or localhost).");
        setCameraActive(false);
        return;
      }
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: "environment" } })
        .then((stream) => {
          if (cameraActive) {
            activeStream = stream;
            setCameraStream(stream);
          } else {
            stream.getTracks().forEach((t) => t.stop());
          }
        })
        .catch((err) => {
          console.error("Camera feed permission error:", err);
          toast.error(
            "Camera access denied or unavailable. Please enable permissions in your browser settings.",
          );
        });
    }

    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop());
      }
      setCameraStream(null);
    };
  }, [cameraActive]);

  // Bind camera stream to video element ref when mounts/changes
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = cameraStream;
    }
  }, [cameraStream]);

  // Use a ref to always have latest handler in rAF loop (avoids stale closures)
  const handleScannedCodeRef = useRef<(codeData: string) => void>(null!);

  const handleScannedCode = (codeData: string) => {
    // avoid scanning duplicates in quick succession
    if (verifiedStaff || scanSuccessRecord || pendingVerificationStaff) return;

    if (!codeData || !codeData.trim()) {
      toast.error("Scan failed: No valid QR signature detected.");
      speakText("Scan failed. No valid signature.");
      return;
    }

    const target = staff.find((s) => s.staffId === codeData);
    if (!target) {
      toast.error("Attendance Rejected: Unrecognized staff member.");
      speakText("Attendance Rejected. Unrecognized staff.");
      return;
    }

    if (!staffId) {
      toast.error("Please select a staff member in the UI before scanning.");
      speakText("Please select a staff member first.");
      return;
    }

    if (codeData !== staffId) {
      toast.error("Verification Rejected: Scanned QR does not match the selected user's profile.");
      speakText("Verification Rejected. QR profile mismatch.");
      return;
    }

    const todayDateStr = new Date().toISOString().slice(0, 10);
    const alreadyMarked = attendance.some(
      (a) => a.staffId === target.staffId && a.date === todayDateStr,
    );

    if (alreadyMarked) {
      toast.error("Attendance already taken");
      speakText("Attendance already taken");
      return;
    }

    setPendingVerificationStaff(target);
    setIsScannerOpen(false); // Close camera scanner to overlay details modal
  };

  // Keep the ref updated with the latest handler
  handleScannedCodeRef.current = handleScannedCode;

  // QR Code detection frame-by-frame loop
  useEffect(() => {
    let active = true;
    let animationFrameId: number;

    const scanFrame = () => {
      if (!active) return;
      const video = videoRef.current;
      if (video && video.readyState === video.HAVE_ENOUGH_DATA) {
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "dontInvert",
          });
          if (decoded && decoded.data) {
            // Use ref to always call the latest version of the handler
            handleScannedCodeRef.current(decoded.data);
          }
        }
      }
      animationFrameId = requestAnimationFrame(scanFrame);
    };

    if (cameraStream) {
      animationFrameId = requestAnimationFrame(scanFrame);
    }

    return () => {
      active = false;
      cancelAnimationFrame(animationFrameId);
    };
  }, [cameraStream]);

  const mark = async () => {
    if (!canEdit) {
      toast.error("Only Admin / ICT / Super Admin can edit attendance.");
      return;
    }
    const foundStaff = staff.find((s) => s.staffId === staffId);
    if (!foundStaff) {
      toast.error("Attendance Rejected: Unrecognized staff member.");
      return;
    }
    const alreadyMarked = attendance.some((a) => a.staffId === staffId && a.date === date);
    if (alreadyMarked) {
      toast.error("Attendance already taken");
      return;
    }

    const attId = uid();
    setAttendance([
      {
        id: attId,
        staffId,
        date,
        status,
      },
      ...attendance,
    ]);
    toast.success(`Recorded ${status} attendance for ${foundStaff.fullName}`);

    // Insert real system notification
    const notifId = uid();
    const newNotif = {
      id: notifId,
      title: "Attendance marked",
      message: `Recorded ${status} attendance for ${foundStaff.fullName} today.`,
      type: "success" as const,
      read: false,
      createdAt: new Date().toISOString(),
    };
    if (DATABASE_MODE === "supabase") {
      try {
        await insforgeClient.database.from("notifications").insert([
          {
            id: notifId,
            title: newNotif.title,
            message: newNotif.message,
            type: newNotif.type,
            read: false,
            created_at: newNotif.createdAt,
          }
        ]);
      } catch (e) {
        console.error("Failed to insert notification:", e);
      }
    }
    setNotifications([newNotif, ...notifications]);
  };

  const handleSimulateScan = () => {
    if (!scanStaffId) {
      toast.error("Please select a staff member to simulate scanning");
      return;
    }

    const target = staff.find((s) => s.staffId === scanStaffId);
    if (!target) {
      toast.error("Attendance Rejected: Unrecognized staff member.");
      return;
    }

    if (!staffId) {
      toast.error("Please select a staff member in the UI before scanning.");
      return;
    }

    if (scanStaffId !== staffId) {
      toast.error("Verification Rejected: Scanned QR does not match the selected user's profile.");
      return;
    }

    const todayDateStr = new Date().toISOString().slice(0, 10);

    const alreadyMarked = attendance.some(
      (a) => a.staffId === scanStaffId && a.date === todayDateStr,
    );

    if (alreadyMarked) {
      toast.error("Attendance already taken");
      return;
    }

    setPendingVerificationStaff(target);
    setIsScannerOpen(false); // Close camera scanner to overlay details modal
  };

  const confirmPendingVerification = async () => {
    if (!pendingVerificationStaff) return;

    const todayDateStr = new Date().toISOString().slice(0, 10);
    const alreadyMarked = attendance.some(
      (a) => a.staffId === pendingVerificationStaff.staffId && a.date === todayDateStr,
    );

    if (alreadyMarked) {
      toast.error("Attendance already taken");
      setPendingVerificationStaff(null);
      return;
    }

    const attId = uid();
    setAttendance([
      {
        id: attId,
        staffId: pendingVerificationStaff.staffId,
        date: todayDateStr,
        status: "Present",
      },
      ...attendance,
    ]);

    playBeep();
    speakText(`Attendance approved for ${pendingVerificationStaff.fullName}`);

    setScanSuccessRecord({
      name: pendingVerificationStaff.fullName,
      id: pendingVerificationStaff.staffId,
      timestamp: new Date().toLocaleTimeString(),
    });
    setVerifiedStaff(pendingVerificationStaff);

    // Insert real system notification
    const notifId = uid();
    const newNotif = {
      id: notifId,
      title: "Attendance Check-In Approved",
      message: `${pendingVerificationStaff.fullName} checked in via QR Scanner today.`,
      type: "success" as const,
      read: false,
      createdAt: new Date().toISOString(),
    };
    if (DATABASE_MODE === "supabase") {
      try {
        await insforgeClient.database.from("notifications").insert([
          {
            id: notifId,
            title: newNotif.title,
            message: newNotif.message,
            type: newNotif.type,
            read: false,
            created_at: newNotif.createdAt,
          }
        ]);
      } catch (e) {
        console.error("Failed to insert QR notification:", e);
      }
    }
    setNotifications([newNotif, ...notifications]);

    setPendingVerificationStaff(null);
    toast.success(`Check-In Approved: ${pendingVerificationStaff.fullName}`);
  };

  // Monthly Eligibility Calculation
  const monthStart = new Date();
  monthStart.setDate(1);
  const monthRecords = attendance.filter((a) => new Date(a.date) >= monthStart);

  const eligibility = staff.map((s) => {
    const recs = monthRecords.filter((a) => a.staffId === s.staffId);
    const presentCount = recs.filter((a) => a.status !== "Absent").length;
    const pct = recs.length ? Math.round((presentCount / recs.length) * 100) : 0;
    return { ...s, pct, eligible: pct >= 80 };
  });

  const trend = useMemo(() => {
    return Array.from({ length: 14 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (13 - i));
      const ds = d.toISOString().slice(0, 10);
      return {
        day: d.toLocaleDateString("en", { day: "numeric", month: "short" }),
        Present: attendance.filter((a) => a.date === ds && a.status === "Present").length,
        Late: attendance.filter((a) => a.date === ds && a.status === "Late").length,
        Absent: attendance.filter((a) => a.date === ds && a.status === "Absent").length,
      };
    });
  }, [attendance]);

  useEffect(() => {
    if (!staffId && staff.length > 0) {
      setStaffId(staff[0].staffId);
    }
  }, [staff, staffId]);

  const loading = loadingStaff || loadingAttendance;
  const error = errorStaff || errorAttendance;

  if (!user || loading) {
    return <Loader />;
  }

  if (error) {
    return (
      <AppShell title="Attendance Management">
        <div className="p-4 text-red-600 bg-red-100 rounded">
          Failed to load attendance records: {error}
        </div>
      </AppShell>
    );
  }

  // Data Export Helpers
  // Filtering logic for exports
  const getFilteredAttendanceForExport = () => {
    return attendance.filter((a) => {
      // 1. Filter by Status
      if (a.status === "Present" && !exportStatuses.Present) return false;
      if (a.status === "Late" && !exportStatuses.Late) return false;
      if (a.status === "Absent" && !exportStatuses.Absent) return false;

      // 2. Filter by Timeframe
      if (exportTimeframe === "daily") {
        return a.date === exportDate;
      }
      if (exportTimeframe === "weekly") {
        return a.date >= exportStartDate && a.date <= exportEndDate;
      }
      if (exportTimeframe === "monthly") {
        return a.date.startsWith(exportMonth);
      }
      return true; // "all"
    });
  };

  const handleExportCSV = () => {
    const filtered = getFilteredAttendanceForExport();
    if (filtered.length === 0) {
      toast.error("No records found for the selected export filters.");
      return;
    }
    const headers = ["Staff ID", "Full Name", "Department", "Date", "Status"];
    const rows = filtered.map((a) => {
      const s = staff.find((x) => x.staffId === a.staffId);
      return [a.staffId, s?.fullName || "Unknown", s?.department || "Unknown", a.date, a.status];
    });

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.map((val) => `"${val}"`).join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `gdu_attendance_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV report downloaded successfully!");
  };

  const handleExportExcel = () => {
    const filtered = getFilteredAttendanceForExport();
    if (filtered.length === 0) {
      toast.error("No records found for the selected export filters.");
      return;
    }
    const s = staff;
    const tableHeader = `<tr>
      <th>Staff ID</th>
      <th>Full Name</th>
      <th>Department</th>
      <th>Date</th>
      <th>Status</th>
    </tr>`;
    const tableRows = filtered
      .map((a) => {
        const emp = s.find((x) => x.staffId === a.staffId);
        return `<tr>
        <td>${a.staffId}</td>
        <td>${emp?.fullName || ""}</td>
        <td>${emp?.department || ""}</td>
        <td>${a.date}</td>
        <td>${a.status}</td>
      </tr>`;
      })
      .join("");

    const htmlContent = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8" /></head>
      <body>
        <h2>Kogi GDU Portal Attendance Summary</h2>
        <table border="1">${tableHeader}${tableRows}</table>
      </body>
      </html>
    `;
    const blob = new Blob([htmlContent], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gdu_attendance_report_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Excel report downloaded!");
  };

  const handlePrintPDF = () => {
    const filtered = getFilteredAttendanceForExport();
    if (filtered.length === 0) {
      toast.error("No records found for the selected export filters.");
      return;
    }
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.error("Failed to open print window. Please allow popups.");
      return;
    }

    const rows = filtered
      .map((a) => {
        const emp = staff.find((x) => x.staffId === a.staffId);
        return `
        <tr>
          <td>${a.staffId}</td>
          <td>${emp?.fullName || "N/A"}</td>
          <td>${emp?.department || "N/A"}</td>
          <td>${a.date}</td>
          <td><span class="badge ${a.status.toLowerCase()}">${a.status}</span></td>
        </tr>`;
      })
      .join("");

    printWindow.document.write(`
      <html>
        <head>
          <title>Attendance Record Printout</title>
          <style>
            body { font-family: 'Inter', sans-serif; padding: 40px; color: #1e293b; }
            h2 { color: #1e3a8a; margin-bottom: 5px; }
            p { font-size: 14px; color: #64748b; margin-top: 0; margin-bottom: 30px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 13px; }
            th { background-color: #f1f5f9; text-align: left; padding: 12px; font-weight: 600; border-bottom: 2px solid #cbd5e1; }
            td { padding: 12px; border-bottom: 1px solid #e2e8f0; }
            .badge { padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: bold; }
            .present { background-color: #d1fae5; color: #065f46; }
            .late { background-color: #fef3c7; color: #92400e; }
            .absent { background-color: #fee2e2; color: #991b1b; }
            @media print {
              body { padding: 0; }
              button { display: none; }
            }
          </style>
        </head>
        <body>
          <h2>KOGI STATE GOVERNMENT DELIVERY UNIT</h2>
          <p>Attendance Nominal Roll Verification Report — Printed on: ${new Date().toLocaleString()}</p>
          <table>
            <thead>
              <tr>
                <th>Staff ID</th>
                <th>Full Name</th>
                <th>Department</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
          <script>
            window.onload = function() {
              window.print();
              window.onafterprint = function() { window.close(); }
            }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <AppShell title="Attendance Management">
      {!canEdit && (
        <Card className="p-3 mb-4 border-amber-400/40 bg-amber-50 text-amber-900 text-sm flex items-center gap-2">
          <Lock className="size-4 shrink-0 text-amber-800" /> Attendance records are read-only for
          your role. Only Super Admin, Admin, and ICT can register records.
        </Card>
      )}

      {/* Action panel */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6 justify-between items-stretch sm:items-center">
        <p className="text-sm text-muted-foreground">
          Track employee log-ins, generate verification logs, and scan dynamic personnel QR codes.
        </p>
        <div className="flex gap-2">
          <Button
            onClick={() => setIsScannerOpen(true)}
            className="bg-navy text-navy-foreground hover:bg-navy/90 flex items-center gap-2"
          >
            <Camera className="size-4" /> Open QR Scanner
          </Button>
        </div>
      </div>

      <Card
        className={`p-4 mb-6 grid grid-cols-1 md:grid-cols-5 gap-3 items-end ${!canEdit ? "opacity-60 pointer-events-none" : ""}`}
      >
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
            Staff Member
          </label>
          <Select value={staffId} onValueChange={setStaffId}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {staff.map((s) => (
                <SelectItem key={s.id} value={s.staffId}>
                  {s.fullName} ({s.staffId})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
            Date
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full h-9 rounded-md border px-3 text-sm bg-background text-foreground"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
            Status
          </label>
          <Select value={status} onValueChange={(v) => setStatus(v as any)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Present">Present</SelectItem>
              <SelectItem value="Late">Late</SelectItem>
              <SelectItem value="Absent">Absent</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button
          onClick={mark}
          disabled={!canEdit}
          className="bg-navy text-navy-foreground hover:bg-navy/90"
        >
          <Calendar className="size-4 mr-2" /> Mark Attendance
        </Button>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trend analysis chart */}
        <Card className="p-5 lg:col-span-2 shadow-sm border">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-foreground">Daily breakdown (14 days)</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Aggregated login reports</p>
            </div>
            <div className="flex gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsExportModalOpen(true)}
                className="flex items-center gap-1"
              >
                <FileDown className="size-3.5" /> Export Report
              </Button>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="day" fontSize={10} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Bar dataKey="Present" stackId="a" fill="#10b981" />
                <Bar dataKey="Late" stackId="a" fill="#b45309" />
                <Bar dataKey="Absent" stackId="a" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Breakdown counters */}
        <Card className="p-5 shadow-sm border">
          <h3 className="font-semibold text-foreground mb-4">Today Summary</h3>
          {[
            [
              "Present",
              attendance.filter((a) => a.date === date && a.status === "Present").length,
              CheckCircle2,
              "text-emerald-600",
              "bg-emerald-50 dark:bg-emerald-950/20",
            ],
            [
              "Late",
              attendance.filter((a) => a.date === date && a.status === "Late").length,
              Clock,
              "text-amber-600",
              "bg-amber-50 dark:bg-amber-950/20",
            ],
            [
              "Absent",
              attendance.filter((a) => a.date === date && a.status === "Absent").length,
              XCircle,
              "text-rose-600",
              "bg-rose-50 dark:bg-rose-950/20",
            ],
          ].map(([label, count, IconComponent, colorClass, bgClass]: any) => (
            <div
              key={label}
              className={`flex items-center gap-4 p-4 rounded-xl border mb-3 ${bgClass} transition hover:scale-[1.01]`}
            >
              <IconComponent className={`size-6 ${colorClass}`} />
              <div className="flex-1">
                <div className="font-medium text-foreground">{label}</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  Registered count for today
                </div>
              </div>
              <div className="font-bold text-2xl text-foreground">{count}</div>
            </div>
          ))}
        </Card>
      </div>

      {/* Monthly eligibility tracking */}
      <Card className="mt-6 p-0 overflow-hidden shadow-sm border">
        <div className="p-4 border-b flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold text-foreground">Monthly Attendance Eligibility Matrix</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Minimum 80% threshold required to authorize monthly allowance payout
            </p>
          </div>
          <Badge variant="outline" className="border-gold/40 text-gold self-start sm:self-auto">
            Threshold: 80%
          </Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left p-4">Staff Name</th>
                <th className="text-left p-4">Department</th>
                <th className="text-left p-4">Attendance Level</th>
                <th className="text-left p-4">Eligibility Status</th>
              </tr>
            </thead>
            <tbody>
              {eligibility.slice(0, 15).map((s) => (
                <tr key={s.id} className="border-t hover:bg-muted/10 transition-colors">
                  <td className="p-4 font-medium text-foreground">{s.fullName}</td>
                  <td className="p-4 text-muted-foreground">{s.department}</td>
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="h-2 rounded-full bg-muted flex-1 max-w-48 overflow-hidden">
                        <div
                          className={`h-full ${s.eligible ? "bg-emerald-500" : "bg-rose-500"}`}
                          style={{ width: `${s.pct}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono font-semibold text-foreground">
                        {s.pct}%
                      </span>
                    </div>
                  </td>
                  <td className="p-4">
                    <Badge
                      className={
                        s.eligible
                          ? "bg-emerald-500/15 text-emerald-700 font-semibold"
                          : "bg-rose-500/15 text-rose-700 font-semibold"
                      }
                    >
                      {s.eligible ? "Eligible for Payout" : "Not Eligible"}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* QR Code Scanner Dialog Modal */}
      <Dialog open={isScannerOpen} onOpenChange={setIsScannerOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-foreground">
              <Camera className="size-5 text-navy" /> QR Code Attendance Scanner
            </DialogTitle>
          </DialogHeader>

          <div className="my-2 space-y-4">
            {/* Visual scan feed container */}
            <div className="relative border-2 border-dashed border-navy/40 rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`absolute inset-0 size-full object-cover ${!cameraStream ? "hidden" : ""}`}
              />
              {!cameraStream && (
                <div className="text-center p-6 text-slate-400 space-y-2">
                  <Camera className="size-10 text-muted-foreground mx-auto animate-pulse" />
                  <p className="text-xs">Camera stream request active</p>
                  <p className="text-[10px] text-slate-500 max-w-xs mx-auto">
                    To bypass camera permissions or simulate checking, please select a staff member
                    from the simulation dropdown below.
                  </p>
                </div>
              )}

              {/* Red laser line scanner animation */}
              <div
                className="absolute left-0 right-0 h-0.5 bg-rose-500 shadow-[0_0_10px_#ef4444] animate-bounce z-10"
                style={{ animationDuration: "2.5s" }}
              />

              {/* Verified stamp overlay */}
              {scanSuccessRecord && (
                <div className="absolute inset-0 bg-emerald-950/80 backdrop-blur-sm z-20 flex flex-col items-center justify-center p-6 text-center text-white animate-fade-in">
                  <div className="size-16 rounded-full bg-emerald-500 flex items-center justify-center mb-4 shadow-lg border border-white/20">
                    <ShieldCheck className="size-10 text-white" />
                  </div>
                  <h3 className="text-xl font-bold tracking-tight">ATTENDANCE VERIFIED</h3>
                  <div className="mt-2 text-sm max-w-sm">
                    <p className="font-semibold text-emerald-300">{scanSuccessRecord.name}</p>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Staff ID: {scanSuccessRecord.id}
                    </p>
                    <p className="text-[10px] bg-emerald-900/50 border border-emerald-500/20 px-2 py-0.5 rounded-full inline-block mt-2 font-mono">
                      Timestamp: {scanSuccessRecord.timestamp}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setScanSuccessRecord(null)}
                    className="mt-5 border-white/20 hover:bg-white/10 text-white bg-transparent"
                  >
                    Scan Next Code
                  </Button>
                </div>
              )}
            </div>

            {/* Sandbox selection simulator controls */}
            <Card className="p-4 border bg-muted/30">
              <div className="flex items-center gap-2 mb-2 text-xs font-bold text-muted-foreground uppercase">
                <AlertCircle className="size-4 text-navy shrink-0" /> Scan Simulation Sandbox
              </div>
              <p className="text-[11px] text-muted-foreground mb-3 leading-relaxed">
                Select a workforce staff card to simulate reading their dashboard QR Badge.
              </p>
              <div className="flex gap-2">
                <div className="flex-1">
                  <Select value={scanStaffId} onValueChange={setScanStaffId}>
                    <SelectTrigger className="bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {staff.map((s) => (
                        <SelectItem key={s.id} value={s.staffId}>
                          {s.fullName} ({s.staffId})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  onClick={handleSimulateScan}
                  className="bg-navy text-navy-foreground hover:bg-navy/90"
                >
                  Scan Code
                </Button>
              </div>
            </Card>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsScannerOpen(false)}>
              Close Scanner
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Export Report Configuration Dialog Modal */}
      <Dialog open={isExportModalOpen} onOpenChange={setIsExportModalOpen}>
        <DialogContent className="max-w-md bg-white rounded-3xl p-6 border-slate-100 shadow-2xl text-slate-800">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-navy text-lg font-bold">
              <FileDown className="size-5 text-gold" /> Export Attendance Report
            </DialogTitle>
          </DialogHeader>

          <div className="my-4 space-y-4">
            {/* Timeframe Type Select */}
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Timeframe
              </label>
              <Select value={exportTimeframe} onValueChange={(v: any) => setExportTimeframe(v)}>
                <SelectTrigger className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Time</SelectItem>
                  <SelectItem value="daily">Daily (Specific Date)</SelectItem>
                  <SelectItem value="weekly">Weekly (Date Range)</SelectItem>
                  <SelectItem value="monthly">Monthly (Specific Month)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Timeframe Specific Inputs based on selection */}
            {exportTimeframe === "daily" && (
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Select Date
                </label>
                <input
                  type="date"
                  value={exportDate}
                  onChange={(e) => setExportDate(e.target.value)}
                  className="w-full h-10 rounded-md border px-3 text-sm bg-background text-foreground"
                />
              </div>
            )}

            {exportTimeframe === "weekly" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={exportStartDate}
                    onChange={(e) => setExportStartDate(e.target.value)}
                    className="w-full h-10 rounded-md border px-3 text-sm bg-background text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={exportEndDate}
                    onChange={(e) => setExportEndDate(e.target.value)}
                    className="w-full h-10 rounded-md border px-3 text-sm bg-background text-foreground"
                  />
                </div>
              </div>
            )}

            {exportTimeframe === "monthly" && (
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Select Month
                </label>
                <input
                  type="month"
                  value={exportMonth}
                  onChange={(e) => setExportMonth(e.target.value)}
                  className="w-full h-10 rounded-md border px-3 text-sm bg-background text-foreground"
                />
              </div>
            )}

            {/* Status Filter Checkboxes */}
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-2">
                Filter by Status
              </label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <Checkbox
                    checked={exportStatuses.Present}
                    onCheckedChange={(checked) =>
                      setExportStatuses((prev) => ({ ...prev, Present: !!checked }))
                    }
                  />
                  Present
                </label>
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <Checkbox
                    checked={exportStatuses.Late}
                    onCheckedChange={(checked) =>
                      setExportStatuses((prev) => ({ ...prev, Late: !!checked }))
                    }
                  />
                  Late
                </label>
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <Checkbox
                    checked={exportStatuses.Absent}
                    onCheckedChange={(checked) =>
                      setExportStatuses((prev) => ({ ...prev, Absent: !!checked }))
                    }
                  />
                  Absent
                </label>
              </div>
            </div>
          </div>

          <DialogFooter className="flex flex-col sm:flex-row gap-2 mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              className="flex-1 rounded-xl h-10 font-semibold text-xs"
            >
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportExcel}
              className="flex-1 rounded-xl h-10 font-semibold text-xs"
            >
              Export Excel
            </Button>
            <Button
              onClick={handlePrintPDF}
              className="flex-1 bg-navy hover:bg-navy/90 text-white rounded-xl h-10 font-semibold text-xs"
            >
              Print PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pending Verification Dialog Modal */}
      <Dialog
        open={!!pendingVerificationStaff}
        onOpenChange={(open) => {
          if (!open) setPendingVerificationStaff(null);
        }}
      >
        <DialogContent className="max-w-md bg-white rounded-3xl p-6 border-slate-100 shadow-2xl text-center">
          <DialogHeader>
            <DialogTitle className="text-center font-black text-slate-900 tracking-tight flex items-center justify-center gap-2">
              <Camera className="size-6 text-navy animate-pulse" />
              CONFIRM VERIFICATION
            </DialogTitle>
          </DialogHeader>

          {pendingVerificationStaff && (
            <div className="my-4 space-y-5 flex flex-col items-center">
              <div className="relative size-32 rounded-2xl overflow-hidden border-2 border-navy shadow-md bg-slate-50">
                {pendingVerificationStaff.passport ? (
                  <img
                    src={pendingVerificationStaff.passport}
                    alt={pendingVerificationStaff.fullName}
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="size-full flex flex-col items-center justify-center text-slate-400 bg-slate-100 font-bold">
                    <UserCircle className="size-16 text-slate-300" />
                    <span className="text-[10px] uppercase font-semibold mt-1">No Passport</span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5 w-full">
                <h3 className="text-xl font-black text-slate-900 tracking-tight leading-snug">
                  {pendingVerificationStaff.fullName}
                </h3>
                <p className="text-xs font-semibold text-slate-500">
                  {pendingVerificationStaff.position} • {pendingVerificationStaff.department}
                </p>
                <div className="flex justify-center gap-1.5 pt-1">
                  <Badge
                    variant="outline"
                    className="border-navy/20 text-navy bg-navy/5 text-[10px] uppercase tracking-wider font-bold"
                  >
                    Staff ID: {pendingVerificationStaff.staffId}
                  </Badge>
                </div>
              </div>

              <DialogFooter className="w-full flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setPendingVerificationStaff(null)}
                  className="flex-1 rounded-xl h-11 font-semibold text-xs border-slate-200"
                >
                  Cancel
                </Button>
                <Button
                  onClick={confirmPendingVerification}
                  className="flex-1 bg-navy hover:bg-navy/90 text-white rounded-xl h-11 font-semibold text-xs shadow-md"
                >
                  Confirm Check-In
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Verified Attendance Success Dialog Modal */}
      <Dialog
        open={!!verifiedStaff}
        onOpenChange={(open) => {
          if (!open) setVerifiedStaff(null);
        }}
      >
        <DialogContent className="max-w-md bg-white rounded-3xl p-6 border-slate-100 shadow-2xl text-center">
          <DialogHeader>
            <DialogTitle className="text-center font-black text-slate-900 tracking-tight flex items-center justify-center gap-2">
              <ShieldCheck className="size-6 text-emerald-600 animate-bounce" />
              ATTENDANCE VERIFIED
            </DialogTitle>
          </DialogHeader>

          {verifiedStaff && (
            <div className="my-4 space-y-5 flex flex-col items-center">
              {/* Passport Photograph */}
              <div className="relative size-32 rounded-2xl overflow-hidden border-2 border-emerald-500 shadow-md bg-slate-50">
                {verifiedStaff.passport ? (
                  <img
                    src={verifiedStaff.passport}
                    alt={verifiedStaff.fullName}
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="size-full flex flex-col items-center justify-center text-slate-400 bg-slate-100 font-bold">
                    <UserCircle className="size-16 text-slate-300" />
                    <span className="text-[10px] uppercase font-semibold mt-1">No Passport</span>
                  </div>
                )}
              </div>

              {/* Scanned Staff Details */}
              <div className="space-y-1.5 w-full">
                <h3 className="text-xl font-black text-slate-900 tracking-tight leading-snug">
                  {verifiedStaff.fullName}
                </h3>
                <p className="text-xs font-semibold text-slate-500">
                  {verifiedStaff.position} • {verifiedStaff.department}
                </p>
                <div className="flex justify-center gap-1.5 pt-1">
                  <Badge
                    variant="outline"
                    className="border-emerald-200 text-emerald-700 bg-emerald-50 text-[10px] uppercase tracking-wider font-bold"
                  >
                    Staff ID: {verifiedStaff.staffId}
                  </Badge>
                  <Badge
                    variant="outline"
                    className="border-slate-200 text-slate-700 bg-slate-50 text-[10px] uppercase tracking-wider font-bold font-mono"
                  >
                    Time: {new Date().toLocaleTimeString()}
                  </Badge>
                </div>
              </div>

              <div className="bg-emerald-50 border border-emerald-100/60 rounded-2xl p-4 w-full flex gap-3 items-center text-left text-xs text-emerald-800 font-bold">
                <CheckCircle2 className="size-5 text-emerald-600 shrink-0" />
                <div>
                  <p>Attendance recorded successfully!</p>
                  <p className="text-[10px] font-medium text-emerald-600/80 mt-0.5">
                    Verification status is updated on dashboard and nominal rolls.
                  </p>
                </div>
              </div>

              <DialogFooter className="w-full">
                <Button
                  onClick={() => {
                    setVerifiedStaff(null);
                    setScanSuccessRecord(null);
                    setIsScannerOpen(true); // Re-open scanner modal for the next verification
                  }}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-11 font-semibold text-xs shadow-md"
                >
                  Verify Next Staff
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
