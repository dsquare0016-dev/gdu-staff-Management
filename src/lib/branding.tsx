import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import kogiSeal from "@/assets/kogi-seal.png";
import nigeriaCoat from "@/assets/nigeria-coat.png";
import gduLogo from "@/assets/gdu-logo.png";

export interface Branding {
  portalName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  motto: string;
  nigeriaCoatUrl: string;   // left-most circle
  kogiSealUrl: string;      // centre (larger) circle
  gduLogoUrl: string;       // right circle + right panel emblem
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPassword: string;
  smtpFromName: string;
  smtpFromEmail: string;
  smtpSecure: boolean;
  faviconUrl?: string;
  loginTitle?: string;
  loginSubtitle?: string;
  loginBgUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  footerText?: string;
}

export const DEFAULT_BRANDING: Branding = {
  portalName: "GDU Staff Portal",
  tagline: "Kogi State Government",
  heroTitle: "GOVERNMENT DELIVERY UNIT (GDU)",
  heroSubtitle: "KOGI STATE GOVERNMENT",
  motto: "…Confluence of Opportunities",
  nigeriaCoatUrl: nigeriaCoat,
  kogiSealUrl: kogiSeal,
  gduLogoUrl: gduLogo,
  smtpHost: "smtp.gdu.gov.ng",
  smtpPort: "587",
  smtpUser: "no-reply@gdu.gov.ng",
  smtpPassword: "",
  smtpFromName: "GDU Portal",
  smtpFromEmail: "no-reply@gdu.gov.ng",
  smtpSecure: true,
  faviconUrl: "",
  loginTitle: "GDU staff Login section",
  loginSubtitle: "Access and manage the Government Delivery Unit administration system.",
  loginBgUrl: "",
  primaryColor: "#1e3a8a",
  secondaryColor: "#b45309",
  footerText: "© 2026 Kogi State Government. All rights reserved.",
};


const KEY = "gdu:branding";
const Ctx = createContext<{
  branding: Branding;
  update: (patch: Partial<Branding>) => void;
  reset: () => void;
} | null>(null);

export function BrandingProvider({ children }: { children: ReactNode }) {
  const [branding, setBranding] = useState<Branding>(DEFAULT_BRANDING);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.nigeriaCoatUrl?.startsWith("/__l5e/")) delete parsed.nigeriaCoatUrl;
        if (parsed.kogiSealUrl?.startsWith("/__l5e/")) delete parsed.kogiSealUrl;
        if (parsed.gduLogoUrl?.startsWith("/__l5e/")) delete parsed.gduLogoUrl;
        setBranding({ ...DEFAULT_BRANDING, ...parsed });
      }
    } catch {}
  }, []);
  const update = (patch: Partial<Branding>) => {
    setBranding((b) => {
      const next = { ...b, ...patch };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  };
  const reset = () => {
    localStorage.removeItem(KEY);
    setBranding(DEFAULT_BRANDING);
  };
  return <Ctx.Provider value={{ branding, update, reset }}>{children}</Ctx.Provider>;
}

export function useBranding() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBranding must be used within BrandingProvider");
  return v;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
