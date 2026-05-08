import { createFileRoute } from "@tanstack/react-router";
import { SeverityBadge } from "@/components/SeverityBadge";
import { UploadArea } from "@/components/UploadArea";
import { StepConfirmBar } from "@/components/StepConfirmBar";
import {
  Check,
  Plus,
  Trash2,
  Search,
  Pencil,
  X,
  GitCompare,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Info,
  Calculator,
  ShieldCheck,
  ClipboardList,
  FileWarning,
  Lock,
  MessageSquare,
  History,
  FileText,
  RefreshCw,
  Eye,
  Activity,
} from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { useCaseStore, formatBytes, formatDateTime, DOC_TYPE_LABEL, type Substance, type SubstanceStatus, type DocType } from "@/store/useCaseStore";
import { PRODUCT_TYPES, REG_SOURCE_REFRESHED, ECHA_CANONICAL_HCODES } from "@/lib/refinements";
import { ProductTypeBadge } from "@/routes/index";

export const Route = createFileRoute("/sds")({
  component: SDSPage,
});

const STATUS_LABEL: Record<SubstanceStatus, string> = { pass: "Pass", fail: "Fail", flagged: "Flagged" };
const STATUS_OPTIONS: SubstanceStatus[] = ["pass", "fail", "flagged"];

// ---------- helpers ----------
function Tip({ children, label }: { children: ReactNode; label: string }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span className="pointer-events-none absolute left-1/2 top-full z-20 mt-1 hidden w-56 -translate-x-1/2 rounded border border-border bg-popover px-2 py-1.5 text-[11px] leading-snug text-popover-foreground shadow-md group-hover:block">
        {label}
      </span>
    </span>
  );
}

function SourceTag({ tone, children }: { tone: "fail" | "warn" | "info" | "pass"; children: ReactNode }) {
  const cls =
    tone === "fail"
      ? "bg-destructive/10 text-destructive border-destructive/30"
      : tone === "warn"
      ? "bg-warning/10 text-foreground border-warning/40"
      : tone === "pass"
      ? "bg-success/10 text-success border-success/30"
      : "bg-info/10 text-foreground border-info/30";
  return (
    <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${cls}`}>
      {children}
    </span>
  );
}

function MiniBadge({ tone, children }: { tone: "pass" | "warn" | "fail" | "info" | "neutral"; children: ReactNode }) {
  const cls =
    tone === "pass"
      ? "bg-success/10 text-success border-success/30"
      : tone === "fail"
      ? "bg-destructive/10 text-destructive border-destructive/30"
      : tone === "warn"
      ? "bg-warning/10 text-foreground border-warning/40"
      : tone === "info"
      ? "bg-info/10 text-foreground border-info/30"
      : "bg-muted text-muted-foreground border-border";
  return (
    <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold ${cls}`}>
      {children}
    </span>
  );
}

const REG_SOURCE_DETAIL: Record<string, { title: string; citation: string; matches: { cas: string; name: string }[] }> = {
  gots: { title: "GOTS Restricted Substances", citation: "GOTS Scope 4 v8.0 — Restricted Substances List, §2.4.5", matches: [{ cas: "151-21-3", name: "Sodium dodecyl sulfate" }] },
  zdhc: { title: "ZDHC MRSL", citation: "ZDHC MRSL v3.1 — Surfactants (Anionic, sulfated alkyl)", matches: [{ cas: "151-21-3", name: "Sodium dodecyl sulfate" }] },
  echa: { title: "ECHA SVHC", citation: "ECHA SVHC Candidate List (current revision)", matches: [] },
  iarc: { title: "IARC Carcinogens", citation: "IARC Monographs Group 1, 2A, 2B", matches: [] },
  ed: { title: "Endocrine Disruptors", citation: "EU ED Assessment List (DG ENV)", matches: [] },
  prop: { title: "Proprietary CAS", citation: "GOTS Scope 4 §3.1 — disclosure required >1%", matches: [{ cas: "PROPRIETARY", name: "Undisclosed surfactant blend" }] },
  iucn: { title: "IUCN Red List", citation: "IUCN Red List of Threatened Species (current assessment)", matches: [] },
  epa: { title: "EPA CompTox", citation: "US EPA CompTox Chemicals Dashboard", matches: [] },
};

