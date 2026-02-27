"use client";

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    ClipboardList,
    Building2,
    Briefcase,
    ExternalLink,
    Trash2,
    TrendingUp,
    StickyNote,
    Check,
    X,
    AlertCircle,
    RefreshCw,
    ChevronDown,
} from "lucide-react";
import { PageWrapper, PageHeader } from "@/components/layout/page-wrapper";
import { GlassCard } from "@/components/ui/custom/glass-card";
import { GradientButton } from "@/components/ui/custom/gradient-button";
import { EmptyState } from "@/components/ui/custom/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useRequireAuth } from "@/hooks/use-auth";
import { enginesApi, TrackedApplication } from "@/lib/api/engines";
import { cn } from "@/lib/utils";

const statusConfig: Record<
    string,
    { label: string; color: string; bg: string; border: string }
> = {
    tailored: {
        label: "Tailored",
        color: "text-blue-400",
        bg: "bg-blue-500/10",
        border: "border-blue-500/30",
    },
    applied: {
        label: "Applied",
        color: "text-amber-400",
        bg: "bg-amber-500/10",
        border: "border-amber-500/30",
    },
    interviewing: {
        label: "Interviewing",
        color: "text-purple-400",
        bg: "bg-purple-500/10",
        border: "border-purple-500/30",
    },
    offered: {
        label: "Offered",
        color: "text-emerald-400",
        bg: "bg-emerald-500/10",
        border: "border-emerald-500/30",
    },
    rejected: {
        label: "Rejected",
        color: "text-red-400",
        bg: "bg-red-500/10",
        border: "border-red-500/30",
    },
};

const allStatuses = ["tailored", "applied", "interviewing", "offered", "rejected"];

