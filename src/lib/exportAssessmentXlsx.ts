import * as XLSX from "xlsx";
import type { Substance, ToxParam, CaseMeta, CaseOutcome } from "@/store/useCaseStore";

interface ExportInput {
  meta: CaseMeta;
  substances: Substance[];
  tox: ToxParam[];
  outcome: { status: CaseOutcome };
  products?: Array<{ code: string; use: string }>;
}

const ASSESSMENT_HEADERS = [
  "Sr.No.",
  "Name of chemical Input",
  "Parent name",
  "Utilisation",
  "Test reports (NABL/ISO 17025)",
  "Eco Passport/ZDHC reports",
  "Comments in LOA",
  "MSDS date",
  "MSDS norms",
  "CAS No. and %composition",
  "MSDS",
  "LD50 mg/kg",
  "LC50/IC50/EC50 mg/L",
  "Biodegradability %",
  "SVHC per ECHA",
  "Hazardous statement",
  "Endocrine disruptors per EU",
  "IARC",
  "IUCN Red List",
  "Checklist",
  "Declarations",
  "Additional Supportive Documents",
  "TDS",
  "Additional comment",
  "Auditor's Approval status",
  "Auditor's Remarks",
];

const ATE_HEADERS = [
  "Sr. No.",
  "Product Name",
  "Composition",
  "Conc%",
  "LD50 individual",
  "LD50 mix mg/kg",
  "LC50 individual",
  "LC50 mix mg/L",
];

const HEADER_FILL = { fgColor: { rgb: "FFC7E2B0" }, patternType: "solid" as const };
const RED_FONT = { color: { rgb: "FFC00000" }, bold: true };
const BORDER_THIN = { style: "thin" as const, color: { rgb: "FF7F7F7F" } };
const ALL_BORDERS = { top: BORDER_THIN, bottom: BORDER_THIN, left: BORDER_THIN, right: BORDER_THIN };

function styleHeaderRow(ws: XLSX.WorkSheet, row: number, ncols: number, red = true) {
  for (let c = 0; c < ncols; c++) {
    const ref = XLSX.utils.encode_cell({ r: row, c });
    const cell = ws[ref];
    if (!cell) continue;
    cell.s = {
      fill: HEADER_FILL,
      font: red ? { ...RED_FONT, name: "Calibri", sz: 11 } : { bold: true, name: "Calibri", sz: 11 },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: ALL_BORDERS,
    };
  }
}

function styleDataCells(ws: XLSX.WorkSheet, startRow: number, endRow: number, ncols: number) {
  for (let r = startRow; r <= endRow; r++) {
    for (let c = 0; c < ncols; c++) {
      const ref = XLSX.utils.encode_cell({ r, c });
      if (!ws[ref]) ws[ref] = { t: "s", v: "" };
      ws[ref].s = {
        font: { name: "Calibri", sz: 10 },
        alignment: { vertical: "top", wrapText: true },
        border: ALL_BORDERS,
      };
    }
  }
}

