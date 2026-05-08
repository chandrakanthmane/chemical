// Shared constants for product types, audit sites, certifications.
export type ProductType = "colorant" | "chemical_input";

export const PRODUCT_TYPES: Record<string, ProductType[]> = {
  "ABC-1": ["colorant"],
  "ABC-2": ["chemical_input"],
  "ABC-3": ["chemical_input"],
  "ABC-4": ["colorant", "chemical_input"],
};

export interface AuditSite {
  id: string;
  name: string;
  role: "Main Unit" | "Sub-contractor" | "Toll Manufacturer";
  city: string;
  travelFromPrev: string; // human-readable travel from previous site
  travelMinutes: number;
}

export const AUDIT_SITES: AuditSite[] = [
  { id: "main", name: "ABC India — Hosur Main Unit", role: "Main Unit", city: "Hosur, Tamil Nadu", travelFromPrev: "—", travelMinutes: 0 },
  { id: "sub1", name: "Vela Auxiliaries (Sub-contractor)", role: "Sub-contractor", city: "Krishnagiri, Tamil Nadu", travelFromPrev: "45 min by road", travelMinutes: 45 },
  { id: "sub2", name: "Krishna Toll Mfg Unit", role: "Toll Manufacturer", city: "Bangalore Rural, Karnataka", travelFromPrev: "1 h 20 min by road", travelMinutes: 80 },
];

export interface DeclaredCertification {
  key: string;
  label: string;
  ticked: boolean;
  reducesRisk?: boolean;
  satisfies?: string;
}

export const DECLARED_CERTS: DeclaredCertification[] = [
  { key: "bluesign", label: "Bluesign®", ticked: true },
  { key: "oeko_eco_passport", label: "Eco Passport by Oeko-Tex®", ticked: true, satisfies: "Eco Passport satisfies several GOTS chemical compliance requirements." },
  { key: "iso9001", label: "ISO 9001", ticked: true },
  { key: "iso14001", label: "ISO 14001", ticked: false },
  { key: "iso45001", label: "ISO 45001", ticked: false },
  { key: "zdhc_l3", label: "ZDHC MRSL Conformance Level 3", ticked: true, reducesRisk: true },
];

// ECHA canonical H-codes by CAS number (sourced from ECHA C&L Inventory)
export const ECHA_CANONICAL_HCODES: Record<string, { name: string; hCodes: string[]; lastUpdated: string }> = {
  "151-21-3":   { name: "Sodium dodecyl sulfate",                              hCodes: ["H302", "H315", "H318"],                    lastUpdated: "2024-03" },
  "14960-06-6": { name: "Sodium N-(2-carboxyethyl)-N-dodecyl-β-alaninate",    hCodes: ["H315", "H318"],                            lastUpdated: "2023-11" },
  "34590-94-8": { name: "(2-methoxymethylethoxy)propanol",                     hCodes: ["H226", "H332", "H312", "H302"],            lastUpdated: "2022-09" },
  "7732-18-5":  { name: "Water",                                               hCodes: [],                                          lastUpdated: "2024-01" },
  "68891-38-3": { name: "Sodium laureth sulfate",                              hCodes: ["H302", "H315", "H318"],                    lastUpdated: "2024-02" },
  "9016-45-9":  { name: "Nonylphenol ethoxylate",                              hCodes: ["H302", "H400", "H411", "H362"],            lastUpdated: "2023-08" },
  "67-64-1":    { name: "Acetone",                                             hCodes: ["H225", "H319", "H336"],                    lastUpdated: "2024-01" },
  "71-36-3":    { name: "1-Butanol",                                           hCodes: ["H226", "H302", "H315", "H318", "H335", "H336"], lastUpdated: "2023-06" },
};

