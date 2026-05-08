import { create } from "zustand";

// ---------- Types ----------
export type Severity = "critical" | "warning" | "info";

export type CaseOutcome =
  | "pending"
  | "approved"
  | "disapproved"
  | "clarify"
  | "hold"
  | "withdrawn";

export interface CaseOutcomeState {
  status: CaseOutcome;
  reason?: string;            // withdrawal reason or hold reason
  holdDays?: number;          // configurable hold window (default 30)
  holdStartedAt?: string;     // ISO
  decidedAt?: string;         // ISO
  decidedBy?: string;
}

export const OUTCOME_LABEL: Record<CaseOutcome, string> = {
  pending: "Pending",
  approved: "Approved",
  disapproved: "Disapproved",
  clarify: "Requires Clarification",
  hold: "Hold — Insufficient Documents",
  withdrawn: "Withdrawn by Applicant",
};

export function outcomeChipClass(o: CaseOutcome): string {
  switch (o) {
    case "approved": return "bg-green-100 text-green-700 border-green-200";
    case "disapproved": return "bg-red-100 text-red-700 border-red-200";
    case "clarify": return "bg-blue-100 text-blue-700 border-blue-200";
    case "hold": return "bg-amber-100 text-amber-800 border-amber-300";
    case "withdrawn": return "bg-gray-200 text-gray-700 border-gray-300";
    default: return "bg-muted text-muted-foreground border-border";
  }
}

export type DocType =
  | "application"
  | "sds"
  | "tds"
  | "nabl_iso17025"
  | "eco_passport"
  | "zdhc_mrsl"
  | "declaration_absence"
  | "product_checklist"
  | "registration_certificate"
  | "external_certification"
  | "supportive"
  | "other";

export type ExtractionStatus = "extracted" | "processing" | "pending" | "failed";

export interface CaseDocument {
  id: string;
  name: string;
  size: number; // bytes
  uploadedAt: string; // ISO
  kind: "application" | "sds" | "other"; // legacy bucket
  docType?: DocType;             // user-overridable detected type
  linkedProduct?: string | null; // e.g. "ABC-1"
  extraction?: ExtractionStatus;
}

export const DOC_TYPE_LABEL: Record<DocType, string> = {
  application: "Application Form",
  sds: "SDS / MSDS",
  tds: "TDS (Technical Data Sheet)",
  nabl_iso17025: "NABL / ISO 17025 Test Report",
  eco_passport: "Eco Passport (Oeko-Tex)",
  zdhc_mrsl: "ZDHC MRSL Test Report",
  declaration_absence: "Declaration of Absence of Prohibited Ingredients",
  product_checklist: "Product Checklist",
  registration_certificate: "Registration Certificate",
  external_certification: "External Certification Report",
  supportive: "Additional Supportive Document",
  other: "Other",
};

export function detectDocType(name: string): DocType {
  const n = name.toLowerCase();
  if (/(^|[_\- ])(sds|msds)/.test(n)) return "sds";
  if (/\btds\b|technical[_\- ]data/.test(n)) return "tds";
  if (/nabl|iso[_\- ]?17025/.test(n)) return "nabl_iso17025";
  if (/eco[_\- ]?passport|oeko/.test(n)) return "eco_passport";
  if (/zdhc|mrsl/.test(n)) return "zdhc_mrsl";
  if (/declaration|absence|prohibit/.test(n)) return "declaration_absence";
  if (/checklist/.test(n)) return "product_checklist";
  if (/registration|incorporation/.test(n)) return "registration_certificate";
  if (/certificat|gots|certif/.test(n)) return "external_certification";
  if (/application|form/.test(n)) return "application";
  return "supportive";
}

export function detectLinkedProduct(name: string): string | null {
  const m = name.match(/ABC[-_ ]?([1-9])/i);
  return m ? `ABC-${m[1]}` : null;
}

export interface Finding {
  id: string;
  severity: Severity;
  title: string;
  field: string;
  dismissed?: boolean;
  dismissReason?: string;
}

export type StepKey = "application" | "sds" | "calculation" | "checklist" | "report" | "onsite";

export interface StepConfirmation {
  status: "pending" | "confirmed" | "flagged";
  note?: string;
  at?: string;
}

