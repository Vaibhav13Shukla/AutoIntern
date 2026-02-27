"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  GraduationCap,
  Building2,
  Briefcase,
  Calendar,
  FileText,
  Copy,
  Check,
  Download,
  AlertCircle,
  BookOpen,
  MessageSquare,
  Search,
  Crown,
  Wand2,
} from "lucide-react";
import { PageWrapper, PageHeader } from "@/components/layout/page-wrapper";
import { GlassCard, GlassCardHeader } from "@/components/ui/custom/glass-card";
import { GradientButton } from "@/components/ui/custom/gradient-button";
import { EmptyState } from "@/components/ui/custom/empty-state";
import { LoadingSteps } from "@/components/ui/custom/loading-steps";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRequireAuth } from "@/hooks/use-auth";
import { enginesApi, PrepareResponse } from "@/lib/api/engines";
import { cn } from "@/lib/utils";

const prepSteps = [
  { label: "Researching company", detail: "Gathering intel via Tavily search" },
  { label: "Analyzing role requirements", detail: "Extracting key competencies" },
  { label: "Building study plan", detail: "Creating day-by-day preparation" },
  { label: "Generating mock questions", detail: "20 tailored interview questions" },
  { label: "Compiling master document", detail: "Combining all materials" },
];

type PageState = "form" | "loading" | "results" | "error";

interface DocCard {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  featured?: boolean;
}

const docCards: DocCard[] = [
  {
    id: "company_intel.md",
    title: "Company Intelligence",
    description: "Deep research on company culture, products, and recent news",
    icon: <Building2 className="w-5 h-5" />,
    color: "text-blue-400",
  },
  {
    id: "study_plan.md",
    title: "Study Plan",
    description: "Day-by-day preparation schedule tailored to your timeline",
    icon: <Calendar className="w-5 h-5" />,
    color: "text-amber-400",
  },
  {
    id: "mock_interview.md",
    title: "Mock Interview",
    description: "20 practice questions with suggested answers",
    icon: <MessageSquare className="w-5 h-5" />,
    color: "text-green-400",
  },
  {
    id: "MASTER_PREP.md",
    title: "Master Prep Document",
    description: "All materials combined in one comprehensive document",
    icon: <Crown className="w-5 h-5" />,
    color: "text-purple-400",
    featured: true,
  },
];

