"use client";

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Settings,
  Key,
  ExternalLink,
  Check,
  Trash2,
  Eye,
  EyeOff,
  AlertCircle,
  Shield,
  Loader2,
  Zap,
  Sparkles,
  Search,
  Globe,
} from "lucide-react";
import { PageWrapper, PageHeader } from "@/components/layout/page-wrapper";
import { GlassCard } from "@/components/ui/custom/glass-card";
import { GradientButton } from "@/components/ui/custom/gradient-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireAuth } from "@/hooks/use-auth";
import { enginesApi, APIKeyInfo } from "@/lib/api/engines";
import { cn } from "@/lib/utils";

interface Provider {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  helpUrl: string;
  helpText: string;
  placeholder: string;
  color: string;
  recommended?: boolean;
}

const providers: Provider[] = [
  {
    id: "groq",
    name: "Groq",
    description: "Fastest LLM inference — recommended for best speed",
    icon: <Zap className="w-5 h-5" />,
    helpUrl: "https://console.groq.com",
    helpText: "Get free key at console.groq.com",
    placeholder: "gsk_...",
    color: "text-orange-400",
    recommended: true,
  },
  {
    id: "gemini",
    name: "Google Gemini",
    description: "Reliable fallback model with generous free tier",
    icon: <Sparkles className="w-5 h-5" />,
    helpUrl: "https://aistudio.google.com/apikey",
    helpText: "Get free key at aistudio.google.com",
    placeholder: "AIza...",
    color: "text-blue-400",
  },
  {
    id: "tavily",
    name: "Tavily",
    description: "Web search API for finding internships and company info",
    icon: <Search className="w-5 h-5" />,
    helpUrl: "https://tavily.com",
    helpText: "Get free key at tavily.com",
    placeholder: "tvly-...",
    color: "text-green-400",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    description: "Access to multiple AI models — optional",
    icon: <Globe className="w-5 h-5" />,
    helpUrl: "https://openrouter.ai",
    helpText: "Sign up at openrouter.ai",
    placeholder: "sk-or-v1-...",
    color: "text-purple-400",
  },
];

