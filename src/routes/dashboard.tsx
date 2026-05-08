import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useMemo, Fragment as FragmentRow } from "react";
import {
  Briefcase,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  ChevronRight,
  ChevronDown,
  CheckCircle,
  XCircle,
  FileWarning,
  Copy,
  ShieldAlert,
  FlaskConical,
  ClipboardList,
  History,
  FileText,
  Download,
  MoreVertical,
  Activity,
  Lock,
  Info,
  Search,
  Filter,
  X,
  HelpCircle,
  ArrowUpRight,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore, roleBadge } from "@/store/useAuthStore";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";

export const Route = createFileRoute("/dashboard")({
  component: DashboardPage,
});

type Risk = "HIGH" | "MEDIUM" | "LOW";
type Sla = "Overdue 2 days" | "Overdue 5 days" | "On track" | "Completed";
type Completeness = "Complete" | "Missing Fields";
type SdsStatus = "Valid" | "Missing Sections" | "Outdated" | "N/A";
type AuditReadiness = "Not Started" | "In Progress" | "Ready" | "N/A";
type ReportEligibility =
  | "Not eligible"
  | "Eligible after Desk Audit"
  | "Report ready"
  | "Report sent for review"
  | "Final report approved";

type CaseLifecycle = "Active" | "Approved" | "Disapproved" | "Hold" | "Withdrawn";

interface CaseRow {
  id: string;
  company: string;
  standard: string;
  products: number;
  stage: string;
  route: string;
  risk: Risk;
  riskSource: string;
  riskExplain: string;
  sla: Sla;
  slaExplain: string;
  updated: string;
  updatedBy: string;
  completeness: Completeness;
  completenessNote: string;
  validationFlags: number;
  validationNote: string;
  duplicate: boolean;
  duplicateNote: string;
  sds: SdsStatus;
  sdsNote: string;
  restrictedSubstance: boolean;
  restrictedNote: string;
  pastNCs: number;
  repeatedNCs: boolean;
  ncsNote: string;
  audit: AuditReadiness;
  auditNote: string;
  reportVersion: string;
  owner: string;
  reportEligibility: ReportEligibility;
  nextAction: string;
  triageReason?: string;
  lifecycle?: CaseLifecycle;
  lifecycleNote?: string; // hold reason / withdrawal reason
  holdDays?: number;
}

