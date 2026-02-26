"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, TrendingUp, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScoreGauge } from "./score-gauge";

interface ScoreComparisonProps {
  beforeScore: number;
  afterScore: number;
  beforeLabel?: string;
  afterLabel?: string;
  className?: string;
}

export function ScoreComparison({
  beforeScore,
  afterScore,
  beforeLabel = "Before",
  afterLabel = "After",
  className,
}: ScoreComparisonProps) {
  const improvement = afterScore - beforeScore;
  const [showCelebration, setShowCelebration] = useState(false);

  useEffect(() => {
    if (improvement > 10) {
      const timer = setTimeout(() => setShowCelebration(true), 2000);
      return () => clearTimeout(timer);
    }
  }, [improvement]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className={cn(
        "rounded-2xl border border-border/50 bg-card/50 backdrop-blur-sm p-6 sm:p-8 relative overflow-hidden",
        className
      )}
    >
      {/* Background glow */}
      {improvement > 0 && (
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 via-transparent to-emerald-500/5 pointer-events-none" />
      )}

      {/* Title */}
      <div className="text-center mb-8">
        <h3 className="text-lg font-semibold mb-1">ATS Score Analysis</h3>
        <p className="text-sm text-muted-foreground">
          Resume optimization impact
        </p>
      </div>

      {/* Score Gauges */}
      <div className="flex items-center justify-center gap-4 sm:gap-8 lg:gap-12 flex-wrap">
        {/* Before */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="text-center"
        >
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            {beforeLabel}
          </p>
          <ScoreGauge score={beforeScore} size="lg" showLabel={false} />
        </motion.div>

        {/* Arrow + Improvement */}
        <motion.div
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.6, duration: 0.4, type: "spring" }}
          className="flex flex-col items-center gap-2"
        >
          <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center">
            <ArrowRight className="w-5 h-5 text-primary" />
          </div>
          {improvement !== 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.8, duration: 0.4 }}
              className={cn(
                "flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-bold",
                improvement > 0
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                  : "bg-red-500/15 text-red-400 border border-red-500/30"
              )}
            >
              <TrendingUp
                className={cn(
                  "w-3.5 h-3.5",
                  improvement < 0 && "rotate-180"
                )}
              />
              {improvement > 0 ? "+" : ""}
              {improvement} pts
            </motion.div>
          )}
        </motion.div>

        {/* After */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4, duration: 0.5 }}
          className="text-center"
        >
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
            {afterLabel}
          </p>
          <ScoreGauge score={afterScore} size="lg" showLabel={false} />
        </motion.div>
      </div>

      {/* Celebration */}
      <AnimatePresence>
        {showCelebration && improvement > 10 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="flex items-center justify-center gap-2 mt-6 py-3 px-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20"
          >
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span className="text-sm font-medium text-emerald-400">
              Excellent improvement! Your resume is now highly optimized.
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

interface ScoreBreakdownRowProps {
  category: string;
  before: number;
  after: number;
  maxValue?: number;
  delay?: number;
}

export function ScoreBreakdownRow({
  category,
  before,
  after,
  maxValue = 100,
  delay = 0,
}: ScoreBreakdownRowProps) {
  const change = after - before;

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay, duration: 0.3 }}
      className="flex items-center gap-4 py-3 border-b border-border/30 last:border-0"
    >
      {/* Category */}
      <span className="text-sm font-medium w-32 flex-shrink-0">{category}</span>

      {/* Before bar */}
      <div className="flex-1 min-w-0">
        <div className="h-2 bg-muted/30 rounded-full overflow-hidden">
          <motion.div
            className="h-full rounded-full bg-muted-foreground/30"
            initial={{ width: 0 }}
            animate={{ width: `${(before / maxValue) * 100}%` }}
            transition={{ delay: delay + 0.2, duration: 0.6 }}
          />
        </div>
      </div>
      <span className="text-xs text-muted-foreground w-8 text-right tabular-nums">
        {before}%
      </span>

      {/* After bar */}
      <div className="flex-1 min-w-0">
        <div className="h-2 bg-muted/30 rounded-full overflow-hidden">
          <motion.div
            className={cn(
              "h-full rounded-full",
              after >= 80
                ? "bg-emerald-500"
                : after >= 60
                ? "bg-amber-500"
                : "bg-red-500"
            )}
            initial={{ width: 0 }}
            animate={{ width: `${(after / maxValue) * 100}%` }}
            transition={{ delay: delay + 0.4, duration: 0.6 }}
          />
        </div>
      </div>
      <span className="text-xs font-medium w-8 text-right tabular-nums">
        {after}%
      </span>

      {/* Change */}
      <span
        className={cn(
          "text-xs font-bold w-12 text-right tabular-nums",
          change > 0
            ? "text-emerald-400"
            : change < 0
            ? "text-red-400"
            : "text-muted-foreground"
        )}
      >
        {change > 0 ? "+" : ""}
        {change}%
      </span>
    </motion.div>
  );
}
