"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Radar,
  Briefcase,
  MapPin,
  Upload,
  ExternalLink,
  FileX,
  ArrowRight,
  FileEdit,
  AlertCircle,
  TrendingDown,
} from "lucide-react";
import { PageWrapper, PageHeader } from "@/components/layout/page-wrapper";
import { GlassCard, GlassCardHeader } from "@/components/ui/custom/glass-card";
import { GradientButton } from "@/components/ui/custom/gradient-button";
import { EmptyState } from "@/components/ui/custom/empty-state";
import { LoadingSteps } from "@/components/ui/custom/loading-steps";
import { SkillBadge, SkillBadgeGroup } from "@/components/ui/custom/skill-badge";
import { ScoreGauge } from "@/components/ui/custom/score-gauge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireAuth } from "@/hooks/use-auth";
import { enginesApi, ScoutResponse, InternshipListing } from "@/lib/api/engines";
import { cn } from "@/lib/utils";

const scoutSteps = [
  { label: "Parsing your resume", detail: "Extracting skills and experience" },
  { label: "Searching job boards", detail: "Querying multiple sources via Tavily" },
  { label: "Found listings", detail: "Analyzing relevance to your profile" },
  { label: "Scoring matches", detail: "AI evaluating each opportunity" },
  { label: "Ranking results", detail: "Sorting by best match quality" },
];

type PageState = "upload" | "form" | "loading" | "results" | "error";

