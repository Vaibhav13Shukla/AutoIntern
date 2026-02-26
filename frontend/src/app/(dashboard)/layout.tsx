import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <Sidebar />

      {/* Mobile Navigation */}
      <MobileNav />

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        {/* Mobile top bar spacer */}
        <div className="lg:hidden h-14" />

        {/* Content area */}
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          {children}
        </div>

        {/* Mobile bottom bar spacer */}
        <div className="lg:hidden h-16" />
      </main>
    </div>
  );
}
