import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Mail, Lock, Eye, EyeOff, Shield, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { useBranding } from "@/lib/branding";
import { ROLES_LIST, DEMO_USERS, DEMO_PASSWORD } from "@/lib/mock/seed";
import type { Role } from "@/lib/types";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign in — GDU Staff Portal · Kogi State" },
      { name: "description", content: "Sign in to the Government Delivery Unit Staff Portal." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { user, login } = useAuth();
  const { branding } = useBranding();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>("staff");
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);

  useEffect(() => { if (user) navigate({ to: "/dashboard" }); }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await login(email, pwd, role);
    if (!r.ok) { toast.error(r.error ?? "Sign-in failed"); return; }
    if (remember) localStorage.setItem("gdu:remember", email);
    toast.success(`Welcome, ${r.user!.name.split(" ")[0]}`);
    navigate({ to: "/dashboard" });
  };

  const fillDemo = (e: string) => {
    setEmail(e);
    setPwd(DEMO_PASSWORD);
    const u = DEMO_USERS.find((x) => x.email === e);
    if (u) setRole(u.role);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left brand panel */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 text-navy-foreground overflow-hidden gradient-navy">
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage: "radial-gradient(circle at 30% 20%, rgba(255,255,255,0.15) 0%, transparent 40%), radial-gradient(circle at 70% 80%, rgba(212,175,55,0.18) 0%, transparent 40%)",
          }}
        />
        <div className="absolute inset-0 opacity-[0.08]" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.4) 1px, transparent 1px)", backgroundSize: "40px 40px" }} />

        <div className="relative z-10 flex items-center gap-3">
          <img src={branding.gduLogoUrl} alt="GDU" className="size-12 rounded-full object-contain bg-white/5 ring-2 ring-gold/60" />
          <div>
            <div className="text-sm font-semibold tracking-wide">Government Delivery Unit</div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-gold">{branding.tagline}</div>
          </div>
        </div>

        <div className="relative z-10">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="flex items-end justify-start gap-6 mb-10">
            <img src={branding.nigeriaCoatUrl} alt="Coat of Arms of Nigeria" className="size-20 rounded-full object-contain bg-white p-1.5 ring-4 ring-gold/70 shadow-xl" />
            <img src={branding.kogiSealUrl} alt="Kogi State Seal" className="size-28 rounded-full object-contain bg-white p-1.5 ring-4 ring-gold/80 shadow-2xl -translate-y-2" />
            <img src={branding.gduLogoUrl} alt="GDU Logo" className="size-20 rounded-full object-contain bg-white p-1.5 ring-4 ring-gold/70 shadow-xl" />
          </motion.div>
          <h1 className="font-display text-4xl xl:text-5xl font-extrabold leading-tight uppercase">
            {branding.heroTitle}
          </h1>
          <div className="mt-3 text-gold tracking-[0.3em] text-xs font-semibold uppercase">{branding.heroSubtitle}</div>
          <div className="mt-8 flex items-center gap-4 text-xs">
            <div className="flex-1 h-px bg-gold/40" />
            <Star className="size-3 text-gold fill-gold" />
            <div className="flex-1 h-px bg-gold/40" />
          </div>
          <p className="mt-4 italic text-white/80 text-sm">{branding.motto}</p>
        </div>

        <div className="relative z-10 text-[11px] text-white/60">
          © {new Date().getFullYear()} {branding.tagline}. All rights reserved.
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex items-center justify-center p-6 lg:p-12 bg-background">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
          <div className="text-center mb-8">
            <img src={branding.gduLogoUrl} alt="GDU" className="mx-auto size-20 rounded-full object-contain bg-white p-1 ring-2 ring-gold/60 shadow-[var(--shadow-gold)] mb-4" />
            <h2 className="text-2xl font-bold font-display">GDU staff Login section</h2>
            <p className="text-sm text-muted-foreground mt-2">Access and manage the Government Delivery Unit administration system.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label className="text-xs font-medium">User Role</Label>
              <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                <SelectTrigger className="mt-1.5 rounded-full border-gold/40 h-11">
                  <Shield className="size-4 text-gold mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES_LIST.map((r) => <SelectItem key={r.role} value={r.role}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs font-medium">Email Address or Staff ID</Label>
              <div className="relative mt-1.5">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@gdu.gov.ng or GDU001" className="pl-11 h-11 rounded-full" required />
              </div>
            </div>

            <div>
              <Label className="text-xs font-medium">Password</Label>
              <div className="relative mt-1.5">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input value={pwd} onChange={(e) => setPwd(e.target.value)} type={show ? "text" : "password"} placeholder="••••••••" className="pl-11 pr-11 h-11 rounded-full" required />
                <button type="button" onClick={() => setShow(!show)} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={remember} onCheckedChange={(v) => setRemember(!!v)} />
                <span className="text-muted-foreground">Remember me</span>
              </label>
              <button type="button" onClick={() => toast.info("Contact ICT for password reset (demo)")} className="text-gold hover:underline font-medium">Forgot password?</button>
            </div>

            <Button type="submit" className="w-full h-12 rounded-full bg-navy text-navy-foreground hover:bg-navy/90 font-semibold">
              Sign In to Portal
            </Button>

            <Card className="p-3 bg-muted/40 border-dashed">
              <div className="flex items-center justify-between mb-2">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Demo accounts</div>
                <div className="text-[11px] text-gold font-semibold">Password: GDU@123</div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {DEMO_USERS.map((u) => (
                  <button
                    key={u.email}
                    type="button"
                    onClick={() => fillDemo(u.email)}
                    className="text-left text-[11px] px-2 py-1.5 rounded-md bg-card hover:bg-accent border transition"
                  >
                    <div className="font-medium truncate">{ROLES_LIST.find(r => r.role === u.role)?.label}</div>
                    <div className="text-muted-foreground truncate">{u.email}</div>
                  </button>
                ))}
              </div>
            </Card>

            <p className="text-center text-[11px] text-muted-foreground pt-2">© {new Date().getFullYear()} Kogi State Government. All rights reserved.</p>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
