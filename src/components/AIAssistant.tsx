import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, X, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { useCollection, uid } from "@/lib/store";
import type { ChatMessage } from "@/lib/types";
import insforgeClient from "@/lib/insforgeClient";

const SUGGESTIONS = [
  "How is attendance this month?",
  "Show pending allowance requests",
  "Find staff in ICT department",
  "Summarize today's helpdesk tickets",
];

const MOCK_REPLIES: Record<string, string> = {
  attendance:
    "Average attendance this month is 87%. 6 staff are below the 80% allowance threshold.",
  allowance:
    "There are 4 pending allowance requests awaiting Accounts approval, totalling ₦340,000.",
  staff: "ICT and Operations has 8 active staff, led by Samuel Adekunle.",
  helpdesk: "3 tickets opened today: 1 High (login), 1 Medium (email), 1 Low (printer).",
};

function getBotReply(q: string) {
  const lower = q.toLowerCase();
  for (const k of Object.keys(MOCK_REPLIES)) {
    if (lower.includes(k)) return MOCK_REPLIES[k];
  }
  return null; // Triggers escalation
}

export function AIAssistant() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [chatMessages, setChatMessages] = useCollection("chatMessages");

  const myChatbotMessages = useMemo(() => {
    if (!user) return [];
    return chatMessages.filter(
      (m) =>
        (m.from === user.staffId && m.to === "chatbot") ||
        (m.from === "chatbot" && m.to === user.staffId)
    );
  }, [chatMessages, user]);

  const displayMessages = useMemo(() => {
    const list = myChatbotMessages.map((m) => ({
      role: (m.from === "chatbot" ? "ai" : "user") as "ai" | "user",
      text: m.body,
    }));
    if (list.length === 0) {
      return [
        {
          role: "ai" as const,
          text: "Hello! I'm Delivery AI — your GDU workforce assistant. Ask me anything.",
        },
      ];
    }
    return list;
  }, [myChatbotMessages]);

  const send = async (text: string) => {
    if (!text.trim() || !user) return;

    const userMsgId = uid();
    const userMsg = {
      id: userMsgId,
      from_staff_id: user.staffId,
      to_staff_id: "chatbot",
      body: text,
      created_at: new Date().toISOString(),
    };

    const replyText = getBotReply(text);
    let finalReply = replyText || "I've routed this conversation to our support team. A human agent will reply to you shortly.";

    try {
      // Insert user message to DB
      await insforgeClient.database.from("chat_messages").insert([userMsg]);

      if (replyText === null) {
        const botMsgId = uid();
        const botMsg = {
          id: botMsgId,
          from_staff_id: "chatbot",
          to_staff_id: user.staffId,
          body: finalReply,
          created_at: new Date().toISOString(),
        };
        await insforgeClient.database.from("chat_messages").insert([botMsg]);

        // Automatically create a support ticket in the DB
        const ticketId = uid();
        const ticket = {
          id: ticketId,
          subject: `Chatbot Escalation - ${user.name}`,
          description: `User asked: "${text}". Chatbot was unable to resolve and escalated the conversation.`,
          category: "Software",
          priority: "High",
          status: "Open",
          raised_by: user.staffId,
          created_at: new Date().toISOString(),
        };
        await insforgeClient.database.from("tickets").insert([ticket]);
      } else {
        const botMsgId = uid();
        const botMsg = {
          id: botMsgId,
          from_staff_id: "chatbot",
          to_staff_id: user.staffId,
          body: finalReply,
          created_at: new Date().toISOString(),
        };
        await insforgeClient.database.from("chat_messages").insert([botMsg]);
      }
    } catch (dbErr) {
      console.error("Chatbot DB operation failed, using local cache:", dbErr);
    }

    // Update local state cache
    setChatMessages([
      ...chatMessages,
      {
        id: userMsgId,
        from: user.staffId,
        to: "chatbot",
        body: text,
        createdAt: new Date().toISOString(),
        deliveryStatus: "sent" as const,
        messageType: "text" as const,
        read: true,
      },
      {
        id: uid(),
        from: "chatbot",
        to: user.staffId,
        body: finalReply,
        createdAt: new Date().toISOString(),
        deliveryStatus: "sent" as const,
        messageType: "text" as const,
        read: true,
      },
    ] as ChatMessage[]);

    setInput("");
  };

  return (
    <>
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-30 size-14 rounded-full gradient-gold text-navy shadow-[var(--shadow-gold)] flex items-center justify-center"
        aria-label="Open AI assistant"
      >
        <Bot className="size-6" />
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.95 }}
            className="fixed bottom-24 right-6 z-40 w-[360px] max-w-[calc(100vw-2rem)] h-[520px] max-h-[80vh] glass-card rounded-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 gradient-navy text-navy-foreground flex items-center gap-2">
              <div className="size-8 rounded-lg gradient-gold flex items-center justify-center text-navy">
                <Sparkles className="size-4" />
              </div>
              <div className="leading-tight">
                <div className="font-semibold text-sm">Delivery AI</div>
                <div className="text-[10px] opacity-80">Workforce intelligence · Live Sync</div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="ml-auto opacity-80 hover:opacity-100"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-background/50">
              {displayMessages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${
                      m.role === "user" ? "bg-navy text-navy-foreground" : "bg-card border"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {displayMessages.length <= 1 && (
                <div className="pt-2 space-y-2">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Try asking
                  </div>
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="block w-full text-left text-xs px-3 py-2 rounded-lg bg-muted hover:bg-accent transition"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="p-3 border-t flex gap-2 bg-card"
            >
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Delivery AI…"
              />
              <Button
                type="submit"
                size="icon"
                className="bg-navy text-navy-foreground hover:bg-navy/90"
              >
                <Send className="size-4" />
              </Button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