export default function SettingsPage() {
  const { isLoading: authLoading } = useRequireAuth();
  const [apiKeys, setApiKeys] = useState<APIKeyInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [keyInputs, setKeyInputs] = useState<Record<string, string>>({});
  const [showInputs, setShowInputs] = useState<Record<string, boolean>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchKeys = useCallback(async () => {
    try {
      const keys = await enginesApi.getApiKeys();
      const keyList = Array.isArray(keys) ? keys : (keys as any)?.keys || [];
      setApiKeys(keyList);
    } catch (err) {
      console.error("Failed to fetch API keys:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) {
      fetchKeys();
    }
  }, [authLoading, fetchKeys]);

  const showNotification = (type: "success" | "error", message: string) => {
    if (type === "success") {
      setSuccessMsg(message);
      setErrorMsg(null);
      setTimeout(() => setSuccessMsg(null), 3000);
    } else {
      setErrorMsg(message);
      setSuccessMsg(null);
      setTimeout(() => setErrorMsg(null), 5000);
    }
  };

  const handleSave = async (providerId: string) => {
    const key = keyInputs[providerId];
    if (!key || !key.trim()) {
      showNotification("error", "Please enter an API key");
      return;
    }

    setSaving(providerId);
    try {
      await enginesApi.saveApiKey(providerId, key.trim());
      setKeyInputs((prev) => ({ ...prev, [providerId]: "" }));
      showNotification("success", `API key saved for ${providerId}`);
      await fetchKeys();
    } catch (err: any) {
      showNotification(
        "error",
        err.response?.data?.detail || "Failed to save API key"
      );
    } finally {
      setSaving(null);
    }
  };

  const handleDelete = async (providerId: string) => {
    setDeleting(providerId);
    try {
      await enginesApi.deleteApiKey(providerId);
      showNotification("success", `API key for ${providerId} deleted`);
      await fetchKeys();
    } catch (err: any) {
      showNotification(
        "error",
        err.response?.data?.detail || "Failed to delete API key"
      );
    } finally {
      setDeleting(null);
    }
  };

  const isConnected = (providerId: string) =>
    apiKeys.some((k) => k.provider === providerId);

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
        title="Settings"
        subtitle="Manage your API keys and preferences"
        icon={<Settings className="w-5 h-5 text-white" />}
      />

      {/* Notifications */}
      <AnimatePresence>
        {successMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2 p-3 mb-6 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm"
          >
            <Check className="w-4 h-4 flex-shrink-0" />
            <span>{successMsg}</span>
          </motion.div>
        )}
        {errorMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2 p-3 mb-6 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* API Keys Section */}
      <section>
        <div className="flex items-center gap-2 mb-2">
          <Key className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold">API Keys</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-6">
          AutoIntern uses AI services. Add your free API keys below to get
          started. All keys are encrypted at rest.
        </p>

        {/* Provider Cards */}
        <div className="space-y-4">
          {loading
            ? [...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-36 rounded-xl" />
              ))
            : providers.map((provider, index) => {
                const connected = isConnected(provider.id);
                const isSaving = saving === provider.id;
                const isDeleting = deleting === provider.id;
                const showInput = showInputs[provider.id] || false;

                return (
                  <motion.div
                    key={provider.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.08, duration: 0.4 }}
                    className={cn(
                      "rounded-xl border bg-card/30 backdrop-blur-sm p-5 transition-all duration-300",
                      connected
                        ? "border-emerald-500/30 bg-emerald-500/5"
                        : "border-border/50 hover:border-border"
                    )}
                  >
                    <div className="flex items-start justify-between gap-4 mb-4">
                      {/* Provider Info */}
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center",
                            connected
                              ? "bg-emerald-500/15"
                              : "bg-muted/30"
                          )}
                        >
                          <div className={connected ? "text-emerald-400" : provider.color}>
                            {provider.icon}
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold">{provider.name}</h3>
                            {provider.recommended && (
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/20">
                                Recommended
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {provider.description}
                          </p>
                        </div>
                      </div>

                      {/* Status Badge */}
                      <div className="flex-shrink-0">
                        {connected ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            Connected
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-muted/30 text-muted-foreground border border-border/50">
                            <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50" />
                            Not configured
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    {connected ? (
                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/30">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Shield className="w-3.5 h-3.5" />
                          <span>Key encrypted and stored securely</span>
                        </div>
                        <GradientButton
                          variant="danger"
                          size="sm"
                          loading={isDeleting}
                          loadingText="Deleting..."
                          onClick={() => handleDelete(provider.id)}
                          icon={<Trash2 className="w-3.5 h-3.5" />}
                        >
                          Remove
                        </GradientButton>
                      </div>
                    ) : (
                      <div className="space-y-3 pt-2 border-t border-border/30">
                        {/* Key Input */}
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Input
                              type={showInput ? "text" : "password"}
                              placeholder={provider.placeholder}
                              value={keyInputs[provider.id] || ""}
                              onChange={(e) =>
                                setKeyInputs((prev) => ({
                                  ...prev,
                                  [provider.id]: e.target.value,
                                }))
                              }
                              className="pr-10 h-10 bg-secondary/50 border-border/50 font-mono text-sm"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setShowInputs((prev) => ({
                                  ...prev,
                                  [provider.id]: !prev[provider.id],
                                }))
                              }
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                            >
                              {showInput ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                          <GradientButton
                            size="sm"
                            loading={isSaving}
                            loadingText="Saving..."
                            onClick={() => handleSave(provider.id)}
                            className="h-10"
                          >
                            Save Key
                          </GradientButton>
                        </div>

                        {/* Help Link */}
                        <a
                          href={provider.helpUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          {provider.helpText}
                        </a>
                      </div>
                    )}
                  </motion.div>
                );
              })}
        </div>
      </section>

      {/* Security Info */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="mt-8 flex items-start gap-3 p-4 rounded-xl bg-primary/5 border border-primary/10"
      >
        <Shield className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium mb-1">Your keys are secure</p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            All API keys are encrypted with Fernet symmetric encryption before
            storage. Keys are never logged, exposed in responses, or shared with
            third parties. Each user&apos;s keys are isolated and accessible only
            with their authentication token.
          </p>
        </div>
      </motion.div>
    </PageWrapper>
  );
}
