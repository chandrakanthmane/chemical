import React, { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Upload,
  AlertTriangle,
  Calendar,
  FileText,
  ChevronDown,
  ChevronRight,
  Info,
  ClipboardList,
  Mail,
  History,
  Plus,
  X,
  CheckCircle2,
  Lock,
  RefreshCw,
  UserPlus,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StepConfirmBar } from "@/components/StepConfirmBar";
import { useCaseStore, OUTCOME_LABEL, outcomeChipClass } from "@/store/useCaseStore";
import { AUDIT_SITES } from "@/lib/refinements";

export const Route = createFileRoute("/onsite")({
  component: OnsitePage,
});

type Priority = "HIGH" | "MEDIUM" | "—";
type EvidenceStatus = "Uploaded" | "Missing" | "Pending review" | "Accepted";

interface PlanRow {
  slot: string;
  focus: string;
  reason: string;
  priority: Priority;
  trigger: string;
  source: string;
  recommended: string;
  evidence: { label: string; status: EvidenceStatus };
}

const plan: PlanRow[] = [
  {
    slot: "09:00–09:30",
    focus: "Opening meeting and document verification",
    reason: "Cross-body transfer from GCL International requires history check",
    priority: "HIGH",
    trigger: "Cross-body transfer history check",
    source: "Application Review",
    recommended: "Verify company records and prior certification history",
    evidence: { label: "Company records", status: "Pending review" },
  },
  {
    slot: "09:30–11:00",
    focus: "SDS and composition review for all products",
    reason: "All products missing utilisation data",
    priority: "HIGH",
    trigger: "Missing utilisation data for all products",
    source: "Application Review + SDS Assessment",
    recommended: "Verify product use and SDS composition onsite",
    evidence: { label: "SDS + composition records", status: "Missing" },
  },
  {
    slot: "11:00–12:00",
    focus: "ETP and wastewater treatment facility inspection",
    reason: "ETP declaration blank in application",
    priority: "HIGH",
    trigger: "ETP declaration blank in application",
    source: "Application Review",
    recommended: "Inspect wastewater treatment setup and collect evidence",
    evidence: { label: "ETP certificate + photos", status: "Uploaded" },
  },
  {
    slot: "12:00–13:00",
    focus: "Lunch break",
    reason: "—",
    priority: "—",
    trigger: "—",
    source: "—",
    recommended: "—",
    evidence: { label: "Not required", status: "Accepted" },
  },
  {
    slot: "13:00–14:30",
    focus: "Manufacturing process walkthrough",
    reason: "Verify actual process matches declared formulating process",
    priority: "MEDIUM",
    trigger: "Process declaration vs. actual operation",
    source: "Application Review",
    recommended: "Walkthrough of formulating line + interview operators",
    evidence: { label: "Walkthrough notes", status: "Missing" },
  },
  {
    slot: "14:30–15:30",
    focus: "Restricted substance verification",
    reason: "GOTS restricted substance found — substitution required",
    priority: "HIGH",
    trigger: "GOTS restricted substance found",
    source: "SDS Assessment + Calculation Engine",
    recommended: "Verify substitute chemical and storage records",
    evidence: { label: "Chemical inventory + purchase record", status: "Missing" },
  },
  {
    slot: "15:30–16:00",
    focus: "Closing meeting and NC documentation",
    reason: "—",
    priority: "—",
    trigger: "Wrap-up + NC sign-off",
    source: "Desk Audit Checklist",
    recommended: "Document NCs, agree corrective actions",
    evidence: { label: "Closing minutes", status: "Pending review" },
  },
];

interface NCRow {
  ref: string;
  type: string;
  desc: string;
  status: string;
  repeated: boolean;
  effectiveness: "Verified" | "Not verified" | "Needs review";
  linkedFocus: string;
  followUp: {
    finding: string;
    action: string;
    verification: string;
    relatedRow: string;
    evidence: string;
    impact: string;
    currentRisk: string;
    priority: string;
  };
}

const ncs: NCRow[] = [
  {
    ref: "NC-2024-041",
    type: "Minor",
    desc: "SDS revision date older than 3 years",
    status: "Closed",
    repeated: false,
    effectiveness: "Verified",
    linkedFocus: "SDS and composition review",
    followUp: {
      finding: "Outdated SDS used during prior audit",
      action: "Updated SDS submitted in Jan 2025",
      verification: "Confirm current SDS revision dates onsite",
      relatedRow: "SDS and composition review for all products",
      evidence: "Latest SDS PDFs",
      impact: "Low — already closed",
      currentRisk: "SDS data still flagged in current SDS Assessment",
      priority: "Medium",
    },
  },
  {
    ref: "NC-2024-038",
    type: "Major",
    desc: "Restricted substance (APEO) found in product composition",
    status: "Closed — substitution verified",
    repeated: true,
    effectiveness: "Needs review",
    linkedFocus: "Restricted substance verification",
    followUp: {
      finding: "APEO surfactant detected",
      action: "Substituted with non-APEO alternative",
      verification: "Verify substitute chemical and storage records",
      relatedRow: "Restricted substance verification",
      evidence: "Chemical inventory + purchase records",
      impact: "High — repeat issue, current SDS again flagged",
      currentRisk: "Sodium dodecyl sulfate flagged again in current SDS",
      priority: "High",
    },
  },
  {
    ref: "NC-2023-019",
    type: "Minor",
    desc: "Product name format non-compliant with GOTS naming convention",
    status: "Closed",
    repeated: false,
    effectiveness: "Verified",
    linkedFocus: "Document verification",
    followUp: {
      finding: "Non-standard naming used on labels",
      action: "Naming convention updated",
      verification: "Spot-check labels onsite",
      relatedRow: "Opening meeting and document verification",
      evidence: "Product labels",
      impact: "Low",
      currentRisk: "No current naming issue detected",
      priority: "Low",
    },
  },
];

interface EvidenceItem {
  name: string;
  linked: string;
  by: string;
  at: string;
  reviewStatus: "Pending" | "Accepted" | "Rejected";
  planRow: string;
  type: string;
  usedInReport: boolean;
  comment: string;
}

const evidence: EvidenceItem[] = [
  {
    name: "Lab_Test_Report.pdf",
    linked: "LD50 oral verification",
    by: "Amol",
    at: "2025-04-21 09:15",
    reviewStatus: "Pending",
    planRow: "Restricted substance verification",
    type: "Lab test",
    usedInReport: false,
    comment: "Awaiting checker review",
  },
  {
    name: "ETP_Certificate_2024.pdf",
    linked: "ETP wastewater treatment confirmed",
    by: "Amol",
    at: "2025-04-21 09:22",
    reviewStatus: "Accepted",
    planRow: "ETP and wastewater treatment facility inspection",
    type: "ETP certificate",
    usedInReport: true,
    comment: "Valid through Dec 2025",
  },
];

function priorityBadge(p: Priority) {
  if (p === "HIGH") return "bg-red-100 text-red-700 border-red-200";
  if (p === "MEDIUM") return "bg-amber-100 text-amber-700 border-amber-200";
  return "bg-gray-100 text-gray-500 border-gray-200";
}

function ncTypeBadge(t: string) {
  return t === "Major"
    ? "bg-red-100 text-red-700 border-red-200"
    : "bg-amber-100 text-amber-700 border-amber-200";
}

function evidenceBadge(s: EvidenceStatus) {
  switch (s) {
    case "Accepted":
      return "bg-emerald-100 text-emerald-700 border-emerald-200";
    case "Uploaded":
      return "bg-blue-100 text-blue-700 border-blue-200";
    case "Pending review":
      return "bg-amber-100 text-amber-700 border-amber-200";
    case "Missing":
      return "bg-red-100 text-red-700 border-red-200";
  }
}