export type SubstanceStatus = "pass" | "fail" | "flagged";

export interface Substance {
  id: string;
  cas: string;
  name: string;
  concentration: string;
  ghs: string;
  flag: string;
  status: SubstanceStatus;
}

export interface ToxParam {
  id: "ld50" | "lc50" | "ec50" | "ic50";
  name: string;
  unit: string;
  value: number;
  threshold: number;
  comparator: ">" | "<";
  formula: string;
  note: string;
}

export type ChecklistStatus = "Auto-filled" | "Pending" | "Override";

export interface ChecklistItem {
  id: string;
  label: string;
  status: ChecklistStatus;
  checked: boolean;
  notes: string;
}

export interface ChecklistSection {
  title: string;
  items: ChecklistItem[];
}

export interface CaseMeta {
  caseId: string;
  company: string;
  product: string;
  standard: string;
  auditor: string;
  assessmentDate: string;
}

interface ReviewState {
  lastRunAt: string | null;
  isRunning: boolean;
}

// ---------- Initial data ----------
const now = () => new Date().toISOString();
const uid = () => Math.random().toString(36).slice(2, 10);

const initialDocuments: CaseDocument[] = [
  { id: uid(), name: "GOTS_Scope4_Application_Example.pdf", size: 1_258_291, uploadedAt: "2025-04-19T09:14:00Z", kind: "application", docType: "application", linkedProduct: null, extraction: "extracted" },
  { id: uid(), name: "Company_Registration_Certificate.pdf", size: 290_816, uploadedAt: "2025-04-19T09:15:00Z", kind: "other", docType: "registration_certificate", linkedProduct: null, extraction: "extracted" },
  { id: uid(), name: "SDS_ABC-1_Product_v1.0.pdf", size: 612_044, uploadedAt: "2025-04-19T09:18:00Z", kind: "sds", docType: "sds", linkedProduct: "ABC-1", extraction: "extracted" },
  { id: uid(), name: "Product_Checklist_ABC-1.pdf", size: 184_220, uploadedAt: "2025-04-19T09:22:00Z", kind: "other", docType: "product_checklist", linkedProduct: "ABC-1", extraction: "extracted" },
  { id: uid(), name: "Eco_Passport_ZDHC_MRSL_Report.pdf", size: 487_321, uploadedAt: "2025-04-19T10:02:00Z", kind: "other", docType: "eco_passport", linkedProduct: "ABC-2", extraction: "extracted" },
];

const initialFindings: Finding[] = [
  { id: uid(), severity: "critical", title: "Contact person email address is blank — mandatory field used for all certification communications", field: "Section 2 — Contact Person" },
  { id: uid(), severity: "critical", title: "Product type not selected — neither Colorant nor Chemical Input is ticked", field: "Section 3 — Product Identification" },
  { id: uid(), severity: "critical", title: "Letter of Approval validity not selected — neither One Year nor 3 Year is ticked", field: "Section 5 — Approval Validity" },
  { id: uid(), severity: "critical", title: "ETP declaration is blank — wastewater treatment facility confirmation is mandatory for GOTS Scope 4", field: "Section 4 — Manufacturing Unit" },
  { id: uid(), severity: "warning", title: "ABC-4: no supply chain role selected (Manufacturer/Sub-contractor/Trader all unchecked)", field: "Section 3 — Product List (ABC-4)" },
  { id: uid(), severity: "warning", title: "Utilisation/Application area is blank for all 4 products (ABC-1 to ABC-4)", field: "Section 3 — Product List" },
  { id: uid(), severity: "warning", title: "Safety Data Sheet added? — not indicated for any product", field: "Section 3 — Supporting Documents" },
  { id: uid(), severity: "warning", title: "Product Checklist added? — not indicated for any product", field: "Section 3 — Supporting Documents" },
  { id: uid(), severity: "warning", title: "Denial question (whether approval denied by another body) — left unanswered", field: "Section 6 — Certification History" },
  { id: uid(), severity: "warning", title: "Withdrawal question (whether approval withdrawn) — left unanswered", field: "Section 6 — Certification History" },
  { id: uid(), severity: "info", title: "Previously certified by GCL International (Reg: GOTS-GCL-4G4200089-01-2025) — cross-body transfer requires prior audit history verification", field: "Section 6 — Certification History" },
];

