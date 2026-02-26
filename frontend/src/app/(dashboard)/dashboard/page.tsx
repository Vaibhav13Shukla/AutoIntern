"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Radar,
  FileEdit,
  GraduationCap,
  Upload,
  FileText,
  Key,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Clock,
  TrendingUp,
  Sparkles,
} from "lucide-react";
import { PageWrapper, PageHeader } from "@/components/layout/page-wrapper";
import { GlassCard, GlassCardHeader } from "@/components/ui/custom/glass-card";
import { GradientButton } from "@/components/ui/custom/gradient-button";
import { StatCard } from "@/components/ui/custom/stat-card";
import { EmptyState } from "@/components/ui/custom/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth, useRequireAuth } from "@/hooks/use-auth";
import { enginesApi, DashboardStats } from "@/lib/api/engines";
import { cn } from "@/lib/utils";

const quickActions = [
  {
    href: "/scout",
    icon: Radar,
    title: "Scout Internships",
    description: "Find opportunities matching your skills",
    gradient: "from-blue-500 to-cyan-500",
  },
  {
    href: "/apply",
    icon: FileEdit,
    title: "Tailor Resume",
    description: "Optimize for specific job applications",
    gradient: "from-purple-500 to-pink-500",
  },
  {
    href: "/prepare",
    icon: GraduationCap,
    title: "Interview Prep",
    description: "Get ready with research & questions",
    gradient: "from-orange-500 to-red-500",
  },
];