export default function TrackerPage() {
    const { isLoading: authLoading } = useRequireAuth();
    const [applications, setApplications] = useState<TrackedApplication[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [editingNotes, setEditingNotes] = useState<string | null>(null);
    const [notesValue, setNotesValue] = useState("");
    const [editingUrl, setEditingUrl] = useState<string | null>(null);
    const [urlValue, setUrlValue] = useState("");
    const [statusDropdown, setStatusDropdown] = useState<string | null>(null);
    const [notification, setNotification] = useState<{
        type: "success" | "error";
        message: string;
    } | null>(null);
    const [filter, setFilter] = useState<string>("all");

    const showNotification = (type: "success" | "error", message: string) => {
        setNotification({ type, message });
        setTimeout(() => setNotification(null), 3000);
    };

    const fetchTracker = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const data = await enginesApi.getTracker();
            setApplications(data.applications);
        } catch (err: any) {
            setError(err.response?.data?.detail || "Failed to load tracker");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!authLoading) {
            fetchTracker();
        }
    }, [authLoading, fetchTracker]);

    const handleStatusChange = async (appId: string, newStatus: string) => {
        try {
            await enginesApi.updateTrackerApp(appId, { status: newStatus });
            setApplications((prev) =>
                prev.map((app) =>
                    app.id === appId
                        ? { ...app, status: newStatus as TrackedApplication["status"] }
                        : app
                )
            );
            setStatusDropdown(null);
            showNotification("success", "Status updated");
        } catch (err: any) {
            showNotification("error", "Failed to update status");
        }
    };

    const handleSaveNotes = async (appId: string) => {
        try {
            await enginesApi.updateTrackerApp(appId, { notes: notesValue });
            setApplications((prev) =>
                prev.map((app) =>
                    app.id === appId ? { ...app, notes: notesValue } : app
                )
            );
            setEditingNotes(null);
            showNotification("success", "Notes saved");
        } catch (err: any) {
            showNotification("error", "Failed to save notes");
        }
    };

    const handleSaveUrl = async (appId: string) => {
        try {
            await enginesApi.updateTrackerApp(appId, { job_url: urlValue });
            setApplications((prev) =>
                prev.map((app) =>
                    app.id === appId ? { ...app, job_url: urlValue } : app
                )
            );
            setEditingUrl(null);
            showNotification("success", "URL saved");
        } catch (err: any) {
            showNotification("error", "Failed to save URL");
        }
    };

    const handleDelete = async (appId: string) => {
        try {
            await enginesApi.deleteTrackerApp(appId);
            setApplications((prev) => prev.filter((app) => app.id !== appId));
            showNotification("success", "Application removed");
        } catch (err: any) {
            showNotification("error", "Failed to delete");
        }
    };

    const filteredApps =
        filter === "all"
            ? applications
            : applications.filter((app) => app.status === filter);

    const statusCounts = applications.reduce(
        (acc, app) => {
            acc[app.status] = (acc[app.status] || 0) + 1;
            return acc;
        },
        {} as Record<string, number>
    );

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
                title="Application Tracker"
                subtitle="Track your job applications and their progress"
                icon={<ClipboardList className="w-5 h-5 text-white" />}
                action={
                    <GradientButton
                        variant="secondary"
                        size="sm"
                        onClick={fetchTracker}
                        icon={<RefreshCw className="w-4 h-4" />}
                    >
                        Refresh
                    </GradientButton>
                }
            />

            <AnimatePresence>
                {notification && (
                    <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        className={cn(
                            "flex items-center gap-2 p-3 mb-6 rounded-lg text-sm",
                            notification.type === "success"
                                ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
                                : "bg-destructive/10 border border-destructive/20 text-destructive"
                        )}
                    >
                        {notification.type === "success" ? (
                            <Check className="w-4 h-4" />
                        ) : (
                            <AlertCircle className="w-4 h-4" />
                        )}
                        <span>{notification.message}</span>
                    </motion.div>
                )}
            </AnimatePresence>

            {loading ? (
                <div className="space-y-4">
                    {[...Array(3)].map((_, i) => (
                        <Skeleton key={i} className="h-28 rounded-xl" />
                    ))}
                </div>
            ) : error ? (
                <EmptyState
                    icon={<AlertCircle className="w-8 h-8" />}
                    title="Failed to load tracker"
                    description={error}
                    actionLabel="Retry"
                    onAction={fetchTracker}
                />
            ) : applications.length === 0 ? (
                <EmptyState
                    icon={<ClipboardList className="w-8 h-8" />}
                    title="No applications tracked yet"
                    description="Applications are automatically tracked when you use the Apply engine. Go tailor a resume to get started!"
                    actionLabel="Go to Apply"
                    onAction={() => {
                        if (typeof window !== "undefined") window.location.href = "/apply";
                    }}
                />
            ) : (
                <>
                    <div className="flex flex-wrap gap-2 mb-6">
                        <button
                            onClick={() => setFilter("all")}
                            className={cn(
                                "px-3 py-1.5 rounded-full text-xs font-medium border transition-all",
                                filter === "all"
                                    ? "bg-primary/15 border-primary/30 text-primary"
                                    : "bg-muted/10 border-border/50 text-muted-foreground hover:text-foreground"
                            )}
                        >
                            All ({applications.length})
                        </button>
                        {allStatuses.map((status) => {
                            const config = statusConfig[status];
                            const count = statusCounts[status] || 0;
                            if (count === 0) return null;
                            return (
                                <button
                                    key={status}
                                    onClick={() => setFilter(status)}
                                    className={cn(
                                        "px-3 py-1.5 rounded-full text-xs font-medium border transition-all",
                                        filter === status
                                            ? cn(config.bg, config.border, config.color)
                                            : "bg-muted/10 border-border/50 text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    {config.label} ({count})
                                </button>
                            );
                        })}
                    </div>

                    <div className="space-y-3">
                        {filteredApps.map((app, index) => {
                            const config = statusConfig[app.status] || statusConfig.tailored;
                            return (
                                <motion.div
                                    key={app.id}
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.05, duration: 0.3 }}
                                    className="rounded-xl border border-border/50 bg-card/30 backdrop-blur-sm p-4 hover:border-border transition-all duration-200"
                                >
                                    <div className="flex items-start gap-4">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-3 mb-2 flex-wrap">
                                                <h3 className="font-semibold text-sm">{app.role}</h3>
                                                <span className="text-sm text-muted-foreground">at</span>
                                                <div className="flex items-center gap-1.5">
                                                    <Building2 className="w-3.5 h-3.5 text-muted-foreground" />
                                                    <span className="text-sm font-medium">{app.company}</span>
                                                </div>
                                            </div>

                                            {app.ats_before !== null && app.ats_after !== null && (
                                                <div className="flex items-center gap-2 mb-2">
                                                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                                                    <span className="text-xs text-muted-foreground">
                                                        ATS: {app.ats_before} → {app.ats_after}
                                                    </span>
                                                    {app.ats_improvement !== null &&
                                                        app.ats_improvement > 0 && (
                                                            <span className="text-xs font-bold text-emerald-400">
                                                                +{app.ats_improvement}
                                                            </span>
                                                        )}
                                                </div>
                                            )}

                                            {editingUrl === app.id ? (
                                                <div className="flex items-center gap-2 mb-2">
                                                    <Input
                                                        value={urlValue}
                                                        onChange={(e) => setUrlValue(e.target.value)}
                                                        placeholder="https://..."
                                                        className="h-8 text-xs bg-secondary/50"
                                                    />
                                                    <button
                                                        onClick={() => handleSaveUrl(app.id)}
                                                        className="text-emerald-400 hover:text-emerald-300"
                                                    >
                                                        <Check className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => setEditingUrl(null)}
                                                        className="text-muted-foreground hover:text-foreground"
                                                    >
                                                        <X className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            ) : app.job_url ? (
                                                <a
                                                    href={app.job_url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline mb-2"
                                                >
                                                    <ExternalLink className="w-3 h-3" />
                                                    View Job Posting
                                                </a>
                                            ) : (
                                                <button
                                                    onClick={() => {
                                                        setEditingUrl(app.id);
                                                        setUrlValue("");
                                                    }}
                                                    className="text-xs text-muted-foreground hover:text-primary transition-colors mb-2 block"
                                                >
                                                    + Add job URL
                                                </button>
                                            )}

                                            {editingNotes === app.id ? (
                                                <div className="space-y-2">
                                                    <Textarea
                                                        value={notesValue}
                                                        onChange={(e) => setNotesValue(e.target.value)}
                                                        placeholder="Add notes about this application..."
                                                        className="min-h-[60px] text-xs bg-secondary/50"
                                                    />
                                                    <div className="flex gap-2">
                                                        <GradientButton
                                                            size="sm"
                                                            onClick={() => handleSaveNotes(app.id)}
                                                        >
                                                            Save
                                                        </GradientButton>
                                                        <GradientButton
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => setEditingNotes(null)}
                                                        >
                                                            Cancel
                                                        </GradientButton>
                                                    </div>
                                                </div>
                                            ) : app.notes ? (
                                                <button
                                                    onClick={() => {
                                                        setEditingNotes(app.id);
                                                        setNotesValue(app.notes || "");
                                                    }}
                                                    className="text-xs text-muted-foreground hover:text-foreground transition-colors text-left"
                                                >
                                                    <StickyNote className="w-3 h-3 inline mr-1" />
                                                    {app.notes}
                                                </button>
                                            ) : (
                                                <button
                                                    onClick={() => {
                                                        setEditingNotes(app.id);
                                                        setNotesValue("");
                                                    }}
                                                    className="text-xs text-muted-foreground hover:text-primary transition-colors block"
                                                >
                                                    + Add notes
                                                </button>
                                            )}

                                            {app.created_at && (
                                                <p className="text-[10px] text-muted-foreground/60 mt-2">
                                                    Created{" "}
                                                    {new Date(app.created_at).toLocaleDateString("en-US", {
                                                        month: "short",
                                                        day: "numeric",
                                                        year: "numeric",
                                                    })}
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex flex-col items-end gap-2 flex-shrink-0">
                                            <div className="relative">
                                                <button
                                                    onClick={() =>
                                                        setStatusDropdown(
                                                            statusDropdown === app.id ? null : app.id
                                                        )
                                                    }
                                                    className={cn(
                                                        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-all",
                                                        config.bg,
                                                        config.border,
                                                        config.color
                                                    )}
                                                >
                                                    <span
                                                        className={cn(
                                                            "w-1.5 h-1.5 rounded-full",
                                                            config.color.replace("text-", "bg-")
                                                        )}
                                                    />
                                                    {config.label}
                                                    <ChevronDown className="w-3 h-3" />
                                                </button>

                                                {statusDropdown === app.id && (
                                                    <motion.div
                                                        initial={{ opacity: 0, y: -4 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        className="absolute right-0 top-full mt-1 w-36 rounded-lg border border-border bg-card shadow-lg z-10 py-1"
                                                    >
                                                        {allStatuses.map((status) => {
                                                            const sc = statusConfig[status];
                                                            return (
                                                                <button
                                                                    key={status}
                                                                    onClick={() =>
                                                                        handleStatusChange(app.id, status)
                                                                    }
                                                                    className={cn(
                                                                        "w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left hover:bg-muted/30 transition-colors",
                                                                        app.status === status
                                                                            ? sc.color
                                                                            : "text-muted-foreground"
                                                                    )}
                                                                >
                                                                    <span
                                                                        className={cn(
                                                                            "w-1.5 h-1.5 rounded-full",
                                                                            sc.color.replace("text-", "bg-")
                                                                        )}
                                                                    />
                                                                    {sc.label}
                                                                    {app.status === status && (
                                                                        <Check className="w-3 h-3 ml-auto" />
                                                                    )}
                                                                </button>
                                                            );
                                                        })}
                                                    </motion.div>
                                                )}
                                            </div>

                                            <button
                                                onClick={() => handleDelete(app.id)}
                                                className="p-1.5 rounded-lg text-muted-foreground/50 hover:text-destructive hover:bg-destructive/10 transition-colors"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                </>
            )}
        </PageWrapper>
    );
}
