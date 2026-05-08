import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { SeverityBadge } from "@/components/SeverityBadge";
import { StepConfirmBar } from "@/components/StepConfirmBar";
import {
  Download,
  Send,
  FileText,
  Pencil,
  Save,
  FileSpreadsheet,
  History,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Lock,
  X,
  ShieldCheck,
  AlertTriangle,
  Info,
  UserPlus,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { useCaseStore, toxVerdict, overallRisk, type CaseOutcome, OUTCOME_LABEL, outcomeChipClass } from "@/store/useCaseStore";
import { generateAssessmentXlsx } from "@/lib/exportAssessmentXlsx";

export const Route = createFileRoute("/report")({
  component: ReportPage,
});

const STATUS_LABEL = { pass: "Pass", fail: "Fail", flagged: "Flagged" } as const;

const CHECKER_OPTIONS = [
  "Priya Sharma — Lead Auditor",
  "Rahul Mehta — Senior Checker",
  "Anita Iyer — Lead Auditor",
  "Vikram Rao — Senior Checker",
];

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
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

function SourceTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="ml-2 inline-flex items-center gap-0.5 rounded border border-border bg-muted/40 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
      <FileText className="h-2.5 w-2.5" /> {children}
    </span>
  );
}

function Drawer({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="h-full w-full max-w-md overflow-y-auto bg-card shadow-xl" onClick={(e) => e.stopPropagation()}>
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

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-md border border-border bg-card shadow-xl" onClick={(e) => e.stopPropagation()}>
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

function ReportPage() {
  const meta = useCaseStore((s) => s.meta);
  const updateMeta = useCaseStore((s) => s.updateMeta);
  const findings = useCaseStore((s) => s.findings).filter((f) => !f.dismissed);
  const substances = useCaseStore((s) => s.substances);
  const tox = useCaseStore((s) => s.tox);
  const checklist = useCaseStore((s) => s.checklist);
  const showToast = useCaseStore((s) => s.showToast);
  const outcome = useCaseStore((s) => s.outcome);
  const setOutcome = useCaseStore((s) => s.setOutcome);

  const allItems = checklist.flatMap((s) => s.items);
  const auto = allItems.filter((i) => i.status === "Auto-filled").length;
  const pending = allItems.filter((i) => i.status === "Pending").length;
  const overrides = allItems.filter((i) => i.status === "Override").length;

  const failedTox = tox.filter((t) => toxVerdict(t) === "fail");
  const failingSubs = substances.filter((s) => s.status === "fail");
  const risk = overallRisk(findings);

  const criticalFindings = findings.filter((f) => f.severity === "critical").length;
  const recommendation: "pass" | "fail" | "flagged" =
    failedTox.length === 0 && failingSubs.length === 0 && risk === "low"
      ? "pass"
      : criticalFindings >= 2 && failingSubs.length > 0
        ? "fail"
        : "flagged";
  const recLabel =
    recommendation === "pass"
      ? "Approved"
      : recommendation === "fail"
        ? "Disapproved"
        : "Requires Clarification";

  const defaults = useMemo(
    () => ({
      execSummary: `This report documents the desk audit findings for ${meta.company} against the requirements of ${meta.standard}. The submitted application and supporting Safety Data Sheets were reviewed using the ReputAI automated screening platform, supplemented by auditor verification.`,
      execSummary2: `${
        failingSubs.length > 0
          ? `${failingSubs.length} restricted substance${failingSubs.length > 1 ? "s were" : " was"} identified above declared limits. `
          : ""
      }${
        failedTox.length > 0
          ? `${failedTox.length} toxicological threshold${failedTox.length > 1 ? "s were" : " was"} not met. `
          : ""
      }The application is therefore recommended for ${recLabel.toLowerCase()}.`,
      sdsSection: `${substances.length} substance${substances.length !== 1 ? "s" : ""} declared. ${failingSubs.length} substance${failingSubs.length !== 1 ? "s fail" : " fails"} restricted-list criteria. EU 1907/2006 (REACH) format compliance verified for all submitted SDS documents.`,
      checklistSection: `${allItems.length} checklist items reviewed. ${auto} auto-verified, ${pending} pending applicant input, ${overrides} auditor override${overrides !== 1 ? "s" : ""} recorded.`,
      recReason:
        recommendation === "pass"
          ? "All criteria met — certification recommended."
          : recommendation === "fail"
            ? "Critical non-conformities — certification not recommended."
            : "Conditional approval pending applicant clarifications.",
      recFollowup:
        "The applicant is requested to resolve the non-conformities listed in sections 2–4 above within 30 days of issuance.",
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [meta.company, meta.standard, substances.length, failingSubs.length, failedTox.length, allItems.length, auto, pending, overrides, recommendation, recLabel],
  );

  const [editMode, setEditMode] = useState(false);
  const [text, setText] = useState(defaults);
  const [editReasons, setEditReasons] = useState<Record<string, string>>({});
  const [editedKeys, setEditedKeys] = useState<Set<string>>(new Set());
  const [versions, setVersions] = useState<Array<{ v: string; t: string; by: string; status: string; summary: string }>>([
    { v: "v1.0", t: "2026-04-30 09:12", by: "ReputAI v2.4.1 + Maker", status: "Draft", summary: "Auto-generated initial draft" },
  ]);

  // drawers/modals
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showAuditTrail, setShowAuditTrail] = useState(false);
  const [exportModal, setExportModal] = useState<null | "PDF" | "Word" | "Excel">(null);
  const [sendModal, setSendModal] = useState(false);
  const [blockedSendOpen, setBlockedSendOpen] = useState(false);
  const [assignCheckerOpen, setAssignCheckerOpen] = useState(false);
  const [recLogicOpen, setRecLogicOpen] = useState(false);
  const [evidenceFor, setEvidenceFor] = useState<string | null>(null);
  const [criticalAck, setCriticalAck] = useState(false);
  const [recReviewed, setRecReviewed] = useState(false);
  const [reviewer, setReviewer] = useState("");
  const [reviewerRole, setReviewerRole] = useState<"Checker" | "Lead Auditor">("Checker");
  const [reviewDue, setReviewDue] = useState("");
  const [sendStatus, setSendStatus] = useState<"Not sent" | "Sent" | "Returned" | "Approved">("Not sent");

  // LoA state
  const [loaValidity, setLoaValidity] = useState<"1y" | "3y">("1y");
  const [loaComments, setLoaComments] = useState(
    "Approval is conditional on continued conformance with GOTS Scope 4 v8.0. Annual surveillance applies.",
  );
  const [loaVersions, setLoaVersions] = useState<
    Array<{ v: string; t: string; by: string; regNo: string; issueDate: string; expiryDate: string; validity: "1y" | "3y" }>
  >([]);
  const [showLoa, setShowLoa] = useState(false);

  const lastEdit = editedKeys.size > 0 ? `Maker · ${new Date().toLocaleString()}` : "Not edited yet";
  const currentVersion = versions[versions.length - 1];
  const reportStatus = currentVersion.status;

  const trackEdit = (key: string, val: string, original: string) => {
    setText((t) => ({ ...t, [key]: val }));
    if (val !== original) {
      setEditedKeys((s) => new Set(s).add(key));
    }
  };

  const editsHaveReasons =
    editedKeys.size === 0 || Array.from(editedKeys).every((k) => editReasons[k]?.trim());

  const saveEdits = () => {
    const missingReasons = Array.from(editedKeys).filter((k) => !editReasons[k]?.trim());
    if (missingReasons.length > 0) {
      showToast(`Add edit reason for ${missingReasons.length} edited section(s)`, "error");
      return;
    }
    if (editedKeys.size > 0) {
      const next = `v${(versions.length + 1).toFixed(1)}`;
      setVersions((vs) => [
        ...vs,
        {
          v: next,
          t: new Date().toLocaleString(),
          by: "Maker · Amol",
          status: "Draft",
          summary: `Edited ${editedKeys.size} section(s): ${Array.from(editedKeys).join(", ")}`,
        },
      ]);
      showToast(`Saved as new version ${next} — logged in audit trail`, "success");
    } else {
      showToast("No changes to save", "info");
    }
    setEditMode(false);
  };

  // Send-for-review readiness
  const sendBlockers: { key: string; label: string; ok: boolean; action?: () => void; actionLabel?: string }[] = [
    { key: "checker", label: "Checker assigned", ok: !!reviewer.trim(), action: () => setAssignCheckerOpen(true), actionLabel: "Assign Checker" },
    { key: "critical", label: "Critical findings acknowledged", ok: criticalAck, action: () => setCriticalAck(true), actionLabel: "Acknowledge" },
    { key: "rec", label: "Recommendation logic reviewed", ok: recReviewed, action: () => { setRecLogicOpen(true); setRecReviewed(true); }, actionLabel: "Review now" },
    { key: "edits", label: "Edited sections include reason", ok: editsHaveReasons, action: () => setEditMode(true), actionLabel: "Open editor" },
    { key: "version", label: "Report version saved", ok: versions.length >= 1, action: () => {}, actionLabel: "" },
  ];
  const unmetSend = sendBlockers.filter((b) => !b.ok);
  const sendReady = unmetSend.length === 0;

  // Bottom proceed lock — additionally requires the report has been sent
  const proceedBlockers: { key: string; label: string; ok: boolean }[] = [
    ...sendBlockers.map((b) => ({ key: b.key, label: b.label, ok: b.ok })),
    { key: "sent", label: "Report sent for Checker review", ok: sendStatus === "Sent" || sendStatus === "Approved" },
    { key: "draft", label: "Report status moved past Draft", ok: reportStatus !== "Draft" || sendStatus === "Sent" || sendStatus === "Approved" },
  ];
  const unmetProceed = proceedBlockers.filter((b) => !b.ok);
  const proceedLocked = unmetProceed.length > 0;

  const sectionsTotal = 6;
  const sectionsComplete =
    4 +
    (pending === 0 ? 1 : 0) +
    (recReviewed ? 1 : 0);

  const handleSendClick = () => {
    if (!sendReady) {
      setBlockedSendOpen(true);
      return;
    }
    setSendModal(true);
  };

  const handleAssignChecker = (name: string, role: "Checker" | "Lead Auditor", due: string) => {
    setReviewer(name);
    setReviewerRole(role);
    setReviewDue(due);
    setAssignCheckerOpen(false);
    showToast(`${role} assigned: ${name} — logged in audit trail`, "success");
  };

  // ----- LoA helpers -----
  const GOTS_V8_END = new Date("2028-02-29");
  const computeExpiry = (issue: Date, validity: "1y" | "3y"): Date => {
    if (validity === "1y") {
      const d = new Date(issue);
      d.setDate(d.getDate() + 365);
      return d;
    }
    const threeY = new Date(issue);
    threeY.setFullYear(threeY.getFullYear() + 3);
    return threeY < GOTS_V8_END ? threeY : GOTS_V8_END;
  };

  const generateLoa = () => {
    if (outcome.status !== "approved") {
      showToast("Generate LoA only available when recommendation is Approved", "error");
      return;
    }
    const issue = new Date();
    const expiry = computeExpiry(issue, loaValidity);
    const seq = (loaVersions.length + 1).toString().padStart(5, "0");
    const regNo = `CU-GOTS-S4-LOA-${issue.getFullYear()}-${seq}`;
    const next = {
      v: `LoA v${loaVersions.length + 1}.0`,
      t: issue.toLocaleString(),
      by: `Maker · ${meta.auditor || "Auditor"}`,
      regNo,
      issueDate: issue.toISOString().slice(0, 10),
      expiryDate: expiry.toISOString().slice(0, 10),
      validity: loaValidity,
    };
    setLoaVersions((vs) => [...vs, next]);

    void import("jspdf").then(({ jsPDF }) => {
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const W = doc.internal.pageSize.getWidth();
      const M = 56;
      let y = M;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.text("Letter of Approval", W / 2, y, { align: "center" });
      y += 22;
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text("CU Inspections & Certifications India Pvt Ltd", W / 2, y, { align: "center" });
      y += 14;
      doc.text("GOTS Scope 4 v8.0 — Chemical Inputs Approval", W / 2, y, { align: "center" });
      y += 24;
      doc.setDrawColor(180);
      doc.line(M, y, W - M, y);
      y += 18;

      const row = (label: string, value: string) => {
        doc.setFont("helvetica", "bold");
        doc.text(label, M, y);
        doc.setFont("helvetica", "normal");
        const wrapped = doc.splitTextToSize(value, W - M - 200);
        doc.text(wrapped, M + 180, y);
        y += 14 * Math.max(1, wrapped.length);
      };

      row("LoA Registration No.", regNo);
      row("Case ID", meta.caseId);
      row("Issue Date", next.issueDate);
      row("Expiry Date", next.expiryDate);
      row("Validity", loaValidity === "1y" ? "1 Year" : "3 Years or end of GOTS v8.0 (whichever earlier)");
      y += 6;
      doc.line(M, y, W - M, y);
      y += 18;

      doc.setFont("helvetica", "bold");
      doc.text("Applicant", M, y);
      y += 14;
      doc.setFont("helvetica", "normal");
      row("Company", meta.company);
      row("Legal Reg. No.", "U24299MH2008PTC180123 (per application)");
      row("Address", "Plot 14, MIDC Industrial Area, Pune, Maharashtra 411019, India");
      y += 6;
      doc.line(M, y, W - M, y);
      y += 18;

      doc.setFont("helvetica", "bold");
      doc.text("Approved Products", M, y);
      y += 14;
      doc.setFont("helvetica", "normal");
      const products = [
        { code: "ABC-1", use: "Pre-treatment auxiliary — wet processing" },
        { code: "ABC-2", use: "Dyeing auxiliary — leveling agent" },
        { code: "ABC-3", use: "Finishing auxiliary — softener" },
        { code: "ABC-4", use: "Washing auxiliary — soaping agent" },
      ];
      products.forEach((p) => row(p.code, p.use));
      y += 6;
      doc.line(M, y, W - M, y);
      y += 18;

      doc.setFont("helvetica", "bold");
      doc.text("Comments in LoA", M, y);
      y += 14;
      doc.setFont("helvetica", "normal");
      const cw = doc.splitTextToSize(loaComments, W - 2 * M);
      doc.text(cw, M, y);
      y += 14 * cw.length + 18;

      doc.line(M, y, W - M, y);
      y += 28;
      doc.setFont("helvetica", "bold");
      doc.text("Approving Certification Body:", M, y);
      doc.setFont("helvetica", "normal");
      doc.text("CU Inspections & Certifications India Pvt Ltd", M + 200, y);
      y += 28;
      doc.setFont("helvetica", "bold");
      doc.text("Auditor:", M, y);
      doc.setFont("helvetica", "normal");
      doc.text(meta.auditor || "—", M + 200, y);
      y += 28;
      doc.setFont("helvetica", "italic");
      doc.setTextColor(120);
      doc.text("[ Signature placeholder ]", M, y);
      doc.setTextColor(0);
      y += 30;
      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text(`Generated by ReputAI · ${next.t} · ${next.v}`, M, y);

      doc.save(`${regNo}.pdf`);
    });

    showToast(`Letter of Approval generated · ${regNo}`, "success");
  };

  return (
    <div className="space-y-4">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <MiniBadge tone={reportStatus === "Approved" || reportStatus === "Final" ? "success" : "warning"}>
            Status: {reportStatus}
          </MiniBadge>
          <MiniBadge tone="info">Version: {currentVersion.v}</MiniBadge>
          <MiniBadge tone="muted">Generated by: {currentVersion.by}</MiniBadge>
          <Tip label={`Generated: ${currentVersion.t} · Rule set v2026.04 · Model ReputAI v2.4.1`}>
            <span className="text-[10px] text-muted-foreground inline-flex items-center gap-1">
              <Info className="h-3 w-3" /> {currentVersion.t}
            </span>
          </Tip>
          <span className="text-[10px] text-muted-foreground">Last edited: {lastEdit}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowVersionHistory(true)}
            className="inline-flex items-center gap-1 rounded border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
          >
            <History className="h-3.5 w-3.5" /> Version history
          </button>
          {editMode ? (
            <button
              onClick={saveEdits}
              className="inline-flex items-center gap-1.5 rounded bg-success px-3 py-1.5 text-xs font-semibold text-success-foreground hover:opacity-90"
            >
              <Save className="h-3.5 w-3.5" /> Save edits
            </button>
          ) : (
            <Tip
              label={
                sendStatus === "Sent" || sendStatus === "Approved"
                  ? "Report already sent. Editing now creates a revised version."
                  : "Editable while Draft. Edits are tracked and saved in version history."
              }
            >
              <button
                onClick={() => setEditMode(true)}
                className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent"
              >
                <Pencil className="h-3.5 w-3.5" />
                {sendStatus === "Sent" || sendStatus === "Approved" ? "Create revised version" : "Edit Report"}
              </button>
            </Tip>
          )}
          <Tip label="Exports are watermarked and logged in the report audit trail.">
            <button
              onClick={() => setExportModal("PDF")}
              className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent"
            >
              <Download className="h-3.5 w-3.5" /> Export PDF
            </button>
          </Tip>
          <Tip label="Exports are watermarked and logged in the report audit trail.">
            <button
              onClick={() => setExportModal("Word")}
              className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent"
            >
              <FileText className="h-3.5 w-3.5" /> Export Word
            </button>
          </Tip>
          <Tip label="Exports are watermarked and logged in the report audit trail.">
            <button
              onClick={() => setExportModal("Excel")}
              className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
            </button>
          </Tip>
          <Tip
            label={
              outcome.status === "approved"
                ? "Generate the Letter of Approval as a downloadable PDF (version-controlled)."
                : "Available only when the recommendation is Approved."
            }
          >
            <button
              onClick={() => setShowLoa(true)}
              disabled={outcome.status !== "approved"}
              className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold ${
                outcome.status === "approved"
                  ? "border-success/50 bg-success/10 text-success hover:opacity-90"
                  : "cursor-not-allowed border-border bg-muted text-muted-foreground"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Generate LoA
            </button>
          </Tip>
          <button
            onClick={() => setAssignCheckerOpen(true)}
            className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium ${
              reviewer
                ? "border-success/40 bg-success/10 text-success hover:opacity-90"
                : "border-warning/40 bg-warning/10 text-foreground hover:bg-warning/20"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            {reviewer ? `Checker: ${reviewer.split(" — ")[0]}` : "Assign Checker"}
          </button>
          <Tip
            label={
              sendReady
                ? "Send the current report version to the assigned Checker for review."
                : "Assign a Checker and complete required report acknowledgements before sending for review."
            }
          >
            <button
              onClick={handleSendClick}
              disabled={!sendReady}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold ${
                sendReady
                  ? "bg-primary text-primary-foreground hover:opacity-90"
                  : "cursor-not-allowed bg-muted text-muted-foreground"
              }`}
            >
              {sendReady ? <Send className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              Send to Auditor for Review
            </button>
          </Tip>
        </div>
      </div>

      {/* Review workflow strip */}
      <div className="rounded-md border border-border bg-card px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Review Workflow</span>
            <MiniBadge tone="info">Role: Maker</MiniBadge>
            <MiniBadge tone="warning">Status: Draft report</MiniBadge>
            <MiniBadge tone="muted">Next: Checker review</MiniBadge>
            <MiniBadge tone={reviewer ? "success" : "warning"}>
              Assigned {reviewerRole.toLowerCase()}: {reviewer ? reviewer.split(" — ")[0] : "Not assigned"}
            </MiniBadge>
            {reviewDue && <MiniBadge tone="muted">Due: {reviewDue}</MiniBadge>}
            <MiniBadge
              tone={
                sendStatus === "Approved"
                  ? "success"
                  : sendStatus === "Sent"
                    ? "info"
                    : sendStatus === "Returned"
                      ? "destructive"
                      : "warning"
              }
            >
              Send: {sendStatus}
            </MiniBadge>
            {(failingSubs.length > 0 || failedTox.length > 0) && (
              <MiniBadge tone="destructive">Critical issues unresolved</MiniBadge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {!reviewer && (
              <button
                onClick={() => setAssignCheckerOpen(true)}
                className="inline-flex items-center gap-1 rounded border border-warning/40 bg-warning/10 px-2 py-1 font-medium text-foreground hover:bg-warning/20"
              >
                <UserPlus className="h-3 w-3" /> Assign Checker
              </button>
            )}
            <span className="text-muted-foreground">SLA:</span>
            <MiniBadge tone="warning">At risk · 2d remaining</MiniBadge>
            <MiniBadge tone="muted">Cycle: 1</MiniBadge>
            <MiniBadge tone="destructive">High-risk case</MiniBadge>
            <button
              onClick={() => setShowAuditTrail(true)}
              className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 hover:bg-accent"
            >
              <History className="h-3 w-3" /> View report audit trail
            </button>
          </div>
        </div>

        {/* Section readiness summary */}
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border/60 pt-2 text-[11px]">
          <span className="font-semibold uppercase tracking-wide text-muted-foreground">Section readiness</span>
          <MiniBadge tone={sectionsComplete >= sectionsTotal ? "success" : "warning"}>
            {sectionsComplete} / {sectionsTotal} complete
          </MiniBadge>
          {pending > 0 && <MiniBadge tone="warning">Pending confirmation: Checklist Summary</MiniBadge>}
          <MiniBadge tone="warning">Draft section: Recommendation</MiniBadge>
          {(failingSubs.length > 0 || failedTox.length > 0) && (
            <MiniBadge tone="destructive">Critical findings unresolved: Yes</MiniBadge>
          )}
          <MiniBadge tone={sendReady ? "success" : "warning"}>
            Report readiness: {sendReady ? "Ready to send" : "Not ready"}
          </MiniBadge>
        </div>
      </div>

      <article className="mx-auto max-w-4xl rounded-md border border-border bg-card p-10 shadow-sm">
        <header className="border-b-2 border-foreground/80 pb-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Certification Assessment Report
              </div>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                {meta.standard} Desk Audit — {meta.company}
              </h1>
            </div>
            <div className="text-right text-xs text-muted-foreground">
              <div>
                Document №<span className="font-mono text-foreground"> RPT-{meta.caseId.split("-").pop()}-A</span>
              </div>
              <div>Issued {meta.assessmentDate}</div>
              <div className="mt-1 flex flex-wrap justify-end gap-1">
                <MiniBadge tone="warning">{reportStatus}</MiniBadge>
                <MiniBadge tone="info">{currentVersion.v}</MiniBadge>
              </div>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-x-8 gap-y-1 text-sm md:grid-cols-3">
            <Field label="Case ID" value={meta.caseId} mono />
            <Field label="Company" value={meta.company} />
            <Field label="Product" value={meta.product} />
            <Field label="Standard" value={meta.standard} />
            <EditableField
              label="Assessment Date"
              value={meta.assessmentDate}
              editing={editMode}
              type="date"
              onChange={(v) => updateMeta({ assessmentDate: v })}
            />
            <EditableField
              label="Lead Auditor"
              value={meta.auditor}
              editing={editMode}
              onChange={(v) => updateMeta({ auditor: v })}
            />
          </dl>
        </header>

        <Section title="1. Executive Summary" status="Complete">
          <EditableParagraph
            editing={editMode}
            value={text.execSummary}
            original={defaults.execSummary}
            edited={editedKeys.has("execSummary")}
            reason={editReasons["execSummary"] ?? ""}
            onReason={(r) => setEditReasons((s) => ({ ...s, execSummary: r }))}
            onChange={(v) => trackEdit("execSummary", v, defaults.execSummary)}
          />
          <div className="mt-2">
            <EditableParagraph
              editing={editMode}
              value={text.execSummary2}
              original={defaults.execSummary2}
              edited={editedKeys.has("execSummary2")}
              reason={editReasons["execSummary2"] ?? ""}
              onReason={(r) => setEditReasons((s) => ({ ...s, execSummary2: r }))}
              onChange={(v) => trackEdit("execSummary2", v, defaults.execSummary2)}
            />
          </div>
        </Section>

        <Section title="2. Application Review Findings" status="Complete">
          {findings.length === 0 ? (
            <p className="text-muted-foreground">No findings recorded.</p>
          ) : (
            <ul className="ml-5 list-disc space-y-1.5">
              {findings.map((f) => (
                <li key={f.id}>
                  <SeverityBadge variant={f.severity}>{f.severity}</SeverityBadge> {f.title}
                  <SourceTag>Application Review</SourceTag>
                  {f.severity === "critical" && (
                    <button
                      onClick={() => setEvidenceFor(`finding:${f.id}:${f.title}`)}
                      className="ml-2 inline-flex items-center gap-0.5 text-[10px] text-primary hover:underline"
                    >
                      <ExternalLink className="h-2.5 w-2.5" /> View evidence
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="3. SDS Assessment Summary" status="Complete">
          <EditableParagraph
            editing={editMode}
            value={text.sdsSection}
            original={defaults.sdsSection}
            edited={editedKeys.has("sdsSection")}
            reason={editReasons["sdsSection"] ?? ""}
            onReason={(r) => setEditReasons((s) => ({ ...s, sdsSection: r }))}
            onChange={(v) => trackEdit("sdsSection", v, defaults.sdsSection)}
          />
          {substances.length > 0 && (
            <table className="mt-3 w-full border border-border text-sm">
              <thead className="bg-muted text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="border-b border-border px-3 py-2">Substance</th>
                  <th className="border-b border-border px-3 py-2">CAS</th>
                  <th className="border-b border-border px-3 py-2">Status</th>
                  <th className="border-b border-border px-3 py-2">Source</th>
                </tr>
              </thead>
              <tbody>
                {substances.map((s) => (
                  <tr key={s.id}>
                    <td className="border-b border-border px-3 py-2">{s.name}</td>
                    <td className="border-b border-border px-3 py-2 font-mono text-xs">{s.cas}</td>
                    <td className="border-b border-border px-3 py-2">
                      <SeverityBadge variant={s.status}>{STATUS_LABEL[s.status]}</SeverityBadge>
                      {s.status === "fail" && (
                        <button
                          onClick={() => setEvidenceFor(`substance:${s.id}:${s.name}`)}
                          className="ml-2 text-[10px] text-primary hover:underline"
                        >
                          View evidence
                        </button>
                      )}
                    </td>
                    <td className="border-b border-border px-3 py-2 text-[10px] text-muted-foreground">
                      SDS Substance Inventory
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>

        <Section title="4. Calculation Results" status="Complete">
          <ul className="ml-5 list-disc space-y-1.5">
            {tox.map((t) => {
              const v = toxVerdict(t);
              return (
                <li key={t.id}>
                  {t.name}: <span className="font-mono">{t.value.toLocaleString()} {t.unit}</span> — threshold{" "}
                  {t.comparator} {t.threshold.toLocaleString()} —{" "}
                  <SeverityBadge variant={v}>{v === "pass" ? "Pass" : "Fail"}</SeverityBadge>
                  <SourceTag>Calculation Engine</SourceTag>
                  {v === "fail" && (
                    <button
                      onClick={() => setEvidenceFor(`tox:${t.id}:${t.name}`)}
                      className="ml-2 text-[10px] text-primary hover:underline"
                    >
                      View evidence
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>

        <Section title="5. Checklist Summary" status={pending > 0 ? "Pending auditor confirmation" : "Complete"}>
          <EditableParagraph
            editing={editMode}
            value={text.checklistSection}
            original={defaults.checklistSection}
            edited={editedKeys.has("checklistSection")}
            reason={editReasons["checklistSection"] ?? ""}
            onReason={(r) => setEditReasons((s) => ({ ...s, checklistSection: r }))}
            onChange={(v) => trackEdit("checklistSection", v, defaults.checklistSection)}
          />
          <div className="mt-2 flex flex-wrap gap-2 text-[10px] text-muted-foreground">
            <SourceTag>Desk Audit Checklist</SourceTag>
            <SourceTag>Checklist Override Log</SourceTag>
          </div>
        </Section>

        <Section title="6. Recommendation" status={outcome.status === "approved" ? "Final" : "Draft"}>
          {outcome.status === "approved" && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-md border border-success/40 bg-success/10 p-4">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-6 w-6 text-success" />
                <div>
                  <div className="text-base font-bold uppercase tracking-wider text-success">Approved</div>
                  <div className="text-[11px] text-muted-foreground">Letter of Approval can be generated and issued to the applicant.</div>
                </div>
              </div>
              <span className="rounded border border-success/40 bg-card px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-success">
                Decision recorded · {new Date(outcome.decidedAt ?? Date.now()).toLocaleDateString()}
              </span>
            </div>
          )}
          <div
            className={`rounded-md border p-4 ${
              outcome.status === "approved"
                ? "border-success/40 bg-success/5"
                : recommendation === "pass"
                  ? "border-success/40 bg-success/10"
                  : recommendation === "fail"
                    ? "border-destructive/40 bg-destructive/10"
                    : "border-warning/40 bg-warning/10"
            }`}
          >
            <div className="flex items-center gap-3">
              <SeverityBadge variant={outcome.status === "approved" ? "pass" : recommendation} className="text-sm">
                {outcome.status === "approved" ? "Approved" : recLabel}
              </SeverityBadge>
              <div className="flex-1 text-sm font-medium">
                <EditableParagraph
                  editing={editMode}
                  value={text.recReason}
                  original={defaults.recReason}
                  edited={editedKeys.has("recReason")}
                  reason={editReasons["recReason"] ?? ""}
                  onReason={(r) => setEditReasons((s) => ({ ...s, recReason: r }))}
                  onChange={(v) => trackEdit("recReason", v, defaults.recReason)}
                />
              </div>
            </div>
            {recommendation !== "pass" && outcome.status !== "approved" && (
              <div className="mt-2 text-sm text-muted-foreground">
                <EditableParagraph
                  editing={editMode}
                  value={text.recFollowup}
                  original={defaults.recFollowup}
                  edited={editedKeys.has("recFollowup")}
                  reason={editReasons["recFollowup"] ?? ""}
                  onReason={(r) => setEditReasons((s) => ({ ...s, recFollowup: r }))}
                  onChange={(v) => trackEdit("recFollowup", v, defaults.recFollowup)}
                />
              </div>
            )}
            <div className="mt-3 border-t border-border/50 pt-2">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Outcome state
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(["approved", "disapproved", "hold", "withdrawn", "clarify"] as CaseOutcome[]).map((s) => {
                  const active = outcome.status === s;
                  return (
                    <button
                      key={s}
                      onClick={() => {
                        if (s === "hold" || s === "withdrawn") {
                          const reason = window.prompt(
                            s === "hold"
                              ? "Hold reason / missing documents:"
                              : "Withdrawal reason (required):",
                            outcome.reason ?? "",
                          );
                          if (!reason || !reason.trim()) {
                            showToast("Reason is required", "error");
                            return;
                          }
                          setOutcome({
                            status: s,
                            reason,
                            holdDays: s === "hold" ? (outcome.holdDays ?? 30) : undefined,
                            holdStartedAt: s === "hold" ? new Date().toISOString() : undefined,
                            decidedAt: new Date().toISOString(),
                            decidedBy: "Maker",
                          });
                        } else {
                          setOutcome({
                            status: s,
                            decidedAt: new Date().toISOString(),
                            decidedBy: "Maker",
                          });
                        }
                        showToast(`Recommendation set to ${OUTCOME_LABEL[s]}`, "success");
                      }}
                      className={`rounded border px-2 py-1 text-[11px] font-semibold transition ${
                        active
                          ? outcomeChipClass(s) + " ring-1 ring-offset-1 ring-foreground/20"
                          : "border-border bg-card text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {OUTCOME_LABEL[s]}
                    </button>
                  );
                })}
              </div>
              {outcome.reason && (outcome.status === "hold" || outcome.status === "withdrawn") && (
                <div className="mt-2 text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground">Reason: </span>{outcome.reason}
                  {outcome.status === "hold" && outcome.holdDays ? ` · ${outcome.holdDays}-day hold window` : ""}
                </div>
              )}
            </div>

            <div className="mt-3 border-t border-border/50 pt-2">
              <button
                onClick={() => {
                  setRecLogicOpen((v) => !v);
                  if (!recLogicOpen) setRecReviewed(true);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
              >
                {recLogicOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                View recommendation logic {recReviewed && <MiniBadge tone="success">Reviewed</MiniBadge>}
              </button>
              {recLogicOpen && (
                <div className="mt-2 rounded border border-border bg-background px-3 py-2 text-[11px] leading-relaxed">
                  <div>• Critical application issues: {criticalFindings}</div>
                  <div>• Restricted substances detected: {failingSubs.length}</div>
                  <div>• Toxicological thresholds failed: {failedTox.length}</div>
                  <div>• Checklist pending items: {pending}</div>
                  <div>• Auditor overrides: {overrides}</div>
                  <div>• Historical verification required: Yes</div>
                  <div className="pt-1 font-medium">
                    Decision rule: Critical NCs + restricted chemical input → certification not recommended.
                  </div>
                  <div>Required applicant action: Resolve NCs within 30 days.</div>
                </div>
              )}
            </div>
          </div>
        </Section>

        <footer className="mt-10 border-t border-border pt-4 text-[11px] text-muted-foreground">
          <div>Prepared by ReputAI v2.4.1 · Confidential — for certification body internal use only.</div>
          <div className="mt-1 grid gap-1 md:grid-cols-2">
            <span>• Confidentiality: Internal certification body use only</span>
            <span>• Data retention: As per certification record policy</span>
            <span>• Access: Role-based</span>
            <span>• Export activity: Logged in audit trail</span>
          </div>
        </footer>
      </article>

      {/* Report Finalization Readiness */}
      <div className="rounded-md border border-border bg-muted/30 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Report Finalization Readiness
            </span>
            <MiniBadge tone={sendReady ? "success" : "destructive"}>
              {unmetSend.length} blocker{unmetSend.length === 1 ? "" : "s"}
            </MiniBadge>
            <MiniBadge tone={sendStatus === "Approved" ? "success" : sendStatus === "Sent" ? "info" : "warning"}>
              Send: {sendStatus}
            </MiniBadge>
          </div>
          <div className="text-[11px] text-muted-foreground">
            This section gates Send-for-review and bottom Confirm.
          </div>
        </div>

        {!sendReady && (
          <div className="mt-2 rounded border border-destructive/30 bg-destructive/10 px-3 py-2 text-[11px] text-destructive">
            Finalization blocked because {unmetSend.map((b) => b.label.toLowerCase()).join(", ")}.
          </div>
        )}

        <div className="mt-2 grid gap-1.5 text-[11px] md:grid-cols-2">
          <ReadinessFixRow ok={!!reviewer.trim()} label="Checker assigned" actionLabel="Assign Checker" onAction={() => setAssignCheckerOpen(true)} />
          <ReadinessFixRow ok={criticalAck} label="Critical findings acknowledged" actionLabel="Acknowledge" onAction={() => setCriticalAck(true)} />
          <ReadinessFixRow ok={recReviewed} label="Recommendation logic reviewed" actionLabel="Review now" onAction={() => { setRecLogicOpen(true); setRecReviewed(true); }} />
          <ReadinessFixRow ok={true} label="Report version saved" />
          <ReadinessFixRow ok={editsHaveReasons} label="Edited sections include reason" actionLabel={editedKeys.size > 0 ? "Open editor" : undefined} onAction={editedKeys.size > 0 ? () => setEditMode(true) : undefined} />
          <ReadinessFixRow ok={!!reviewer.trim()} label="Reviewer / auditor selected" actionLabel="Select reviewer" onAction={() => setAssignCheckerOpen(true)} />
          <ReadinessFixRow ok={sendStatus === "Sent" || sendStatus === "Approved"} label="Report sent for review" actionLabel="Send for review" onAction={handleSendClick} />
          <ReadinessFixRow ok={sendStatus === "Approved"} label="Checker approval" />
        </div>
      </div>

      {/* Workflow status strip above bottom bar */}
      <div className="rounded-md border border-border bg-card px-4 py-2.5 text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold uppercase tracking-wide text-muted-foreground">Workflow status</span>
            <MiniBadge tone={proceedLocked ? "warning" : "success"}>
              {reportStatus} — {proceedLocked ? "Not ready to proceed" : "Ready"}
            </MiniBadge>
            <MiniBadge tone="info">Current role: Maker</MiniBadge>
            <MiniBadge tone="muted">Required next: {!reviewer ? "Assign Checker" : sendStatus === "Not sent" ? "Send for review" : "Await Checker approval"}</MiniBadge>
            <MiniBadge tone={sendStatus === "Approved" ? "success" : "warning"}>Review: {sendStatus}</MiniBadge>
            <MiniBadge tone={sendStatus === "Approved" ? "success" : "muted"}>Finalization: {sendStatus === "Approved" ? "Unlocked" : "Locked"}</MiniBadge>
            <MiniBadge tone="muted">Next step: Locked until Checker approval</MiniBadge>
          </div>
        </div>
        <div className="mt-1 text-muted-foreground">
          Report cannot be confirmed or progressed until a Checker is assigned, governance items are completed, and the report is sent for review.
        </div>
      </div>

      <StepConfirmBar
        step="report"
        secondary
        lockConfirm={proceedLocked}
        lockConfirmTooltip="Confirm is locked until the report is sent for review and required governance checks are completed."
        lockNextTooltip="Next step unlocks after Checker approval."
      />

      {/* Version history drawer */}
      {showVersionHistory && (
        <Drawer title="Report version history" onClose={() => setShowVersionHistory(false)}>
          <ul className="space-y-2 text-[11px]">
            {versions.map((v) => (
              <li key={v.v} className="rounded border border-border bg-background p-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">{v.v}</span>
                  <MiniBadge tone={v.status === "Approved" ? "success" : "warning"}>{v.status}</MiniBadge>
                </div>
                <div className="text-muted-foreground">{v.t} · {v.by}</div>
                <div className="mt-1 text-foreground">{v.summary}</div>
                <div className="mt-1 flex gap-2">
                  <button className="text-primary hover:underline">Compare</button>
                  <button className="text-primary hover:underline">Restore</button>
                </div>
              </li>
            ))}
          </ul>
        </Drawer>
      )}

      {/* Audit trail drawer */}
      {showAuditTrail && (
        <Drawer title="Report audit trail" onClose={() => setShowAuditTrail(false)}>
          <ul className="space-y-2 text-[11px]">
            <TrailRow t="09:12" who="ReputAI v2.4.1" what="Report generated" />
            <TrailRow t="09:14" who="Maker · Amol" what="Opened for review" />
            {reviewer && <TrailRow t="—" who="Maker · Amol" what={`Assigned ${reviewerRole}: ${reviewer}`} />}
            {criticalAck && <TrailRow t="—" who="Maker · Amol" what="Acknowledged critical findings" />}
            {recReviewed && <TrailRow t="—" who="Maker · Amol" what="Reviewed recommendation logic" />}
            {Array.from(editedKeys).map((k) => (
              <TrailRow key={k} t="—" who="Maker · Amol" what={`Edited section: ${k}`} />
            ))}
            {versions.slice(1).map((v) => (
              <TrailRow key={v.v} t={v.t} who={v.by} what={`Saved ${v.v}: ${v.summary}`} />
            ))}
            {sendStatus !== "Not sent" && (
              <TrailRow t="—" who="Maker · Amol" what={`Report sent for review → ${reviewer}`} />
            )}
            {sendStatus !== "Approved" && <TrailRow t="—" who="Pending" what="Checker approval" />}
            <TrailRow t="—" who="Pending" what="Finalization timestamp" />
          </ul>
        </Drawer>
      )}

      {/* Evidence drawer */}
      {evidenceFor && (
        <Drawer title="Evidence" onClose={() => setEvidenceFor(null)}>
          <div className="space-y-2 text-[11px] text-foreground">
            <div><strong>Finding:</strong> {evidenceFor.split(":").slice(2).join(":")}</div>
            <div>• Source document: SDS Product Example v1.0.pdf</div>
            <div>• Section reference: Composition / Hazard Information</div>
            <div>• AI extraction confidence: 96%</div>
            <div>• Auditor note: Manual override applied (Maker)</div>
            <div>• Related checklist item: ZDHC MRSL conformance</div>
            <div>• Current status: <MiniBadge tone="destructive">Override / substitution required</MiniBadge></div>
          </div>
        </Drawer>
      )}

      {/* Assign Checker modal */}
      {assignCheckerOpen && (
        <AssignCheckerModal
          current={reviewer}
          currentRole={reviewerRole}
          currentDue={reviewDue}
          onClose={() => setAssignCheckerOpen(false)}
          onAssign={handleAssignChecker}
        />
      )}

      {/* Blocked Send modal */}
      {blockedSendOpen && (
        <Modal title="Send for review blocked" onClose={() => setBlockedSendOpen(false)}>
          <div className="space-y-3 text-[12px]">
            <div className="rounded border border-destructive/40 bg-destructive/10 px-3 py-2 text-destructive">
              This report cannot be sent yet because required governance items are incomplete.
            </div>
            <ul className="space-y-1">
              {unmetSend.map((b) => (
                <li key={b.key} className="flex items-center justify-between rounded border border-border bg-background px-2 py-1.5">
                  <span className="flex items-center gap-2">
                    <Circle className="h-3 w-3 text-warning" /> {b.label}
                  </span>
                  {b.action && b.actionLabel && (
                    <button
                      onClick={() => { b.action!(); setBlockedSendOpen(false); }}
                      className="rounded border border-border bg-background px-2 py-0.5 text-[11px] hover:bg-accent"
                    >
                      {b.actionLabel}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <div className="text-[11px] text-muted-foreground">Report status is still <strong>Draft</strong>.</div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setBlockedSendOpen(false)} className="rounded border border-border bg-background px-3 py-1.5 text-xs hover:bg-accent">
                Review governance items
              </button>
              <button
                onClick={() => { setBlockedSendOpen(false); setAssignCheckerOpen(true); }}
                className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                Assign Checker
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Export modal */}
      {exportModal && (
        <ExportModal
          format={exportModal}
          version={currentVersion.v}
          status={reportStatus}
          onClose={() => setExportModal(null)}
          onConfirm={(opts) => {
            if (exportModal === "Excel") {
              try {
                generateAssessmentXlsx({ meta, substances, tox, outcome });
                showToast(
                  `Excel exported using template "044 Assessment sheet for GOTS v8.0 scope4.xlsx" (${opts.watermark}) — logged in audit trail`,
                  "success",
                );
              } catch (e) {
                showToast(`Excel export failed: ${(e as Error).message}`, "error");
              }
            } else {
              showToast(
                `${exportModal} ${reportStatus === "Approved" ? "final" : "draft"} copy exported (${opts.watermark}) — logged in audit trail`,
                "success",
              );
            }
            setExportModal(null);
          }}
        />
      )}

      {/* Send modal */}
      {sendModal && (
        <Modal title="Send report for review" onClose={() => setSendModal(false)}>
          <div className="space-y-3 text-[12px]">
            <div className="grid gap-1 rounded border border-border bg-muted/20 p-2">
              <div>Assigned {reviewerRole.toLowerCase()}: <strong>{reviewer || "—"}</strong></div>
              <div>Report version: <strong>{currentVersion.v}</strong></div>
              <div>Report status: <MiniBadge tone="warning">{reportStatus}</MiniBadge></div>
              <div>Critical findings: <strong>{criticalFindings}</strong> · Failed tox: <strong>{failedTox.length}</strong></div>
              <div>Pending sections: <strong>{pending > 0 ? "Checklist Summary" : "None"}</strong></div>
              <div>Attachments: SDS, Calculation report, Checklist export</div>
            </div>
            <label className="block">
              Optional note to reviewer
              <textarea rows={2} className="mt-1 w-full rounded border border-border bg-background px-2 py-1 text-xs" />
            </label>
            {(failingSubs.length > 0 || failedTox.length > 0) && (
              <div className="rounded border border-warning/40 bg-warning/10 px-3 py-2 text-[11px]">
                ⚠ This report contains unresolved critical non-conformities. It can be sent for review, but cannot be finalized until reviewed by the Checker.
              </div>
            )}
            <div className="text-[11px] text-muted-foreground">This action will be logged in the report audit trail.</div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setSendModal(false)} className="rounded border border-border bg-background px-3 py-1.5 text-xs hover:bg-accent">
                Cancel
              </button>
              <button
                onClick={() => {
                  setSendModal(false);
                  setSendStatus("Sent");
                  setVersions((vs) => {
                    const last = vs[vs.length - 1];
                    return [...vs.slice(0, -1), { ...last, status: "Pending Checker Review" }];
                  });
                  showToast(`Sent to ${reviewer} for review — status: Pending Checker Review`, "success");
                }}
                className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                Send for review
              </button>
            </div>
          </div>
        </Modal>
      )}

      {showLoa && (
        <Modal title="Generate Letter of Approval" onClose={() => setShowLoa(false)}>
          <div className="space-y-3 text-sm">
            <div className="rounded border border-success/30 bg-success/10 p-3 text-[12px]">
              <div className="flex items-center gap-2 font-semibold text-success">
                <ShieldCheck className="h-4 w-4" /> Recommendation: Approved
              </div>
              <div className="mt-1 text-muted-foreground">
                The LoA below will be generated as a downloadable PDF and added to LoA version history.
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[12px]">
              <div><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Company</div><div>{meta.company}</div></div>
              <div><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Case ID</div><div>{meta.caseId}</div></div>
              <div><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Legal Reg. No.</div><div>U24299MH2008PTC180123</div></div>
              <div><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Auditor</div><div>{meta.auditor || "—"}</div></div>
              <div className="col-span-2"><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Address</div><div>
                Plot 14, MIDC Industrial Area, Pune, Maharashtra 411019, India
              </div></div>
              <div className="col-span-2"><div className="text-[10px] uppercase tracking-wider text-muted-foreground">Approving CB</div><div>
                CU Inspections & Certifications India Pvt Ltd
              </div></div>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Validity (per application)
              </div>
              <div className="mt-1 flex flex-col gap-1.5 text-[12px]">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="loa-validity"
                    checked={loaValidity === "1y"}
                    onChange={() => setLoaValidity("1y")}
                  />
                  1 Year (expiry = issue date + 365 days)
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="loa-validity"
                    checked={loaValidity === "3y"}
                    onChange={() => setLoaValidity("3y")}
                  />
                  3 Years or end of GOTS v8.0 (whichever earlier)
                </label>
              </div>
              <div className="mt-2 text-[11px] text-muted-foreground">
                Computed expiry:{" "}
                <strong className="text-foreground">
                  {computeExpiry(new Date(), loaValidity).toISOString().slice(0, 10)}
                </strong>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Approved products
              </div>
              <ul className="mt-1 space-y-0.5 text-[12px]">
                <li>• ABC-1 — Pre-treatment auxiliary (wet processing)</li>
                <li>• ABC-2 — Dyeing auxiliary (leveling agent)</li>
                <li>• ABC-3 — Finishing auxiliary (softener)</li>
                <li>• ABC-4 — Washing auxiliary (soaping agent)</li>
              </ul>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Comments in LoA
              </label>
              <textarea
                value={loaComments}
                onChange={(e) => setLoaComments(e.target.value)}
                className="mt-1 h-20 w-full rounded border border-border bg-background p-2 text-[12px]"
              />
              <div className="mt-1 text-[10px] text-muted-foreground">
                Pulled from assessment-sheet "Comments in LoA" column. Editable by auditor.
              </div>
            </div>

            {loaVersions.length > 0 && (
              <div className="rounded border border-border bg-muted/30 p-2 text-[11px]">
                <div className="mb-1 font-semibold text-foreground">LoA Version History</div>
                <ul className="space-y-0.5">
                  {loaVersions.map((v) => (
                    <li key={v.regNo} className="flex justify-between">
                      <span>
                        {v.v} · {v.regNo}
                      </span>
                      <span className="text-muted-foreground">
                        {v.issueDate} → {v.expiryDate}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setShowLoa(false)}
                className="rounded border border-border bg-card px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  generateLoa();
                  setShowLoa(false);
                }}
                className="inline-flex items-center gap-1.5 rounded bg-success px-3 py-1.5 text-xs font-semibold text-success-foreground hover:opacity-90"
              >
                <Download className="h-3.5 w-3.5" /> Generate &amp; Download
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function AssignCheckerModal({
  current,
  currentRole,
  currentDue,
  onClose,
  onAssign,
}: {
  current: string;
  currentRole: "Checker" | "Lead Auditor";
  currentDue: string;
  onClose: () => void;
  onAssign: (name: string, role: "Checker" | "Lead Auditor", due: string) => void;
}) {
  const [name, setName] = useState(current);
  const [role, setRole] = useState<"Checker" | "Lead Auditor">(currentRole);
  const [due, setDue] = useState(currentDue);
  return (
    <Modal title="Assign Checker / Reviewer" onClose={onClose}>
      <div className="space-y-3 text-[12px]">
        <label className="block">
          Reviewer
          <select
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded border border-border bg-background px-2 py-1 text-xs"
          >
            <option value="">Select reviewer…</option>
            {CHECKER_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="block">
          Reviewer role
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "Checker" | "Lead Auditor")}
            className="mt-1 w-full rounded border border-border bg-background px-2 py-1 text-xs"
          >
            <option>Checker</option>
            <option>Lead Auditor</option>
          </select>
        </label>
        <label className="block">
          Review due date (optional)
          <input
            type="date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            className="mt-1 w-full rounded border border-border bg-background px-2 py-1 text-xs"
          />
        </label>
        <div className="text-[11px] text-muted-foreground">This action will be logged in the report audit trail.</div>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="rounded border border-border bg-background px-3 py-1.5 text-xs hover:bg-accent">Cancel</button>
          <button
            disabled={!name}
            onClick={() => onAssign(name, role, due)}
            className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Assign
          </button>
        </div>
      </div>
    </Modal>
  );
}

function ExportModal({
  format,
  version,
  status,
  onClose,
  onConfirm,
}: {
  format: "PDF" | "Word" | "Excel";
  version: string;
  status: string;
  onClose: () => void;
  onConfirm: (opts: { watermark: string; reason: string }) => void;
}) {
  const isFinal = status === "Approved" || status === "Final";
  const [watermark, setWatermark] = useState(isFinal ? "Final + Confidential" : "Draft + Confidential");
  const [reason, setReason] = useState("");
  const sheets = ["Case Summary", "Application Findings", "SDS Substance Inventory", "Calculation Results", "Checklist Items", "Auditor Overrides", "Recommendation", "Audit Trail"];
  const blockedFinal = !isFinal && watermark.includes("Final");

  return (
    <Modal title={`Export ${format}`} onClose={onClose}>
      <div className="space-y-3 text-[12px]">
        <div className="grid gap-1 rounded border border-border bg-muted/20 p-2">
          <div>Format: <strong>{format}</strong></div>
          <div>Report version: <strong>{version}</strong></div>
          <div>Report status: <MiniBadge tone={isFinal ? "success" : "warning"}>{status}</MiniBadge></div>
          <div>Watermark: <strong>{watermark}</strong></div>
          <div>Confidentiality: Internal certification body use only</div>
          <div>Export activity: Will be logged in audit trail</div>
        </div>
        {format === "Excel" && (
          <div className="rounded border border-border bg-muted/20 p-2 text-[11px]">
            <div className="font-semibold text-foreground">Workbook sheets included</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {sheets.map((s) => <MiniBadge key={s} tone="info">{s}</MiniBadge>)}
            </div>
          </div>
        )}
        <label className="block">
          Watermark
          <select value={watermark} onChange={(e) => setWatermark(e.target.value)} className="mt-1 w-full rounded border border-border bg-background px-2 py-1 text-xs">
            <option>Draft + Confidential</option>
            <option>Final + Confidential</option>
            <option>Confidential</option>
          </select>
        </label>
        <label className="block">
          Optional export note
          <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full rounded border border-border bg-background px-2 py-1 text-xs" />
        </label>
        {blockedFinal && (
          <div className="rounded border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] text-destructive">
            Cannot export with "Final" watermark — report is not yet approved by Checker.
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="rounded border border-border bg-background px-3 py-1.5 text-xs hover:bg-accent">Cancel</button>
          <button
            disabled={blockedFinal}
            onClick={() => onConfirm({ watermark, reason })}
            className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isFinal ? "Export final copy" : "Export draft copy"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function ReadinessFixRow({
  ok,
  label,
  actionLabel,
  onAction,
}: {
  ok: boolean;
  label: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded border border-border bg-background px-2 py-1">
      <span className="flex items-center gap-2">
        {ok ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-success" />
        ) : (
          <AlertTriangle className="h-3.5 w-3.5 text-warning" />
        )}
        <span className={ok ? "text-foreground" : "text-muted-foreground"}>{label}</span>
        <MiniBadge tone={ok ? "success" : "warning"}>{ok ? "Complete" : "Pending"}</MiniBadge>
      </span>
      {!ok && actionLabel && onAction && (
        <button
          onClick={onAction}
          className="rounded border border-border bg-background px-2 py-0.5 text-[11px] text-primary hover:bg-accent"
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

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={mono ? "font-mono text-foreground" : "text-foreground"}>{value}</dd>
    </div>
  );
}

function EditableField({
  label,
  value,
  editing,
  type = "text",
  onChange,
}: {
  label: string;
  value: string;
  editing: boolean;
  type?: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-foreground">
        {editing ? (
          <input
            type={type}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded border border-border bg-background px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

function EditableParagraph({
  editing,
  value,
  original,
  edited,
  reason,
  onReason,
  onChange,
}: {
  editing: boolean;
  value: string;
  original: string;
  edited: boolean;
  reason: string;
  onReason: (r: string) => void;
  onChange: (v: string) => void;
}) {
  if (editing) {
    return (
      <div>
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={Math.max(2, Math.ceil(value.length / 80))}
          className="w-full rounded border border-warning/40 bg-warning/5 px-2 py-1.5 text-sm leading-relaxed focus:outline-none focus:ring-1 focus:ring-ring"
        />
        {edited && (
          <div className="mt-1 rounded border border-warning/30 bg-warning/5 p-2">
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
              <MiniBadge tone="warning">Edited</MiniBadge>
              <span>Original: <span className="line-through">{original.slice(0, 80)}{original.length > 80 ? "…" : ""}</span></span>
            </div>
            <input
              type="text"
              value={reason}
              onChange={(e) => onReason(e.target.value)}
              placeholder="Edit reason (required for critical sections)…"
              className="mt-1 w-full rounded border border-border bg-background px-2 py-1 text-[11px]"
            />
          </div>
        )}
      </div>
    );
  }
  return (
    <p>
      {value}
      {edited && <span className="ml-2"><MiniBadge tone="warning">Edited</MiniBadge></span>}
    </p>
  );
}

function Section({ title, children, status }: { title: string; children: React.ReactNode; status?: string }) {
  const tone: "success" | "warning" | "muted" =
    status === "Complete" ? "success" : status === "Draft" || status?.includes("Pending") ? "warning" : "muted";
  const tipText =
    status === "Complete"
      ? "This section is generated and has no pending confirmation."
      : status?.includes("Pending")
        ? "This section depends on Desk Audit Checklist submission or Checker review."
        : status === "Draft"
          ? "This section can still be edited and must be reviewed before finalization."
          : "";
  return (
    <section className="mt-6 text-sm leading-relaxed text-foreground">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-semibold">{title}</h2>
        {status && (
          <Tip label={tipText}>
            <MiniBadge tone={tone}>{status}</MiniBadge>
          </Tip>
        )}
      </div>
      <div className="space-y-1">{children}</div>
    </section>
  );
}
