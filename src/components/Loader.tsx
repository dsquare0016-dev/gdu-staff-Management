import { DEFAULT_BRANDING } from "@/lib/branding";
import { useEffect, useState } from "react";

export function Loader({ text = "LOADING..." }: { text?: string }) {
  const [logoUrl, setLogoUrl] = useState(DEFAULT_BRANDING.gduLogoUrl);

  // Sync with stored branding if present
  useEffect(() => {
    try {
      const stored = localStorage.getItem("gdu:branding");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.gduLogoUrl) {
          setLogoUrl(parsed.gduLogoUrl);
        }
      }
    } catch (e) {
      console.error("Failed to load branding logo for loader", e);
    }
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50/30 dark:bg-slate-950/20 p-6 select-none">
      {/* Dynamic Keyframes Injection */}
      <style>{`
        @keyframes burble {
          0% {
            transform: scale(0.96);
            box-shadow: 0 0 15px rgba(30, 41, 59, 0.15);
            filter: drop-shadow(0 0 8px rgba(30, 41, 59, 0.1));
          }
          50% {
            transform: scale(1.08);
            box-shadow: 0 0 35px rgba(30, 41, 59, 0.45);
            filter: drop-shadow(0 0 20px rgba(30, 41, 59, 0.35));
          }
          100% {
            transform: scale(0.96);
            box-shadow: 0 0 15px rgba(30, 41, 59, 0.15);
            filter: drop-shadow(0 0 8px rgba(30, 41, 59, 0.1));
          }
        }
        @keyframes dot-pulse {
          0%, 100% {
            transform: scale(0.8);
            opacity: 0.4;
          }
          50% {
            transform: scale(1.3);
            opacity: 1;
          }
        }
        .animate-burble-logo {
          animation: burble 2.2s ease-in-out infinite;
        }
        .animate-dot-pulse-1 {
          animation: dot-pulse 1.4s infinite ease-in-out;
        }
        .animate-dot-pulse-2 {
          animation: dot-pulse 1.4s infinite ease-in-out 0.25s;
        }
        .animate-dot-pulse-3 {
          animation: dot-pulse 1.4s infinite ease-in-out 0.5s;
        }
      `}</style>

      <div className="flex flex-col items-center max-w-sm w-full space-y-6 text-center">
        {/* Pulsing & Burbling GDU Logo Emblem */}
        <div className="relative size-24 md:size-28 rounded-full flex items-center justify-center bg-white p-1 shadow-md animate-burble-logo ring-4 ring-[#1e293b]/5 overflow-hidden">
          <img
            src={logoUrl || "/favicon.ico"}
            alt="GDU Logo"
            className="size-full rounded-full object-contain"
          />
        </div>

        {/* Loading text with tracking matches screenshot letter-spacing */}
        <div className="space-y-4">
          <h2 className="text-xs md:text-sm font-extrabold text-[#1e293b] dark:text-[#f8fafc] tracking-[0.25em] font-sans leading-none">
            {text}
          </h2>

          {/* Three Horizontally Pulsing dots indicator */}
          <div className="flex items-center justify-center gap-2 pt-1">
            <span className="size-2.5 rounded-full bg-[#1e293b] dark:bg-slate-200 animate-dot-pulse-1" />
            <span className="size-2.5 rounded-full bg-[#1e293b] dark:bg-slate-200 animate-dot-pulse-2" />
            <span className="size-2.5 rounded-full bg-[#1e293b] dark:bg-slate-200 animate-dot-pulse-3" />
          </div>
        </div>
      </div>
    </div>
  );
}