const initialSubstances: Substance[] = [
  { id: uid(), cas: "14960-06-6", name: "Sodium N-(2-carboxyethyl)-N-dodecyl-β-alaninate", concentration: "10%", ghs: "H315, H318", flag: "—", status: "pass" },
  { id: uid(), cas: "151-21-3", name: "Sodium dodecyl sulfate", concentration: "5%", ghs: "H302, H315, H318", flag: "GOTS restricted", status: "fail" },
  { id: uid(), cas: "34590-94-8", name: "(2-methoxymethylethoxy)propanol", concentration: "5%", ghs: "Not classified", flag: "—", status: "pass" },
];

const initialTox: ToxParam[] = [
  { id: "ld50", name: "LD50 — Oral Toxicity (Rat)", unit: "mg/kg", value: 1288, threshold: 2000, comparator: ">", formula: "Step 1: Contribution = % / LD50 = 5 / 1288 = 0.003882. Step 2: ATE(mix) = 100 / 0.003882 = 25,760 mg/kg. Step 3: Compare to threshold > 2,000 mg/kg — FAIL.", note: "Sodium dodecyl sulfate, 5% concentration" },
  { id: "lc50", name: "LC50 — Aquatic Toxicity (Fish, 96h)", unit: "mg/L", value: 1.48, threshold: 100, comparator: ">", formula: "OECD 203 — fish acute toxicity", note: "Severely below threshold — Aquatic Acute Cat. 1" },
  { id: "ec50", name: "EC50 — Daphnia (48h)", unit: "mg/L", value: 1.8, threshold: 100, comparator: ">", formula: "OECD 202 — daphnia immobilisation", note: "Severely below threshold — Aquatic Acute Cat. 1" },
  { id: "ic50", name: "IC50 — Algae (72h)", unit: "mg/L", value: 18.8, threshold: 100, comparator: ">", formula: "OECD 201 — algal growth inhibition", note: "Below threshold — Aquatic Acute Cat. 2" },
];

