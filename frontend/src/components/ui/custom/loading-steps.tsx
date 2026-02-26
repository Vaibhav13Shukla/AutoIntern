"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Loader2, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingStep {
  label: string;
  detail?: string;
}

interface LoadingStepsProps {
  steps: LoadingStep[];
  currentStep: number;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  className?: string;
}

export function LoadingSteps({
  steps,
  currentStep,
  title = "Processing...",
  subtitle,
  icon,
  className,
}: LoadingStepsProps) {
  const [dots, setDots] = useState("");

  useEffect(() => {
    const interval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? "" : prev + "."));
    }, 500);
    return () => clearInterval(interval);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
      className={cn(
        "flex flex-col items-center justify-center py-12 px-6",
        className
      )}
    >
      {/* Animated Icon */}
      <div className="relative mb-8">
        {/* Pulse rings */}
        <motion.div
          animate={{ scale: [1, 1.5, 1], opacity: [0.3, 0, 0.3] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          className="absolute inset-0 w-20 h-20 rounded-2xl bg-primary/20"
        />
        <motion.div
          animate={{ scale: [1, 1.3, 1], opacity: [0.2, 0, 0.2] }}
          transition={{
            duration: 2,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 0.3,
          }}
          className="absolute inset-0 w-20 h-20 rounded-2xl bg-primary/15"
        />
        {/* Icon container */}
        <div className="relative w-20 h-20 rounded-2xl gradient-bg-primary flex items-center justify-center glow-sm">
          {icon || (
            <Loader2 className="w-8 h-8 text-white animate-spin" />
          )}
        </div>
      </div>

      {/* Title */}
      <h3 className="text-xl font-semibold mb-1">
        {title}
        <span className="text-muted-foreground inline-block w-6 text-left">
          {dots}
        </span>
      </h3>
      {subtitle && (
        <p className="text-sm text-muted-foreground mb-8">{subtitle}</p>
      )}

      {/* Steps */}
      <div className="w-full max-w-sm space-y-3">
        {steps.map((step, index) => {
          const isCompleted = index < currentStep;
          const isCurrent = index === currentStep;
          const isPending = index > currentStep;

          return (
            <AnimatePresence key={index} mode="wait">
              <motion.div
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1, duration: 0.3 }}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300",
                  isCompleted && "bg-emerald-500/5 border border-emerald-500/20",
                  isCurrent &&
                    "bg-primary/5 border border-primary/30 shadow-lg shadow-primary/5",
                  isPending && "opacity-40"
                )}
              >
                {/* Status Icon */}
                <div className="flex-shrink-0">
                  {isCompleted && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{
                        type: "spring",
                        stiffness: 400,
                        damping: 15,
                      }}
                      className="w-6 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    </motion.div>
                  )}
                  {isCurrent && (
                    <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center">
                      <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />
                    </div>
                  )}
                  {isPending && (
                    <div className="w-6 h-6 rounded-full bg-muted/30 flex items-center justify-center">
                      <Circle className="w-3.5 h-3.5 text-muted-foreground/50" />
                    </div>
                  )}
                </div>

                {/* Label */}
                <div className="flex-1 min-w-0">
                  <p
                    className={cn(
                      "text-sm font-medium",
                      isCompleted && "text-emerald-400",
                      isCurrent && "text-foreground",
                      isPending && "text-muted-foreground"
                    )}
                  >
                    {step.label}
                  </p>
                  {step.detail && isCurrent && (
                    <motion.p
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="text-xs text-muted-foreground mt-0.5"
                    >
                      {step.detail}
                    </motion.p>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          );
        })}
      </div>

      {/* Progress bar */}
      <div className="w-full max-w-sm mt-6">
        <div className="h-1.5 bg-muted/30 rounded-full overflow-hidden">
          <motion.div
            className="h-full rounded-full gradient-bg-primary"
            initial={{ width: "0%" }}
            animate={{
              width: `${((currentStep + 1) / steps.length) * 100}%`,
            }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>
        <p className="text-xs text-muted-foreground mt-2 text-center">
          Step {Math.min(currentStep + 1, steps.length)} of {steps.length}
        </p>
      </div>
    </motion.div>
  );
}
