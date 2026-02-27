"use client";

import { motion } from "framer-motion";
import {
  User,
  Mail,
  Phone,
  GraduationCap,
  Briefcase,
  Code,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { GlassCard, GlassCardHeader } from "@/components/ui/custom/glass-card";
import { SkillBadgeGroup } from "@/components/ui/custom/skill-badge";
import { ParsedResume } from "@/lib/api/engines";
import { cn } from "@/lib/utils";

interface ResumeDisplayProps {
  resume: ParsedResume;
  compact?: boolean;
  className?: string;
}

function safeString(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

export function ResumeDisplay({
  resume,
  compact = false,
  className,
}: ResumeDisplayProps) {
  if (resume.parse_failed || resume.raw_text) {
    return (
      <GlassCard className={className}>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <p className="font-semibold text-amber-400">Resume Uploaded</p>
            <p className="text-sm text-muted-foreground">
              AI parsing had limited results. Your resume is still usable for all engines.
            </p>
          </div>
        </div>
      </GlassCard>
    );
  }

  // Collect all skills into a flat array
  const allSkills: string[] = [];
  if (resume.skills && typeof resume.skills === "object") {
    Object.values(resume.skills).forEach((skillList) => {
      if (Array.isArray(skillList)) {
        skillList.forEach((s) => {
          if (typeof s === "string" && s.trim()) {
            allSkills.push(s.trim());
          }
        });
      }
    });
  }

  if (compact) {
    return (
      <div className={cn("flex items-center gap-3", className)}>
        <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-emerald-400">
            Resume: {safeString(resume.name) || "Uploaded"}
          </p>
          <p className="text-xs text-muted-foreground">
            {allSkills.length} skills detected • Ready for engines
          </p>
        </div>
      </div>
    );
  }

  return (
    <GlassCard className={className}>
      <GlassCardHeader
        icon={<CheckCircle2 className="w-5 h-5 text-emerald-400" />}
        title="Resume Parsed Successfully"
        subtitle="Your profile is ready for AI-powered job matching"
      />

      <div className="space-y-5">
        {/* Personal Info */}
        <div className="grid sm:grid-cols-3 gap-3">
          {resume.name && (
            <div className="flex items-center gap-2 text-sm">
              <User className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <span className="truncate">{safeString(resume.name)}</span>
            </div>
          )}
          {resume.email && (
            <div className="flex items-center gap-2 text-sm">
              <Mail className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <span className="truncate">{safeString(resume.email)}</span>
            </div>
          )}
          {resume.phone && (
            <div className="flex items-center gap-2 text-sm">
              <Phone className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <span className="truncate">{safeString(resume.phone)}</span>
            </div>
          )}
        </div>

        {/* Skills */}
        {allSkills.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Code className="w-4 h-4 text-primary" />
              <p className="text-sm font-medium">Skills ({allSkills.length})</p>
            </div>
            <SkillBadgeGroup
              skills={allSkills}
              variant="match"
              maxVisible={15}
              size="sm"
            />
          </div>
        )}

        {/* Education */}
        {resume.education && resume.education.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <GraduationCap className="w-4 h-4 text-primary" />
              <p className="text-sm font-medium">Education</p>
            </div>
            <div className="space-y-2">
              {resume.education.slice(0, 3).map((edu, i) => (
                <div
                  key={i}
                  className="text-sm text-muted-foreground bg-muted/10 rounded-lg px-3 py-2"
                >
                  <p className="font-medium text-foreground">
                    {safeString(edu.degree || edu.field || "Degree")}
                  </p>
                  <p>{safeString(edu.institution || "")}</p>
                  {edu.dates && (
                    <p className="text-xs">{safeString(edu.dates)}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Experience */}
        {resume.experience && resume.experience.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Briefcase className="w-4 h-4 text-primary" />
              <p className="text-sm font-medium">Experience</p>
            </div>
            <div className="space-y-2">
              {resume.experience.slice(0, 3).map((exp, i) => (
                <div
                  key={i}
                  className="text-sm text-muted-foreground bg-muted/10 rounded-lg px-3 py-2"
                >
                  <p className="font-medium text-foreground">
                    {safeString(exp.title || "Role")}
                  </p>
                  <p>{safeString(exp.company || "")}</p>
                  {exp.dates && (
                    <p className="text-xs">{safeString(exp.dates)}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </GlassCard>
  );
}
