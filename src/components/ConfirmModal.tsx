/**
 * ConfirmModal — Professional glassmorphism confirmation dialog.
 *
 * Replaces all window.confirm / alert calls in staff management.
 * The background is dimmed + blurred when open.
 * Shows a spinner and disables buttons while loading.
 */
import { useEffect, useRef } from "react";
import { Loader2, AlertTriangle, Info, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export type ConfirmVariant = "danger" | "warning" | "info";

export interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string | React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Optional extra content rendered below the message (e.g. an input field) */
  children?: React.ReactNode;
}

const variantStyles: Record<
  ConfirmVariant,
  { icon: React.ReactNode; accent: string; btn: string }
> = {
  danger: {
    icon: <ShieldAlert className="size-7 text-rose-500" />,
    accent: "border-rose-500/30",
    btn: "bg-rose-600 hover:bg-rose-700 text-white",
  },
  warning: {
    icon: <AlertTriangle className="size-7 text-amber-400" />,
    accent: "border-amber-400/30",
    btn: "bg-amber-500 hover:bg-amber-600 text-white",
  },
  info: {
    icon: <Info className="size-7 text-blue-400" />,
    accent: "border-blue-400/30",
    btn: "bg-blue-600 hover:bg-blue-700 text-white",
  },
};

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  loading = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmModalProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Focus cancel button when modal opens
  useEffect(() => {
    if (open) {
      setTimeout(() => cancelRef.current?.focus(), 50);
    }
  }, [open]);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onCancel();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const { icon, accent, btn } = variantStyles[variant];

  return (
    /* Backdrop: full-screen dim + blur */
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        background: "rgba(0,0,0,0.55)",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onCancel();
      }}
    >
      {/* Glass card */}
      <div
        className={`
          relative w-full max-w-md rounded-2xl border ${accent}
          shadow-2xl animate-in zoom-in-95 fade-in duration-200
        `}
        style={{
          background: "rgba(15,23,42,0.82)",
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
      >
        {/* Top gradient line */}
        <div
          className={`absolute top-0 left-0 right-0 h-0.5 rounded-t-2xl ${
            variant === "danger"
              ? "bg-gradient-to-r from-rose-600 via-rose-400 to-rose-600"
              : variant === "warning"
                ? "bg-gradient-to-r from-amber-500 via-amber-300 to-amber-500"
                : "bg-gradient-to-r from-blue-600 via-blue-400 to-blue-600"
          }`}
        />

        <div className="p-6 pt-7">
          {/* Icon + title */}
          <div className="flex items-start gap-4 mb-4">
            <div
              className={`flex-shrink-0 size-12 rounded-xl flex items-center justify-center ${
                variant === "danger"
                  ? "bg-rose-500/15"
                  : variant === "warning"
                    ? "bg-amber-400/15"
                    : "bg-blue-500/15"
              }`}
            >
              {icon}
            </div>
            <div>
              <h3
                id="confirm-modal-title"
                className="font-semibold text-white text-lg leading-tight"
              >
                {title}
              </h3>
              <div className="mt-1.5 text-sm text-slate-300 leading-relaxed">{message}</div>
            </div>
          </div>

          {/* Optional extra children (e.g. input fields) */}
          {children && (
            <div className="mt-2 mb-1 rounded-xl border border-white/10 bg-white/5 p-4">
              {children}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 px-6 pb-6">
          <Button
            ref={cancelRef}
            variant="outline"
            onClick={onCancel}
            disabled={loading}
            className="border-white/20 text-slate-300 hover:text-white hover:bg-white/10 hover:border-white/30 min-w-[90px]"
          >
            {cancelLabel}
          </Button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`
              inline-flex items-center gap-2 px-5 py-2 rounded-lg font-semibold text-sm
              transition-all duration-150 min-w-[110px] justify-center
              disabled:opacity-60 disabled:cursor-not-allowed
              ${btn}
            `}
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Running…
              </>
            ) : (
              confirmLabel
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