export default function ScoutPage() {
  const { isLoading: authLoading } = useRequireAuth();
  const [pageState, setPageState] = useState<PageState>("form");
  const [targetRole, setTargetRole] = useState("");
  const [location, setLocation] = useState("");
  const [currentStep, setCurrentStep] = useState(0);
  const [results, setResults] = useState<ScoutResponse | null>(null);
  const [error, setError] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [hasResume, setHasResume] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async () => {
    if (!resumeFile) return;
    setUploading(true);
    try {
      await enginesApi.uploadResume(resumeFile);
      setHasResume(true);
      setPageState("form");
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to upload resume");
      setPageState("error");
    } finally {
      setUploading(false);
    }
  };

  const handleScout = async () => {
    if (!targetRole.trim()) {
      setError("Please enter a target role");
      return;
    }

    setError("");
    setPageState("loading");
    setCurrentStep(0);

    // Simulate step progression
    const stepInterval = setInterval(() => {
      setCurrentStep((prev) => {
        if (prev >= scoutSteps.length - 1) {
          clearInterval(stepInterval);
          return prev;
        }
        return prev + 1;
      });
    }, 8000);

    try {
      const data = await enginesApi.scout({
        target_role: targetRole.trim(),
        location: location.trim() || undefined,
      });
      clearInterval(stepInterval);
      setResults(data);
      setPageState("results");
    } catch (err: any) {
      clearInterval(stepInterval);
      if (err.response?.status === 400) {
        setHasResume(false);
        setPageState("upload");
      } else {
        setError(
          err.response?.data?.detail || "Scout failed. Please try again."
        );
        setPageState("error");
      }
    }
  };

  const handleNewSearch = () => {
    setResults(null);
    setTargetRole("");
    setLocation("");
    setPageState("form");
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-emerald-400";
    if (score >= 60) return "text-green-400";
    if (score >= 40) return "text-amber-400";
    return "text-red-400";
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 80) return "bg-emerald-500/15 border-emerald-500/30";
    if (score >= 60) return "bg-green-500/15 border-green-500/30";
    if (score >= 40) return "bg-amber-500/15 border-amber-500/30";
    return "bg-red-500/15 border-red-500/30";
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <PageWrapper>
      <PageHeader
        title="Scout Internships"
        subtitle="AI-powered job search across the web"
        icon={<Radar className="w-5 h-5 text-white" />}
        action={
          pageState === "results" ? (
            <GradientButton
              variant="secondary"
              onClick={handleNewSearch}
              icon={<Radar className="w-4 h-4" />}
            >
              New Search
            </GradientButton>
          ) : undefined
        }
      />

      <AnimatePresence mode="wait">
        {/* Upload State */}
        {pageState === "upload" && (
          <motion.div
            key="upload"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
          >
            <EmptyState
              icon={<FileX className="w-8 h-8" />}
              title="No resume found"
              description="Upload your resume first so we can match you with relevant internships."
              actionLabel="Select Resume"
              onAction={() => fileInputRef.current?.click()}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setResumeFile(file);
                }
              }}
            />
            {resumeFile && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-md mx-auto mt-4"
              >
                <GlassCard>
                  <div className="flex items-center gap-3 mb-4">
                    <Upload className="w-5 h-5 text-primary" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {resumeFile.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {(resumeFile.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                  <GradientButton
                    fullWidth
                    loading={uploading}
                    loadingText="Uploading..."
                    onClick={handleUpload}
                    icon={<Upload className="w-4 h-4" />}
                  >
                    Upload Resume
                  </GradientButton>
                </GlassCard>
              </motion.div>
            )}
          </motion.div>
        )}

        {/* Form State */}
        {pageState === "form" && (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="max-w-2xl mx-auto"
          >
            <GlassCard>
              <div className="space-y-5">
                {/* Target Role */}
                <div className="space-y-2">
                  <Label htmlFor="targetRole">Target Role</Label>
                  <div className="relative">
                    <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="targetRole"
                      placeholder="e.g., Software Engineer, Data Scientist, Product Manager"
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="pl-10 h-11 bg-secondary/50 border-border/50"
                    />
                  </div>
                </div>

                {/* Location */}
                <div className="space-y-2">
                  <Label htmlFor="location">
                    Location{" "}
                    <span className="text-muted-foreground">(optional)</span>
                  </Label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="location"
                      placeholder="e.g., San Francisco, Remote, New York"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="pl-10 h-11 bg-secondary/50 border-border/50"
                    />
                  </div>
                </div>

                {error && (
                  <div className="flex items-center gap-2 text-destructive text-sm">
                    <AlertCircle className="w-4 h-4" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Submit */}
                <GradientButton
                  fullWidth
                  size="lg"
                  onClick={handleScout}
                  icon={<Radar className="w-5 h-5" />}
                  glow
                >
                  Start Scouting
                </GradientButton>

                <p className="text-xs text-center text-muted-foreground">
                  Usually takes 30–90 seconds • Searches multiple job sources
                </p>
              </div>
            </GlassCard>
          </motion.div>
        )}

        {/* Loading State */}
        {pageState === "loading" && (
          <motion.div
            key="loading"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
          >
            <LoadingSteps
              steps={scoutSteps}
              currentStep={currentStep}
              title="Scouting opportunities"
              subtitle="Searching the web for your perfect internship match"
              icon={
                <Radar className="w-8 h-8 text-white animate-radar" />
              }
            />
          </motion.div>
        )}

        {/* Error State */}
        {pageState === "error" && (
          <motion.div
            key="error"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
          >
            <EmptyState
              icon={<AlertCircle className="w-8 h-8" />}
              title="Something went wrong"
              description={error || "Scout failed. Please check your API keys and try again."}
              actionLabel="Try Again"
              onAction={() => setPageState("form")}
              secondaryActionLabel="Check Settings"
              onSecondaryAction={() => {
                if (typeof window !== "undefined") {
                  window.location.href = "/settings";
                }
              }}
            />
          </motion.div>
        )}

        {/* Results State */}
        {pageState === "results" && results && (
          <motion.div
            key="results"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="space-y-6"
          >
            {/* Results Header */}
            <div className="flex items-center justify-between">
              <div>
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-sm text-primary">
                  <Radar className="w-3.5 h-3.5" />
                  {results.total_found} matches found
                </span>
              </div>
            </div>

            {/* Listings */}
            <div className="space-y-4">
              {results.listings.map((listing, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.06, duration: 0.4 }}
                  className="group rounded-xl border border-border/50 bg-card/30 backdrop-blur-sm p-5 hover:border-border hover:bg-card/50 transition-all duration-300"
                >
                  <div className="flex items-start gap-4">
                    {/* Score */}
                    <div className="flex-shrink-0 hidden sm:block">
                      <ScoreGauge
                        score={listing.match_score}
                        size="sm"
                        showLabel={false}
                        animated={false}
                      />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div>
                          <h3 className="font-semibold text-base group-hover:text-primary transition-colors">
                            {listing.title}
                          </h3>
                          <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                            <span>{listing.source}</span>
                          </div>
                        </div>

                        {/* Mobile Score */}
                        <div className="sm:hidden flex-shrink-0">
                          <span
                            className={cn(
                              "inline-flex items-center text-lg font-bold tabular-nums",
                              getScoreColor(listing.match_score)
                            )}
                          >
                            {listing.match_score}
                          </span>
                        </div>
                      </div>

                      {/* Match Summary */}
                      {listing.match_summary && (
                        <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                          {listing.match_summary}
                        </p>
                      )}

                      {/* Skills */}
                      <div className="flex flex-wrap gap-3 mb-3">
                        {listing.matching_skills.length > 0 && (
                          <SkillBadgeGroup
                            skills={listing.matching_skills.slice(0, 5)}
                            variant="match"
                            size="sm"
                          />
                        )}
                        {listing.missing_skills.length > 0 && (
                          <SkillBadgeGroup
                            skills={listing.missing_skills.slice(0, 3)}
                            variant="missing"
                            size="sm"
                          />
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-3">
                        {listing.url && (
                          <a
                            href={listing.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            View Listing
                          </a>
                        )}
                        <Link
                          href={`/apply?company=${encodeURIComponent(listing.source)}&role=${encodeURIComponent(listing.title)}`}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <FileEdit className="w-3 h-3" />
                          Apply with AutoIntern
                        </Link>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Skill Gaps */}
            {results.skill_gaps && results.skill_gaps.length > 0 && (
              <GlassCard delay={0.3}>
                <GlassCardHeader
                  icon={<TrendingDown className="w-5 h-5 text-amber-400" />}
                  title="Skill Gaps Analysis"
                  subtitle="Most commonly required skills you may want to develop"
                />
                <div className="space-y-3">
                  {results.skill_gaps.slice(0, 8).map(([skill, count], index) => (
                    <motion.div
                      key={skill}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.4 + index * 0.05 }}
                      className="flex items-center gap-3"
                    >
                      <span className="text-sm font-medium w-32 truncate">
                        {skill}
                      </span>
                      <div className="flex-1 h-2 bg-muted/30 rounded-full overflow-hidden">
                        <motion.div
                          className="h-full rounded-full bg-amber-500/60"
                          initial={{ width: 0 }}
                          animate={{
                            width: `${(count / (results.skill_gaps[0]?.[1] || 1)) * 100}%`,
                          }}
                          transition={{
                            delay: 0.5 + index * 0.05,
                            duration: 0.6,
                          }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground w-16 text-right">
                        {count} listing{count !== 1 ? "s" : ""}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </GlassCard>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}
