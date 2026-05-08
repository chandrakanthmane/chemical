import { Link, Outlet, useLocation, Navigate } from "@tanstack/react-router";
import { FileText, FlaskConical, Calculator, ClipboardCheck, FileBarChart, ShieldCheck, Lock, LayoutDashboard, MapPin, Award } from "lucide-react";
import { useCaseStore } from "@/store/useCaseStore";
import { Toast } from "@/components/Toast";
import { useAuthStore, roleBadge } from "@/store/useAuthStore";
import { ActivityLog } from "@/components/ActivityLog";

const navItems = [
  { to: "/", label: "Application Review", icon: FileText, step: "application" as const },
  { to: "/sds", label: "SDS / MSDS Assessment", icon: FlaskConical, step: "sds" as const },
  { to: "/calculation", label: "Calculation Engine", icon: Calculator, step: "calculation" as const },
  { to: "/checklist", label: "Desk Audit Checklist", icon: ClipboardCheck, step: "checklist" as const },
  { to: "/report", label: "Report Preview", icon: FileBarChart, step: "report" as const },
  { to: "/onsite", label: "Onsite Audit Preparation", icon: MapPin, step: "onsite" as const },
] as const;

export function AppLayout() {
  const location = useLocation();
  const isDashboard = location.pathname === "/dashboard";
  const current = navItems.find((n) => n.to === location.pathname) ?? navItems[0];
  const meta = useCaseStore((s) => s.meta);
  const confirmations = useCaseStore((s) => s.confirmations);
  const documentCount = useCaseStore((s) => s.documents.length);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userName = useAuthStore((s) => s.name);
  const userRole = useAuthStore((s) => s.role);

  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }

  const badge = roleBadge(userRole);

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      <aside className="sticky top-0 flex h-screen w-72 shrink-0 flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
        <div className="flex shrink-0 items-center gap-2 border-b border-sidebar-border px-5 py-4">
          <ShieldCheck className="h-5 w-5 text-sidebar-foreground" />
          <div className="text-sm font-semibold tracking-wide text-sidebar-foreground">ReputAI</div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="border-b border-sidebar-border px-5 py-4">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/70">
              Current Case
            </div>
            <div className="mt-2 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-sidebar-foreground/70">Case ID</span>
                <span className="font-mono text-xs text-sidebar-foreground">{meta.caseId}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-sidebar-foreground/70">Company</span>
                <span className="truncate pl-2 text-xs text-sidebar-foreground">{meta.company}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-sidebar-foreground/70">Standard</span>
                <span className="rounded bg-[#C3E6CB] px-1.5 py-0.5 text-[10px] font-semibold text-sidebar-foreground">
                  {meta.standard}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-sidebar-foreground/70">Documents</span>
                <span className="text-xs text-sidebar-foreground">{documentCount}</span>
              </div>
            </div>
          </div>

          <nav className="px-3 py-4">
            <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/70">
              Home
            </div>
            <ul className="mb-4 space-y-0.5">
              <li>
                <Link
                  to="/dashboard"
                  className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                    isDashboard
                      ? "bg-sidebar-foreground text-white"
                      : "text-sidebar-foreground hover:bg-[#C3E6CB]"
                  }`}
                >
                  <LayoutDashboard className={`h-4 w-4 ${isDashboard ? "text-white" : "text-sidebar-foreground"}`} />
                  <span className="truncate">Dashboard</span>
                </Link>
              </li>
            </ul>

            <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/70">
              Workflow
            </div>
            <ul className="space-y-0.5">
              {navItems.map((item, idx) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;
                const prev = idx === 0 ? null : navItems[idx - 1];
                const locked = prev ? confirmations[prev.step].status !== "confirmed" : false;
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                        active
                          ? "bg-sidebar-foreground text-white"
                          : "text-sidebar-foreground hover:bg-[#C3E6CB]"
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded text-[10px] font-semibold ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-[#C3E6CB]/60 text-sidebar-foreground"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <Icon className={`h-4 w-4 ${active ? "text-white" : "text-sidebar-foreground"}`} />
                      <span className="truncate">{item.label}</span>
                      {locked && !active && (
                        <Lock className="ml-auto h-3 w-3 text-sidebar-foreground/50" aria-label="Locked until previous step is confirmed" />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="mb-2 mt-4 px-2 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/70">
              Documents
            </div>
            <ul className="space-y-0.5">
              <li>
                <Link
                  to="/loa"
                  className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                    location.pathname === "/loa"
                      ? "bg-sidebar-foreground text-white"
                      : "text-sidebar-foreground hover:bg-[#C3E6CB]"
                  }`}
                >
                  <Award className={`h-4 w-4 ${location.pathname === "/loa" ? "text-white" : "text-sidebar-foreground"}`} />
                  <span className="truncate">LoA &amp; Certificates</span>
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        <div className="shrink-0 border-t border-sidebar-border bg-sidebar px-5 py-3 text-[11px] text-sidebar-foreground/70">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sidebar-foreground">{userName}</span>
            <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wide ${badge.className}`}>
              {badge.label}
            </span>
          </div>
          <div className="mt-1">ReputAI · v2.4.1</div>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border bg-card px-8 py-4">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {isDashboard ? "Home" : `Step ${navItems.indexOf(current) + 1} of ${navItems.length}`}
            </div>
            <h1 className="text-lg font-semibold text-foreground">
              {isDashboard ? "Dashboard" : current.label}
            </h1>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span>Last review: {meta.assessmentDate}</span>
            <span className="h-4 w-px bg-border" />
            <span className="font-mono">{meta.caseId}</span>
            <span className="h-4 w-px bg-border" />
            <ActivityLog />
          </div>
        </header>
        <main className="flex-1 overflow-auto p-8">
          <Outlet />
        </main>
      </div>

      <Toast />
    </div>
  );
}
