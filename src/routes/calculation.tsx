import { useState, Fragment } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { SeverityBadge } from "@/components/SeverityBadge";
import { StepConfirmBar } from "@/components/StepConfirmBar";
import {
  RotateCcw,
  ChevronDown,
  ChevronRight,
  Info,
  FileText,
  Database,
  PencilLine,
  ShieldCheck,
  AlertTriangle,
  History,
  MessageSquarePlus,
  Lock,
} from "lucide-react";
import { useCaseStore, toxVerdict, type ToxParam } from "@/store/useCaseStore";
import { PRODUCT_TYPES, ECHA_TOX_DATA } from "@/lib/refinements";
import { ProductTypeBadge } from "@/routes/index";

const PRODUCTS = ["ABC-1", "ABC-2", "ABC-3", "ABC-4"] as const;
type ProductId = (typeof PRODUCTS)[number];
type TabId = ProductId | "rollup";

export const Route = createFileRoute("/calculation")({
  component: CalculationPage,
});

// ---------- Helpers ----------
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

function SourceTag({ kind }: { kind: "sds" | "inventory" | "manual" }) {
  const map = {
    sds: { icon: FileText, label: "Extracted from SDS", cls: "bg-blue-50 text-blue-700 border-blue-200" },
    inventory: { icon: Database, label: "Substance Inventory", cls: "bg-slate-50 text-slate-700 border-slate-200" },
    manual: { icon: PencilLine, label: "Manual entry", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  } as const;
  const { icon: Icon, label, cls } = map[kind];
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${cls}`}>
      <Icon className="h-2.5 w-2.5" /> {label}
    </span>
  );
}

function RuleTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded border border-border bg-muted/40 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
      <ShieldCheck className="h-2.5 w-2.5" /> {children}
    </span>
  );
}

function ConfBadge({ level }: { level: "High" | "Medium" | "Low" }) {
  const cls =
    level === "High"
      ? "bg-success/10 text-success border-success/30"
      : level === "Medium"
      ? "bg-warning/10 text-foreground border-warning/40"
      : "bg-destructive/10 text-destructive border-destructive/30";
  return (
    <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${cls}`}>
      {level}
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

// ---------- Data with provenance ----------
interface Component {
  name: string;
  pct: number;
  value: number;
  contribution: number;
  source: "sds" | "inventory" | "manual";
  confidence: "High" | "Medium" | "Low";
  updatedBy: string;
}

const ld50Components: Component[] = [
  { name: "Component A", pct: 13, value: 5000, contribution: 13 / 5000, source: "sds", confidence: "High", updatedBy: "AI · 96%" },
  { name: "Component B", pct: 2.6, value: 2500, contribution: 2.6 / 2500, source: "inventory", confidence: "High", updatedBy: "Inventory v2.4" },
  { name: "Component C", pct: 3, value: 2500, contribution: 3 / 2500, source: "manual", confidence: "Medium", updatedBy: "Maker · Amol" },
  { name: "Component D", pct: 3, value: 500, contribution: 3 / 500, source: "sds", confidence: "High", updatedBy: "AI · 92%" },
];

const lc50Components: Component[] = [
  { name: "Component A", pct: 13, value: 10000, contribution: 13 / 10000, source: "sds", confidence: "High", updatedBy: "AI · 95%" },
  { name: "Component B", pct: 2.6, value: 460, contribution: 2.6 / 460, source: "inventory", confidence: "Medium", updatedBy: "Inventory v2.4" },
  { name: "Component C", pct: 3, value: 100, contribution: 3 / 100, source: "manual", confidence: "Medium", updatedBy: "Maker · Amol" },
  { name: "Component D", pct: 3, value: 100, contribution: 3 / 100, source: "sds", confidence: "Low", updatedBy: "AI · 71%" },
];

// ---------- ATE table ----------
function ATETable({
  title,
  subtitle,
  unit,
  threshold,
  thresholdRule,
  components,
  regulationTags,
}: {
  title: string;
  subtitle?: string;
  unit: string;
  threshold: number;
  thresholdRule: string;
  components: Component[];
  regulationTags: string[];
}) {
  const [showLogic, setShowLogic] = useState(false);
  const total = components.reduce((s, c) => s + c.contribution, 0);
  const ate = 100 / total;
  const pass = ate > threshold;

  const passTip = `ATE = ${ate.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${unit}, above threshold > ${threshold.toLocaleString()} ${unit}. Mixture passes ${title.includes("LD50") ? "oral acute" : "aquatic acute"} toxicity assessment.`;
  const failTip = `ATE = ${ate.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${unit}, below threshold > ${threshold.toLocaleString()} ${unit}. Classified as toxicity risk and requires auditor review.`;

  return (
    <div className="rounded-md border border-border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold">{title}</h3>
            {regulationTags.map((t) => (
              <RuleTag key={t}>{t}</RuleTag>
            ))}
          </div>
          {subtitle && <p className="mt-0.5 text-xs font-medium text-foreground/70">{subtitle}</p>}
          <p className="mt-0.5 text-xs text-muted-foreground">
            ATE (mix) = 100 ÷ Σ (% concentration ÷ individual {title.includes("LD50") ? "LD50" : "LC50"})
          </p>
        </div>
        <Tip label={pass ? passTip : failTip}>
          <SeverityBadge variant={pass ? "pass" : "fail"} className="text-sm">
            {pass ? "Pass" : "Fail"}
          </SeverityBadge>
        </Tip>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Component</th>
              <th className="px-3 py-2 text-right">% conc.</th>
              <th className="px-3 py-2 text-right">Value ({unit})</th>
              <th className="px-3 py-2 text-right">Contribution</th>
              <th className="px-3 py-2 text-left">Source · Confidence</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-mono">
            {components.map((c) => (
              <tr key={c.name}>
                <td className="px-3 py-2 font-sans font-medium text-foreground">{c.name}</td>
                <td className="px-3 py-2 text-right">{c.pct}%</td>
                <td className="px-3 py-2 text-right">{c.value.toLocaleString()}</td>
                <td className="px-3 py-2 text-right">
                  {c.pct} / {c.value.toLocaleString()} = {c.contribution.toFixed(6)}
                </td>
                <td className="px-3 py-2 font-sans">
                  <div className="flex flex-wrap items-center gap-1">
                    <SourceTag kind={c.source} />
                    <ConfBadge level={c.confidence} />
                    <span className="text-[10px] text-muted-foreground">· {c.updatedBy}</span>
                  </div>
                </td>
              </tr>
            ))}
            <tr className="bg-muted/30 font-semibold">
              <td className="px-3 py-2 font-sans" colSpan={3}>
                Total sum (Σ)
              </td>
              <td className="px-3 py-2 text-right">{total.toFixed(6)}</td>
              <td className="px-3 py-2"></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3 text-xs">
        <div className="font-mono text-foreground">
          ATE ({unit}) = 100 / {total.toFixed(6)} ={" "}
          <span className="font-semibold">
            {ate.toLocaleString(undefined, { maximumFractionDigits: 2 })} {unit}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">
            Threshold: &gt; {threshold.toLocaleString()} {unit}
          </span>
          <RuleTag>{thresholdRule}</RuleTag>
          <button
            onClick={() => setShowLogic((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-accent"
          >
            {showLogic ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            View calculation logic
          </button>
        </div>
      </div>

      {showLogic && (
        <div className="border-t border-border bg-muted/20 px-5 py-3 text-[11px] leading-relaxed text-foreground">
          <div className="grid gap-2 md:grid-cols-2">
            <div>
              <div className="font-semibold text-muted-foreground">Formula used</div>
              <div className="font-mono">100 ÷ Σ (Cᵢ ÷ ATEᵢ)</div>
            </div>
            <div>
              <div className="font-semibold text-muted-foreground">Concentrations · ATE values</div>
              <div className="font-mono">
                {components.map((c) => `${c.pct}%/${c.value}`).join(" + ")}
              </div>
            </div>
            <div>
              <div className="font-semibold text-muted-foreground">Total Σ</div>
              <div className="font-mono">{total.toFixed(6)}</div>
            </div>
            <div>
              <div className="font-semibold text-muted-foreground">Final ATE</div>
              <div className="font-mono">{ate.toLocaleString(undefined, { maximumFractionDigits: 2 })} {unit}</div>
            </div>
            <div>
              <div className="font-semibold text-muted-foreground">Threshold applied</div>
              <div className="font-mono">&gt; {threshold.toLocaleString()} {unit} ({thresholdRule})</div>
            </div>
            <div>
              <div className="font-semibold text-muted-foreground">Pass / Fail reason</div>
              <div>{pass ? "ATE exceeds safety threshold." : "ATE below threshold — toxicity classification triggered."}</div>
            </div>
            <div className="md:col-span-2">
              <div className="font-semibold text-muted-foreground">Regulation source</div>
              <div className="flex flex-wrap gap-1 pt-1">
                {regulationTags.map((t) => (
                  <RuleTag key={t}>{t}</RuleTag>
                ))}
                <RuleTag>{thresholdRule}</RuleTag>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Chronic Aquatic Toxicity (CLP Annex I §4.1.3.5 summation method) ----------
interface ChronicComponent {
  name: string;
  pct: number;
  category: "Chronic 1" | "Chronic 2" | "Chronic 3" | "Not classified";
  mFactor: number; // applied to Chronic 1 contributions
}

const chronicComponents: ChronicComponent[] = [
  { name: "Ingredient A", pct: 2, category: "Chronic 1", mFactor: 1 },
  { name: "Ingredient B", pct: 10, category: "Chronic 2", mFactor: 1 },
  { name: "Ingredient C", pct: 15, category: "Chronic 3", mFactor: 1 },
  { name: "Water / inert remainder", pct: 73, category: "Not classified", mFactor: 1 },
];

function ChronicAquaticCard() {
  const [showLogic, setShowLogic] = useState(false);

  // Weighted contribution shown per row uses the M × % rule for Chronic 1; lower categories show their raw %.
  const rows = chronicComponents.map((c) => {
    let weighted = 0;
    if (c.category === "Chronic 1") weighted = c.mFactor * c.pct;
    else if (c.category === "Chronic 2") weighted = c.pct;
    else if (c.category === "Chronic 3") weighted = c.pct;
    return { ...c, weighted };
  });

  const sumC1 = chronicComponents.filter((c) => c.category === "Chronic 1").reduce((s, c) => s + c.mFactor * c.pct, 0);
  const sumC2 = chronicComponents.filter((c) => c.category === "Chronic 2").reduce((s, c) => s + c.pct, 0);
  const sumC3 = chronicComponents.filter((c) => c.category === "Chronic 3").reduce((s, c) => s + c.pct, 0);

  const cat1Total = sumC1; // ≥ 25%
  const cat2Total = 10 * sumC1 + sumC2; // ≥ 25%
  const cat3Total = 100 * sumC1 + 10 * sumC2 + sumC3; // ≥ 25%

  let category: "Chronic 1" | "Chronic 2" | "Chronic 3" | "Not classified" = "Not classified";
  if (cat1Total >= 25) category = "Chronic 1";
  else if (cat2Total >= 25) category = "Chronic 2";
  else if (cat3Total >= 25) category = "Chronic 3";

  // GOTS Scope 4 v8.0: Chronic 1 / Chronic 2 trigger restriction → fail; Chronic 3 → fail (eco-toxic); Not classified → pass.
  const pass = category === "Not classified";
  const passTip = "Mixture not classified as chronic aquatic toxicant per CLP §4.1.3.5 summation method. Meets GOTS Scope 4 ecotoxicity threshold.";
  const failTip = `Mixture classified as ${category} per CLP §4.1.3.5 summation method. Fails GOTS Scope 4 ecotoxicity threshold (Chronic 1–3 restricted).`;

  const catChip = (cat: ChronicComponent["category"]) => {
    const map = {
      "Chronic 1": "bg-destructive/10 text-destructive border-destructive/30",
      "Chronic 2": "bg-warning/15 text-foreground border-warning/40",
      "Chronic 3": "bg-warning/10 text-foreground border-warning/30",
      "Not classified": "bg-muted/50 text-muted-foreground border-border",
    } as const;
    return <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${map[cat]}`}>{cat}</span>;
  };

  return (
    <div className="rounded-md border border-border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold">Chronic Aquatic Toxicity Classification</h3>
            <RuleTag>CLP Annex I §4.1.3.5</RuleTag>
            <RuleTag>EC 1272/2008</RuleTag>
            <RuleTag>OECD 210/211</RuleTag>
          </div>
          <p className="mt-0.5 text-xs font-medium text-foreground/70">Mixture summation method — long-term aquatic hazard</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Σ (M × % Chronic 1) ≥ 25% → Cat 1 · 10·ΣC1 + ΣC2 ≥ 25% → Cat 2 · 100·ΣC1 + 10·ΣC2 + ΣC3 ≥ 25% → Cat 3
          </p>
        </div>
        <Tip label={pass ? passTip : failTip}>
          <SeverityBadge variant={pass ? "pass" : "fail"} className="text-sm">
            {pass ? "Pass" : "Fail"}
          </SeverityBadge>
        </Tip>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Component</th>
              <th className="px-3 py-2 text-right">% conc.</th>
              <th className="px-3 py-2 text-left">Chronic category</th>
              <th className="px-3 py-2 text-right">M-factor</th>
              <th className="px-3 py-2 text-right">Weighted contribution</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-mono">
            {rows.map((r) => (
              <tr key={r.name}>
                <td className="px-3 py-2 font-sans font-medium text-foreground">{r.name}</td>
                <td className="px-3 py-2 text-right">{r.pct}%</td>
                <td className="px-3 py-2 font-sans">{catChip(r.category)}</td>
                <td className="px-3 py-2 text-right">{r.category === "Chronic 1" ? r.mFactor : "—"}</td>
                <td className="px-3 py-2 text-right">
                  {r.category === "Not classified"
                    ? "—"
                    : r.category === "Chronic 1"
                    ? `${r.mFactor} × ${r.pct}% = ${r.weighted}%`
                    : `${r.weighted}%`}
                </td>
              </tr>
            ))}
            <tr className="bg-muted/30 font-semibold">
              <td className="px-3 py-2 font-sans" colSpan={4}>Σ Chronic 1 (M-weighted) · Σ Chronic 2 · Σ Chronic 3</td>
              <td className="px-3 py-2 text-right">{sumC1}% · {sumC2}% · {sumC3}%</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="grid gap-2 border-t border-border bg-muted/10 px-5 py-3 text-[11px] sm:grid-cols-3">
        <div className={`rounded border px-2.5 py-1.5 ${cat1Total >= 25 ? "border-destructive/40 bg-destructive/10" : "border-border bg-background"}`}>
          <div className="font-semibold text-muted-foreground">Cat 1 test</div>
          <div className="font-mono text-foreground">Σ(M × %C1) = {cat1Total}% {cat1Total >= 25 ? "≥" : "<"} 25%</div>
        </div>
        <div className={`rounded border px-2.5 py-1.5 ${cat2Total >= 25 ? "border-warning/50 bg-warning/10" : "border-border bg-background"}`}>
          <div className="font-semibold text-muted-foreground">Cat 2 test</div>
          <div className="font-mono text-foreground">10·ΣC1 + ΣC2 = {cat2Total}% {cat2Total >= 25 ? "≥" : "<"} 25%</div>
        </div>
        <div className={`rounded border px-2.5 py-1.5 ${cat3Total >= 25 ? "border-warning/40 bg-warning/10" : "border-border bg-background"}`}>
          <div className="font-semibold text-muted-foreground">Cat 3 test</div>
          <div className="font-mono text-foreground">100·ΣC1 + 10·ΣC2 + ΣC3 = {cat3Total}% {cat3Total >= 25 ? "≥" : "<"} 25%</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3 text-xs">
        <div className="font-mono text-foreground">
          Result: mixture classified as <span className="font-semibold">{category}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">GOTS threshold: Chronic 1–3 restricted</span>
          <RuleTag>GOTS Scope 4 v8.0 §2.4.6</RuleTag>
          <button
            onClick={() => setShowLogic((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-accent"
          >
            {showLogic ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            View calculation logic
          </button>
        </div>
      </div>

      {showLogic && (
        <div className="border-t border-border bg-muted/20 px-5 py-3 text-[11px] leading-relaxed text-foreground">
          <div className="grid gap-2 md:grid-cols-2">
            <div>
              <div className="font-semibold text-muted-foreground">Regulation</div>
              <div>CLP Regulation (EC) No 1272/2008, Annex I §4.1.3.5 — Mixture summation method for chronic aquatic hazard.</div>
            </div>
            <div>
              <div className="font-semibold text-muted-foreground">Formulae applied</div>
              <div className="font-mono">Cat 1: Σ(M × %C1) ≥ 25%</div>
              <div className="font-mono">Cat 2: 10·Σ(M × %C1) + Σ%C2 ≥ 25%</div>
              <div className="font-mono">Cat 3: 100·Σ%C1 + 10·Σ%C2 + Σ%C3 ≥ 25%</div>
            </div>
            <div>
              <div className="font-semibold text-muted-foreground">Inputs</div>
              <div className="font-mono">A 2% (C1, M=1) · B 10% (C2) · C 15% (C3) · 73% inert</div>
            </div>
            <div>
              <div className="font-semibold text-muted-foreground">Worked tests</div>
              <div className="font-mono">Cat 1: {cat1Total}% — {cat1Total >= 25 ? "triggered" : "not triggered"}</div>
              <div className="font-mono">Cat 2: {cat2Total}% — {cat2Total >= 25 ? "triggered" : "not triggered"}</div>
              <div className="font-mono">Cat 3: {cat3Total}% — {cat3Total >= 25 ? "triggered" : "not triggered"}</div>
            </div>
            <div className="md:col-span-2">
              <div className="font-semibold text-muted-foreground">Conclusion</div>
              <div>Mixture classified as <span className="font-semibold">{category}</span>. {pass ? "Meets GOTS Scope 4 ecotoxicity threshold." : "Fails GOTS Scope 4 — Chronic 1–3 mixtures are restricted; auditor review required."}</div>
            </div>
            <div className="md:col-span-2">
              <div className="font-semibold text-muted-foreground">Regulation source</div>
              <div className="flex flex-wrap gap-1 pt-1">
                <RuleTag>CLP Annex I §4.1.3.5</RuleTag>
                <RuleTag>EC 1272/2008</RuleTag>
                <RuleTag>OECD 210/211</RuleTag>
                <RuleTag>GOTS Scope 4 v8.0 §2.4.6</RuleTag>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
function GHSCard() {
  const [showBasis, setShowBasis] = useState(false);
  const rows = [
    { k: "Acute Toxicity (Oral)", v: "Category 4", tone: "warning" as const, basis: "ATE 9,225 mg/kg → boundary; SDS sample 1,288 mg/kg triggers Cat 4." },
    { k: "Aquatic Acute", v: "Category 1", tone: "destructive" as const, basis: "LC50 1.48 mg/L < 1 mg/L bracket on SDS sample." },
    { k: "Aquatic Chronic", v: "Category 1", tone: "destructive" as const, basis: "Chronic NOEC < 0.1 mg/L bracket per CLP Annex I." },
    { k: "Skin Irritation", v: "Category 2", tone: "warning" as const, basis: "Declared in SDS §2 (H315)." },
    { k: "Eye Damage", v: "Category 1", tone: "destructive" as const, basis: "Declared in SDS §2 (H318)." },
  ];
  return (
    <div className="rounded-md border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
        <div>
          <h3 className="text-sm font-semibold">Generated GHS Classification</h3>
          <p className="text-xs text-muted-foreground">Derived from ATE results, SDS hazards and CLP Annex I criteria.</p>
        </div>
        <div className="flex items-center gap-2">
          <MiniBadge tone="destructive">Signal word: Danger</MiniBadge>
          <MiniBadge tone="warning">Final: Review required</MiniBadge>
        </div>
      </div>
      <div className="grid gap-3 px-5 py-4 md:grid-cols-2">
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.k} className="flex items-center justify-between rounded border border-border bg-background px-3 py-2 text-xs">
              <span className="text-foreground">{r.k}</span>
              <Tip label={r.basis}>
                <MiniBadge tone={r.tone}>{r.v}</MiniBadge>
              </Tip>
            </div>
          ))}
        </div>
        <div className="space-y-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Hazard statements</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {["H302", "H315", "H318", "H400", "H410"].map((h) => (
                <MiniBadge key={h} tone="info">{h}</MiniBadge>
              ))}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Pictograms</div>
            <div className="mt-1 flex flex-wrap gap-1">
              <MiniBadge tone="warning">⚠ Exclamation mark</MiniBadge>
              <MiniBadge tone="destructive">☠ Acute toxicity</MiniBadge>
              <MiniBadge tone="destructive">🐟 Environment</MiniBadge>
              <MiniBadge tone="destructive">⚗ Corrosive</MiniBadge>
            </div>
          </div>
          <button
            onClick={() => setShowBasis((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-accent"
          >
            {showBasis ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            View classification basis
          </button>
          {showBasis && (
            <div className="rounded border border-border bg-muted/20 px-3 py-2 text-[11px] leading-relaxed text-foreground">
              <div>• Oral Cat 4 ← ATE oral &lt; 2,000 mg/kg (CLP Annex I §3.1).</div>
              <div>• Aquatic Acute Cat 1 ← LC50 ≤ 1 mg/L (CLP Annex I §4.1).</div>
              <div>• Aquatic Chronic Cat 1 ← NOEC ≤ 0.1 mg/L.</div>
              <div>• Skin/Eye categories taken from declared SDS §2 (H315, H318).</div>
              <div>• Signal word "Danger" set by highest-severity category present.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- Consistency Check ----------
function ConsistencyCheck() {
  const rows = [
    { k: "SDS §11 toxicity data matches calculation inputs", s: "pass" as const },
    { k: "SDS §12 ecological data matches aquatic classification", s: "pass" as const },
    { k: "Composition % matches Substance Inventory", s: "warning" as const, why: "Component C concentration differs by 0.4% vs inventory v2.4." },
    { k: "Generated hazard category matches declared SDS hazards", s: "warning" as const, why: "SDS §2 declares H302 only — generated set adds H400, H410." },
    { k: "Signal word matches generated classification", s: "pass" as const },
    { k: "Restricted substance flags consistent with calculation", s: "mismatch" as const, why: "SVHC (REACH Annex XIV) flag from SDS pre-screening not reflected in current calc set." },
  ];
  return (
    <div className="rounded-md border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <h3 className="text-sm font-semibold">SDS &amp; Composition Consistency Check</h3>
        <MiniBadge tone="warning">2 warnings · 1 mismatch</MiniBadge>
      </div>
      <div className="divide-y divide-border">
        {rows.map((r) => (
          <div key={r.k} className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs">
            <span className="text-foreground">{r.k}</span>
            <div className="flex items-center gap-2">
              {r.s === "pass" && <MiniBadge tone="success">Pass</MiniBadge>}
              {r.s === "warning" && (
                <Tip label={r.why ?? ""}>
                  <MiniBadge tone="warning">Warning · view mismatch logic</MiniBadge>
                </Tip>
              )}
              {r.s === "mismatch" && (
                <Tip label={r.why ?? ""}>
                  <MiniBadge tone="destructive">Mismatch · needs auditor review</MiniBadge>
                </Tip>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Final Calculation Decision ----------
function FinalDecisionSection({
  ld50ATE,
  lc50ATE,
  failed,
  total,
}: {
  ld50ATE: number;
  lc50ATE: number;
  failed: number;
  total: number;
}) {
  const [showLogic, setShowLogic] = useState(false);
  return (
    <div className="rounded-md border border-destructive/40 bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
        <div>
          <h3 className="text-sm font-semibold">Final Calculation Decision</h3>
          <p className="text-xs text-muted-foreground">
            One case-level decision derived from mixture ATE, direct SDS toxicity, restricted substance flags and consistency checks.
          </p>
        </div>
        <SeverityBadge variant="fail" className="px-3 py-1 text-sm">
          Disapproved · Review Required
        </SeverityBadge>
      </div>
      <div className="grid gap-4 px-5 py-4 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Decision basis</div>
          <ul className="space-y-1.5 text-xs text-foreground">
            <li className="flex items-center justify-between rounded border border-border bg-background px-3 py-1.5">
              <span>Mixture ATE result</span><MiniBadge tone="success">Approved</MiniBadge>
            </li>
            <li className="flex items-center justify-between rounded border border-border bg-background px-3 py-1.5">
              <span>Direct SDS toxicity result</span><MiniBadge tone="destructive">Disapproved</MiniBadge>
            </li>
            <li className="flex items-center justify-between rounded border border-border bg-background px-3 py-1.5">
              <span>Failed direct SDS parameters</span><MiniBadge tone="destructive">{failed} of {total}</MiniBadge>
            </li>
            <li className="flex items-center justify-between rounded border border-border bg-background px-3 py-1.5">
              <span>Restricted substance present</span><MiniBadge tone="destructive">Yes — Sodium dodecyl sulfate</MiniBadge>
            </li>
            <li className="flex items-center justify-between rounded border border-border bg-background px-3 py-1.5">
              <span>SDS / composition mismatch</span><MiniBadge tone="warning">1 unresolved</MiniBadge>
            </li>
            <li className="flex items-center justify-between rounded border border-border bg-background px-3 py-1.5">
              <span>Overall calculation risk</span><MiniBadge tone="destructive">High</MiniBadge>
            </li>
          </ul>
          <div className="rounded border border-warning/30 bg-warning/5 px-3 py-2 text-[11px] text-foreground">
            <strong>Recommended action:</strong> Request revised SDS, reject chemical input, or document a justified exception.
          </div>
          <button
            onClick={() => setShowLogic((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-accent"
          >
            {showLogic ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            View final decision logic
          </button>
          {showLogic && (
            <div className="rounded border border-border bg-muted/20 px-3 py-2 text-[11px] leading-relaxed text-foreground">
              <div>• <strong>Inputs contributing:</strong> ATE mixture (LD50/LC50), direct SDS LD50/LC50/EC50/IC50, restricted substance flag, SDS/composition consistency.</div>
              <div>• <strong>Thresholds failed:</strong> LD50 1,288 &lt; 2,000 mg/kg; LC50 1.48 &lt; 100 mg/L; EC50 1.8 &lt; 100 mg/L; IC50 18.8 &lt; 100 mg/L.</div>
              <div>• <strong>Rules triggered:</strong> CLP Annex I §3.1 (Acute Oral Cat 4), §4.1 (Aquatic Acute Cat 1), GOTS Scope 4 restricted substance rule.</div>
              <div>• <strong>Why direct SDS overrides mixture pass:</strong> CLP requires the most stringent applicable classification — a single substance failing toxicity criteria triggers the mixture's hazard category regardless of additivity outcome.</div>
              <div>• <strong>Sources:</strong> CLP Regulation (EC) 1272/2008, OECD 201/202/203/425, GOTS Scope 4 v8.0.</div>
              <div>• <strong>Auditor action required:</strong> Acknowledge failures, resolve consistency mismatch, confirm or flag for revision.</div>
              <div>• <strong>Next workflow impact:</strong> Carries Disapproved status to Desk Audit Checklist and Report.</div>
              <div className="pt-1 italic text-muted-foreground">
                Although the mixture ATE calculation passes CLP additivity assessment, direct SDS toxicological values for sodium dodecyl sulfate fall below acceptable thresholds across 4 parameters. Because direct SDS sample result is disapproved and restricted substance risk exists, final calculation decision is Review Required / Disapproved.
              </div>
            </div>
          )}
        </div>
        <div className="space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Supporting sub-results</div>
          <div className="rounded-md border border-success/40 bg-success/10 p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Mixture ATE Result</div>
            <div className="mt-1"><SeverityBadge variant="pass">Approved</SeverityBadge></div>
            <p className="mt-2 text-[11px] text-foreground">
              <span className="font-mono">LD50 {ld50ATE.toLocaleString(undefined, { maximumFractionDigits: 2 })} mg/kg</span> ·{" "}
              <span className="font-mono">LC50 {lc50ATE.toLocaleString(undefined, { maximumFractionDigits: 2 })} mg/L</span> exceed thresholds.
            </p>
          </div>
          <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Direct SDS Sample Result</div>
            <div className="mt-1"><SeverityBadge variant="fail">Disapproved</SeverityBadge></div>
            <p className="mt-2 text-[11px] text-foreground">
              <span className="font-mono">LD50 1,288 mg/kg</span> · <span className="font-mono">LC50 1.48 mg/L</span> below thresholds. {failed} of {total} parameters failed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- ECHA CAS Lookup Section ----------
function EchaCasLookupSection({
  updateTox,
}: {
  updateTox: (id: "ld50" | "lc50" | "ec50" | "ic50", patch: Partial<Pick<{ value: number; threshold: number }, "value" | "threshold">>) => void;
}) {
  const substances = useCaseStore((s) => s.substances);
  const tox = useCaseStore((s) => s.tox);
  const showToast = useCaseStore((s) => s.showToast);

  function applyEchaValues(cas: string) {
    const echa = ECHA_TOX_DATA[cas];
    if (!echa) return;
    const cur = Object.fromEntries(tox.map((t) => [t.id, t.value]));
    if (echa.oralLD50 !== undefined && echa.oralLD50 < cur["ld50"]) {
      updateTox("ld50", { value: echa.oralLD50 });
    }
    if (echa.fishLC50_96h !== undefined && echa.fishLC50_96h < cur["lc50"]) {
      updateTox("lc50", { value: echa.fishLC50_96h });
    }
    if (echa.daphniaEC50_48h !== undefined && echa.daphniaEC50_48h < cur["ec50"]) {
      updateTox("ec50", { value: echa.daphniaEC50_48h });
    }
    if (echa.algaeIC50_72h !== undefined && echa.algaeIC50_72h < cur["ic50"]) {
      updateTox("ic50", { value: echa.algaeIC50_72h });
    }
    showToast(`ECHA values applied for CAS ${cas}`, "success");
  }

  return (
    <div className="rounded-md border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
        <div>
          <h3 className="text-sm font-semibold">ECHA CAS Lookup</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            ECHA values represent lowest available value from the C&amp;L Inventory and REACH dossier. SDS-declared values are shown in the Source Comparison section below.
          </p>
        </div>
        <button
          onClick={() => showToast("ECHA data refreshed", "info")}
          className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-accent"
        >
          <Database className="h-3 w-3" /> Refresh ECHA data
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">CAS</th>
              <th className="px-3 py-2 text-left">Substance</th>
              <th className="px-3 py-2 text-right">ECHA LD50 (mg/kg)</th>
              <th className="px-3 py-2 text-right">ECHA LC50 96h (mg/L)</th>
              <th className="px-3 py-2 text-right">ECHA EC50 48h (mg/L)</th>
              <th className="px-3 py-2 text-right">ECHA IC50 72h (mg/L)</th>
              <th className="px-3 py-2 text-left">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {substances.map((sub) => {
              const echa = ECHA_TOX_DATA[sub.cas];
              return (
                <tr key={sub.id}>
                  <td className="px-3 py-2 font-mono text-foreground">{sub.cas}</td>
                  <td className="px-3 py-2 font-medium text-foreground">{sub.name}</td>
                  {echa ? (
                    <Fragment>
                      <td className="px-3 py-2 text-right font-mono text-success">
                        {echa.oralLD50 !== undefined ? echa.oralLD50 : "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-success">
                        {echa.fishLC50_96h !== undefined ? echa.fishLC50_96h : "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-success">
                        {echa.daphniaEC50_48h !== undefined ? echa.daphniaEC50_48h : "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-success">
                        {echa.algaeIC50_72h !== undefined ? echa.algaeIC50_72h : "—"}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <MiniBadge tone="success">Populated</MiniBadge>
                          <button
                            onClick={() => applyEchaValues(sub.cas)}
                            className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[10px] font-medium hover:bg-accent"
                          >
                            Apply ECHA values
                          </button>
                        </div>
                      </td>
                    </Fragment>
                  ) : (
                    <Fragment>
                      <td className="px-3 py-2 text-right text-muted-foreground" colSpan={4}>
                        Not in ECHA DB
                      </td>
                      <td className="px-3 py-2">
                        <MiniBadge tone="muted">No data</MiniBadge>
                      </td>
                    </Fragment>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- Source Comparison Section ----------
type SourceChoice = "sds" | "echa" | "manual";

function SourceComparisonSection({
  tox,
}: {
  tox: { id: "ld50" | "lc50" | "ec50" | "ic50"; name: string; unit: string; value: number }[];
}) {
  const showToast = useCaseStore((s) => s.showToast);
  const FAILING_CAS = "151-21-3";
  const echaEntry = ECHA_TOX_DATA[FAILING_CAS];

  const [sources, setSources] = useState<Record<string, SourceChoice>>({
    ld50: "sds",
    lc50: "sds",
    ec50: "sds",
    ic50: "sds",
  });
  const [manuals, setManuals] = useState<Record<string, string>>({});

  const echaByParam: Record<string, number | undefined> = {
    ld50: echaEntry?.oralLD50,
    lc50: echaEntry?.fishLC50_96h,
    ec50: echaEntry?.daphniaEC50_48h,
    ic50: echaEntry?.algaeIC50_72h,
  };

  function handleSourceChange(id: string, choice: SourceChoice) {
    setSources((s) => ({ ...s, [id]: choice }));
    const labels: Record<SourceChoice, string> = { sds: "SDS", echa: "ECHA", manual: "Manual" };
    showToast(`Source for ${id.toUpperCase()} set to ${labels[choice]}`, "info");
  }

  return (
    <div className="rounded-md border border-border bg-card">
      <div className="border-b border-border px-5 py-3">
        <h3 className="text-sm font-semibold">Source Comparison — Calculation Values</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Prefers: lowest available value · 96h LC50 for aquatic · oral rat LD50 for acute
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Parameter</th>
              <th className="px-3 py-2 text-right">SDS-declared</th>
              <th className="px-3 py-2 text-right">ECHA-extracted (CAS {FAILING_CAS})</th>
              <th className="px-3 py-2 text-right">Manual entry</th>
              <th className="px-3 py-2 text-left">In use</th>
              <th className="px-3 py-2 text-left">Select source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {tox.map((p) => {
              const echaVal = echaByParam[p.id];
              const manVal = manuals[p.id] ?? "";
              const chosen = sources[p.id] as SourceChoice;
              const usingLabel = chosen === "echa" ? "ECHA" : chosen === "manual" ? "Manual" : "SDS";
              const usingTone: "info" | "success" | "warning" = chosen === "echa" ? "success" : chosen === "manual" ? "warning" : "info";
              return (
                <tr key={p.id}>
                  <td className="px-3 py-2 font-medium text-foreground">{p.name}</td>
                  <td className="px-3 py-2 text-right font-mono">{p.value} {p.unit}</td>
                  <td className="px-3 py-2 text-right font-mono">
                    {echaVal !== undefined ? (
                      <span className="text-success">{echaVal} {p.unit}</span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="text"
                      value={manVal}
                      onChange={(e) => setManuals((m) => ({ ...m, [p.id]: e.target.value }))}
                      placeholder="—"
                      className="w-20 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-right text-[11px] focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <MiniBadge tone={usingTone}>Using: {usingLabel}</MiniBadge>
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={chosen}
                      onChange={(e) => handleSourceChange(p.id, e.target.value as SourceChoice)}
                      className="rounded border border-border bg-background px-1.5 py-0.5 text-[11px] focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      <option value="sds">SDS</option>
                      <option value="echa">ECHA</option>
                      <option value="manual">Manual</option>
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- M-factor Section ----------
function MFactorSection() {
  const showToast = useCaseStore((s) => s.showToast);
  const FAILING_CAS = "151-21-3";
  const echaEntry = ECHA_TOX_DATA[FAILING_CAS];
  const mFactor = echaEntry?.mFactor ?? 1;

  return (
    <div className="rounded-md border border-border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-3">
        <div>
          <h3 className="text-sm font-semibold">Chronic Aquatic Toxicity — M-factor</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            M-factor for chronic aquatic toxicity calculation — on hold pending solved example from Amol
          </p>
        </div>
        <MiniBadge tone="warning">On hold</MiniBadge>
      </div>
      <div className="grid gap-4 px-5 py-4 md:grid-cols-2">
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">M-factor from ECHA</div>
          <div className="flex items-center gap-2 rounded border border-border bg-background px-3 py-2 text-xs">
            <span className="font-mono text-foreground">CAS {FAILING_CAS} — Sodium dodecyl sulfate</span>
            <MiniBadge tone="info">M-factor = {mFactor}</MiniBadge>
          </div>
          <div className="rounded border border-border bg-muted/20 px-3 py-2 font-mono text-[11px] text-foreground">
            ATE(chronic) = 100 / Σ(% / (LC50 × M-factor))
          </div>
        </div>
        <div className="flex flex-col justify-between space-y-2">
          <div className="rounded border border-warning/30 bg-warning/5 px-3 py-2 text-[11px] text-foreground">
            <strong>Note:</strong> M-factor configuration is on hold. A worked example from Amol is required before enabling this calculation path.
          </div>
          <button
            onClick={() => showToast("M-factor configuration pending client example", "info")}
            className="inline-flex items-center gap-1 self-start rounded border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-accent"
          >
            <PencilLine className="h-3 w-3" /> Configure M-factors
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- Per-product seeds ----------
const PRODUCT_SEEDS: Record<ProductId, ToxParam[]> = {
  "ABC-1": [
    { id: "ld50", name: "LD50 — Oral Toxicity (Rat)", unit: "mg/kg", value: 1288, threshold: 2000, comparator: ">", formula: "", note: "Sodium dodecyl sulfate, 5% conc." },
    { id: "lc50", name: "LC50 — Aquatic Toxicity (Fish, 96h)", unit: "mg/L", value: 1.48, threshold: 100, comparator: ">", formula: "", note: "Severely below threshold — Aquatic Acute Cat. 1" },
    { id: "ec50", name: "EC50 — Daphnia (48h)", unit: "mg/L", value: 1.8, threshold: 100, comparator: ">", formula: "", note: "Severely below threshold — Aquatic Acute Cat. 1" },
    { id: "ic50", name: "IC50 — Algae (72h)", unit: "mg/L", value: 18.8, threshold: 100, comparator: ">", formula: "", note: "Below threshold — Aquatic Acute Cat. 2" },
  ],
  "ABC-2": [
    { id: "ld50", name: "LD50 — Oral Toxicity (Rat)", unit: "mg/kg", value: 4200, threshold: 2000, comparator: ">", formula: "", note: "Surfactant blend, low oral toxicity" },
    { id: "lc50", name: "LC50 — Aquatic Toxicity (Fish, 96h)", unit: "mg/L", value: 320, threshold: 100, comparator: ">", formula: "", note: "Above threshold" },
    { id: "ec50", name: "EC50 — Daphnia (48h)", unit: "mg/L", value: 240, threshold: 100, comparator: ">", formula: "", note: "Above threshold" },
    { id: "ic50", name: "IC50 — Algae (72h)", unit: "mg/L", value: 180, threshold: 100, comparator: ">", formula: "", note: "Above threshold" },
  ],
  "ABC-3": [
    { id: "ld50", name: "LD50 — Oral Toxicity (Rat)", unit: "mg/kg", value: 5500, threshold: 2000, comparator: ">", formula: "", note: "Auxiliary, low toxicity" },
    { id: "lc50", name: "LC50 — Aquatic Toxicity (Fish, 96h)", unit: "mg/L", value: 410, threshold: 100, comparator: ">", formula: "", note: "Above threshold" },
    { id: "ec50", name: "EC50 — Daphnia (48h)", unit: "mg/L", value: 290, threshold: 100, comparator: ">", formula: "", note: "Above threshold" },
    { id: "ic50", name: "IC50 — Algae (72h)", unit: "mg/L", value: 260, threshold: 100, comparator: ">", formula: "", note: "Above threshold" },
  ],
  "ABC-4": [
    { id: "ld50", name: "LD50 — Oral Toxicity (Rat)", unit: "mg/kg", value: 3100, threshold: 2000, comparator: ">", formula: "", note: "Above threshold" },
    { id: "lc50", name: "LC50 — Aquatic Toxicity (Fish, 96h)", unit: "mg/L", value: 85, threshold: 100, comparator: ">", formula: "", note: "Marginally below threshold" },
    { id: "ec50", name: "EC50 — Daphnia (48h)", unit: "mg/L", value: 140, threshold: 100, comparator: ">", formula: "", note: "Above threshold" },
    { id: "ic50", name: "IC50 — Algae (72h)", unit: "mg/L", value: 160, threshold: 100, comparator: ">", formula: "", note: "Above threshold" },
  ],
};

const PRODUCT_GHS: Record<ProductId, { tone: "destructive" | "warning" | "success"; label: string }> = {
  "ABC-1": { tone: "destructive", label: "Acute Tox 4 · Aquatic Acute 1" },
  "ABC-2": { tone: "warning", label: "Skin Irrit. 2" },
  "ABC-3": { tone: "success", label: "Not classified" },
  "ABC-4": { tone: "warning", label: "Aquatic Acute 3" },
};

interface ProductState {
  tox: ToxParam[];
  reasons: Record<string, string>;
}

// ---------- Product tab strip ----------
function ProductTabs({
  activeTab,
  setActiveTab,
  productVerdict,
}: {
  activeTab: TabId;
  setActiveTab: (t: TabId) => void;
  productVerdict: (p: ProductId) => "pass" | "fail";
}) {
  return (
    <div className="rounded-md border border-border bg-card px-3 py-2">
      <div className="flex flex-wrap items-center gap-1">
        {PRODUCTS.map((p) => {
          const v = productVerdict(p);
          const active = activeTab === p;
          return (
            <button
              key={p}
              onClick={() => setActiveTab(p)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                active ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:bg-accent"
              }`}
            >
              {p}
              <ProductTypeBadge types={PRODUCT_TYPES[p] ?? ["chemical_input"]} />
              <span className={`h-1.5 w-1.5 rounded-full ${v === "pass" ? "bg-success" : "bg-destructive"}`} />
            </button>
          );
        })}
        <button
          onClick={() => setActiveTab("rollup")}
          className={`ml-2 inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
            activeTab === "rollup" ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:bg-accent"
          }`}
        >
          Roll-up
        </button>
        <span className="ml-auto text-[11px] text-muted-foreground">
          Each product tab keeps its own overrides, manual entries and auditor reasons.
        </span>
      </div>
    </div>
  );
}

// ---------- Page ----------
function CalculationPage() {
  const showToast = useCaseStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<TabId>("ABC-1");
  const [productStates, setProductStates] = useState<Record<ProductId, ProductState>>(() => {
    const init = {} as Record<ProductId, ProductState>;
    PRODUCTS.forEach((p) => {
      init[p] = { tox: PRODUCT_SEEDS[p].map((t) => ({ ...t })), reasons: {} };
    });
    return init;
  });
  const [expandedWhy, setExpandedWhy] = useState<string | null>(null);

  const productVerdict = (pid: ProductId): "pass" | "fail" =>
    productStates[pid].tox.every((t) => toxVerdict(t) === "pass") ? "pass" : "fail";

  const anyFailed = PRODUCTS.some((p) => productVerdict(p) === "fail");
  const overallOutcome: "Approved" | "Disapproved" = anyFailed ? "Disapproved" : "Approved";

  // ---- Roll-up view ----
  if (activeTab === "rollup") {
    return (
      <div className="space-y-6">
        <ProductTabs activeTab={activeTab} setActiveTab={setActiveTab} productVerdict={productVerdict} />
        <div className="rounded-md border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <div>
              <h2 className="text-sm font-semibold">Per-product Roll-up</h2>
              <p className="text-xs text-muted-foreground">Aggregated calculation outcome across all chemical inputs in this application.</p>
            </div>
            <SeverityBadge variant={anyFailed ? "fail" : "pass"} className="px-3 py-1 text-sm">
              Case {overallOutcome}
            </SeverityBadge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Product</th>
                  <th className="px-3 py-2 text-left">LD50 result</th>
                  <th className="px-3 py-2 text-left">LC50 result</th>
                  <th className="px-3 py-2 text-left">Chronic result</th>
                  <th className="px-3 py-2 text-left">GHS Class</th>
                  <th className="px-3 py-2 text-left">Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {PRODUCTS.map((p) => {
                  const st = productStates[p];
                  const ld = st.tox.find((t) => t.id === "ld50")!;
                  const lc = st.tox.find((t) => t.id === "lc50")!;
                  const ldV = toxVerdict(ld);
                  const lcV = toxVerdict(lc);
                  const v = productVerdict(p);
                  const ghs = PRODUCT_GHS[p];
                  return (
                    <tr key={p}>
                      <td className="px-3 py-2 font-semibold">
                        <button onClick={() => setActiveTab(p)} className="text-primary hover:underline">{p}</button>
                      </td>
                      <td className="px-3 py-2 font-mono">
                        <MiniBadge tone={ldV === "pass" ? "success" : "destructive"}>{ld.value} {ld.unit}</MiniBadge>
                      </td>
                      <td className="px-3 py-2 font-mono">
                        <MiniBadge tone={lcV === "pass" ? "success" : "destructive"}>{lc.value} {lc.unit}</MiniBadge>
                      </td>
                      <td className="px-3 py-2">
                        <MiniBadge tone={v === "pass" ? "success" : "warning"}>{v === "pass" ? "Not classified" : "Chronic 1–3"}</MiniBadge>
                      </td>
                      <td className="px-3 py-2"><MiniBadge tone={ghs.tone}>{ghs.label}</MiniBadge></td>
                      <td className="px-3 py-2">
                        <SeverityBadge variant={v}>{v === "pass" ? "Approved" : "Disapproved"}</SeverityBadge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-border bg-muted/20 px-5 py-3 text-[11px] text-foreground">
            <strong>Aggregation rule:</strong> Case is <em>Disapproved</em> if ANY product is Disapproved; <em>Approved</em> only if ALL products pass.
          </div>
        </div>

        <div className={`rounded-md border ${anyFailed ? "border-destructive/40" : "border-success/40"} bg-card p-5`}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">Final Calculation Decision (Case-level)</h3>
              <p className="text-xs text-muted-foreground">
                {anyFailed
                  ? `${PRODUCTS.filter((p) => productVerdict(p) === "fail").join(", ")} failed — case Disapproved.`
                  : "All products passed all parameters — case Approved."}
              </p>
            </div>
            <SeverityBadge variant={anyFailed ? "fail" : "pass"} className="px-3 py-1 text-sm">{overallOutcome}</SeverityBadge>
          </div>
        </div>

        <StepConfirmBar step="calculation" nextTo="/checklist" nextLabel="Continue to Desk Audit Checklist" />
      </div>
    );
  }

  // ---- Per-product tab ----
  const pid: ProductId = activeTab;
  const tox = productStates[pid].tox;
  const overrideReasons = productStates[pid].reasons;
  const updateTox = (id: ToxParam["id"], patch: Partial<Pick<ToxParam, "value" | "threshold">>) =>
    setProductStates((s) => ({
      ...s,
      [pid]: { ...s[pid], tox: s[pid].tox.map((t) => (t.id === id ? { ...t, ...patch } : t)) },
    }));
  const setOverrideReasons = (updater: React.SetStateAction<Record<string, string>>) =>
    setProductStates((s) => ({
      ...s,
      [pid]: {
        ...s[pid],
        reasons:
          typeof updater === "function"
            ? (updater as (r: Record<string, string>) => Record<string, string>)(s[pid].reasons)
            : updater,
      },
    }));

  const verdicts = tox.map(toxVerdict);
  const failed = verdicts.filter((v) => v === "fail").length;

  const ld50Total = ld50Components.reduce((s, c) => s + c.contribution, 0);
  const lc50Total = lc50Components.reduce((s, c) => s + c.contribution, 0);
  const ld50ATE = 100 / ld50Total;
  const lc50ATE = 100 / lc50Total;

  const originals: Record<string, number> = Object.fromEntries(
    PRODUCT_SEEDS[pid].map((t) => [t.id, t.value]),
  );

  const overridesPending = tox.filter((p) => p.value !== originals[p.id] && !overrideReasons[p.id]?.trim());

  const acknowledgements = {
    failedAcknowledged: failed === 0,
    logicReviewed: true,
    overridesReasoned: overridesPending.length === 0,
    classificationGenerated: true,
    consistencyReviewed: false,
    finalDecisionReviewed: false,
  };
  const readinessBlockers =
    (failed > 0 ? 1 : 0) + (overridesPending.length > 0 ? 1 : 0) + (acknowledgements.consistencyReviewed ? 0 : 1) + (acknowledgements.finalDecisionReviewed ? 0 : 1);

  return (
    <div className="space-y-6">
      <ProductTabs activeTab={activeTab} setActiveTab={setActiveTab} productVerdict={productVerdict} />
      <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
        Viewing calculation for <span className="font-semibold text-foreground">{pid}</span>. Each product has independent overrides, manual entries and auditor reasons.
      </div>
      {/* Calculation Scope & Source Summary */}
      <div className="rounded-md border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">

            <p className="mt-1 text-xs text-muted-foreground">
              Orientation for this calculation review — scope, source documents and current decision status.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <MiniBadge tone="destructive">Calculation risk: High</MiniBadge>
            <MiniBadge tone="warning">Final decision: Review required</MiniBadge>
          </div>
        </div>
        <div className="mt-3 grid gap-3 text-xs md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded border border-border bg-background px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Assessment scope</div>
            <div className="mt-1 font-medium text-foreground">ABC-1, ABC-2, ABC-3, ABC-4</div>
            <div className="text-[11px] text-muted-foreground">Chemical inputs (GOTS Scope 4)</div>
          </div>
          <div className="rounded border border-border bg-background px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Primary substance of concern</div>
            <div className="mt-1 font-medium text-foreground">Sodium dodecyl sulfate</div>
            <div className="text-[11px] text-muted-foreground font-mono">CAS 151-21-3</div>
          </div>
          <div className="rounded border border-border bg-background px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">SDS document used</div>
            <div className="mt-1 font-medium text-foreground truncate">SDS_Example_Product_v1.0.pdf</div>
            <div className="flex flex-wrap gap-1 pt-1">
              <MiniBadge tone="info">SDS v1.0</MiniBadge>
              <MiniBadge tone="muted">Inventory v2.4</MiniBadge>
            </div>
          </div>
          <div className="rounded border border-border bg-background px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Calculation scenario</div>
            <div className="mt-1 font-medium text-foreground">Mixture ATE + Direct SDS comparison</div>
            <div className="text-[11px] text-muted-foreground">CLP additivity &amp; single-substance check</div>
          </div>
        </div>
      </div>

      {/* Methodology */}
      <div className="rounded-md border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Calculation Methodology — ATE (Acute Toxicity Estimate, mixture)</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Per CLP Regulation (EC) No 1272/2008. For multi-component formulations, use the additivity formula:
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            <RuleTag>CLP Regulation</RuleTag>
            <RuleTag>EU 1272/2008</RuleTag>
            <RuleTag>GOTS Scope 4</RuleTag>
          </div>
        </div>
        <div className="mt-3 rounded bg-muted px-3 py-2 font-mono text-xs text-foreground">
          ATE (mix) = 100 ÷ Σ (% concentration ÷ individual LD50 or LC50 for each component)
        </div>
      </div>

      {/* Calculation Summary Strip */}
      <div className="rounded-md border border-border bg-card px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <MiniBadge tone="success">Status: Completed</MiniBadge>
            <MiniBadge tone="info">Formula: CLP ATE mixture</MiniBadge>
            <MiniBadge tone="muted">Inputs: 4 components</MiniBadge>
            <MiniBadge tone="muted">SDS values checked: 4</MiniBadge>
            <MiniBadge tone="destructive">Failed parameters: {failed}</MiniBadge>
            <MiniBadge tone="destructive">Risk: High</MiniBadge>
            <MiniBadge tone="warning">Auditor action required</MiniBadge>
            <MiniBadge tone="warning">Final decision pending: Yes</MiniBadge>
            <MiniBadge tone="warning">Review readiness: Incomplete</MiniBadge>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <Tip label="AI model: GOTS-Calc v3.2 · Rule set v2026.04 · SDS v1.3 · Inventory v2.4">
              <span className="inline-flex items-center gap-1"><History className="h-3 w-3" /> Last calc: AI + Maker · 2026-04-30 10:42</span>
            </Tip>
            <button className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 hover:bg-accent">
              View calculation audit trail
            </button>
          </div>
        </div>
      </div>

      <ATETable
        title="Formula worked example — LD50 (Oral, Rat)"
        subtitle="Acute oral toxicity — mammalian health assessment"
        unit="mg/kg"
        threshold={2000}
        thresholdRule="CLP Acute Toxicity Rule"
        components={ld50Components}
        regulationTags={["OECD 425", "CLP Annex I §3.1"]}
      />

      <ATETable
        title="Formula worked example — LC50 (Aquatic, Fish 96h)"
        subtitle="Aquatic toxicity — environmental impact assessment (Fish, 96h)"
        unit="mg/L"
        threshold={100}
        thresholdRule="Aquatic Toxicity Classification Rule"
        components={lc50Components}
        regulationTags={["OECD 203", "CLP Annex I §4.1"]}
      />

      <ChronicAquaticCard />

      {/* SDS Sample comparison — direct SDS toxicity values reviewed before classification */}
      <div className="rounded-md border border-border bg-card p-5">
        <div className="mb-3 rounded border border-warning/30 bg-warning/5 px-3 py-2 text-[11px] text-foreground">
          Editable SDS values must include an override reason and are recorded in the calculation audit trail.
        </div>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Comparison: direct SDS values (single substance)</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Sodium dodecyl sulfate (CAS 151-21-3, 5% conc.) — fail-case from the SDS sample. Editable for sensitivity testing.
            </p>
          </div>
          <button
            onClick={() => {
              setProductStates((s) => ({
                ...s,
                [pid]: { tox: PRODUCT_SEEDS[pid].map((t) => ({ ...t })), reasons: {} },
              }));
              showToast(`Calculation values reset for ${pid}`, "info");
            }}
            className="inline-flex items-center gap-1 rounded border border-border bg-card px-2 py-1 text-[11px] font-medium hover:bg-accent"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        </div>

        <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {tox.map((p) => {
            const verdict = toxVerdict(p);
            const original = originals[p.id];
            const isOverride = p.value !== original;
            const sdsSection = p.id === "lc50" || p.id === "ec50" || p.id === "ic50" ? "SDS §12" : "SDS §11";
            const ruleSrc =
              p.id === "ld50" ? "CLP §3.1" : p.id === "lc50" ? "OECD 203" : p.id === "ec50" ? "OECD 202" : "OECD 201";
            const diff = p.value - p.threshold;
            const tipText =
              verdict === "pass"
                ? `${p.name} = ${p.value} ${p.unit}, above threshold > ${p.threshold} ${p.unit}. Passes.`
                : `${p.name} = ${p.value} ${p.unit}, below threshold > ${p.threshold} ${p.unit}. Classified as toxicity risk; auditor review required.`;
            const whyKey = `why-${p.id}`;
            const whyOpen = expandedWhy === whyKey;

            return (
              <div key={p.id} className="flex flex-col rounded-md border border-border bg-background p-5">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Toxicological Parameter
                  </div>
                  <Tip label={tipText}>
                    <SeverityBadge variant={verdict} className="text-[11px]">
                      {verdict === "pass" ? "Pass" : "Fail"}
                    </SeverityBadge>
                  </Tip>
                </div>
                <h3 className="mt-1 text-sm font-semibold text-foreground">{p.name}</h3>

                <div className="mt-2 flex flex-wrap items-center gap-1">
                  <MiniBadge tone="info">{sdsSection}</MiniBadge>
                  <RuleTag>{ruleSrc}</RuleTag>
                  <ConfBadge level="High" />
                  {isOverride ? (
                    <MiniBadge tone="warning">Manual override</MiniBadge>
                  ) : (
                    <MiniBadge tone="muted">AI extracted</MiniBadge>
                  )}
                  <span className="text-[10px] text-muted-foreground">· extracted 2026-04-30</span>
                </div>

                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Extracted value ({p.unit})</dt>
                    <dd className="mt-1">
                      <input
                        type="number"
                        value={p.value}
                        onChange={(e) => updateTox(p.id, { value: Number(e.target.value) })}
                        className="w-full rounded border border-border bg-background px-2 py-1.5 font-mono text-sm font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </dd>
                    {isOverride && (
                      <div className="mt-1 text-[11px] text-warning-foreground">
                        Original: <span className="font-mono">{original} {p.unit}</span> · edited by Maker · {new Date().toLocaleDateString()}
                      </div>
                    )}
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">
                      Threshold ({p.comparator} {p.unit})
                    </dt>
                    <dd className="mt-1">
                      <input
                        type="number"
                        value={p.threshold}
                        onChange={(e) => updateTox(p.id, { threshold: Number(e.target.value) })}
                        className="w-full rounded border border-border bg-background px-2 py-1.5 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </dd>
                  </div>
                </dl>

                {isOverride && (
                  <div className="mt-3 rounded border border-warning/40 bg-warning/5 p-2">
                    <div className="text-[11px] font-semibold text-foreground">Reason for manual override (required)</div>
                    <textarea
                      value={overrideReasons[p.id] ?? ""}
                      onChange={(e) => setOverrideReasons((r) => ({ ...r, [p.id]: e.target.value }))}
                      placeholder="e.g. Updated value from supplier letter dated 2026-04-22…"
                      className="mt-1 w-full rounded border border-border bg-background px-2 py-1 text-[11px] focus:outline-none focus:ring-1 focus:ring-ring"
                      rows={2}
                    />
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <button
                        onClick={() => {
                          updateTox(p.id, { value: original });
                          setOverrideReasons((r) => {
                            const c = { ...r };
                            delete c[p.id];
                            return c;
                          });
                        }}
                        className="text-[11px] text-primary hover:underline"
                      >
                        Reset to extracted value
                      </button>
                      <button
                        onClick={() => showToast("Note added to audit trail", "success")}
                        className="text-[11px] text-primary hover:underline"
                      >
                        Add note to audit trail
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
                  <button
                    onClick={() => setExpandedWhy(whyOpen ? null : whyKey)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                  >
                    {whyOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                    {verdict === "pass" ? "Why passed?" : "Why failed?"}
                  </button>
                  <span className="text-[10px] text-muted-foreground">{p.note}</span>
                </div>

                {whyOpen && (
                  <div className="mt-2 rounded border border-border bg-muted/20 px-3 py-2 text-[11px] leading-relaxed">
                    <div>• Extracted value: <span className="font-mono">{p.value} {p.unit}</span></div>
                    <div>• Applied threshold: <span className="font-mono">{p.comparator} {p.threshold} {p.unit}</span></div>
                    <div>• Difference: <span className="font-mono">{diff.toFixed(2)} {p.unit}</span> {verdict === "fail" ? "(below)" : "(above)"}</div>
                    <div>• Classification: {verdict === "fail" && p.id === "lc50" ? "Aquatic Acute Category 1" : verdict === "fail" ? "Toxicity category triggered" : "No category triggered"}</div>
                    <div>• Rule source: {ruleSrc} · CLP aquatic/oral toxicity criteria</div>
                    <div className="pt-1 font-medium">
                      Recommended action: {verdict === "fail" ? "Reject chemical input or request safer alternative." : "Proceed."}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* GHS Classification — placed after direct SDS values */}
      <div className="rounded border border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
        Classification is generated after reviewing ATE results, direct SDS toxicity values, and CLP criteria.
      </div>
      <GHSCard />

      {/* Consistency check */}
      <ConsistencyCheck />

      {/* Final Calculation Decision */}
      <FinalDecisionSection
        ld50ATE={ld50ATE}
        lc50ATE={lc50ATE}
        failed={failed}
        total={tox.length}
      />

      {/* Review Readiness Checklist */}
      <div className="rounded-md border border-border bg-card p-5">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <h3 className="text-sm font-semibold">Review Readiness Checklist</h3>
          <MiniBadge tone={readinessBlockers === 0 ? "success" : "warning"}>
            {readinessBlockers === 0 ? "Ready" : `${readinessBlockers} item(s) pending`}
          </MiniBadge>
        </div>
        <ul className="mt-3 grid gap-2 text-xs md:grid-cols-2">
          {[
            { label: "Failed parameters acknowledged", state: acknowledgements.failedAcknowledged ? "pass" : "blocker" },
            { label: "Calculation logic reviewed", state: acknowledgements.logicReviewed ? "pass" : "pending" },
            { label: "Manual overrides include reason", state: acknowledgements.overridesReasoned ? "pass" : "blocker" },
            { label: "GHS classification generated", state: acknowledgements.classificationGenerated ? "pass" : "pending" },
            { label: "Consistency mismatches reviewed", state: acknowledgements.consistencyReviewed ? "pass" : "pending" },
            { label: "Final decision logic reviewed", state: acknowledgements.finalDecisionReviewed ? "pass" : "pending" },
            { label: "Auditor confirmation pending", state: "pending" as const },
          ].map((it) => (
            <li key={it.label} className="flex items-center justify-between rounded border border-border bg-background px-3 py-2">
              <span className="text-foreground">{it.label}</span>
              {it.state === "pass" && <MiniBadge tone="success">Pass</MiniBadge>}
              {it.state === "pending" && <MiniBadge tone="warning">Pending</MiniBadge>}
              {it.state === "blocker" && <MiniBadge tone="destructive">Blocker</MiniBadge>}
            </li>
          ))}
        </ul>
      </div>

      {/* ECHA CAS Lookup */}
      <EchaCasLookupSection updateTox={updateTox} />

      {/* Source Comparison */}
      <SourceComparisonSection tox={tox} />

      {/* M-factor placeholder */}
      <MFactorSection />

      {/* Governance strip above bottom action bar */}
      <div className="rounded-md border border-border bg-muted/30 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <MiniBadge tone="info">Current role: Maker</MiniBadge>
            <span className="text-muted-foreground">Final calculation approval must be confirmed by Desk Auditor.</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {overridesPending.length > 0 && (
              <Tip label={`Add a reason for override on: ${overridesPending.map((p) => p.name).join(", ")}`}>
                <span className="inline-flex items-center gap-1 text-[11px] text-destructive">
                  <Lock className="h-3 w-3" /> {overridesPending.length} override(s) need a reason
                </span>
              </Tip>
            )}
            <Tip label="Desk Audit Checklist unlocks after calculation review, classification output, and auditor confirmation are complete.">
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Info className="h-3 w-3" /> Continue requires acknowledgements complete
              </span>
            </Tip>
            <button
              onClick={() => showToast("Clarification request drafted to applicant", "info")}
              className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-accent"
            >
              <MessageSquarePlus className="h-3 w-3" /> Draft clarification request
            </button>
          </div>
        </div>
        <div className="mt-2 grid gap-1 text-[11px] text-muted-foreground md:grid-cols-2">
          <div className="flex items-center gap-1">
            {failed > 0 ? <AlertTriangle className="h-3 w-3 text-warning" /> : <ShieldCheck className="h-3 w-3 text-success" />}
            Failed parameters acknowledged
          </div>
          <div className="flex items-center gap-1">
            {overridesPending.length === 0 ? <ShieldCheck className="h-3 w-3 text-success" /> : <AlertTriangle className="h-3 w-3 text-warning" />}
            Manual overrides include reason
          </div>
          <div className="flex items-center gap-1">
            <ShieldCheck className="h-3 w-3 text-success" /> Calculation logic reviewed
          </div>
          <div className="flex items-center gap-1">
            <ShieldCheck className="h-3 w-3 text-success" /> GHS classification generated
          </div>
        </div>
      </div>

      <StepConfirmBar step="calculation" nextTo="/checklist" nextLabel="Continue to Desk Audit Checklist" />
    </div>
  );
}
