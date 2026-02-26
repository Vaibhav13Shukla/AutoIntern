"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface ScoreGaugeProps {
  score: number;
  maxScore?: number;
  size?: "sm" | "md" | "lg";
  label?: string;
  showLabel?: boolean;
  animated?: boolean;
  className?: string;
}

const sizeConfig = {
  sm: { dimension: 80, strokeWidth: 6, fontSize: "text-lg", labelSize: "text-[10px]" },
  md: { dimension: 120, strokeWidth: 8, fontSize: "text-3xl", labelSize: "text-xs" },
  lg: { dimension: 160, strokeWidth: 10, fontSize: "text-4xl", labelSize: "text-sm" },
};

function getScoreColor(score: number): {
  stroke: string;
  text: string;
  glow: string;
  label: string;
} {
  if (score >= 85)
    return {
      stroke: "oklch(0.7 0.15 160)",
      text: "text-emerald-400",
      glow: "drop-shadow(0 0 8px oklch(0.7 0.15 160 / 0.5))",
      label: "Excellent",
    };
  if (score >= 70)
    return {
      stroke: "oklch(0.6 0.17 160)",
      text: "text-green-400",
      glow: "drop-shadow(0 0 8px oklch(0.6 0.17 160 / 0.4))",
      label: "Good",
    };
  if (score >= 50)
    return {
      stroke: "oklch(0.7 0.15 80)",
      text: "text-amber-400",
      glow: "drop-shadow(0 0 8px oklch(0.7 0.15 80 / 0.4))",
      label: "Fair",
    };
  return {
    stroke: "oklch(0.55 0.2 25)",
    text: "text-red-400",
    glow: "drop-shadow(0 0 8px oklch(0.55 0.2 25 / 0.4))",
    label: "Needs Work",
  };
}

export function ScoreGauge({
  score,
  maxScore = 100,
  size = "md",
  label,
  showLabel = true,
  animated = true,
  className,
}: ScoreGaugeProps) {
  const [displayScore, setDisplayScore] = useState(animated ? 0 : score);
  const config = sizeConfig[size];
  const radius = (config.dimension - config.strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const normalizedScore = Math.min(score, maxScore);
  const percentage = normalizedScore / maxScore;
  const strokeDashoffset = circumference * (1 - (animated ? displayScore / maxScore : percentage));
  const scoreColor = getScoreColor(score);

  useEffect(() => {
    if (!animated) {
      setDisplayScore(score);
      return;
    }
    let startTime: number;
    const duration = 1500;
    const startValue = 0;

    function animate(timestamp: number) {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startValue + (score - startValue) * eased);
      setDisplayScore(current);
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    }

    const timer = setTimeout(() => {
      requestAnimationFrame(animate);
    }, 300);

    return () => clearTimeout(timer);
  }, [score, animated]);

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <div
        className="relative"
        style={{
          width: config.dimension,
          height: config.dimension,
        }}
      >
        <svg
          width={config.dimension}
          height={config.dimension}
          viewBox={`0 0 ${config.dimension} ${config.dimension}`}
          className="transform -rotate-90"
          style={{ filter: scoreColor.glow }}
        >
          {/* Background circle */}
          <circle
            cx={config.dimension / 2}
            cy={config.dimension / 2}
            r={radius}
            fill="none"
            stroke="oklch(1 0 0 / 0.06)"
            strokeWidth={config.strokeWidth}
          />
          {/* Progress circle */}
          <motion.circle
            cx={config.dimension / 2}
            cy={config.dimension / 2}
            r={radius}
            fill="none"
            stroke={scoreColor.stroke}
            strokeWidth={config.strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: animated ? 1.5 : 0, ease: "easeOut", delay: 0.3 }}
          />
        </svg>
        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={cn(
              config.fontSize,
              "font-bold tabular-nums",
              scoreColor.text
            )}
          >
            {displayScore}
          </span>
        </div>
      </div>
      {showLabel && (
        <div className="text-center">
          {label && (
            <p className={cn(config.labelSize, "text-muted-foreground font-medium")}>
              {label}
            </p>
          )}
          <p className={cn(config.labelSize, "font-semibold", scoreColor.text)}>
            {scoreColor.label}
          </p>
        </div>
      )}
    </div>
  );
}
