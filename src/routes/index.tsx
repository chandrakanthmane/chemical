import { createFileRoute } from "@tanstack/react-router";
import { SeverityBadge } from "@/components/SeverityBadge";
import { UploadArea } from "@/components/UploadArea";
import { StepConfirmBar } from "@/components/StepConfirmBar";
import { DraftQueryButton } from "@/components/DraftQueryButton";
import {
  FileText, Play, Loader2, Trash2, X, Info, RotateCcw, AlertTriangle, Check,
  ChevronDown, ChevronRight, HelpCircle, ShieldCheck, Lock, History, ExternalLink,
  CheckCircle2, Clock, Download, AlertOctagon, Building2,
} from "lucide-react";
import { useState } from "react";
import { useCaseStore, overallRisk, formatBytes, formatDateTime, DOC_TYPE_LABEL, type Severity, type Finding, type DocType } from "@/store/useCaseStore";
import { DECLARED_CERTS, PRODUCT_TYPES, ECHA_CANONICAL_HCODES, BLACKLISTED_COMPANIES, type ProductType } from "@/lib/refinements";

export function ProductTypeBadge({ types }: { types: ProductType[] }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {types.includes("colorant") && (
        <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset bg-purple-100 text-purple-800 ring-purple-200">
          Colorant
        </span>
      )}
      {types.includes("chemical_input") && (
        <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset bg-blue-100 text-blue-800 ring-blue-200">
          Chemical Input
        </span>
      )}
    </span>
  );
}

// ---------- Small reusable helpers (compact, audit-grade) ----------

