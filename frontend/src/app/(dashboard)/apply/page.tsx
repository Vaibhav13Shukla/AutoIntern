"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileEdit,
  Building2,
  Briefcase,
  FileText,
  Copy,
  Check,
  Download,
  AlertCircle,
  GraduationCap,
  Mail,
  Linkedin,
  FileCheck,
  BarChart3,
  Wand2,
} from "lucide-react";
import { PageWrapper, PageHeader } from "@/components/layout/page-wrapper";
import { GlassCard, GlassCardHeader } from "@/components/ui/custom/glass-card";
import { GradientButton } from "@/components/ui/custom/gradient-button";
import { EmptyState } from "@/components/ui/custom/empty-state";
import { LoadingSteps } from "@/components/ui/custom/loading-steps";
import {
  ScoreComparison,
  ScoreBreakdownRow,
} from "@/components/ui/custom/score-comparison";
import { SkillBadgeGroup } from "@/components/ui/custom/skill-badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRequireAuth } from "@/hooks/use-auth";
import { enginesApi, ApplyResponse } from "@/lib/api/engines";
import { cn } from "@/lib/utils";

const applySteps = [
  { label: "Analyzing job requirements", detail: "Extracting keywords and skills" },
  { label: "Calculating initial ATS score", detail: "Scoring your current resume" },
  { label: "Tailoring resume content", detail: "Optimizing for this specific role" },
  { label: "Generating cover letter", detail: "Creating personalized content" },
  { label: "Creating outreach messages", detail: "Cold email and LinkedIn message" },
  { label: "Final ATS scoring", detail: "Measuring improvement" },
];

type PageState = "form" | "loading" | "results" | "error";
type DocTab = "resume" | "ats" | "cover" | "email" | "linkedin";

const docTabs: { id: DocTab; label: string; icon: React.ReactNode }[] = [
  { id: "resume", label: "Tailored Resume", icon: <FileText className="w-4 h-4" /> },
  { id: "ats", label: "ATS Report", icon: <BarChart3 className="w-4 h-4" /> },
  { id: "cover", label: "Cover Letter", icon: <FileCheck className="w-4 h-4" /> },
  { id: "email", label: "Cold Email", icon: <Mail className="w-4 h-4" /> },
  { id: "linkedin", label: "LinkedIn", icon: <Linkedin className="w-4 h-4" /> },
];