export default function DashboardPage() {
  const { isLoading: authLoading } = useRequireAuth();
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const data = await enginesApi.getDashboard();
        setStats(data);
      } catch (err: any) {
        setError(err.response?.data?.detail || "Failed to load dashboard");
      } finally {
        setLoading(false);
      }
    };

    if (!authLoading) {
      fetchDashboard();
    }
  }, [authLoading]);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const firstName = user?.full_name?.split(" ")[0] || user?.username || "there";
  const hasResume = stats?.stats?.total_applications !== undefined;
  const hasApiKeys = (stats?.stats?.api_keys_configured || 0) > 0;

  return (
    <PageWrapper>
      {/* Header */}
      <PageHeader
        title={`Welcome back, ${firstName}! 👋`}
        subtitle={new Date().toLocaleDateString("en-US", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        })}
        icon={<LayoutDashboard className="w-5 h-5 text-white" />}
        action={
          <Link href="/scout">
            <GradientButton icon={<Radar className="w-4 h-4" />}>
              Start Scouting
            </GradientButton>
          </Link>
        }
      />

      {/* Stats Grid */}
      <section className="mb-8">
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-32 rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <GlassCard className="p-6 text-center">
            <p className="text-destructive">{error}</p>
            <GradientButton
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => window.location.reload()}
            >
              Retry
            </GradientButton>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Applications"
              value={stats?.stats?.total_applications || 0}
              icon={<FileEdit className="w-5 h-5" />}
              color="primary"
              delay={0}
            />
            <StatCard
              title="Scout Sessions"
              value={stats?.stats?.total_scout_sessions || 0}
              icon={<Radar className="w-5 h-5" />}
              color="success"
              delay={0.1}
            />
            <StatCard
              title="Avg ATS Improvement"
              value={stats?.stats?.avg_ats_improvement || 0}
              suffix=" pts"
              prefix="+"
              icon={<TrendingUp className="w-5 h-5" />}
              color="warning"
              delay={0.2}
            />
            <StatCard
              title="Prep Sessions"
              value={stats?.stats?.total_prep_sessions || 0}
              icon={<GraduationCap className="w-5 h-5" />}
              color="error"
              delay={0.3}
            />
          </div>
        )}
      </section>

      {/* Alerts Section */}
      <section className="space-y-3 mb-8">
        {/* No API Keys Warning */}
        {!loading && !hasApiKeys && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-between gap-4 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                <Key className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <p className="font-medium text-amber-400">API Keys Required</p>
                <p className="text-sm text-muted-foreground">
                  Add your free API keys to use the engines
                </p>
              </div>
            </div>
            <Link href="/settings">
              <GradientButton variant="secondary" size="sm">
                Add Keys
              </GradientButton>
            </Link>
          </motion.div>
        )}

        {/* API Keys Configured */}
        {!loading && hasApiKeys && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <p className="text-sm text-emerald-400">
              {stats?.stats?.api_keys_configured} API key(s) configured
            </p>
          </motion.div>
        )}
      </section>

      {/* Quick Actions */}
      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickActions.map((action, index) => (
            <Link key={action.href} href={action.href}>
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1, duration: 0.4 }}
                className="group relative rounded-xl border border-border/50 bg-card/30 backdrop-blur-sm p-5 hover:border-border hover:bg-card/50 transition-all duration-300 hover:-translate-y-1 cursor-pointer h-full"
              >
                {/* Gradient Border on Hover */}
                <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-indigo-500/5 via-transparent to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

                <div className="relative z-10">
                  {/* Icon */}
                  <div
                    className={cn(
                      "w-11 h-11 rounded-xl bg-gradient-to-br flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110",
                      action.gradient
                    )}
                  >
                    <action.icon className="w-5 h-5 text-white" />
                  </div>

                  {/* Content */}
                  <h3 className="font-semibold mb-1 flex items-center gap-2">
                    {action.title}
                    <ArrowRight className="w-4 h-4 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300" />
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {action.description}
                  </p>
                </div>
              </motion.div>
            </Link>
          ))}
        </div>
      </section>

      {/* Resume & Activity Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Resume Status */}
        <GlassCard delay={0.2}>
          <GlassCardHeader
            icon={<FileText className="w-5 h-5 text-primary" />}
            title="Resume Status"
            subtitle="Your uploaded resume"
          />

          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ) : hasResume ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-emerald-400">
                    Resume uploaded
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Ready for scouting and tailoring
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Link href="/files" className="flex-1">
                  <GradientButton variant="secondary" size="sm" fullWidth>
                    View Resume
                  </GradientButton>
                </Link>
                <Link href="/scout" className="flex-1">
                  <GradientButton size="sm" fullWidth>
                    Start Scout
                  </GradientButton>
                </Link>
              </div>
            </div>
          ) : (
            <div className="text-center py-4">
              <div className="w-12 h-12 rounded-xl bg-muted/30 flex items-center justify-center mx-auto mb-3">
                <Upload className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground mb-4">
                Upload your resume to get started
              </p>
              <Link href="/scout">
                <GradientButton size="sm" icon={<Upload className="w-4 h-4" />}>
                  Upload Resume
                </GradientButton>
              </Link>
            </div>
          )}
        </GlassCard>

        {/* Recent Activity */}
        <GlassCard delay={0.3}>
          <GlassCardHeader
            icon={<Clock className="w-5 h-5 text-primary" />}
            title="Recent Activity"
            subtitle="Your latest actions"
          />

          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-12 rounded-lg" />
              <Skeleton className="h-12 rounded-lg" />
              <Skeleton className="h-12 rounded-lg" />
            </div>
          ) : (stats?.stats?.total_applications || 0) > 0 ||
            (stats?.stats?.total_scout_sessions || 0) > 0 ? (
            <div className="space-y-2">
              {(stats?.stats?.total_scout_sessions || 0) > 0 && (
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/20">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <Radar className="w-4 h-4 text-blue-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">Scout completed</p>
                    <p className="text-xs text-muted-foreground">
                      {stats?.stats?.total_scout_sessions} session(s) total
                    </p>
                  </div>
                </div>
              )}
              {(stats?.stats?.total_applications || 0) > 0 && (
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/20">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
                    <FileEdit className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">Resume tailored</p>
                    <p className="text-xs text-muted-foreground">
                      {stats?.stats?.total_applications} application(s) total
                    </p>
                  </div>
                </div>
              )}
              {(stats?.stats?.total_prep_sessions || 0) > 0 && (
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/20">
                  <div className="w-8 h-8 rounded-lg bg-orange-500/20 flex items-center justify-center">
                    <GraduationCap className="w-4 h-4 text-orange-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">Prep generated</p>
                    <p className="text-xs text-muted-foreground">
                      {stats?.stats?.total_prep_sessions} session(s) total
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-6">
              <Sparkles className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                No activity yet. Start by scouting internships!
              </p>
            </div>
          )}
        </GlassCard>
      </div>
    </PageWrapper>
  );
}