function MiniBadge({
  tone = "neutral",
  children,
  title,
}: {
  tone?: "critical" | "warning" | "info" | "success" | "neutral";
  children: React.ReactNode;
  title?: string;
}) {
  const map: Record<string, string> = {
    critical: "bg-destructive/10 text-destructive ring-destructive/30",
    warning: "bg-warning/15 text-[oklch(0.45_0.12_70)] ring-warning/40",
    info: "bg-info/10 text-info ring-info/30",
    success: "bg-success/10 text-success ring-success/30",
    neutral: "bg-muted text-muted-foreground ring-border",
  };
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset ${map[tone]}`}
    >
      {children}
    </span>
  );
}

function Tip({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span className="pointer-events-none absolute left-1/2 top-full z-30 mt-1 hidden w-60 -translate-x-1/2 rounded-md border border-border bg-popover p-2 text-left text-[11px] font-normal normal-case tracking-normal text-popover-foreground shadow-md group-hover:block">
        {text}
      </span>
    </span>
  );
}

function MismatchTag({ text, tip }: { text: string; tip: string }) {
  return (
    <Tip text={tip}>
      <span className="ml-2 inline-flex cursor-help items-center gap-1 rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold text-[oklch(0.45_0.12_70)] ring-1 ring-inset ring-warning/40">
        <AlertTriangle className="h-2.5 w-2.5" /> {text}
      </span>
    </Tip>
  );
}

const SOURCE_TAGS: Record<string, string> = {
  "Section 2 — Contact Person": "Mandatory Field Rule",
  "Section 3 — Product Identification": "Product Naming Rule",
  "Section 5 — Approval Validity": "GOTS Requirement",
  "Section 4 — Manufacturing Unit": "GOTS Requirement",
  "Section 3 — Product List (ABC-4)": "Product Naming Rule",
  "Section 3 — Product List": "Application Rule",
  "Section 3 — Supporting Documents": "Application Rule",
  "Section 6 — Certification History": "Historical Record",
};

function getSourceTag(field: string): string {
  for (const k of Object.keys(SOURCE_TAGS)) if (field.startsWith(k)) return SOURCE_TAGS[k];
  return "Application Rule";
}

const FINDING_EXPLAIN: Record<Severity, { logic: string; impact: string; action: string }> = {
  critical: {
    logic: "Field is mandatory under GOTS Scope 4 v8.0 pre-screening rules and cannot be empty.",
    impact: "Cannot proceed to SDS Assessment until corrected.",
    action: "Request applicant to provide the missing information.",
  },
  warning: {
    logic: "Field is recommended for a complete pre-screening review and may delay certification.",
    impact: "Will be raised in clarification query if not resolved.",
    action: "Confirm with applicant or override with auditor justification.",
  },
  info: {
    logic: "Advisory signal derived from historical certification records.",
    impact: "Used for risk weighting only; no blocker.",
    action: "Note in audit log and verify during desk review.",
  },
};

export const Route = createFileRoute("/")({
  component: ApplicationReview,
});

function ApplicationReview() {
  const documents = useCaseStore((s) => s.documents);
  const findings = useCaseStore((s) => s.findings);
  const review = useCaseStore((s) => s.review);
  const meta = useCaseStore((s) => s.meta);
  const addDocuments = useCaseStore((s) => s.addDocuments);
  const removeDocument = useCaseStore((s) => s.removeDocument);
  const updateDocument = useCaseStore((s) => s.updateDocument);
  const removeFinding = useCaseStore((s) => s.removeFinding);
  const dismissFinding = useCaseStore((s) => s.dismissFinding);
  const restoreFinding = useCaseStore((s) => s.restoreFinding);
  const runReview = useCaseStore((s) => s.runReview);
  const showToast = useCaseStore((s) => s.showToast);

  const [dismissingId, setDismissingId] = useState<string | null>(null);
  const [dismissReason, setDismissReason] = useState("");

  const activeFindings = findings.filter((f) => !f.dismissed);
  const risk = overallRisk(activeFindings);
  const riskLabel = risk === "high" ? "High" : risk === "medium" ? "Medium" : "Low";
  const counts = {
    critical: activeFindings.filter((f) => f.severity === "critical").length,
    warning: activeFindings.filter((f) => f.severity === "warning").length,
    info: activeFindings.filter((f) => f.severity === "info").length,
  };
  const [showRiskLogic, setShowRiskLogic] = useState(false);
  const [expandedFinding, setExpandedFinding] = useState<string | null>(null);


  const criticalUnresolved = activeFindings.some((f) => f.severity === "critical");

  return (
    <div className="space-y-6">
      {/* 1. Application Form Upload */}
      <section className="rounded-md border border-border bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Application & Supporting Document Upload</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Upload the application form and any supporting evidence. Accepted types: Application Form,
              SDS / MSDS, TDS, NABL / ISO 17025 Test Report, Eco Passport (Oeko-Tex), ZDHC MRSL Test Report,
              Declaration of Absence of Prohibited Ingredients, Product Checklist, Registration Certificate,
              External Certification Report, Additional Supportive Document.
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 text-right">
            <MiniBadge tone="info">Extraction: Extracted</MiniBadge>
            <span className="text-[11px] text-muted-foreground">
              Last extracted: {meta.assessmentDate} 10:14
            </span>
          </div>
        </div>
        <div className="mt-4">
          <UploadArea
            title="Drop documents here"
            hint="Accepted: PDF, DOCX, DOC — auto-tagged by file name; type and linked product can be overridden below"
            accept=".pdf,.docx,.doc"
            onFiles={(files) => {
              addDocuments(
                files.map((f) => ({ name: f.name, size: f.size })),
              );
              showToast(`${files.length} file${files.length > 1 ? "s" : ""} uploaded`, "success");
            }}
          />
        </div>
        {documents.filter((d) => d.kind === "application").length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded border border-border bg-muted/30 px-3 py-2 text-[11px] text-foreground">
            <CheckCircle2 className="h-3.5 w-3.5 text-success" />
            <span className="font-medium">
              {documents.find((d) => d.kind === "application")?.name}
            </span>
            <span className="text-muted-foreground">already uploaded</span>
            <MiniBadge tone="success">Extracted</MiniBadge>
          </div>
        )}
      </section>

      {/* 2. Uploaded Documents */}
      <section className="rounded-md border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 className="text-sm font-semibold">Uploaded Documents</h2>
          <span className="text-xs text-muted-foreground">{documents.length} files</span>
        </div>
        {documents.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-muted-foreground">
            No documents uploaded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/60 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-5 py-2.5">File</th>
                  <th className="px-5 py-2.5">Type</th>
                  <th className="px-5 py-2.5">Linked Product</th>
                  <th className="px-5 py-2.5">Upload Date</th>
                  <th className="px-5 py-2.5">Size</th>
                  <th className="px-5 py-2.5">Extraction Status</th>
                  <th className="px-5 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {documents.map((d) => {
                  const ext = d.extraction ?? "extracted";
                  const tone =
                    ext === "extracted" ? "success" : ext === "processing" ? "info" : ext === "failed" ? "critical" : "warning";
                  return (
                    <tr key={d.id} className="hover:bg-muted/30">
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                          <span className="truncate font-medium text-foreground">{d.name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-2.5">
                        <select
                          value={d.docType ?? "supportive"}
                          onChange={(e) => updateDocument(d.id, { docType: e.target.value as DocType })}
                          className="rounded border border-border bg-background px-1.5 py-1 text-xs"
                        >
                          {(Object.keys(DOC_TYPE_LABEL) as DocType[]).map((k) => (
                            <option key={k} value={k}>{DOC_TYPE_LABEL[k]}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-2.5">
                        <select
                          value={d.linkedProduct ?? ""}
                          onChange={(e) => updateDocument(d.id, { linkedProduct: e.target.value || null })}
                          className="rounded border border-border bg-background px-1.5 py-1 text-xs"
                        >
                          <option value="">— Not linked —</option>
                          {["ABC-1", "ABC-2", "ABC-3", "ABC-4"].map((p) => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-2.5 text-xs text-muted-foreground">{formatDateTime(d.uploadedAt)}</td>
                      <td className="px-5 py-2.5 text-xs text-muted-foreground">{formatBytes(d.size)}</td>
                      <td className="px-5 py-2.5">
                        <MiniBadge tone={tone}>
                          {ext === "extracted" ? "Extracted" : ext === "processing" ? "Processing" : ext === "failed" ? "Failed" : "Pending"}
                        </MiniBadge>
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => showToast(`Previewing ${d.name}`, "info")}
                            className="text-xs font-medium text-info hover:underline"
                          >
                            View
                          </button>
                          <button
                            onClick={() => {
                              removeDocument(d.id);
                              showToast("Document removed", "success");
                            }}
                            className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            aria-label="Remove document"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-border bg-muted/30 px-5 py-2 text-[11px] text-muted-foreground">
          Application data is cross-checked against uploaded documents and historical case records.
        </div>
      </section>

      {/* 3. Extraction & Review Status */}
      <section className="rounded-md border border-border bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
          <span className="font-semibold uppercase tracking-wide text-muted-foreground">
            Extraction & Review Status
          </span>
          <span className="flex items-center gap-1.5">
            Extraction: <MiniBadge tone="success">Extracted</MiniBadge>
          </span>
          <span className="flex items-center gap-1.5 text-muted-foreground">
            Source: <span className="text-foreground">Application form + supporting documents</span>
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <Clock className="h-3 w-3" />
            Last extracted: <span className="text-foreground">{meta.assessmentDate} 10:14</span>
          </span>
          <MiniBadge tone="neutral">Model v4.2 · Rule pack GOTS S4 v8.0</MiniBadge>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => showToast("Opening activity log", "info")}
              className="text-[11px] font-medium text-info hover:underline"
            >
              View activity log
            </button>
            <button
              onClick={() => runReview()}
              disabled={review.isRunning}
              className="inline-flex items-center gap-1.5 rounded bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {review.isRunning ? (
                <><Loader2 className="h-3 w-3 animate-spin" /> Running…</>
              ) : (
                <><Play className="h-3 w-3" /> Run Review</>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* 4. Validation Summary */}
      <ValidationSummary
        counters={{
          missing: 4,
          format: 1,
          mismatch: 2,
          duplicate: true,
          naming: 1,
          risk: riskLabel,
        }}
      />

      {/* 5. Duplicate Check */}
      <section className="rounded-md border border-warning/40 bg-warning/10 px-5 py-3">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <div className="min-w-0 flex-1 text-xs text-foreground">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">Duplicate check:</span>
              <span>Previous application from ABC India Pvt Ltd — Case ID: CU-GOTS-S4-2024-00389 (Approved, 2024-11-10).</span>
              <Tip text="Duplicate detected using company name/address similarity and previous certification history.">
                <MiniBadge tone="warning">92% match confidence</MiniBadge>
              </Tip>
              <MiniBadge tone="neutral">Basis: Company name + address similarity</MiniBadge>
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              Duplicate check is based on company name, address similarity, and previous certification records.
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <button
              onClick={() => showToast("Opening prior case CU-GOTS-S4-2024-00389", "info")}
              className="text-xs font-semibold text-info hover:underline"
            >
              View prior case →
            </button>
            <button
              onClick={() => showToast("Opening case comparison", "info")}
              className="rounded border border-border bg-background px-2 py-0.5 text-[11px] font-semibold text-foreground hover:bg-accent"
            >
              View comparison
            </button>
          </div>
        </div>
      </section>

      {/* 6. AI Review Findings Summary */}
      <section className="rounded-md border border-border bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">AI Review Findings — Summary</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Priority overview generated from application data, uploaded documents, and historical records.
            </p>
          </div>
          <div className="text-right">
            <div className="flex items-center justify-end gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Overall Risk
              <span className="group relative inline-flex">
                <Info className="h-3 w-3 cursor-help text-muted-foreground" />
                <span className="pointer-events-none absolute right-0 top-full z-20 mt-1 hidden w-64 rounded-md border border-border bg-popover p-2 text-left text-[11px] font-normal normal-case tracking-normal text-popover-foreground shadow-md group-hover:block">
                  <strong className="text-foreground">Risk score logic:</strong>
                  <br />
                  <span className="text-success">Low</span> — no flags.
                  <br />
                  <span className="text-warning">Medium</span> — warnings only or mixed.
                  <br />
                  <span className="text-destructive">High</span> — one or more Critical flags unresolved.
                </span>
              </span>
            </div>
            <SeverityBadge variant={risk} className="mt-1 text-sm">{riskLabel}</SeverityBadge>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <MiniBadge tone="critical">Critical: {counts.critical}</MiniBadge>
          <MiniBadge tone="warning">Warnings: {counts.warning}</MiniBadge>
          <MiniBadge tone="info">Info: {counts.info}</MiniBadge>
          <MiniBadge tone="warning" title="Duplicate application detected">Duplicate: Yes</MiniBadge>
          <MiniBadge tone="info" title="Previous certification on file">History: Found</MiniBadge>
          <MiniBadge tone="neutral">Due: SDS Assessment</MiniBadge>
          <button
            onClick={() => setShowRiskLogic((v) => !v)}
            className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-info hover:underline"
          >
            <ChevronDown className={`h-3 w-3 transition-transform ${showRiskLogic ? "rotate-180" : ""}`} />
            {showRiskLogic ? "Hide" : "View"} risk logic
          </button>
          <a
            href="#detailed-findings"
            className="text-[11px] font-medium text-info hover:underline"
          >
            View detailed findings →
          </a>
          {!review.lastRunAt && (
            <button
              onClick={() => runReview()}
              disabled={review.isRunning}
              className="inline-flex items-center gap-1.5 rounded bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Play className="h-3 w-3" /> Run Review
            </button>
          )}
        </div>
        {showRiskLogic && (
          <div className="mt-3 rounded border border-border bg-muted/30 p-3 text-[11px] text-foreground">
            <div className="mb-1 font-semibold">Why is overall risk {riskLabel}?</div>
            <ul className="ml-4 list-disc space-y-0.5 text-muted-foreground">
              <li>Multiple mandatory fields missing ({counts.critical} critical)</li>
              <li>Duplicate application found (CU-GOTS-S4-2024-00389)</li>
              <li>Product utilisation missing across all 4 products</li>
              <li>Letter of Approval validity unanswered</li>
              <li>Previous certification transfer requires audit history review</li>
            </ul>
          </div>
        )}
      </section>

      {/* 7. Extracted Application Form */}
      <GOTSApplicationForm />

      {/* 7b. Other Certifications Declared */}
      <OtherCertificationsCard />

      {/* 7c. Signature Verification */}
      <SignatureVerificationCard />

      {/* 7d. Product-type Rule Packs */}
      <ProductRulePacksCard />

      {/* 9. Detailed AI Review Findings */}
      <section id="detailed-findings" className="rounded-md border border-border bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">AI Review Findings — Detailed</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Per-finding explanation, source rule, and recommended auditor action.
            </p>
          </div>
        </div>

        {findings.length === 0 ? (
          <div className="mt-6 rounded-md border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
            No findings. Run a review to analyse the application.
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {findings.map((f) => (
              <li
                key={f.id}
                className={`rounded-md border p-4 ${
                  f.dismissed
                    ? "border-dashed border-border bg-muted/30 opacity-70"
                    : "border-border bg-background"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className={`text-sm font-medium ${f.dismissed ? "text-muted-foreground line-through" : "text-foreground"}`}>
                    {f.title}
                  </div>
                  <div className="flex items-center gap-1">
                    <SeverityBadge variant={f.severity}>{f.severity}</SeverityBadge>
                    {f.dismissed ? (
                      <button
                        onClick={() => { restoreFinding(f.id); showToast("Finding restored", "info"); }}
                        className="rounded p-1 text-muted-foreground hover:bg-accent"
                        aria-label="Restore finding"
                        title="Restore"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => { setDismissingId(f.id); setDismissReason(""); }}
                          className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                          aria-label="Dismiss finding"
                          title="Dismiss with reason"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => { removeFinding(f.id); showToast("Finding deleted", "info"); }}
                          className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Delete finding"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>Reference: {f.field}</span>
                  <MiniBadge tone="neutral">{getSourceTag(f.field)}</MiniBadge>
                  {!f.dismissed && (
                    <button
                      onClick={() => setExpandedFinding(expandedFinding === f.id ? null : f.id)}
                      className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-info hover:underline"
                    >
                      <HelpCircle className="h-3 w-3" />
                      Why flagged?
                    </button>
                  )}
                </div>
                {expandedFinding === f.id && !f.dismissed && (
                  <div className="mt-2 rounded border border-border bg-muted/30 p-2.5 text-[11px] leading-relaxed text-foreground">
                    <div><span className="font-semibold">Source:</span> <span className="text-muted-foreground">{getSourceTag(f.field)} — Application Pre-Screening</span></div>
                    <div><span className="font-semibold">Logic:</span> <span className="text-muted-foreground">{FINDING_EXPLAIN[f.severity].logic}</span></div>
                    <div><span className="font-semibold">Section:</span> <span className="text-muted-foreground">{f.field}</span></div>
                    <div><span className="font-semibold">Impact:</span> <span className="text-muted-foreground">{FINDING_EXPLAIN[f.severity].impact}</span></div>
                    <div><span className="font-semibold">Recommended action:</span> <span className="text-muted-foreground">{FINDING_EXPLAIN[f.severity].action}</span></div>
                  </div>
                )}
                {f.dismissed && f.dismissReason && (
                  <div className="mt-2 rounded border border-border bg-background px-2 py-1 text-[11px] text-muted-foreground">
                    <span className="font-semibold text-foreground">Dismissed:</span> {f.dismissReason}
                  </div>
                )}
                {dismissingId === f.id && !f.dismissed && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded border border-border bg-muted/40 p-2">
                    <input
                      autoFocus
                      value={dismissReason}
                      onChange={(e) => setDismissReason(e.target.value)}
                      placeholder="Reason for dismissing this finding…"
                      className="flex-1 rounded border border-border bg-background px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <button
                      onClick={() => {
                        if (!dismissReason.trim()) { showToast("Enter a reason to dismiss", "error"); return; }
                        dismissFinding(f.id, dismissReason.trim());
                        setDismissingId(null);
                        setDismissReason("");
                        showToast("Finding dismissed", "info");
                      }}
                      className="rounded bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground"
                    >
                      Dismiss
                    </button>
                    <button
                      onClick={() => setDismissingId(null)}
                      className="rounded border border-border bg-card px-2 py-1 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 10. Auditor governance strip + action bar */}
      <div className="rounded-md border border-border bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 font-semibold text-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Current role: Maker (Amol)
          </span>
          <span>Final screening decision must be confirmed by qualified Checker staff.</span>
          <span className="inline-flex items-center gap-1">
            Critical issues unresolved:
            <MiniBadge tone={criticalUnresolved ? "critical" : "success"}>
              {criticalUnresolved ? "Yes" : "No"}
            </MiniBadge>
          </span>
          <span className="inline-flex items-center gap-1">
            Next step: <MiniBadge tone="neutral">SDS Assessment</MiniBadge>
          </span>
          {criticalUnresolved && (
            <Tip text="SDS Assessment unlocks after critical application issues are resolved or approved by qualified staff.">
              <span className="ml-auto inline-flex cursor-help items-center gap-1 text-warning">
                <Lock className="h-3.5 w-3.5" /> Continue restricted
              </span>
            </Tip>
          )}
        </div>
      </div>

      {/* 11. H-code Cross-check per CAS */}
      <HCodeCrossCheckCard />

      {/* 12. Blacklisted Company Check */}
      <BlacklistedCompanyCard companyName={meta.company} />

      {/* 13. Export Findings */}
      <ExportFindingsCard findings={findings} />

      <StepConfirmBar
        step="application"
        nextTo="/sds"
        nextLabel="Continue to SDS Assessment"
        extraAction={<DraftQueryButton />}
      />
    </div>
  );
}

function ValidationSummary({
  counters,
}: {
  counters: {
    missing: number;
    format: number;
    mismatch: number;
    duplicate: boolean;
    naming: number;
    risk: string;
  };
}) {
  return (
    <div className="rounded-md border border-border bg-card px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
        <span className="font-semibold uppercase tracking-wide text-muted-foreground">
          Validation summary
        </span>
        <span className="flex items-center gap-1.5">
          Mandatory fields missing:
          <MiniBadge tone="critical">{counters.missing}</MiniBadge>
        </span>
        <span className="flex items-center gap-1.5">
          Format issues:
          <MiniBadge tone="warning">{counters.format}</MiniBadge>
        </span>
        <span className="flex items-center gap-1.5">
          Data mismatches:
          <MiniBadge tone="warning">{counters.mismatch}</MiniBadge>
        </span>
        <span className="flex items-center gap-1.5">
          Duplicate risk:
          <MiniBadge tone={counters.duplicate ? "warning" : "success"}>
            {counters.duplicate ? "Found" : "None"}
          </MiniBadge>
        </span>
        <span className="flex items-center gap-1.5">
          Product naming issues:
          <MiniBadge tone="warning">{counters.naming}</MiniBadge>
        </span>
        <span className="ml-auto flex items-center gap-1.5 font-semibold text-foreground">
          Pre-screening risk:
          <MiniBadge tone={counters.risk === "High" ? "critical" : counters.risk === "Medium" ? "warning" : "success"}>
            {counters.risk}
          </MiniBadge>
        </span>
      </div>
    </div>
  );
}



function Field({
  label,
  value,
  status,
  hint,
  trailing,
}: {
  label: string;
  value: string;
  status?: "ok" | "warn" | "error";
  hint?: string;
  trailing?: React.ReactNode;
}) {
  const tone =
    status === "error"
      ? "border-destructive/50 bg-destructive/5"
      : status === "warn"
      ? "border-warning/50 bg-warning/5"
      : "border-border bg-background";
  return (
    <label className="block">
      <span className="flex items-center text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
        {trailing}
      </span>
      <input
        readOnly
        value={value}
        className={`mt-1 w-full rounded border px-2.5 py-1.5 text-xs text-foreground ${tone}`}
      />
      {hint && (
        <span className={`mt-0.5 block text-[10px] font-medium ${status === "error" ? "text-destructive" : "text-warning"}`}>
          {hint}
        </span>
      )}
    </label>
  );
}

function CollapsibleSection({
  title,
  issues = 0,
  status = "pass",
  defaultOpen = true,
  jumpId,
  children,
}: {
  title: string;
  issues?: number;
  status?: "pass" | "warning" | "critical";
  defaultOpen?: boolean;
  jumpId?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const tone = status === "critical" ? "critical" : status === "warning" ? "warning" : "success";
  const label = status === "critical" ? "Critical" : status === "warning" ? "Warning" : "Pass";
  return (
    <section id={jumpId} className="rounded border border-border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 bg-muted/30 px-3 py-2 text-left hover:bg-muted/50"
      >
        {open ? (
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
        )}
        <span className="text-[11px] font-semibold uppercase tracking-wide text-foreground">
          {title}
        </span>
        {issues > 0 && (
          <MiniBadge tone={tone}>
            {issues} {issues === 1 ? "issue" : "issues"}
          </MiniBadge>
        )}
        <MiniBadge tone={tone}>{label}</MiniBadge>
        {issues > 0 && (
          <span
            onClick={(e) => {
              e.stopPropagation();
              setOpen(true);
            }}
            className="ml-auto cursor-pointer text-[11px] font-medium text-info hover:underline"
          >
            Jump to first issue →
          </span>
        )}
      </button>
      {open && <div className="px-4 py-4">{children}</div>}
    </section>
  );
}

function GOTSApplicationForm() {
  const showToast = useCaseStore((s) => s.showToast);
  const documents = useCaseStore((s) => s.documents);
  const hasDocOfType = (productId: string, type: DocType) =>
    documents.some((d) => d.linkedProduct === productId && d.docType === type);
  const initialProducts = [
    { id: "ABC-1", role: "Manufacturer", utilisation: "—", status: "warn" as const, suggested: "ABC-India-Colorant-001" },
    { id: "ABC-2", role: "Sub-contractor", utilisation: "—", status: "warn" as const, suggested: "ABC-India-AuxChem-002" },
    { id: "ABC-3", role: "Trader", utilisation: "—", status: "warn" as const, suggested: "ABC-India-AuxChem-003" },
    { id: "ABC-4", role: "— (no role selected)", utilisation: "—", status: "error" as const, suggested: "ABC-India-Unknown-004 (type required)" },
  ];
  const [products, setProducts] = useState(initialProducts);

  return (
    <div className="rounded-md border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <div>
          <h2 className="text-sm font-semibold">GOTS Scope 4 — Application Form (v8.0)</h2>
          <p className="text-xs text-muted-foreground">Auto-extracted from ABC INDIA PVT LTD application. Read-only preview.</p>
        </div>
        <SeverityBadge variant="info">Extracted</SeverityBadge>
      </div>

      <div className="space-y-3 px-5 py-4">
        <CollapsibleSection title="Section 1 — Applicant" issues={2} status="warning">
          <div className="grid gap-3 md:grid-cols-3">
            <Field
              label="Company name"
              value="ABC INDIA PVT LTD"
              trailing={
                <MismatchTag
                  text="Mismatch with previous record"
                  tip="Previous record listed company as 'ABC India Private Limited'. Verify legal entity naming."
                />
              }
            />
            <Field label="Legal Reg. No." value="33AACFZ18479N1Z6" />
            <Field label="FTE (employees)" value="49" />
          </div>
          <div className="mt-3">
            <Field
              label="Address"
              value="Plot No. 335 & 336, Yevla Village, Onnalavadi Post, Hosur-642110, Tamil Nadu, India"
              trailing={
                <MismatchTag
                  text="Address differs"
                  tip="Address differs from previous application (CU-GOTS-S4-2024-00389). Re-verify manufacturing site location."
                />
              }
            />
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Section 2 — Legal Representative & Contact" issues={2} status="critical">
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Legal Rep." value="Chandrahasan, GM" />
            <Field label="Legal Rep. email" value="chandra@abcpl.com" />
            <Field label="Contact person" value="Mr. Chandrashekhar Kumar (R&D Manager)" />
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <Field
              label="Contact telephone"
              value="9992267410"
              status="warn"
              hint="Invalid phone format — expected +91-XXXXXXXXXX"
            />
            <Field
              label="Contact email"
              value="—"
              status="error"
              hint="Required field — contact email is mandatory"
            />
            <Field label="Process" value="Formulating" />
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Section 3 — Product Identification (4 new products)" issues={5} status="critical">
          <div className="overflow-x-auto rounded border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Product ID</th>
                  <th className="px-3 py-2 text-left">Supply chain role</th>
                  <th className="px-3 py-2 text-left">Utilisation / Application</th>
                  <th className="px-3 py-2 text-left">SDS</th>
                  <th className="px-3 py-2 text-left">Checklist</th>
                  <th className="px-3 py-2 text-left">Suggested Name</th>
                  <th className="px-3 py-2 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {products.map((p, i) => {
                  const applied = p.id === p.suggested;
                  return (
                  <tr key={i}>
                    <td className="px-3 py-2 font-medium text-foreground">
                      <div>{p.id}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Tip text="Name appears generic — does not include company prefix or product category.">
                          <MiniBadge tone="warning">Generic name</MiniBadge>
                        </Tip>
                        <MiniBadge tone="success">Char check ✓</MiniBadge>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-foreground">
                      {p.role}
                      {p.status === "error" && (
                        <div className="mt-1">
                          <MismatchTag text="Role missing" tip="Supply chain role not selected — required for GOTS Scope 4." />
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-foreground">{p.utilisation}</td>
                    <td className="px-3 py-2">
                      {hasDocOfType(p.id, "sds") ? (
                        <MiniBadge tone="success">Yes</MiniBadge>
                      ) : (
                        <MiniBadge tone="warning">No</MiniBadge>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {hasDocOfType(p.id, "product_checklist") ? (
                        <MiniBadge tone="success">Yes</MiniBadge>
                      ) : (
                        <MiniBadge tone="warning">No</MiniBadge>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <Tip text="Suggested using standardized prefix + company abbreviation + product category + sequence number.">
                          <span className="cursor-help font-mono text-[11px] text-info">
                            {p.suggested}
                          </span>
                        </Tip>
                        {!applied && (
                          <button
                            onClick={() => {
                              setProducts((prev) =>
                                prev.map((x, idx) => (idx === i ? { ...x, id: x.suggested } : x)),
                              );
                              showToast(`Applied: ${p.suggested}`, "success");
                            }}
                            className="inline-flex items-center gap-0.5 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-semibold text-foreground hover:bg-accent"
                          >
                            Apply
                          </button>
                        )}
                        {applied && <Check className="h-3 w-3 text-success" />}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <SeverityBadge variant={p.status === "error" ? "critical" : "warning"}>
                        {p.status === "error" ? "Incomplete" : "Missing utilisation"}
                      </SeverityBadge>
                      {p.status === "error" && (
                        <div className="mt-1 text-[10px] text-muted-foreground">
                          Naming incomplete · Type required
                        </div>
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <Field label="Product type (Colorant / Chemical Input)" value="— (not selected)" status="error" />
            {(() => {
              const sdsCount = products.filter((p) => hasDocOfType(p.id, "sds")).length;
              const chkCount = products.filter((p) => hasDocOfType(p.id, "product_checklist")).length;
              const total = products.length;
              const sdsAll = sdsCount === total;
              const chkAll = chkCount === total;
              return (
                <>
                  <Field
                    label="Safety Data Sheet added?"
                    value={`${sdsCount}/${total} products${sdsAll ? "" : ` — ${total - sdsCount} missing`}`}
                    status={sdsAll ? undefined : sdsCount === 0 ? "error" : "warn"}
                  />
                  <Field
                    label="Product Checklist added?"
                    value={`${chkCount}/${total} products${chkAll ? "" : ` — ${total - chkCount} missing`}`}
                    status={chkAll ? undefined : chkCount === 0 ? "error" : "warn"}
                  />
                </>
              );
            })()}
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Section 4 — Manufacturing Unit" issues={1} status="critical">
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="ETP — wastewater treatment" value="—" status="error" />
            <Field label="Process" value="Formulating" />
            <Field label="FTE" value="49" />
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Section 5 — Letter of Approval Validity" issues={2} status="critical">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="One Year" value="— (not ticked)" status="error" />
            <Field label="3 Year" value="— (not ticked)" status="error" />
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title="Section 6 — Certification History"
          issues={2}
          status="warning"
        >
          <div className="mb-2 flex flex-wrap gap-1.5">
            <MiniBadge tone="info"><History className="h-2.5 w-2.5" /> Previous certification found</MiniBadge>
            <MiniBadge tone="warning">Cross-body transfer</MiniBadge>
            <MiniBadge tone="warning">Requires prior audit history verification</MiniBadge>
            <MiniBadge tone="info">Check suspension / withdrawal record</MiniBadge>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Previously certified" value="Yes — by another party" />
            <Field label="Previous body" value="GCL International" />
            <Field label="Previous Reg. No." value="GOTS-GCL-4G4200089-01-2025" />
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <Field label="Valid until" value="2026" />
            <Field label="Approval ever denied?" value="— (unanswered)" status="warn" />
            <Field label="Approval ever withdrawn?" value="— (unanswered)" status="warn" />
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title="Section 7 — Other Certifications Held"
          issues={1}
          status="warning"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-foreground">
              ZDHC MRSL Conformance Level 3
            </span>
            <MiniBadge tone="info">External certification detected</MiniBadge>
            <button
              onClick={() => showToast("Verifying ZDHC certificate…", "info")}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-info hover:underline"
            >
              <ExternalLink className="h-3 w-3" /> Verify certificate
            </button>
          </div>
        </CollapsibleSection>
      </div>
    </div>
  );
}

function OtherCertificationsCard() {
  const showToast = useCaseStore((s) => s.showToast);
  const ticked = DECLARED_CERTS.filter((c) => c.ticked);
  const hasEcoPassport = ticked.some((c) => c.key === "oeko_eco_passport");
  const hasZdhcL3 = ticked.some((c) => c.key === "zdhc_l3");
  return (
    <section className="rounded-md border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">Other Certifications Declared</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Self-declared certifications from Section 7 of the application form.
          </p>
        </div>
        <MiniBadge tone="info">{ticked.length} declared</MiniBadge>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {ticked.map((c) => (
          <span
            key={c.key}
            className="inline-flex items-center gap-1 rounded-full border border-info/30 bg-info/10 px-2.5 py-0.5 text-[11px] font-medium text-info"
          >
            <CheckCircle2 className="h-3 w-3" /> {c.label}
          </span>
        ))}
      </div>
      {hasZdhcL3 && (
        <div className="mt-3 rounded border border-success/30 bg-success/5 px-3 py-2 text-[11px] text-foreground">
          <span className="font-semibold text-success">Risk reduction:</span>{" "}
          ZDHC MRSL Conformance Level 3 detected — applicant already meets stricter chemical compliance.
          Pre-screening risk score contribution reduced by one band.
        </div>
      )}
      {hasEcoPassport && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded border border-info/30 bg-info/5 px-3 py-2 text-[11px] text-foreground">
          <span>
            <span className="font-semibold text-info">Action:</span> Eco Passport by Oeko-Tex® declared — request
            certificate upload (it satisfies several GOTS requirements).
          </span>
          <button
            onClick={() => showToast("Upload request sent to applicant", "success")}
            className="rounded border border-info/40 bg-background px-2 py-0.5 text-[11px] font-semibold text-info hover:bg-info/10"
          >
            Request Eco Passport upload
          </button>
        </div>
      )}
    </section>
  );
}

function SignatureVerificationCard() {
  type Status = "Verified" | "New signatory" | "Could not verify";
  const [status, setStatus] = useState<Status>("New signatory");
  const tone = status === "Verified" ? "success" : status === "Could not verify" ? "critical" : "warning";
  return (
    <section className="rounded-md border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">Legal Representative Signature</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Signature image extracted from the signed application PDF.
          </p>
        </div>
        <MiniBadge tone={tone}>{status}</MiniBadge>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-[180px,1fr]">
        <div className="flex h-24 items-center justify-center rounded border border-dashed border-border bg-muted/20">
          <svg viewBox="0 0 180 60" className="h-16 w-40 text-foreground">
            <path
              d="M5 45 Q 20 5, 35 35 T 65 35 Q 80 50, 95 25 T 130 35 Q 150 15, 175 40"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </div>
        <div className="flex flex-col justify-between gap-2 text-xs">
          <div className="space-y-0.5 text-foreground">
            <div><span className="text-muted-foreground">Signed by:</span> Chandrahasan, GM</div>
            <div><span className="text-muted-foreground">Date on PDF:</span> 2026-04-18</div>
            <div><span className="text-muted-foreground">Compared against:</span> Prior application CU-GOTS-S4-2024-00389</div>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[11px] text-muted-foreground">Verification status:</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as Status)}
              className="rounded border border-border bg-background px-1.5 py-1 text-xs"
            >
              <option>Verified</option>
              <option>New signatory</option>
              <option>Could not verify</option>
            </select>
          </div>
          {status !== "Verified" && (
            <div className="rounded border border-warning/40 bg-warning/10 px-2 py-1.5 text-[11px] text-foreground">
              <AlertTriangle className="-mt-0.5 mr-1 inline h-3 w-3 text-warning" />
              Flagged as <strong>{status}</strong> — surfaced as a Warning in AI Review Findings.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function HCodeCrossCheckCard() {
  const substances = useCaseStore((s) => s.substances);
  const [expanded, setExpanded] = useState(false);

  const rows = substances.map((sub) => {
    const echa = ECHA_CANONICAL_HCODES[sub.cas];
    const sdsHCodes = sub.ghs.split(/,\s*/).filter(Boolean);
    if (!echa) return { sub, echa: null, missing: [] as string[], extra: [] as string[], ok: true };
    const missing = echa.hCodes.filter((h) => !sdsHCodes.includes(h));
    const extra = sdsHCodes.filter((h) => h !== "Not classified" && !echa.hCodes.includes(h));
    const ok = missing.length === 0 && extra.length === 0;
    return { sub, echa, missing, extra, ok };
  });
  const issues = rows.filter((r) => !r.ok);

  return (
    <section className="rounded-md border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">H-code Cross-check (ECHA Canonical vs SDS-declared)</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Each CAS number is validated against ECHA C&L Inventory canonical H-codes. Discrepancies are flagged.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <MiniBadge tone={issues.length > 0 ? "critical" : "success"}>
            {issues.length} discrepanc{issues.length === 1 ? "y" : "ies"}
          </MiniBadge>
          <button
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-info hover:underline"
          >
            <ChevronDown className={`h-3 w-3 transition-transform ${expanded ? "rotate-180" : ""}`} />
            {expanded ? "Collapse" : "Expand"}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="mt-4 overflow-x-auto rounded border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left">CAS</th>
                <th className="px-3 py-2 text-left">Substance</th>
                <th className="px-3 py-2 text-left">SDS H-codes</th>
                <th className="px-3 py-2 text-left">ECHA Canonical</th>
                <th className="px-3 py-2 text-left">Missing</th>
                <th className="px-3 py-2 text-left">Extra</th>
                <th className="px-3 py-2 text-left">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map(({ sub, echa, missing, extra, ok }) => (
                <tr key={sub.id} className={ok ? "" : "bg-destructive/5"}>
                  <td className="px-3 py-2 font-mono text-[11px]">{sub.cas}</td>
                  <td className="px-3 py-2 text-foreground">{sub.name}</td>
                  <td className="px-3 py-2 text-muted-foreground">{sub.ghs || "—"}</td>
                  <td className="px-3 py-2 text-muted-foreground">{echa ? echa.hCodes.join(", ") || "None" : <span className="italic">Not in ECHA DB</span>}</td>
                  <td className="px-3 py-2">
                    {missing.length > 0 ? (
                      <span className="font-medium text-destructive">{missing.join(", ")}</span>
                    ) : "—"}
                  </td>
                  <td className="px-3 py-2">
                    {extra.length > 0 ? (
                      <span className="font-medium text-warning">{extra.join(", ")}</span>
                    ) : "—"}
                  </td>
                  <td className="px-3 py-2">
                    <MiniBadge tone={ok ? "success" : "critical"}>
                      {ok ? "Match" : "Mismatch"}
                    </MiniBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!expanded && issues.length > 0 && (
        <div className="mt-3 rounded border border-destructive/30 bg-destructive/5 px-3 py-2 text-[11px] text-destructive">
          <AlertOctagon className="mr-1 inline h-3.5 w-3.5" />
          H-code mismatches found for: {issues.map((r) => r.sub.name).join(", ")}. Expand to review details.
        </div>
      )}
    </section>
  );
}

function BlacklistedCompanyCard({ companyName }: { companyName: string }) {
  const showToast = useCaseStore((s) => s.showToast);
  const nameLower = companyName.toLowerCase();
  const matches = BLACKLISTED_COMPANIES.filter((c) =>
    nameLower.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(nameLower.split(" ")[0].toLowerCase()),
  );
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="rounded-md border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-muted-foreground" />
          <div>
            <h2 className="text-sm font-semibold">Blacklisted Company Check</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Checked against GOTS Revocation Register, ECHA Non-Compliance DB, ZDHC Membership DB, EU Consumer Protection DB.
            </p>
          </div>
        </div>
        <MiniBadge tone={matches.length > 0 ? "critical" : "success"}>
          {matches.length > 0 ? `${matches.length} match` : "Clear"}
        </MiniBadge>
      </div>

      <div className="mt-3 rounded border border-border bg-muted/20 px-3 py-2 text-[11px]">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Checking:</span>
          <span className="font-semibold text-foreground">{companyName}</span>
          <MiniBadge tone={matches.length > 0 ? "critical" : "success"}>
            {matches.length > 0 ? "Listed" : "Not listed"}
          </MiniBadge>
        </div>
      </div>

      {matches.length > 0 && (
        <div className="mt-3 rounded border border-destructive/40 bg-destructive/10 p-3 text-[11px]">
          <div className="mb-2 flex items-center gap-2 font-semibold text-destructive">
            <AlertTriangle className="h-3.5 w-3.5" /> Company match found in blacklist databases
          </div>
          {matches.map((m) => (
            <div key={m.name} className="mb-1.5 rounded border border-destructive/20 bg-background px-2 py-1">
              <div><span className="font-medium text-foreground">{m.name}</span> — {m.reason}</div>
              <div className="text-muted-foreground">Source: {m.source} · Since: {m.since}</div>
            </div>
          ))}
        </div>
      )}

      {matches.length === 0 && (
        <div className="mt-3 flex items-center gap-2 text-[11px] text-success">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {companyName} not found in any monitored blacklist database. Last checked: {new Date().toISOString().slice(0, 10)}.
        </div>
      )}

      <div className="mt-3 border-t border-border pt-2">
        <button
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-info hover:underline"
        >
          <ChevronDown className={`h-3 w-3 transition-transform ${expanded ? "rotate-180" : ""}`} />
          View all {BLACKLISTED_COMPANIES.length} monitored companies
        </button>
        {expanded && (
          <div className="mt-2 overflow-x-auto rounded border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Company</th>
                  <th className="px-3 py-2 text-left">Reason</th>
                  <th className="px-3 py-2 text-left">Source</th>
                  <th className="px-3 py-2 text-left">Since</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {BLACKLISTED_COMPANIES.map((c) => (
                  <tr key={c.name}>
                    <td className="px-3 py-2 font-medium text-foreground">{c.name}</td>
                    <td className="px-3 py-2 text-muted-foreground">{c.reason}</td>
                    <td className="px-3 py-2 text-muted-foreground">{c.source}</td>
                    <td className="px-3 py-2 text-muted-foreground">{c.since}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <button
          onClick={() => showToast("Refreshing blacklist databases…", "info")}
          className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
        >
          <History className="h-3 w-3" /> Refresh databases
        </button>
      </div>
    </section>
  );
}

function ExportFindingsCard({ findings }: { findings: Finding[] }) {
  const showToast = useCaseStore((s) => s.showToast);
  const meta = useCaseStore((s) => s.meta);

  const exportCsv = () => {
    const header = ["Severity", "Title", "Field", "Source Rule", "Dismissed", "Dismiss Reason"];
    const rows = findings.map((f) => [
      f.severity,
      `"${f.title.replace(/"/g, '""')}"`,
      `"${f.field}"`,
      getSourceTag(f.field),
      f.dismissed ? "Yes" : "No",
      f.dismissReason ? `"${f.dismissReason}"` : "",
    ]);
    const csv = [header, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `AI_Findings_${meta.caseId}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("AI findings exported as CSV", "success");
  };

  const exportJson = () => {
    const data = findings.map((f) => ({
      id: f.id,
      severity: f.severity,
      title: f.title,
      field: f.field,
      sourceRule: getSourceTag(f.field),
      dismissed: !!f.dismissed,
      dismissReason: f.dismissReason ?? null,
    }));
    const blob = new Blob([JSON.stringify({ caseId: meta.caseId, exportedAt: new Date().toISOString(), findings: data }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `AI_Findings_${meta.caseId}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("AI findings exported as JSON", "success");
  };

  const active = findings.filter((f) => !f.dismissed);
  const dismissed = findings.filter((f) => f.dismissed);

  return (
    <section className="rounded-md border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">Export AI Findings</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Download all AI findings for manual review or external sharing. Includes severity, field reference, source rule, and dismiss reason.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <MiniBadge tone="critical">{active.filter((f) => f.severity === "critical").length} critical</MiniBadge>
          <MiniBadge tone="warning">{active.filter((f) => f.severity === "warning").length} warnings</MiniBadge>
          <MiniBadge tone="neutral">{dismissed.length} dismissed</MiniBadge>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
        <button
          onClick={exportJson}
          className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent"
        >
          <Download className="h-3.5 w-3.5" /> Export JSON
        </button>
        <span className="text-[11px] text-muted-foreground">
          {findings.length} total findings · Case {meta.caseId} · {meta.assessmentDate}
        </span>
      </div>
    </section>
  );
}

function ProductRulePacksCard() {
  const colorantRules = [
    "Extractable heavy metals (As, Pb, Cd, Hg, Cr(VI), Ni, Sb, Co) — within GOTS Annex 1 limits",
    "Aromatic amines from azo cleavage — 24 listed amines (EU Directive 2002/61/EC) not detectable",
    "Fastness properties — light, washing, rubbing meet minimum grades",
    "Banned dye list cross-check (e.g., disperse dyes with sensitisers)",
  ];
  const chemRules = [
    "GOTS restricted substances list",
    "ZDHC MRSL conformance",
    "ATE (LD50/LC50/EC50/IC50) thresholds",
    "Biodegradability and SVHC checks",
  ];
  return (
    <section className="rounded-md border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">Product-type Rule Packs</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Rule pack applied per product based on the Colorant / Chemical Input ticks.
          </p>
        </div>
      </div>
      <div className="mt-3 overflow-x-auto rounded border border-border">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Product</th>
              <th className="px-3 py-2 text-left">Type</th>
              <th className="px-3 py-2 text-left">Active rule pack(s)</th>
              <th className="px-3 py-2 text-left">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {Object.keys(PRODUCT_TYPES).map((pid) => {
              const types = PRODUCT_TYPES[pid];
              const both = types.length === 2;
              return (
                <tr key={pid}>
                  <td className="px-3 py-2 font-medium text-foreground">{pid}</td>
                  <td className="px-3 py-2"><ProductTypeBadge types={types} /></td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {both ? "Chemical Input baseline + Colorant additional checks" :
                      types[0] === "colorant" ? "Colorant rule pack" : "Chemical Input baseline"}
                  </td>
                  <td className="px-3 py-2"><MiniBadge tone="info">Active</MiniBadge></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded border border-purple-200 bg-purple-50/50 p-3">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-purple-800 ring-1 ring-purple-200">Colorant</span>
            <span className="text-[11px] font-semibold text-foreground">Additional checks</span>
          </div>
          <ul className="ml-4 list-disc space-y-0.5 text-[11px] text-foreground">
            {colorantRules.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </div>
        <div className="rounded border border-blue-200 bg-blue-50/50 p-3">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-blue-800 ring-1 ring-blue-200">Chemical Input</span>
            <span className="text-[11px] font-semibold text-foreground">Baseline checks</span>
          </div>
          <ul className="ml-4 list-disc space-y-0.5 text-[11px] text-foreground">
            {chemRules.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}