export default function ApplyPage() {
  const { isLoading: authLoading } = useRequireAuth();
  const searchParams = useSearchParams();

  const [pageState, setPageState] = useState<PageState>("form");
  const [company, setCompany] = useState(searchParams.get("company") || "");
  const [roleTitle, setRoleTitle] = useState(searchParams.get("role") || "");
  const [jobDescription, setJobDescription] = useState("");
  const [currentStep, setCurrentStep] = useState(0);
  const [results, setResults] = useState<ApplyResponse | null>(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<DocTab>("resume");
  const [docContents, setDocContents] = useState<Record<string, string>>({});
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [copied, setCopied] = useState(false);

  // Pre-fill from search params
  useEffect(() => {
    const c = searchParams.get("company");
    const r = searchParams.get("role");
    if (c) setCompany(c);
    if (r) setRoleTitle(r);
  }, [searchParams]);

  const handleApply = async () => {
    if (!jobDescription.trim()) {
      setError("Please paste the job description");
      return;
    }
    if (!company.trim()) {
      setError("Please enter the company name");
      return;
    }
    if (!roleTitle.trim()) {
      setError("Please enter the role title");
      return;
    }

    setError("");
    setPageState("loading");
    setCurrentStep(0);

    const stepInterval = setInterval(() => {
      setCurrentStep((prev) => {
        if (prev >= applySteps.length - 1) {
          clearInterval(stepInterval);
          return prev;
        }
        return prev + 1;
      });
    }, 6000);

    try {
      const data = await enginesApi.apply({
        job_description: jobDescription.trim(),
        company: company.trim(),
        role_title: roleTitle.trim(),
      });
      clearInterval(stepInterval);
      setResults(data);
      setPageState("results");
    } catch (err: any) {
      clearInterval(stepInterval);
      setError(
        err.response?.data?.detail || "Application failed. Please try again."
      );
      setPageState("error");
    }
  };

  const loadDocument = async (tab: DocTab) => {
    setActiveTab(tab);

    if (docContents[tab]) return;
    if (!results?.saved_files) return;

    const fileMap: Record<DocTab, string> = {
      resume: results.saved_files.tailored_resume,
      ats: results.saved_files.ats_report,
      cover: results.saved_files.cover_letter,
      email: results.saved_files.cold_email,
      linkedin: results.saved_files.linkedin,
    };

    const filepath = fileMap[tab];
    if (!filepath) return;

    setLoadingDoc(true);
    try {
      const file = await enginesApi.getWorkspaceFile(filepath);
      setDocContents((prev) => ({ ...prev, [tab]: file.content }));
    } catch (err) {
      setDocContents((prev) => ({
        ...prev,
        [tab]: "Failed to load document. Please try again.",
      }));
    } finally {
      setLoadingDoc(false);
    }
  };

  // Auto-load first doc when results arrive
  useEffect(() => {
    if (pageState === "results" && results) {
      loadDocument("resume");
    }
  }, [pageState, results]);

  const handleCopy = async () => {
    const content = docContents[activeTab];
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const handleNewApplication = () => {
    setResults(null);
    setDocContents({});
    setJobDescription("");
    setPageState("form");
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
        title="Tailor Resume"
        subtitle="AI optimizes your resume for this specific job"
        icon={<FileEdit className="w-5 h-5 text-white" />}
        action={
          pageState === "results" ? (
            <GradientButton
              variant="secondary"
              onClick={handleNewApplication}
              icon={<FileEdit className="w-4 h-4" />}
            >
              New Application
            </GradientButton>
          ) : undefined
        }
      />

      <AnimatePresence mode="wait">
        {/* Form State */}
        {pageState === "form" && (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="max-w-3xl mx-auto"
          >
            <GlassCard>
              <div className="space-y-5">
                {/* Company & Role Row */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="company">Company Name</Label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        id="company"
                        placeholder="e.g., Google, Stripe, Meta"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        className="pl-10 h-11 bg-secondary/50 border-border/50"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="role">Role Title</Label>
                    <div className="relative">
                      <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        id="role"
                        placeholder="e.g., Software Engineering Intern"
                        value={roleTitle}
                        onChange={(e) => setRoleTitle(e.target.value)}
                        className="pl-10 h-11 bg-secondary/50 border-border/50"
                      />
                    </div>
                  </div>
                </div>

                {/* Job Description */}
                <div className="space-y-2">
                  <Label htmlFor="jd">Job Description</Label>
                  <Textarea
                    id="jd"
                    placeholder="Paste the full job description here..."
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    className="min-h-[200px] bg-secondary/50 border-border/50 resize-y"
                  />
                  <p className="text-xs text-muted-foreground text-right">
                    {jobDescription.length} characters
                  </p>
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
                  onClick={handleApply}
                  icon={<Wand2 className="w-5 h-5" />}
                  glow
                >
                  Generate Tailored Resume
                </GradientButton>

                <p className="text-xs text-center text-muted-foreground">
                  Takes about 30–60 seconds • Generates 5 documents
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
              steps={applySteps}
              currentStep={currentStep}
              title="Tailoring your resume"
              subtitle={`Optimizing for ${company || "this role"}`}
              icon={<Wand2 className="w-8 h-8 text-white animate-pulse" />}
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
              description={
                error || "Application failed. Please check your API keys and try again."
              }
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
            {/* Success Banner */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-2"
            >
              <p className="text-sm text-muted-foreground">
                Resume tailored for{" "}
                <span className="font-semibold text-foreground">
                  {results.role}
                </span>{" "}
                at{" "}
                <span className="font-semibold text-foreground">
                  {results.company}
                </span>
              </p>
            </motion.div>

            {/* ATS Score Comparison — THE HERO MOMENT */}
            <ScoreComparison
              beforeScore={results.before_ats.total_score}
              afterScore={results.after_ats.total_score}
              beforeLabel="Original"
              afterLabel="Tailored"
            />

            {/* Score Breakdown */}
            <GlassCard delay={0.2}>
              <GlassCardHeader
                icon={<BarChart3 className="w-5 h-5 text-primary" />}
                title="Score Breakdown"
                subtitle="Detailed improvement by category"
              />
              <div className="mt-2">
                <div className="hidden sm:flex items-center gap-4 mb-3 px-1">
                  <span className="text-xs font-medium text-muted-foreground w-32">
                    Category
                  </span>
                  <span className="flex-1 text-xs text-muted-foreground text-center">
                    Before
                  </span>
                  <span className="w-8" />
                  <span className="flex-1 text-xs text-muted-foreground text-center">
                    After
                  </span>
                  <span className="w-8" />
                  <span className="w-12 text-xs text-muted-foreground text-right">
                    Change
                  </span>
                </div>
                <ScoreBreakdownRow
                  category="Keywords"
                  before={results.before_ats.keyword_score}
                  after={results.after_ats.keyword_score}
                  delay={0.3}
                />
                <ScoreBreakdownRow
                  category="Format"
                  before={results.before_ats.format_score}
                  after={results.after_ats.format_score}
                  delay={0.4}
                />
                <ScoreBreakdownRow
                  category="Action Verbs"
                  before={results.before_ats.verb_score}
                  after={results.after_ats.verb_score}
                  delay={0.5}
                />
                <ScoreBreakdownRow
                  category="Quantification"
                  before={results.before_ats.quantification_score}
                  after={results.after_ats.quantification_score}
                  delay={0.6}
                />
              </div>
            </GlassCard>

            {/* Keywords */}
            <div className="grid sm:grid-cols-2 gap-4">
              <GlassCard delay={0.3}>
                <SkillBadgeGroup
                  skills={results.after_ats.matched_keywords || []}
                  variant="match"
                  label="Matched Keywords"
                />
              </GlassCard>
              <GlassCard delay={0.35}>
                <SkillBadgeGroup
                  skills={results.after_ats.missing_keywords || []}
                  variant="missing"
                  label="Still Missing"
                />
              </GlassCard>
            </div>

            {/* Document Tabs */}
            <GlassCard delay={0.4} hoverable={false}>
              <GlassCardHeader
                icon={<FileText className="w-5 h-5 text-primary" />}
                title="Generated Documents"
                subtitle="Review and copy your tailored materials"
                action={
                  <div className="flex items-center gap-2">
                    <GradientButton
                      variant="ghost"
                      size="sm"
                      onClick={handleCopy}
                      icon={
                        copied ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )
                      }
                    >
                      {copied ? "Copied!" : "Copy"}
                    </GradientButton>
                    <GradientButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (!results?.saved_files) return;
                        const fileMap: Record<string, string> = {
                          resume: results.saved_files.tailored_resume,
                          ats: results.saved_files.ats_report,
                          cover: results.saved_files.cover_letter,
                          email: results.saved_files.cold_email,
                          linkedin: results.saved_files.linkedin,
                        };
                        const fp = fileMap[activeTab];
                        if (fp) enginesApi.downloadPdf(fp);
                      }}
                      icon={<Download className="w-3.5 h-3.5" />}
                    >
                      PDF
                    </GradientButton>
                  </div>
                }
              />

              {/* Tab Navigation */}
              <div className="flex gap-1 p-1 bg-muted/20 rounded-lg mb-4 overflow-x-auto">
                {docTabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => loadDocument(tab.id)}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium whitespace-nowrap transition-all duration-200",
                      activeTab === tab.id
                        ? "bg-primary text-white shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
                    )}
                  >
                    {tab.icon}
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                ))}
              </div>

              {/* Document Content */}
              <div className="rounded-lg bg-background/50 border border-border/30 p-4 sm:p-6 min-h-[300px] max-h-[500px] overflow-y-auto">
                {loadingDoc ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : docContents[activeTab] ? (
                  <pre className="text-sm text-foreground/90 whitespace-pre-wrap font-sans leading-relaxed">
                    {docContents[activeTab]}
                  </pre>
                ) : (
                  <div className="text-center py-12 text-muted-foreground text-sm">
                    Select a tab to view the document
                  </div>
                )}
              </div>
            </GlassCard>

            {/* Next Step CTA */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="flex items-center justify-center gap-4 pt-4"
            >
              <Link href={`/prepare?company=${encodeURIComponent(results.company)}&role=${encodeURIComponent(results.role)}`}>
                <GradientButton
                  size="lg"
                  icon={<GraduationCap className="w-5 h-5" />}
                  iconPosition="right"
                >
                  Prepare for {results.company}
                </GradientButton>
              </Link>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}
