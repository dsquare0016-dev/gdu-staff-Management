import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, useAppSettings, uid } from "@/lib/store";
import type { ChatMessage } from "@/lib/types";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Bot, Send } from "lucide-react";
import { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";
import { Loader } from "@/components/Loader";
import insforgeClient from "@/lib/insforgeClient";

export const Route = createFileRoute("/chatbot-handovers")({
  component: ChatbotHandoversPage,
});

function ChatbotHandoversPage() {
  const { user } = useAuth();
  const [chatMessages, setChatMessages, loadingChats, errorChats] = useCollection("chatMessages");
  const [staff, _updateStaff, loadingStaff, errorStaff] = useCollection("staff");

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState("");
  const [closedChats, setClosedChats] = useAppSettings<Record<string, string>>("closed_chats", {});

  const chatbotSessions = useMemo(() => {
    const uniqueIds = new Set<string>();
    chatMessages.forEach((m) => {
      const staffId = m.from === "chatbot" ? m.to : m.to === "chatbot" ? m.from : null;
      if (staffId && staffId !== "chatbot") {
        const closedTime = closedChats[staffId];
        if (!closedTime || new Date(m.createdAt).getTime() > new Date(closedTime).getTime()) {
          uniqueIds.add(staffId);
        }
      }
    });

    return Array.from(uniqueIds).map((staffId) => {
      const s = staff.find((x) => x.staffId === staffId);
      return {
        staffId,
        fullName: s?.fullName || (staffId === user?.staffId ? user.name : `Staff ID: ${staffId}`),
        department: s?.department || (staffId === user?.staffId ? user.department : "Unknown Department"),
        position: s?.position || (staffId === user?.staffId ? user.position : "Staff"),
      };
    });
  }, [chatMessages, staff, user, closedChats]);

  // Set default selected session to first one
  useEffect(() => {
    if (!selectedSessionId && chatbotSessions.length > 0) {
      setSelectedSessionId(chatbotSessions[0].staffId);
    }
  }, [chatbotSessions, selectedSessionId]);

  const selectedStaff = useMemo(() => {
    if (!selectedSessionId) return null;
    return chatbotSessions.find((s) => s.staffId === selectedSessionId) || null;
  }, [selectedSessionId, chatbotSessions]);

  const selectedSessionMessages = useMemo(() => {
    if (!selectedSessionId) return [];
    const closedTime = closedChats[selectedSessionId];
    return chatMessages
      .filter((m) => {
        const match =
          (m.from === selectedSessionId && m.to === "chatbot") ||
          (m.from === "chatbot" && m.to === selectedSessionId);
        if (!match) return false;
        if (closedTime && new Date(m.createdAt).getTime() <= new Date(closedTime).getTime()) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [chatMessages, selectedSessionId, closedChats]);

  if (!user) {
    return <Loader />;
  }

  // Secure route to Superadmin / Admin / ICT
  if (!["super_admin", "ict", "admin"].includes(user.role)) {
    return (
      <AppShell title="Access Denied">
        <div className="flex flex-col items-center justify-center min-h-[400px]">
          <Card className="max-w-md p-8 text-center border-slate-100 shadow-xl rounded-3xl bg-white">
            <h2 className="text-xl font-black text-rose-600 tracking-tight">Access Denied</h2>
            <p className="text-sm text-slate-500 font-medium mt-2 leading-relaxed">
              You do not have the required administrative permissions to access the AI Chatbot Handovers dashboard.
            </p>
          </Card>
        </div>
      </AppShell>
    );
  }

  const loading = loadingChats || loadingStaff;
  const error = errorChats || errorStaff;



  if (error) {
    return (
      <AppShell title="AI Chatbot Handovers">
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-700 rounded-xl text-sm mb-4">
          <p className="font-semibold">Failed to retrieve chatbot data</p>
          <p className="text-xs mt-1 text-rose-600">{error}</p>
        </div>
      </AppShell>
    );
  }

  const handleSendReply = async () => {
    if (!replyInput.trim() || !selectedSessionId) return;

    const msgId = uid();
    const cleanContent = `[Support Agent ${user.name}]: ${replyInput}`;
    const newMsg = {
      id: msgId,
      from_staff_id: "chatbot",
      to_staff_id: selectedSessionId,
      body: cleanContent,
      created_at: new Date().toISOString(),
    };

    try {
      await insforgeClient.database.from("chat_messages").insert([newMsg]);
    } catch (err) {
      console.error("Support override insert failed:", err);
    }

    setChatMessages([
      ...chatMessages,
      {
        id: msgId,
        from: "chatbot",
        to: selectedSessionId,
        body: cleanContent,
        createdAt: new Date().toISOString(),
        deliveryStatus: "sent" as const,
        messageType: "text" as const,
        read: true,
      },
    ] as ChatMessage[]);

    setReplyInput("");
    toast.success("Response sent to staff chatbot window");
  };

  return (
    <AppShell title="AI Chatbot Handovers">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[calc(100vh-220px)] min-h-[480px]">
        {/* Session List */}
        <Card className="p-4 flex flex-col h-full border">
          <h3 className="font-bold text-navy mb-3 text-sm flex items-center gap-2">
            <Bot className="size-4 text-gold" /> Active AI Discussions
          </h3>
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {chatbotSessions.length === 0 ? (
              <div className="text-center p-6 text-muted-foreground text-xs">
                No chatbot logs found in DB.
              </div>
            ) : (
              chatbotSessions.map((s) => (
                <button
                  key={s.staffId}
                  onClick={() => setSelectedSessionId(s.staffId)}
                  className={`w-full text-left p-3 rounded-xl border text-xs transition flex flex-col gap-1 ${
                    selectedSessionId === s.staffId
                      ? "bg-navy text-navy-foreground border-navy"
                      : "hover:bg-muted bg-card"
                  }`}
                >
                  <div className="font-bold truncate">{s.fullName}</div>
                  <div
                    className={`text-[10px] truncate ${
                      selectedSessionId === s.staffId
                        ? "text-white/80"
                        : "text-muted-foreground"
                    }`}
                  >
                    {s.department}
                  </div>
                  <div className="text-[9px] font-mono opacity-80">{s.staffId}</div>
                </button>
              ))
            )}
          </div>
        </Card>

        {/* Active Conversation History View & Taking Over Input */}
        <Card className="col-span-2 p-4 flex flex-col h-full border">
          {selectedSessionId ? (
            <>
              <div className="border-b pb-3 mb-3 flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <h4 className="font-bold text-navy text-sm">
                    Chat Session: {selectedStaff?.fullName || selectedSessionId}
                  </h4>
                  <p className="text-[10px] text-muted-foreground font-semibold">
                    {selectedStaff ? `${selectedStaff.department} · ${selectedStaff.position} (ID: ${selectedSessionId})` : 'Viewing chatbot history'}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 border-rose-500/40 text-rose-700 hover:bg-rose-50"
                  onClick={async () => {
                    if (!selectedSessionId) return;
                    const confirmClose = window.confirm("Are you sure you want to close this chatbot session? This will archive active messages and start a new session.");
                    if (!confirmClose) return;
                    try {
                      await setClosedChats({
                        ...closedChats,
                        [selectedSessionId]: new Date().toISOString()
                      });
                      toast.success("Conversation closed successfully");
                      setSelectedSessionId(null);
                    } catch (err) {
                      toast.error("Failed to close conversation");
                    }
                  }}
                >
                  Close Conversation
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-2 mb-4 bg-muted/20 p-3 rounded-2xl border">
                {selectedSessionMessages.map((m) => {
                  const isAi = m.from === "chatbot";
                  return (
                    <div key={m.id} className={`flex ${!isAi ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[75%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                          !isAi ? "bg-navy text-navy-foreground" : "bg-card border text-slate-800"
                        }`}
                      >
                        {m.body}
                        <div className="text-[8px] font-mono text-right opacity-60 mt-1">
                          {new Date(m.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <Input
                  value={replyInput}
                  onChange={(e) => setReplyInput(e.target.value)}
                  placeholder="Type to respond as Support and override the chatbot..."
                  className="text-xs h-10"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSendReply();
                  }}
                />
                <Button
                  onClick={handleSendReply}
                  className="bg-navy text-navy-foreground hover:bg-navy/95 h-10 px-4"
                >
                  <Send className="size-4 mr-1.5" /> Send
                </Button>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-center p-6">
              <Bot className="size-12 text-slate-300 animate-pulse mb-3" />
              <p className="text-sm font-semibold">Select a chatbot session</p>
              <p className="text-xs max-w-xs mt-1 leading-relaxed">
                Choose a workforce session from the left column to view the history and respond directly to the user.
              </p>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
