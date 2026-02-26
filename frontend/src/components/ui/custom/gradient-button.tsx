"use client";

import { forwardRef } from "react";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface GradientButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingText?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "success";
  size?: "sm" | "md" | "lg";
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
  fullWidth?: boolean;
  glow?: boolean;
}

const variantStyles = {
  primary: cn(
    "bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600",
    "bg-[length:200%_auto]",
    "hover:bg-right",
    "text-white font-medium",
    "shadow-lg shadow-indigo-500/20",
    "hover:shadow-xl hover:shadow-indigo-500/30",
    "border-0"
  ),
  secondary: cn(
    "bg-secondary/80 hover:bg-secondary",
    "text-secondary-foreground",
    "border border-border/50 hover:border-border"
  ),
  ghost: cn(
    "bg-transparent hover:bg-accent/50",
    "text-muted-foreground hover:text-foreground",
    "border border-transparent"
  ),
  danger: cn(
    "bg-gradient-to-r from-red-600 to-red-500",
    "text-white font-medium",
    "shadow-lg shadow-red-500/20",
    "hover:shadow-xl hover:shadow-red-500/30",
    "border-0"
  ),
  success: cn(
    "bg-gradient-to-r from-emerald-600 to-emerald-500",
    "text-white font-medium",
    "shadow-lg shadow-emerald-500/20",
    "hover:shadow-xl hover:shadow-emerald-500/30",
    "border-0"
  ),
};

const sizeStyles = {
  sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
  md: "h-10 px-5 text-sm rounded-xl gap-2",
  lg: "h-12 px-7 text-base rounded-xl gap-2.5",
};

export const GradientButton = forwardRef<
  HTMLButtonElement,
  GradientButtonProps
>(function GradientButton(
  {
    children,
    loading = false,
    loadingText,
    variant = "primary",
    size = "md",
    icon,
    iconPosition = "left",
    fullWidth = false,
    glow = false,
    className,
    disabled,
    ...props
  },
  ref
) {
  const isDisabled = disabled || loading;

  return (
    <motion.button
      ref={ref}
      whileHover={isDisabled ? undefined : { scale: 1.02 }}
      whileTap={isDisabled ? undefined : { scale: 0.98 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap",
        "transition-all duration-300 ease-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        variantStyles[variant],
        sizeStyles[size],
        fullWidth && "w-full",
        glow && variant === "primary" && "animate-pulse-glow",
        isDisabled && "opacity-50 cursor-not-allowed pointer-events-none",
        className
      )}
      disabled={isDisabled}
      {...(props as React.ComponentPropsWithoutRef<typeof motion.button>)}
    >
      {loading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{loadingText || "Processing..."}</span>
        </>
      ) : (
        <>
          {icon && iconPosition === "left" && (
            <span className="flex-shrink-0">{icon}</span>
          )}
          {children}
          {icon && iconPosition === "right" && (
            <span className="flex-shrink-0">{icon}</span>
          )}
        </>
      )}
    </motion.button>
  );
});