function reviewBadge(s: "Pending" | "Accepted" | "Rejected") {
  if (s === "Accepted") return "bg-emerald-100 text-emerald-700 border-emerald-200";
  if (s === "Rejected") return "bg-red-100 text-red-700 border-red-200";
  return "bg-amber-100 text-amber-700 border-amber-200";
}

function SectionStatus({
  tone,
  children,
}: {
  tone: "complete" | "draft" | "incomplete" | "review" | "locked" | "neutral";
  children: React.ReactNode;
}) {
  const cls =
    tone === "complete"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : tone === "draft"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : tone === "incomplete"
      ? "border-red-200 bg-red-50 text-red-700"
      : tone === "review"
      ? "border-blue-200 bg-blue-50 text-blue-700"
      : tone === "locked"
      ? "border-slate-300 bg-slate-100 text-slate-600"
      : "border-slate-200 bg-slate-50 text-slate-600";
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-semibold ${cls}`}>
      {children}
    </span>
  );
}

function SourceTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
      <Info className="h-2.5 w-2.5" /> {children}
    </span>
  );
}

interface ReadinessItem {
  label: string;
  status: "Pending" | "Done" | "Not required";
  blocking?: boolean;
}

interface Observation {
  id: number;
  focus: string;
  note: string;
  evidence: string;
  nc: boolean;
  severity: "Major" | "Minor" | "Observation";
  action: string;
}

function OnsitePage() {
  const outcome = useCaseStore((s) => s.outcome);
  const skipped = outcome.status === "hold" || outcome.status === "withdrawn";
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [openPlanRow, setOpenPlanRow] = useState<number | null>(null);
  const [openNc, setOpenNc] = useState<string | null>(null);
  const [showMissingEvidence, setShowMissingEvidence] = useState(false);
  const [showDraftReport, setShowDraftReport] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const [showTrail, setShowTrail] = useState(false);
  const [assignedAuditor, setAssignedAuditor] = useState("");
  const [showUpdatePlan, setShowUpdatePlan] = useState(false);
  const [planExists, setPlanExists] = useState(true);
  const [observationsOpen, setObservationsOpen] = useState(false);

  const [readiness, setReadiness] = useState<ReadinessItem[]>([
    { label: "Applicant notified of onsite audit", status: "Done" },
    { label: "Required documents requested", status: "Done" },
    { label: "Chemical inventory to be available", status: "Pending", blocking: true },
    { label: "ETP records to be available", status: "Pending", blocking: true },
    { label: "Production walkthrough scheduled", status: "Pending" },
    { label: "Responsible site contact assigned", status: "Pending", blocking: true },
    { label: "Evidence collection plan prepared", status: "Pending" },
  ]);

  const [observations, setObservations] = useState<Observation[]>([
    {
      id: 1,
      focus: "ETP and wastewater treatment facility inspection",
      note: "ETP operational; logbook present but last 2 weeks missing entries.",
      evidence: "ETP_Certificate_2024.pdf",
      nc: true,
      severity: "Minor",
      action: "Maintain daily logbook entries",
    },
  ]);

  const evidenceCoverage = useMemo(() => {
    const required = plan.filter((p) => p.priority !== "—").length;
    const uploaded = plan.filter(
      (p) => p.evidence.status === "Uploaded" || p.evidence.status === "Accepted",
    ).length;
    const missing = plan.filter((p) => p.evidence.status === "Missing").length;
    const pending = plan.filter((p) => p.evidence.status === "Pending review").length;
    const highGaps = plan.filter(
      (p) => p.priority === "HIGH" && p.evidence.status === "Missing",
    ).length;
    return { required, uploaded, missing, pending, highGaps };
  }, []);

  const readinessDone = readiness.filter((r) => r.status !== "Pending").length;
  const readinessComplete = readiness.every((r) => r.status !== "Pending");
  const readinessBlockers = readiness.filter((r) => r.blocking && r.status === "Pending").map((r) => r.label);
  const planGenerated = planExists;
  const ncFollowUpAck = true;
  const observationsPrepared = observations.length > 0;

  const reportReady =
    planGenerated &&
    !!assignedAuditor &&
    evidenceCoverage.highGaps === 0 &&
    readinessComplete &&
    observationsPrepared;

  const canConfirm =
    skipped ||
    (planGenerated &&
    readinessComplete &&
    !!assignedAuditor &&
    evidenceCoverage.highGaps === 0 &&
    ncFollowUpAck);

  const blockers: string[] = [];
  if (!skipped) {
    if (!assignedAuditor) blockers.push("Assign onsite auditor");
    if (!readinessComplete)
      blockers.push(
        `Complete site readiness checklist (${readiness.length - readinessDone} pending)`,
      );
    if (evidenceCoverage.highGaps > 0)
      blockers.push(`Resolve ${evidenceCoverage.highGaps} high-priority evidence gap(s)`);
    if (evidenceCoverage.pending > 0)
      blockers.push(`Review ${evidenceCoverage.pending} pending evidence item(s)`);
    blockers.push("Submit plan for Checker / Lead Auditor approval");
  }

  const lockTooltip = skipped
    ? `Onsite preparation is skippable — case is ${OUTCOME_LABEL[outcome.status]}.`
    : "Confirmation is locked until onsite auditor is assigned, site readiness is completed or justified, evidence gaps are reviewed, and Checker / Lead Auditor approval is completed.";

  return (
    <div className="space-y-6">
      {skipped && (
        <div className={`flex items-center justify-between gap-3 rounded-xl border p-4 shadow-sm ${outcomeChipClass(outcome.status)}`}>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Info className="h-4 w-4" />
            Onsite preparation is optional — case status: {OUTCOME_LABEL[outcome.status]}
          </div>
          <span className="text-[11px] opacity-90">
            {outcome.status === "hold"
              ? `Awaiting applicant documents${outcome.holdDays ? ` · ${outcome.holdDays}-day hold window` : ""}.`
              : "Case closed by applicant withdrawal."}
            {outcome.reason ? ` Reason: ${outcome.reason}` : ""}
          </span>
        </div>
      )}
      {/* 1. Risk Profile */}
      <section className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <h2 className="text-sm font-semibold text-foreground">Risk Profile Summary</h2>
            <SectionStatus tone="complete">Complete</SectionStatus>
          </div>
          <button
            onClick={() => setShowTrail(true)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
          >
            <History className="h-3 w-3" /> View onsite preparation audit trail
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-red-200 bg-red-50 p-4">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-red-700">
              Overall Risk
            </div>
            <div className="mt-1 text-2xl font-bold text-red-700">HIGH</div>
            <button
              onClick={() => setShowBreakdown((v) => !v)}
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-red-700 hover:underline"
            >
              {showBreakdown ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              View risk breakdown
            </button>
          </div>
          <div className="rounded-lg border bg-muted/30 p-4">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Basis
            </div>
            <div className="mt-1 text-xs leading-relaxed text-foreground">
              4 critical application flags, 1 restricted substance, 4 toxicological threshold failures
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              <SourceTag>Application Review</SourceTag>
              <SourceTag>SDS Assessment</SourceTag>
              <SourceTag>Calculation Engine</SourceTag>
            </div>
          </div>
          <div className="rounded-lg border bg-muted/30 p-4">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Recommended Audit Duration
            </div>
            <div className="mt-1 flex items-center gap-2 text-base font-semibold text-foreground">
              <Calendar className="h-4 w-4 text-muted-foreground" /> 1 day onsite
            </div>
            <div className="mt-3 border-t pt-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Assigned Onsite Auditor
              </div>
              <div className="mt-1 flex items-center gap-2">
                <select
                  value={assignedAuditor}
                  onChange={(e) => setAssignedAuditor(e.target.value)}
                  className={`flex-1 rounded border px-1.5 py-1 text-[11px] ${
                    assignedAuditor
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-amber-300 bg-amber-50 text-amber-700"
                  }`}
                >
                  <option value="">Not assigned</option>
                  <option value="Priya Nair">Priya Nair</option>
                  <option value="Rohit Mehta">Rohit Mehta</option>
                  <option value="Sara Khan">Sara Khan</option>
                </select>
              </div>
              {!assignedAuditor && (
                <div className="mt-1 flex items-center gap-1 text-[10px] font-medium text-amber-700">
                  <AlertTriangle className="h-2.5 w-2.5" /> Auditor assignment required
                </div>
              )}
              <div className="mt-1 text-[10px] text-muted-foreground">
                Checker / Lead Auditor approval required · Current role: <strong>Maker</strong>
              </div>
            </div>
          </div>
        </div>

        {showBreakdown && (
          <div className="mt-3 rounded-lg border border-red-100 bg-red-50/40 p-4 text-xs">
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 md:grid-cols-3">
              <div><span className="text-muted-foreground">Critical application flags:</span> <strong>4</strong></div>
              <div><span className="text-muted-foreground">Restricted substance detected:</span> <strong>1</strong></div>
              <div><span className="text-muted-foreground">Toxicological threshold failures:</span> <strong>4</strong></div>
              <div><span className="text-muted-foreground">Historical NCs:</span> <strong>3</strong></div>
              <div><span className="text-muted-foreground">Repeated NCs:</span> <strong>1</strong></div>
              <div><span className="text-muted-foreground">Pending applicant clarification:</span> <strong>Yes</strong></div>
            </div>
            <div className="mt-3 border-t border-red-100 pt-2 text-[11px] text-foreground">
              <strong>Logic:</strong> High risk due to critical application gaps + restricted substance + failed toxicology + past NC history.
            </div>
          </div>
        )}
      </section>

      {/* 2. Past NCs (moved before audit plan) */}
      <section className="rounded-xl border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">Past Non-Conformities Summary</h2>
            <SectionStatus tone="review">Reviewed</SectionStatus>
          </div>
          <span className="text-[11px] text-muted-foreground">{ncs.length} NCs · {ncs.filter(n=>n.repeated).length} repeated</span>
        </div>
        <div className="border-b bg-blue-50/40 px-5 py-2 text-[11px] text-blue-800">
          Past NCs are used to determine onsite audit focus areas, priority, and time allocation.
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-left">NC Reference</th>
                <th className="px-4 py-2 text-left">Type</th>
                <th className="px-4 py-2 text-left">Description</th>
                <th className="px-4 py-2 text-left">Linked audit focus</th>
                <th className="px-4 py-2 text-left">Status</th>
                <th className="px-4 py-2 text-left">Repeated</th>
                <th className="px-4 py-2 text-left">Effectiveness</th>
                <th className="px-4 py-2 text-left"></th>
              </tr>
            </thead>
            <tbody>
              {ncs.map((n) => (
                <React.Fragment key={n.ref}>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-foreground">{n.ref}</td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${ncTypeBadge(n.type)}`}>
                        {n.type}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-foreground">{n.desc}</td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                        {n.linkedFocus}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{n.status}</td>
                    <td className="px-4 py-2.5">
                      {n.repeated ? (
                        <span className="rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">Yes</span>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">No</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                          n.effectiveness === "Verified"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : n.effectiveness === "Needs review"
                            ? "border-amber-200 bg-amber-50 text-amber-700"
                            : "border-red-200 bg-red-50 text-red-700"
                        }`}
                      >
                        {n.effectiveness}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        onClick={() => setOpenNc(openNc === n.ref ? null : n.ref)}
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-600 hover:underline"
                      >
                        {openNc === n.ref ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                        View impact on audit plan
                      </button>
                    </td>
                  </tr>
                  {openNc === n.ref && (
                    <tr className="bg-slate-50/60">
                      <td colSpan={8} className="px-4 py-3">
                        <div className="grid gap-1.5 text-[11px] text-foreground md:grid-cols-2">
                          <div><span className="text-muted-foreground">Previous NC:</span> {n.followUp.finding}</div>
                          <div><span className="text-muted-foreground">Corrective action:</span> {n.followUp.action}</div>
                          <div><span className="text-muted-foreground">Current related risk:</span> {n.followUp.currentRisk}</div>
                          <div><span className="text-muted-foreground">Audit plan row generated:</span> <strong>{n.followUp.relatedRow}</strong></div>
                          <div><span className="text-muted-foreground">Evidence required:</span> {n.followUp.evidence}</div>
                          <div><span className="text-muted-foreground">Follow-up priority:</span> <strong>{n.followUp.priority}</strong></div>
                          <div className="md:col-span-2"><SourceTag>Historical Audit Record</SourceTag></div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <MultiSiteAuditPlanner />

      {/* NEW A. Site Readiness Checklist (per-site tabs) */}
      <SiteReadinessChecklist />

      {/* NEW B. Per-site Audit Plan */}
      <PerSiteAuditPlan />

      {/* NEW C. Auditor Assignment */}
      <AuditorAssignment />

      {/* 3. Site Readiness */}
      <section className="rounded-xl border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">Site Readiness Checklist</h2>
            <SectionStatus tone={readinessComplete ? "complete" : "incomplete"}>
              {readinessComplete ? "Complete" : "Incomplete"}
            </SectionStatus>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span>{readinessDone} / {readiness.length} complete</span>
            <span>· {readiness.length - readinessDone} pending</span>
            {readinessBlockers.length > 0 && (
              <span className="text-red-700">· {readinessBlockers.length} blocking</span>
            )}
          </div>
        </div>
        {!readinessComplete && (
          <div className="border-b bg-amber-50/60 px-5 py-2 text-[11px] text-amber-800">
            Site readiness incomplete. Audit plan can remain draft, but confirmation is locked until readiness is completed or justified.
            {readinessBlockers.length > 0 && (
              <div className="mt-1">
                <strong>Blocking items:</strong> {readinessBlockers.join(", ")}
              </div>
            )}
          </div>
        )}
        <div className="divide-y">
          {readiness.map((r, i) => (
            <div key={i} className="flex items-center justify-between px-5 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-foreground">{r.label}</span>
                {r.blocking && r.status === "Pending" && (
                  <span className="rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                    Blocking
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {r.status === "Pending" && (
                  <button className="text-[10px] font-medium text-blue-600 hover:underline">
                    Request from applicant
                  </button>
                )}
                <select
                  value={r.status}
                  onChange={(e) => {
                    const v = e.target.value as ReadinessItem["status"];
                    setReadiness((prev) => prev.map((x, j) => (i === j ? { ...x, status: v } : x)));
                  }}
                  className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                    r.status === "Done"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : r.status === "Not required"
                      ? "border-slate-200 bg-slate-50 text-slate-600"
                      : "border-amber-200 bg-amber-50 text-amber-700"
                  }`}
                >
                  <option value="Pending">Pending</option>
                  <option value="Done">Done</option>
                  <option value="Not required">Not required</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Audit Plan */}
      <section className="rounded-xl border bg-card shadow-sm">
        <div className="border-b px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground">Audit Plan</h2>
              <SectionStatus tone="draft">Draft</SectionStatus>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={planExists ? "outline" : "default"}
                onClick={() => (planExists ? setShowUpdatePlan(true) : setPlanExists(true))}
              >
                {planExists ? (
                  <>
                    <RefreshCw className="mr-1 h-3 w-3" /> Update Audit Plan
                  </>
                ) : (
                  "Generate Audit Plan"
                )}
              </Button>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span>Plan version: <strong className="text-foreground">v1.0</strong></span>
            <span>· Generated by <strong className="text-foreground">ReputAI + Maker</strong></span>
            <span>· Generated 2025-04-21 08:42</span>
            <span>· Last updated 2025-04-21 09:40</span>
            <span>· Rule basis: Risk profile + Past NCs + Evidence gaps</span>
            <button className="text-blue-600 hover:underline">View plan generation logic</button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-left">Time Slot</th>
                <th className="px-4 py-2 text-left">Focus Area</th>
                <th className="px-4 py-2 text-left">Reason</th>
                <th className="px-4 py-2 text-left">Priority</th>
                <th className="px-4 py-2 text-left">Evidence</th>
                <th className="px-4 py-2 text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {plan.map((p, i) => (
                <React.Fragment key={i}>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-foreground">{p.slot}</td>
                    <td className="px-4 py-2.5 text-foreground">{p.focus}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{p.reason}</td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${priorityBadge(p.priority)}`}>
                        {p.priority}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${evidenceBadge(p.evidence.status)}`}>
                        {p.evidence.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-col gap-1">
                        {p.evidence.status === "Missing" && (
                          <button className="text-left text-[11px] font-medium text-red-700 hover:underline">
                            Upload / request evidence
                          </button>
                        )}
                        {p.evidence.status === "Pending review" && (
                          <button className="text-left text-[11px] font-medium text-amber-700 hover:underline">
                            Review evidence
                          </button>
                        )}
                        {(p.evidence.status === "Accepted" || p.evidence.status === "Uploaded") && (
                          <button className="text-left text-[11px] font-medium text-emerald-700 hover:underline">
                            View evidence
                          </button>
                        )}
                        {p.priority !== "—" && (
                          <button
                            onClick={() => setOpenPlanRow(openPlanRow === i ? null : i)}
                            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-600 hover:underline"
                          >
                            {openPlanRow === i ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                            Why scheduled?
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {openPlanRow === i && p.priority !== "—" && (
                    <tr className="bg-slate-50/60">
                      <td colSpan={6} className="px-4 py-3">
                        <div className="grid gap-1.5 text-[11px] text-foreground md:grid-cols-2">
                          <div><span className="text-muted-foreground">Trigger:</span> {p.trigger}</div>
                          <div><span className="text-muted-foreground">Source:</span> <SourceTag>{p.source}</SourceTag></div>
                          <div><span className="text-muted-foreground">Recommended action:</span> {p.recommended}</div>
                          <div><span className="text-muted-foreground">Evidence required:</span> {p.evidence.label}</div>
                          <div><span className="text-muted-foreground">Time allocation logic:</span> Aligned to risk severity</div>
                          <div><span className="text-muted-foreground">Priority reason:</span> {p.priority === "HIGH" ? "Critical risk finding" : "Verification of declared process"}</div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. Evidence Coverage */}
      <section className="rounded-xl border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">Evidence Coverage</h2>
            <SectionStatus tone={evidenceCoverage.highGaps > 0 ? "incomplete" : "complete"}>
              {evidenceCoverage.highGaps > 0 ? "Incomplete" : "Complete"}
            </SectionStatus>
          </div>
        </div>
        {evidenceCoverage.highGaps > 0 && (
          <div className="border-b bg-red-50/60 px-5 py-2 text-[11px] text-red-800">
            Evidence preparation incomplete: {evidenceCoverage.missing} required item(s) missing and {evidenceCoverage.highGaps} high-priority gap(s) remain.
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 p-5 text-xs md:grid-cols-5">
          <Stat label="Required" value={evidenceCoverage.required} />
          <Stat label="Uploaded" value={evidenceCoverage.uploaded} tone="emerald" />
          <Stat label="Missing" value={evidenceCoverage.missing} tone="red" />
          <Stat label="Pending review" value={evidenceCoverage.pending} tone="amber" />
          <Stat label="High-priority gaps" value={evidenceCoverage.highGaps} tone="red" />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t px-5 py-3 text-[11px]">
          <button
            onClick={() => setShowMissingEvidence((v) => !v)}
            className="rounded border border-border bg-background px-2 py-1 font-medium text-blue-600 hover:bg-accent"
          >
            View missing evidence
          </button>
          <button className="rounded border border-border bg-background px-2 py-1 font-medium hover:bg-accent">
            Upload evidence
          </button>
          <button className="rounded border border-border bg-background px-2 py-1 font-medium hover:bg-accent">
            Mark as not required (with reason)
          </button>
          <button className="rounded border border-border bg-background px-2 py-1 font-medium hover:bg-accent">
            Assign evidence owner
          </button>
        </div>
        {showMissingEvidence && (
          <div className="border-t bg-slate-50/60 px-5 py-3 text-[11px]">
            <ul className="space-y-1">
              {plan.filter((p) => p.evidence.status === "Missing").map((p) => (
                <li key={p.focus} className="flex items-center justify-between">
                  <span className="text-foreground">{p.focus} — <span className="text-muted-foreground">{p.evidence.label}</span></span>
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${priorityBadge(p.priority)}`}>{p.priority}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* 6. Evidence Upload */}
      <section className="rounded-xl border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">Evidence Upload</h2>
            <SectionStatus tone="draft">Pending review</SectionStatus>
          </div>
        </div>
        <div className="p-5">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/20 p-8 text-center hover:bg-muted/30">
            <Upload className="h-6 w-6 text-muted-foreground" />
            <div className="text-sm font-medium text-foreground">Upload audit evidence and link to checklist items</div>
            <div className="text-xs text-muted-foreground">PDF, JPG, PNG up to 20MB</div>
            <input type="file" className="hidden" />
          </label>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 text-left">File</th>
                  <th className="px-4 py-2 text-left">Linked checklist item</th>
                  <th className="px-4 py-2 text-left">Linked plan row</th>
                  <th className="px-4 py-2 text-left">Type</th>
                  <th className="px-4 py-2 text-left">Review</th>
                  <th className="px-4 py-2 text-left">In report</th>
                  <th className="px-4 py-2 text-left">By</th>
                  <th className="px-4 py-2 text-left">Time</th>
                </tr>
              </thead>
              <tbody>
                {evidence.map((e) => (
                  <tr key={e.name} className="border-t border-border align-top">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2 text-foreground">
                        <FileText className="h-3.5 w-3.5 text-muted-foreground" /> {e.name}
                      </div>
                      {e.comment && <div className="mt-0.5 text-[10px] text-muted-foreground">{e.comment}</div>}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{e.linked}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{e.planRow}</td>
                    <td className="px-4 py-2.5 text-foreground">{e.type}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${reviewBadge(e.reviewStatus)}`}>
                        {e.reviewStatus}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`text-[10px] font-semibold ${e.usedInReport ? "text-emerald-700" : "text-muted-foreground"}`}>
                        {e.usedInReport ? "Yes" : "No"}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-foreground">{e.by}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">{e.at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 7. Communication & Report Drafting */}
      <section className="rounded-xl border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">Communication &amp; Report Drafting</h2>
            <SectionStatus tone={reportReady ? "complete" : "draft"}>
              {reportReady ? "Draft available" : "Locked"}
            </SectionStatus>
          </div>
        </div>
        <div className="grid gap-3 p-5 md:grid-cols-2">
          <div className="rounded-lg border bg-muted/20 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Mail className="h-3.5 w-3.5 text-muted-foreground" /> Site preparation email
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Notify the site contact of date, focus areas, and required evidence to bring onsite.
            </p>
            <button
              onClick={() => setShowEmail(true)}
              className="mt-3 inline-flex items-center gap-1 rounded border border-border bg-background px-2.5 py-1 text-[11px] font-medium hover:bg-accent"
            >
              <Mail className="h-3 w-3" /> Draft site preparation email
            </button>
          </div>
          <div className="rounded-lg border bg-muted/20 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <FileText className="h-3.5 w-3.5 text-muted-foreground" />
              {reportReady ? "Onsite audit report" : "Onsite audit report template"}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {reportReady
                ? "All preparation conditions met — full draft available."
                : "Prepare report template while evidence/readiness is incomplete."}
            </p>
            <span
              className="group relative mt-3 inline-flex"
              title={
                reportReady
                  ? undefined
                  : "Onsite audit report can be drafted after audit plan approval, auditor assignment, evidence review, and site readiness completion."
              }
            >
              <button
                onClick={() => setShowDraftReport(true)}
                disabled={!reportReady && !observationsPrepared}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold ${
                  reportReady
                    ? "bg-primary text-primary-foreground hover:opacity-90"
                    : "border border-border bg-background text-foreground hover:bg-accent"
                }`}
              >
                {!reportReady && <Lock className="h-3 w-3" />}
                {reportReady ? "Draft Onsite Audit Report" : "Prepare onsite audit report template"}
              </button>
            </span>
            {!reportReady && (
              <div className="mt-2 text-[10px] text-amber-700">
                Full report draft unlocks after plan approval, auditor assignment, evidence review, and site readiness completion.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 8. Onsite Observation Template (collapsible) */}
      <section className="rounded-xl border bg-card shadow-sm">
        <button
          type="button"
          onClick={() => setObservationsOpen((v) => !v)}
          className="flex w-full items-center justify-between border-b px-5 py-3 text-left"
        >
          <div className="flex items-center gap-2">
            {observationsOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            <h2 className="text-sm font-semibold text-foreground">Onsite Observation Template</h2>
            <SectionStatus tone="neutral">Preparation template</SectionStatus>
            <SectionStatus tone={observationsPrepared ? "review" : "locked"}>
              {observationsPrepared ? "Prepared" : "Not started"}
            </SectionStatus>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span>Planned rows: <strong className="text-foreground">{observations.length}</strong></span>
            <span>· NC drafts: <strong className="text-foreground">{observations.filter(o=>o.nc).length}</strong></span>
            <span>· Evidence linked: <strong className="text-foreground">{observations.filter(o=>o.evidence).length}</strong></span>
            <span className="rounded border border-border bg-background px-2 py-0.5 font-medium text-blue-600">
              {observationsOpen ? "Collapse template" : "Expand template"}
            </span>
          </div>
        </button>
        {observationsOpen && (
          <>
            <div className="border-b bg-blue-50/40 px-5 py-2 text-[11px] text-blue-800">
              Prepare observation fields for onsite audit execution. Final observations can be completed during or after the onsite visit.
            </div>
            <div className="flex items-center justify-end px-5 py-2">
              <button
                onClick={() =>
                  setObservations((prev) => [
                    ...prev,
                    {
                      id: Date.now(),
                      focus: "",
                      note: "",
                      evidence: "",
                      nc: false,
                      severity: "Observation",
                      action: "",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded border border-border bg-background px-2.5 py-1 text-[11px] font-medium hover:bg-accent"
              >
                <Plus className="h-3 w-3" /> Add observation
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 text-left">Focus area</th>
                    <th className="px-4 py-2 text-left">Planned observation</th>
                    <th className="px-4 py-2 text-left">Evidence</th>
                    <th className="px-4 py-2 text-left">NC</th>
                    <th className="px-4 py-2 text-left">Severity</th>
                    <th className="px-4 py-2 text-left">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {observations.map((o, idx) => (
                    <tr key={o.id} className="border-t">
                      <td className="px-4 py-2 align-top text-foreground">
                        <select
                          value={o.focus}
                          onChange={(e) => {
                            const v = e.target.value;
                            setObservations((prev) => prev.map((x, j) => (j === idx ? { ...x, focus: v } : x)));
                          }}
                          className="w-full rounded border border-border bg-background px-1.5 py-1 text-[11px]"
                        >
                          <option value="">Select focus area</option>
                          {plan.filter((p) => p.priority !== "—").map((p) => (
                            <option key={p.focus} value={p.focus}>{p.focus}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2 align-top">
                        <input
                          value={o.note}
                          onChange={(e) => {
                            const v = e.target.value;
                            setObservations((prev) => prev.map((x, j) => (j === idx ? { ...x, note: v } : x)));
                          }}
                          className="w-full rounded border border-border bg-background px-1.5 py-1 text-[11px]"
                          placeholder="Planned observation / observation note"
                        />
                      </td>
                      <td className="px-4 py-2 align-top text-muted-foreground">{o.evidence || "—"}</td>
                      <td className="px-4 py-2 align-top">
                        <input
                          type="checkbox"
                          checked={o.nc}
                          onChange={(e) => {
                            const v = e.target.checked;
                            setObservations((prev) => prev.map((x, j) => (j === idx ? { ...x, nc: v } : x)));
                          }}
                        />
                      </td>
                      <td className="px-4 py-2 align-top">
                        <select
                          value={o.severity}
                          onChange={(e) => {
                            const v = e.target.value as Observation["severity"];
                            setObservations((prev) => prev.map((x, j) => (j === idx ? { ...x, severity: v } : x)));
                          }}
                          className="rounded border border-border bg-background px-1.5 py-1 text-[11px]"
                        >
                          <option>Observation</option>
                          <option>Minor</option>
                          <option>Major</option>
                        </select>
                      </td>
                      <td className="px-4 py-2 align-top">
                        <input
                          value={o.action}
                          onChange={(e) => {
                            const v = e.target.value;
                            setObservations((prev) => prev.map((x, j) => (j === idx ? { ...x, action: v } : x)));
                          }}
                          className="w-full rounded border border-border bg-background px-1.5 py-1 text-[11px]"
                          placeholder="Action required"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* 9. Maker–Checker Governance */}
      <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-foreground">
            <ShieldAlert className="h-4 w-4 text-amber-700" />
            <strong>Maker–Checker Governance</strong>
            <SectionStatus tone={canConfirm ? "complete" : "locked"}>
              {canConfirm ? "Ready for checker" : "Confirmation locked"}
            </SectionStatus>
          </div>
          {canConfirm ? (
            <div className="flex items-center gap-1 text-[11px] text-emerald-700">
              <CheckCircle2 className="h-3 w-3" /> Ready for checker review
            </div>
          ) : (
            <div className="flex items-center gap-1 text-[11px] text-amber-700">
              <Lock className="h-3 w-3" /> Confirm locked
            </div>
          )}
        </div>
        <div className="mt-2 text-[11px] text-foreground">
          Current role <strong>Maker</strong> · Plan status <strong>Draft</strong> · Next step <strong>Checker / Lead Auditor approval</strong>
        </div>

        {/* Auditor assignment row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-amber-200 bg-card px-3 py-2 text-[11px]">
          <div className="flex items-center gap-2">
            <UserPlus className="h-3.5 w-3.5 text-amber-700" />
            <span>
              Assigned onsite auditor:{" "}
              <strong className={assignedAuditor ? "text-emerald-700" : "text-amber-700"}>
                {assignedAuditor || "Not assigned"}
              </strong>
            </span>
            {!assignedAuditor && (
              <span className="rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                Blocking confirmation
              </span>
            )}
          </div>
          <select
            value={assignedAuditor}
            onChange={(e) => setAssignedAuditor(e.target.value)}
            className="rounded border border-border bg-background px-2 py-1 text-[11px]"
          >
            <option value="">Assign auditor…</option>
            <option value="Priya Nair">Priya Nair</option>
            <option value="Rohit Mehta">Rohit Mehta</option>
            <option value="Sara Khan">Sara Khan</option>
          </select>
        </div>

        {!canConfirm && (
          <div className="mt-3 rounded border border-amber-300 bg-amber-100/60 p-3 text-[11px] text-amber-900">
            <div className="font-semibold">
              Confirmation locked because{!assignedAuditor ? " auditor is not assigned," : ""}
              {!readinessComplete ? ` ${readiness.length - readinessDone} site readiness items are pending,` : ""}
              {evidenceCoverage.highGaps > 0 ? ` and ${evidenceCoverage.highGaps} high-priority evidence gaps remain.` : "."}
            </div>
            <ul className="mt-2 list-disc space-y-0.5 pl-5">
              {blockers.map((b) => <li key={b}>{b}</li>)}
            </ul>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button className="rounded border border-amber-300 bg-card px-2 py-0.5 text-[11px] font-medium hover:bg-accent">
                Assign auditor
              </button>
              <button className="rounded border border-amber-300 bg-card px-2 py-0.5 text-[11px] font-medium hover:bg-accent">
                Jump to site readiness
              </button>
              <button className="rounded border border-amber-300 bg-card px-2 py-0.5 text-[11px] font-medium hover:bg-accent">
                View missing evidence
              </button>
              <button className="rounded border border-amber-300 bg-card px-2 py-0.5 text-[11px] font-medium hover:bg-accent">
                Submit plan for approval
              </button>
            </div>
          </div>
        )}
      </section>

      <StepConfirmBar
        step="onsite"
        secondary
        lockConfirm={!canConfirm}
        lockConfirmTooltip={lockTooltip}
        lockNextTooltip={lockTooltip}
      />

      {/* Update plan modal */}
      {showUpdatePlan && (
        <Modal onClose={() => setShowUpdatePlan(false)} title="Update audit plan?">
          <p className="text-xs text-foreground">
            This will regenerate the draft audit plan using the latest risk profile, past NCs, site readiness status, and evidence gaps.
          </p>
          <div className="mt-3 rounded border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-800">
            <AlertTriangle className="mr-1 inline h-3 w-3" />
            Manual edits may be overwritten. Save a version before updating.
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              onClick={() => setShowUpdatePlan(false)}
              className="rounded border border-border bg-background px-3 py-1.5 text-[11px]"
            >
              Cancel
            </button>
            <button
              onClick={() => setShowUpdatePlan(false)}
              className="rounded bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground"
            >
              Update plan
            </button>
          </div>
        </Modal>
      )}

      {/* Drawers */}
      {showDraftReport && (
        <DrawerPanel
          title={reportReady ? "Draft Onsite Audit Report" : "Onsite Audit Report Template"}
          onClose={() => setShowDraftReport(false)}
        >
          <div className="space-y-3 text-xs">
            {!reportReady && (
              <div className="rounded border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-800">
                Template only — full draft unlocks after plan approval, auditor assignment, evidence review, and site readiness completion.
              </div>
            )}
            <Section title="Audit scope">High-risk certification audit covering SDS, restricted substances, ETP, and process verification.</Section>
            <Section title="Audit schedule">1 day onsite, 09:00–16:00, per generated audit plan.</Section>
            <Section title="Focus areas">{plan.filter(p=>p.priority==="HIGH").map(p=>p.focus).join("; ")}</Section>
            <Section title="Evidence reviewed">{evidence.map(e=>e.name).join(", ")}</Section>
            <Section title="Observations">
              {observations.length === 0 ? "None recorded yet." : observations.map(o => `[${o.severity}] ${o.focus}: ${o.note}`).join(" | ")}
            </Section>
            <Section title="Non-conformities">{observations.filter(o=>o.nc).length} new NC(s) raised onsite.</Section>
            <Section title="Recommended corrective actions">{observations.filter(o=>o.action).map(o=>o.action).join("; ") || "—"}</Section>
            <Section title="Final onsite audit notes">
              <textarea defaultValue="Summary will be appended after closing meeting." className="mt-1 w-full rounded border border-border bg-background p-2 text-xs" rows={3} />
            </Section>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowDraftReport(false)} className="rounded border border-border bg-background px-3 py-1.5 text-[11px]">Close</button>
              <button className="rounded bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground">Save draft</button>
            </div>
          </div>
        </DrawerPanel>
      )}

      {showEmail && (
        <DrawerPanel title="Draft site preparation email" onClose={() => setShowEmail(false)}>
          <div className="space-y-2 text-xs">
            <div><strong>To:</strong> site contact · <strong>Subject:</strong> Onsite audit preparation</div>
            <textarea
              className="h-72 w-full rounded border border-border bg-background p-3 text-xs"
              defaultValue={`Dear Site Contact,\n\nThis is to confirm the upcoming onsite audit (1 day, 09:00–16:00).\n\nPlease arrange the following ahead of the visit:\n- Required documents (company records, prior certifications)\n- Updated chemical inventory and purchase records\n- ETP / wastewater treatment records and operator availability\n- Production walkthrough access\n- Evidence supporting prior NC closure (esp. NC-2024-038)\n\nHigh-priority focus areas:\n${plan.filter(p=>p.priority==="HIGH").map(p=>"- "+p.focus).join("\n")}\n\nRegards,\nMaker (ReputAI Audit Team)`}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowEmail(false)} className="rounded border border-border bg-background px-3 py-1.5 text-[11px]">Close</button>
              <button className="rounded bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground">Save preview</button>
            </div>
          </div>
        </DrawerPanel>
      )}

      {showTrail && (
        <DrawerPanel title="Onsite preparation audit trail" onClose={() => setShowTrail(false)}>
          <ul className="space-y-2 text-xs">
            <TrailRow time="2025-04-21 08:40" who="ReputAI" what="Risk profile generated" />
            <TrailRow time="2025-04-21 08:42" who="ReputAI + Maker" what="Audit plan generated" />
            <TrailRow time="2025-04-21 09:15" who="Amol (Maker)" what="Evidence uploaded: Lab_Test_Report.pdf" />
            <TrailRow time="2025-04-21 09:22" who="Amol (Maker)" what="Evidence uploaded: ETP_Certificate_2024.pdf" />
            <TrailRow time="2025-04-21 09:40" who="Maker" what="Observation added (ETP logbook gap)" />
            <TrailRow time="—" who="Checker" what="Approval pending" />
          </ul>
        </DrawerPanel>
      )}
    </div>
  );
}

// ─── Site Readiness Checklist (per-site tabs) ─────────────────────────────

const SITE_CHECKLIST_ITEMS = [
  "Site boundary and area plan verified",
  "Process flow diagram available",
  "Chemical register / inventory list current",
  "SDS available for all chemicals on-site",
  "ETP / wastewater treatment operational",
  "Fire safety and emergency procedure visible",
  "Personal protective equipment available and worn",
  "Previous NC evidence available for review",
] as const;

function SiteReadinessChecklist() {
  const sites = AUDIT_SITES;
  const [activeTab, setActiveTab] = useState(sites[0]?.id ?? "main");
  const [siteChecks, setSiteChecks] = useState<Record<string, Record<number, boolean>>>(() =>
    Object.fromEntries(sites.map((s) => [s.id, {}]))
  );
  const [siteNotes, setSiteNotes] = useState<Record<string, Record<number, string>>>(() =>
    Object.fromEntries(sites.map((s) => [s.id, {}]))
  );

  function toggleCheck(siteId: string, idx: number) {
    setSiteChecks((prev) => ({
      ...prev,
      [siteId]: { ...prev[siteId], [idx]: !prev[siteId]?.[idx] },
    }));
  }

  function setNote(siteId: string, idx: number, val: string) {
    setSiteNotes((prev) => ({
      ...prev,
      [siteId]: { ...prev[siteId], [idx]: val },
    }));
  }

  const confirmedCount = (siteId: string) =>
    SITE_CHECKLIST_ITEMS.filter((_, i) => siteChecks[siteId]?.[i]).length;

  return (
    <section className="rounded-xl border bg-card shadow-sm">
      <div className="border-b px-5 py-3">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-foreground">Site Readiness Checklist</h2>
          <SectionStatus tone="draft">Per-site</SectionStatus>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1">
          {sites.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveTab(s.id)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                activeTab === s.id
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background hover:bg-accent"
              }`}
            >
              {s.role}
            </button>
          ))}
        </div>
      </div>

      {sites
        .filter((s) => s.id === activeTab)
        .map((site) => {
          const count = confirmedCount(site.id);
          const pct = Math.round((count / SITE_CHECKLIST_ITEMS.length) * 100);
          return (
            <div key={site.id}>
              <div className="border-b bg-muted/20 px-5 py-2 text-[11px] text-muted-foreground">
                <strong className="text-foreground">{site.name}</strong> · {site.city}
              </div>
              <div className="divide-y">
                {SITE_CHECKLIST_ITEMS.map((item, idx) => (
                  <div key={idx} className="flex flex-col gap-1 px-5 py-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`chk-${site.id}-${idx}`}
                        checked={!!siteChecks[site.id]?.[idx]}
                        onChange={() => toggleCheck(site.id, idx)}
                        className="h-3.5 w-3.5 accent-primary"
                      />
                      <label htmlFor={`chk-${site.id}-${idx}`} className="cursor-pointer select-none text-foreground">
                        {item}
                      </label>
                    </div>
                    <input
                      type="text"
                      value={siteNotes[site.id]?.[idx] ?? ""}
                      onChange={(e) => setNote(site.id, idx, e.target.value)}
                      placeholder="Notes (optional)"
                      className="ml-5 rounded border border-border bg-background px-2 py-1 text-[11px] text-muted-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                ))}
              </div>
              <div className="border-t px-5 py-3">
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Site coverage: <strong className="text-foreground">{count}/{SITE_CHECKLIST_ITEMS.length} items confirmed</strong></span>
                  <span className={`font-semibold ${count === SITE_CHECKLIST_ITEMS.length ? "text-emerald-700" : "text-amber-700"}`}>{pct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted/40 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${count === SITE_CHECKLIST_ITEMS.length ? "bg-emerald-500" : "bg-amber-400"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
    </section>
  );
}

// ─── Per-site Audit Plan ───────────────────────────────────────────────────

const SUB1_PLAN = [
  { slot: "09:00–10:00", focus: "Opening + document review" },
  { slot: "10:00–11:30", focus: "Chemical inventory check" },
  { slot: "11:30–12:00", focus: "On-site inspection" },
  { slot: "12:00–12:30", focus: "Closing" },
];

const SUB2_PLAN = [
  { slot: "09:00–10:00", focus: "Opening + process check" },
  { slot: "10:00–11:00", focus: "Restricted substance verification" },
  { slot: "11:00–11:30", focus: "Closing" },
];

function slotDurationMinutes(slot: string): number {
  const match = slot.match(/(\d{2}):(\d{2})–(\d{2}):(\d{2})/);
  if (!match) return 0;
  const start = parseInt(match[1]) * 60 + parseInt(match[2]);
  const end = parseInt(match[3]) * 60 + parseInt(match[4]);
  return Math.max(0, end - start);
}

function PerSiteAuditPlan() {
  const sites = AUDIT_SITES;
  const [activeTab, setActiveTab] = useState(sites[0]?.id ?? "main");

  // Total minutes per site
  const mainMinutes = plan.reduce((s, p) => s + slotDurationMinutes(p.slot), 0);
  const sub1Minutes = SUB1_PLAN.reduce((s, p) => s + slotDurationMinutes(p.slot), 0);
  const sub2Minutes = SUB2_PLAN.reduce((s, p) => s + slotDurationMinutes(p.slot), 0);
  const totalAuditMinutes = mainMinutes + sub1Minutes + sub2Minutes;
  const totalTravelMinutes = sites.reduce((s, x) => s + x.travelMinutes, 0);

  const auditH = Math.floor(totalAuditMinutes / 60);
  const auditM = totalAuditMinutes % 60;
  const travelH = Math.floor(totalTravelMinutes / 60);
  const travelM = totalTravelMinutes % 60;

  const sitePlanMap: Record<string, { slot: string; focus: string }[]> = {
    main: plan.map((p) => ({ slot: p.slot, focus: p.focus })),
    sub1: SUB1_PLAN,
    sub2: SUB2_PLAN,
  };

  const activeSite = sites.find((s) => s.id === activeTab)!;
  const activeRows = sitePlanMap[activeTab] ?? [];

  return (
    <section className="rounded-xl border bg-card shadow-sm">
      <div className="border-b px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">Per-site Audit Plan</h2>
          </div>
          <span className="rounded border border-border bg-background px-2 py-0.5 text-[11px] text-foreground">
            Combined audit duration: <strong>{auditH}h {auditM > 0 ? `${auditM}min` : ""}</strong>
            {" "}+ <strong>{travelH > 0 ? `${travelH}h ` : ""}{travelM > 0 ? `${travelM}min` : `${travelH}h`} travel</strong>
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1">
          {sites.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveTab(s.id)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                activeTab === s.id
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background hover:bg-accent"
              }`}
            >
              {s.role}
            </button>
          ))}
        </div>
      </div>

      {activeSite.travelMinutes > 0 && (
        <div className="border-b bg-blue-50/40 px-5 py-2">
          <span className="inline-flex items-center gap-1.5 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
            <Calendar className="h-3 w-3" />
            Travel time from previous site: {activeSite.travelFromPrev}
          </span>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-2 text-left">Time Slot</th>
              <th className="px-4 py-2 text-left">Focus Area</th>
            </tr>
          </thead>
          <tbody>
            {activeRows.map((row, i) => (
              <tr key={i} className="border-t border-border">
                <td className="px-4 py-2.5 font-mono text-[11px] text-foreground">{row.slot}</td>
                <td className="px-4 py-2.5 text-foreground">{row.focus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="border-t px-5 py-2.5 text-[11px] text-muted-foreground">
        Site: <strong className="text-foreground">{activeSite.name}</strong> · {activeSite.city}
      </div>
    </section>
  );
}

// ─── Auditor Assignment ────────────────────────────────────────────────────

const AUDITOR_OPTIONS = ["Amol", "Priya Sharma", "Rahul Mehta", "Vikram Rao"];

function AuditorAssignment() {
  const sites = AUDIT_SITES;
  const showToast = useCaseStore((s) => s.showToast);
  const [siteAuditors, setSiteAuditors] = useState<Record<string, string>>(() =>
    Object.fromEntries(sites.map((s) => [s.id, ""]))
  );
  const [assignAll, setAssignAll] = useState(false);
  const [assignAllValue, setAssignAllValue] = useState("");

  function handleAssignAll(auditor: string) {
    setAssignAllValue(auditor);
    if (auditor) {
      setSiteAuditors(Object.fromEntries(sites.map((s) => [s.id, auditor])));
    }
  }

  function handleSiteAuditor(siteId: string, auditor: string) {
    setSiteAuditors((prev) => ({ ...prev, [siteId]: auditor }));
  }

  const allAssigned = sites.every((s) => !!siteAuditors[s.id]);

  function roleBadgeClass(role: string) {
    if (role === "Main Unit") return "border-blue-200 bg-blue-50 text-blue-700";
    if (role === "Sub-contractor") return "border-violet-200 bg-violet-50 text-violet-700";
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return (
    <section className="rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3">
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-foreground">Auditor Assignment</h2>
          <SectionStatus tone={allAssigned ? "complete" : "incomplete"}>
            {allAssigned ? "All assigned" : "Incomplete"}
          </SectionStatus>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <label className="flex cursor-pointer items-center gap-1.5 text-muted-foreground">
            <input
              type="checkbox"
              checked={assignAll}
              onChange={(e) => {
                setAssignAll(e.target.checked);
                if (!e.target.checked) setAssignAllValue("");
              }}
              className="h-3 w-3 accent-primary"
            />
            Assign one auditor to all sites
          </label>
          {assignAll && (
            <select
              value={assignAllValue}
              onChange={(e) => handleAssignAll(e.target.value)}
              className="rounded border border-border bg-background px-2 py-1 text-[11px]"
            >
              <option value="">— Select auditor</option>
              {AUDITOR_OPTIONS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {allAssigned && (
        <div className="border-b bg-emerald-50 px-5 py-2 text-[11px] font-medium text-emerald-700">
          <CheckCircle2 className="mr-1 inline h-3 w-3" /> All sites assigned
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-2 text-left">Site</th>
              <th className="px-4 py-2 text-left">City</th>
              <th className="px-4 py-2 text-left">Role</th>
              <th className="px-4 py-2 text-left">Assigned Auditor</th>
              <th className="px-4 py-2 text-left">Status</th>
            </tr>
          </thead>
          <tbody>
            {sites.map((site) => {
              const auditor = siteAuditors[site.id];
              return (
                <tr key={site.id} className="border-t border-border">
                  <td className="px-4 py-2.5 font-medium text-foreground">{site.name}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{site.city}</td>
                  <td className="px-4 py-2.5">
                    <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${roleBadgeClass(site.role)}`}>
                      {site.role}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <select
                      value={auditor}
                      onChange={(e) => {
                        handleSiteAuditor(site.id, e.target.value);
                        if (e.target.value) {
                          showToast(`${e.target.value} assigned to ${site.name}`);
                        }
                      }}
                      className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                        auditor
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-amber-200 bg-amber-50 text-amber-700"
                      }`}
                    >
                      <option value="">— Unassigned</option>
                      {AUDITOR_OPTIONS.map((a) => (
                        <option key={a} value={a}>{a}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-2.5">
                    {auditor ? (
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-2.5 w-2.5" /> Assigned
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                        <AlertTriangle className="h-2.5 w-2.5" /> Unassigned
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "emerald" | "red" | "amber" }) {
  const color =
    tone === "emerald" ? "text-emerald-700" : tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-700" : "text-foreground";
  return (
    <div className="rounded-lg border bg-muted/20 p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`mt-1 text-lg font-bold ${color}`}>{value}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</div>
      <div className="mt-0.5 text-foreground">{children}</div>
    </div>
  );
}

function TrailRow({ time, who, what }: { time: string; who: string; what: string }) {
  return (
    <li className="flex items-start justify-between border-b border-border pb-1.5">
      <div>
        <div className="font-medium text-foreground">{what}</div>
        <div className="text-[10px] text-muted-foreground">{who}</div>
      </div>
      <div className="font-mono text-[10px] text-muted-foreground">{time}</div>
    </li>
  );
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div
        className="relative z-10 w-full max-w-md rounded-xl bg-card p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between border-b pb-2">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <button onClick={onClose} className="rounded p-1 hover:bg-accent">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function DrawerPanel({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div
        className="relative z-10 h-full w-full max-w-xl overflow-y-auto bg-card p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <button onClick={onClose} className="rounded p-1 hover:bg-accent">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function MultiSiteAuditPlanner() {
  const sites = AUDIT_SITES;
  const [activeSite, setActiveSite] = useState(sites[0]?.id ?? "main");
  const [perSiteAuditor, setPerSiteAuditor] = useState<Record<string, string>>(() =>
    Object.fromEntries(sites.map((s) => [s.id, ""]))
  );

  if (sites.length <= 1) return null;

  // Per-site mock durations (hours) and evidence totals
  const perSite = sites.map((s, i) => ({
    site: s,
    durationHrs: i === 0 ? 7 : i === 1 ? 4 : 5,
    evidence: { required: i === 0 ? 8 : 4, uploaded: i === 0 ? 5 : 2, missing: i === 0 ? 3 : 2 },
  }));
  const totalAuditHrs = perSite.reduce((s, p) => s + p.durationHrs, 0);
  const totalTravelMin = sites.reduce((s, x) => s + x.travelMinutes, 0);
  const recommendedHrs = totalAuditHrs + totalTravelMin / 60;
  const aggregate = perSite.reduce(
    (a, p) => ({
      required: a.required + p.evidence.required,
      uploaded: a.uploaded + p.evidence.uploaded,
      missing: a.missing + p.evidence.missing,
    }),
    { required: 0, uploaded: 0, missing: 0 }
  );

  const active = perSite.find((p) => p.site.id === activeSite)!;

  return (
    <section className="rounded-xl border bg-card shadow-sm">
      <div className="border-b px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Multi-site Audit Plan</h2>
            <p className="text-[11px] text-muted-foreground">
              {sites.length} declared production facilities — per-site readiness, evidence, and assigned auditors.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded border border-border bg-background px-2 py-0.5 text-foreground">
              Recommended duration: <strong>{recommendedHrs.toFixed(1)} h</strong> ({totalAuditHrs}h audit + {(totalTravelMin / 60).toFixed(1)}h travel)
            </span>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1">
          {sites.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveSite(s.id)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                activeSite === s.id
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background hover:bg-accent"
              }`}
            >
              {s.name.split(" — ")[1] ?? s.name}
              <span className="text-[10px] text-muted-foreground">· {s.role}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 p-5 md:grid-cols-2">
        <div className="rounded border border-border bg-muted/20 p-3 text-xs">
          <div className="font-semibold text-foreground">{active.site.name}</div>
          <div className="mt-0.5 text-muted-foreground">{active.site.city}</div>
          <div className="mt-2 grid gap-1 text-[11px] text-foreground">
            <div><span className="text-muted-foreground">Role:</span> {active.site.role}</div>
            <div><span className="text-muted-foreground">Travel from previous site:</span> {active.site.travelFromPrev}</div>
            <div><span className="text-muted-foreground">Audit time slot:</span> {active.durationHrs}h block</div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <label className="text-[11px] text-muted-foreground">Onsite auditor:</label>
            <input
              value={perSiteAuditor[active.site.id]}
              onChange={(e) =>
                setPerSiteAuditor((p) => ({ ...p, [active.site.id]: e.target.value }))
              }
              placeholder="Assign auditor (or leave blank to use lead)"
              className="flex-1 rounded border border-border bg-background px-2 py-1 text-[11px]"
            />
          </div>
        </div>

        <div className="rounded border border-border bg-muted/20 p-3 text-xs">
          <div className="font-semibold text-foreground">Evidence Coverage — {active.site.name.split(" — ")[1] ?? active.site.name}</div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
            <Stat label="Required" value={active.evidence.required} />
            <Stat label="Uploaded" value={active.evidence.uploaded} tone="emerald" />
            <Stat label="Missing" value={active.evidence.missing} tone="red" />
          </div>
          <div className="mt-3 border-t pt-2">
            <div className="font-semibold text-foreground">Aggregate (all sites)</div>
            <div className="mt-1 grid grid-cols-3 gap-2 text-[11px]">
              <Stat label="Required" value={aggregate.required} />
              <Stat label="Uploaded" value={aggregate.uploaded} tone="emerald" />
              <Stat label="Missing" value={aggregate.missing} tone="red" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
