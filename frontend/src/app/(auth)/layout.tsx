import Link from "next/link";
import { Sparkles } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background flex">
      {/* Left Side - Form */}
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:px-8 py-12">
        <div className="mx-auto w-full max-w-md">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 mb-8">
            <div className="w-9 h-9 rounded-xl gradient-bg-primary flex items-center justify-center glow-xs">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-xl gradient-text">AutoIntern</span>
          </Link>

          {children}
        </div>
      </div>

      {/* Right Side - Decorative (hidden on mobile) */}
      <div className="hidden lg:flex lg:flex-1 relative overflow-hidden">
        {/* Gradient Background */}
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/20 via-purple-500/20 to-pink-500/20" />
        
        {/* Grid Pattern */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `linear-gradient(oklch(1 0 0 / 0.1) 1px, transparent 1px),
                              linear-gradient(90deg, oklch(1 0 0 / 0.1) 1px, transparent 1px)`,
            backgroundSize: "40px 40px",
          }}
        />

        {/* Floating Orbs */}
        <div className="absolute top-1/4 left-1/4 w-64 h-64 rounded-full bg-indigo-500/30 blur-[100px] animate-float" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full bg-purple-500/30 blur-[120px] animate-float" style={{ animationDelay: "1s" }} />

        {/* Center Content */}
        <div className="relative z-10 flex flex-col items-center justify-center p-12 text-center">
          <h2 className="text-3xl font-bold mb-4">
            Your AI Career
            <br />
            <span className="gradient-text">Autopilot</span>
          </h2>
          <p className="text-muted-foreground max-w-sm">
            Find internships, tailor resumes, and ace interviews — all powered by AI.
          </p>
        </div>
      </div>
    </div>
  );
}