const cases: CaseRow[] = [
  {
    id: "CU-GOTS-S4-2025-00428", company: "ABC India Pvt Ltd", standard: "GOTS Scope 4 v8.0", products: 4,
    stage: "Desk Audit Checklist", route: "/checklist", risk: "HIGH",
    riskSource: "Restricted substance + Duplicate entry",
    riskExplain: "Flagged due to ECHA SVHC match in Substance Inventory and a prior approved application from 2024-11-10.",
    sla: "Overdue 2 days", slaExplain: "Desk audit closure date passed on 2025-04-19 (target 7 working days).",
    updated: "2025-04-21 15:00", updatedBy: "Senior Auditor",
    completeness: "Missing Fields", completenessNote: "Utilisation/Application area missing for all 4 products.",
    validationFlags: 2, validationNote: "GST format mismatch; SDS upload date precedes manufacture date for 1 product.",
    duplicate: true, duplicateNote: "Prior case CU-GOTS-S4-2024-00389 (Approved, 2024-11-10) detected for same legal entity.",
    sds: "Missing Sections", sdsNote: "Section 12 (Ecological info) missing in 1 of 4 SDS files.",
    restrictedSubstance: true, restrictedNote: "APEO surfactant detected (CAS 9016-45-9) — GOTS Scope 4 restricted.",
    pastNCs: 3, repeatedNCs: true, ncsNote: "Repeated NC: incomplete utilisation data (also raised in 2024 cycle).",
    audit: "In Progress", auditNote: "2 major NCs and 1 minor NC carried over from prior cycle.",
    reportVersion: "v1.2", owner: "Amol",
    reportEligibility: "Eligible after Desk Audit",
    nextAction: "Review SDS finding",
    triageReason: "Restricted substance detected",
  },
  {
    id: "CU-GOTS-S4-2025-00421", company: "Chemtex India Ltd", standard: "GOTS Scope 4 v8.0", products: 7,
    stage: "SDS Assessment", route: "/sds", risk: "MEDIUM",
    riskSource: "Past Suspension",
    riskExplain: "Certification suspended in 2023 cycle for incomplete traceability evidence.",
    sla: "On track", slaExplain: "Within 7-working-day desk audit window.",
    updated: "2025-04-20 11:20", updatedBy: "Amol",
    completeness: "Complete", completenessNote: "All mandatory fields present.",
    validationFlags: 1, validationNote: "1 product manufacture date in the future — auditor review required.",
    duplicate: false, duplicateNote: "No duplicate applications detected.",
    sds: "Outdated", sdsNote: "2 SDS files older than 3 years (GOTS requires ≤3 years).",
    restrictedSubstance: false, restrictedNote: "No restricted substances detected.",
    pastNCs: 4, repeatedNCs: false, ncsNote: "Prior NCs all closed in 2024 cycle.",
    audit: "Not Started", auditNote: "Onsite audit not yet scheduled.",
    reportVersion: "v1.0", owner: "Amol",
    reportEligibility: "Not eligible",
    nextAction: "Review historical NCs",
    triageReason: "Prior suspension history",
  },
  {
    id: "CU-GOTS-S4-2025-00415", company: "Ratan Chemicals", standard: "GOTS Scope 4 v8.0", products: 2,
    stage: "Report Preview", route: "/report", risk: "LOW",
    riskSource: "Clean record",
    riskExplain: "No prior NCs, no restricted substances, no duplicate applications.",
    sla: "On track", slaExplain: "Report drafted within SLA window.",
    updated: "2025-04-18 09:45", updatedBy: "Amol",
    completeness: "Complete", completenessNote: "All mandatory fields present.",
    validationFlags: 0, validationNote: "No validation flags.",
    duplicate: false, duplicateNote: "No duplicate applications detected.",
    sds: "Valid", sdsNote: "All SDS files valid and within 3-year window.",
    restrictedSubstance: false, restrictedNote: "No restricted substances detected.",
    pastNCs: 0, repeatedNCs: false, ncsNote: "First-time applicant — no prior NCs.",
    audit: "Ready", auditNote: "Onsite audit completed; no major NCs raised.",
    reportVersion: "v1.1", owner: "Senior Auditor",
    reportEligibility: "Report ready",
    nextAction: "Finalize report",
  },
  {
    id: "CU-GOTS-S4-2025-00409", company: "Sunrise Dyes Pvt Ltd", standard: "GOTS Scope 4 v8.0", products: 11,
    stage: "Application Review", route: "/", risk: "HIGH",
    riskSource: "SLA Breach + Data Mismatch",
    riskExplain: "Desk audit overdue by 5 days; legal entity address differs between application and prior records.",
    sla: "Overdue 5 days", slaExplain: "Desk audit due date breached on 2025-04-16.",
    updated: "2025-04-15 16:10", updatedBy: "Amol",
    completeness: "Missing Fields", completenessNote: "Manufacturing site address and contact email missing.",
    validationFlags: 3, validationNote: "Address mismatch with MCA records; PAN format invalid; product code duplicated.",
    duplicate: false, duplicateNote: "No duplicate applications detected.",
    sds: "Missing Sections", sdsNote: "Section 11 (Toxicology) missing in 4 of 11 SDS files.",
    restrictedSubstance: true, restrictedNote: "Disperse Orange 37 (CAS 13301-61-6) detected — GOTS restricted dye.",
    pastNCs: 6, repeatedNCs: true, ncsNote: "Repeated NCs across 2 cycles for SDS completeness.",
    audit: "Not Started", auditNote: "Audit blocked pending desk audit closure.",
    reportVersion: "v0.3", owner: "Unassigned",
    reportEligibility: "Not eligible",
    nextAction: "Escalate overdue review",
    triageReason: "SLA overdue — 5 days",
  },
  {
    id: "CU-GOTS-S4-2025-00401", company: "Nova Auxiliaries", standard: "GOTS Scope 4 v8.0", products: 3,
    stage: "Completed", route: "/report", risk: "LOW",
    riskSource: "Clean record",
    riskExplain: "No flags raised across desk and onsite audit.",
    sla: "Completed", slaExplain: "Closed within SLA — certificate issued 2025-04-10.",
    updated: "2025-04-10 17:00", updatedBy: "Senior Auditor",
    completeness: "Complete", completenessNote: "All mandatory fields present.",
    validationFlags: 0, validationNote: "No validation flags.",
    duplicate: false, duplicateNote: "No duplicate applications detected.",
    sds: "Valid", sdsNote: "All SDS files valid.",
    restrictedSubstance: false, restrictedNote: "No restricted substances detected.",
    pastNCs: 1, repeatedNCs: false, ncsNote: "1 minor NC closed in current cycle.",
    audit: "Ready", auditNote: "Onsite audit closed with no NCs.",
    reportVersion: "v2.0", owner: "Senior Auditor",
    reportEligibility: "Final report approved",
    nextAction: "No action required",
    lifecycle: "Approved",
  },
  {
    id: "CU-GOTS-S4-2025-00432", company: "Indigo Textiles", standard: "GOTS Scope 4 v8.0", products: 2,
    stage: "Application Review", route: "/", risk: "MEDIUM",
    riskSource: "Documentation gap",
    riskExplain: "Application paused — applicant has not provided revised SDS and ETP records.",
    sla: "On track", slaExplain: "SLA paused while case is on Hold.",
    updated: "2025-04-22 10:30", updatedBy: "Amol",
    completeness: "Missing Fields", completenessNote: "Missing SDS for ABC-2; missing ETP certificate.",
    validationFlags: 1, validationNote: "Awaiting applicant response.",
    duplicate: false, duplicateNote: "No duplicate applications detected.",
    sds: "Missing Sections", sdsNote: "SDS for ABC-2 not provided.",
    restrictedSubstance: false, restrictedNote: "Pending complete inventory.",
    pastNCs: 0, repeatedNCs: false, ncsNote: "First-time applicant.",
    audit: "Not Started", auditNote: "Blocked pending document submission.",
    reportVersion: "v0.1", owner: "Amol",
    reportEligibility: "Not eligible",
    nextAction: "Await applicant documents",
    lifecycle: "Hold",
    lifecycleNote: "Insufficient Documents — auto-escalates to Maker if no response in 30 days.",
    holdDays: 30,
  },
  {
    id: "CU-GOTS-S4-2025-00418", company: "Veridian Dyestuffs", standard: "GOTS Scope 4 v8.0", products: 1,
    stage: "Application Review", route: "/", risk: "LOW",
    riskSource: "Applicant withdrawal",
    riskExplain: "Applicant withdrew before decision — no denial issued.",
    sla: "Completed", slaExplain: "Case closed by applicant withdrawal.",
    updated: "2025-04-17 12:00", updatedBy: "Amol",
    completeness: "Complete", completenessNote: "—",
    validationFlags: 0, validationNote: "—",
    duplicate: false, duplicateNote: "—",
    sds: "N/A", sdsNote: "—",
    restrictedSubstance: false, restrictedNote: "—",
    pastNCs: 0, repeatedNCs: false, ncsNote: "—",
    audit: "N/A", auditNote: "—",
    reportVersion: "—", owner: "Amol",
    reportEligibility: "Not eligible",
    nextAction: "No action required",
    lifecycle: "Withdrawn",
    lifecycleNote: "Applicant requested withdrawal: switching to alternate certification body.",
  },
];

