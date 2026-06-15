import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useCollection } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Send, Search, Paperclip, Circle } from "lucide-react";
import { useState } from "react";
import { DEMO_USERS } from "@/lib/mock/seed";

export const Route = createFileRoute("/chat")({ component: ChatPage });

function ChatPage() {
  const { user } = useAuth();
  const [staff] = useCollection("staff");
  const [active, setActive] = useState(DEMO_USERS[1].staffId);
  const [msgs, setMsgs] = useState<Record<string, { from: string; body: string; t: string }[]>>({
    [DEMO_USERS[1].staffId]: [
      { from: DEMO_USERS[1].staffId, body: "Hi, please review the Q2 report.", t: "09:12" },
      { from: user!.staffId, body: "On it — sending feedback shortly.", t: "09:15" },
    ],
  });
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");

  const send = () => {
    if (!input.trim()) return;
    setMsgs((m) => ({ ...m, [active]: [...(m[active] || []), { from: user!.staffId, body: input, t: new Date().toLocaleTimeString().slice(0, 5) }] }));
    setInput("");
  };

  const contacts = staff.filter((s) => s.staffId !== user!.staffId && s.fullName.toLowerCase().includes(q.toLowerCase())).slice(0, 30);
  const current = staff.find((s) => s.staffId === active);

  return (
    <AppShell title="Communication">
      <Card className="overflow-hidden h-[calc(100vh-12rem)] grid grid-cols-1 md:grid-cols-[280px_1fr]">
        <div className="border-r flex flex-col">
          <div className="p-3 border-b"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="pl-9 h-9" /></div></div>
          <div className="flex-1 overflow-y-auto">
            {contacts.map((s) => (
              <button key={s.id} onClick={() => setActive(s.staffId)} className={`w-full text-left p-3 flex items-center gap-3 border-b hover:bg-muted/50 ${active === s.staffId ? "bg-muted" : ""}`}>
                <div className="relative"><div className="size-9 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-xs font-semibold">{s.fullName.split(" ").map(n => n[0]).slice(0,2).join("")}</div>
                  <Circle className="absolute -bottom-0.5 -right-0.5 size-3 fill-emerald-500 text-emerald-500" /></div>
                <div className="min-w-0 flex-1"><div className="text-sm font-medium truncate">{s.fullName}</div><div className="text-xs text-muted-foreground truncate">{s.position}</div></div>
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col">
          <div className="p-3 border-b flex items-center gap-3">
            <div className="size-9 rounded-full gradient-navy text-navy-foreground flex items-center justify-center text-xs font-semibold">{current?.fullName.split(" ").map(n => n[0]).slice(0,2).join("")}</div>
            <div><div className="font-medium text-sm">{current?.fullName}</div><div className="text-xs text-muted-foreground flex items-center gap-1.5"><Circle className="size-2 fill-emerald-500 text-emerald-500" />Online</div></div>
            <Badge variant="outline" className="ml-auto">{current?.role}</Badge>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-muted/30">
            {(msgs[active] || []).map((m, i) => (
              <div key={i} className={`flex ${m.from === user!.staffId ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[70%] rounded-2xl px-3 py-2 text-sm ${m.from === user!.staffId ? "bg-navy text-navy-foreground" : "bg-card border"}`}>{m.body}<div className="text-[10px] opacity-60 mt-1">{m.t}</div></div>
              </div>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="p-3 border-t flex gap-2 bg-card">
            <Button type="button" variant="ghost" size="icon"><Paperclip className="size-4" /></Button>
            <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type a message…" />
            <Button type="submit" className="bg-navy text-navy-foreground"><Send className="size-4" /></Button>
          </form>
        </div>
      </Card>
    </AppShell>
  );
}