const initialChecklist: ChecklistSection[] = [
  {
    title: "Application Documents",
    items: [
      { id: uid(), label: "Application form complete and signed", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "Legal entity information matches registration", status: "Override", checked: false, notes: "Address mismatch flagged on Application Review." },
      { id: uid(), label: "Manufacturing site details provided", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "Authorised signatory verified", status: "Pending", checked: false, notes: "" },
      { id: uid(), label: "ETP / wastewater treatment declaration provided", status: "Override", checked: false, notes: "ETP CTO received 2026-04-25 via clarification response." },
      { id: uid(), label: "Product type correctly selected (Colorant / Chemical Input)", status: "Override", checked: false, notes: "Section 3 — product type field blank. Pending applicant correction." },
      { id: uid(), label: "Utilisation/Application areas declared for all products", status: "Override", checked: false, notes: "Received via clarification 2026-04-25: ABC-1 reactive dye, ABC-2 wetting agent, ABC-3 sequestrant, ABC-4 softener." },
      { id: uid(), label: "Denial / withdrawal history answered (Section 6)", status: "Override", checked: false, notes: "Both questions left blank — request applicant confirmation." },
      { id: uid(), label: "Letter of Approval validity selected (1-year or 3-year)", status: "Override", checked: false, notes: "Clarification request outstanding (clr-2)." },
      { id: uid(), label: "Previous certification body documentation provided (GCL International)", status: "Auto-filled", checked: true, notes: "" },
    ],
  },
  {
    title: "SDS Review",
    items: [
      { id: uid(), label: "All input chemicals have valid SDS", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "EU 1907/2006 format compliance — 16 sections present", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "Sodium dodecyl sulfate (CAS 151-21-3) — GOTS restricted", status: "Override", checked: false, notes: "Failing substance — substitution required." },
      { id: uid(), label: "Revision date within 3 years (14-08-2024)", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "Composition totals 100% (±5% tolerance)", status: "Override", checked: false, notes: "Sum = 20% — remaining 80% not declared. Proprietary blend suspected." },
      { id: uid(), label: "GHS classification consistent across SDS §2 and §3", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "H-codes verified against ECHA canonical C&L database", status: "Override", checked: false, notes: "SDS H-codes for CAS 34590-94-8 do not match ECHA canonical H226, H332, H312, H302." },
      { id: uid(), label: "Signal word present and correct (Danger / Warning)", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "SDS issuer / supplier details complete", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "Proprietary CAS disclosed where concentration >1%", status: "Override", checked: false, notes: "Undisclosed surfactant blend present — GOTS §3.1 requires disclosure." },
      { id: uid(), label: "Biodegradability data present for all substances", status: "Pending", checked: false, notes: "" },
      { id: uid(), label: "SDS version matches current product formulation date", status: "Auto-filled", checked: true, notes: "" },
    ],
  },
  {
    title: "Calculation Verification",
    items: [
      { id: uid(), label: "LD50 oral > 2000 mg/kg", status: "Override", checked: false, notes: "1288 mg/kg — below threshold." },
      { id: uid(), label: "LC50 aquatic (Fish 96h) > 100 mg/L", status: "Override", checked: false, notes: "1.48 mg/L — severely below threshold." },
      { id: uid(), label: "EC50 Daphnia (48h) > 100 mg/L", status: "Override", checked: false, notes: "1.8 mg/L — severely below threshold." },
      { id: uid(), label: "IC50 Algae (72h) > 100 mg/L", status: "Override", checked: false, notes: "18.8 mg/L — below threshold." },
      { id: uid(), label: "ATE classification reviewed", status: "Pending", checked: false, notes: "" },
      { id: uid(), label: "ECHA-extracted tox values cross-checked against SDS-declared values", status: "Pending", checked: false, notes: "" },
      { id: uid(), label: "Source selection confirmed — lowest available value used", status: "Pending", checked: false, notes: "" },
      { id: uid(), label: "M-factor applied for chronic aquatic hazard substances (where applicable)", status: "Pending", checked: false, notes: "On hold — pending solved example from Amol." },
      { id: uid(), label: "Chronic aquatic toxicity classification verified (NOEC / ChV)", status: "Pending", checked: false, notes: "" },
      { id: uid(), label: "Acute-to-chronic ratio checked for borderline Aquatic Cat. 2 / Cat. 3", status: "Pending", checked: false, notes: "" },
    ],
  },
  {
    title: "Regulatory Compliance",
    items: [
      { id: uid(), label: "ZDHC MRSL v3.1 conformance verified", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "ECHA SVHC candidate list cross-checked (latest revision)", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "GOTS v8.0 chemical inputs requirements met", status: "Pending", checked: false, notes: "" },
      { id: uid(), label: "IUCN Red List substances screened", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "EPA CompTox hazard data reviewed", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "IARC carcinogen status checked (Groups 1, 2A, 2B)", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "EU Endocrine Disruptor (ED) assessment list reviewed", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "Restricted substances flagged in SDS §11 (health hazard data)", status: "Override", checked: false, notes: "SDS-11 data missing for proprietary blend." },
      { id: uid(), label: "Blacklisted company check completed against standard-owner databases", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "Previous certification body — sanctions / suspension record checked", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "REACH SVHC authorisation / restriction status confirmed", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "Nano-material declaration present (if applicable)", status: "Auto-filled", checked: true, notes: "" },
    ],
  },
  {
    title: "Evidence & Supporting Documents",
    items: [
      { id: uid(), label: "Lab test reports submitted for restricted substances (NABL / ISO 17025)", status: "Pending", checked: false, notes: "" },
      { id: uid(), label: "ETP certificate (CTO) valid and current", status: "Auto-filled", checked: true, notes: "ETP CTO received — valid until Dec 2026." },
      { id: uid(), label: "Third-party certification documents verified (Eco Passport, ZDHC MRSL)", status: "Auto-filled", checked: true, notes: "" },
      { id: uid(), label: "Product checklist submitted for all products (4/4)", status: "Override", checked: false, notes: "Only ABC-1 checklist uploaded." },
      { id: uid(), label: "Walkthrough / process inspection documentation provided", status: "Pending", checked: false, notes: "" },
      { id: uid(), label: "Historical NC evidence from prior audits reviewed", status: "Auto-filled", checked: true, notes: "3 NCs reviewed — NC-2024-038 APEO repeated." },
      { id: uid(), label: "Test report multi-table extraction verified (APEO 5+ parameters)", status: "Pending", checked: false, notes: "" },
      { id: uid(), label: "Evidence chain complete for all critical findings", status: "Override", checked: false, notes: "2 critical findings still pending applicant response." },
    ],
  },
  {
    title: "Governance & Sign-off",
    items: [
      { id: uid(), label: "Auditor commentary added", status: "Pending", checked: false, notes: "Pending substitution data from applicant." },
      { id: uid(), label: "All clarification responses received and reviewed", status: "Override", checked: false, notes: "clr-2 still awaiting applicant response." },
      { id: uid(), label: "All critical blockers resolved or accepted with justification", status: "Override", checked: false, notes: "4 critical findings active — substitution required." },
      { id: uid(), label: "Maker has reviewed all Auto-filled checklist items", status: "Pending", checked: false, notes: "" },
      { id: uid(), label: "Checker assignment confirmed in Report Preview", status: "Pending", checked: false, notes: "" },
      { id: uid(), label: "Case outcome recorded and documented", status: "Pending", checked: false, notes: "" },
    ],
  },
];