const stageOptions = [
  "All",
  "Application Review",
  "SDS Assessment",
  "Calculation Engine",
  "Desk Audit Checklist",
  "Report Preview",
  "Onsite Preparation",
  "Completed",
];

function riskClass(r: Risk) {
  if (r === "HIGH") return "bg-red-100 text-red-700 border-red-200";
  if (r === "MEDIUM") return "bg-amber-100 text-amber-700 border-amber-200";
  return "bg-green-100 text-green-700 border-green-200";
}

function lifecycleClass(l: CaseLifecycle) {
  if (l === "Approved") return "bg-green-100 text-green-700 border-green-200";
  if (l === "Disapproved") return "bg-red-100 text-red-700 border-red-200";
  if (l === "Hold") return "bg-amber-100 text-amber-800 border-amber-300";
  if (l === "Withdrawn") return "bg-gray-200 text-gray-700 border-gray-300";
  return "bg-muted text-muted-foreground border-border";
}

function slaClass(s: Sla) {
  if (s.startsWith("Overdue")) return "bg-red-100 text-red-700 border-red-200";
  if (s === "Completed") return "bg-gray-100 text-gray-600 border-gray-200";
  return "bg-green-100 text-green-700 border-green-200";
}

function sdsClass(s: SdsStatus) {
  if (s === "Valid") return "text-green-600";
  if (s === "Outdated") return "text-amber-600";
  if (s === "Missing Sections") return "text-red-600";
  return "text-muted-foreground";
}

function auditClass(a: AuditReadiness) {
  if (a === "Ready") return "bg-green-100 text-green-700 border-green-200";
  if (a === "In Progress") return "bg-amber-100 text-amber-700 border-amber-200";
  if (a === "Not Started") return "bg-gray-100 text-gray-600 border-gray-200";
  return "bg-muted text-muted-foreground border-border";
}

function eligibilityClass(e: ReportEligibility) {
  if (e === "Final report approved" || e === "Report ready") return "bg-green-100 text-green-700 border-green-200";
  if (e === "Report sent for review") return "bg-blue-100 text-blue-700 border-blue-200";
  if (e === "Eligible after Desk Audit") return "bg-amber-100 text-amber-700 border-amber-200";
  return "bg-gray-100 text-gray-600 border-gray-200";
}

function isReportEligible(c: CaseRow) {
  return c.reportEligibility === "Report ready" ||
    c.reportEligibility === "Report sent for review" ||
    c.reportEligibility === "Final report approved";
}

function needsAttention(c: CaseRow) {
  return c.risk === "HIGH" ||
    c.sla.startsWith("Overdue") ||
    c.audit === "In Progress" ||
    c.owner === "Unassigned" ||
    c.restrictedSubstance ||
    c.completeness === "Missing Fields";
}

