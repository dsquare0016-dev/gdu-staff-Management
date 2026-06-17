import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, uid } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Send, Search, Paperclip, Circle, MessageSquare, ArrowLeft,
  Phone, Video, Mic, MicOff, VideoOff, PhoneOff, Download, FileText,
  Megaphone, Smile, Plus, HelpCircle, AlertCircle, Info, MoreHorizontal, X
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import type { ChatMessage, Staff } from "@/lib/types";
import { toast } from "sonner";
import { Loader } from "@/components/Loader";
import { useBranding } from "@/lib/branding";

export const Route = createFileRoute("/chat")({ component: ChatPage });

interface GroupChat {
  id: string;
  name: string;
  members: number;
  description: string;
}

interface SystemAlert {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  type: "critical" | "warning" | "info";
}

function ChatPage() {
  const { user, loading, logout } = useAuth();
  const { branding } = useBranding();
  const navigate = useNavigate();
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<any>(null);

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/" });
    }
  }, [loading, user, navigate]);

  const [staff] = useCollection("staff");
  const [chatMessages, setChatMessages] = useCollection("chatMessages");
  const [q, setQ] = useState("");
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatMessagesRef = useRef(chatMessages);
  useEffect(() => {
    chatMessagesRef.current = chatMessages;
  }, [chatMessages]);

  // Tab State: chats, groups, alerts
  const [tab, setTab] = useState<"chats" | "groups" | "alerts">("chats");

  // Call States
  const [callingMode, setCallingMode] = useState<"voice" | "video" | null>(null);
  const [callMuted, setCallMuted] = useState(false);
  const [callVideoDisabled, setCallVideoDisabled] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [callDuration, setCallDuration] = useState(0);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const ringToneInterval = useRef<any>(null);
  const callTimer = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Modal State for creation
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createType, setCreateType] = useState<"chat" | "group" | "alert">("chat");
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDesc, setNewGroupDesc] = useState("");
  const [newAlertTitle, setNewAlertTitle] = useState("");
  const [newAlertBody, setNewAlertBody] = useState("");
  const [newAlertSeverity, setNewAlertSeverity] = useState<"critical" | "warning" | "info">("info");
  const [newChatStaffId, setNewChatStaffId] = useState("");

  // Mock Groups State
  const [groups, setGroups] = useState<GroupChat[]>(() => {
    return [
      { id: "g_general", name: "General GDU Hub", members: 8, description: "General discussions for GDU" },
      { id: "g_ict", name: "ICT Department Group", members: 4, description: "Technical coordination and updates" },
      { id: "g_finance", name: "Finance & Accounts", members: 3, description: "Financial reports and planning" }
    ];
  });

  // Mock Alerts State
  const [alerts, setAlerts] = useState<SystemAlert[]>(() => {
    return [
      { id: "a_1", title: "Security Policies Control Enabled", body: "Admin has updated security requirements. Please review password settings and 2FA rules under settings.", createdAt: new Date().toISOString(), type: "warning" },
      { id: "a_2", title: "System Maintenance Schedule", body: "The GDU Portal will undergo upgrades tonight starting 23:00 WAT. Maintenance page will render for non-admin users.", createdAt: new Date().toISOString(), type: "info" }
    ];
  });

  // Exclude current user from contact list
  const contacts = user
    ? staff
        .filter((s) => s.staffId !== user.staffId && s.fullName.toLowerCase().includes(q.toLowerCase()))
        .slice(0, 30)
    : [];

  // Set default active contact to the first other staff member
  const [active, setActive] = useState<string>(() => {
    const firstOther = staff.find((s) => s.staffId !== user?.staffId);
    return firstOther?.staffId || "";
  });

  // Mobile layout state: controls whether to show contact list (true) or conversation pane (false) on mobile
  const [showChatList, setShowChatList] = useState(true);

  // Get active item details based on the current active ID
  const activeContact = staff.find((s) => s.staffId === active);
  const activeGroup = groups.find((g) => g.id === active);
  const activeAlert = alerts.find((a) => a.id === active);

  // Filter messages between current user and active contact or active group
  const activeMessages = user
    ? chatMessages.filter(
        (m) =>
          (tab === "chats" && ((m.from === user.staffId && m.to === active) || (m.from === active && m.to === user.staffId))) ||
          (tab === "groups" && m.to === active)
      )
    : [];

  // Scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, active, tab]);

  // Mark messages from active contact as read
  useEffect(() => {
    if (!user || tab !== "chats" || !active) return;
    const unreadFromActive = chatMessages.some(
      (m) => m.from === active && m.to === user.staffId && !m.read
    );
    if (unreadFromActive) {
      const updated = chatMessages.map((m) =>
        m.from === active && m.to === user.staffId && !m.read
          ? { ...m, read: true }
          : m
      );
      setChatMessages(updated);
    }
  }, [active, user, chatMessages, tab, setChatMessages]);

  // Audio tone oscillators generator for calling sound effects
  const playDialTone = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const triggerTone = () => {
        const osc1 = audioCtx.createOscillator();
        const osc2 = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        osc1.frequency.value = 440;
        osc2.frequency.value = 480;
        gainNode.gain.setValueAtTime(0.04, audioCtx.currentTime);

        osc1.start();
        osc2.start();

        osc1.stop(audioCtx.currentTime + 1.2);
        osc2.stop(audioCtx.currentTime + 1.2);
      };

      triggerTone();
      ringToneInterval.current = setInterval(triggerTone, 3500);
    } catch (err) {
      console.warn("Audio Context dialing tones blocked:", err);
    }
  };

  const stopDialTone = () => {
    if (ringToneInterval.current) {
      clearInterval(ringToneInterval.current);
      ringToneInterval.current = null;
    }
  };

  // Launch calling modal
  const handleInitiateCall = (mode: "voice" | "video") => {
    if (!activeContact) return;
    setCallingMode(mode);
    setCallMuted(false);
    setCallVideoDisabled(false);
    setCallDuration(0);
    playDialTone();

    navigator.mediaDevices
      .getUserMedia({
        video: mode === "video",
        audio: true,
      })
      .then((stream) => {
        setLocalStream(stream);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        setTimeout(() => {
          stopDialTone();
          callTimer.current = setInterval(() => {
            setCallDuration((prev) => prev + 1);
          }, 1000);
          toast.success("Call connected");
        }, 3000);
      })
      .catch((err) => {
        console.error("Calling permission denied or media error:", err);
        stopDialTone();
        toast.error("Could not obtain webcam or microphone permissions.");
      });
  };

  // Voice note recording helpers
  const startVoiceRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
      setIsRecording(true);
      setRecordingDuration(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);

      toast.info("Recording started... Speak now!");
    } catch (err) {
      console.error("Failed to start voice recording:", err);
      toast.error("Microphone access denied or unavailable.");
    }
  };

  const stopAndSendVoiceRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") return;

    recorder.onstop = () => {
      const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64Url = reader.result as string;
        send({
          url: base64Url,
          name: `Voice Note (${formatDuration(recordingDuration)}).webm`,
          type: "audio/webm"
        });
        toast.success("Voice note sent successfully!");
      };
      reader.readAsDataURL(audioBlob);
      recorder.stream.getTracks().forEach((t) => t.stop());
    };

    recorder.stop();
    cleanupRecordingState();
  };

  const cancelVoiceRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = () => {
        recorder.stream.getTracks().forEach((t) => t.stop());
      };
      recorder.stop();
    }
    cleanupRecordingState();
    toast.info("Voice note discarded.");
  };

  const cleanupRecordingState = () => {
    setIsRecording(false);
    setRecordingDuration(0);
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
  };

  const handleEndCall = () => {
    stopDialTone();
    if (callTimer.current) {
      clearInterval(callTimer.current);
      callTimer.current = null;
    }
    if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
      setLocalStream(null);
    }
    setCallingMode(null);
    setCallDuration(0);
    toast.info("Call ended");
  };

  const toggleMute = () => {
    if (localStream) {
      localStream.getAudioTracks().forEach((t) => {
        t.enabled = !t.enabled;
      });
      setCallMuted(!callMuted);
    }
  };

  const toggleVideoEnabled = () => {
    if (localStream) {
      localStream.getVideoTracks().forEach((t) => {
        t.enabled = !t.enabled;
      });
      setCallVideoDisabled(!callVideoDisabled);
    }
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  // Send textual/attachment messages
  const send = (attachmentData?: { url: string; name: string; type: string }) => {
    if (!input.trim() && !attachmentData) return;
    if (!active) return;

    const newMsg: ChatMessage = {
      id: uid(),
      from: user!.staffId,
      to: active,
      body: input,
      createdAt: new Date().toISOString(),
      attachmentUrl: attachmentData?.url,
      attachmentName: attachmentData?.name,
      attachmentType: attachmentData?.type,
      read: false,
    };

    setChatMessages([...chatMessages, newMsg]);
    setInput("");

    // Simulate simple reply for group chats
    if (tab === "groups") {
      setTimeout(() => {
        const botMsg: ChatMessage = {
          id: uid(),
          from: "system_bot",
          to: active,
          body: `Thanks for posting in the group! Let's follow up on this query.`,
          createdAt: new Date().toISOString(),
          read: false,
        };
        setChatMessages([...chatMessagesRef.current, botMsg]);
      }, 1500);
    }
  };

  // Upload attachment file handler (Max 5MB)
  const handleAttachmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("File attachments cannot exceed the 5MB size limit.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      send({
        url: reader.result as string,
        name: file.name,
        type: file.type,
      });
      toast.success(`Attached and sent: ${file.name}`);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
    } catch {
      return "00:00";
    }
  };

  // Handle Dialog Creation Logic
  const handleCreate = () => {
    if (createType === "chat") {
      if (!newChatStaffId) return;
      setActive(newChatStaffId);
      setTab("chats");
      setIsCreateOpen(false);
      setShowChatList(false);
      toast.success("Direct chat initiated");
    } else if (createType === "group") {
      if (!newGroupName.trim()) return;
      const gid = `g_${Date.now()}`;
      const newGroup: GroupChat = {
        id: gid,
        name: newGroupName,
        members: 5,
        description: newGroupDesc || "No description provided."
      };
      setGroups([...groups, newGroup]);
      setActive(gid);
      setTab("groups");
      setIsCreateOpen(false);
      setShowChatList(false);
      toast.success(`Group "${newGroupName}" created!`);
    } else if (createType === "alert") {
      if (!newAlertTitle.trim() || !newAlertBody.trim()) return;
      const aid = `a_${Date.now()}`;
      const newAlert: SystemAlert = {
        id: aid,
        title: newAlertTitle,
        body: newAlertBody,
        createdAt: new Date().toISOString(),
        type: newAlertSeverity
      };
      setAlerts([newAlert, ...alerts]);
      setActive(aid);
      setTab("alerts");
      setIsCreateOpen(false);
      setShowChatList(false);
      toast.success("System broadcast alert posted");
    }
  };

  // Quick reset when tabs change
  const handleTabChange = (t: "chats" | "groups" | "alerts") => {
    setTab(t);
    setQ("");
    if (t === "chats") {
      const first = staff.find((s) => s.staffId !== user?.staffId);
      setActive(first?.staffId || "");
    } else if (t === "groups") {
      setActive(groups[0]?.id || "");
    } else if (t === "alerts") {
      setActive(alerts[0]?.id || "");
    }
  };

  if (loading || !user) {
    return <Loader />;
  }

  return (
    <AppShell title="Communication Hub">
      {/* Main Containers grid */}
      <div className="h-[calc(100vh-15rem)] min-h-[500px] w-full grid grid-cols-1 md:grid-cols-[340px_1fr] gap-4 md:gap-6">
        
        {/* Left Card: Messages Sidebar */}
        <div className={`bg-white rounded-3xl border border-slate-100 shadow-xl flex flex-col h-full overflow-hidden ${
          showChatList ? "flex" : "hidden md:flex"
        }`}>
          {/* Header row with Title + Plus Icon */}
          <div className="p-4 flex items-center justify-between shrink-0">
            <h2 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
              <MessageSquare className="size-5 text-[#1e293b] stroke-[2.5px]" /> Messages
            </h2>
            <button
              onClick={() => {
                setCreateType(tab === "chats" ? "chat" : tab === "groups" ? "group" : "alert");
                setIsCreateOpen(true);
              }}
              className="size-7 rounded-lg hover:bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-all"
              title="New chat/group/alert"
            >
              <Plus className="size-4" />
            </button>
          </div>

          {/* Search container */}
          <div className="px-4 pb-3 shrink-0">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={tab === "chats" ? "Search staff..." : tab === "groups" ? "Search groups..." : "Search alerts..."}
                className="pl-9.5 h-10 rounded-2xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50/80 focus-visible:bg-white text-xs font-semibold focus-visible:border-slate-200"
              />
            </div>
          </div>

          {/* Segmented Filter Tab pills */}
          <div className="px-4 pb-3 shrink-0">
            <div className="flex bg-slate-50 dark:bg-slate-900 border border-slate-100 rounded-2xl p-1 text-[11px] font-bold text-slate-600">
              <button
                onClick={() => handleTabChange("chats")}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl transition-all duration-200 ${
                  tab === "chats"
                    ? "bg-white text-slate-800 shadow-sm border border-slate-100"
                    : "text-slate-500 hover:text-slate-800 hover:bg-white/40"
                }`}
              >
                <MessageSquare className="size-3.5" />
                Chats
              </button>
              <button
                onClick={() => handleTabChange("groups")}
                className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-xl transition-all duration-200 ${
                  tab === "groups"
                    ? "bg-white text-slate-800 shadow-sm border border-slate-100"
                    : "text-slate-500 hover:text-slate-800 hover:bg-white/40"
                }`}
              >
                <span className="text-[13px] font-extrabold leading-none">#</span>
                Groups
              </button>
              <button
                onClick={() => handleTabChange("alerts")}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl transition-all duration-200 ${
                  tab === "alerts"
                    ? "bg-white text-slate-800 shadow-sm border border-slate-100"
                    : "text-slate-500 hover:text-slate-800 hover:bg-white/40"
                }`}
              >
                <Megaphone className="size-3.5" />
                Alerts
              </button>
            </div>
          </div>

          {/* Content Lists Scroll Container */}
          <div className="flex-1 overflow-y-auto px-2 space-y-1 pb-4">
            
            {/* Chats list */}
            {tab === "chats" && contacts.map((s) => {
              const isActive = active === s.staffId;
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    setActive(s.staffId);
                    setShowChatList(false);
                  }}
                  className={`w-[calc(100%-8px)] mx-1 text-left p-3 flex items-center gap-3 rounded-2xl transition-all ${
                    isActive
                      ? "bg-slate-100 font-extrabold text-slate-900"
                      : "hover:bg-slate-50/50 text-slate-700"
                  }`}
                >
                  <div className="relative shrink-0">
                    <div className="size-10 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-xs font-semibold overflow-hidden shadow-sm">
                      {s.passport ? (
                        <img src={s.passport} alt={s.fullName} className="size-full object-cover" />
                      ) : (
                        s.fullName.split(" ").map(n => n[0]).slice(0, 2).join("")
                      )}
                    </div>
                    {/* Status green dot */}
                    {s.fullName !== "dafay" && (
                      <span className="absolute bottom-0 right-0 size-3 rounded-full bg-emerald-500 border-2 border-white shadow-sm" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold truncate">{s.fullName}</div>
                    <div className="text-xs text-slate-400 font-medium truncate mt-0.5">
                      Staff
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Groups list */}
            {tab === "groups" && groups.filter(g => g.name.toLowerCase().includes(q.toLowerCase())).map((g) => {
              const isActive = active === g.id;
              return (
                <button
                  key={g.id}
                  onClick={() => {
                    setActive(g.id);
                    setShowChatList(false);
                  }}
                  className={`w-[calc(100%-8px)] mx-1 text-left p-3 flex items-center gap-3 rounded-2xl transition-all ${
                    isActive ? "bg-slate-100 font-bold text-slate-900" : "hover:bg-slate-50/50 text-slate-700"
                  }`}
                >
                  <div className="size-10 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-sm font-extrabold ring-1 ring-slate-200/50 shrink-0">
                    #
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold truncate">{g.name}</div>
                    <div className="text-xs text-slate-400 truncate mt-0.5">{g.members} members</div>
                  </div>
                </button>
              );
            })}

            {/* Alerts list */}
            {tab === "alerts" && alerts.filter(a => a.title.toLowerCase().includes(q.toLowerCase())).map((a) => {
              const isActive = active === a.id;
              const severityColor = a.type === "critical" ? "bg-rose-500" : a.type === "warning" ? "bg-amber-500" : "bg-blue-500";
              return (
                <button
                  key={a.id}
                  onClick={() => {
                    setActive(a.id);
                    setShowChatList(false);
                  }}
                  className={`w-[calc(100%-8px)] mx-1 text-left p-3 flex items-center gap-3 rounded-2xl transition-all ${
                    isActive ? "bg-slate-100 font-bold text-slate-900" : "hover:bg-slate-50/50 text-slate-700"
                  }`}
                >
                  <div className={`size-10 rounded-full ${severityColor} text-white flex items-center justify-center shrink-0 shadow-sm`}>
                    <Megaphone className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold truncate">{a.title}</div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">{a.type.toUpperCase()}</div>
                  </div>
                </button>
              );
            })}

            {tab === "chats" && contacts.length === 0 && (
              <div className="text-center p-6 text-muted-foreground text-xs font-semibold">No contacts found</div>
            )}
            {tab === "groups" && groups.length === 0 && (
              <div className="text-center p-6 text-muted-foreground text-xs font-semibold">No groups found</div>
            )}
            {tab === "alerts" && alerts.length === 0 && (
              <div className="text-center p-6 text-muted-foreground text-xs font-semibold">No alerts posted</div>
            )}
          </div>
        </div>

        {/* Right Card: Active Chat Panel */}
        <div className={`bg-white rounded-3xl border border-slate-100 shadow-xl flex flex-col h-full overflow-hidden ${
          !showChatList ? "flex" : "hidden md:flex"
        }`}>
          {activeContact || activeGroup || activeAlert ? (
            <>
              {/* Active Conversation Header */}
              <div className="p-3.5 border-b border-slate-100 bg-white flex items-center justify-between shadow-sm shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowChatList(true)}
                    className="md:hidden mr-1 hover:bg-slate-100 size-9 rounded-full"
                  >
                    <ArrowLeft className="size-5 text-slate-600" />
                  </Button>
                  
                  {/* Header Avatar Display */}
                  {tab === "chats" && activeContact && (
                    <>
                      <div className="size-10 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-xs font-semibold shadow-sm overflow-hidden shrink-0">
                        {activeContact.passport ? (
                          <img src={activeContact.passport} alt={activeContact.fullName} className="size-full object-cover" />
                        ) : (
                          activeContact.fullName.split(" ").map(n => n[0]).slice(0, 2).join("")
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 truncate leading-snug">
                          {activeContact.fullName}
                        </div>
                        <div className="text-xs text-slate-400 font-semibold truncate mt-0.5">
                          {activeContact.email || "jf@gmail.com"}
                        </div>
                      </div>
                    </>
                  )}

                  {tab === "groups" && activeGroup && (
                    <>
                      <div className="size-10 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-sm font-extrabold ring-1 ring-slate-200 shrink-0">
                        #
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 truncate leading-snug">
                          {activeGroup.name}
                        </div>
                        <div className="text-xs text-slate-400 font-semibold truncate mt-0.5">
                          Group Discussion • {activeGroup.members} members
                        </div>
                      </div>
                    </>
                  )}

                  {tab === "alerts" && activeAlert && (
                    <>
                      <div className="size-10 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                        <Megaphone className="size-4.5 text-navy" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 truncate leading-snug">
                          {activeAlert.title}
                        </div>
                        <div className="text-xs text-slate-400 font-semibold truncate mt-0.5">
                          System Broadcast Announcement
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Header Actions */}
                {tab !== "alerts" && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleInitiateCall("voice")}
                      className="hover:bg-slate-50 text-slate-600 size-9 rounded-full"
                    >
                      <Phone className="size-4.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleInitiateCall("video")}
                      className="hover:bg-slate-50 text-slate-600 size-9 rounded-full"
                    >
                      <Video className="size-4.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => toast.info("Settings details view")}
                      className="hover:bg-slate-50 text-slate-600 size-9 rounded-full"
                    >
                      <HelpCircle className="size-4.5" />
                    </Button>
                  </div>
                )}
              </div>

              {/* Chat Message Thread Feed / Alert Body Details */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/10">
                
                {/* Standard Message View */}
                {tab !== "alerts" && (
                  <>
                    {activeMessages.length === 0 && (
                      <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-xs space-y-1.5 opacity-60">
                        <MessageSquare className="size-8 text-slate-300" />
                        <span>Send a message to start conversing with {tab === "chats" ? activeContact?.fullName.split(" ")[0] : activeGroup?.name}</span>
                      </div>
                    )}
                    
                    {activeMessages.map((m, i) => {
                      const isMe = m.from === user!.staffId;
                      const sender = (s: string) => staff.find((st: Staff) => st.staffId === s);
                      const senderName = m.from === "system_bot" ? "System Bot" : (sender(m.from)?.fullName || m.from);
                      const senderPass = sender(m.from)?.passport;
                      
                      return (
                        <div key={m.id || i} className={`flex w-full ${isMe ? "justify-end" : "justify-start"}`}>
                          <div className={`flex gap-2.5 max-w-[75%] items-end ${isMe ? "flex-row-reverse" : "flex-row"}`}>
                            {/* Avatar for other people */}
                            {!isMe && (
                              <div className="size-6.5 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-[9px] font-bold shrink-0 shadow-sm overflow-hidden" title={senderName}>
                                {senderPass ? (
                                  <img src={senderPass} alt={senderName} className="size-full object-cover" />
                                ) : (
                                  senderName.split(" ").map(n => n[0]).slice(0, 2).join("")
                                )}
                              </div>
                            )}
                            
                            <div
                              className={`rounded-2xl px-4 py-2.5 text-sm shadow-sm leading-relaxed break-words whitespace-pre-wrap ${
                                isMe
                                  ? "bg-navy text-navy-foreground rounded-tr-none"
                                  : "bg-white border border-slate-100 rounded-tl-none text-slate-800"
                              }`}
                            >
                              {/* Display sender's name in group chats */}
                              {tab === "groups" && !isMe && (
                                <div className="text-[10px] font-bold text-navy/70 mb-1">
                                  {senderName}
                                </div>
                              )}
                              
                              {/* Message body text */}
                              {m.body && <div className="mb-0.5">{m.body}</div>}

                              {/* Document/Image/Audio Renderers */}
                              {m.attachmentUrl && (
                                <div className="mt-2 p-2 rounded-lg bg-black/5 dark:bg-white/5 border border-slate-100 max-w-sm overflow-hidden">
                                  {m.attachmentType?.startsWith("image/") ? (
                                    <div className="space-y-1.5">
                                      <img src={m.attachmentUrl} alt={m.attachmentName} className="max-h-40 rounded object-contain max-w-full" />
                                      <a href={m.attachmentUrl} download={m.attachmentName} className="text-[10px] underline flex items-center gap-1 mt-1 text-sky-400">
                                        <Download className="size-3" /> Download image
                                      </a>
                                    </div>
                                  ) : m.attachmentType?.startsWith("audio/") ? (
                                    <div className="space-y-1 p-1">
                                      <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                                        <Mic className="size-3 text-[#1e293b] shrink-0" />
                                        <span>Voice Note</span>
                                      </p>
                                      <audio
                                        src={m.attachmentUrl}
                                        controls
                                        className="w-full max-w-xs h-9 mt-1 block"
                                      />
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2">
                                      <FileText className="size-8 text-navy shrink-0" />
                                      <div className="min-w-0 flex-1">
                                        <p className="text-xs truncate font-medium text-foreground">{m.attachmentName}</p>
                                        <a href={m.attachmentUrl} download={m.attachmentName} className="text-[10px] underline text-sky-400 mt-0.5 block">
                                          Download document
                                        </a>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}

                              <div className={`text-[9px] opacity-60 mt-1 text-right font-mono ${
                                isMe ? "text-white/80" : "text-slate-400"
                              }`}>
                                {formatTime(m.createdAt)}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </>
                )}

                {/* System Alert Details View */}
                {tab === "alerts" && activeAlert && (
                  <div className="max-w-2xl mx-auto py-8 px-4 space-y-6">
                    <Card className={`p-6 border rounded-2xl shadow-sm bg-white ${
                      activeAlert.type === "critical"
                        ? "border-rose-100"
                        : activeAlert.type === "warning"
                        ? "border-amber-100"
                        : "border-blue-100"
                    }`}>
                      <div className="flex items-start gap-4">
                        <div className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${
                          activeAlert.type === "critical"
                            ? "bg-rose-50 text-rose-600"
                            : activeAlert.type === "warning"
                            ? "bg-amber-50 text-amber-600"
                            : "bg-blue-50 text-blue-600"
                        }`}>
                          <AlertCircle className="size-5" />
                        </div>
                        <div className="space-y-1.5 flex-1">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            activeAlert.type === "critical"
                              ? "bg-rose-50 text-rose-700"
                              : activeAlert.type === "warning"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-blue-50 text-blue-700"
                          }`}>
                            {activeAlert.type} alert
                          </span>
                          <h3 className="text-base font-black text-slate-800 tracking-tight pt-1">
                            {activeAlert.title}
                          </h3>
                          <p className="text-xs text-slate-400 font-medium">
                            Posted {new Date(activeAlert.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      
                      <div className="mt-6 pt-6 border-t border-slate-100 text-sm font-semibold leading-relaxed text-slate-600 space-y-3">
                        <p>{activeAlert.body}</p>
                      </div>
                    </Card>
                    
                    <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex gap-3 items-center text-xs text-slate-500 font-bold">
                      <Info className="size-4 text-slate-400 shrink-0" />
                      Broadcast alerts are system-wide notices. Standard users cannot reply to system alerts.
                    </div>
                  </div>
                )}

              </div>

              {/* Message Input Box for chats/groups */}
              {tab !== "alerts" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    send();
                  }}
                  className="p-3.5 border-t border-slate-100 bg-white flex items-center gap-3 shrink-0 relative"
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleAttachmentChange}
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                    className="hidden"
                  />
                  
                  {/* Left attachment + emoji button group */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => fileInputRef.current?.click()}
                      className="hover:bg-slate-50 text-slate-400 hover:text-slate-600 size-9 rounded-full"
                    >
                      <Paperclip className="size-4.5" />
                    </Button>
                    
                    <div className="relative">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                        className={`hover:bg-slate-50 text-slate-400 hover:text-slate-600 size-9 rounded-full ${showEmojiPicker ? "bg-slate-100 text-slate-600" : ""}`}
                      >
                        <Smile className="size-4.5" />
                      </Button>

                      {showEmojiPicker && (
                        <div className="absolute bottom-12 left-0 bg-white border border-slate-150 shadow-2xl rounded-2xl p-3 w-64 z-50 animate-fade-in text-slate-800">
                          <div className="flex justify-between items-center pb-2 mb-2 border-b border-slate-100 text-xs font-extrabold text-slate-500">
                            <span>Select Emoji</span>
                            <button type="button" onClick={() => setShowEmojiPicker(false)} className="hover:text-slate-800">✕</button>
                          </div>
                          <div className="grid grid-cols-6 gap-1.5 max-h-48 overflow-y-auto pr-1">
                            {["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇", "🙂", "🙃", "😉", "😌", "😍", "🥰", "😘", "😗", "😙", "😚", "😋", "😛", "😝", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🥸", "🤩", "🥳", "😏", "😒", "😞", "😔", "😟", "😕", "🙁", "☹️", "😣", "😖", "😫", "😩", "🥺", "😢", "😭", "😤", "😠", "😡", "🤬", "🤯", "😳", "🥵", "🥶", "😱", "😨", "😰", "😥", "😓", "🤗", "🤔", "💡", "🌟", "🎉", "🔥", "🤝", "👍", "👎", "👊", "👏", "🙌", "🙏", "❤️", "💔"].map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => {
                                  setInput((prev) => prev + emoji);
                                }}
                                className="text-xl hover:scale-125 transition-transform p-1 rounded hover:bg-slate-50 flex items-center justify-center"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Microphone button */}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={startVoiceRecording}
                      className="hover:bg-slate-50 text-slate-400 hover:text-slate-600 size-9 rounded-full"
                      title="Record voice note"
                    >
                      <Mic className="size-4.5" />
                    </Button>
                  </div>
                  
                  {isRecording ? (
                    <div className="flex-1 flex items-center justify-between bg-rose-50/50 border border-rose-100/60 rounded-full h-10 px-4 animate-pulse">
                      <div className="flex items-center gap-2 text-xs font-bold text-rose-600">
                        <span className="size-2 rounded-full bg-rose-500 animate-ping shrink-0" />
                        <span>Recording Voice Note ({formatDuration(recordingDuration)})</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {/* Cancel/Discard Button */}
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={cancelVoiceRecording}
                          className="hover:bg-rose-100 hover:text-rose-700 text-rose-500 size-8 rounded-full p-0 flex items-center justify-center"
                          title="Discard recording"
                        >
                          <X className="size-4" />
                        </Button>
                        {/* Stop and Send Button */}
                        <Button
                          type="button"
                          onClick={stopAndSendVoiceRecording}
                          className="bg-rose-600 hover:bg-rose-700 text-white size-8 rounded-full p-0 flex items-center justify-center shadow"
                          title="Send voice note"
                        >
                          <Send className="size-3.5 text-white" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Text Input */}
                      <div className="flex-1 min-w-0">
                        <Input
                          value={input}
                          onChange={(e) => setInput(e.target.value)}
                          placeholder="Type a message..."
                          className="rounded-full bg-slate-50 border-transparent focus-visible:bg-white focus-visible:border-slate-200 h-10 px-4 text-xs font-semibold"
                        />
                      </div>
                      
                      {/* Send button in blue-grey */}
                      <Button
                        type="submit"
                        className="bg-slate-450 hover:bg-slate-500 text-white rounded-xl size-10 flex items-center justify-center p-0 shrink-0 shadow-sm transition-colors"
                      >
                        <Send className="size-4.5 text-white fill-white" />
                      </Button>
                    </>
                  )}
                </form>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 bg-slate-50/20">
              <MessageSquare className="size-12 opacity-20 mb-2" />
              <span className="text-xs font-semibold">Select a chat conversation from the list to begin</span>
            </div>
          )}
        </div>

      </div>

      {/* Creation Modal for chat/groups/alerts */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-md bg-white rounded-3xl p-6 border-slate-100 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight">
              {createType === "chat" ? "Start a Direct Conversation" : createType === "group" ? "Create a Chat Group" : "Broadcast System Alert"}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 pt-2">
            
            {/* Create Direct Chat Selection */}
            {createType === "chat" && (
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700">Select Staff Recipient</Label>
                <Select value={newChatStaffId} onValueChange={setNewChatStaffId}>
                  <SelectTrigger className="w-full h-10 rounded-xl border-slate-200">
                    <SelectValue placeholder="Choose staff..." />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-slate-200 rounded-xl max-h-52">
                    {contacts.map(c => (
                      <SelectItem key={c.id} value={c.staffId}>{c.fullName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Create Group Form */}
            {createType === "group" && (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Group Name</Label>
                  <Input
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="e.g. Technical Operations Support"
                    className="h-10 rounded-xl border-slate-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Group Description</Label>
                  <Input
                    value={newGroupDesc}
                    onChange={(e) => setNewGroupDesc(e.target.value)}
                    placeholder="Brief group topic details..."
                    className="h-10 rounded-xl border-slate-200"
                  />
                </div>
              </div>
            )}

            {/* Create Alert Form */}
            {createType === "alert" && (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Alert Title</Label>
                  <Input
                    value={newAlertTitle}
                    onChange={(e) => setNewAlertTitle(e.target.value)}
                    placeholder="e.g. Critical Server Core Offline"
                    className="h-10 rounded-xl border-slate-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Broadcast Description Details</Label>
                  <Textarea
                    value={newAlertBody}
                    onChange={(e) => setNewAlertBody(e.target.value)}
                    placeholder="Provide description for users..."
                    className="rounded-xl border-slate-200 min-h-20"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Severity Level</Label>
                  <Select value={newAlertSeverity} onValueChange={(val: any) => setNewAlertSeverity(val)}>
                    <SelectTrigger className="w-full h-10 rounded-xl border-slate-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-slate-200 rounded-xl">
                      <SelectItem value="info">Information (Blue)</SelectItem>
                      <SelectItem value="warning">Warning Notice (Yellow)</SelectItem>
                      <SelectItem value="critical">Critical Severity (Red)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

          </div>

          <DialogFooter className="gap-2 pt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsCreateOpen(false)}
              className="rounded-xl h-10 font-semibold text-xs border border-slate-200"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleCreate}
              className="gradient-navy text-white hover:opacity-90 rounded-xl h-10 font-semibold text-xs px-5"
            >
              Confirm Start
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Voice/Video Calling Dialog Modal */}
      <Dialog open={!!callingMode} onOpenChange={handleEndCall}>
        <DialogContent className="max-w-md bg-slate-950 text-white border-slate-900 rounded-3xl overflow-hidden p-6 text-center">
          <div className="my-6 space-y-6 flex flex-col items-center">
            <div>
              <div className="size-20 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-xl font-bold ring-4 ring-navy/40 mx-auto">
                {activeContact?.fullName.split(" ").map(n => n[0]).slice(0, 2).join("")}
              </div>
              <h3 className="text-xl font-bold mt-4 tracking-tight">{activeContact?.fullName}</h3>
              <p className="text-xs text-slate-400 mt-1 uppercase tracking-widest">{callingMode} calling...</p>
            </div>

            {callingMode === "video" && (
              <div className="relative w-full aspect-video border border-slate-800 rounded-xl overflow-hidden bg-slate-900 shadow-inner">
                {localStream ? (
                  <video ref={localVideoRef} autoPlay playsInline muted className="size-full object-cover transform -scale-x-100" />
                ) : (
                  <div className="size-full flex items-center justify-center text-xs text-slate-500 font-bold">
                    Connecting camera feed...
                  </div>
                )}
                {callVideoDisabled && (
                  <div className="absolute inset-0 bg-slate-950 flex items-center justify-center text-xs text-slate-400">
                    Camera turned off
                  </div>
                )}
              </div>
            )}

            <div className="text-sm font-mono text-slate-300">
              {callDuration > 0 ? formatDuration(callDuration) : "Dialing..."}
            </div>

            <div className="flex justify-center gap-4 pt-4">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={toggleMute}
                className={`size-12 rounded-full border-none shadow ${
                  callMuted ? "bg-rose-600 hover:bg-rose-700 text-white" : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                }`}
              >
                {callMuted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
              </Button>

              {callingMode === "video" && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={toggleVideoEnabled}
                  className={`size-12 rounded-full border-none shadow ${
                    callVideoDisabled ? "bg-rose-600 hover:bg-rose-700 text-white" : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                  }`}
                >
                  {callVideoDisabled ? <VideoOff className="size-5" /> : <Video className="size-5" />}
                </Button>
              )}

              <Button
                type="button"
                variant="destructive"
                size="icon"
                onClick={handleEndCall}
                className="size-12 rounded-full bg-rose-600 hover:bg-rose-700 shadow"
              >
                <PhoneOff className="size-5" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