// ---------- Store ----------
interface Store {
  meta: CaseMeta;
  documents: CaseDocument[];
  findings: Finding[];
  review: ReviewState;
  substances: Substance[];
  tox: ToxParam[];
  checklist: ChecklistSection[];
  toast: { id: string; message: string; tone: "success" | "error" | "info" } | null;
  outcome: CaseOutcomeState;
  setOutcome: (next: CaseOutcomeState) => void;

  // meta
  updateMeta: (patch: Partial<CaseMeta>) => void;

  // documents
  addDocuments: (files: { name: string; size: number; kind?: CaseDocument["kind"]; docType?: DocType; linkedProduct?: string | null }[]) => void;
  removeDocument: (id: string) => void;
  updateDocument: (id: string, patch: Partial<Pick<CaseDocument, "docType" | "linkedProduct" | "extraction">>) => void;

  // findings / review
  runReview: () => Promise<void>;
  removeFinding: (id: string) => void;
  dismissFinding: (id: string, reason: string) => void;
  restoreFinding: (id: string) => void;

  // step confirmations
  confirmations: Record<StepKey, StepConfirmation>;
  confirmStep: (step: StepKey) => void;
  flagStep: (step: StepKey, note: string) => void;
  resetStep: (step: StepKey) => void;

  // substances
  addSubstance: (s: Omit<Substance, "id">) => void;
  updateSubstance: (id: string, patch: Partial<Substance>) => void;
  removeSubstance: (id: string) => void;

  // tox
  updateTox: (id: ToxParam["id"], patch: Partial<Pick<ToxParam, "value" | "threshold">>) => void;

  // checklist
  toggleChecklistItem: (id: string) => void;
  setChecklistNotes: (id: string, notes: string) => void;
  setChecklistStatus: (id: string, status: ChecklistStatus) => void;

  // toast
  showToast: (message: string, tone?: "success" | "error" | "info") => void;
  clearToast: () => void;
}