function IconWithTip({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex cursor-help">{children}</span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[260px] text-[11px] leading-relaxed">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

const insightsLegend: { icon: React.ReactNode; label: string }[] = [
  { icon: <FileWarning className="h-3.5 w-3.5 text-amber-600" />, label: "Missing mandatory fields" },
  { icon: <Copy className="h-3.5 w-3.5 text-amber-600" />, label: "Duplicate application risk" },
  { icon: <FlaskConical className="h-3.5 w-3.5 text-red-600" />, label: "SDS / MSDS issue" },
  { icon: <ShieldAlert className="h-3.5 w-3.5 text-red-600" />, label: "Restricted substance detected" },
  { icon: <XCircle className="h-3.5 w-3.5 text-red-600" />, label: "Validation / calculation failure" },
  { icon: <History className="h-3.5 w-3.5 text-amber-600" />, label: "Historical non-conformity" },
  { icon: <Clock className="h-3.5 w-3.5 text-red-600" />, label: "SLA breach" },
  { icon: <CheckCircle className="h-3.5 w-3.5 text-green-600" />, label: "All clear" },
];

function DashboardPage() {
  const navigate = useNavigate();
  const userName = useAuthStore((s) => s.name);
  const role = useAuthStore((s) => s.role);
  const badge = roleBadge(role);
  const isChecker = role === "Senior Auditor";
  const today = new Date().toISOString().slice(0, 10);

  const [expanded, setExpanded] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState<string>("All");
  const [stageFilter, setStageFilter] = useState<string>("All");
  const [slaFilter, setSlaFilter] = useState<string>("All");
  const [auditFilter, setAuditFilter] = useState<string>("All");
  const [ownerFilter, setOwnerFilter] = useState<string>("All");
  const [lifecycleFilter, setLifecycleFilter] = useState<string>("All");
  const [sortBy, setSortBy] = useState<string>("Most overdue");
  const [needsOnly, setNeedsOnly] = useState(false);
  const [kpiFilter, setKpiFilter] = useState<string | null>(null);
  const [showSelectModal, setShowSelectModal] = useState(false);

  const owners = useMemo(() => {
    const set = new Set(cases.map((c) => c.owner));
    return ["All", ...Array.from(set)];
  }, []);

  const filteredCases = useMemo(() => {
    let list = cases.filter((c) => {
      if (search) {
        const q = search.toLowerCase();
        if (!c.id.toLowerCase().includes(q) &&
            !c.company.toLowerCase().includes(q) &&
            !c.standard.toLowerCase().includes(q)) return false;
      }
      if (riskFilter !== "All" && c.risk !== riskFilter.toUpperCase()) return false;
      if (stageFilter !== "All" && c.stage !== stageFilter) return false;
      if (slaFilter !== "All") {
        if (slaFilter === "On track" && c.sla !== "On track") return false;
        if (slaFilter === "Overdue" && !c.sla.startsWith("Overdue")) return false;
        if (slaFilter === "At risk" && c.sla !== "On track") return false;
      }
      if (auditFilter !== "All" && c.audit !== auditFilter) return false;
      if (ownerFilter !== "All" && c.owner !== ownerFilter) return false;
      if (lifecycleFilter !== "All" && (c.lifecycle ?? "Active") !== lifecycleFilter) return false;
      if (needsOnly && !needsAttention(c)) return false;
      if (kpiFilter === "High Risk" && c.risk !== "HIGH") return false;
      if (kpiFilter === "Pending Review" && c.audit !== "In Progress") return false;
      if (kpiFilter === "Approved" && c.stage !== "Completed") return false;
      if (kpiFilter === "Active" && c.stage === "Completed") return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === "Most overdue") {
        const overdueRank = (s: Sla) => s.startsWith("Overdue 5") ? 3 : s.startsWith("Overdue") ? 2 : s === "On track" ? 1 : 0;
        return overdueRank(b.sla) - overdueRank(a.sla);
      }
      if (sortBy === "Highest risk") {
        const r = (x: Risk) => x === "HIGH" ? 3 : x === "MEDIUM" ? 2 : 1;
        return r(b.risk) - r(a.risk);
      }
      if (sortBy === "Recently updated") {
        return b.updated.localeCompare(a.updated);
      }
      if (sortBy === "Stage") {
        return a.stage.localeCompare(b.stage);
      }
      return 0;
    });
    return list;
  }, [search, riskFilter, stageFilter, slaFilter, auditFilter, ownerFilter, lifecycleFilter, needsOnly, kpiFilter, sortBy]);

  const triageList = useMemo(() => {
    const high = cases.filter((c) => c.risk === "HIGH" || c.triageReason);
    return high.sort((a, b) => {
      const score = (c: CaseRow) => {
        let s = 0;
        if (c.risk === "HIGH" && c.sla.startsWith("Overdue")) s += 100;
        if (c.restrictedSubstance) s += 50;
        if (c.pastNCs > 0) s += 10;
        if (c.risk === "HIGH") s += 5;
        return s;
      };
      return score(b) - score(a);
    });
  }, []);

  const selectedCase = selected ? cases.find((c) => c.id === selected) ?? null : null;
  const reportEligible = !!selectedCase && isReportEligible(selectedCase);

  const bottlenecks = useMemo(() => {
    const groups: Record<string, number> = {};
    cases.forEach((c) => {
      if (c.stage !== "Completed") groups[c.stage] = (groups[c.stage] || 0) + 1;
    });
    return [
      "Application Review",
      "SDS Assessment",
      "Calculation Engine",
      "Desk Audit Checklist",
      "Report Preview",
      "Onsite Preparation",
    ].map((s) => ({ stage: s, count: groups[s] || 0 }));
  }, []);

  const kpis = [
    { key: "Active", label: "Active Cases", value: 12, icon: Briefcase, tint: "bg-sidebar/10 text-sidebar", ring: "border-sidebar/20" },
    { key: "Pending Review", label: "Pending Review", value: 5, icon: Clock, tint: "bg-amber-100 text-amber-700", ring: "border-amber-200" },
    { key: "Approved", label: "Approved This Month", value: 8, icon: CheckCircle2, tint: "bg-green-100 text-green-700", ring: "border-green-200" },
    { key: "High Risk", label: "High Risk Flagged", value: 3, icon: AlertTriangle, tint: "bg-red-100 text-red-700", ring: "border-red-200" },
  ];

  const clearAllFilters = () => {
    setSearch(""); setRiskFilter("All"); setStageFilter("All"); setSlaFilter("All");
    setAuditFilter("All"); setOwnerFilter("All"); setLifecycleFilter("All"); setNeedsOnly(false); setKpiFilter(null);
  };

  const activeFilterChips: { label: string; clear: () => void }[] = [];
  if (kpiFilter) activeFilterChips.push({ label: `KPI: ${kpiFilter}`, clear: () => setKpiFilter(null) });
  if (riskFilter !== "All") activeFilterChips.push({ label: `Risk: ${riskFilter}`, clear: () => setRiskFilter("All") });
  if (stageFilter !== "All") activeFilterChips.push({ label: `Stage: ${stageFilter}`, clear: () => setStageFilter("All") });
  if (slaFilter !== "All") activeFilterChips.push({ label: `SLA: ${slaFilter}`, clear: () => setSlaFilter("All") });
  if (auditFilter !== "All") activeFilterChips.push({ label: `Audit: ${auditFilter}`, clear: () => setAuditFilter("All") });
  if (ownerFilter !== "All") activeFilterChips.push({ label: `Owner: ${ownerFilter}`, clear: () => setOwnerFilter("All") });
  if (lifecycleFilter !== "All") activeFilterChips.push({ label: `Status: ${lifecycleFilter}`, clear: () => setLifecycleFilter("All") });
  if (needsOnly) activeFilterChips.push({ label: "Needs attention only", clear: () => setNeedsOnly(false) });
  if (search) activeFilterChips.push({ label: `Search: "${search}"`, clear: () => setSearch("") });

  return (
    <TooltipProvider delayDuration={150}>
      <div className="space-y-6">
        {/* 1. Header + Primary Actions */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Certification Dashboard</h1>
            <p className="mt-1 text-sm text-muted-foreground">Monitor case volume, triage high-risk applications, and act on SLA bottlenecks.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right text-xs text-muted-foreground">
              <div>{today}</div>
              <div className="flex items-center justify-end gap-2">
                <span className="font-medium text-foreground">{userName}</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className={`cursor-help rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wide ${badge.className}`}>
                      {badge.label}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-[11px]">
                    Role: {role}. {isChecker ? "Checker can approve and finalise reports." : "Maker can draft and submit for review."}
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>

            {/* Secondary action: Generate Case Report */}
            {reportEligible && selectedCase ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    <FileText className="h-4 w-4" /> Generate Case Report <ChevronDown className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {selectedCase.id}
                  </DropdownMenuLabel>
                  <DropdownMenuItem>Review Report</DropdownMenuItem>
                  <DropdownMenuItem>Audit Report</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <Download className="h-4 w-4" /> Export
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      <DropdownMenuItem>PDF</DropdownMenuItem>
                      <DropdownMenuItem>Excel</DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowSelectModal(true)}
                      className="opacity-70"
                    >
                      <FileText className="h-4 w-4" /> Generate Case Report
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-[11px]">
                  Select an eligible case to generate a report.
                </TooltipContent>
              </Tooltip>
            )}

            {/* Primary action: New Case */}
            {isChecker ? (
              <Button className="bg-sidebar text-sidebar-foreground hover:bg-sidebar/90 shadow">
                <Plus className="h-4 w-4" /> New Case
              </Button>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    <Button disabled className="opacity-60">
                      <Lock className="h-4 w-4" /> New Case
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-[11px]">
                  You do not have permission to create a new case.
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>

        {/* 2. KPI Cards (clickable filters) */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            const active = kpiFilter === k.key;
            return (
              <button
                key={k.label}
                onClick={() => setKpiFilter(active ? null : k.key)}
                className={`text-left rounded-xl border bg-card p-4 shadow-sm transition hover:shadow-md ${k.ring} ${active ? "ring-2 ring-sidebar" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{k.label}</div>
                    <div className="mt-2 text-3xl font-semibold text-foreground">{k.value}</div>
                    <div className="mt-1 text-[10px] text-muted-foreground">
                      {active ? "Filter applied — click to clear" : "Click to filter"}
                    </div>
                  </div>
                  <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${k.tint}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* 3. Workflow Bottlenecks + SLA Summary */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-sidebar" />
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Workflow Bottlenecks</div>
              </div>
              <span className="text-[10px] text-muted-foreground">Pending by stage</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {bottlenecks.map((b) => (
                <button
                  key={b.stage}
                  onClick={() => { setStageFilter(b.stage); }}
                  className={`flex items-center justify-between rounded-md border px-3 py-2 text-left text-xs hover:bg-muted/50 ${b.count === 0 ? "opacity-60" : ""}`}
                >
                  <span className="truncate">{b.stage}</span>
                  <span className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${b.count > 0 ? "bg-amber-100 text-amber-700" : "bg-gray-100 text-gray-600"}`}>
                    {b.count} {b.count === 1 ? "pending" : "pending"}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">SLA Summary</div>
              <span className="text-[10px] text-muted-foreground">Click a chip to filter</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => setSlaFilter("On track")}
                className="flex items-center gap-2 rounded-md border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-medium text-green-700 hover:bg-green-100">
                <span className="h-2 w-2 rounded-full bg-green-600" /> On Track: 8
              </button>
              <button onClick={() => setSlaFilter("At risk")}
                className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-100">
                <span className="h-2 w-2 rounded-full bg-amber-500" /> At Risk: 2
              </button>
              <button onClick={() => setSlaFilter("Overdue")}
                className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100">
                <span className="h-2 w-2 rounded-full bg-red-600" /> Overdue: 2
              </button>
              <Button variant="link" size="sm" className="h-7 px-2 text-[11px]" onClick={() => setSlaFilter("Overdue")}>View overdue cases</Button>
              <Button variant="link" size="sm" className="h-7 px-2 text-[11px]" onClick={() => setSlaFilter("At risk")}>View at-risk cases</Button>
            </div>
          </div>
        </div>

        {/* 4. Filters Bar */}
        <div className="rounded-xl border bg-card p-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by Case ID, company, or standard"
                className="h-8 pl-8 text-xs"
              />
            </div>

            <Select value={riskFilter} onValueChange={setRiskFilter}>
              <SelectTrigger className="h-8 w-[120px] text-xs"><SelectValue placeholder="Risk" /></SelectTrigger>
              <SelectContent>
                {["All", "High", "Medium", "Low"].map((o) => <SelectItem key={o} value={o} className="text-xs">{o === "All" ? "Risk: All" : o}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={stageFilter} onValueChange={setStageFilter}>
              <SelectTrigger className="h-8 w-[170px] text-xs"><SelectValue placeholder="Stage" /></SelectTrigger>
              <SelectContent>
                {stageOptions.map((o) => <SelectItem key={o} value={o} className="text-xs">{o === "All" ? "Stage: All" : o}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={slaFilter} onValueChange={setSlaFilter}>
              <SelectTrigger className="h-8 w-[130px] text-xs"><SelectValue placeholder="SLA" /></SelectTrigger>
              <SelectContent>
                {["All", "On track", "At risk", "Overdue"].map((o) => <SelectItem key={o} value={o} className="text-xs">{o === "All" ? "SLA: All" : o}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={auditFilter} onValueChange={setAuditFilter}>
              <SelectTrigger className="h-8 w-[140px] text-xs"><SelectValue placeholder="Audit" /></SelectTrigger>
              <SelectContent>
                {["All", "Not Started", "In Progress", "Ready"].map((o) => <SelectItem key={o} value={o} className="text-xs">{o === "All" ? "Audit: All" : o}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={ownerFilter} onValueChange={setOwnerFilter}>
              <SelectTrigger className="h-8 w-[140px] text-xs"><SelectValue placeholder="Owner" /></SelectTrigger>
              <SelectContent>
                {owners.map((o) => <SelectItem key={o} value={o} className="text-xs">{o === "All" ? "Owner: All" : o}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={lifecycleFilter} onValueChange={setLifecycleFilter}>
              <SelectTrigger className="h-8 w-[150px] text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                {["All", "Active", "Approved", "Disapproved", "Hold", "Withdrawn"].map((o) =>
                  <SelectItem key={o} value={o} className="text-xs">{o === "All" ? "Status: All" : o}</SelectItem>
                )}
              </SelectContent>
            </Select>

            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="h-8 w-[160px] text-xs"><SelectValue placeholder="Sort" /></SelectTrigger>
              <SelectContent>
                {["Most overdue", "Highest risk", "Recently updated", "Stage"].map((o) =>
                  <SelectItem key={o} value={o} className="text-xs">Sort: {o}</SelectItem>
                )}
              </SelectContent>
            </Select>

            <button
              onClick={() => setNeedsOnly((v) => !v)}
              className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition ${needsOnly ? "border-red-300 bg-red-50 text-red-700" : "border-border text-muted-foreground hover:bg-muted"}`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Needs attention only
            </button>

            <Popover>
              <PopoverTrigger asChild>
                <button className="flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs text-muted-foreground hover:bg-muted">
                  <HelpCircle className="h-3.5 w-3.5" /> Insights legend
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 p-3">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Insights icons</div>
                <ul className="space-y-1.5 text-[11px]">
                  {insightsLegend.map((l, i) => (
                    <li key={i} className="flex items-center gap-2">{l.icon}<span>{l.label}</span></li>
                  ))}
                </ul>
              </PopoverContent>
            </Popover>
          </div>

          {(activeFilterChips.length > 0 || selected) && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
              {activeFilterChips.map((chip, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded-full border bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-foreground">
                  {chip.label}
                  <button onClick={chip.clear} className="text-muted-foreground hover:text-foreground"><X className="h-3 w-3" /></button>
                </span>
              ))}
              {activeFilterChips.length > 0 && (
                <Button variant="ghost" size="sm" className="h-6 px-2 text-[11px]" onClick={clearAllFilters}>Clear filters</Button>
              )}
              {selected && selectedCase && (
                <span className={`ml-auto inline-flex items-center gap-2 rounded-md border px-2 py-1 text-[11px] ${reportEligible ? "border-green-200 bg-green-50 text-green-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>
                  <CheckCircle className="h-3 w-3" />
                  1 case selected ({selectedCase.id}) — {reportEligible ? "Report generation available" : "Selected case has not reached Report Preview"}
                  <button onClick={() => setSelected(null)} className="text-muted-foreground hover:text-foreground"><X className="h-3 w-3" /></button>
                </span>
              )}
            </div>
          )}
        </div>

        {/* 5. Case Status Table + High Risk Triage */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-xl border bg-card shadow-sm">
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h2 className="text-sm font-semibold text-foreground">Case Status</h2>
              <span className="text-[10px] text-muted-foreground">
                {filteredCases.length} of {cases.length} cases • Select to enable report actions
              </span>
            </div>

            {filteredCases.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <Filter className="mb-2 h-8 w-8 text-muted-foreground" />
                <div className="text-sm font-medium text-foreground">
                  {search ? "No case found for this search." : "No cases match the selected filters."}
                </div>
                <div className="mt-3 flex gap-2">
                  <Button variant="outline" size="sm" onClick={clearAllFilters}>Clear filters</Button>
                  {isChecker && <Button size="sm"><Plus className="h-3.5 w-3.5" /> Create new case</Button>}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="w-8 px-2 py-2 sticky left-0 bg-muted/40"></th>
                      <th className="w-6 px-2 py-2"></th>
                      <th className="px-3 py-2 text-left sticky left-12 bg-muted/40">Case ID</th>
                      <th className="px-3 py-2 text-left">Company</th>
                      <th className="px-3 py-2 text-left">Stage</th>
                      <th className="px-3 py-2 text-left">Risk</th>
                      <th className="px-3 py-2 text-left">SLA</th>
                      <th className="px-3 py-2 text-left">Owner</th>
                      <th className="px-3 py-2 text-left">Insights</th>
                      <th className="px-3 py-2 text-right sticky right-0 bg-muted/40">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCases.map((c) => {
                      const isOpen = expanded === c.id;
                      const isSelected = selected === c.id;
                      const eligible = isReportEligible(c);
                      return (
                        <FragmentRow key={c.id}>
                          <tr
                            className={`group border-t border-border hover:bg-muted/40 ${isSelected ? "bg-sidebar/5" : ""}`}
                          >
                            <td className="px-2 py-3 sticky left-0 bg-card">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => setSelected(isSelected ? null : c.id)}
                                className="h-3.5 w-3.5 cursor-pointer accent-sidebar"
                                aria-label={`Select ${c.id}`}
                              />
                            </td>
                            <td className="px-2 py-3 align-top">
                              <button
                                onClick={() => setExpanded(isOpen ? null : c.id)}
                                className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                                aria-label="Expand row"
                              >
                                {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                              </button>
                            </td>
                            <td className="px-3 py-3 font-mono text-[11px] text-foreground sticky left-12 bg-card">
                              {c.id}
                            </td>
                            <td className="px-3 py-3 text-foreground">
                              <div>{c.company}</div>
                              <div className="text-[10px] text-muted-foreground">{c.standard} • {c.products} products</div>
                            </td>
                            <td className="px-3 py-3 text-foreground">
                              <div className="flex flex-col gap-1">
                                <span>{c.stage}</span>
                                {c.lifecycle && c.lifecycle !== "Active" && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className={`inline-flex w-fit cursor-help items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${lifecycleClass(c.lifecycle)}`}>
                                        {c.lifecycle}
                                        {c.lifecycle === "Hold" && c.holdDays ? ` · ${c.holdDays}d` : ""}
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="max-w-[260px] text-[11px]">
                                      {c.lifecycleNote ?? c.lifecycle}
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className={`inline-flex cursor-help items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold ${riskClass(c.risk)}`}>
                                    {c.risk}
                                    <Info className="h-2.5 w-2.5 opacity-70" />
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-[280px] text-[11px] leading-relaxed">
                                  <div className="font-semibold">Source: {c.riskSource}</div>
                                  <div className="mt-1 opacity-90">{c.riskExplain}</div>
                                </TooltipContent>
                              </Tooltip>
                            </td>
                            <td className="px-3 py-3">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className={`inline-flex cursor-help rounded border px-2 py-0.5 text-[10px] font-semibold ${slaClass(c.sla)}`}>
                                    {c.sla}
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-[260px] text-[11px]">
                                  {c.slaExplain}
                                </TooltipContent>
                              </Tooltip>
                            </td>
                            <td className="px-3 py-3">
                              {c.owner === "Unassigned" ? (
                                <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                                  Unassigned
                                </span>
                              ) : (
                                <span className="text-[11px] text-foreground">{c.owner}</span>
                              )}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-2">
                                <IconWithTip label={`Completeness: ${c.completeness}. ${c.completenessNote}`}>
                                  {c.completeness === "Complete" ? (
                                    <CheckCircle className="h-3.5 w-3.5 text-green-600" />
                                  ) : (
                                    <FileWarning className="h-3.5 w-3.5 text-amber-600" />
                                  )}
                                </IconWithTip>
                                <IconWithTip label={`Data validation: ${c.validationFlags} flag(s). ${c.validationNote}`}>
                                  {c.validationFlags === 0 ? (
                                    <CheckCircle className="h-3.5 w-3.5 text-green-600" />
                                  ) : (
                                    <span className="relative inline-flex">
                                      <XCircle className="h-3.5 w-3.5 text-red-600" />
                                      <span className="absolute -right-1.5 -top-1 rounded-full bg-red-600 px-1 text-[8px] font-bold text-white">
                                        {c.validationFlags}
                                      </span>
                                    </span>
                                  )}
                                </IconWithTip>
                                {c.duplicate && (
                                  <IconWithTip label={`Duplicate detected. ${c.duplicateNote}`}>
                                    <Copy className="h-3.5 w-3.5 text-amber-600" />
                                  </IconWithTip>
                                )}
                                <IconWithTip label={`SDS: ${c.sds}. ${c.sdsNote}`}>
                                  <FlaskConical className={`h-3.5 w-3.5 ${sdsClass(c.sds)}`} />
                                </IconWithTip>
                                {c.restrictedSubstance && (
                                  <IconWithTip label={`Restricted Substance Detected. ${c.restrictedNote}`}>
                                    <ShieldAlert className="h-3.5 w-3.5 text-red-600" />
                                  </IconWithTip>
                                )}
                                {c.repeatedNCs && (
                                  <IconWithTip label={`Repeated non-conformities. ${c.ncsNote}`}>
                                    <History className="h-3.5 w-3.5 text-amber-600" />
                                  </IconWithTip>
                                )}
                                {c.sla.startsWith("Overdue") && (
                                  <IconWithTip label={`SLA breach. ${c.slaExplain}`}>
                                    <Clock className="h-3.5 w-3.5 text-red-600" />
                                  </IconWithTip>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-right sticky right-0 bg-card">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-[11px]"
                                  onClick={() => navigate({ to: c.route })}
                                >
                                  {c.stage === "Completed" ? "View" : c.audit === "In Progress" ? "Continue" : "Open"}
                                  <ArrowUpRight className="h-3 w-3" />
                                </Button>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <button
                                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                                      aria-label="Case actions"
                                    >
                                      <MoreVertical className="h-3.5 w-3.5" />
                                    </button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-56">
                                    <DropdownMenuItem onClick={() => navigate({ to: c.route })}>
                                      <ArrowUpRight className="h-4 w-4" /> Open case
                                    </DropdownMenuItem>
                                    <DropdownMenuItem>
                                      <Info className="h-4 w-4" /> View risk details
                                    </DropdownMenuItem>
                                    {c.owner === "Unassigned" && (
                                      <DropdownMenuItem>
                                        <Plus className="h-4 w-4" /> Assign owner
                                      </DropdownMenuItem>
                                    )}
                                    <DropdownMenuSeparator />
                                    <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                                      Reporting
                                    </DropdownMenuLabel>
                                    <DropdownMenuItem disabled={!eligible}>
                                      <FileText className="h-4 w-4" /> Generate report
                                      <span className="ml-auto text-[10px] text-muted-foreground">{c.reportVersion}</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => navigate({ to: "/checklist" })}>
                                      <ClipboardList className="h-4 w-4" /> Generate checklist
                                    </DropdownMenuItem>
                                    <DropdownMenuItem>
                                      <History className="h-4 w-4" /> Past NCs ({c.pastNCs})
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem>
                                      <Activity className="h-4 w-4" /> Activity log
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </td>
                          </tr>
                          {isOpen && (
                            <tr key={`${c.id}-detail`} className="border-t border-border bg-muted/20">
                              <td colSpan={10} className="px-5 py-4">
                                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                                  <div className="rounded-md border bg-card p-3">
                                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                      Workflow Progress
                                    </div>
                                    <ul className="space-y-1 text-[11px] text-foreground">
                                      <li>• Application Review: {c.completeness === "Complete" ? "Complete" : "Pending"}</li>
                                      <li>• SDS Assessment: {c.sds === "Valid" ? "Complete" : c.sds}</li>
                                      <li>• Calculation Engine: {c.validationFlags === 0 ? "Complete" : "Issues"}</li>
                                      <li>• Desk Audit: {c.audit}</li>
                                      <li>• Report Preview: <span className="font-mono">{c.reportVersion}</span></li>
                                      <li>• Onsite Preparation: {c.audit === "Ready" ? "Ready" : "Not started"}</li>
                                    </ul>
                                  </div>
                                  <div className="rounded-md border bg-card p-3">
                                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                      Latest Issue Summary
                                    </div>
                                    <div className="space-y-1 text-[11px] text-foreground">
                                      <div>• Completeness: {c.completenessNote}</div>
                                      <div>• Validation: {c.validationNote}</div>
                                      <div>• SDS: {c.sdsNote}</div>
                                      {c.restrictedSubstance && <div className="text-red-700">• Restricted: {c.restrictedNote}</div>}
                                      {c.duplicate && <div className="text-amber-700">• Duplicate: {c.duplicateNote}</div>}
                                    </div>
                                  </div>
                                  <div className="rounded-md border bg-card p-3">
                                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                      Audit & Governance
                                    </div>
                                    <div className="space-y-1 text-[11px] text-foreground">
                                      <div>• Documents: {c.products} SDS files</div>
                                      <div>• Past NCs: {c.pastNCs} {c.repeatedNCs && <span className="text-amber-700">(repeated)</span>}</div>
                                      <div>• Last reviewed by: {c.updatedBy}</div>
                                      <div>• Last updated: {c.updated}</div>
                                      <div>• Owner: {c.owner}</div>
                                      <div>
                                        • Report eligibility:{" "}
                                        <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold ${eligibilityClass(c.reportEligibility)}`}>
                                          {c.reportEligibility}
                                        </span>
                                      </div>
                                      <div className="pt-1 text-sidebar">→ Next: {c.nextAction}</div>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </FragmentRow>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* High Risk Triage panel */}
          <div className="rounded-xl border bg-card shadow-sm">
            <div className="flex items-center gap-2 border-b px-5 py-3">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <h2 className="text-sm font-semibold text-foreground">High Risk Triage</h2>
              <span className="ml-auto text-[10px] text-muted-foreground">Sorted by urgency</span>
            </div>
            <ul className="divide-y">
              {triageList.map((c) => (
                <li key={c.id} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-foreground">{c.company}</div>
                      <div className="mt-0.5 text-[11px] text-red-700">
                        Risk: {c.triageReason ?? c.riskSource}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className={`rounded border px-1.5 py-0.5 font-semibold ${slaClass(c.sla)}`}>{c.sla}</span>
                        <span className="rounded border border-border bg-muted/50 px-1.5 py-0.5 text-muted-foreground">{c.stage}</span>
                        <span className={`rounded border px-1.5 py-0.5 ${c.owner === "Unassigned" ? "border-amber-200 bg-amber-50 text-amber-700" : "border-border bg-muted/50 text-muted-foreground"}`}>
                          {c.owner}
                        </span>
                      </div>
                      <div className="mt-1.5 text-[11px] text-sidebar">
                        → Next: {c.nextAction}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-1">
                    <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => navigate({ to: c.route })}>
                      View <ChevronRight className="h-3 w-3" />
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]">
                      Risk details
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Modal: Generate Report without selection */}
      <Dialog open={showSelectModal} onOpenChange={setShowSelectModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Select a case first</DialogTitle>
            <DialogDescription>
              This report action requires a case that has completed Desk Audit or reached Report Preview.
            </DialogDescription>
          </DialogHeader>
          <div className="text-xs text-muted-foreground">
            Tick a case in the Case Status table. The Generate Case Report action becomes available when the selected case is eligible.
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSelectModal(false)}>Cancel</Button>
            <Button onClick={() => setShowSelectModal(false)}>Select case</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}