export default function PreparePage() {
  const { isLoading: authLoading } = useRequireAuth();
  const searchParams = useSearchParams();

  const [pageState, setPageState] = useState<PageState>("form");
  const [company, setCompany] = useState(searchParams.get("company") || "");
  const [roleTitle, setRoleTitle] = useState(searchParams.get("role") || "");
  const [jobDescription, setJobDescription] = useState("");
  const [days, setDays] = useState("5");
  const [currentStep, setCurrentStep] = useState(0);
  const [results, setResults] = useState<PrepareResponse | null>(null);
  const [error, setError] = useState("");
  const [activeDoc, setActiveDoc] = useState<string | null>(null);
  const [docContent, setDocContent] = useState<Record<string, string>>({});
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const c = searchParams.get("company");
    const r = searchParams.get("role");
    if (c) setCompany(c);
    if (r) setRoleTitle(r);
  }, [searchParams]);

  const handlePrepare = async () => {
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
        if (prev >= prepSteps.length - 1) {
          clearInterval(stepInterval);
          return prev;
        }
        return prev + 1;
      });
    }, 10000);

    try {
      const data = await enginesApi.prepare({
        job_description: jobDescription.trim(),
        company: company.trim(),
        role_title: roleTitle.trim(),
        days: parseInt(days) || 5,
      });
      clearInterval(stepInterval);
      setResults(data);
      setPageState("results");
    } catch (err: any) {
      clearInterval(stepInterval);
      setError(
        err.response?.data?.detail || "Preparation failed. Please try again."
      );
      setPageState("error");
    }
  };

  const handleViewDoc = async (docId: string) => {
    setActiveDoc(docId);

    if (docContent[docId]) return;
    if (!results?.saved_files) return;

    const filepath = results.saved_files[docId];
    if (!filepath) return;

    setLoadingDoc(true);
    try {
      const file = await enginesApi.getWorkspaceFile(filepath);
      setDocContent((prev) => ({ ...prev, [docId]: file.content }));
    } catch (err) {
      setDocContent((prev) => ({
        ...prev,
        [docId]: "Failed to load document. Please try again.",
      }));
    } finally {
      setLoadingDoc(false);
    }
  };

  const handleCopy = async () => {
    if (!activeDoc || !docContent[activeDoc]) return;
    try {
      await navigator.clipboard.writeText(docContent[activeDoc]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const handleNewPrep = () => {
    setResults(null);
    setDocContent({});
    setActiveDoc(null);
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
        title="Interview Prep"
        subtitle="AI-powered research, study plan, and mock questions"
        icon={<GraduationCap className="w-5 h-5 text-white" />}
        action={
          pageState === "results" ? (
            <GradientButton
              variant="secondary"
              onClick={handleNewPrep}
              icon={<GraduationCap className="w-4 h-4" />}
            >
              New Prep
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
                {/* Company & Role */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="company">Company Name</Label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        id="company"
                        placeholder="e.g., Google"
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
                        placeholder="e.g., SWE Intern"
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
                    className="min-h-[160px] bg-secondary/50 border-border/50 resize-y"
                  />
                </div>

                {/* Days */}
                <div className="space-y-2">
                  <Label htmlFor="days">Days Until Interview</Label>
                  <div className="relative w-32">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="days"
                      type="number"
                      min="1"
                      max="30"
                      value={days}
                      onChange={(e) => setDays(e.target.value)}
                      className="pl-10 h-11 bg-secondary/50 border-border/50"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Study plan will be customized for {days || 5} day(s)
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
                  onClick={handlePrepare}
                  icon={<BookOpen className="w-5 h-5" />}
                  glow
                >
                  Generate Prep Materials
                </GradientButton>

                <p className="text-xs text-center text-muted-foreground">
                  Takes about 30–90 seconds • Generates 4 documents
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
              steps={prepSteps}
              currentStep={currentStep}
              title="Preparing your materials"
              subtitle={`Researching ${company || "the company"}`}
              icon={
                <Search className="w-8 h-8 text-white animate-pulse" />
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
              description={
                error || "Prep failed. Please check your API keys and try again."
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
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20"
            >
              <Check className="w-4 h-4 text-emerald-400" />
              <span className="text-sm font-medium text-emerald-400">
                Your prep materials for {results.company} are ready!
              </span>
            </motion.div>

            {/* Document Cards Grid */}
            <div className="grid sm:grid-cols-2 gap-4">
              {docCards.map((card, index) => {
                const isActive = activeDoc === card.id;
                const fileExists = results.files_generated?.includes(card.id) ||
                  results.saved_files?.[card.id];

                return (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1, duration: 0.4 }}
                    onClick={() => fileExists && handleViewDoc(card.id)}
                    className={cn(
                      "rounded-xl border p-5 transition-all duration-300 cursor-pointer",
                      card.featured
                        ? "sm:col-span-2 bg-gradient-to-br from-purple-500/10 via-card/30 to-indigo-500/10"
                        : "bg-card/30 backdrop-blur-sm",
                      isActive
                        ? "border-primary/50 shadow-lg shadow-primary/5"
                        : "border-border/50 hover:border-border hover:-translate-y-0.5",
                      !fileExists && "opacity-50 cursor-not-allowed"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          "w-10 h-10 rounded-xl flex items-center justify-center",
                          isActive ? "bg-primary/20" : "bg-muted/30"
                        )}
                      >
                        <div className={isActive ? "text-primary" : card.color}>
                          {card.icon}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-sm mb-0.5">
                          {card.title}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {card.description}
                        </p>
                      </div>
                      {card.featured && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-purple-500/15 text-purple-400 border border-purple-500/20 flex-shrink-0">
                          Complete
                        </span>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Document Viewer */}
            <AnimatePresence mode="wait">
              {activeDoc && (
                <motion.div
                  key={activeDoc}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3 }}
                >
                  <GlassCard hoverable={false}>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold">
                        {docCards.find((d) => d.id === activeDoc)?.title}
                      </h3>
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
                          if (!activeDoc || !results?.saved_files) return;
                          const fp = results.saved_files[activeDoc];
                          if (fp) enginesApi.downloadPdf(fp);
                        }}
                        icon={<Download className="w-3.5 h-3.5" />}
                      >
                        PDF
                      </GradientButton>
                    </div>

                    <div className="rounded-lg bg-background/50 border border-border/30 p-4 sm:p-6 min-h-[300px] max-h-[600px] overflow-y-auto">
                      {loadingDoc ? (
                        <div className="flex items-center justify-center py-12">
                          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                        </div>
                      ) : docContent[activeDoc] ? (
                        <pre className="text-sm text-foreground/90 whitespace-pre-wrap font-sans leading-relaxed">
                          {docContent[activeDoc]}
                        </pre>
                      ) : (
                        <div className="text-center py-12 text-muted-foreground text-sm">
                          Loading document...
                        </div>
                      )}
                    </div>
                  </GlassCard>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}