export const useCaseStore = create<Store>((set, get) => ({
  meta: {
    caseId: "CU-GOTS-S4-2025-00428",
    company: "ABC INDIA PVT LTD",
    product: "ABC-1, ABC-2, ABC-3, ABC-4 (4 new products)",
    standard: "GOTS Scope 4 v8.0",
    auditor: "Amol",
    assessmentDate: "2025-04-21",
  },
  documents: initialDocuments,
  findings: initialFindings,
  review: { lastRunAt: "2025-04-19T10:14:00Z", isRunning: false },
  substances: initialSubstances,
  tox: initialTox,
  checklist: initialChecklist,
  toast: null,
  outcome: { status: "pending" },
  setOutcome: (next) => set(() => ({ outcome: next })),
  confirmations: {
    application: { status: "pending" },
    sds: { status: "pending" },
    calculation: { status: "pending" },
    checklist: { status: "pending" },
    report: { status: "pending" },
    onsite: { status: "pending" },
  },

  updateMeta: (patch) => set((s) => ({ meta: { ...s.meta, ...patch } })),

  addDocuments: (files) =>
    set((s) => ({
      documents: [
        ...s.documents,
        ...files.map((f) => {
          const docType = f.docType ?? detectDocType(f.name);
          const linkedProduct =
            f.linkedProduct !== undefined ? f.linkedProduct : detectLinkedProduct(f.name);
          const legacyKind: CaseDocument["kind"] =
            f.kind ?? (docType === "application" ? "application" : docType === "sds" ? "sds" : "other");
          return {
            id: uid(),
            name: f.name,
            size: f.size,
            uploadedAt: now(),
            kind: legacyKind,
            docType,
            linkedProduct,
            extraction: "extracted" as ExtractionStatus,
          };
        }),
      ],
    })),
  removeDocument: (id) => set((s) => ({ documents: s.documents.filter((d) => d.id !== id) })),
  updateDocument: (id, patch) =>
    set((s) => ({
      documents: s.documents.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    })),

  runReview: async () => {
    set((s) => ({ review: { ...s.review, isRunning: true } }));
    await new Promise((r) => setTimeout(r, 1200));
    set(() => ({ review: { isRunning: false, lastRunAt: now() } }));
    get().showToast("AI review completed", "success");
  },
  removeFinding: (id) => set((s) => ({ findings: s.findings.filter((f) => f.id !== id) })),
  dismissFinding: (id, reason) =>
    set((s) => ({
      findings: s.findings.map((f) =>
        f.id === id ? { ...f, dismissed: true, dismissReason: reason } : f,
      ),
    })),
  restoreFinding: (id) =>
    set((s) => ({
      findings: s.findings.map((f) =>
        f.id === id ? { ...f, dismissed: false, dismissReason: undefined } : f,
      ),
    })),

  confirmStep: (step) =>
    set((s) => ({
      confirmations: {
        ...s.confirmations,
        [step]: { status: "confirmed", at: now() },
      },
    })),
  flagStep: (step, note) =>
    set((s) => ({
      confirmations: {
        ...s.confirmations,
        [step]: { status: "flagged", note, at: now() },
      },
    })),
  resetStep: (step) =>
    set((s) => ({
      confirmations: { ...s.confirmations, [step]: { status: "pending" } },
    })),

  addSubstance: (sub) => set((s) => ({ substances: [...s.substances, { ...sub, id: uid() }] })),
  updateSubstance: (id, patch) =>
    set((s) => ({
      substances: s.substances.map((x) => (x.id === id ? { ...x, ...patch } : x)),
    })),
  removeSubstance: (id) => set((s) => ({ substances: s.substances.filter((x) => x.id !== id) })),

  updateTox: (id, patch) =>
    set((s) => ({
      tox: s.tox.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    })),

  toggleChecklistItem: (id) =>
    set((s) => ({
      checklist: s.checklist.map((sec) => ({
        ...sec,
        items: sec.items.map((it) => (it.id === id ? { ...it, checked: !it.checked } : it)),
      })),
    })),
  setChecklistNotes: (id, notes) =>
    set((s) => ({
      checklist: s.checklist.map((sec) => ({
        ...sec,
        items: sec.items.map((it) => (it.id === id ? { ...it, notes } : it)),
      })),
    })),
  setChecklistStatus: (id, status) =>
    set((s) => ({
      checklist: s.checklist.map((sec) => ({
        ...sec,
        items: sec.items.map((it) => (it.id === id ? { ...it, status } : it)),
      })),
    })),

  showToast: (message, tone = "info") => {
    const id = uid();
    set({ toast: { id, message, tone } });
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 2800);
  },
  clearToast: () => set({ toast: null }),
}));

// ---------- Selectors / helpers ----------
export function toxVerdict(t: ToxParam): "pass" | "fail" {
  return t.comparator === ">" ? (t.value > t.threshold ? "pass" : "fail") : t.value < t.threshold ? "pass" : "fail";
}

export function overallRisk(findings: Finding[]): "low" | "medium" | "high" {
  const c = findings.filter((f) => f.severity === "critical").length;
  const w = findings.filter((f) => f.severity === "warning").length;
  if (c >= 1) return "high";
  if (w >= 2) return "medium";
  return "low";
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function relativeTime(iso: string | null): string {
  if (!iso) return "never";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}