export function generateAssessmentXlsx(input: ExportInput): void {
  const { meta, substances, tox, outcome } = input;
  const products = input.products ?? [
    { code: "ABC-1", use: "Pre-treatment auxiliary — wet processing" },
    { code: "ABC-2", use: "Dyeing auxiliary — leveling agent" },
    { code: "ABC-3", use: "Finishing auxiliary — softener" },
    { code: "ABC-4", use: "Washing auxiliary — soaping agent" },
  ];

  const ld50 = tox.find((t) => t.id === "ld50")?.value ?? "";
  const lc50 = tox.find((t) => t.id === "lc50")?.value ?? "";

  // ===== Assessment sheet =====
  const aoa: (string | number)[][] = [];
  // Title rows
  aoa.push([`044 Assessment Sheet — GOTS v8.0 Scope 4`]);
  aoa.push([`Case ID: ${meta.caseId}    Company: ${meta.company}    Standard: ${meta.standard}`]);
  aoa.push([`Legend: Y = Yes / Compliant   N = No / Non-compliant   NA = Not Applicable. Mandatory fields shown in red.`]);
  aoa.push([]);
  aoa.push(ASSESSMENT_HEADERS);

  const headerRowIdx = aoa.length - 1;
  const dataStart = aoa.length;

  substances.forEach((s, i) => {
    aoa.push([
      i + 1,
      s.name,
      meta.product || products[0]?.code || "",
      products[i % products.length]?.use ?? "",
      "Y",
      "Y",
      s.flag && s.flag !== "—" ? s.flag : "",
      "14-08-2024",
      "EU 1907/2006 (REACH)",
      `${s.cas} / ${s.concentration}`,
      "Y",
      typeof ld50 === "number" ? ld50 : "",
      typeof lc50 === "number" ? lc50 : "",
      "90–96 / OECD 301E",
      s.flag.includes("SVHC") ? "Y" : "N",
      s.ghs,
      "N",
      "N",
      "N",
      "Y",
      "Y",
      "Y",
      "Y",
      s.status === "fail" ? "Restricted substance — substitution required" : "",
      s.status === "fail" ? "Disapproved" : s.status === "flagged" ? "Hold" : "Approved",
      s.status === "fail" ? "Fails GOTS restricted list" : "Meets criteria",
    ]);
  });
  const dataEnd = aoa.length - 1;

  // Summary block
  aoa.push([]);
  aoa.push(["Chemical Input Assessment Summary"]);
  aoa.push([
    "Total products applied",
    "Approved",
    "Withdrawn by applicant",
    "Denied",
    "Hold Due to insufficient Docs",
    "Auditor name",
    "Date",
    "Previous Inspection number",
  ]);
  const approvedCount = outcome.status === "approved" ? products.length : 0;
  const withdrawnCount = outcome.status === "withdrawn" ? products.length : 0;
  const deniedCount = outcome.status === "disapproved" ? products.length : 0;
  const holdCount = outcome.status === "hold" ? products.length : 0;
  aoa.push([
    products.length,
    approvedCount,
    withdrawnCount,
    deniedCount,
    holdCount,
    meta.auditor || "",
    meta.assessmentDate || new Date().toISOString().slice(0, 10),
    "GOTS-GCL-4G4200089-01-2025",
  ]);

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Column widths
  ws["!cols"] = ASSESSMENT_HEADERS.map((h) => ({ wch: Math.min(Math.max(h.length + 2, 12), 28) }));

  // Merge title rows across all columns
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: ASSESSMENT_HEADERS.length - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: ASSESSMENT_HEADERS.length - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: ASSESSMENT_HEADERS.length - 1 } },
  ];

  // Title styling
  for (let r = 0; r < 3; r++) {
    const ref = XLSX.utils.encode_cell({ r, c: 0 });
    if (ws[ref]) {
      ws[ref].s = {
        font: { bold: r === 0, sz: r === 0 ? 14 : 10, color: { rgb: r === 2 ? "FFC00000" : "FF000000" } },
        alignment: { horizontal: "left", vertical: "center", wrapText: true },
      };
    }
  }

  styleHeaderRow(ws, headerRowIdx, ASSESSMENT_HEADERS.length, true);
  styleDataCells(ws, dataStart, dataEnd, ASSESSMENT_HEADERS.length);

  // Summary header style
  const summaryTitleRow = dataEnd + 2;
  const summaryHeaderRow = dataEnd + 3;
  const summaryDataRow = dataEnd + 4;
  const sumRef = XLSX.utils.encode_cell({ r: summaryTitleRow, c: 0 });
  if (ws[sumRef]) {
    ws[sumRef].s = { font: { bold: true, sz: 12, color: { rgb: "FFC00000" } } };
  }
  styleHeaderRow(ws, summaryHeaderRow, 8, true);
  styleDataCells(ws, summaryDataRow, summaryDataRow, 8);

  // ===== ATE sheet =====
  const ateAoa: (string | number)[][] = [];
  ateAoa.push(["ATE — Acute Toxicity Estimate Calculation"]);
  ateAoa.push([
    "Per CLP Regulation (EC) No 1272/2008 Annex I §3.1.3 (additivity formula). Mandatory fields in red.",
  ]);
  ateAoa.push([]);

  products.forEach((p, pIdx) => {
    ateAoa.push([`Product ${pIdx + 1}: ${p.code} — ${p.use}`]);
    const blockHeaderRow = ateAoa.length;
    ateAoa.push(ATE_HEADERS);
    substances.forEach((s, sIdx) => {
      const conc = parseFloat(s.concentration) || 0;
      const ldVal = typeof ld50 === "number" ? ld50 : 0;
      const lcVal = typeof lc50 === "number" ? lc50 : 0;
      ateAoa.push([
        sIdx + 1,
        p.code,
        s.name,
        conc,
        ldVal,
        sIdx === 0 ? Number((100 / substances.reduce((acc, x) => acc + (parseFloat(x.concentration) || 0) / (ldVal || 1), 0)).toFixed(2)) : "",
        lcVal,
        sIdx === 0 ? Number((100 / substances.reduce((acc, x) => acc + (parseFloat(x.concentration) || 0) / (lcVal || 1), 0)).toFixed(2)) : "",
      ]);
    });
    ateAoa.push([]);
    void blockHeaderRow;
  });

  const wsAte = XLSX.utils.aoa_to_sheet(ateAoa);
  wsAte["!cols"] = ATE_HEADERS.map((h) => ({ wch: Math.max(h.length + 2, 14) }));
  wsAte["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: ATE_HEADERS.length - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: ATE_HEADERS.length - 1 } },
  ];

  // Style ATE: walk rows, style product titles + header rows
  const ateRef0 = XLSX.utils.encode_cell({ r: 0, c: 0 });
  if (wsAte[ateRef0]) wsAte[ateRef0].s = { font: { bold: true, sz: 14 } };
  const ateRef1 = XLSX.utils.encode_cell({ r: 1, c: 0 });
  if (wsAte[ateRef1]) wsAte[ateRef1].s = { font: { sz: 10, color: { rgb: "FFC00000" } } };

  for (let r = 2; r < ateAoa.length; r++) {
    const row = ateAoa[r];
    if (!row || row.length === 0) continue;
    const first = String(row[0] ?? "");
    const isProductTitle = first.startsWith("Product ");
    const isHeaderRow = first === "Sr. No.";
    if (isProductTitle) {
      const ref = XLSX.utils.encode_cell({ r, c: 0 });
      if (wsAte[ref]) {
        wsAte[ref].s = { font: { bold: true, sz: 11, color: { rgb: "FF1F4E78" } }, alignment: { horizontal: "left" } };
      }
      wsAte["!merges"]!.push({ s: { r, c: 0 }, e: { r, c: ATE_HEADERS.length - 1 } });
    } else if (isHeaderRow) {
      styleHeaderRow(wsAte, r, ATE_HEADERS.length, true);
    } else {
      styleDataCells(wsAte, r, r, ATE_HEADERS.length);
    }
  }

  // ===== Build workbook =====
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Assessment");
  XLSX.utils.book_append_sheet(wb, wsAte, "ATE");

  const fileName = `044_Assessment_Sheet_GOTS_v8.0_${meta.caseId || "case"}.xlsx`;
  XLSX.writeFile(wb, fileName, { bookType: "xlsx", cellStyles: true });
}
