import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection, uid } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Send, Search, Paperclip, Circle, MessageSquare, ArrowLeft } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import type { ChatMessage } from "@/lib/types";

export const Route = createFileRoute("/chat")({ component: ChatPage });

function ChatPage() {
  const { user } = useAuth();
  const [staff] = useCollection("staff");
  const [chatMessages, setChatMessages] = useCollection("chatMessages");
  const [q, setQ] = useState("");
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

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

  const activeContact = staff.find((s) => s.staffId === active);

  // Filter messages between current user and active contact
  const activeMessages = user
    ? chatMessages.filter(
        (m) =>
          (m.from === user.staffId && m.to === active) ||
          (m.from === active && m.to === user.staffId)
      )
    : [];

  // Scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, active]);

  if (!user) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  }

  const send = () => {
    if (!input.trim() || !active) return;
    const newMsg: ChatMessage = {
      id: uid(),
      from: user!.staffId,
      to: active,
      body: input,
      createdAt: new Date().toISOString(),
    };
    setChatMessages([...chatMessages, newMsg]);
    setInput("");
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
    } catch {
      return "00:00";
    }
  };

  return (
    <AppShell title="Communication">
      <Card className="overflow-hidden h-[calc(100vh-11rem)] md:h-[calc(100vh-16rem)] grid grid-cols-1 md:grid-cols-[280px_1fr] bg-card border rounded-xl shadow-sm">
        {/* Contact List Sidebar */}
        <div className={`flex-col bg-card border-r h-full transition-all ${
          showChatList ? "flex w-full" : "hidden md:flex"
        }`}>
          <div className="p-3 border-b">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search staff..." className="pl-9 h-9 rounded-full bg-muted/40" />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {contacts.map((s) => {
              const lastMsg = chatMessages
                .filter(
                  (m) =>
                    (m.from === user!.staffId && m.to === s.staffId) ||
                    (m.from === s.staffId && m.to === user!.staffId)
                )
                .slice(-1)[0];

              return (
                <button
                  key={s.id}
                  onClick={() => {
                    setActive(s.staffId);
                    setShowChatList(false); // Hide contacts list and show conversation on mobile
                  }}
                  className={`w-full text-left p-3.5 flex items-center gap-3 border-b hover:bg-muted/30 transition-all ${
                    active === s.staffId ? "bg-muted font-medium" : ""
                  }`}
                >
                  <div className="relative">
                    <div className="size-10 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-xs font-semibold ring-2 ring-gold/10">
                      {s.fullName.split(" ").map(n => n[0]).slice(0, 2).join("")}
                    </div>
                    <Circle className="absolute -bottom-0.5 -right-0.5 size-3.5 fill-emerald-500 text-white stroke-[2px]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm truncate">{s.fullName}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {lastMsg ? lastMsg.body : s.position}
                    </div>
                  </div>
                </button>
              );
            })}
            {contacts.length === 0 && (
              <div className="text-center p-6 text-muted-foreground text-xs">No contacts found</div>
            )}
          </div>
        </div>

        {/* Conversation Pane */}
        <div className={`flex-col bg-muted/5 h-full ${
          !showChatList ? "flex w-full" : "hidden md:flex"
        }`}>
          {activeContact ? (
            <>
              {/* Active Conversation Header */}
              <div className="p-3.5 border-b bg-card flex items-center gap-3 shadow-sm shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowChatList(true)}
                  className="md:hidden mr-1 hover:bg-muted"
                >
                  <ArrowLeft className="size-5 text-muted-foreground" />
                </Button>
                
                <div className="size-10 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-xs font-semibold shadow-sm">
                  {activeContact.fullName.split(" ").map(n => n[0]).slice(0, 2).join("")}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm truncate">{activeContact.fullName}</div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Circle className="size-2 fill-emerald-500 text-emerald-500 animate-pulse" />
                    Online
                  </div>
                </div>
                <Badge variant="outline" className="hidden sm:inline-flex text-[10px] uppercase border-gold/30 text-gold bg-gold/5 shrink-0">
                  {activeContact.role}
                </Badge>
              </div>

              {/* Chat Message Thread */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-muted/10">
                {activeMessages.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-xs space-y-1.5 opacity-60">
                    <MessageSquare className="size-8 text-muted-foreground/30" />
                    <span>Send a message to start chatting with {activeContact.fullName.split(" ")[0]}</span>
                  </div>
                )}
                {activeMessages.map((m, i) => {
                  const isMe = m.from === user!.staffId;
                  return (
                    <div key={m.id || i} className={`flex w-full ${isMe ? "justify-end" : "justify-start"}`}>
                      <div className={`flex gap-2.5 max-w-[75%] items-end ${isMe ? "flex-row-reverse" : "flex-row"}`}>
                        {/* Avatar for received messages */}
                        {!isMe && (
                          <div className="size-6.5 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-[9px] font-bold shrink-0">
                            {activeContact.fullName.split(" ").map(n => n[0]).slice(0, 2).join("")}
                          </div>
                        )}
                        <div
                          className={`rounded-2xl px-3.5 py-2 text-sm shadow-sm leading-relaxed break-words whitespace-pre-wrap ${
                            isMe
                              ? "bg-navy text-navy-foreground rounded-tr-none"
                              : "bg-card border rounded-tl-none"
                          }`}
                        >
                          <div>{m.body}</div>
                          <div className={`text-[9px] opacity-60 mt-1.5 text-right font-mono ${
                            isMe ? "text-white/80" : "text-muted-foreground"
                          }`}>
                            {formatTime(m.createdAt)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Entry Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="p-3 border-t flex gap-2 bg-card shadow-lg shrink-0"
              >
                <Button type="button" variant="ghost" size="icon" className="hover:bg-muted shrink-0">
                  <Paperclip className="size-4 text-muted-foreground" />
                </Button>
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={`Message ${activeContact.fullName.split(" ")[0]}...`}
                  className="rounded-full bg-muted/40 h-10 border-transparent focus-visible:bg-card focus-visible:ring-1 focus-visible:ring-navy/20"
                />
                <Button type="submit" className="bg-navy text-navy-foreground hover:bg-navy/90 rounded-full h-10 w-10 p-0 shrink-0">
                  <Send className="size-4" />
                </Button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground bg-muted/5">
              <MessageSquare className="size-12 opacity-20 mb-2" />
              <span>Select a contact to begin messaging</span>
            </div>
          )}
        </div>
      </Card>
    </AppShell>
  );
}
