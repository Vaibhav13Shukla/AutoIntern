"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  FolderOpen,
  FileText,
  Copy,
  Check,
  Download,
  RefreshCw,
  AlertCircle,
  File,
  FileJson,
  FileCheck,
} from "lucide-react";
import { PageWrapper, PageHeader } from "@/components/layout/page-wrapper";
import { GlassCard } from "@/components/ui/custom/glass-card";
import { GradientButton } from "@/components/ui/custom/gradient-button";
import { EmptyState } from "@/components/ui/custom/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireAuth } from "@/hooks/use-auth";
import { enginesApi, WorkspaceTree } from "@/lib/api/engines";
import { cn } from "@/lib/utils";

function getFileIcon(filename: string) {
  if (filename.endsWith(".json")) return <FileJson className="w-4 h-4 text-amber-400" />;
  if (filename.endsWith(".md")) return <FileText className="w-4 h-4 text-blue-400" />;
  if (filename.includes("resume")) return <FileCheck className="w-4 h-4 text-green-400" />;
  return <File className="w-4 h-4 text-muted-foreground" />;
}

function getFileCategory(filepath: string): string {
  if (filepath.includes("tailored_resume")) return "Tailored Resumes";
  if (filepath.includes("cover_letter")) return "Cover Letters";
  if (filepath.includes("cold_email")) return "Cold Emails";
  if (filepath.includes("linkedin")) return "LinkedIn Messages";
  if (filepath.includes("prep") || filepath.includes("intel") || filepath.includes("study") || filepath.includes("mock") || filepath.includes("MASTER")) return "Prep Materials";
  if (filepath.includes("scout")) return "Scout Reports";
  return "Other Files";
}

function safeStringify(content: unknown): string {
  if (typeof content === "string") return content;
  if (content === null || content === undefined) return "";
  if (typeof content === "object") {
    try {
      return JSON.stringify(content, null, 2);
    } catch {
      return String(content);
    }
  }
  return String(content);
}

export default function FilesPage() {
  const { isLoading: authLoading } = useRequireAuth();
  const [tree, setTree] = useState<WorkspaceTree | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState("");
  const [loadingFile, setLoadingFile] = useState(false);
  const [copied, setCopied] = useState(false);

  const fetchTree = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await enginesApi.getWorkspaceTree();
      setTree(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to load workspace");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      fetchTree();
    }
  }, [authLoading]);

  const handleFileClick = async (filepath: string) => {
    setSelectedFile(filepath);
    setLoadingFile(true);
    setFileContent("");
    try {
      const file = await enginesApi.getWorkspaceFile(filepath);
      // Safely convert content to string (handles JSON objects)
      setFileContent(safeStringify(file.content));
    } catch (err: any) {
      const detail = err.response?.data?.detail || "Failed to load file";
      setFileContent("Error loading file: " + detail);
    } finally {
      setLoadingFile(false);
    }
  };

  const handleCopy = async () => {
    if (!fileContent) return;
    try {
      await navigator.clipboard.writeText(fileContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  // Group files by category
  const groupedFiles: Record<string, string[]> = {};
  if (tree?.files) {
    tree.files.forEach((filepath) => {
      const category = getFileCategory(filepath);
      if (!groupedFiles[category]) {
        groupedFiles[category] = [];
      }
      groupedFiles[category].push(filepath);
    });
  }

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
        title="Files"
        subtitle="Browse your generated documents"
        icon={<FolderOpen className="w-5 h-5 text-white" />}
        action={
          <GradientButton
            variant="secondary"
            size="sm"
            onClick={fetchTree}
            icon={<RefreshCw className="w-4 h-4" />}
          >
            Refresh
          </GradientButton>
        }
      />

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          icon={<AlertCircle className="w-8 h-8" />}
          title="Failed to load files"
          description={error}
          actionLabel="Retry"
          onAction={fetchTree}
        />
      ) : !tree || tree.file_count === 0 ? (
        <EmptyState
          icon={<FolderOpen className="w-8 h-8" />}
          title="No files yet"
          description="Your generated documents will appear here after using the Scout, Apply, or Prepare engines."
          actionLabel="Start Scouting"
          onAction={() => {
            if (typeof window !== "undefined") {
              window.location.href = "/scout";
            }
          }}
        />
      ) : (
        <div className="grid lg:grid-cols-[320px_1fr] gap-6">
          {/* File Tree */}
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {tree.file_count} file{tree.file_count !== 1 ? "s" : ""}
            </p>

            {Object.entries(groupedFiles).map(([category, files], catIndex) => (
              <motion.div
                key={category}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: catIndex * 0.05 }}
              >
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                  {category}
                </p>
                <div className="space-y-1">
                  {files.map((filepath, index) => {
                    const filename = filepath.split("/").pop() || filepath;
                    const isActive = selectedFile === filepath;

                    return (
                      <motion.button
                        key={filepath}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: catIndex * 0.05 + index * 0.03 }}
                        onClick={() => handleFileClick(filepath)}
                        className={cn(
                          "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-sm transition-all duration-200",
                          isActive
                            ? "bg-primary/15 border border-primary/30 text-foreground"
                            : "hover:bg-muted/30 text-muted-foreground hover:text-foreground border border-transparent"
                        )}
                      >
                        {getFileIcon(filename)}
                        <span className="truncate">{filename}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            ))}
          </div>

          {/* File Viewer */}
          <div>
            {selectedFile ? (
              <GlassCard hoverable={false}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    {getFileIcon(selectedFile)}
                    <h3 className="font-semibold text-sm truncate">
                      {selectedFile.split("/").pop()}
                    </h3>
                  </div>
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
                      if (selectedFile) enginesApi.downloadPdf(selectedFile);
                    }}
                    icon={<Download className="w-3.5 h-3.5" />}
                  >
                    PDF
                  </GradientButton>
                </div>

                <div className="rounded-lg bg-background/50 border border-border/30 p-4 sm:p-6 min-h-[400px] max-h-[600px] overflow-y-auto">
                  {loadingFile ? (
                    <div className="flex items-center justify-center py-12">
                      <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : (
                    <pre className="text-sm text-foreground/90 whitespace-pre-wrap font-sans leading-relaxed">
                      {fileContent}
                    </pre>
                  )}
                </div>
              </GlassCard>
            ) : (
              <div className="flex items-center justify-center h-full min-h-[400px] rounded-xl border border-dashed border-border/50">
                <div className="text-center">
                  <FileText className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">
                    Select a file to view its contents
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </PageWrapper>
  );
}
