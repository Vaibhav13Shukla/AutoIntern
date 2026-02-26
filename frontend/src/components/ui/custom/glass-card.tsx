"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  hoverable?: boolean;
  glowColor?: "primary" | "success" | "warning" | "error";
  onClick?: () => void;
  delay?: number;
}

const glowMap = {
  primary: "hover:shadow-[0_0_30px_oklch(0.585_0.22_270/0.15)]",
  success: "hover:shadow-[0_0_30px_oklch(0.6_0.17_160/0.15)]",
  warning: "hover:shadow-[0_0_30px_oklch(0.7_0.15_80/0.15)]",
  error: "hover:shadow-[0_0_30px_oklch(0.55_0.2_25/0.15)]",
};

export function GlassCard({
  children,
  className,
  hoverable = true,
  glowColor = "primary",
  onClick,
  delay = 0,
}: GlassCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.4,
        delay,
        ease: [0.25, 0.1, 0.25, 1.0],
      }}
      onClick={onClick}
      className={cn(
        "rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm p-6",
        "transition-all duration-300 ease-out",
        hoverable && [
          "hover:border-border",
          "hover:bg-card/80",
          "hover:-translate-y-0.5",
          glowMap[glowColor],
          onClick && "cursor-pointer",
        ],
        className
      )}
    >
      {children}
    </motion.div>
  );
}

interface GlassCardHeaderProps {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export function GlassCardHeader({
  icon,
  title,
  subtitle,
  action,
}: GlassCardHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-4 mb-4">
      <div className="flex items-center gap-3">
        {icon && (
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
            {icon}
          </div>
        )}
        <div>
          <h3 className="font-semibold text-base">{title}</h3>
          {subtitle && (
            <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}
