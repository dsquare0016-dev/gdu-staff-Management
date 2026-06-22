import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, X, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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

function reply(q: string) {
  const lower = q.toLowerCase();
  for (const k of Object.keys(MOCK_REPLIES)) if (lower.includes(k)) return MOCK_REPLIES[k];
  return "I'm a demo AI assistant. I can help with HR, attendance, payroll, helpdesk and workforce insights. (Live AI not connected in this demo.)";
}

export function AIAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{ role: "user" | "ai"; text: string }[]>([
    { role: "ai", text: "Hello! I'm Delivery AI — your GDU workforce assistant. Ask me anything." },
  ]);

  const send = (text: string) => {
    if (!text.trim()) return;
    setMessages((m) => [...m, { role: "user", text }, { role: "ai", text: reply(text) }]);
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
                <div className="text-[10px] opacity-80">Workforce intelligence · Demo</div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="ml-auto opacity-80 hover:opacity-100"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-background/50">
              {messages.map((m, i) => (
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
              {messages.length <= 1 && (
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
