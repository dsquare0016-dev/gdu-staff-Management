import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, uid } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Send,
  Search,
  Paperclip,
  Circle,
  MessageSquare,
  ArrowLeft,
  Phone,
  Video,
  Mic,
  MicOff,
  VideoOff,
  PhoneOff,
  Download,
  FileText,
  Megaphone,
  Smile,
  Plus,
  HelpCircle,
  AlertCircle,
  Info,
  MoreHorizontal,
  X,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import type { ChatMessage, Staff, ChatGroup, ChatGroupMember } from "@/lib/types";
import { toast } from "sonner";
import { Loader } from "@/components/Loader";
import { useBranding } from "@/lib/branding";
import insforgeClient from "@/lib/insforgeClient";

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

  const [staff, _, loadingStaff, errorStaff] = useCollection("staff");
  const [chatGroups, setChatGroups, loadingGroups, errorGroups] = useCollection("chatGroups");
  const [chatGroupMembers, setChatGroupMembers, loadingMembers, errorMembers] =
    useCollection("chatGroupMembers");

  const [q, setQ] = useState("");
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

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
  const [initialGroupMembers, setInitialGroupMembers] = useState<string[]>([]);
  const [newAlertTitle, setNewAlertTitle] = useState("");
  const [newAlertBody, setNewAlertBody] = useState("");
  const [newAlertSeverity, setNewAlertSeverity] = useState<"critical" | "warning" | "info">("info");
  const [newChatStaffId, setNewChatStaffId] = useState("");

  // Group Settings management states
  const [isGroupSettingsOpen, setIsGroupSettingsOpen] = useState(false);
  const [activeGroupRename, setActiveGroupRename] = useState("");
  const [activeGroupDesc, setActiveGroupDesc] = useState("");
  const [newGroupMemberId, setNewGroupMemberId] = useState("");

  // Voice Note preview state
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [recordedAudioBlob, setRecordedAudioBlob] = useState<Blob | null>(null);

  // Derive groups dynamically from database
  const groups = (chatGroups || []).map((g) => {
    const memberCount = (chatGroupMembers || []).filter((m) => m.groupId === g.id).length;
    return {
      id: g.id,
      name: g.name,
      description: g.description,
      members: memberCount,
      createdBy: g.createdBy,
      createdAt: g.createdAt,
    };
  });

  const visibleGroups = groups.filter((g) => {
    const isUserMember = chatGroupMembers?.some(
      (m) => m.groupId === g.id && m.staffId === user?.staffId,
    );
    const isAdminOrSuper = user && ["super_admin", "admin"].includes(user.role);
    return isUserMember || isAdminOrSuper;
  });

  // Alerts State
  const [alerts, setAlerts, loadingAlerts] = useCollection("systemAlerts");

  // Exclude current user from contact list
  const contacts = user
    ? staff
        .filter(
          (s) => s.staffId !== user.staffId && s.fullName.toLowerCase().includes(q.toLowerCase()),
        )
        .slice(0, 30)
    : [];

  // Set default active contact to the first other staff member
  const [active, setActive] = useState<string>(() => {
    const firstOther = staff.find((s) => s.staffId !== user?.staffId);
    return firstOther?.staffId || "";
  });

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [loadingChat, setLoadingChat] = useState(true);

  // Fetch and subscribe to chat messages
  useEffect(() => {
    if (!user) return;

    let isMounted = true;
    const fetchMessages = async () => {
      try {
        const { data, error } = await insforgeClient.database
          .from("chat_messages")
          .select("id, from_staff_id, to_staff_id, body, created_at, attachment_url, attachment_name, attachment_type")
          .order("created_at", { ascending: true });

        if (error) throw error;

        if (isMounted && data) {
          const mapped: ChatMessage[] = data.map((db) => {
            return {
              id: db.id,
              from: db.from_staff_id,
              to: db.to_staff_id,
              body: db.body || "",
              createdAt: db.created_at,
              deliveryStatus: "sent",
              messageType: db.attachment_url
                ? db.attachment_type?.startsWith("audio")
                  ? "voice"
                  : "file"
                : "text",
              read: true,
              attachmentUrl: db.attachment_url || null,
              attachmentName: db.attachment_name || (db.attachment_url ? "Attachment" : null),
              attachmentType: db.attachment_type || null,
            };
          });
          setChatMessages((prev) => {
            // Keep local failed or sending messages that are not yet returned by the database fetch
            const pendingMessages = prev.filter(
              (m) =>
                (m.deliveryStatus === "failed" || m.deliveryStatus === "sending") &&
                !mapped.some((dbMsg) => dbMsg.id === m.id)
            );
            return [...mapped, ...pendingMessages];
          });
        }
      } catch (err) {
        console.error("Failed to fetch messages:", err);
      } finally {
        if (isMounted) setLoadingChat(false);
      }
    };

    fetchMessages();

    const intervalId = setInterval(fetchMessages, 5000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [user]);

  // Mobile layout state: controls whether to show contact list (true) or conversation pane (false) on mobile
  const [showChatList, setShowChatList] = useState(true);

  // Get active item details based on the current active ID
  const activeContact = staff.find((s) => s.staffId === active);
  const activeGroup = groups.find((g) => g.id === active);
  const activeAlert = alerts.find((a) => a.id === active);

  const groupMembersForActive = (chatGroupMembers || []).filter((m) => m.groupId === active);
  const isGroupAdmin = activeGroup
    ? activeGroup.createdBy === user?.staffId || user?.role === "super_admin"
    : false;
  const isCreatorOfActive = activeGroup ? activeGroup.createdBy === user?.staffId : false;

  // Sync edit states when active group changes
  useEffect(() => {
    if (activeGroup) {
      setActiveGroupRename(activeGroup.name);
      setActiveGroupDesc(activeGroup.description || "");
    } else {
      setActiveGroupRename("");
      setActiveGroupDesc("");
    }
  }, [active, chatGroups]);

  // Filter messages between current user and active contact or active group
  const activeMessages = user
    ? chatMessages.filter(
        (m) =>
          (tab === "chats" &&
            ((m.from === user.staffId && m.to === active) ||
              (m.from === active && m.to === user.staffId))) ||
          (tab === "groups" && m.to === active),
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
      (m) => m.from === active && m.to === user.staffId && !m.read,
    );
    if (unreadFromActive) {
      // Async push to DB
      insforgeClient.database
        .from("chat_messages")
        .update({ read_at: new Date().toISOString() })
        .eq("sender_id", active)
        .eq("receiver_id", user.staffId)
        .is("read_at", null)
        .then(({ error }) => {
          if (error) console.error("Failed to mark messages as read:", error);
        });
    }
  }, [chatMessages, active, user, tab]);

  useEffect(() => {
    if (!active && staff.length > 0) {
      const firstOther = staff.find((s) => s.staffId !== user?.staffId);
      if (firstOther) {
        setActive(firstOther.staffId);
      }
    }
  }, [staff, active, user]);

  const errorData = errorStaff || errorGroups;

  if (loading || loadingStaff) {
    return <Loader />;
  }

  if (errorData) {
    return (
      <AppShell title="Communication Center">
        <div className="p-4 text-red-600 bg-red-100 rounded">
          Failed to load chat data: {errorData}
        </div>
      </AppShell>
    );
  }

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

    if (!navigator.mediaDevices) {
      stopDialTone();
      toast.error("Calling is not supported in this browser or requires a secure connection (HTTPS or localhost).");
      return;
    }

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
      if (!navigator.mediaDevices) {
        toast.error("Audio recording is not supported in this browser or requires a secure connection (HTTPS or localhost).");
        return;
      }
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

  const stopVoiceRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") return;

    recorder.onstop = () => {
      const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
      const audioUrl = URL.createObjectURL(audioBlob);
      setRecordedAudioUrl(audioUrl);
      setRecordedAudioBlob(audioBlob);
      recorder.stream.getTracks().forEach((t) => t.stop());
    };

    recorder.stop();
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    setIsRecording(false);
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
    setRecordedAudioUrl(null);
    setRecordedAudioBlob(null);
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
  // Send textual/attachment messages
  const handleSendMessage = async (
    e?: React.FormEvent | React.KeyboardEvent,
    attachmentData?: { url: string; name: string; type: string },
    retryMsgId?: string,
  ) => {
    e?.preventDefault();
    e?.stopPropagation();

    if (!input.trim() && !attachmentData && !retryMsgId) return;
    if (!active) return;

    let newMsg: ChatMessage;

    if (retryMsgId) {
      newMsg = chatMessages.find((m) => m.id === retryMsgId)!;
      if (!newMsg) return;
      setChatMessages((prev) =>
        prev.map((m) => (m.id === retryMsgId ? { ...m, deliveryStatus: "sending" } : m)),
      );
    } else {
      newMsg = {
        id: uid(),
        from: user!.staffId,
        to: active,
        body: input,
        createdAt: new Date().toISOString(),
        attachmentUrl: attachmentData?.url,
        attachmentName: attachmentData?.name,
        attachmentType: attachmentData?.type,
        deliveryStatus: "sending",
        messageType: attachmentData
          ? attachmentData.type.startsWith("audio")
            ? "voice"
            : "file"
          : "text",
      };
      setChatMessages((prev) => [...prev, newMsg]);
      setInput("");
    }

    try {
      const dbPayload = {
        id: newMsg.id,
        from_staff_id: newMsg.from,
        to_staff_id: newMsg.to,
        body: newMsg.body || "",
        created_at: newMsg.createdAt,
        attachment_url: newMsg.attachmentUrl || null,
        attachment_name: newMsg.attachmentName || null,
        attachment_type: newMsg.attachmentType || null,
      };

      const { error } = await insforgeClient.database.from("chat_messages").insert([dbPayload]);
      if (error) throw error;

      setChatMessages((prev) =>
        prev.map((m) => (m.id === newMsg.id ? { ...m, deliveryStatus: "sent" } : m)),
      );
    } catch (e) {
      console.error("Message delivery exception:", e);
      setChatMessages((prev) =>
        prev.map((m) => (m.id === newMsg.id ? { ...m, deliveryStatus: "failed" } : m)),
      );
    }
  };

  // Upload attachment file handler (Max 5MB)
  const handleAttachmentChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("File attachments cannot exceed the 5MB size limit.");
      e.target.value = "";
      return;
    }

    toast.info(`Uploading ${file.name}...`);
    const fileExt = file.name.split(".").pop() || "";
    const fileName = `${uid()}.${fileExt}`;
    const filePath = `${user?.staffId}/${fileName}`;

    try {
      const bucketName = file.type.startsWith("image") ? "chat-images" : "documents";

      const { error: uploadError } = await insforgeClient.storage
        .from(bucketName)
        .upload(filePath, file);

      if (uploadError) {
        console.error("Storage upload error:", uploadError);
        toast.error(`Upload failed: ${uploadError.message || "Bucket missing or permission denied"}`);
        return;
      }

      const { data } = insforgeClient.storage
        .from(bucketName)
        .getPublicUrl(filePath);

      if (!data?.publicUrl) throw new Error("Failed to get public URL");

      handleSendMessage(undefined, {
        url: data.publicUrl,
        name: file.name,
        type: file.type,
      });
      toast.success(`Attached and sent: ${file.name}`);
    } catch (err: any) {
      console.error("Storage upload exception:", err);
      toast.error(`Failed to upload attachment: ${err.message || "Storage unavailable"}`);
    } finally {
      e.target.value = "";
    }
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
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
      const newGroup: ChatGroup = {
        id: gid,
        name: newGroupName,
        description: newGroupDesc || "No description provided.",
        createdBy: user!.staffId,
        createdAt: new Date().toISOString(),
      };

      setChatGroups([...(chatGroups || []), newGroup]);

      const adminMember: ChatGroupMember = {
        id: `gm_${uid()}`,
        groupId: gid,
        staffId: user!.staffId,
        role: "admin",
        joinedAt: new Date().toISOString(),
      };

      const otherMembers: ChatGroupMember[] = initialGroupMembers.map((sid) => ({
        id: `gm_${uid()}`,
        groupId: gid,
        staffId: sid,
        role: "member",
        joinedAt: new Date().toISOString(),
      }));

      setChatGroupMembers([...(chatGroupMembers || []), adminMember, ...otherMembers]);

      setActive(gid);
      setTab("groups");
      setIsCreateOpen(false);
      setShowChatList(false);
      setNewGroupName("");
      setNewGroupDesc("");
      setInitialGroupMembers([]);
      toast.success(`Group "${newGroupName}" created!`);
    } else if (createType === "alert") {
      if (!newAlertTitle.trim() || !newAlertBody.trim()) return;
      const aid = `a_${Date.now()}`;
      const newAlert: SystemAlert = {
        id: aid,
        title: newAlertTitle,
        body: newAlertBody,
        createdAt: new Date().toISOString(),
        type: newAlertSeverity,
      };
      setAlerts([newAlert, ...alerts]);
      setActive(aid);
      setTab("alerts");
      setIsCreateOpen(false);
      setShowChatList(false);
      toast.success("System broadcast alert posted");
    }
  };

  const handleUpdateGroupMeta = () => {
    if (!activeGroup || !activeGroupRename.trim()) return;
    const updated = chatGroups.map((g) =>
      g.id === activeGroup.id ? { ...g, name: activeGroupRename, description: activeGroupDesc } : g,
    );
    setChatGroups(updated);
    toast.success("Group configuration updated!");
  };

  const handleRemoveGroupMember = (staffId: string) => {
    if (!activeGroup) return;
    const updated = chatGroupMembers.filter(
      (m) => !(m.groupId === activeGroup.id && m.staffId === staffId),
    );
    setChatGroupMembers(updated);
    toast.success("Group member removed successfully");
  };

  const handleAddGroupMember = () => {
    if (!activeGroup || !newGroupMemberId) return;
    const exists = chatGroupMembers.some(
      (m) => m.groupId === activeGroup.id && m.staffId === newGroupMemberId,
    );
    if (exists) {
      toast.error("User is already in this group");
      return;
    }
    const newMember: ChatGroupMember = {
      id: `gm_${uid()}`,
      groupId: activeGroup.id,
      staffId: newGroupMemberId,
      role: "member",
      joinedAt: new Date().toISOString(),
    };
    setChatGroupMembers([...chatGroupMembers, newMember]);
    setNewGroupMemberId("");
    toast.success("Member added to group");
  };

  const handleLeaveGroup = () => {
    if (!activeGroup) return;
    const updated = chatGroupMembers.filter(
      (m) => !(m.groupId === activeGroup.id && m.staffId === user!.staffId),
    );
    setChatGroupMembers(updated);
    setIsGroupSettingsOpen(false);
    setActive("");
    toast.success("You have left the group");
  };

  const handleDeleteGroup = () => {
    if (!activeGroup) return;
    if (
      confirm(
        `Are you sure you want to delete the group "${activeGroup.name}"? This action is permanent.`,
      )
    ) {
      setChatGroups(chatGroups.filter((g) => g.id !== activeGroup.id));
      setChatGroupMembers(chatGroupMembers.filter((m) => m.groupId !== activeGroup.id));
      setIsGroupSettingsOpen(false);
      setActive("");
      toast.success("Group deleted successfully");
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
        <div
          className={`bg-white rounded-3xl border border-slate-100 shadow-xl flex flex-col h-full overflow-hidden ${
            showChatList ? "flex" : "hidden md:flex"
          }`}
        >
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
                placeholder={
                  tab === "chats"
                    ? "Search staff..."
                    : tab === "groups"
                      ? "Search groups..."
                      : "Search alerts..."
                }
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
            {tab === "chats" &&
              contacts.map((s) => {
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
                          <img
                            src={s.passport}
                            alt={s.fullName}
                            className="size-full object-cover"
                          />
                        ) : (
                          s.fullName
                            .split(" ")
                            .map((n: string) => n[0])
                            .slice(0, 2)
                            .join("")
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
            {tab === "groups" &&
              visibleGroups
                .filter((g) => g.name.toLowerCase().includes(q.toLowerCase()))
                .map((g) => {
                  const isActive = active === g.id;
                  return (
                    <button
                      key={g.id}
                      onClick={() => {
                        setActive(g.id);
                        setShowChatList(false);
                      }}
                      className={`w-[calc(100%-8px)] mx-1 text-left p-3 flex items-center gap-3 rounded-2xl transition-all ${
                        isActive
                          ? "bg-slate-100 font-bold text-slate-900"
                          : "hover:bg-slate-50/50 text-slate-700"
                      }`}
                    >
                      <div className="size-10 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-sm font-extrabold ring-1 ring-slate-200/50 shrink-0">
                        #
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold truncate">{g.name}</div>
                        <div className="text-xs text-slate-400 truncate mt-0.5">
                          {g.members} members
                        </div>
                      </div>
                    </button>
                  );
                })}

            {/* Alerts list */}
            {tab === "alerts" &&
              alerts
                .filter((a) => a.title.toLowerCase().includes(q.toLowerCase()))
                .map((a) => {
                  const isActive = active === a.id;
                  const severityColor =
                    a.type === "critical"
                      ? "bg-rose-500"
                      : a.type === "warning"
                        ? "bg-amber-500"
                        : "bg-blue-500";
                  return (
                    <button
                      key={a.id}
                      onClick={() => {
                        setActive(a.id);
                        setShowChatList(false);
                      }}
                      className={`w-[calc(100%-8px)] mx-1 text-left p-3 flex items-center gap-3 rounded-2xl transition-all ${
                        isActive
                          ? "bg-slate-100 font-bold text-slate-900"
                          : "hover:bg-slate-50/50 text-slate-700"
                      }`}
                    >
                      <div
                        className={`size-10 rounded-full ${severityColor} text-white flex items-center justify-center shrink-0 shadow-sm`}
                      >
                        <Megaphone className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold truncate">{a.title}</div>
                        <div className="text-[10px] text-slate-400 truncate mt-0.5">
                          {a.type.toUpperCase()}
                        </div>
                      </div>
                    </button>
                  );
                })}

            {tab === "chats" && contacts.length === 0 && (
              <div className="text-center p-6 text-muted-foreground text-xs font-semibold">
                No contacts found
              </div>
            )}
            {tab === "groups" && groups.length === 0 && (
              <div className="text-center p-6 text-muted-foreground text-xs font-semibold">
                No groups found
              </div>
            )}
            {tab === "alerts" && alerts.length === 0 && (
              <div className="text-center p-6 text-muted-foreground text-xs font-semibold">
                No alerts posted
              </div>
            )}
          </div>
        </div>

        {/* Right Card: Active Chat Panel */}
        <div
          className={`bg-white rounded-3xl border border-slate-100 shadow-xl flex flex-col h-full overflow-hidden ${
            !showChatList ? "flex" : "hidden md:flex"
          }`}
        >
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
                          <img
                            src={activeContact.passport}
                            alt={activeContact.fullName}
                            className="size-full object-cover"
                          />
                        ) : (
                          activeContact.fullName
                            .split(" ")
                            .map((n: string) => n[0])
                            .slice(0, 2)
                            .join("")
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
                      <Send className="size-4 mr-2" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleInitiateCall("video")}
                      className="hover:bg-slate-50 text-slate-600 size-9 rounded-full"
                    >
                      <Video className="size-4.5" />
                    </Button>
                    {tab === "groups" ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setIsGroupSettingsOpen(true)}
                        className="hover:bg-slate-50 text-slate-600 size-9 rounded-full"
                        title="Group Settings & Members"
                      >
                        <MoreHorizontal className="size-4.5" />
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => toast.info("Settings details view")}
                        className="hover:bg-slate-50 text-slate-600 size-9 rounded-full"
                      >
                        <HelpCircle className="size-4.5" />
                      </Button>
                    )}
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
                        <span>
                          Send a message to start conversing with{" "}
                          {tab === "chats"
                            ? activeContact?.fullName.split(" ")[0]
                            : activeGroup?.name}
                        </span>
                      </div>
                    )}

                    {activeMessages.map((m, i) => {
                      const isMe = m.from === user!.staffId;
                      const sender = (s: string) => staff.find((st: Staff) => st.staffId === s);
                      const senderName =
                        m.from === "system_bot" ? "System Bot" : sender(m.from)?.fullName || m.from;
                      const senderPass = sender(m.from)?.passport;

                      return (
                        <div
                          key={m.id || i}
                          className={`flex w-full ${isMe ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`flex gap-2.5 max-w-[75%] items-end ${isMe ? "flex-row-reverse" : "flex-row"}`}
                          >
                            {/* Avatar for other people */}
                            {!isMe && (
                              <div
                                className="size-6.5 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-[9px] font-bold shrink-0 shadow-sm overflow-hidden"
                                title={senderName}
                              >
                                {senderPass ? (
                                  <img
                                    src={senderPass}
                                    alt={senderName}
                                    className="size-full object-cover"
                                  />
                                ) : (
                                  senderName
                                    .split(" ")
                                    .map((n: string) => n[0])
                                    .slice(0, 2)
                                    .join("")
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
                                      <img
                                        src={m.attachmentUrl}
                                        alt={m.attachmentName}
                                        className="max-h-40 rounded object-contain max-w-full"
                                      />
                                      <a
                                        href={m.attachmentUrl}
                                        download={m.attachmentName}
                                        className="text-[10px] underline flex items-center gap-1 mt-1 text-sky-400"
                                      >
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
                                        <p className="text-xs truncate font-medium text-foreground">
                                          {m.attachmentName}
                                        </p>
                                        <a
                                          href={m.attachmentUrl}
                                          download={m.attachmentName}
                                          className="text-[10px] underline text-sky-400 mt-0.5 block"
                                        >
                                          Download document
                                        </a>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}

                              <div
                                className={`text-[9px] mt-1 text-right font-mono flex items-center justify-end gap-1.5 ${
                                  isMe ? "text-white/80" : "text-slate-400 opacity-60"
                                }`}
                              >
                                <span>{formatTime(m.createdAt)}</span>
                                {isMe && (
                                  <span className="flex items-center">
                                    {m.deliveryStatus === "sending" && (
                                      <span className="opacity-70 italic">Sending...</span>
                                    )}
                                    {m.deliveryStatus === "sent" && <span>✓ Sent</span>}
                                    {m.deliveryStatus === "delivered" && <span>✓✓ Delivered</span>}
                                    {m.deliveryStatus === "read" && <span>✓✓ Read</span>}
                                    {m.deliveryStatus === "failed" && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleSendMessage(undefined, undefined, m.id)
                                        }
                                        className="text-red-300 hover:text-red-100 font-bold ml-1"
                                      >
                                        Failed — tap to retry
                                      </button>
                                    )}
                                  </span>
                                )}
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
                    <Card
                      className={`p-6 border rounded-2xl shadow-sm bg-white ${
                        activeAlert.type === "critical"
                          ? "border-rose-100"
                          : activeAlert.type === "warning"
                            ? "border-amber-100"
                            : "border-blue-100"
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div
                          className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${
                            activeAlert.type === "critical"
                              ? "bg-rose-50 text-rose-600"
                              : activeAlert.type === "warning"
                                ? "bg-amber-50 text-amber-600"
                                : "bg-blue-50 text-blue-600"
                          }`}
                        >
                          <AlertCircle className="size-5" />
                        </div>
                        <div className="space-y-1.5 flex-1">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                              activeAlert.type === "critical"
                                ? "bg-rose-50 text-rose-700"
                                : activeAlert.type === "warning"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-blue-50 text-blue-700"
                            }`}
                          >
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
                      Broadcast alerts are system-wide notices. Standard users cannot reply to
                      system alerts.
                    </div>
                  </div>
                )}
              </div>

              {/* Message Input Box for chats/groups */}
              {tab !== "alerts" && (
                <div className="p-3.5 border-t border-slate-100 bg-white flex items-center gap-3 shrink-0 relative">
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
                            <button
                              type="button"
                              onClick={() => setShowEmojiPicker(false)}
                              className="hover:text-slate-800"
                            >
                              ✕
                            </button>
                          </div>
                          <div className="grid grid-cols-6 gap-1.5 max-h-48 overflow-y-auto pr-1">
                            {[
                              "😀",
                              "😃",
                              "😄",
                              "😁",
                              "😆",
                              "😅",
                              "😂",
                              "🤣",
                              "😊",
                              "😇",
                              "🙂",
                              "🙃",
                              "😉",
                              "😌",
                              "😍",
                              "🥰",
                              "😘",
                              "😗",
                              "😙",
                              "😚",
                              "😋",
                              "😛",
                              "😝",
                              "😜",
                              "🤪",
                              "🤨",
                              "🧐",
                              "🤓",
                              "😎",
                              "🥸",
                              "🤩",
                              "🥳",
                              "😏",
                              "😒",
                              "😞",
                              "😔",
                              "😟",
                              "😕",
                              "🙁",
                              "☹️",
                              "😣",
                              "😖",
                              "😫",
                              "😩",
                              "🥺",
                              "😢",
                              "😭",
                              "😤",
                              "😠",
                              "😡",
                              "🤬",
                              "🤯",
                              "😳",
                              "🥵",
                              "🥶",
                              "😱",
                              "😨",
                              "😰",
                              "😥",
                              "😓",
                              "🤗",
                              "🤔",
                              "💡",
                              "🌟",
                              "🎉",
                              "🔥",
                              "🤝",
                              "👍",
                              "👎",
                              "👊",
                              "👏",
                              "🙌",
                              "🙏",
                              "❤️",
                              "💔",
                            ].map((emoji) => (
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
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={cancelVoiceRecording}
                          className="hover:bg-rose-100 hover:text-rose-700 text-rose-500 size-8 rounded-full p-0 flex items-center justify-center"
                          title="Discard recording"
                        >
                          <X className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          onClick={stopVoiceRecording}
                          className="bg-rose-600 hover:bg-rose-700 text-white size-8 rounded-full p-0 flex items-center justify-center shadow"
                          title="Stop recording"
                        >
                          <MicOff className="size-3.5 text-white" />
                        </Button>
                      </div>
                    </div>
                  ) : recordedAudioUrl ? (
                    <div className="flex-1 flex items-center justify-between bg-slate-50 border border-slate-100 rounded-full h-10 px-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                        <Mic className="size-4 text-navy shrink-0" />
                        <span>Preview:</span>
                        <audio
                          src={recordedAudioUrl}
                          controls
                          className="h-6 w-36 sm:w-44 ml-1 block border-none"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            setRecordedAudioUrl(null);
                            setRecordedAudioBlob(null);
                          }}
                          className="hover:bg-rose-100 hover:text-rose-700 text-rose-500 size-8 rounded-full p-0 flex items-center justify-center"
                          title="Discard recording"
                        >
                          <X className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          onClick={async (e) => {
                            e.preventDefault();
                            if (!recordedAudioBlob) return;

                            const fileName = `voice_note_${uid()}.webm`;
                            const filePath = `${user?.staffId}/${fileName}`;
                            toast.info("Uploading voice note...");

                            try {
                              const { error: uploadError } = await insforgeClient.storage
                                .from("voice-notes")
                                .upload(filePath, recordedAudioBlob);

                              if (uploadError) {
                                console.error("Storage upload error:", uploadError);
                                toast.error(`Failed to upload voice note: ${uploadError.message}`);
                                return;
                              }

                              const { data } = insforgeClient.storage.from("voice-notes").getPublicUrl(filePath);
                              if (!data?.publicUrl) throw new Error("Failed to get public URL");

                              handleSendMessage(undefined, {
                                url: data.publicUrl,
                                name: `Voice Note (${formatDuration(recordingDuration || 5)}).webm`,
                                type: "audio/webm",
                              });
                              setRecordedAudioUrl(null);
                              setRecordedAudioBlob(null);
                              toast.success("Voice note sent!");
                            } catch (err) {
                              console.error("Storage upload exception:", err);
                              toast.error("Failed to upload voice note");
                            }
                          }}
                          className="bg-navy hover:bg-navy/90 text-white size-8 rounded-full p-0 flex items-center justify-center shadow"
                          title="Send voice note"
                        >
                          <Send className="size-3.5 text-white" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <form className="flex items-center w-full gap-3" onSubmit={handleSendMessage}>
                      {/* Text Input */}
                      <div className="flex-1 min-w-0">
                        <Input
                          value={input}
                          onChange={(e) => setInput(e.target.value)}
                          placeholder="Type a message..."
                          className="rounded-full bg-slate-50 border-transparent focus-visible:bg-white focus-visible:border-slate-200 h-10 px-4 text-xs font-semibold"
                        />
                      </div>

                      {/* Send button in navy */}
                      <Button
                        type="submit"
                        className="bg-navy hover:bg-navy/90 text-white rounded-xl size-10 flex items-center justify-center p-0 shrink-0 shadow-sm transition-colors opacity-100 disabled:opacity-50"
                        disabled={!input.trim()}
                      >
                        <Send className="size-4.5 text-white fill-white" />
                      </Button>
                    </form>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 bg-slate-50/20">
              <MessageSquare className="size-12 opacity-20 mb-2" />
              <span className="text-xs font-semibold">
                Select a chat conversation from the list to begin
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Creation Modal for chat/groups/alerts */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-md bg-white rounded-3xl p-6 border-slate-100 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight">
              {createType === "chat"
                ? "Start a Direct Conversation"
                : createType === "group"
                  ? "Create a Chat Group"
                  : "Broadcast System Alert"}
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
                    {contacts.map((c) => (
                      <SelectItem key={c.id} value={c.staffId}>
                        {c.fullName}
                      </SelectItem>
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
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Add Initial Members</Label>
                  <div className="border border-slate-200 rounded-xl p-2.5 max-h-36 overflow-y-auto space-y-1.5 bg-slate-50/50">
                    {staff
                      .filter((s) => s.staffId !== user!.staffId)
                      .map((s) => {
                        const isSelected = initialGroupMembers.includes(s.staffId);
                        return (
                          <label
                            key={s.id}
                            className="flex items-center gap-2 text-xs font-medium cursor-pointer p-1 hover:bg-slate-100 rounded transition-colors"
                          >
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setInitialGroupMembers([...initialGroupMembers, s.staffId]);
                                } else {
                                  setInitialGroupMembers(
                                    initialGroupMembers.filter((id) => id !== s.staffId),
                                  );
                                }
                              }}
                            />
                            <span>
                              {s.fullName} ({s.staffId})
                            </span>
                          </label>
                        );
                      })}
                  </div>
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
                  <Label className="text-xs font-bold text-slate-700">
                    Broadcast Description Details
                  </Label>
                  <Textarea
                    value={newAlertBody}
                    onChange={(e) => setNewAlertBody(e.target.value)}
                    placeholder="Provide description for users..."
                    className="rounded-xl border-slate-200 min-h-20"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Severity Level</Label>
                  <Select
                    value={newAlertSeverity}
                    onValueChange={(val: any) => setNewAlertSeverity(val)}
                  >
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
                {activeContact?.fullName
                  .split(" ")
                  .map((n: string) => n[0])
                  .slice(0, 2)
                  .join("")}
              </div>
              <h3 className="text-xl font-bold mt-4 tracking-tight">{activeContact?.fullName}</h3>
              <p className="text-xs text-slate-400 mt-1 uppercase tracking-widest">
                {callingMode} calling...
              </p>
            </div>

            {callingMode === "video" && (
              <div className="relative w-full aspect-video border border-slate-800 rounded-xl overflow-hidden bg-slate-900 shadow-inner">
                {localStream ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="size-full object-cover transform -scale-x-100"
                  />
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

            <div className="text-[10px] text-amber-500 bg-amber-500/10 p-3 rounded-2xl max-w-sm border border-amber-500/20 leading-relaxed font-semibold">
              Voice/video call setup requires realtime signaling. Chat is working, call feature
              pending backend signaling setup.
            </div>

            <div className="flex justify-center gap-4 pt-4">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={toggleMute}
                className={`size-12 rounded-full border-none shadow ${
                  callMuted
                    ? "bg-rose-600 hover:bg-rose-700 text-white"
                    : "bg-slate-800 hover:bg-slate-700 text-slate-300"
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
                    callVideoDisabled
                      ? "bg-rose-600 hover:bg-rose-700 text-white"
                      : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                  }`}
                >
                  {callVideoDisabled ? (
                    <VideoOff className="size-5" />
                  ) : (
                    <Video className="size-5" />
                  )}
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

      {/* Group Settings / Members management dialog */}
      <Dialog open={isGroupSettingsOpen} onOpenChange={setIsGroupSettingsOpen}>
        <DialogContent className="max-w-md bg-white rounded-3xl p-6 border-slate-100 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight">
              Group Management: {activeGroup?.name}
            </DialogTitle>
          </DialogHeader>

          {activeGroup && (
            <div className="space-y-4 pt-2 text-slate-700">
              {/* If user is group admin or super admin, show editable fields */}
              {isGroupAdmin ? (
                <div className="space-y-3.5 border-b pb-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-500 uppercase">Group Name</Label>
                    <Input
                      value={activeGroupRename}
                      onChange={(e) => setActiveGroupRename(e.target.value)}
                      className="h-10 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-500 uppercase">
                      Group Description
                    </Label>
                    <Input
                      value={activeGroupDesc}
                      onChange={(e) => setActiveGroupDesc(e.target.value)}
                      className="h-10 rounded-xl"
                    />
                  </div>
                  <Button
                    onClick={handleUpdateGroupMeta}
                    className="w-full bg-navy hover:bg-navy/90 text-white rounded-xl h-10 font-semibold text-xs transition-colors"
                  >
                    Save Group Settings
                  </Button>
                </div>
              ) : (
                <div className="space-y-2 border-b pb-4 text-xs font-semibold">
                  <div>
                    <span className="text-slate-400">Description:</span> {activeGroup.description}
                  </div>
                  <div>
                    <span className="text-slate-400">Created By:</span>{" "}
                    {staff.find((s) => s.staffId === activeGroup.createdBy)?.fullName ||
                      activeGroup.createdBy}
                  </div>
                </div>
              )}

              {/* Members List */}
              <div className="space-y-2.5">
                <Label className="text-xs font-bold text-slate-500 uppercase">
                  Group Members ({groupMembersForActive.length})
                </Label>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {groupMembersForActive.map((member) => {
                    const memberStaff = staff.find((s) => s.staffId === member.staffId);
                    const isAdmin = member.role === "admin";
                    return (
                      <div
                        key={member.id}
                        className="flex items-center justify-between p-2 bg-slate-50 rounded-xl border border-slate-100 text-xs font-semibold"
                      >
                        <div>
                          <span>{memberStaff?.fullName || member.staffId}</span>
                          {isAdmin && (
                            <Badge className="ml-2 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 border-none font-bold text-[9px] uppercase">
                              Admin
                            </Badge>
                          )}
                        </div>
                        {/* Remove button only visible to group admin / super admin, and cannot remove oneself */}
                        {isGroupAdmin && member.staffId !== activeGroup.createdBy && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRemoveGroupMember(member.staffId)}
                            className="size-7 rounded-full text-rose-500 hover:bg-rose-50"
                            title="Remove member"
                          >
                            <X className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Add New Members - only visible to group admin / super admin */}
              {isGroupAdmin && (
                <div className="space-y-2 pt-2 border-t">
                  <Label className="text-xs font-bold text-slate-500 uppercase">
                    Add Staff Member
                  </Label>
                  <div className="flex gap-2">
                    <Select value={newGroupMemberId} onValueChange={setNewGroupMemberId}>
                      <SelectTrigger className="flex-1 h-10 rounded-xl">
                        <SelectValue placeholder="Select staff..." />
                      </SelectTrigger>
                      <SelectContent className="bg-white max-h-48">
                        {staff
                          .filter(
                            (s) => !groupMembersForActive.some((m) => m.staffId === s.staffId),
                          )
                          .map((s) => (
                            <SelectItem key={s.id} value={s.staffId}>
                              {s.fullName}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    <Button
                      onClick={handleAddGroupMember}
                      className="bg-navy hover:bg-navy/90 text-white rounded-xl h-10 px-4 font-semibold text-xs"
                    >
                      Add
                    </Button>
                  </div>
                </div>
              )}

              {/* Actions Footer */}
              <div className="flex gap-2 pt-4 border-t">
                {/* Leave Group (for non-creator members) */}
                {!isCreatorOfActive && (
                  <Button
                    variant="outline"
                    onClick={handleLeaveGroup}
                    className="flex-1 rounded-xl text-rose-600 border-rose-200 hover:bg-rose-50 h-10 font-semibold text-xs"
                  >
                    Leave Group
                  </Button>
                )}

                {/* Delete Group (only for group admin / super admin) */}
                {isGroupAdmin && (
                  <Button
                    variant="destructive"
                    onClick={handleDeleteGroup}
                    className="flex-1 rounded-xl h-10 font-semibold text-xs bg-rose-600 hover:bg-rose-700"
                  >
                    Delete Group
                  </Button>
                )}

                <Button
                  variant="ghost"
                  onClick={() => setIsGroupSettingsOpen(false)}
                  className="rounded-xl border border-slate-200 h-10 px-5 font-semibold text-xs text-slate-500 hover:text-slate-800"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