// ECHA toxicology data by CAS (for ECHA CAS lookup in Calculation Engine)
export interface EchaToxEntry {
  oralLD50?: number;        // mg/kg rat oral
  fishLC50_96h?: number;    // mg/L fish 96h
  daphniaEC50_48h?: number; // mg/L daphnia 48h
  algaeIC50_72h?: number;   // mg/L algae 72h
  source: string;
  mFactor?: number;         // M-factor for aquatic chronic
}
export const ECHA_TOX_DATA: Record<string, EchaToxEntry> = {
  "151-21-3":   { oralLD50: 1288, fishLC50_96h: 1.48,  daphniaEC50_48h: 1.8,   algaeIC50_72h: 18.8, mFactor: 1, source: "ECHA REACH dossier C&L Inventory, 2024" },
  "14960-06-6": { oralLD50: 5000, fishLC50_96h: 12.4,  source: "ECHA REACH dossier, 2023" },
  "34590-94-8": { oralLD50: 5400, fishLC50_96h: 790,   daphniaEC50_48h: 2000,  source: "ECHA REACH dossier, 2022" },
  "68891-38-3": { oralLD50: 4900, fishLC50_96h: 3.8,   daphniaEC50_48h: 6.2,   source: "ECHA REACH dossier, 2023" },
  "9016-45-9":  { oralLD50: 1310, fishLC50_96h: 0.041, daphniaEC50_48h: 0.089, source: "ECHA REACH dossier + EFSA, 2022" },
};

// Blacklisted companies from publicly available standard-owner databases
export interface BlacklistedCompany {
  name: string;
  reason: string;
  source: string;
  since: string;
}
export const BLACKLISTED_COMPANIES: BlacklistedCompany[] = [
  { name: "Apex Textile Chemical Co.",   reason: "Certificate revoked — failed GOTS surveillance audit", source: "GOTS Revocation Register",          since: "2024-02" },
  { name: "BrightChem Industries Ltd",   reason: "Fraudulent SDS submission — ECHA enforcement action", source: "ECHA Non-Compliance Database",       since: "2023-11" },
  { name: "Delta Surface Tech",          reason: "ZDHC membership suspended — Level 3 non-conformance",  source: "ZDHC Membership Database",           since: "2025-01" },
  { name: "Sunchem Auxiliaries Pvt Ltd", reason: "GOTS approval withdrawn — repeated restricted substance NC", source: "GOTS Scope 4 Revocation List", since: "2024-09" },
  { name: "GreenWash Solutions",         reason: "Misleading eco-labelling (greenwashing) — EU enforcement", source: "EU Consumer Protection Database", since: "2025-03" },
];

export const REG_SOURCE_REFRESHED: Record<string, string> = {
  gots: "2026-04-30",
  zdhc: "2026-04-30",
  echa: "2026-04-29",
  iarc: "2026-04-22",
  ed: "2026-04-25",
  prop: "2026-04-30",
  iucn: "2026-04-18",
  epa: "2026-04-28",
};

export interface ClarificationResponse {
  id: string;
  sentDate: string;
  query: string;
  responseDate?: string;
  responseText?: string;
  attachments: string[];
  status: "Awaiting" | "Received" | "Resolved";
  aiSummary?: string;
  addresses: string[]; // checklist labels addressed
  auditorVerdict?: "Resolves issue" | "Needs follow-up";
  followUpReason?: string;
  slaDays: number;
}

export const INITIAL_CLARIFICATIONS: ClarificationResponse[] = [
  {
    id: "clr-1",
    sentDate: "2026-04-22",
    query: "Provide ETP wastewater treatment declaration + missing utilisation areas for ABC-1..4",
    responseDate: "2026-04-25",
    responseText:
      "ETP is operational since 2019 (CTO valid until Dec 2026, attached). Utilisation areas: ABC-1 reactive dye for cotton, ABC-2 wetting agent for pretreatment, ABC-3 sequestrant for dye bath, ABC-4 softener finishing.",
    attachments: ["ETP_CTO_2024.pdf", "Utilisation_areas_ABC.xlsx"],
    status: "Received",
    aiSummary: "Applicant supplied ETP CTO + utilisation areas for all 4 products. Resolves 2 critical gaps.",
    addresses: ["ETP — wastewater treatment", "Utilisation/Application area"],
    slaDays: 7,
  },
  {
    id: "clr-2",
    sentDate: "2026-04-22",
    query: "Confirm Letter of Approval validity selection (1-year vs 3-year)",
    attachments: [],
    status: "Awaiting",
    addresses: ["Letter of Approval validity"],
    slaDays: 7,
  },
];
