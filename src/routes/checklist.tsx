import { useState, Fragment, useMemo, useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { SeverityBadge } from "@/components/SeverityBadge";
import { StepConfirmBar } from "@/components/StepConfirmBar";
import { DraftQueryButton } from "@/components/DraftQueryButton";
import { useCaseStore, type ChecklistStatus, type CaseOutcome, OUTCOME_LABEL, outcomeChipClass } from "@/store/useCaseStore";
import { INITIAL_CLARIFICATIONS, type ClarificationResponse } from "@/lib/refinements";
import {
  ChevronDown,
  ChevronRight,
  Info,
  ShieldCheck,
  AlertTriangle,
  History,
  ExternalLink,
  Lock,
  X,
  FileText,
  MessageSquarePlus,
  ArrowDown,
  CheckCircle2,
  Filter,
} from "lucide-react";

export const Route = createFileRoute("/checklist")({
  component: ChecklistPage,
});

const STATUS_OPTIONS: ChecklistStatus[] = ["Auto-filled", "Pending", "Override"];

// ---------- helpers ----------
function Tip({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1 hidden w-64 -translate-x-1/2 rounded border border-border bg-popover px-2 py-1.5 text-[11px] font-normal leading-snug text-popover-foreground shadow-lg group-hover:block">
        {label}
      </span>
    </span>
  );
}

function MiniBadge({
  tone = "muted",
  children,
}: {
  tone?: "muted" | "success" | "warning" | "destructive" | "info";
  children: React.ReactNode;
}) {
  const tones: Record<string, string> = {
    muted: "bg-muted/50 text-muted-foreground border-border",
    success: "bg-success/10 text-success border-success/30",
    warning: "bg-warning/10 text-foreground border-warning/40",
    destructive: "bg-destructive/10 text-destructive border-destructive/30",
    info: "bg-blue-50 text-blue-700 border-blue-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

// Static evidence map keyed by item id keyword (best-effort)
function evidenceFor(label: string): { src: string; action: string } {
  const l = label.toLowerCase();
  if (l.includes("legal") || l.includes("entity") || l.includes("address"))
    return { src: "Application Form §2", action: "View Application mismatch" };
  if (l.includes("sds") || l.includes("section 16") || l.includes("safety data"))
    return { src: "SDS Validation", action: "View SDS finding" };
  if (l.includes("sodium dodecyl") || l.includes("restricted") || l.includes("zdhc") || l.includes("svhc"))
    return { src: "Regulatory Screening — ZDHC/ECHA", action: "View SDS finding" };
  if (l.includes("ld50") || l.includes("lc50") || l.includes("ate") || l.includes("calculation"))
    return { src: "Calculation Engine", action: "View calculation" };
  if (l.includes("eu 1907") || l.includes("reach") || l.includes("clp"))
    return { src: "Regulatory Screening", action: "Open related finding" };
  if (l.includes("previous") || l.includes("prior") || l.includes("history"))
    return { src: "Previous Audit Record", action: "View prior case" };
  return { src: "Uploaded Document", action: "View source" };
}

// Static map of auto-fill explanations keyed by label substring
function autoFillExplanation(label: string): { logic: string; stage: string } {
  const l = label.toLowerCase();
  if (l.includes("application form") || l.includes("application document"))
    return {
      logic: "Auto-filled from uploaded application form — all mandatory fields verified",
      stage: "Source: Application Form Assessment → Field completeness check",
    };
  if (l.includes("sds") || l.includes("safety data"))
    return {
      logic: "Auto-filled from SDS extraction — section completeness verified by AI",
      stage: "Source: SDS Assessment → Section completeness check",
    };
  if (l.includes("zdhc") || l.includes("mrsl"))
    return {
      logic: "Auto-filled from regulatory screening — ZDHC MRSL v3.1 check passed",
      stage: "Source: Regulatory Screening → ZDHC MRSL v3.1",
    };
  if (l.includes("echa") || l.includes("svhc"))
    return {
      logic: "Auto-filled from regulatory screening — ECHA SVHC candidate list checked",
      stage: "Source: Regulatory Screening → ECHA SVHC candidate list",
    };
  return {
    logic: "Auto-filled based on prior stage validation results",
    stage: "Source: Prior workflow stage validation",
  };
}

function ChecklistPage() {
  const checklist = useCaseStore((s) => s.checklist);
  const meta = useCaseStore((s) => s.meta);
  const toggle = useCaseStore((s) => s.toggleChecklistItem);
  const setNotes = useCaseStore((s) => s.setChecklistNotes);
  const setStatus = useCaseStore((s) => s.setChecklistStatus);
  const updateMeta = useCaseStore((s) => s.updateMeta);
  const showToast = useCaseStore((s) => s.showToast);
  const confirmStep = useCaseStore((s) => s.confirmStep);
  const outcome = useCaseStore((s) => s.outcome);
  const setOutcome = useCaseStore((s) => s.setOutcome);
  const navigate = useNavigate();

  const allItems = checklist.flatMap((s) => s.items);
  const done = allItems.filter((i) => i.checked).length;
  const total = allItems.length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  const pending = allItems.filter((i) => i.status === "Pending").length;
  const overrideCount = allItems.filter((i) => i.status === "Override").length;
  const autoCount = allItems.filter((i) => i.status === "Auto-filled").length;

  const [expandedItem, setExpandedItem] = useState<string | null>(null);
  const [expandedEvidence, setExpandedEvidence] = useState<string | null>(null);
  const [expandedWhyFilled, setExpandedWhyFilled] = useState<string | null>(null);
  const [clarResponseTexts, setClarResponseTexts] = useState<Record<string, string>>({});
  const [clarStatuses, setClarStatuses] = useState<Record<string, string>>({});
  const [overrideReasons, setOverrideReasons] = useState<Record<string, string>>({});
  const [openReasonFor, setOpenReasonFor] = useState<Record<string, boolean>>({});
  const [showAuditTrail, setShowAuditTrail] = useState(false);
  const [showDraftDrawer, setShowDraftDrawer] = useState(false);
  const [historicalAck, setHistoricalAck] = useState(false);
  const [highRiskAck, setHighRiskAck] = useState(false);
  const [riskLogicOpen, setRiskLogicOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [showOnlyIssues, setShowOnlyIssues] = useState(false);
  const [auditorComments, setAuditorComments] = useState("");
  const [showBlockedModal, setShowBlockedModal] = useState(false);

  // Per-section stats — recomputed on every render for live counts
  const sectionStats = checklist.map((sec) => {
    const items = sec.items;
    const completed = items.filter((i) => i.checked).length;
    const pendingC = items.filter((i) => i.status === "Pending").length;
    const overrideC = items.filter((i) => i.status === "Override").length;
    const missingReason = items.filter(
      (i) => i.status === "Override" && !overrideReasons[i.id]?.trim(),
    ).length;
    const blockerC = missingReason; // overrides without reasons act as blockers
    const clarifyC = items.filter((i) => /clarif/i.test(i.notes)).length;
    return { title: sec.title, total: items.length, completed, pendingC, overrideC, blockerC, clarifyC };
  });

  // Smart-default collapsed state — initialised once, then user-controlled
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    checklist.forEach((sec) => {
      const items = sec.items;
      const completed = items.filter((i) => i.checked).length;
      const pendingC = items.filter((i) => i.status === "Pending").length;
      const overrideC = items.filter((i) => i.status === "Override").length;
      const clarify = items.filter((i) => /clarif/i.test(i.notes)).length;
      const hasBlockerOrPending = pendingC > 0 || overrideC > 0 || clarify > 0 || completed < items.length;
      init[sec.title] = hasBlockerOrPending;
    });
    return init;
  });
  const toggleSection = (title: string) =>
    setOpenSections((o) => ({ ...o, [title]: !o[title] }));

  const overridesMissingReason = allItems.filter(
    (i) => i.status === "Override" && !overrideReasons[i.id]?.trim(),
  );

  // Section status classification
  function sectionStatus(s: typeof sectionStats[number]): "blocked" | "needs-attention" | "pending" | "complete" {
    if (s.blockerC > 0) return "blocked";
    if (s.overrideC > 0 && s.blockerC === 0 && s.completed === s.total) return "needs-attention";
    if (s.overrideC > 0) return "needs-attention";
    if (s.pendingC > 0 || s.completed < s.total) return "pending";
    return "complete";
  }

  // Find the first blocker section id for "Jump to first blocker"
  const firstBlockerSection = useMemo(() => {
    return sectionStats.find((s) => s.blockerC > 0 || s.pendingC > 0)?.title;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(sectionStats)]);

  const sectionAnchor = (title: string) => `section-${title.replace(/\s+/g, "-").toLowerCase()}`;

  const jumpToFirstBlocker = () => {
    if (!firstBlockerSection) {
      showToast("No blockers to jump to", "info");
      return;
    }
    setOpenSections((o) => ({ ...o, [firstBlockerSection]: true }));
    setTimeout(() => {
      const el = document.getElementById(sectionAnchor(firstBlockerSection));
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  const blockers = overridesMissingReason.length;
  const auditorCommentMissing = !auditorComments.trim();
  const ready =
    pending === 0 &&
    blockers === 0 &&
    historicalAck &&
    highRiskAck &&
    !auditorCommentMissing &&
    !!meta.auditor.trim();

  const blockerList = [
    blockers > 0 && `${blockers} override reason${blockers > 1 ? "s" : ""} missing`,
    pending > 0 && `${pending} checklist item${pending > 1 ? "s" : ""} pending`,
    !highRiskAck && "High-risk decision not acknowledged",
    !historicalAck && "Historical NC review not acknowledged",
    auditorCommentMissing && "Auditor comments not completed",
    !meta.auditor.trim() && "Auditor name missing",
  ].filter(Boolean) as string[];

  const submit = () => {
    if (!ready) {
      setShowBlockedModal(true);
      return;
    }
    confirmStep("checklist");
    showToast("Submitted for Checker review", "success");
    navigate({ to: "/report" });
  };

  // Re-open sections that develop blockers later (don't close user-opened ones)
  useEffect(() => {
    setOpenSections((prev) => {
      const next = { ...prev };
      sectionStats.forEach((s) => {
        if (s.blockerC > 0 && next[s.title] === false) next[s.title] = true;
      });
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(sectionStats.map((s) => s.blockerC))]);

  return (
    <div className="space-y-6">
      {/* Audit Progress */}
      <div className="rounded-md border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Audit Progress</h2>
            <p className="text-xs text-muted-foreground">
              {done} of {total} items completed · {pending} pending
            </p>
          </div>
          <div className="text-2xl font-semibold tabular-nums text-foreground">{pct}%</div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* Intelligence summary */}
      <div className="rounded-md border border-border bg-card px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <MiniBadge tone="info">Checklist: {done}/{total}</MiniBadge>
            <MiniBadge tone="destructive">Open critical: 4</MiniBadge>
            <MiniBadge tone="warning">Overrides: {overrideCount}</MiniBadge>
            <MiniBadge tone="warning">Historical NCs: 2</MiniBadge>
            <MiniBadge tone="destructive">High-risk products: 1</MiniBadge>
            <MiniBadge tone="warning">Clarification needed: Yes</MiniBadge>
            <button
              onClick={() => setShowDraftDrawer(true)}
              className="inline-flex items-center gap-1 rounded border border-warning/40 bg-warning/10 px-1.5 py-0.5 text-[10px] font-medium text-foreground hover:bg-warning/20"
            >
              <MessageSquarePlus className="h-2.5 w-2.5" /> Preview clarification draft
            </button>
            <MiniBadge tone="warning">Final: Review required</MiniBadge>
          </div>
          <button
            onClick={() => setShowAuditTrail(true)}
            className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-accent"
          >
            <History className="h-3 w-3" /> View checklist audit trail
          </button>
        </div>
      </div>

      {/* Status legend */}
      <div className="rounded-md border border-border bg-muted/20 px-4 py-2 text-[11px] text-muted-foreground">
        <span className="font-semibold text-foreground">Legend: </span>
        <span className="ml-1"><MiniBadge tone="info">Auto-filled</MiniBadge> system-generated</span>
        <span className="ml-2"><MiniBadge tone="warning">Override</MiniBadge> auditor changed result</span>
        <span className="ml-2"><MiniBadge tone="muted">Pending</MiniBadge> awaiting review</span>
        <span className="ml-2"><MiniBadge tone="destructive">Blocker</MiniBadge> must resolve</span>
        <span className="ml-2"><MiniBadge tone="warning">Clarify</MiniBadge> applicant input needed</span>
      </div>

      <GOTSAssessmentMatrix />

      {/* High-risk substance summary */}
      <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <h3 className="text-sm font-semibold">High-Risk Product / Substance Summary</h3>
              <MiniBadge tone="destructive">Risk: High</MiniBadge>
            </div>
            <ul className="mt-2 space-y-0.5 text-[11px] text-foreground">
              <li>• <strong>Substance:</strong> Sodium dodecyl sulfate (CAS 151-21-3)</li>
              <li>• <strong>Issue:</strong> GOTS restricted + aquatic toxicity fail + LD50 fail</li>
              <li>• <strong>Decision impact:</strong> Blocks approval unless justified</li>
              <li>• <strong>Recommended action:</strong> Request substitute chemical or reject input</li>
              <li>• <strong>Owner:</strong> Desk Auditor</li>
            </ul>
          </div>
          <div className="flex flex-col items-end gap-2">
            <button
              onClick={() => setRiskLogicOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-accent"
            >
              {riskLogicOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              View decision logic
            </button>
            <label className="flex items-center gap-1.5 text-[11px]">
              <input
                type="checkbox"
                checked={highRiskAck}
                onChange={(e) => setHighRiskAck(e.target.checked)}
                className="h-3.5 w-3.5"
              />
              Acknowledge high-risk decision
            </label>
          </div>
        </div>
        {riskLogicOpen && (
          <div className="mt-3 rounded border border-border bg-background px-3 py-2 text-[11px] leading-relaxed">
            <div>• Checklist: ZDHC MRSL match → Denied</div>
            <div>• SDS Review: §3 declares restricted substance &gt; 1% threshold</div>
            <div>• Calculation: LC50 1.48 mg/L (Aquatic Acute Cat 1) + LD50 1,288 mg/kg (Acute Oral Cat 4)</div>
            <div>• Regulatory: ECHA SVHC clean, ZDHC MRSL v3.1 violation</div>
            <div className="pt-1 font-medium">Combined evidence drives the "Disapproved" matrix verdict.</div>
          </div>
        )}
      </div>

      {/* Historical NC */}
      <div className="rounded-md border border-warning/40 bg-warning/5 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-warning" />
              <h3 className="text-sm font-semibold">Historical Non-Conformity Check</h3>
              <MiniBadge tone="warning">2 repeated NCs</MiniBadge>
            </div>
            <ul className="mt-2 space-y-0.5 text-[11px] text-foreground">
              <li>• Previous audit records found: <strong>Yes</strong> · Case CU-GOTS-S4-2024-00389</li>
              <li>• Repeated: Restricted chemical input (Major) · Missing approval documentation (Minor)</li>
              <li>• Current risk impact: <strong>Increased desk audit risk</strong></li>
              <li>• Recommended action: Escalate to Checker / request corrective evidence</li>
            </ul>
          </div>
          <div className="flex flex-col items-end gap-2">
            <button
              onClick={() => setHistoryOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-accent"
            >
              {historyOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              View historical audit context
            </button>
            <label className="flex items-center gap-1.5 text-[11px]">
              <input
                type="checkbox"
                checked={historicalAck}
                onChange={(e) => setHistoricalAck(e.target.checked)}
                className="h-3.5 w-3.5"
              />
              Historical NC review acknowledged
            </label>
          </div>
        </div>
        {historyOpen && (
          <div className="mt-3 grid gap-1 rounded border border-border bg-background px-3 py-2 text-[11px] md:grid-cols-2">
            <div>• Previous audit date: <span className="font-mono">2024-11-10</span></div>
            <div>• Previous certification body: <span className="font-mono">Control Union</span></div>
            <div>• Previous NCs: 1 Major · 2 Minor</div>
            <div>• Suspension/Withdrawal: <span className="font-mono">None</span></div>
            <div>• Prior corrective action: <span className="font-mono">Closed (partial)</span></div>
            <div>• Linked case: <span className="font-mono">CU-GOTS-S4-2024-00389</span></div>
            <div className="md:col-span-2">• Last resolution status: Approved with conditions</div>
          </div>
        )}
      </div>

      {/* Checklist filter strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/20 px-4 py-2 text-[11px]">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Filter className="h-3 w-3" />
          <span>
            Default view auto-collapses fully-complete groups. Toggle below to focus only on items needing attention.
          </span>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-border bg-background px-2 py-1 font-medium hover:bg-accent">
          <input
            type="checkbox"
            checked={showOnlyIssues}
            onChange={(e) => setShowOnlyIssues(e.target.checked)}
            className="h-3 w-3"
          />
          Show only issues
        </label>
      </div>

      {/* Checklist sections — collapsible */}
      {checklist.map((section) => {
        const stats = sectionStats.find((s) => s.title === section.title)!;
        const status = sectionStatus(stats);
        const isOpen = openSections[section.title];
        const sectionTitle =
          section.title === "Additional Comments" ? "Auditor Commentary Checklist" : section.title;

        // When "Show only issues" is on, hide fully-complete sections entirely
        if (showOnlyIssues && status === "complete") return null;

        const visibleItems = showOnlyIssues
          ? section.items.filter(
              (i) =>
                i.status === "Pending" ||
                (i.status === "Override" && !overrideReasons[i.id]?.trim()) ||
                i.status === "Override" ||
                /clarif/i.test(i.notes),
            )
          : section.items;

        return (
          <div
            key={section.title}
            id={sectionAnchor(section.title)}
            className="rounded-md border border-border bg-card scroll-mt-24"
          >
            <button
              type="button"
              onClick={() => toggleSection(section.title)}
              className="flex w-full items-center justify-between gap-3 border-b border-border px-5 py-3 text-left hover:bg-accent/40"
            >
              <div className="flex items-center gap-2">
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
                <h3 className="text-sm font-semibold">{sectionTitle}</h3>
                <span className="text-[11px] text-muted-foreground">
                  {stats.completed}/{stats.total} complete
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {status === "blocked" && <MiniBadge tone="destructive">Blocked</MiniBadge>}
                {status === "needs-attention" && <MiniBadge tone="warning">Needs attention</MiniBadge>}
                {status === "pending" && <MiniBadge tone="muted">Pending review</MiniBadge>}
                {status === "complete" && <MiniBadge tone="success">Complete</MiniBadge>}
                {stats.pendingC > 0 && <MiniBadge tone="muted">{stats.pendingC} pending</MiniBadge>}
                {stats.overrideC > 0 && <MiniBadge tone="warning">{stats.overrideC} overrides</MiniBadge>}
                {stats.blockerC > 0 && (
                  <MiniBadge tone="destructive">{stats.blockerC} missing reason</MiniBadge>
                )}
              </div>
            </button>
            {isOpen && (
              <ul className="divide-y divide-border">
                {visibleItems.length === 0 && (
                  <li className="px-5 py-3 text-[11px] text-muted-foreground">
                    No issues in this group with the current filter.
                  </li>
                )}
                {visibleItems.map((item) => {
                  const ev = evidenceFor(item.label);
                  const isExpanded = expandedItem === item.id;
                  const isOverride = item.status === "Override";
                  const isAuto = item.status === "Auto-filled";
                  const reason = overrideReasons[item.id] ?? "";
                  const reasonOpen = !!openReasonFor[item.id];
                  const isEvidenceOpen = expandedEvidence === item.id;
                  const isWhyFilledOpen = expandedWhyFilled === item.id;
                  const autoExpl = autoFillExplanation(item.label);
                  // Determine source type badge label
                  const srcTypeBadge = ev.src.startsWith("SDS")
                    ? "SDS Section 11"
                    : ev.src.startsWith("Application")
                    ? "Application Form §2"
                    : ev.src.startsWith("Calculation")
                    ? "Calculation Engine"
                    : ev.src.startsWith("Regulatory")
                    ? "Regulatory Screening"
                    : ev.src.startsWith("Previous")
                    ? "Prior Audit Record"
                    : "Uploaded Document";
                  return (
                    <Fragment key={item.id}>
                      <li className="grid grid-cols-12 items-start gap-4 px-5 py-3 text-sm">
                        <div className="col-span-6 flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={() => toggle(item.id)}
                            className="mt-0.5 h-4 w-4 cursor-pointer rounded border-border accent-[oklch(0.32_0.05_255)]"
                          />
                          <div className="min-w-0">
                            <span
                              className={`cursor-pointer ${item.checked ? "text-muted-foreground line-through" : "text-foreground"}`}
                              onClick={() => toggle(item.id)}
                            >
                              {item.label}
                            </span>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                              <button
                                onClick={() => setExpandedEvidence(isEvidenceOpen ? null : item.id)}
                                className="inline-flex items-center gap-0.5 text-primary hover:underline"
                              >
                                <FileText className="h-2.5 w-2.5" /> Evidence
                              </button>
                              {isAuto && (
                                <button
                                  onClick={() => setExpandedWhyFilled(isWhyFilledOpen ? null : item.id)}
                                  className="text-primary hover:underline"
                                >
                                  Why auto-filled?
                                </button>
                              )}
                              {isOverride && (
                                <button
                                  onClick={() => setExpandedItem(isExpanded ? null : item.id)}
                                  className="text-primary hover:underline"
                                >
                                  Why overridden?
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="col-span-2">
                          <select
                            value={item.status}
                            onChange={(e) => setStatus(item.id, e.target.value as ChecklistStatus)}
                            className="w-full rounded border border-border bg-background px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                          >
                            {STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="col-span-3">
                          <input
                            type="text"
                            value={item.notes}
                            onChange={(e) => setNotes(item.id, e.target.value)}
                            placeholder="Add notes…"
                            className="w-full rounded border border-border bg-background px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                          />
                        </div>
                        <div className="col-span-1 flex justify-end">
                          <Tip
                            label={
                              isAuto
                                ? `Auto-filled from ${ev.src} · confidence 96%.`
                                : isOverride
                                ? "Auditor manually changed system result."
                                : "Awaiting auditor review."
                            }
                          >
                            <SeverityBadge
                              variant={isAuto ? "info" : isOverride ? "warning" : "neutral"}
                            >
                              {isAuto ? "Auto" : isOverride ? "Ovr" : "—"}
                            </SeverityBadge>
                          </Tip>
                        </div>
                      </li>
                      {/* Feature 1: Evidence expandable sub-row */}
                      {isEvidenceOpen && (
                        <li className="border-t border-blue-100 bg-blue-50/50 px-5 py-3 text-[11px] leading-relaxed">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-foreground">Source:</span>
                                <span className="text-muted-foreground">{ev.src}</span>
                                <MiniBadge tone="info">{srcTypeBadge}</MiniBadge>
                              </div>
                              <div className="flex items-center gap-2">
                                <ExternalLink className="h-2.5 w-2.5 text-primary" />
                                <button
                                  onClick={() => showToast(`Source: ${ev.src}`, "info")}
                                  className="text-primary hover:underline"
                                >
                                  View source
                                </button>
                              </div>
                            </div>
                            <button
                              onClick={() => setExpandedEvidence(null)}
                              className="text-muted-foreground hover:text-foreground"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </li>
                      )}
                      {/* Feature 2: Why auto-filled? expandable sub-row */}
                      {isAuto && isWhyFilledOpen && (
                        <li className="border-t border-blue-200 bg-blue-50 px-5 py-3 text-[11px] leading-relaxed">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-foreground">Why auto-filled?</span>
                                <MiniBadge tone="success">High confidence</MiniBadge>
                              </div>
                              <div className="text-foreground">• {autoExpl.logic}</div>
                              <div className="text-muted-foreground">• {autoExpl.stage}</div>
                            </div>
                            <button
                              onClick={() => setExpandedWhyFilled(null)}
                              className="text-muted-foreground hover:text-foreground"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </li>
                      )}
                      {isExpanded && (
                        <li className="border-t border-border bg-muted/20 px-5 py-3 text-[11px] leading-relaxed">
                          <div>
                            <div className="font-semibold text-muted-foreground">Override notes</div>
                            <div>• Linked finding: {ev.src}</div>
                            <button className="mt-1 text-primary hover:underline">{ev.action}</button>
                          </div>
                        </li>
                      )}
                      {isOverride && !reasonOpen && (
                        <li className="border-t border-warning/30 bg-warning/5 px-5 py-2 text-[11px]">
                          <div className="flex items-center justify-between gap-3">
                            <span className={reason.trim() ? "text-success" : "text-destructive"}>
                              {reason.trim()
                                ? "Reason added"
                                : "Reason required before submission"}
                            </span>
                            <button
                              onClick={() => setOpenReasonFor((o) => ({ ...o, [item.id]: true }))}
                              className="rounded border border-border bg-background px-2 py-0.5 text-[11px] font-medium hover:bg-accent"
                            >
                              {reason.trim() ? "View / Edit" : "Add reason"}
                            </button>
                          </div>
                        </li>
                      )}
                      {isOverride && reasonOpen && (
                        <li className="border-t border-warning/30 bg-warning/5 px-5 py-3">
                          <div className="text-[11px] font-semibold text-foreground">
                            Override applied — original system status:{" "}
                            <span className="font-mono">{item.checked ? "Pass" : "Fail"}</span> ·
                            edited by Maker · {new Date().toLocaleDateString()}
                          </div>
                          <textarea
                            value={reason}
                            onChange={(e) =>
                              setOverrideReasons((r) => ({ ...r, [item.id]: e.target.value }))
                            }
                            placeholder="Reason for override (required)…"
                            rows={2}
                            className="mt-2 w-full rounded border border-border bg-background px-2 py-1 text-[11px] focus:outline-none focus:ring-1 focus:ring-ring"
                          />
                          <div className="mt-1 flex items-center justify-between text-[11px]">
                            <span className="text-muted-foreground">
                              Auto-added to audit trail on save.
                            </span>
                            <div className="flex items-center gap-2">
                              {!reason.trim() && (
                                <span className="text-destructive">Reason required</span>
                              )}
                              <button
                                onClick={() => {
                                  if (!reason.trim()) {
                                    showToast("Enter a reason first", "error");
                                    return;
                                  }
                                  setOpenReasonFor((o) => ({ ...o, [item.id]: false }));
                                  showToast("Reason saved", "success");
                                }}
                                className="rounded bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground hover:opacity-90"
                              >
                                Save reason
                              </button>
                            </div>
                          </div>
                        </li>
                      )}
                    </Fragment>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}

      {/* Applicant Clarification Draft */}
      <div className="rounded-md border border-warning/40 bg-warning/5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 text-warning" />
              <h3 className="text-sm font-semibold">Applicant Clarification Draft</h3>
              <MiniBadge tone="warning">Clarification needed: Yes</MiniBadge>
            </div>
            <ul className="mt-2 space-y-0.5 text-[11px] text-foreground">
              <li>• Issues included: Application gaps · SDS restricted substance · Calculation failures · Historical NC review</li>
              <li>• Recipient: Applicant contact (Mr. Chandrahasan)</li>
              <li>• Suggested response window: 7 working days</li>
            </ul>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowDraftDrawer(true)}
              className="inline-flex items-center gap-1 rounded border border-border bg-background px-3 py-1.5 text-[11px] font-semibold hover:bg-accent"
            >
              <MessageSquarePlus className="h-3 w-3" /> Preview clarification draft
            </button>
            <DraftQueryButton />
          </div>
        </div>
      </div>

      <ClarificationResponsesSection />

      {/* Additional Auditor Comments */}
      <div className="rounded-md border border-border bg-card p-5" id="auditor-comments-section">
        <h3 className="text-sm font-semibold">Additional Auditor Comments</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Capture auditor notes, clarifications, and follow-up comments. Required before submission.
        </p>
        <textarea
          rows={3}
          value={auditorComments}
          onChange={(e) => setAuditorComments(e.target.value)}
          placeholder="Add any additional auditor comments here…"
          className={`mt-3 w-full rounded border bg-background px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring ${
            auditorCommentMissing ? "border-warning" : "border-border"
          }`}
        />
        {auditorCommentMissing && (
          <span className="mt-1 inline-block text-[11px] text-warning">
            Auditor comment required before submission.
          </span>
        )}
      </div>

      {/* Decision Readiness — strengthened with fix actions */}
      {(() => {
        // Feature 4: auto-clear blocker logic
        const overrideUncheckedNoNotes = allItems.filter(
          (i) => i.status === "Override" && !i.checked && !i.notes.trim(),
        );
        const overrideAddressed = allItems.filter(
          (i) => i.status === "Override" && i.notes.trim(),
        );
        const pendingInputBlocker = overrideUncheckedNoNotes.length > 0;
        const criticalTotal = allItems.filter((i) => i.status === "Override").length;
        const criticalResolved = allItems.filter(
          (i) => i.status === "Override" && (i.checked || i.notes.trim()),
        ).length;
        const allCriticalClear = criticalTotal > 0 && criticalResolved === criticalTotal;

        const autoClearBlockers = () => {
          const cleared = overrideAddressed.length;
          if (cleared === 0) {
            showToast("No addressed override items to clear", "info");
            return;
          }
          overrideAddressed.forEach((item) => setStatus(item.id, "Auto-filled"));
          showToast(`${cleared} blocker${cleared === 1 ? "" : "s"} cleared`, "success");
        };

        return (
          <div
            className={`rounded-md border p-5 ${
              ready ? "border-success/40 bg-success/5" : "border-warning/40 bg-warning/5"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">
                Decision Readiness:{" "}
                <span className={ready ? "text-success" : "text-warning"}>
                  {ready ? "Ready" : "Not Ready"}
                </span>
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <MiniBadge tone={blockers > 0 ? "destructive" : "success"}>
                  Blockers: {blockers}
                </MiniBadge>
                <MiniBadge tone={pending > 0 ? "warning" : "success"}>Pending: {pending}</MiniBadge>
                <MiniBadge tone={blockers > 0 ? "destructive" : "success"}>
                  Missing override reasons: {blockers}
                </MiniBadge>
              </div>
            </div>

            {/* Feature 4: Pending applicant input blocker */}
            {pendingInputBlocker && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-warning/40 bg-warning/5 px-3 py-2 text-[11px]">
                <span className="font-semibold text-warning">
                  Pending applicant input — {overrideUncheckedNoNotes.length} override item{overrideUncheckedNoNotes.length === 1 ? "" : "s"} without notes
                </span>
                <MiniBadge tone="warning">Blocker</MiniBadge>
              </div>
            )}

            {/* Feature 4: Readiness summary */}
            {criticalTotal > 0 && (
              <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded border px-3 py-2 text-[11px] ${allCriticalClear ? "border-success/30 bg-success/5" : "border-border bg-muted/20"}`}>
                <span className={allCriticalClear ? "font-semibold text-success" : "text-foreground"}>
                  {criticalResolved} of {criticalTotal} critical findings resolved
                </span>
                {allCriticalClear && (
                  <div className="flex items-center gap-1 text-success font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5" /> All clear
                  </div>
                )}
                {overrideAddressed.length > 0 && (
                  <button
                    onClick={autoClearBlockers}
                    className="rounded border border-success/40 bg-success/10 px-2.5 py-1 text-[11px] font-semibold text-success hover:bg-success/20"
                  >
                    Auto-clear resolved blockers ({overrideAddressed.length})
                  </button>
                )}
              </div>
            )}

            {!ready && (
              <div className="mt-3 rounded border border-destructive/30 bg-destructive/5 px-3 py-2 text-[11px] text-destructive">
                <strong>Submission blocked</strong>
                {blockers > 0 || pending > 0 ? (
                  <>
                    {" "}
                    because {blockers > 0 && `${blockers} override reason${blockers > 1 ? "s are" : " is"} missing`}
                    {blockers > 0 && pending > 0 && " and "}
                    {pending > 0 && `${pending} checklist item${pending > 1 ? "s are" : " is"} pending`}.
                  </>
                ) : (
                  " — complete the readiness items below."
                )}
              </div>
            )}

            <div className="mt-3 grid gap-2 text-[11px] md:grid-cols-2">
              <ReadinessFixRow
                ok={pending === 0}
                label={`Pending checklist items: ${pending}`}
                actionLabel="Open pending checklist items"
                onAction={jumpToFirstBlocker}
              />
              <ReadinessFixRow
                ok={blockers === 0}
                label={`Missing override reasons: ${blockers}`}
                actionLabel="Review override reasons"
                onAction={jumpToFirstBlocker}
              />
              <ReadinessFixRow
                ok={highRiskAck}
                label="High-risk decision acknowledgement"
                actionLabel="Acknowledge high-risk decision"
                onAction={() => {
                  setHighRiskAck(true);
                  showToast("High-risk decision acknowledged", "success");
                }}
              />
              <ReadinessFixRow
                ok={historicalAck}
                label="Historical NC review acknowledgement"
                actionLabel="Review historical NC"
                onAction={() => {
                  setHistoricalAck(true);
                  showToast("Historical NC acknowledged", "success");
                }}
              />
              <ReadinessFixRow
                ok={!auditorCommentMissing}
                label="Auditor commentary"
                actionLabel="Add auditor comment"
                onAction={() => {
                  const el = document.getElementById("auditor-comments-section");
                  if (el) {
                    el.scrollIntoView({ behavior: "smooth", block: "start" });
                    (el.querySelector("textarea") as HTMLTextAreaElement | null)?.focus();
                  }
                }}
              />
              <ReadinessFixRow
                ok={ready}
                label="Ready for Checker review"
                actionLabel=""
                onAction={() => {}}
                blocker
              />
            </div>

            {!ready && (
              <div className="mt-3 flex justify-end">
                <button
                  onClick={jumpToFirstBlocker}
                  className="inline-flex items-center gap-1 rounded border border-destructive/40 bg-background px-2.5 py-1 text-[11px] font-semibold text-destructive hover:bg-destructive/5"
                >
                  <ArrowDown className="h-3 w-3" /> Jump to first blocker
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {/* Sign-off */}
      <div className="rounded-md border border-border bg-card p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold">Auditor Sign-off / Submit for Review</h3>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <MiniBadge tone="info">Role: Maker</MiniBadge>
            <MiniBadge tone="muted">Next: Checker review</MiniBadge>
            <MiniBadge tone="warning">Final decision: Pending qualified review</MiniBadge>
            <MiniBadge tone="muted">Submit status: Not submitted</MiniBadge>
          </div>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Submit for Review sends the checklist to the Checker. Report Preview unlocks after submission and required confirmations.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <label className="block">
            <span className="text-xs font-medium text-muted-foreground">Auditor name</span>
            <input
              type="text"
              value={meta.auditor}
              onChange={(e) => updateMeta({ auditor: e.target.value })}
              className={`mt-1 w-full rounded border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring ${
                meta.auditor.trim() ? "border-border" : "border-destructive"
              }`}
            />
            {!meta.auditor.trim() && (
              <span className="mt-1 text-[11px] text-destructive">Auditor name is required.</span>
            )}
          </label>
          <label className="block">
            <span className="text-xs font-medium text-muted-foreground">Date</span>
            <input
              type="date"
              value={meta.assessmentDate}
              onChange={(e) => updateMeta({ assessmentDate: e.target.value })}
              className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </label>
          <div className="flex items-end">
            <Tip
              label={
                ready
                  ? "Ready to submit."
                  : "Submission blocked. Resolve pending checklist items, missing override reasons, and required acknowledgements."
              }
            >
              <button
                onClick={submit}
                className={`w-full rounded px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-90 ${
                  ready
                    ? "bg-primary text-primary-foreground"
                    : "bg-warning/80 text-foreground"
                }`}
              >
                {ready ? "Submit for Review" : `Submit for Review · ${blockerList.length} blocker${blockerList.length === 1 ? "" : "s"}`}
              </button>
            </Tip>
          </div>
        </div>

        <OutcomeActions outcome={outcome} setOutcome={setOutcome} showToast={showToast} />

        {/* Workflow status strip */}
        <div className="mt-4 grid gap-2 rounded border border-border bg-muted/30 p-3 text-[11px] md:grid-cols-2">
          <div className="space-y-0.5">
            <div>
              <span className="text-muted-foreground">Workflow status: </span>
              <strong className={ready ? "text-success" : "text-warning"}>
                {ready ? "Ready" : "Not Ready"}
              </strong>
            </div>
            <div>
              <span className="text-muted-foreground">Current role: </span>
              <strong className="text-foreground">Maker</strong>
            </div>
            <div>
              <span className="text-muted-foreground">Primary required action: </span>
              <strong className="text-foreground">Submit for Review</strong>
            </div>
          </div>
          <div className="space-y-0.5">
            <div>
              <span className="text-muted-foreground">Required next action: </span>
              <strong className="text-foreground">
                {ready
                  ? "Awaiting Checker confirmation"
                  : "Resolve blockers and submit checklist for Checker review"}
              </strong>
            </div>
            <div>
              <span className="text-muted-foreground">Next required role: </span>
              <strong className="text-foreground">Checker</strong>
            </div>
            <div className="flex items-center gap-1">
              <Lock className="h-3 w-3 text-muted-foreground" />
              <span className="text-muted-foreground">Report Preview status: </span>
              <strong className="text-foreground">Locked until Checker confirmation</strong>
            </div>
          </div>
        </div>
      </div>

      <StepConfirmBar
        step="checklist"
        nextTo="/report"
        nextLabel="Continue to Report Preview"
        secondary
        lockConfirm={!ready}
        lockConfirmTooltip="Complete decision readiness items and submit for review before confirming this step."
        lockNextTooltip="Report Preview unlocks after Maker submission and Checker confirmation."
      />

      {/* Submission blocked modal */}
      {showBlockedModal && (
        <BlockedModal
          reasons={blockerList}
          onReview={() => {
            setShowBlockedModal(false);
            jumpToFirstBlocker();
          }}
          onClose={() => setShowBlockedModal(false)}
        />
      )}

      {/* Audit trail drawer */}
      {showAuditTrail && (
        <Drawer title="Checklist audit trail" onClose={() => setShowAuditTrail(false)}>
          <ul className="space-y-2 text-[11px]">
            <TrailRow t="10:01" who="System" what={`Auto-filled ${autoCount} checklist items from prior steps`} />
            <TrailRow t="10:14" who="Maker · Amol" what="Edited 2 notes (LC50, ZDHC)" />
            <TrailRow t="10:18" who="Maker · Amol" what={`Override applied to ${overrideCount} item(s)`} />
            <TrailRow t="10:22" who="Maker · Amol" what="Draft clarification query generated" />
            <TrailRow t="—" who="Pending" what="Submitted by · Submitted timestamp" />
            <TrailRow t="—" who="Pending" what="Checker review history" />
          </ul>
        </Drawer>
      )}

      {/* Clarification draft drawer */}
      {showDraftDrawer && (
        <Drawer title="Applicant Clarification Draft" onClose={() => setShowDraftDrawer(false)}>
          <div className="space-y-3 text-[11px]">
            {[
              {
                group: "Application document issues",
                issue: "Address mismatch vs registration",
                src: "Application Form §2",
                action: "Provide updated registration certificate",
                due: "5 days",
              },
              {
                group: "SDS restricted chemical issue",
                issue: "Sodium dodecyl sulfate present > 1%",
                src: "SDS §3 + ZDHC MRSL",
                action: "Submit substitute chemical proposal",
                due: "10 days",
              },
              {
                group: "Calculation failures",
                issue: "LC50 1.48 mg/L below threshold",
                src: "Calculation Engine — LC50",
                action: "Provide revised SDS or justification",
                due: "10 days",
              },
              {
                group: "Regulatory compliance gaps",
                issue: "Bluesign declaration missing",
                src: "Regulatory Screening",
                action: "Upload current Bluesign certificate",
                due: "7 days",
              },
              {
                group: "Historical NC / repeated issue",
                issue: "Repeated restricted-chemical NC from 2024-11",
                src: "Prior case CU-GOTS-S4-2024-00389",
                action: "Submit corrective-action evidence",
                due: "7 days",
              },
            ].map((q) => (
              <div key={q.issue} className="rounded border border-border bg-background p-2">
                <div className="text-[10px] font-semibold uppercase text-muted-foreground">{q.group}</div>
                <div className="mt-1 font-medium text-foreground">{q.issue}</div>
                <div className="text-muted-foreground">Source: {q.src} · Due: {q.due}</div>
                <textarea
                  defaultValue={`Please ${q.action.toLowerCase()} regarding "${q.issue}".`}
                  rows={2}
                  className="mt-1 w-full rounded border border-border bg-background px-2 py-1 text-[11px]"
                />
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                onClick={() => showToast("Query copied", "info")}
                className="rounded border border-border bg-background px-3 py-1.5 text-[11px] hover:bg-accent"
              >
                Copy query
              </button>
              <button
                onClick={() => showToast("Draft saved", "success")}
                className="rounded border border-border bg-background px-3 py-1.5 text-[11px] hover:bg-accent"
              >
                Save draft
              </button>
              <button
                onClick={() => {
                  setShowDraftDrawer(false);
                  showToast("Sent for Checker review", "success");
                }}
                className="rounded bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground hover:opacity-90"
              >
                Send for Checker review
              </button>
            </div>
          </div>
        </Drawer>
      )}
    </div>
  );
}

function ReadinessRow({ ok, label, blocker }: { ok: boolean; label: string; blocker?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      {ok ? (
        <ShieldCheck className="h-3.5 w-3.5 text-success" />
      ) : blocker ? (
        <Lock className="h-3.5 w-3.5 text-destructive" />
      ) : (
        <AlertTriangle className="h-3.5 w-3.5 text-warning" />
      )}
      <span className={ok ? "text-foreground" : "text-muted-foreground"}>{label}</span>
      {!ok && (
        <MiniBadge tone={blocker ? "destructive" : "warning"}>{blocker ? "Blocker" : "Pending"}</MiniBadge>
      )}
    </div>
  );
}

function ReadinessFixRow({
  ok,
  label,
  actionLabel,
  onAction,
  blocker,
}: {
  ok: boolean;
  label: string;
  actionLabel: string;
  onAction: () => void;
  blocker?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-background/60 px-2 py-1.5">
      <div className="flex items-center gap-2">
        {ok ? (
          <ShieldCheck className="h-3.5 w-3.5 text-success" />
        ) : blocker ? (
          <Lock className="h-3.5 w-3.5 text-destructive" />
        ) : (
          <AlertTriangle className="h-3.5 w-3.5 text-warning" />
        )}
        <span className={ok ? "text-foreground" : "text-muted-foreground"}>{label}</span>
        {!ok && (
          <MiniBadge tone={blocker ? "destructive" : "warning"}>
            {blocker ? "Blocked" : "Pending"}
          </MiniBadge>
        )}
        {ok && <MiniBadge tone="success">Done</MiniBadge>}
      </div>
      {!ok && actionLabel && (
        <button
          onClick={onAction}
          className="rounded border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-accent"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
function TrailRow({ t, who, what }: { t: string; who: string; what: string }) {
  return (
    <li className="flex items-start gap-2 rounded border border-border bg-background px-2 py-1.5">
      <span className="font-mono text-muted-foreground">{t}</span>
      <span className="font-medium text-foreground">{who}</span>
      <span className="text-muted-foreground">— {what}</span>
    </li>
  );
}

function BlockedModal({
  reasons,
  onReview,
  onClose,
}: {
  reasons: string[];
  onReview: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-md border border-border bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            <h3 className="text-sm font-semibold text-foreground">Submission blocked</h3>
          </div>
          <button onClick={onClose} className="rounded p-1 hover:bg-accent">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-muted-foreground">
            Resolve the following before submitting the Desk Audit Checklist for Checker review:
          </p>
          <ul className="mt-3 space-y-1.5 text-[12px]">
            {reasons.length === 0 ? (
              <li className="text-success">No blockers detected.</li>
            ) : (
              reasons.map((r) => (
                <li key={r} className="flex items-start gap-2">
                  <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
                  <span className="text-foreground">{r}</span>
                </li>
              ))
            )}
          </ul>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border bg-muted/30 px-5 py-3">
          <button
            onClick={onClose}
            className="rounded border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent"
          >
            Close
          </button>
          <button
            onClick={onReview}
            className="inline-flex items-center gap-1.5 rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Review blockers
          </button>
        </div>
      </div>
    </div>
  );
}

function Drawer({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div
        className="h-full w-full max-w-md overflow-y-auto bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold">{title}</h3>
          <button onClick={onClose} className="rounded p-1 hover:bg-accent">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

// ---------- GOTS v8.0 Assessment Matrix ----------
type Verdict = "Approved" | "Denied" | "Clarify" | "N/A";

interface MatrixRow {
  cas: string;
  name: string;
  conc: string;
  reach: Verdict;
  svhc: Verdict;
  zdhc: Verdict;
  ghs: Verdict;
  biodeg: Verdict;
  aquatic: Verdict;
  ld50: Verdict;
  bluesign: Verdict;
  ecoPass: Verdict;
  overall: Verdict;
}

const MATRIX_ROWS: MatrixRow[] = [
  {
    cas: "14960-06-6",
    name: "Sodium N-(2-carboxyethyl)-N-dodecyl-β-alaninate",
    conc: "10%",
    reach: "Approved", svhc: "Approved", zdhc: "Approved", ghs: "Approved",
    biodeg: "Approved", aquatic: "Clarify", ld50: "Approved", bluesign: "Approved", ecoPass: "Approved",
    overall: "Approved",
  },
  {
    cas: "151-21-3",
    name: "Sodium dodecyl sulfate",
    conc: "5%",
    reach: "Approved", svhc: "Approved", zdhc: "Denied", ghs: "Denied",
    biodeg: "Approved", aquatic: "Denied", ld50: "Denied", bluesign: "Clarify", ecoPass: "Denied",
    overall: "Denied",
  },
  {
    cas: "34590-94-8",
    name: "(2-methoxymethylethoxy)propanol",
    conc: "5%",
    reach: "Approved", svhc: "Approved", zdhc: "Approved", ghs: "Approved",
    biodeg: "Approved", aquatic: "Approved", ld50: "Approved", bluesign: "N/A", ecoPass: "Approved",
    overall: "Approved",
  },
  {
    cas: "7732-18-5",
    name: "Water (carrier)",
    conc: "80%",
    reach: "N/A", svhc: "N/A", zdhc: "N/A", ghs: "N/A",
    biodeg: "N/A", aquatic: "N/A", ld50: "N/A", bluesign: "N/A", ecoPass: "N/A",
    overall: "N/A",
  },
];

const MATRIX_COLS: { key: keyof MatrixRow; label: string }[] = [
  { key: "reach", label: "REACH" },
  { key: "svhc", label: "SVHC (ECHA)" },
  { key: "zdhc", label: "ZDHC MRSL v3.1" },
  { key: "ghs", label: "GHS / CLP" },
  { key: "biodeg", label: "Biodegradability" },
  { key: "aquatic", label: "Aquatic Tox" },
  { key: "ld50", label: "LD50 Oral" },
  { key: "bluesign", label: "Bluesign" },
  { key: "ecoPass", label: "Eco Passport" },
  { key: "overall", label: "Overall" },
];

function verdictClass(v: Verdict): string {
  switch (v) {
    case "Approved":
      return "bg-success/15 text-success-foreground border-success/30";
    case "Denied":
      return "bg-destructive/15 text-destructive border-destructive/30";
    case "Clarify":
      return "bg-warning/20 text-foreground border-warning/40";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

function GOTSAssessmentMatrix() {
  const [expanded, setExpanded] = useState(false);
  const counts = MATRIX_ROWS.reduce(
    (acc, r) => {
      acc[r.overall] = (acc[r.overall] ?? 0) + 1;
      return acc;
    },
    { Approved: 0, Denied: 0, Clarify: 0, "N/A": 0 } as Record<Verdict, number>,
  );
  const failedRows = MATRIX_ROWS.filter((r) => r.overall === "Denied" || r.overall === "Clarify");

  return (
    <div className="rounded-md border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
        <div>
          <h3 className="text-sm font-semibold">GOTS v8.0 — Assessment Matrix</h3>
          <p className="text-xs text-muted-foreground">
            Substance-by-criterion verdict grid. Mirrors the official assessment sheet.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {counts.Denied > 0 && (
            <MiniBadge tone="destructive">
              <Info className="h-2.5 w-2.5" /> {counts.Denied} restricted substance blocks approval
            </MiniBadge>
          )}
          <SeverityBadge variant={counts.Denied > 0 ? "fail" : counts.Clarify > 0 ? "warning" : "pass"}>
            {counts.Denied > 0 ? "Disapproved" : counts.Clarify > 0 ? "Requires Clarification" : "Approved"}
          </SeverityBadge>
          <button
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-accent"
          >
            {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            {expanded ? "Collapse matrix" : "Expand full matrix"}
          </button>
        </div>
      </div>

      {/* Compact summary view (default) */}
      {!expanded && (
        <div className="px-5 py-3 text-[11px]">
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-success" />
              Approved: <strong className="text-foreground">{counts.Approved}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-destructive" />
              Denied: <strong className="text-foreground">{counts.Denied}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-warning" />
              Clarify: <strong className="text-foreground">{counts.Clarify}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-muted-foreground/50" />
              N/A: <strong className="text-foreground">{counts["N/A"]}</strong>
            </span>
          </div>
          {failedRows.length > 0 ? (
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase text-muted-foreground">Key failed / clarify substances</div>
              {failedRows.map((r) => (
                <div key={r.cas} className="flex items-center gap-2 rounded border border-border bg-background px-2 py-1.5">
                  <span className="font-mono text-[10px] text-muted-foreground">{r.cas}</span>
                  <span className="font-medium text-foreground">{r.name}</span>
                  <span className="text-muted-foreground">· {r.conc}</span>
                  <span className={`ml-auto inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${verdictClass(r.overall)}`}>
                    {r.overall}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-muted-foreground">All substances approved.</div>
          )}
        </div>
      )}

      {/* Full matrix (expanded) */}
      {expanded && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-muted/60 text-left text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="sticky left-0 z-10 bg-muted/60 px-3 py-2">CAS</th>
                <th className="px-3 py-2">Substance</th>
                <th className="px-3 py-2">Conc.</th>
                {MATRIX_COLS.map((c) => (
                  <th key={c.key} className="px-2 py-2 text-center">{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {MATRIX_ROWS.map((r) => (
                <tr key={r.cas} className="hover:bg-muted/30">
                  <td className="sticky left-0 z-10 bg-card px-3 py-2 font-mono text-[11px]">{r.cas}</td>
                  <td className="px-3 py-2 font-medium text-foreground">{r.name}</td>
                  <td className="px-3 py-2 text-muted-foreground">{r.conc}</td>
                  {MATRIX_COLS.map((c) => {
                    const v = r[c.key] as Verdict;
                    return (
                      <td key={c.key} className="px-2 py-2 text-center">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${verdictClass(v)}`}
                        >
                          {v}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border bg-muted/40 text-[11px]">
                <td colSpan={3} className="px-3 py-2.5 font-semibold">Summary</td>
                <td colSpan={MATRIX_COLS.length} className="px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-success" />
                      Approved: <strong className="text-foreground">{counts.Approved}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-destructive" />
                      Denied: <strong className="text-foreground">{counts.Denied}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-warning" />
                      Clarify: <strong className="text-foreground">{counts.Clarify}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-muted-foreground/50" />
                      N/A: <strong className="text-foreground">{counts["N/A"]}</strong>
                    </span>
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

function OutcomeActions({
  outcome,
  setOutcome,
  showToast,
}: {
  outcome: { status: CaseOutcome; reason?: string; holdDays?: number };
  setOutcome: (o: { status: CaseOutcome; reason?: string; holdDays?: number; holdStartedAt?: string; decidedAt?: string; decidedBy?: string }) => void;
  showToast: (m: string, t?: "success" | "error" | "info") => void;
}) {
  const [holdOpen, setHoldOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [holdDays, setHoldDays] = useState(outcome.holdDays ?? 30);
  const [holdReason, setHoldReason] = useState(outcome.reason ?? "");
  const [withdrawReason, setWithdrawReason] = useState("");

  const apply = (status: CaseOutcome, extra?: { reason?: string; holdDays?: number }) => {
    setOutcome({
      status,
      reason: extra?.reason,
      holdDays: extra?.holdDays,
      holdStartedAt: status === "hold" ? new Date().toISOString() : undefined,
      decidedAt: new Date().toISOString(),
      decidedBy: "Maker",
    });
    showToast(`Case set to ${OUTCOME_LABEL[status]}`, "success");
  };

  return (
    <div className="mt-4 rounded-md border border-border bg-muted/30 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-foreground">Decision</div>
        <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold ${outcomeChipClass(outcome.status)}`}>
          {OUTCOME_LABEL[outcome.status]}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          onClick={() => apply("approved")}
          className="rounded bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
        >
          Approve
        </button>
        <button
          onClick={() => apply("disapproved")}
          className="rounded bg-red-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700"
        >
          Disapprove
        </button>
        <button
          onClick={() => setHoldOpen((v) => !v)}
          className="rounded border border-amber-300 bg-amber-100 px-3 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-200"
        >
          Hold — Insufficient Documents
        </button>
        <button
          onClick={() => setWithdrawOpen((v) => !v)}
          className="rounded border border-gray-300 bg-gray-200 px-3 py-1.5 text-[11px] font-semibold text-gray-700 hover:bg-gray-300"
        >
          Withdrawn by Applicant
        </button>
      </div>

      {holdOpen && (
        <div className="mt-3 rounded border border-amber-300 bg-amber-50 p-3 text-[11px] text-amber-900">
          <div className="mb-2 font-semibold">Place case on Hold</div>
          <p>The case is paused while the applicant supplies missing documents. This is not counted as a denial.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="block">
              <span className="text-[10px] uppercase tracking-wider">Hold duration (days)</span>
              <input
                type="number"
                min={1}
                value={holdDays}
                onChange={(e) => setHoldDays(parseInt(e.target.value || "30", 10))}
                className="mt-1 w-full rounded border border-amber-300 bg-card px-2 py-1 text-xs text-foreground"
              />
            </label>
            <label className="block">
              <span className="text-[10px] uppercase tracking-wider">Reason / missing documents</span>
              <input
                type="text"
                value={holdReason}
                onChange={(e) => setHoldReason(e.target.value)}
                placeholder="e.g. ETP certificate, SDS for ABC-2"
                className="mt-1 w-full rounded border border-amber-300 bg-card px-2 py-1 text-xs text-foreground"
              />
            </label>
          </div>
          <div className="mt-2 text-[10px]">Auto-escalates to Maker if applicant doesn't respond within {holdDays} days.</div>
          <div className="mt-2 flex justify-end gap-2">
            <button onClick={() => setHoldOpen(false)} className="rounded border border-amber-300 bg-card px-2 py-1 text-[11px]">Cancel</button>
            <button
              disabled={!holdReason.trim()}
              onClick={() => { apply("hold", { reason: holdReason, holdDays }); setHoldOpen(false); }}
              className="rounded bg-amber-600 px-2 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
            >
              Place on Hold
            </button>
          </div>
        </div>
      )}

      {withdrawOpen && (
        <div className="mt-3 rounded border border-gray-300 bg-gray-50 p-3 text-[11px] text-gray-800">
          <div className="mb-2 font-semibold">Mark as Withdrawn by Applicant</div>
          <p>Closes the case without a denial. Withdrawal reason is required for the audit trail.</p>
          <label className="mt-2 block">
            <span className="text-[10px] uppercase tracking-wider">Withdrawal reason</span>
            <textarea
              value={withdrawReason}
              onChange={(e) => setWithdrawReason(e.target.value)}
              placeholder="e.g. Applicant switched to alternate certification body"
              className="mt-1 h-16 w-full rounded border border-gray-300 bg-card px-2 py-1 text-xs text-foreground"
            />
          </label>
          <div className="mt-2 flex justify-end gap-2">
            <button onClick={() => setWithdrawOpen(false)} className="rounded border border-gray-300 bg-card px-2 py-1 text-[11px]">Cancel</button>
            <button
              disabled={!withdrawReason.trim()}
              onClick={() => { apply("withdrawn", { reason: withdrawReason }); setWithdrawOpen(false); }}
              className="rounded bg-gray-700 px-2 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
            >
              Confirm Withdrawal
            </button>
          </div>
        </div>
      )}

      {outcome.reason && (outcome.status === "hold" || outcome.status === "withdrawn") && (
        <div className="mt-2 text-[11px] text-muted-foreground">
          <span className="font-semibold text-foreground">Reason: </span>{outcome.reason}
          {outcome.status === "hold" && outcome.holdDays ? ` · ${outcome.holdDays}-day window` : ""}
        </div>
      )}
    </div>
  );
}

function ClarificationResponsesSection() {
  const showToast = useCaseStore((s) => s.showToast);
  const [items, setItems] = useState<ClarificationResponse[]>(INITIAL_CLARIFICATIONS);
  const [captureTexts, setCaptureTexts] = useState<Record<string, string>>({});

  const updateItem = (id: string, patch: Partial<ClarificationResponse>) =>
    setItems((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const tone = (s: ClarificationResponse["status"]) =>
    s === "Resolved" ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : s === "Received" ? "border-blue-200 bg-blue-50 text-blue-700"
    : "border-amber-200 bg-amber-50 text-amber-700";

  const turnaround = (c: ClarificationResponse) => {
    if (!c.responseDate) return `SLA: ${c.slaDays}d · pending`;
    const days = Math.round(
      (new Date(c.responseDate).getTime() - new Date(c.sentDate).getTime()) / 86400000
    );
    const within = days <= c.slaDays;
    return `${days}d / ${c.slaDays}d SLA${within ? " ✓" : " ⚠"}`;
  };

  const TODAY = new Date("2026-05-07");
  const isOverdue = (c: ClarificationResponse) => {
    if (c.status !== "Awaiting") return false;
    const deadline = new Date(c.sentDate);
    deadline.setDate(deadline.getDate() + c.slaDays);
    return TODAY > deadline;
  };

  const slaDaysRemaining = (c: ClarificationResponse) => {
    if (c.status !== "Awaiting") return null;
    const deadline = new Date(c.sentDate);
    deadline.setDate(deadline.getDate() + c.slaDays);
    return Math.ceil((deadline.getTime() - TODAY.getTime()) / 86400000);
  };

  const countAwaiting = items.filter((i) => i.status === "Awaiting").length;
  const countReceived = items.filter((i) => i.status === "Received").length;
  const countResolved = items.filter((i) => i.status === "Resolved").length;
  const allResolved = items.length > 0 && countResolved === items.length;

  return (
    <div className="rounded-md border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Clarification Responses</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Inbound replies from the applicant — auto-summarized and linked to checklist items.
            Maker is notified when a response arrives.
          </p>
        </div>
        {/* Count badges */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <MiniBadge tone="warning">{countAwaiting} Awaiting</MiniBadge>
          <MiniBadge tone="info">{countReceived} Received</MiniBadge>
          <MiniBadge tone="success">{countResolved} Resolved</MiniBadge>
        </div>
      </div>

      {/* All resolved banner */}
      {allResolved && (
        <div className="mt-3 flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" /> All clarifications resolved
        </div>
      )}

      <div className="mt-3 overflow-x-auto rounded border border-border">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Sent</th>
              <th className="px-3 py-2 text-left">Query summary</th>
              <th className="px-3 py-2 text-left">Response</th>
              <th className="px-3 py-2 text-left">Attachments</th>
              <th className="px-3 py-2 text-left">SLA</th>
              <th className="px-3 py-2 text-left">Status</th>
              <th className="px-3 py-2 text-left">Auditor verdict</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((c) => {
              const overdue = isOverdue(c);
              const daysLeft = slaDaysRemaining(c);
              return (
                <Fragment key={c.id}>
                  <tr className="align-top">
                    <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">{c.sentDate}</td>
                    <td className="px-3 py-2 text-foreground">{c.query}</td>
                    <td className="px-3 py-2">
                      {c.responseText ? (
                        <div>
                          <div className="text-[11px] text-muted-foreground">{c.responseDate}</div>
                          <div className="text-foreground">{c.responseText}</div>
                          {c.aiSummary && (
                            <div className="mt-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] text-foreground">
                              <strong className="text-blue-700">AI summary:</strong> {c.aiSummary}
                              {c.addresses.length > 0 && (
                                <div className="mt-0.5 text-muted-foreground">
                                  Suggests resolving: {c.addresses.join(", ")}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">— Awaiting reply —</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-[11px] text-muted-foreground">
                      {c.attachments.length === 0 ? "—" : c.attachments.join(", ")}
                    </td>
                    <td className="px-3 py-2 text-[11px]">
                      <div className={overdue ? "font-semibold text-destructive" : "text-muted-foreground"}>
                        {turnaround(c)}
                      </div>
                      {daysLeft !== null && (
                        <div className={`text-[10px] ${overdue ? "text-destructive" : "text-muted-foreground"}`}>
                          {overdue ? "Overdue" : `${daysLeft}d remaining`}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold ${tone(c.status)}`}>
                        {c.status}
                      </span>
                      {overdue && (
                        <div className="mt-0.5">
                          <MiniBadge tone="destructive">Overdue</MiniBadge>
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {c.responseText ? (
                        <div className="space-y-1">
                          <div className="flex gap-1">
                            <button
                              onClick={() => {
                                updateItem(c.id, { auditorVerdict: "Resolves issue", status: "Resolved" });
                                showToast("Marked as resolved · blocker auto-clears when all critical findings resolved", "success");
                              }}
                              className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              Resolves issue
                            </button>
                            <button
                              onClick={() => updateItem(c.id, { auditorVerdict: "Needs follow-up" })}
                              className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 hover:bg-amber-100"
                            >
                              Needs follow-up
                            </button>
                          </div>
                          {c.auditorVerdict === "Needs follow-up" && (
                            <input
                              placeholder="Reason / next step…"
                              value={c.followUpReason ?? ""}
                              onChange={(e) => updateItem(c.id, { followUpReason: e.target.value })}
                              className="w-full rounded border border-border bg-background px-1.5 py-0.5 text-[11px]"
                            />
                          )}
                          {c.auditorVerdict && (
                            <div className="text-[10px] text-muted-foreground">Verdict: {c.auditorVerdict}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                  {/* Capture response row for Awaiting items */}
                  {c.status === "Awaiting" && (
                    <tr className="bg-amber-50/50">
                      <td colSpan={7} className="px-3 py-2">
                        <div className="flex flex-wrap items-end gap-2">
                          <div className="flex-1 min-w-[200px]">
                            <label className="block text-[10px] font-semibold uppercase tracking-wide text-amber-700 mb-1">
                              Capture applicant response
                            </label>
                            <textarea
                              rows={2}
                              value={captureTexts[c.id] ?? ""}
                              onChange={(e) => setCaptureTexts((t) => ({ ...t, [c.id]: e.target.value }))}
                              placeholder="Paste or type the applicant's response here…"
                              className="w-full rounded border border-amber-200 bg-white px-2 py-1 text-[11px] focus:outline-none focus:ring-1 focus:ring-amber-300"
                            />
                          </div>
                          <button
                            disabled={!(captureTexts[c.id] ?? "").trim()}
                            onClick={() => {
                              const text = captureTexts[c.id]?.trim() ?? "";
                              if (!text) return;
                              updateItem(c.id, {
                                responseText: text,
                                responseDate: "2026-05-07",
                                status: "Received",
                              });
                              setCaptureTexts((t) => ({ ...t, [c.id]: "" }));
                              showToast("Response captured — status set to Received", "success");
                            }}
                            className="rounded border border-amber-300 bg-amber-100 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-200 disabled:opacity-40"
                          >
                            Mark as Received
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
