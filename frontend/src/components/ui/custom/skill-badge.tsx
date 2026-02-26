"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface SkillBadgeProps {
  skill: string;
  variant: "match" | "missing" | "added" | "neutral";
  size?: "sm" | "md";
  delay?: number;
}

const variantStyles = {
  match: {
    container: "bg-emerald-500/10 border-emerald-500/30 text-emerald-400",
    dot: "bg-emerald-400",
  },
  missing: {
    container: "bg-red-500/10 border-red-500/30 text-red-400",
    dot: "bg-red-400",
  },
  added: {
    container: "bg-indigo-500/10 border-indigo-500/30 text-indigo-400",
    dot: "bg-indigo-400",
  },
  neutral: {
    container: "bg-muted/50 border-border text-muted-foreground",
    dot: "bg-muted-foreground",
  },
};

const sizeStyles = {
  sm: "text-[11px] px-2 py-0.5 gap-1",
  md: "text-xs px-2.5 py-1 gap-1.5",
};

export function SkillBadge({
  skill,
  variant,
  size = "md",
  delay = 0,
}: SkillBadgeProps) {
  const styles = variantStyles[variant];

  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{
        delay,
        duration: 0.3,
        type: "spring",
        stiffness: 400,
        damping: 25,
      }}
      className={cn(
        "inline-flex items-center rounded-full border font-medium whitespace-nowrap",
        styles.container,
        sizeStyles[size]
      )}
    >
      <span
        className={cn("w-1.5 h-1.5 rounded-full flex-shrink-0", styles.dot)}
      />
      {skill}
    </motion.span>
  );
}

interface SkillBadgeGroupProps {
  skills: string[];
  variant: "match" | "missing" | "added" | "neutral";
  label?: string;
  maxVisible?: number;
  size?: "sm" | "md";
}

export function SkillBadgeGroup({
  skills,
  variant,
  label,
  maxVisible = 20,
  size = "md",
}: SkillBadgeGroupProps) {
  const visible = skills.slice(0, maxVisible);
  const remaining = skills.length - maxVisible;

  return (
    <div>
      {label && (
        <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">
          {label}
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {visible.map((skill, index) => (
          <SkillBadge
            key={skill}
            skill={skill}
            variant={variant}
            size={size}
            delay={index * 0.03}
          />
        ))}
        {remaining > 0 && (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: visible.length * 0.03 }}
            className={cn(
              "inline-flex items-center rounded-full border border-border bg-muted/30 text-muted-foreground font-medium",
              sizeStyles[size]
            )}
          >
            +{remaining} more
          </motion.span>
        )}
      </div>
    </div>
  );
}
