"use client";

import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload,
  FileText,
  Check,
  AlertCircle,
  X,
  Loader2,
} from "lucide-react";
import { GradientButton } from "@/components/ui/custom/gradient-button";
import { enginesApi, ParsedResume } from "@/lib/api/engines";
import { cn } from "@/lib/utils";

interface ResumeUploadProps {
  onUploadComplete: (parsed: ParsedResume) => void;
  compact?: boolean;
  className?: string;
}

export function ResumeUpload({
  onUploadComplete,
  compact = false,
  className,
}: ResumeUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((selectedFile: File) => {
    setError("");
    if (!selectedFile.name.endsWith(".pdf")) {
      setError("Only PDF files are accepted");
      return;
    }
    if (selectedFile.size > 5 * 1024 * 1024) {
      setError("File must be under 5MB");
      return;
    }
    setFile(selectedFile);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const dropped = e.dataTransfer.files[0];
      if (dropped) handleFile(dropped);
    },
    [handleFile]
  );

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const result = await enginesApi.uploadResume(file);
      onUploadComplete(result.parsed);
    } catch (err: any) {
      setError(
        err.response?.data?.detail || "Upload failed. Please try again."
      );
    } finally {
      setUploading(false);
    }
  };

  if (compact && !file) {
    return (
      <div className={className}>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
        <GradientButton
          onClick={() => fileInputRef.current?.click()}
          icon={<Upload className="w-4 h-4" />}
          size="sm"
        >
          Upload Resume
        </GradientButton>
      </div>
    );
  }

  return (
    <div className={className}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />

      {!file ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-300",
            isDragging
              ? "border-primary bg-primary/5"
              : "border-border/50 hover:border-primary/50 hover:bg-muted/10"
          )}
        >
          <motion.div
            animate={isDragging ? { scale: 1.05 } : { scale: 1 }}
            className="flex flex-col items-center gap-3"
          >
            <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
              <Upload className="w-6 h-6 text-primary" />
            </div>
            <div>
              <p className="font-semibold mb-1">
                {isDragging ? "Drop your resume here" : "Upload your resume"}
              </p>
              <p className="text-sm text-muted-foreground">
                Drag & drop or click to browse • PDF only, max 5MB
              </p>
            </div>
          </motion.div>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-border/50 bg-card/30 p-4"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {(file.size / 1024).toFixed(1)} KB
              </p>
            </div>
            <button
              onClick={() => {
                setFile(null);
                setError("");
              }}
              className="p-1.5 rounded-lg hover:bg-muted/30 transition-colors"
            >
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-destructive text-sm mb-3">
              <AlertCircle className="w-4 h-4" />
              <span>{error}</span>
            </div>
          )}

          <GradientButton
            fullWidth
            loading={uploading}
            loadingText="Parsing resume..."
            onClick={handleUpload}
            icon={<Upload className="w-4 h-4" />}
          >
            Upload & Parse Resume
          </GradientButton>
        </motion.div>
      )}
    </div>
  );
}