function RegSourcePanel({ sourceKey, onClose }: { sourceKey: string; onClose: () => void }) {
  const src = REG_SOURCE_DETAIL[sourceKey];
  if (!src) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-foreground/20" />
      <div
        className="relative z-50 flex h-full w-full max-w-md flex-col border-l border-border bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Regulatory source</div>
            <div className="text-sm font-semibold text-foreground">{src.title}</div>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded p-1.5 text-muted-foreground hover:bg-accent">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 text-sm">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Citation</div>
            <div className="mt-1 text-foreground">{src.citation}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Matched CAS numbers</div>
            {src.matches.length === 0 ? (
              <div className="mt-1 rounded border border-success/30 bg-success/10 px-2.5 py-1.5 text-xs text-success">No substances matched.</div>
            ) : (
              <ul className="mt-1 divide-y divide-border rounded border border-border">
                {src.matches.map((m) => (
                  <li key={m.cas} className="flex items-center justify-between px-2.5 py-1.5 text-xs">
                    <span className="font-mono text-foreground">{m.cas}</span>
                    <span className="text-muted-foreground">{m.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// per-substance regulatory metadata (UI-only)
const SUBSTANCE_META: Record<
  string,
  {
    sources: { label: string; tone: "fail" | "warn" | "info" | "pass" }[];
    rule: string;
    threshold: string;
    decision: "auto-disapprove" | "warning" | "advisory" | "pass";
    action: string;
  }
> = {
  "151-21-3": {
    sources: [
      { label: "GOTS Restricted", tone: "fail" },
      { label: "ZDHC MRSL", tone: "fail" },
    ],
    rule: "Restricted substance detected above accepted threshold (anionic surfactant — sulfated alkyl)",
    threshold: "> 0% (prohibited input)",
    decision: "auto-disapprove",
    action: "Request replacement chemical or reject product input",
  },
  "14960-06-6": {
    sources: [{ label: "REACH 1907/2006", tone: "info" }],
    rule: "Skin/eye irritant — within acceptable concentration",
    threshold: "≤ 25%",
    decision: "pass",
    action: "No action required — informational only",
  },
  "34590-94-8": {
    sources: [{ label: "REACH 1907/2006", tone: "info" }],
    rule: "Not classified as hazardous at declared concentration",
    threshold: "n/a",
    decision: "pass",
    action: "No action required",
  },
};

// Per-substance biodegradability data extracted from SDS Section 12.2
const BIODEG: Record<
  string,
  { percent: number; days: number; method: string; tone: "pass" | "warn" | "fail"; label: string }
> = {
  "14960-06-6": { percent: 93, days: 28, method: "OECD 301E", tone: "pass", label: "Readily biodegradable" },
  "151-21-3": { percent: 45, days: 28, method: "OECD 301B", tone: "warn", label: "Inherently biodegradable" },
  "34590-94-8": { percent: 78, days: 28, method: "OECD 301F", tone: "pass", label: "Readily biodegradable" },
};

function BiodegCell({ cas }: { cas: string }) {
  const b = BIODEG[cas];
  if (!b) return <span className="text-xs text-muted-foreground">—</span>;
  const Icon = b.tone === "pass" ? Check : b.tone === "warn" ? AlertTriangle : X;
  const color =
    b.tone === "pass" ? "text-success" : b.tone === "warn" ? "text-warning" : "text-destructive";
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-1.5">
        <Icon className={`h-3.5 w-3.5 ${color}`} />
        <span className="font-mono text-xs text-foreground">{b.percent}% / {b.days}d</span>
      </div>
      <span className="text-[11px] text-muted-foreground">{b.method} · {b.label}</span>
    </div>
  );
}

// ---------- Feature 1: Composition Totality Check ----------
function CompositionCheckCard({ substances }: { substances: { cas: string; name: string; concentration: string }[] }) {
  function parseConc(s: string): number | null {
    const m = s.trim().match(/^([\d.]+)\s*%/);
    return m ? parseFloat(m[1]) : null;
  }

  const rows = substances.map((sub) => ({
    cas: sub.cas,
    name: sub.name,
    raw: sub.concentration,
    value: parseConc(sub.concentration),
  }));

  // Include the static proprietary row (3%) that is always present in the table
  const allRows = [...rows, { cas: "PROPRIETARY", name: "Undisclosed surfactant blend", raw: "3%", value: 3 }];
  const total = allRows.reduce((acc, r) => acc + (r.value ?? 0), 0);

  const tone: "pass" | "warn" | "fail" =
    total >= 95 && total <= 105
      ? "pass"
      : total >= 85 && total < 95
      ? "warn"
      : total > 105 && total <= 115
      ? "warn"
      : "fail";

  const statusLabel = tone === "pass" ? "Pass" : tone === "warn" ? "Warning" : "Fail";

  return (
    <div className="rounded-md border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">Composition Totality Check</h2>
        </div>
        <MiniBadge tone={tone}>{statusLabel} — {total.toFixed(1)}%</MiniBadge>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Sum of declared substance concentrations. Pass range: 95–105% (±5% tolerance).
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted/60 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <th className="px-3 py-2">CAS</th>
              <th className="px-3 py-2">Substance</th>
              <th className="px-3 py-2">Declared Conc.</th>
              <th className="px-3 py-2">Parsed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {allRows.map((r) => (
              <tr key={r.cas} className="hover:bg-muted/30">
                <td className="px-3 py-2 font-mono text-muted-foreground">{r.cas}</td>
                <td className="px-3 py-2 text-foreground">{r.name}</td>
                <td className="px-3 py-2 font-mono text-muted-foreground">{r.raw || "—"}</td>
                <td className="px-3 py-2 font-mono">
                  {r.value !== null ? (
                    <span className="text-foreground">{r.value.toFixed(1)}%</span>
                  ) : (
                    <span className="text-muted-foreground">n/a</span>
                  )}
                </td>
              </tr>
            ))}
            <tr className="border-t-2 border-border bg-muted/30 font-semibold">
              <td className="px-3 py-2" colSpan={2}>
                <span className="text-foreground">Total</span>
              </td>
              <td className="px-3 py-2" />
              <td className="px-3 py-2 font-mono">
                <MiniBadge tone={tone}>{total.toFixed(1)}%</MiniBadge>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-start gap-2 rounded border border-info/30 bg-info/5 px-3 py-2 text-[11px] text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-info" />
        <span>
          Proprietary / undisclosed substances may account for undeclared remainder.
          Concentrations below 1% threshold are not always required to be disclosed.
        </span>
      </div>
    </div>
  );
}

// ---------- Feature 2: H-code ECHA Validation ----------
function HCodeValidationCard({ substances }: { substances: { cas: string; name: string; ghs: string }[] }) {
  const showToast = useCaseStore((s) => s.showToast);

  const rows = substances.map((sub) => {
    const sdsHCodes = sub.ghs
      .split(/[,\s]+/)
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);
    const echa = ECHA_CANONICAL_HCODES[sub.cas];
    const echaHCodes = echa?.hCodes ?? null;
    if (!echaHCodes) {
      return { cas: sub.cas, name: sub.name, sdsHCodes, echaHCodes: null, missing: [], extra: [], status: "no-data" as const };
    }
    const missing = echaHCodes.filter((c) => !sdsHCodes.includes(c));
    const extra = sdsHCodes.filter((c) => !echaHCodes.includes(c));
    const status: "match" | "mismatch" = missing.length === 0 && extra.length === 0 ? "match" : "mismatch";
    return { cas: sub.cas, name: sub.name, sdsHCodes, echaHCodes, missing, extra, status };
  });

  const matched = rows.filter((r) => r.status === "match").length;
  const mismatched = rows.filter((r) => r.status === "mismatch").length;

  return (
    <div className="rounded-md border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">H-code Validation — ECHA Canonical C&amp;L</h2>
        </div>
        <div className="flex items-center gap-2">
          <MiniBadge tone="pass">{matched} matched</MiniBadge>
          {mismatched > 0 && <MiniBadge tone="fail">{mismatched} mismatched</MiniBadge>}
        </div>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        SDS H-codes compared against ECHA C&amp;L Inventory canonical classifications per CAS number.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted/60 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <th className="px-3 py-2">CAS</th>
              <th className="px-3 py-2">Substance</th>
              <th className="px-3 py-2">SDS H-codes</th>
              <th className="px-3 py-2">ECHA Canonical</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr
                key={r.cas}
                className={r.status === "mismatch" ? "bg-destructive/5 hover:bg-destructive/10" : "hover:bg-muted/30"}
              >
                <td className="px-3 py-2.5 font-mono text-muted-foreground">{r.cas}</td>
                <td className="px-3 py-2.5 text-foreground">{r.name}</td>
                <td className="px-3 py-2.5">
                  <div className="flex flex-wrap gap-1">
                    {r.sdsHCodes.length === 0 ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      r.sdsHCodes.map((c) => {
                        const isExtra = r.echaHCodes && !r.echaHCodes.includes(c);
                        return (
                          <Tip key={c} label={isExtra ? `Extra in SDS — not in ECHA canonical` : `Present in SDS`}>
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                                isExtra
                                  ? "bg-warning/20 text-foreground border border-warning/40"
                                  : "bg-muted text-foreground"
                              }`}
                            >
                              {c}
                            </span>
                          </Tip>
                        );
                      })
                    )}
                  </div>
                </td>
                <td className="px-3 py-2.5">
                  {r.echaHCodes === null ? (
                    <span className="text-muted-foreground">Not in ECHA database</span>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {r.echaHCodes.length === 0 ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        r.echaHCodes.map((c) => {
                          const isMissing = !r.sdsHCodes.includes(c);
                          return (
                            <Tip key={c} label={isMissing ? `Missing from SDS — in ECHA canonical` : `Present in both SDS and ECHA`}>
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                                  isMissing
                                    ? "bg-destructive/20 text-destructive border border-destructive/30"
                                    : "bg-success/10 text-success border border-success/30"
                                }`}
                              >
                                {c}
                              </span>
                            </Tip>
                          );
                        })
                      )}
                    </div>
                  )}
                </td>
                <td className="px-3 py-2.5">
                  {r.status === "match" ? (
                    <MiniBadge tone="pass">Match</MiniBadge>
                  ) : r.status === "mismatch" ? (
                    <MiniBadge tone="fail">Mismatch</MiniBadge>
                  ) : (
                    <MiniBadge tone="neutral">No data</MiniBadge>
                  )}
                </td>
                <td className="px-3 py-2.5">
                  {r.echaHCodes !== null && (
                    <button
                      onClick={() => showToast(`ECHA C&L source for CAS ${r.cas} — ${r.name}`, "info")}
                      className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-accent"
                    >
                      <Eye className="h-3 w-3" /> ECHA source
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- Feature 3: Multi-round Comparison Panel ----------
type ChangeStatus = "new-flag" | "resolved" | "unchanged";
interface RoundComparisonRow {
  field: string;
  previous: string;
  current: string;
  status: ChangeStatus;
}

const ROUND_COMPARISON_DATA: RoundComparisonRow[] = [
  { field: "CAS 151-21-3 concentration",    previous: "3%",             current: "5%",             status: "new-flag"  },
  { field: "SDS revision date",             previous: "2023-08-01",     current: "2024-08-14",     status: "resolved"  },
  { field: "Signal word",                   previous: "Warning",        current: "Danger",         status: "new-flag"  },
  { field: "Section 11 health data",        previous: "Incomplete",     current: "Complete",       status: "resolved"  },
];

function MultiRoundComparisonCard() {
  const statusLabel: Record<ChangeStatus, string> = {
    "new-flag":  "New Flag",
    "resolved":  "Resolved",
    "unchanged": "Unchanged",
  };

  return (
    <div className="rounded-md border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitCompare className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">Multi-round SDS Comparison</h2>
        </div>
        <div className="flex items-center gap-2">
          <MiniBadge tone="warn">
            {ROUND_COMPARISON_DATA.filter((r) => r.status === "new-flag").length} new flags
          </MiniBadge>
          <MiniBadge tone="pass">
            {ROUND_COMPARISON_DATA.filter((r) => r.status === "resolved").length} resolved
          </MiniBadge>
        </div>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Fields changed between the previous SDS submission round and the current version.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted/60 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <th className="px-3 py-2">Field</th>
              <th className="px-3 py-2">Previous Value</th>
              <th className="px-3 py-2">Current Value</th>
              <th className="px-3 py-2">Change Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {ROUND_COMPARISON_DATA.map((row) => (
              <tr
                key={row.field}
                className={
                  row.status === "new-flag"
                    ? "bg-warning/10 hover:bg-warning/15"
                    : row.status === "resolved"
                    ? "bg-success/5 hover:bg-success/10"
                    : "hover:bg-muted/30"
                }
              >
                <td className="px-3 py-2.5 font-medium text-foreground">{row.field}</td>
                <td className="px-3 py-2.5 font-mono text-muted-foreground">{row.previous}</td>
                <td className="px-3 py-2.5 font-mono text-foreground">{row.current}</td>
                <td className="px-3 py-2.5">
                  {row.status === "new-flag" ? (
                    <MiniBadge tone="warn">{statusLabel[row.status]}</MiniBadge>
                  ) : row.status === "resolved" ? (
                    <MiniBadge tone="pass">{statusLabel[row.status]}</MiniBadge>
                  ) : (
                    <MiniBadge tone="neutral">{statusLabel[row.status]}</MiniBadge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SDSPage() {
  const substances = useCaseStore((s) => s.substances);
  const addSubstance = useCaseStore((s) => s.addSubstance);
  const updateSubstance = useCaseStore((s) => s.updateSubstance);
  const removeSubstance = useCaseStore((s) => s.removeSubstance);
  const addDocuments = useCaseStore((s) => s.addDocuments);
  const removeDocument = useCaseStore((s) => s.removeDocument);
  const updateDocument = useCaseStore((s) => s.updateDocument);
  const documents = useCaseStore((s) => s.documents);
  const showToast = useCaseStore((s) => s.showToast);

  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [proprietaryOpen, setProprietaryOpen] = useState(false);
  const [ateOpen, setAteOpen] = useState(false);
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const [draft, setDraft] = useState<Omit<Substance, "id">>({
    cas: "",
    name: "",
    concentration: "",
    ghs: "",
    flag: "",
    status: "pass",
  });
  const [showAdd, setShowAdd] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [showClarify, setShowClarify] = useState(false);
  const [activeSource, setActiveSource] = useState<string | null>(null);
  const [overrideNorm, setOverrideNorm] = useState<string>("");

  // Auto-detected SDS norm (mocked detection result from extraction pipeline)
  const detectedNormId = "EC_1907_2006";
  const detectionConfidence = 0.62; // 0..1 — below 0.7 triggers warning
  const NORMS: Record<string, { label: string; sections: string[] }> = {
    ANSI_Z400: {
      label: "ANSI Z400.1 / Z129.1:2010",
      sections: [
        "Product and company identification","Composition / information on ingredients","Hazards identification","First aid measures","Fire-fighting measures","Accidental release measures","Handling and storage","Exposure controls / personal protection","Physical and chemical properties","Stability and reactivity","Toxicological information","Ecological information","Disposal considerations","Transport information","Regulatory information","Other information",
      ],
    },
    ISO_11014: {
      label: "ISO 11014-1",
      sections: [
        "Identification of the substance/preparation","Composition / information on ingredients","Hazards identification","First-aid measures","Fire-fighting measures","Accidental release measures","Handling and storage","Exposure controls / personal protection","Physical and chemical properties","Stability and reactivity","Toxicological information","Ecological information","Disposal considerations","Transport information","Regulatory information","Other information",
      ],
    },
    EC_1907_2006: {
      label: "EC 1907/2006 (REACH)",
      sections: [
        "Identification","Hazard identification","Composition / information on ingredients","First-aid measures","Fire-fighting measures","Accidental release measures","Handling and storage","Exposure controls / personal protection","Physical and chemical properties","Stability and reactivity","Toxicological information","Ecological information","Disposal considerations","Transport information","Regulatory information","Other information",
      ],
    },
    EC_2020_878: {
      label: "EC 2020/878",
      sections: [
        "Identification of the substance/mixture and of the company/undertaking","Hazards identification","Composition / information on ingredients","First-aid measures","Firefighting measures","Accidental release measures","Handling and storage","Exposure controls / personal protection","Physical and chemical properties","Stability and reactivity","Toxicological information","Ecological information","Disposal considerations","Transport information","Regulatory information","Other information (incl. UFI)",
      ],
    },
    EC_2015_830: {
      label: "EC 2015/830",
      sections: [
        "Identification","Hazards identification","Composition / information on ingredients","First-aid measures","Firefighting measures","Accidental release measures","Handling and storage","Exposure controls / personal protection","Physical and chemical properties","Stability and reactivity","Toxicological information","Ecological information","Disposal considerations","Transport information","Regulatory information","Other information",
      ],
    },
    GHS: {
      label: "GHS (Globally Harmonised System)",
      sections: [
        "Identification","Hazard(s) identification","Composition / information on ingredients","First-aid measures","Fire-fighting measures","Accidental release measures","Handling and storage","Exposure controls / personal protection","Physical and chemical properties","Stability and reactivity","Toxicological information","Ecological information","Disposal considerations","Transport information","Regulatory information","Other information",
      ],
    },
    JIS_Z_7253: {
      label: "JIS Z 7253:2012",
      sections: [
        "Chemical product and company identification","Hazards identification","Composition / information on ingredients","First-aid measures","Fire-fighting measures","Accidental release measures","Handling and storage","Exposure controls / personal protection","Physical and chemical properties","Stability and reactivity","Toxicological information","Ecological information","Disposal considerations","Transport information","Applicable regulatory information","Other information",
      ],
    },
  };
  const lowConfidence = detectionConfidence < 0.7;
  const effectiveNormId = overrideNorm || (lowConfidence ? "" : detectedNormId);
  const effectiveNorm = effectiveNormId ? NORMS[effectiveNormId] : null;
  const normUnresolved = lowConfidence && !overrideNorm;

  const filtered = substances.filter(
    (s) =>
      s.name.toLowerCase().includes(query.toLowerCase()) ||
      s.cas.includes(query) ||
      s.ghs.toLowerCase().includes(query.toLowerCase()),
  );

  const failingCount = substances.filter((s) => s.status === "fail").length;

  const submitAdd = () => {
    if (!draft.cas.trim() || !draft.name.trim()) {
      showToast("CAS number and name are required", "error");
      return;
    }
    addSubstance(draft);
    setDraft({ cas: "", name: "", concentration: "", ghs: "", flag: "", status: "pass" });
    setShowAdd(false);
    showToast("Substance added", "success");
  };

  const checks: Array<{
    label: string;
    value: string;
    expandable?: boolean;
    tone?: "pass" | "warn" | "fail";
    sublabel?: string;
  }> = [
    { label: "Trade name", value: "Example" },
    { label: "SDS Version", value: "1.0" },
    { label: "Effective date", value: "14-08-2024" },
    { label: "All 16 sections present", value: effectiveNorm ? "Yes" : "Pending norm", expandable: true },
    { label: "Signal word", value: "Danger" },
    { label: "PBT / vPvB", value: "No" },
    {
      label: "Biodegradability",
      value: "90–96% / 28 days / OECD 301E",
      tone: "pass",
      sublabel: "Readily biodegradable (SDS §12.2)",
    },
    { label: "Endocrine disruptors", value: "None detected" },
  ];

  const sdsSections = effectiveNorm ? effectiveNorm.sections : NORMS.EC_1907_2006.sections;

  const RED_FLAG_HCODES = [
    "H300", "H310", "H330", "H340", "H341", "H350", "H351", "H360", "H361",
    "H370", "H371", "H372", "H400", "H410", "H411", "H420", "H433",
    "EUH380", "EUH381", "EUH430", "EUH431",
  ];
  const YELLOW_FLAG_HCODES = ["H317"];

  const allCodes = substances
    .flatMap((s) => s.ghs.split(/[,\s]+/))
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);
  const detectedRed = RED_FLAG_HCODES.filter((c) => allCodes.includes(c));
  const detectedYellow = YELLOW_FLAG_HCODES.filter((c) => allCodes.includes(c));
  const advisoryActive = Array.from(new Set(allCodes)).filter(
    (c) => !RED_FLAG_HCODES.includes(c) && !YELLOW_FLAG_HCODES.includes(c) && /^(H|EUH)\d/.test(c),
  );

  const consistencyChecks = [
    { label: "Declared hazards match extracted substances", status: "pass" as const, detail: "Section 2 hazards H302/H315/H318 align with substance H-codes" },
    { label: "Signal word matches generated classification", status: "pass" as const, detail: "Declared 'Danger' matches generated classification" },
    { label: "Concentration values align with classification thresholds", status: "warn" as const, detail: "SDS Section 3 concentration for SDS (5%) is at the GOTS restricted threshold" },
    { label: "Restricted substance flag matches regulatory list", status: "fail" as const, detail: "Sodium dodecyl sulfate present but not declared as restricted in Section 15" },
    { label: "No conflict between SDS composition and declared hazards", status: "pass" as const, detail: "No additional undeclared hazards detected" },
  ];

  return (
    <div className="space-y-6">
      {/* Upload */}
      <div className="rounded-md border border-border bg-card p-5">
        <h2 className="text-sm font-semibold">SDS / MSDS & Supporting Document Upload</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Upload Safety Data Sheets and other supporting evidence for declared chemical inputs.
          Accepted: SDS / MSDS, TDS, NABL / ISO 17025 Test Report, Eco Passport (Oeko-Tex),
          ZDHC MRSL Test Report, Declaration of Absence of Prohibited Ingredients, Product Checklist,
          Additional Supportive Document.
        </p>
        <div className="mt-4">
          <UploadArea
            title="Drop documents here"
            hint="PDF only · multiple files supported · auto-tagged by file name; type and linked product can be overridden below · Accepted SDS norms: ANSI Z400.1, ISO 11014-1, EC 1907/2006, EC 2020/878, EC 2015/830, GHS, JIS Z 7253:2012"
            accept=".pdf"
            onFiles={(files) => {
              addDocuments(files.map((f) => ({ name: f.name, size: f.size })));
              showToast(`${files.length} file${files.length > 1 ? "s" : ""} uploaded`, "success");
            }}
          />
        </div>
      </div>

      {/* Uploaded Documents */}
      <div className="rounded-md border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Uploaded Documents</h2>
          </div>
          <span className="text-[11px] text-muted-foreground">
            {documents.length} files · auto-tagged with detected document type
          </span>
        </div>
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
              {documents.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-muted-foreground">
                    No documents uploaded yet.
                  </td>
                </tr>
              )}
              {documents.map((d) => {
                const ext = d.extraction ?? "extracted";
                const variant = ext === "extracted" ? "pass" : ext === "failed" ? "fail" : ext === "processing" ? "info" : "warning";
                const label = ext === "extracted" ? "Extracted" : ext === "failed" ? "Failed" : ext === "processing" ? "Processing" : "Pending";
                return (
                  <tr key={d.id} className="hover:bg-muted/30">
                    <td className="px-5 py-2.5 font-medium text-foreground">{d.name}</td>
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
                    <td className="px-5 py-2.5"><SeverityBadge variant={variant}>{label}</SeverityBadge></td>
                    <td className="px-5 py-2.5">
                      <div className="flex justify-end gap-1">
                        <button className="rounded p-1.5 text-muted-foreground hover:bg-accent" aria-label="View"><Eye className="h-3.5 w-3.5" /></button>
                        <button className="rounded p-1.5 text-muted-foreground hover:bg-accent" aria-label="Replace"><RefreshCw className="h-3.5 w-3.5" /></button>
                        <button
                          onClick={() => { removeDocument(d.id); showToast("Document removed", "success"); }}
                          className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Delete"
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
      </div>

      {/* Extraction & Review Status */}
      <div className="rounded-md border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Extraction & Review Status</h2>
            <SeverityBadge variant="pass">Completed</SeverityBadge>
          </div>
          <div className="flex items-center gap-2">
            <button className="text-[11px] font-medium text-primary hover:underline">View activity log</button>
            <button
              onClick={() => showToast("Review re-run", "success")}
              className="inline-flex items-center gap-1 rounded border border-border bg-background px-2.5 py-1.5 text-xs font-semibold hover:bg-accent"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Re-run review
            </button>
          </div>
        </div>
        <div className="mt-3 grid gap-2 text-xs sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded border border-border bg-background p-2.5">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">CAS extracted</div>
            <div className="mt-0.5 font-medium text-foreground">3</div>
          </div>
          <div className="rounded border border-border bg-background p-2.5">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">SDS sections</div>
            <div className="mt-0.5 font-medium text-foreground">16 / 16</div>
          </div>
          <div className="rounded border border-border bg-background p-2.5">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Reg. databases</div>
            <div className="mt-0.5 font-medium text-foreground">6 checked</div>
          </div>
          <div className="rounded border border-border bg-background p-2.5">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Last extracted</div>
            <div className="mt-0.5 font-mono text-foreground">2025-04-21 10:05</div>
          </div>
          <div className="rounded border border-border bg-background p-2.5">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Model / ruleset</div>
            <div className="mt-0.5 font-mono text-foreground">ReputAI-SDS v2.3</div>
          </div>
          <div className="rounded border border-border bg-background p-2.5">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Status</div>
            <div className="mt-0.5"><SeverityBadge variant="pass">Ready for review</SeverityBadge></div>
          </div>
        </div>
      </div>

      {/* Workflow / Governance Status (compact) */}
      <div className="rounded-md border border-border bg-muted/30 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>Current role: <span className="font-semibold text-primary">Maker (Amol)</span></span>
            <span>SDS review: <SeverityBadge variant="warning" className="ml-1">Needs review</SeverityBadge></span>
            <span>Desk Auditor approval: <span className="font-medium text-foreground">Required</span></span>
            <span>Prerequisites pending: <span className="font-semibold text-warning">3</span></span>
            <span>Next: <span className="font-medium text-foreground">Calculation Engine</span></span>
          </div>
          <span className="text-[11px] text-muted-foreground">Final SDS approval must be confirmed by Desk Auditor.</span>
        </div>
      </div>

      {/* SDS Validation — moved up: validate the document before reviewing extracted data */}
      <div className="rounded-md border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">SDS Validation</h2>
          {failingCount > 0 ? (
            <SeverityBadge variant="warning">
              {failingCount} substance{failingCount > 1 ? "s" : ""} fail{failingCount > 1 ? "" : "s"} GOTS restricted criteria
            </SeverityBadge>
          ) : (
            <SeverityBadge variant="pass">All clear</SeverityBadge>
          )}
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          SDS document validity is checked before chemical extraction results are reviewed.
        </p>

        {/* Detected SDS norm */}
        <div className={`mt-3 rounded border px-3 py-2.5 ${normUnresolved ? "border-warning/50 bg-warning/10" : "border-border bg-background"}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              {normUnresolved ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 text-warning" />
              ) : (
                <Check className="mt-0.5 h-4 w-4 text-success" />
              )}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Detected SDS norm</div>
                <div className="mt-0.5 text-sm font-medium text-foreground">
                  {NORMS[detectedNormId]?.label ?? "Unknown"}{" "}
                  <span className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${lowConfidence ? "bg-warning/20 text-foreground" : "bg-success/15 text-success"}`}>
                    {Math.round(detectionConfidence * 100)}% confidence
                  </span>
                </div>
                {normUnresolved && (
                  <div className="mt-1 text-[11px] font-medium text-foreground">
                    SDS norm could not be auto-detected — please confirm before proceeding.
                  </div>
                )}
                {overrideNorm && (
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    Auditor override applied: <span className="font-medium text-foreground">{NORMS[overrideNorm].label}</span>
                  </div>
                )}
              </div>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span>Override norm</span>
              <select
                value={overrideNorm}
                onChange={(e) => setOverrideNorm(e.target.value)}
                className="rounded border border-border bg-background px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">— Use detected —</option>
                {Object.entries(NORMS).map(([id, n]) => (
                  <option key={id} value={id}>{n.label}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {checks.map((c) => (
            <li
              key={c.label}
              className="flex flex-col gap-1.5 rounded border border-border bg-background px-3 py-2.5 text-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  {c.tone === "warn" ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 text-warning" />
                  ) : c.tone === "fail" ? (
                    <X className="mt-0.5 h-4 w-4 text-destructive" />
                  ) : (
                    <Check className="mt-0.5 h-4 w-4 text-success" />
                  )}
                  <div className="flex flex-col">
                    <span className="text-foreground">{c.label}</span>
                    {c.sublabel && (
                      <span className="text-[11px] text-muted-foreground">{c.sublabel}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="shrink-0 text-xs font-medium text-muted-foreground">{c.value}</span>
                  {c.expandable && (
                    <button
                      onClick={() => setSectionsOpen((v) => !v)}
                      className="text-[11px] font-medium text-primary hover:underline"
                    >
                      {sectionsOpen ? "Hide sections" : "View sections"}
                    </button>
                  )}
                </div>
              </div>
              {c.expandable && sectionsOpen && (
                <div className="ml-6 mt-1 grid gap-1 sm:grid-cols-2">
                  {sdsSections.map((s, i) => (
                    <div key={s} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Check className="h-3 w-3 text-success" />
                      <span className="font-mono text-[10px] text-muted-foreground">§{i + 1}</span>
                      <span className="text-foreground">{s}</span>
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>

        {/* Version History — kept compact within SDS Validation */}
        <div className="mt-4 rounded border border-border bg-background px-3 py-2.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <History className="mt-0.5 h-4 w-4 text-primary" />
              <div>
                <div className="text-sm font-medium text-foreground">Version History</div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  Previous: <span className="font-mono">v0.9</span> (2024-11-14) → Current:{" "}
                  <span className="font-mono">v1.0</span> (2025-04-19).
                </div>
                <ul className="mt-1.5 space-y-0.5 text-[11px] text-muted-foreground">
                  <li>• Composition changed — LD50 value updated</li>
                  <li>• Hazard code updated — H-code added in §12</li>
                  <li>• Revision date updated</li>
                  <li>• Signal word: unchanged (Danger)</li>
                </ul>
              </div>
            </div>
            <button
              onClick={() => setShowCompare((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-2.5 py-1.5 text-xs font-semibold hover:bg-accent"
            >
              <GitCompare className="h-3.5 w-3.5" />
              {showCompare ? "Hide comparison" : "Compare versions"}
            </button>
          </div>
          {showCompare && (
            <div className="mt-3 grid gap-2 rounded border border-warning/40 bg-warning/5 px-3 py-2.5 text-xs sm:grid-cols-2">
              <div>
                <div className="mb-1 font-semibold text-foreground">v0.9 — previous</div>
                <ul className="space-y-1 text-muted-foreground">
                  <li>§11 LD50: <span className="font-mono">1350 mg/kg</span></li>
                  <li>§12 LC50: <span className="font-mono text-warning">— missing —</span></li>
                  <li>Signal word: <span className="font-mono">Danger</span></li>
                </ul>
              </div>
              <div>
                <div className="mb-1 font-semibold text-foreground">v1.0 — current</div>
                <ul className="space-y-1 text-muted-foreground">
                  <li>§11 LD50: <span className="font-mono text-warning">1288 mg/kg</span></li>
                  <li>§12 LC50: <span className="font-mono text-warning">1.48 mg/L</span> (added)</li>
                  <li>Signal word: <span className="font-mono">Danger</span></li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Substance Inventory */}
      <p className="-mb-3 px-1 text-[11px] text-muted-foreground">Substances extracted from validated SDS documents.</p>
      <div className="rounded-md border border-border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/20 px-5 py-2 text-[11px]">
          <span className="font-semibold uppercase tracking-wide text-muted-foreground">Active rule packs:</span>
          {Object.entries(PRODUCT_TYPES).map(([pid, types]) => (
            <span key={pid} className="inline-flex items-center gap-1 rounded border border-border bg-background px-1.5 py-0.5">
              <span className="font-mono text-[11px] text-foreground">{pid}</span>
              <ProductTypeBadge types={types} />
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
          <h2 className="text-sm font-semibold">Substance Inventory</h2>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search CAS, name, H-code…"
                className="w-56 rounded border border-border bg-background py-1.5 pl-7 pr-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
            <button
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center gap-1 rounded bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" /> Add substance
            </button>
            <span className="text-xs text-muted-foreground">
              {filtered.length} of {substances.length}
            </span>
          </div>
        </div>

        {showAdd && (
          <div className="grid grid-cols-12 gap-2 border-b border-border bg-muted/30 px-5 py-3 text-xs">
            <input
              placeholder="CAS"
              value={draft.cas}
              onChange={(e) => setDraft({ ...draft, cas: e.target.value })}
              className="col-span-2 rounded border border-border bg-background px-2 py-1.5 font-mono"
            />
            <input
              placeholder="Substance name"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="col-span-3 rounded border border-border bg-background px-2 py-1.5"
            />
            <input
              placeholder="Conc."
              value={draft.concentration}
              onChange={(e) => setDraft({ ...draft, concentration: e.target.value })}
              className="col-span-1 rounded border border-border bg-background px-2 py-1.5"
            />
            <input
              placeholder="GHS H-codes"
              value={draft.ghs}
              onChange={(e) => setDraft({ ...draft, ghs: e.target.value })}
              className="col-span-2 rounded border border-border bg-background px-2 py-1.5 font-mono"
            />
            <input
              placeholder="Flag"
              value={draft.flag}
              onChange={(e) => setDraft({ ...draft, flag: e.target.value })}
              className="col-span-2 rounded border border-border bg-background px-2 py-1.5"
            />
            <select
              value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as SubstanceStatus })}
              className="col-span-1 rounded border border-border bg-background px-2 py-1.5"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
            <div className="col-span-1 flex gap-1">
              <button
                onClick={submitAdd}
                className="flex-1 rounded bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                Add
              </button>
              <button
                onClick={() => setShowAdd(false)}
                className="rounded border border-border bg-card px-2 py-1 hover:bg-accent"
                aria-label="Cancel"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/60 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-5 py-2.5">CAS Number</th>
                <th className="px-5 py-2.5">Substance Name</th>
                <th className="px-5 py-2.5">Conc.</th>
                <th className="px-5 py-2.5">GHS H-Codes</th>
                <th className="px-5 py-2.5">Biodegradability</th>
                <th className="px-5 py-2.5">Regulatory Source</th>
                <th className="px-5 py-2.5">Status</th>
                <th className="px-5 py-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-muted-foreground">
                    No substances match your search.
                  </td>
                </tr>
              )}
              {filtered.map((r) => {
                const meta = SUBSTANCE_META[r.cas];
                const isExpanded = expandedId === r.id;
                const showWhy = r.status !== "pass";
                if (editingId === r.id) {
                  return (
                    <tr key={r.id} className="bg-muted/30">
                      <td className="px-5 py-2">
                        <input
                          value={r.cas}
                          onChange={(e) => updateSubstance(r.id, { cas: e.target.value })}
                          className="w-full rounded border border-border bg-background px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="px-5 py-2">
                        <input
                          value={r.name}
                          onChange={(e) => updateSubstance(r.id, { name: e.target.value })}
                          className="w-full rounded border border-border bg-background px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-5 py-2">
                        <input
                          value={r.concentration}
                          onChange={(e) => updateSubstance(r.id, { concentration: e.target.value })}
                          className="w-full rounded border border-border bg-background px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-5 py-2">
                        <input
                          value={r.ghs}
                          onChange={(e) => updateSubstance(r.id, { ghs: e.target.value })}
                          className="w-full rounded border border-border bg-background px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="px-5 py-2"><BiodegCell cas={r.cas} /></td>
                      <td className="px-5 py-2">
                        <input
                          value={r.flag}
                          onChange={(e) => updateSubstance(r.id, { flag: e.target.value })}
                          className="w-full rounded border border-border bg-background px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-5 py-2">
                        <select
                          value={r.status}
                          onChange={(e) =>
                            updateSubstance(r.id, { status: e.target.value as SubstanceStatus })
                          }
                          className="rounded border border-border bg-background px-2 py-1 text-xs"
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABEL[s]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-2 text-right">
                        <button
                          onClick={() => {
                            setEditingId(null);
                            showToast("Substance updated", "success");
                          }}
                          className="rounded bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground"
                        >
                          Save
                        </button>
                      </td>
                    </tr>
                  );
                }
                return (
                  <Fragment key={r.id}>
                    <tr className="hover:bg-muted/30">
                      <td className="px-5 py-3 font-mono text-xs">{r.cas}</td>
                      <td className="px-5 py-3 font-medium text-foreground">
                        {r.name}
                        {showWhy && (
                          <button
                            onClick={() => setExpandedId(isExpanded ? null : r.id)}
                            className="ml-2 inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                          >
                            {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                            Why flagged?
                          </button>
                        )}
                      </td>
                      <td className="px-5 py-3 text-muted-foreground">{r.concentration}</td>
                      <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{r.ghs}</td>
                      <td className="px-5 py-3"><BiodegCell cas={r.cas} /></td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap gap-1">
                          {meta?.sources.map((s) => (
                            <SourceTag key={s.label} tone={s.tone}>
                              {s.label}
                            </SourceTag>
                          )) || <span className="text-xs text-muted-foreground">—</span>}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <SeverityBadge variant={r.status}>{STATUS_LABEL[r.status]}</SeverityBadge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => setEditingId(r.id)}
                            className="rounded p-1.5 text-muted-foreground hover:bg-accent"
                            aria-label="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              removeSubstance(r.id);
                              showToast("Substance removed", "success");
                            }}
                            className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            aria-label="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && meta && (
                      <tr className="bg-destructive/5">
                        <td colSpan={8} className="px-5 py-3">
                          <div className="grid gap-2 text-xs sm:grid-cols-2">
                            <div>
                              <div className="font-semibold text-foreground">Regulation source</div>
                              <div className="mt-0.5 flex flex-wrap gap-1">
                                {meta.sources.map((s) => (
                                  <SourceTag key={s.label} tone={s.tone}>{s.label}</SourceTag>
                                ))}
                              </div>
                            </div>
                            <div>
                              <div className="font-semibold text-foreground">Rule triggered</div>
                              <div className="mt-0.5 text-muted-foreground">{meta.rule}</div>
                            </div>
                            <div>
                              <div className="font-semibold text-foreground">Concentration threshold</div>
                              <div className="mt-0.5 font-mono text-muted-foreground">{meta.threshold}</div>
                            </div>
                            <div>
                              <div className="font-semibold text-foreground">Related hazard codes</div>
                              <div className="mt-0.5 font-mono text-muted-foreground">{r.ghs}</div>
                            </div>
                            <div>
                              <div className="font-semibold text-foreground">Decision logic</div>
                              <div className="mt-0.5">
                                <SeverityBadge
                                  variant={
                                    meta.decision === "auto-disapprove"
                                      ? "fail"
                                      : meta.decision === "warning"
                                      ? "warning"
                                      : "info"
                                  }
                                >
                                  {meta.decision === "auto-disapprove"
                                    ? "Auto-disapprove"
                                    : meta.decision === "warning"
                                    ? "Warning"
                                    : "Advisory"}
                                </SeverityBadge>
                              </div>
                            </div>
                            <div>
                              <div className="font-semibold text-foreground">Recommended auditor action</div>
                              <div className="mt-0.5 text-muted-foreground">{meta.action}</div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}

              {/* Proprietary row */}
              <tr className="bg-warning/5 hover:bg-warning/10">
                <td className="px-5 py-3 font-mono text-xs font-semibold text-warning">PROPRIETARY</td>
                <td className="px-5 py-3 font-medium text-foreground">
                  Undisclosed surfactant blend
                  <button
                    onClick={() => setProprietaryOpen((v) => !v)}
                    className="ml-2 inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                  >
                    {proprietaryOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                    View disclosure issue
                  </button>
                </td>
                <td className="px-5 py-3 text-muted-foreground">3%</td>
                <td className="px-5 py-3 font-mono text-xs text-muted-foreground">Not disclosed</td>
                <td className="px-5 py-3 text-xs text-muted-foreground">Not reported</td>
                <td className="px-5 py-3">
                  <SourceTag tone="warn">Disclosure rule</SourceTag>
                </td>
                <td className="px-5 py-3">
                  <SeverityBadge variant="warning">FLAGGED</SeverityBadge>
                </td>
                <td className="px-5 py-3"></td>
              </tr>
              {proprietaryOpen && (
                <tr className="bg-warning/5">
                  <td colSpan={8} className="px-5 py-3">
                    <div className="grid gap-2 text-xs sm:grid-cols-2">
                      <div>
                        <div className="font-semibold text-foreground">Substance</div>
                        <div className="mt-0.5 text-muted-foreground">Undisclosed surfactant blend</div>
                      </div>
                      <div>
                        <div className="font-semibold text-foreground">CAS</div>
                        <div className="mt-0.5 font-mono text-muted-foreground">Proprietary / not disclosed</div>
                      </div>
                      <div>
                        <div className="font-semibold text-foreground">Concentration</div>
                        <div className="mt-0.5 font-mono text-muted-foreground">3%</div>
                      </div>
                      <div>
                        <div className="font-semibold text-foreground">Rule</div>
                        <div className="mt-0.5 text-muted-foreground">
                          Full CAS disclosure required for substances above 1% concentration (GOTS Scope 4 §4.2)
                        </div>
                      </div>
                      <div>
                        <div className="font-semibold text-foreground">Impact</div>
                        <div className="mt-0.5 text-muted-foreground">Auditor action required before approval</div>
                      </div>
                      <div>
                        <div className="font-semibold text-foreground">Recommended action</div>
                        <div className="mt-0.5 text-muted-foreground">
                          Request full CAS disclosure from applicant via clarification request
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="m-5 mt-0 flex items-start gap-2.5 rounded border border-warning/40 bg-warning/10 px-3 py-2.5 text-xs">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <div className="text-foreground">
            <strong>1 substance has a proprietary CAS number.</strong> GOTS Scope 4 requires full
            CAS disclosure for all substances above 1% concentration. Auditor action required.
          </div>
        </div>
      </div>

      {/* Regulatory Screening Summary — derived from substance inventory */}
      <div className="rounded-md border border-border bg-card p-4">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Regulatory Screening Summary</h2>
          <span className="text-[11px] text-muted-foreground">Cross-checked against 8 regulatory sources</span>
        </div>
        <p className="mb-2 text-[11px] text-muted-foreground">
          Screening summary generated from extracted substance inventory and regulatory source checks.
        </p>
        <div className="flex flex-wrap gap-2">
          {[
            { key: "gots", tip: "GOTS Scope 4 v8.0 restricted substances list — auto-disapprove if matched", tone: "fail" as const, label: "GOTS Restricted: 1 fail", matches: [{ cas: "151-21-3", name: "Sodium dodecyl sulfate" }], citation: "GOTS Scope 4 v8.0 — Restricted Substances List, §2.4.5" },
            { key: "zdhc", tip: "ZDHC Manufacturing Restricted Substances List v3.1", tone: "fail" as const, label: "ZDHC MRSL: 1 match", matches: [{ cas: "151-21-3", name: "Sodium dodecyl sulfate" }], citation: "ZDHC MRSL v3.1 — Surfactants (Anionic, sulfated alkyl)" },
            { key: "echa", tip: "ECHA Substances of Very High Concern (Candidate List)", tone: "pass" as const, label: "ECHA SVHC: Not detected", matches: [], citation: "ECHA SVHC Candidate List (current revision)" },
            { key: "iarc", tip: "IARC carcinogen monographs Group 1, 2A, 2B", tone: "pass" as const, label: "IARC: Not detected", matches: [], citation: "IARC Monographs on the Identification of Carcinogenic Hazards" },
            { key: "ed", tip: "EU Endocrine Disruptor candidate list", tone: "pass" as const, label: "Endocrine Disruptors: None", matches: [], citation: "EU ED Assessment List (DG ENV)" },
            { key: "prop", tip: "Substances declared with proprietary CAS above 1% disclosure threshold", tone: "warn" as const, label: "Proprietary CAS: 1 flagged", matches: [{ cas: "PROPRIETARY", name: "Undisclosed surfactant blend" }], citation: "GOTS Scope 4 §3.1 — disclosure required >1%" },
            { key: "iucn", tip: "IUCN Red List of Threatened Species — natural dyes, biocides and animal-derived inputs", tone: "pass" as const, label: "IUCN Red List: Not detected", matches: [], citation: "IUCN Red List of Threatened Species (current assessment)" },
            { key: "epa", tip: "US EPA CompTox Chemicals Dashboard — additional hazard data", tone: "pass" as const, label: "EPA CompTox: Not detected", matches: [], citation: "US EPA CompTox Chemicals Dashboard" },
          ].map((src) => (
            <Tip key={src.key} label={src.tip}>
              <button
                type="button"
                onClick={() => setActiveSource(src.key)}
                className="flex cursor-pointer flex-col items-start gap-0.5 focus:outline-none"
              >
                <SourceTag tone={src.tone}>{src.label}</SourceTag>
                <span className="text-[10px] text-muted-foreground">
                  Last refreshed {REG_SOURCE_REFRESHED[src.key] ?? "—"}
                </span>
              </button>
            </Tip>
          ))}
        </div>
      </div>
      {activeSource && (
        <RegSourcePanel sourceKey={activeSource} onClose={() => setActiveSource(null)} />
      )}

      {/* ATE Calculation Summary */}
      <div className="rounded-md border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">ATE Calculation Summary</h2>
          </div>
          <SeverityBadge variant="warning">Needs review</SeverityBadge>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          ATE values are calculated from extracted SDS toxicological data and substance concentrations.
        </p>
        <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded border border-border bg-background p-2.5">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Route</div>
            <div className="mt-0.5 font-medium text-foreground">Oral (Rat)</div>
          </div>
          <div className="rounded border border-border bg-background p-2.5">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Input substances</div>
            <div className="mt-0.5 font-medium text-foreground">3 declared (1 contributing)</div>
          </div>
          <div className="rounded border border-border bg-background p-2.5">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">LD50 reference</div>
            <div className="mt-0.5 font-mono font-medium text-foreground">1,288 mg/kg</div>
          </div>
          <div className="rounded border border-border bg-background p-2.5">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Calculated ATE</div>
            <div className="mt-0.5 font-mono font-medium text-foreground">25,760 mg/kg</div>
          </div>
          <div className="rounded border border-border bg-background p-2.5">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Toxicity category</div>
            <div className="mt-0.5 font-medium text-foreground">Acute Tox. Category 4</div>
          </div>
          <div className="rounded border border-border bg-background p-2.5">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Confidence</div>
            <div className="mt-0.5 font-medium text-foreground">High (87%)</div>
          </div>
          <div className="rounded border border-border bg-background p-2.5">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Status</div>
            <div className="mt-0.5"><SeverityBadge variant="warning">Needs review</SeverityBadge></div>
          </div>
          <div className="flex items-center justify-end">
            <button
              onClick={() => setAteOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-border bg-background px-2.5 py-1.5 text-xs font-semibold hover:bg-accent"
            >
              {ateOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              View calculation logic
            </button>
          </div>
        </div>
        {ateOpen && (
          <div className="mt-3 rounded border border-info/30 bg-info/5 p-3 text-xs">
            <div className="font-semibold text-foreground">Formula (GHS Annex 1 — additivity)</div>
            <div className="mt-1 font-mono text-muted-foreground">100 / ATE(mix) = Σ (Ci / ATEi)</div>
            <table className="mt-3 w-full text-[11px]">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="pb-1 font-medium">Substance</th>
                  <th className="pb-1 font-medium">Conc. (Ci)</th>
                  <th className="pb-1 font-medium">LD50 source</th>
                  <th className="pb-1 font-medium">Contribution Ci/LD50</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="py-1">Sodium dodecyl sulfate</td>
                  <td className="py-1 font-mono">5%</td>
                  <td className="py-1 font-mono">1,288 mg/kg (ECHA)</td>
                  <td className="py-1 font-mono">0.003882</td>
                </tr>
                <tr>
                  <td className="py-1">Sodium N-(2-carboxyethyl)…</td>
                  <td className="py-1 font-mono">10%</td>
                  <td className="py-1 font-mono">&gt; 5,000 mg/kg (n/c)</td>
                  <td className="py-1 font-mono">~0</td>
                </tr>
                <tr>
                  <td className="py-1">(2-methoxymethylethoxy)propanol</td>
                  <td className="py-1 font-mono">5%</td>
                  <td className="py-1 font-mono">&gt; 5,000 mg/kg (n/c)</td>
                  <td className="py-1 font-mono">~0</td>
                </tr>
              </tbody>
            </table>
            <div className="mt-2 text-muted-foreground">
              ATE(mix) = 100 / 0.003882 = <span className="font-mono text-foreground">25,760 mg/kg</span> →
              <span className="ml-1 font-medium text-foreground">Acute Tox. Category 4</span> (review required)
            </div>
          </div>
        )}
      </div>

      {/* Hazard Code Screening */}
      <div className="rounded-md border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Hazard Code Screening</h2>
          <span className="text-xs text-muted-foreground">
            Per ReputAI / GOTS Scope 4 v8.0 decision rules
          </span>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <div className="rounded border border-destructive/30 bg-destructive/5 p-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-destructive">Red flags — auto-disapprove</h3>
              <SeverityBadge variant={detectedRed.length > 0 ? "fail" : "pass"}>
                {detectedRed.length > 0 ? `${detectedRed.length} found` : "Not detected"}
              </SeverityBadge>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {RED_FLAG_HCODES.map((c) => (
                <span
                  key={c}
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                    detectedRed.includes(c)
                      ? "bg-destructive text-destructive-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {c}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded border border-warning/30 bg-warning/5 p-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold">Yellow flags — highlight</h3>
              <SeverityBadge variant={detectedYellow.length > 0 ? "warning" : "pass"}>
                {detectedYellow.length > 0 ? `${detectedYellow.length} found` : "Not detected"}
              </SeverityBadge>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {YELLOW_FLAG_HCODES.map((c) => (
                <span
                  key={c}
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                    detectedYellow.includes(c)
                      ? "bg-warning text-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {c}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded border border-info/30 bg-info/5 p-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-info">Active codes — informational</h3>
              <SeverityBadge variant="info">{advisoryActive.length}</SeverityBadge>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {advisoryActive.length === 0 ? (
                <span className="text-[11px] text-muted-foreground">None</span>
              ) : (
                advisoryActive.map((c) => (
                  <span
                    key={c}
                    className="rounded bg-info/20 px-1.5 py-0.5 font-mono text-[10px] text-foreground"
                  >
                    {c}
                  </span>
                ))
              )}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Advisory only — does not auto-disapprove.
            </p>
          </div>
        </div>

        {/* Generated GHS Classification */}
        <div className="mt-4 rounded border border-border bg-background p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <h3 className="text-xs font-semibold">Generated GHS Classification</h3>
            </div>
            <SeverityBadge variant="warning">Review required</SeverityBadge>
          </div>
          <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex items-center justify-between rounded border border-border bg-card px-2.5 py-1.5">
              <span className="text-muted-foreground">Signal word</span>
              <span className="font-semibold text-destructive">Danger</span>
            </div>
            <div className="flex items-center justify-between rounded border border-border bg-card px-2.5 py-1.5">
              <span className="text-muted-foreground">Acute toxicity (oral)</span>
              <span className="font-medium text-foreground">Category 4</span>
            </div>
            <div className="flex items-center justify-between rounded border border-border bg-card px-2.5 py-1.5">
              <span className="text-muted-foreground">Skin irritation</span>
              <span className="font-medium text-foreground">Category 2</span>
            </div>
            <div className="flex items-center justify-between rounded border border-border bg-card px-2.5 py-1.5">
              <span className="text-muted-foreground">Eye damage</span>
              <span className="font-medium text-destructive">Category 1</span>
            </div>
            <div className="flex items-center justify-between rounded border border-border bg-card px-2.5 py-1.5">
              <span className="text-muted-foreground">Aquatic toxicity</span>
              <span className="font-medium text-destructive">Acute Cat. 1</span>
            </div>
            <div className="flex items-center justify-between rounded border border-border bg-card px-2.5 py-1.5">
              <span className="text-muted-foreground">Pictograms</span>
              <span className="font-medium text-foreground">GHS05 · GHS07 · GHS09</span>
            </div>
          </div>
        </div>
      </div>

      {/* Composition vs Hazard Consistency Check */}
      <div className="rounded-md border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Composition &amp; Hazard Consistency Check</h2>
          </div>
          <span className="text-[11px] text-muted-foreground">
            SDS §2 vs §3 vs extracted hazards vs generated classification
          </span>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Consistency checks compare SDS sections, substance inventory, regulatory flags, and generated classifications.
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {consistencyChecks.map((c) => (
            <li
              key={c.label}
              className={`flex items-start justify-between gap-3 rounded border px-3 py-2 text-xs ${
                c.status === "fail"
                  ? "border-destructive/30 bg-destructive/5"
                  : c.status === "warn"
                  ? "border-warning/30 bg-warning/5"
                  : "border-border bg-background"
              }`}
            >
              <div className="flex items-start gap-2">
                {c.status === "pass" ? (
                  <Check className="mt-0.5 h-3.5 w-3.5 text-success" />
                ) : c.status === "warn" ? (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 text-warning" />
                ) : (
                  <X className="mt-0.5 h-3.5 w-3.5 text-destructive" />
                )}
                <div>
                  <div className="text-foreground">{c.label}</div>
                  {c.status !== "pass" && (
                    <Tip label={c.detail}>
                      <button className="mt-0.5 text-[11px] font-medium text-primary hover:underline">
                        View mismatch logic
                      </button>
                    </Tip>
                  )}
                </div>
              </div>
              {c.status === "fail" && <SeverityBadge variant="fail">Mismatch</SeverityBadge>}
              {c.status === "warn" && <SeverityBadge variant="warning">Review</SeverityBadge>}
              {c.status === "pass" && <SeverityBadge variant="pass">OK</SeverityBadge>}
            </li>
          ))}
        </ul>
      </div>

      {/* Audit Metadata / Activity Log */}
      <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span>Last reviewed by: <span className="font-medium text-foreground">AI + Maker (Amol)</span></span>
            <span>Reviewed: <span className="font-mono">2025-04-21 10:05</span></span>
            <span>Model: <span className="font-mono">ReputAI-SDS v2.3</span></span>
            <span>Sources: GOTS · ZDHC · ECHA · IARC · REACH · ED list · IUCN · EPA CompTox</span>
          </div>
          <button className="font-medium text-primary hover:underline">View audit trail →</button>
        </div>
      </div>

      {/* Maker / Checker governance strip */}
      <div className="rounded-md border border-border bg-muted/30 px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-3 text-xs">
          <div className="flex items-start gap-2">
            <Lock className="mt-0.5 h-3.5 w-3.5 text-muted-foreground" />
            <div>
              <div className="font-semibold text-foreground">
                Current role: <span className="text-primary">Maker (Amol)</span>
              </div>
              <div className="mt-0.5 text-muted-foreground">
                Final SDS approval must be confirmed by Desk Auditor (Checker).
                Calculation Engine unlocks after auditor confirms SDS validation, restricted substance
                screening, and ATE calculation review.
              </div>
            </div>
          </div>
          <button
            onClick={() => setShowClarify((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded border border-border bg-background px-2.5 py-1.5 text-xs font-semibold hover:bg-accent"
          >
            <MessageSquare className="h-3.5 w-3.5" /> Draft clarification request
          </button>
        </div>
        {showClarify && (
          <div className="mt-3 rounded border border-info/30 bg-info/5 p-3 text-xs">
            <div className="mb-1 font-semibold text-foreground">Clarification request to applicant — draft</div>
            <textarea
              defaultValue={`Dear Applicant,

To proceed with the GOTS Scope 4 SDS assessment for case CU-GOTS-S4-2025-00428, please provide:

1. Full CAS disclosure for the proprietary surfactant blend (3% concentration) declared in SDS §3.
2. Revised SDS that resolves the restricted-substance flag for Sodium dodecyl sulfate (CAS 151-21-3) — either substitution or justification.
3. Confirmation that Section 15 regulatory information lists all GOTS-restricted substances present.
4. Any missing or inconsistent SDS details identified during composition/hazard consistency check.

Regards,
ReputAI Audit Desk`}
              className="h-40 w-full rounded border border-border bg-background p-2 font-mono text-[11px] focus:outline-none focus:ring-1 focus:ring-ring"
            />
            <div className="mt-2 flex justify-end gap-2">
              <button
                onClick={() => setShowClarify(false)}
                className="rounded border border-border bg-background px-2.5 py-1 text-xs hover:bg-accent"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowClarify(false);
                  showToast("Clarification request drafted", "success");
                }}
                className="rounded bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                Send to applicant
              </button>
            </div>
          </div>
        )}
      </div>

      <CompositionCheckCard substances={substances} />
      <HCodeValidationCard substances={substances} />
      <MultiRoundComparisonCard />

      <StepConfirmBar
        step="sds"
        nextTo="/calculation"
        nextLabel="Continue to Calculation Engine"
        lockConfirm={normUnresolved}
        lockConfirmTooltip={normUnresolved ? "SDS norm could not be auto-detected — select a norm via Override before confirming." : undefined}
        extraAction={
          <Tip label="Calculation Engine unlocks after auditor confirms SDS validation, restricted substance screening, and ATE calculation review.">
            <span className="inline-flex items-center gap-1 rounded border border-warning/40 bg-warning/10 px-2 py-1 text-[11px] font-medium text-foreground">
              <Info className="h-3 w-3" /> 3 prerequisites pending
            </span>
          </Tip>
        }
      />
    </div>
  );
}
