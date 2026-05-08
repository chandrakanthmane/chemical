import { useState } from "react";
import { Mail, X } from "lucide-react";
import { useCaseStore } from "@/store/useCaseStore";

const DEFAULT_BODY = `Dear Mr. Chandrahasan,

Thank you for submitting your application for GOTS Scope 4 v8.0 approval. During our desk review, the following items require clarification before we can proceed:

1. [CRITICAL] Contact person email address is missing — please provide the email for Mr. Chandrashekhar Kumar.
2. [CRITICAL] Product type (Colorant / Chemical Input) has not been selected for any product.
3. [CRITICAL] Letter of Approval validity period has not been selected.
4. [CRITICAL] ETP wastewater treatment facility declaration is blank — please confirm whether an internal or external ETP is available.
5. [WARNING] Utilisation/Application area is missing for all products.

Please respond within 7 working days. Failure to respond may result in the application being placed on hold.

Regards,
Amol
Desk Auditor — CU Inspections & Certifications India Pvt Ltd`;

interface Props {
  variant?: "outline" | "subtle";
  className?: string;
}

export function DraftQueryButton({ variant = "outline", className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("chandra@abcpl.com");
  const [subject, setSubject] = useState(
    "GOTS Scope 4 v8.0 — Clarification Required — CU-GOTS-S4-2025-00428",
  );
  const [body, setBody] = useState(DEFAULT_BODY);
  const showToast = useCaseStore((s) => s.showToast);

  const baseBtn =
    variant === "subtle"
      ? "inline-flex items-center gap-1.5 rounded border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent"
      : "inline-flex items-center gap-1.5 rounded border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent";

  return (
    <>
      <button onClick={() => setOpen(true)} className={`${baseBtn} ${className}`}>
        <Mail className="h-3.5 w-3.5" /> Draft Query to Applicant
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-md border border-border bg-card shadow-xl">
            <div className="flex items-start justify-between border-b border-border px-5 py-3">
              <div>
                <h3 className="text-sm font-semibold">
                  Draft Clarification Query — ABC India Pvt Ltd
                </h3>
                <p className="text-xs text-muted-foreground">
                  Review and edit before sending to the applicant.
                </p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 px-5 py-4">
              <label className="block">
                <span className="text-xs font-medium text-muted-foreground">To</span>
                <input
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-muted-foreground">Subject</span>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-muted-foreground">Message</span>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={14}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-xs leading-relaxed focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
              <button
                onClick={() => {
                  setOpen(false);
                  showToast("Draft saved", "info");
                }}
                className="rounded border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-accent"
              >
                Save as Draft
              </button>
              <button
                onClick={() => {
                  setOpen(false);
                  showToast("Query sent to applicant", "success");
                }}
                className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                Send Query
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
