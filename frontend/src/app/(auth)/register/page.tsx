"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Mail, Lock, Eye, EyeOff, User, AtSign, AlertCircle, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth, useRedirectIfAuthenticated } from "@/hooks/use-auth";
import { GradientButton } from "@/components/ui/custom/gradient-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PasswordRequirement {
  label: string;
  test: (password: string) => boolean;
}

const passwordRequirements: PasswordRequirement[] = [
  { label: "At least 8 characters", test: (p) => p.length >= 8 },
  { label: "One uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { label: "One lowercase letter", test: (p) => /[a-z]/.test(p) },
  { label: "One number", test: (p) => /[0-9]/.test(p) },
];

export default function RegisterPage() {
  const { register, isLoading: authLoading } = useAuth();
  const { isLoading: redirectLoading } = useRedirectIfAuthenticated();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [touched, setTouched] = useState(false);

  const passwordStrength = useMemo(() => {
    const passed = passwordRequirements.filter((req) => req.test(password));
    return {
      score: passed.length,
      requirements: passwordRequirements.map((req) => ({
        ...req,
        passed: req.test(password),
      })),
    };
  }, [password]);

  const strengthLabel = useMemo(() => {
    if (passwordStrength.score === 0) return { text: "", color: "" };
    if (passwordStrength.score <= 1) return { text: "Weak", color: "bg-red-500" };
    if (passwordStrength.score <= 2) return { text: "Fair", color: "bg-orange-500" };
    if (passwordStrength.score <= 3) return { text: "Good", color: "bg-amber-500" };
    return { text: "Strong", color: "bg-emerald-500" };
  }, [passwordStrength.score]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!email || !username || !password) {
      setError("Please fill in all required fields");
      return;
    }

    if (passwordStrength.score < 4) {
      setError("Please meet all password requirements");
      return;
    }

    setIsSubmitting(true);

    try {
      await register({
        email,
        username,
        password,
        full_name: fullName || undefined,
      });
    } catch (err: any) {
      const message =
        err.response?.data?.detail || "Registration failed. Please try again.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading || redirectLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-2">Create your account</h1>
        <p className="text-muted-foreground">
          Start your AI-powered job search
        </p>
      </div>

      {/* Error Alert */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 p-3 mb-6 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </motion.div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Full Name (Optional) */}
        <div className="space-y-2">
          <Label htmlFor="fullName">
            Full Name <span className="text-muted-foreground">(optional)</span>
          </Label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              id="fullName"
              type="text"
              placeholder="John Doe"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="pl-10 h-11 bg-secondary/50 border-border/50 focus:border-primary"
              autoComplete="name"
            />
          </div>
        </div>

        {/* Email */}
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10 h-11 bg-secondary/50 border-border/50 focus:border-primary"
              autoComplete="email"
              required
            />
          </div>
        </div>

        {/* Username */}
        <div className="space-y-2">
          <Label htmlFor="username">Username</Label>
          <div className="relative">
            <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              id="username"
              type="text"
              placeholder="johndoe"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
              className="pl-10 h-11 bg-secondary/50 border-border/50 focus:border-primary"
              autoComplete="username"
              required
            />
          </div>
        </div>

        {/* Password */}
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setTouched(true);
              }}
              className="pl-10 pr-10 h-11 bg-secondary/50 border-border/50 focus:border-primary"
              autoComplete="new-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Password Strength */}
          {touched && password && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="space-y-2 pt-2"
            >
              {/* Strength Bar */}
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 bg-muted/50 rounded-full overflow-hidden flex gap-0.5">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className={cn(
                        "flex-1 h-full rounded-full transition-colors duration-300",
                        passwordStrength.score >= i
                          ? strengthLabel.color
                          : "bg-muted/30"
                      )}
                    />
                  ))}
                </div>
                {strengthLabel.text && (
                  <span className="text-xs font-medium text-muted-foreground">
                    {strengthLabel.text}
                  </span>
                )}
              </div>

              {/* Requirements */}
              <div className="grid grid-cols-2 gap-1.5">
                {passwordStrength.requirements.map((req, index) => (
                  <div
                    key={index}
                    className={cn(
                      "flex items-center gap-1.5 text-xs transition-colors",
                      req.passed ? "text-emerald-400" : "text-muted-foreground"
                    )}
                  >
                    {req.passed ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <div className="w-3 h-3 rounded-full border border-muted-foreground/30" />
                    )}
                    {req.label}
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </div>

        {/* Terms */}
        <p className="text-xs text-muted-foreground">
          By creating an account, you agree to our{" "}
          <Link href="#" className="text-primary hover:underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="#" className="text-primary hover:underline">
            Privacy Policy
          </Link>
          .
        </p>

        {/* Submit Button */}
        <GradientButton
          type="submit"
          fullWidth
          size="lg"
          loading={isSubmitting}
          loadingText="Creating account..."
          disabled={passwordStrength.score < 4}
        >
          Create Account
        </GradientButton>
      </form>

      {/* Footer */}
      <p className="text-center text-sm text-muted-foreground mt-8">
        Already have an account?{" "}
        <Link href="/login" className="text-primary font-medium hover:underline">
          Sign in
        </Link>
      </p>
    </motion.div>
  );
}
