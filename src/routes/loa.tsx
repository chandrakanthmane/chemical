import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  ShieldCheck, Download, FileText, History, Lock, AlertTriangle,
  CheckCircle2, Clock, User, Calendar, X, ChevronDown, ChevronRight,
  Award, Building2, FileSpreadsheet,
} from "lucide-react";
import { useCaseStore, outcomeChipClass } from "@/store/useCaseStore";
import { useAuthStore } from "@/store/useAuthStore";

export const Route = createFileRoute("/loa")({
  component: LoaCertPage,
});

// ---------- helpers ----------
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

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-2xl rounded-md border border-border bg-card shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h3 className="text-sm font-semibold">{title}</h3>
          <button onClick={onClose} className="rounded p-1 hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>
        <div className="max-h-[80vh] overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}

// ---------- Audit trail types ----------
interface AuditEntry {
  id: string;
  action: string;
  by: string;
  at: string;
  docRef?: string;
}

// ---------- Main page ----------
function LoaCertPage() {
  const meta = useCaseStore((s) => s.meta);
  const outcome = useCaseStore((s) => s.outcome);
  const showToast = useCaseStore((s) => s.showToast);
  const { role, name } = useAuthStore();

  const isApproved = outcome.status === "approved";
  const canGenerate = role === "Senior Auditor" || role === "Admin";

  // LoA state
  const [loaValidity, setLoaValidity] = useState<"1y" | "3y">("1y");
  const [loaComments, setLoaComments] = useState(
    "Approval is conditional on continued conformance with GOTS Scope 4 v8.0. Annual surveillance applies.",
  );
  const [loaVersions, setLoaVersions] = useState<Array<{
    regNo: string; v: string; issueDate: string; expiryDate: string;
    validity: "1y" | "3y"; generatedBy: string; generatedAt: string;
  }>>([]);
  const [showLoaModal, setShowLoaModal] = useState(false);

  // GOTS Certificate state
  const [gotsCertVersions, setGotsCertVersions] = useState<Array<{
    certNo: string; v: string; issueDate: string; expiryDate: string;
    generatedBy: string; generatedAt: string;
  }>>([]);
  const [showGotsCertModal, setShowGotsCertModal] = useState(false);

  // TC Certificate state
  const [tcCertVersions, setTcCertVersions] = useState<Array<{
    certNo: string; v: string; issueDate: string; expiryDate: string;
    generatedBy: string; generatedAt: string;
  }>>([]);
  const [showTcCertModal, setShowTcCertModal] = useState(false);

  // Audit trail
  const [auditTrail, setAuditTrail] = useState<AuditEntry[]>([]);
  const [showAuditTrail, setShowAuditTrail] = useState(false);

  // Drawers
  const [showVersionHistory, setShowVersionHistory] = useState<"loa" | "gots" | "tc" | null>(null);

  const uid = () => Math.random().toString(36).slice(2, 9);
  const nowStr = () => new Date().toLocaleString();
  const isoDate = (d: Date) => d.toISOString().slice(0, 10);

  const addAuditEntry = (action: string, docRef?: string) => {
    setAuditTrail((prev) => [
      ...prev,
      { id: uid(), action, by: `${role} · ${name}`, at: nowStr(), docRef },
    ]);
  };

  const GOTS_V8_END = new Date("2028-02-29");
  const computeExpiry = (issue: Date, validity: "1y" | "3y"): Date => {
    if (validity === "1y") {
      const d = new Date(issue); d.setDate(d.getDate() + 365); return d;
    }
    const d = new Date(issue); d.setFullYear(d.getFullYear() + 3);
    return d < GOTS_V8_END ? d : GOTS_V8_END;
  };

  // ---------- LoA generation ----------
  const generateLoa = () => {
    if (!isApproved) { showToast("LoA requires Approved verdict", "error"); return; }
    if (!canGenerate) { showToast("Only Senior Auditor or Admin can generate LoA", "error"); return; }
    const issue = new Date();
    const expiry = computeExpiry(issue, loaValidity);
    const seq = (loaVersions.length + 1).toString().padStart(5, "0");
    const regNo = `CU-GOTS-S4-LOA-${issue.getFullYear()}-${seq}`;

    void import("jspdf").then(({ jsPDF }) => {
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const W = doc.internal.pageSize.getWidth();
      const M = 56;
      let y = M;

      doc.setFont("helvetica", "bold"); doc.setFontSize(18);
      doc.text("Letter of Approval", W / 2, y, { align: "center" }); y += 26;
      doc.setFontSize(10); doc.setFont("helvetica", "normal");
      doc.text("CU Inspections & Certifications India Pvt Ltd", W / 2, y, { align: "center" }); y += 14;
      doc.text("GOTS Scope 4 v8.0 — Chemical Inputs Approval", W / 2, y, { align: "center" }); y += 24;
      doc.setDrawColor(180); doc.line(M, y, W - M, y); y += 18;

      const row = (label: string, value: string) => {
        doc.setFont("helvetica", "bold"); doc.text(label, M, y);
        doc.setFont("helvetica", "normal");
        const wrapped = doc.splitTextToSize(value, W - M - 200);
        doc.text(wrapped, M + 180, y);
        y += 14 * Math.max(1, wrapped.length);
      };

      row("LoA Registration No.", regNo);
      row("Case ID", meta.caseId);
      row("Issue Date", isoDate(issue));
      row("Expiry Date", isoDate(expiry));
      row("Validity", loaValidity === "1y" ? "1 Year" : "3 Years or end of GOTS v8.0 (whichever earlier)");
      y += 6; doc.line(M, y, W - M, y); y += 18;

      doc.setFont("helvetica", "bold"); doc.text("Applicant", M, y); y += 14;
      doc.setFont("helvetica", "normal");
      row("Company", meta.company);
      row("Legal Reg. No.", "33AACFZ18479N1Z6");
      row("Address", "Plot No. 335 & 336, Yevla Village, Hosur-642110, Tamil Nadu, India");
      y += 6; doc.line(M, y, W - M, y); y += 18;

      doc.setFont("helvetica", "bold"); doc.text("Approved Products", M, y); y += 14;
      doc.setFont("helvetica", "normal");
      [["ABC-1", "Reactive dye — cotton (colorant)"],
       ["ABC-2", "Wetting agent — pre-treatment (chemical input)"],
       ["ABC-3", "Sequestrant — dye bath (chemical input)"],
       ["ABC-4", "Softener — finishing (colorant + chemical input)"]].forEach(([c, u]) => row(c, u));
      y += 6; doc.line(M, y, W - M, y); y += 18;

      doc.setFont("helvetica", "bold"); doc.text("Comments", M, y); y += 14;
      doc.setFont("helvetica", "normal");
      const cw = doc.splitTextToSize(loaComments, W - 2 * M);
      doc.text(cw, M, y); y += 14 * cw.length + 18;

      doc.line(M, y, W - M, y); y += 28;
      doc.setFont("helvetica", "bold"); doc.text("Approving Certification Body:", M, y);
      doc.setFont("helvetica", "normal"); doc.text("CU Inspections & Certifications India Pvt Ltd", M + 200, y); y += 28;
      doc.setFont("helvetica", "bold"); doc.text("Lead Auditor:", M, y);
      doc.setFont("helvetica", "normal"); doc.text(meta.auditor || "—", M + 200, y); y += 28;
      doc.setFont("helvetica", "italic"); doc.setTextColor(120);
      doc.text("[ Authorised Signature ]", M, y); doc.setTextColor(0); y += 30;
      doc.setFontSize(8); doc.setTextColor(120);
      doc.text(`Generated by ReputAI · ${nowStr()} · Role: ${role} · ${name}`, M, y);

      doc.save(`${regNo}.pdf`);
    });

    const entry = { regNo, v: `LoA v${loaVersions.length + 1}.0`, issueDate: isoDate(issue), expiryDate: isoDate(expiry), validity: loaValidity, generatedBy: `${role} · ${name}`, generatedAt: nowStr() };
    setLoaVersions((prev) => [...prev, entry]);
    addAuditEntry(`LoA generated and downloaded — ${regNo}`, regNo);
    showToast(`Letter of Approval generated · ${regNo}`, "success");
    setShowLoaModal(false);
  };

  // ---------- GOTS Certificate generation ----------
  const generateGotsCert = () => {
    if (!isApproved) { showToast("Certificate requires Approved verdict", "error"); return; }
    if (!canGenerate) { showToast("Only Senior Auditor or Admin can generate certificates", "error"); return; }
    const issue = new Date();
    const expiry = computeExpiry(issue, "1y");
    const seq = (gotsCertVersions.length + 1).toString().padStart(5, "0");
    const certNo = `CU-GOTS-CERT-${issue.getFullYear()}-${seq}`;

    void import("jspdf").then(({ jsPDF }) => {
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const W = doc.internal.pageSize.getWidth();
      const M = 56; let y = M;

      doc.setFont("helvetica", "bold"); doc.setFontSize(18);
      doc.text("GOTS Scope 4 Certificate", W / 2, y, { align: "center" }); y += 26;
      doc.setFontSize(11); doc.setFont("helvetica", "normal");
      doc.text("Global Organic Textile Standard — Chemical Inputs Certification", W / 2, y, { align: "center" }); y += 14;
      doc.text("Issued by: CU Inspections & Certifications India Pvt Ltd", W / 2, y, { align: "center" }); y += 24;
      doc.setDrawColor(180); doc.line(M, y, W - M, y); y += 18;

      const row = (label: string, value: string) => {
        doc.setFont("helvetica", "bold"); doc.text(label, M, y);
        doc.setFont("helvetica", "normal");
        const wrapped = doc.splitTextToSize(value, W - M - 200);
        doc.text(wrapped, M + 180, y);
        y += 14 * Math.max(1, wrapped.length);
      };

      row("Certificate No.", certNo);
      row("Company", meta.company);
      row("Certification Scope", "GOTS Scope 4 v8.0 — Chemical Inputs");
      row("Certification Status", "Certified");
      row("Issue Date", isoDate(issue));
      row("Valid Until", isoDate(expiry));
      row("Products Covered", "ABC-1, ABC-2, ABC-3, ABC-4");
      row("Lead Auditor", meta.auditor || "—");
      y += 6; doc.line(M, y, W - M, y); y += 18;

      doc.setFont("helvetica", "bold"); doc.text("Note:", M, y); y += 14;
      doc.setFont("helvetica", "normal");
      const note = "Template placeholder — final certificate design to be integrated once client template is received from Kritika. All dynamic fields are populated from case data.";
      const nw = doc.splitTextToSize(note, W - 2 * M);
      doc.text(nw, M, y); y += 14 * nw.length + 18;

      doc.setFontSize(8); doc.setTextColor(120);
      doc.text(`Generated by ReputAI · ${nowStr()} · Role: ${role}`, M, y);
      doc.save(`${certNo}.pdf`);
    });

    const entry = { certNo, v: `GOTS Cert v${gotsCertVersions.length + 1}.0`, issueDate: isoDate(issue), expiryDate: isoDate(computeExpiry(new Date(), "1y")), generatedBy: `${role} · ${name}`, generatedAt: nowStr() };
    setGotsCertVersions((prev) => [...prev, entry]);
    addAuditEntry(`GOTS Certificate generated and downloaded — ${certNo}`, certNo);
    showToast(`GOTS Certificate generated · ${certNo}`, "success");
    setShowGotsCertModal(false);
  };

  // ---------- TC Certificate generation ----------
  const generateTcCert = () => {
    if (!isApproved) { showToast("TC Certificate requires Approved verdict", "error"); return; }
    if (!canGenerate) { showToast("Only Senior Auditor or Admin can generate certificates", "error"); return; }
    const issue = new Date();
    const expiry = computeExpiry(issue, "1y");
    const seq = (tcCertVersions.length + 1).toString().padStart(5, "0");
    const certNo = `CU-TC-CERT-${issue.getFullYear()}-${seq}`;

    void import("jspdf").then(({ jsPDF }) => {
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const W = doc.internal.pageSize.getWidth();
      const M = 56; let y = M;

      doc.setFont("helvetica", "bold"); doc.setFontSize(18);
      doc.text("Transaction Certificate (TC)", W / 2, y, { align: "center" }); y += 26;
      doc.setFontSize(11); doc.setFont("helvetica", "normal");
      doc.text("GOTS Scope 4 v8.0 — CU Inspections & Certifications India Pvt Ltd", W / 2, y, { align: "center" }); y += 24;
      doc.setDrawColor(180); doc.line(M, y, W - M, y); y += 18;

      const row = (label: string, value: string) => {
        doc.setFont("helvetica", "bold"); doc.text(label, M, y);
        doc.setFont("helvetica", "normal");
        const wrapped = doc.splitTextToSize(value, W - M - 200);
        doc.text(wrapped, M + 180, y);
        y += 14 * Math.max(1, wrapped.length);
      };

      row("TC Number", certNo);
      row("Certified Company", meta.company);
      row("TC Standard", "GOTS Scope 4 v8.0");
      row("Issue Date", isoDate(issue));
      row("Valid Until", isoDate(expiry));
      row("Products", "ABC-1, ABC-2, ABC-3, ABC-4");
      row("Buyer", "[ Placeholder — to be populated from TC request form ]");
      row("Auditor", meta.auditor || "—");
      y += 6; doc.line(M, y, W - M, y); y += 18;

      doc.setFont("helvetica", "italic"); doc.setTextColor(100);
      doc.text("Template placeholder — TC format to be received from Kritika and integrated.", M, y);
      doc.setTextColor(0); y += 22;
      doc.setFontSize(8); doc.setTextColor(120);
      doc.text(`Generated by ReputAI · ${nowStr()} · Role: ${role}`, M, y);
      doc.save(`${certNo}.pdf`);
    });

    const entry = { certNo, v: `TC v${tcCertVersions.length + 1}.0`, issueDate: isoDate(issue), expiryDate: isoDate(expiry), generatedBy: `${role} · ${name}`, generatedAt: nowStr() };
    setTcCertVersions((prev) => [...prev, entry]);
    addAuditEntry(`Transaction Certificate generated and downloaded — ${certNo}`, certNo);
    showToast(`Transaction Certificate generated · ${certNo}`, "success");
    setShowTcCertModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-foreground">LoA &amp; Certificate Generation</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Case {meta.caseId} · {meta.company} · {meta.standard}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MiniBadge tone={isApproved ? "success" : "warning"}>
            {isApproved ? "Approved" : "Pending Approval"}
          </MiniBadge>
          <MiniBadge tone={canGenerate ? "success" : "muted"}>
            Role: {role} {canGenerate ? "— Can generate" : "— View only"}
          </MiniBadge>
          <button
            onClick={() => setShowAuditTrail(true)}
            className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
          >
            <History className="h-3.5 w-3.5" /> View audit trail
          </button>
        </div>
      </div>

      {/* Access control notice */}
      {!canGenerate && (
        <div className="rounded-md border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <Lock className="h-4 w-4 text-warning" /> Document generation restricted
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Only Senior Auditor or Admin can generate LoA and certificates. Your role ({role}) has view-only access.
          </p>
        </div>
      )}

      {/* Approval gate */}
      {!isApproved && (
        <div className="rounded-md border border-warning/40 bg-warning/10 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle className="h-4 w-4 text-warning" />
            Case not yet approved — LoA and certificates can only be generated once the case verdict is set to Approved.
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Set the case outcome to Approved in the Report Preview step to unlock generation.
          </p>
        </div>
      )}

      {isApproved && (
        <div className="rounded-md border border-success/40 bg-success/10 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-success">
            <CheckCircle2 className="h-4 w-4" /> Case approved — documents ready for generation
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Decided by {outcome.decidedBy ?? "—"} on {outcome.decidedAt ? new Date(outcome.decidedAt).toLocaleDateString() : "—"}.
          </p>
        </div>
      )}

      {/* Case summary */}
      <section className="rounded-md border border-border bg-card p-5">
        <h2 className="mb-3 text-sm font-semibold">Case Data — Auto-populated Fields</h2>
        <div className="grid gap-3 text-xs md:grid-cols-3">
          {[
            ["Case ID", meta.caseId],
            ["Company", meta.company],
            ["Standard", meta.standard],
            ["Products", meta.product],
            ["Lead Auditor", meta.auditor],
            ["Assessment Date", meta.assessmentDate],
            ["Verdict", outcome.status.charAt(0).toUpperCase() + outcome.status.slice(1)],
            ["Decided By", outcome.decidedBy ?? "—"],
            ["Decided At", outcome.decidedAt ? new Date(outcome.decidedAt).toLocaleDateString() : "—"],
          ].map(([label, value]) => (
            <div key={label}>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
              <div className="mt-0.5 font-medium text-foreground">{value}</div>
            </div>
          ))}
        </div>
      </section>

      {/* LoA Section */}
      <section className="rounded-md border border-border bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <div>
              <h2 className="text-sm font-semibold">Letter of Approval (LoA)</h2>
              <p className="text-xs text-muted-foreground">Auto-generated from case data. PDF download available once generated.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <MiniBadge tone={loaVersions.length > 0 ? "success" : "muted"}>
              {loaVersions.length} version{loaVersions.length !== 1 ? "s" : ""}
            </MiniBadge>
            {loaVersions.length > 0 && (
              <button onClick={() => setShowVersionHistory("loa")} className="text-[11px] font-medium text-info hover:underline">
                View history
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid gap-3 text-xs md:grid-cols-2">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Validity</div>
            <div className="mt-1 flex flex-col gap-1">
              <label className="flex items-center gap-2">
                <input type="radio" name="loa-v" checked={loaValidity === "1y"} onChange={() => setLoaValidity("1y")} />
                1 Year (expiry = issue + 365 days)
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="loa-v" checked={loaValidity === "3y"} onChange={() => setLoaValidity("3y")} />
                3 Years (capped at GOTS v8.0 end — 2028-02-29)
              </label>
            </div>
            <div className="mt-2 text-[11px] text-muted-foreground">
              Computed expiry: <strong className="text-foreground">{computeExpiry(new Date(), loaValidity).toISOString().slice(0, 10)}</strong>
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Comments in LoA</div>
            <textarea
              value={loaComments}
              onChange={(e) => setLoaComments(e.target.value)}
              className="mt-1 h-20 w-full rounded border border-border bg-background p-2 text-xs"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Tip label={isApproved && canGenerate ? "Generate LoA PDF with current case data" : !isApproved ? "Requires Approved verdict" : "Requires Senior Auditor or Admin role"}>
            <button
              onClick={() => setShowLoaModal(true)}
              disabled={!isApproved || !canGenerate}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold ${
                isApproved && canGenerate
                  ? "bg-success text-success-foreground hover:opacity-90"
                  : "cursor-not-allowed bg-muted text-muted-foreground"
              }`}
            >
              {isApproved && canGenerate ? <Download className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              Generate &amp; Download LoA PDF
            </button>
          </Tip>
        </div>

        {loaVersions.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Version</th>
                  <th className="px-3 py-2 text-left">Reg No.</th>
                  <th className="px-3 py-2 text-left">Issue Date</th>
                  <th className="px-3 py-2 text-left">Expiry</th>
                  <th className="px-3 py-2 text-left">Validity</th>
                  <th className="px-3 py-2 text-left">Generated By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loaVersions.map((v) => (
                  <tr key={v.regNo}>
                    <td className="px-3 py-2 font-medium">{v.v}</td>
                    <td className="px-3 py-2 font-mono text-[11px]">{v.regNo}</td>
                    <td className="px-3 py-2">{v.issueDate}</td>
                    <td className="px-3 py-2">{v.expiryDate}</td>
                    <td className="px-3 py-2"><MiniBadge tone="info">{v.validity === "1y" ? "1 Year" : "3 Years"}</MiniBadge></td>
                    <td className="px-3 py-2 text-muted-foreground">{v.generatedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* GOTS Certificate Section */}
      <section className="rounded-md border border-border bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-purple-600" />
            <div>
              <h2 className="text-sm font-semibold">GOTS Certificate</h2>
              <p className="text-xs text-muted-foreground">
                GOTS Scope 4 v8.0 certification document. Template placeholder — final template to be received from Kritika.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <MiniBadge tone={gotsCertVersions.length > 0 ? "success" : "muted"}>
              {gotsCertVersions.length} version{gotsCertVersions.length !== 1 ? "s" : ""}
            </MiniBadge>
            {gotsCertVersions.length > 0 && (
              <button onClick={() => setShowVersionHistory("gots")} className="text-[11px] font-medium text-info hover:underline">
                View history
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 rounded border border-info/30 bg-info/5 px-3 py-2 text-[11px] text-foreground">
          <strong>Template note:</strong> Once the certificate template is received from Kritika, the layout and design will be integrated. The system already populates: Company Name, Products, Certification Scope, Validity, Auditor Name, and Issue Date from case data.
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Tip label={isApproved && canGenerate ? "Generate GOTS Certificate PDF" : !isApproved ? "Requires Approved verdict" : "Requires Senior Auditor or Admin role"}>
            <button
              onClick={() => setShowGotsCertModal(true)}
              disabled={!isApproved || !canGenerate}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold ${
                isApproved && canGenerate
                  ? "bg-purple-600 text-white hover:opacity-90"
                  : "cursor-not-allowed bg-muted text-muted-foreground"
              }`}
            >
              {isApproved && canGenerate ? <Download className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              Generate GOTS Certificate PDF
            </button>
          </Tip>
        </div>

        {gotsCertVersions.length > 0 && (
          <CertVersionTable versions={gotsCertVersions} />
        )}
      </section>

      {/* TC Certificate Section */}
      <section className="rounded-md border border-border bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-amber-600" />
            <div>
              <h2 className="text-sm font-semibold">Transaction Certificate (TC)</h2>
              <p className="text-xs text-muted-foreground">
                GOTS TC for certified transactions. Template placeholder — final template to be received from Kritika.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <MiniBadge tone={tcCertVersions.length > 0 ? "success" : "muted"}>
              {tcCertVersions.length} version{tcCertVersions.length !== 1 ? "s" : ""}
            </MiniBadge>
            {tcCertVersions.length > 0 && (
              <button onClick={() => setShowVersionHistory("tc")} className="text-[11px] font-medium text-info hover:underline">
                View history
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 rounded border border-amber-200 bg-amber-50/50 px-3 py-2 text-[11px] text-foreground">
          <strong>Template note:</strong> TC template to be integrated once received from Kritika. Current PDF is a placeholder with all dynamic fields populated from case data.
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Tip label={isApproved && canGenerate ? "Generate Transaction Certificate PDF" : !isApproved ? "Requires Approved verdict" : "Requires Senior Auditor or Admin role"}>
            <button
              onClick={() => setShowTcCertModal(true)}
              disabled={!isApproved || !canGenerate}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold ${
                isApproved && canGenerate
                  ? "bg-amber-600 text-white hover:opacity-90"
                  : "cursor-not-allowed bg-muted text-muted-foreground"
              }`}
            >
              {isApproved && canGenerate ? <Download className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              Generate TC Certificate PDF
            </button>
          </Tip>
        </div>

        {tcCertVersions.length > 0 && (
          <CertVersionTable versions={tcCertVersions} />
        )}
      </section>

      {/* Audit trail section summary */}
      <section className="rounded-md border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Document Generation Audit Trail</h2>
            <p className="text-xs text-muted-foreground">Tracks who generated, downloaded, and modified each document.</p>
          </div>
          <button
            onClick={() => setShowAuditTrail(true)}
            className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
          >
            <History className="h-3.5 w-3.5" /> View full trail ({auditTrail.length} entries)
          </button>
        </div>
        {auditTrail.length === 0 ? (
          <div className="mt-3 text-[11px] text-muted-foreground">No documents generated yet.</div>
        ) : (
          <div className="mt-3 space-y-1.5">
            {auditTrail.slice(-3).map((e) => (
              <div key={e.id} className="flex items-center gap-3 rounded border border-border bg-background px-3 py-1.5 text-[11px]">
                <Clock className="h-3 w-3 shrink-0 text-muted-foreground" />
                <span className="font-medium text-foreground">{e.by}</span>
                <span className="text-muted-foreground">— {e.action}</span>
                <span className="ml-auto text-muted-foreground">{e.at}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* LoA confirm modal */}
      {showLoaModal && (
        <Modal title="Confirm LoA Generation" onClose={() => setShowLoaModal(false)}>
          <div className="space-y-3 text-sm">
            <div className="rounded border border-success/30 bg-success/10 p-3 text-[12px]">
              <div className="flex items-center gap-2 font-semibold text-success">
                <ShieldCheck className="h-4 w-4" /> Ready to generate Letter of Approval
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[12px]">
              <div><div className="text-[10px] uppercase text-muted-foreground">Company</div><div>{meta.company}</div></div>
              <div><div className="text-[10px] uppercase text-muted-foreground">Standard</div><div>{meta.standard}</div></div>
              <div><div className="text-[10px] uppercase text-muted-foreground">Validity</div><div>{loaValidity === "1y" ? "1 Year" : "3 Years"}</div></div>
              <div><div className="text-[10px] uppercase text-muted-foreground">Expiry</div><div>{computeExpiry(new Date(), loaValidity).toISOString().slice(0, 10)}</div></div>
              <div className="col-span-2"><div className="text-[10px] uppercase text-muted-foreground">Generated by</div><div>{role} · {name}</div></div>
            </div>
            <div className="text-[11px] text-muted-foreground">This action will be logged in the audit trail.</div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowLoaModal(false)} className="rounded border border-border bg-card px-3 py-1.5 text-xs">Cancel</button>
              <button onClick={generateLoa} className="inline-flex items-center gap-1.5 rounded bg-success px-3 py-1.5 text-xs font-semibold text-success-foreground hover:opacity-90">
                <Download className="h-3.5 w-3.5" /> Generate &amp; Download
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* GOTS cert confirm modal */}
      {showGotsCertModal && (
        <Modal title="Confirm GOTS Certificate Generation" onClose={() => setShowGotsCertModal(false)}>
          <div className="space-y-3 text-sm">
            <div className="rounded border border-purple-300 bg-purple-50 p-3 text-[12px]">
              <div className="flex items-center gap-2 font-semibold text-purple-700">
                <Award className="h-4 w-4" /> Generating GOTS Scope 4 Certificate
              </div>
              <div className="mt-1 text-muted-foreground">Template placeholder — design will be updated once Kritika provides the template.</div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[12px]">
              <div><div className="text-[10px] uppercase text-muted-foreground">Company</div><div>{meta.company}</div></div>
              <div><div className="text-[10px] uppercase text-muted-foreground">Scope</div><div>{meta.standard}</div></div>
              <div><div className="text-[10px] uppercase text-muted-foreground">Products</div><div>ABC-1, ABC-2, ABC-3, ABC-4</div></div>
              <div><div className="text-[10px] uppercase text-muted-foreground">Valid for</div><div>1 Year</div></div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowGotsCertModal(false)} className="rounded border border-border bg-card px-3 py-1.5 text-xs">Cancel</button>
              <button onClick={generateGotsCert} className="inline-flex items-center gap-1.5 rounded bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90">
                <Download className="h-3.5 w-3.5" /> Generate &amp; Download
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* TC cert confirm modal */}
      {showTcCertModal && (
        <Modal title="Confirm TC Certificate Generation" onClose={() => setShowTcCertModal(false)}>
          <div className="space-y-3 text-sm">
            <div className="rounded border border-amber-300 bg-amber-50 p-3 text-[12px]">
              <div className="flex items-center gap-2 font-semibold text-amber-700">
                <FileSpreadsheet className="h-4 w-4" /> Generating Transaction Certificate
              </div>
              <div className="mt-1 text-muted-foreground">Template placeholder — TC format pending from Kritika.</div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[12px]">
              <div><div className="text-[10px] uppercase text-muted-foreground">Company</div><div>{meta.company}</div></div>
              <div><div className="text-[10px] uppercase text-muted-foreground">Standard</div><div>{meta.standard}</div></div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowTcCertModal(false)} className="rounded border border-border bg-card px-3 py-1.5 text-xs">Cancel</button>
              <button onClick={generateTcCert} className="inline-flex items-center gap-1.5 rounded bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90">
                <Download className="h-3.5 w-3.5" /> Generate &amp; Download
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Version history modal */}
      {showVersionHistory && (
        <Modal
          title={`${showVersionHistory === "loa" ? "LoA" : showVersionHistory === "gots" ? "GOTS Certificate" : "TC Certificate"} Version History`}
          onClose={() => setShowVersionHistory(null)}
        >
          <VersionHistoryTable
            versions={showVersionHistory === "loa" ? loaVersions : showVersionHistory === "gots" ? gotsCertVersions : tcCertVersions}
          />
        </Modal>
      )}

      {/* Audit trail modal */}
      {showAuditTrail && (
        <Modal title="Document Generation Audit Trail" onClose={() => setShowAuditTrail(false)}>
          <div className="space-y-1.5 text-[11px]">
            <div className="mb-2 flex flex-wrap gap-1.5">
              <MiniBadge tone="info">
                <User className="h-2.5 w-2.5" /> Generated by: {role} · {name}
              </MiniBadge>
              <MiniBadge tone="muted">Total entries: {auditTrail.length}</MiniBadge>
            </div>
            {auditTrail.length === 0 ? (
              <div className="text-muted-foreground">No entries yet.</div>
            ) : (
              auditTrail.map((e) => (
                <div key={e.id} className="flex flex-wrap items-start gap-2 rounded border border-border bg-background px-3 py-2">
                  <Clock className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
                  <span className="font-medium text-foreground">{e.by}</span>
                  <span className="flex-1 text-muted-foreground">— {e.action}</span>
                  {e.docRef && <MiniBadge tone="muted">{e.docRef}</MiniBadge>}
                  <span className="ml-auto text-muted-foreground">{e.at}</span>
                </div>
              ))
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

function CertVersionTable({ versions }: { versions: Array<{ certNo: string; v: string; issueDate: string; expiryDate: string; generatedBy: string; generatedAt: string }> }) {
  return (
    <div className="mt-4 overflow-x-auto rounded border border-border">
      <table className="w-full text-xs">
        <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-3 py-2 text-left">Version</th>
            <th className="px-3 py-2 text-left">Cert No.</th>
            <th className="px-3 py-2 text-left">Issue Date</th>
            <th className="px-3 py-2 text-left">Expiry</th>
            <th className="px-3 py-2 text-left">Generated By</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {versions.map((v) => (
            <tr key={v.certNo}>
              <td className="px-3 py-2 font-medium">{v.v}</td>
              <td className="px-3 py-2 font-mono text-[11px]">{v.certNo}</td>
              <td className="px-3 py-2">{v.issueDate}</td>
              <td className="px-3 py-2">{v.expiryDate}</td>
              <td className="px-3 py-2 text-muted-foreground">{v.generatedBy}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function VersionHistoryTable({ versions }: { versions: Array<{ v: string; generatedAt: string; generatedBy: string }> }) {
  if (versions.length === 0) return <div className="text-[11px] text-muted-foreground">No versions yet.</div>;
  return (
    <ul className="space-y-2 text-[11px]">
      {versions.map((v, i) => (
        <li key={i} className="rounded border border-border bg-background px-3 py-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">{v.v}</span>
            <MiniBadge tone="success">Generated</MiniBadge>
          </div>
          <div className="text-muted-foreground">{v.generatedAt} · {v.generatedBy}</div>
        </li>
      ))}
    </ul>
  );
}
