import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";

export function StatCard({
  label,
  value,
  icon: Icon,
  accent,
  trend,
  delay = 0,
}: {
  label: string;
  value: ReactNode;
  icon: any;
  accent?: "navy" | "gold" | "green" | "red";
  trend?: string;
  delay?: number;
}) {
  const ring =
    accent === "gold"
      ? "ring-gold/40 from-gold/10"
      : accent === "green"
        ? "ring-emerald-500/30 from-emerald-500/10"
        : accent === "red"
          ? "ring-rose-500/30 from-rose-500/10"
          : "ring-navy/20 from-navy/10";
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
    >
      <Card
        className={`p-5 relative overflow-hidden bg-gradient-to-br ${ring} to-transparent ring-1`}
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
            <div className="mt-2 text-2xl font-bold font-display">{value}</div>
            {trend && <div className="text-xs text-muted-foreground mt-1">{trend}</div>}
          </div>
          <div className="size-10 rounded-xl bg-card border flex items-center justify-center">
            <Icon className="size-5 text-navy" />
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
