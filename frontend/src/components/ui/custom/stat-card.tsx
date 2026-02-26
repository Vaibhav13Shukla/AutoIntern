"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: number;
  icon: React.ReactNode;
  suffix?: string;
  prefix?: string;
  trend?: { value: number; label: string };
  color?: "primary" | "success" | "warning" | "error";
  delay?: number;
}

const colorStyles = {
  primary: {
    iconBg: "bg-indigo-500/10 border-indigo-500/20",
    iconText: "text-indigo-400",
    trendBg: "bg-indigo-500/10 text-indigo-400",
  },
  success: {
    iconBg: "bg-emerald-500/10 border-emerald-500/20",
    iconText: "text-emerald-400",
    trendBg: "bg-emerald-500/10 text-emerald-400",
  },
  warning: {
    iconBg: "bg-amber-500/10 border-amber-500/20",
    iconText: "text-amber-400",
    trendBg: "bg-amber-500/10 text-amber-400",
  },
  error: {
    iconBg: "bg-red-500/10 border-red-500/20",
    iconText: "text-red-400",
    trendBg: "bg-red-500/10 text-red-400",
  },
};

export function StatCard({
  title,
  value,
  icon,
  suffix = "",
  prefix = "",
  trend,
  color = "primary",
  delay = 0,
}: StatCardProps) {
  const [displayValue, setDisplayValue] = useState(0);
  const styles = colorStyles[color];

  useEffect(() => {
    let startTime: number;
    const duration = 1200;

    function animate(timestamp: number) {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(value * eased));
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    }

    const timer = setTimeout(() => {
      requestAnimationFrame(animate);
    }, delay * 1000 + 200);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.4,
        delay,
        ease: [0.25, 0.1, 0.25, 1.0],
      }}
      className={cn(
        "rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm p-5",
        "transition-all duration-300 ease-out",
        "hover:border-border hover:bg-card/80 hover:-translate-y-0.5",
        "hover:shadow-lg hover:shadow-black/10"
      )}
    >
      <div className="flex items-start justify-between mb-3">
        <div
          className={cn(
            "w-10 h-10 rounded-xl border flex items-center justify-center",
            styles.iconBg
          )}
        >
          <div className={styles.iconText}>{icon}</div>
        </div>
        {trend && (
          <span
            className={cn(
              "inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full",
              styles.trendBg
            )}
          >
            {trend.value > 0 ? "↑" : trend.value < 0 ? "↓" : "→"}{" "}
            {Math.abs(trend.value)}
            {trend.label}
          </span>
        )}
      </div>
      <div className="space-y-1">
        <p className="text-2xl font-bold tabular-nums tracking-tight">
          {prefix}
          {displayValue}
          {suffix}
        </p>
        <p className="text-sm text-muted-foreground">{title}</p>
      </div>
    </motion.div>
  );
}
