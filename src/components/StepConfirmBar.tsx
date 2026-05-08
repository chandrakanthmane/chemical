import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Flag, ArrowRight, ShieldAlert, RotateCcw, Lock } from "lucide-react";
import { useCaseStore, type StepKey } from "@/store/useCaseStore";

interface Props {
  step: StepKey;
  nextTo?: string;
  nextLabel?: string;
  extraAction?: React.ReactNode;
  lockConfirm?: boolean;
  lockConfirmTooltip?: string;
  lockNextTooltip?: string;
  secondary?: boolean;
}

export function StepConfirmBar({
  step,
  nextTo,
  nextLabel,
  extraAction,
  lockConfirm = false,
  lockConfirmTooltip,
  lockNextTooltip,
  secondary = false,
}: Props) {
  const confirmation = useCaseStore((s) => s.confirmations[step]);
  const confirmStep = useCaseStore((s) => s.confirmStep);
  const flagStep = useCaseStore((s) => s.flagStep);
  const resetStep = useCaseStore((s) => s.resetStep);
  const showToast = useCaseStore((s) => s.showToast);

  const [showFlagInput, setShowFlagInput] = useState(false);
  const [flagNote, setFlagNote] = useState("");

  const isConfirmed = confirmation.status === "confirmed";
  const isFlagged = confirmation.status === "flagged";

  return (
    <div
      className={`sticky bottom-0 -mx-8 -mb-8 mt-6 border-t border-border px-8 py-4 backdrop-blur supports-[backdrop-filter]:bg-card/80 ${
        secondary ? "bg-muted/40" : "bg-card/95"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldAlert
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              isConfirmed ? "text-success" : isFlagged ? "text-warning" : secondary ? "text-muted-foreground" : "text-primary"
            }`}
          />
          <div>
            <div className={`text-sm font-semibold ${secondary ? "text-muted-foreground" : "text-foreground"}`}>
              {isConfirmed
                ? "Step confirmed by auditor"
                : isFlagged
                ? "Flagged for revision"
                : secondary
                ? "Workflow navigation (secondary) — primary action is Submit for Review above"
                : "Auditor review required — confirm outputs before proceeding"}
            </div>
            {isFlagged && confirmation.note && (
              <div className="mt-0.5 text-xs text-muted-foreground">Reason: {confirmation.note}</div>
            )}
            {!isConfirmed && !isFlagged && !secondary && (
              <div className="mt-0.5 text-xs text-muted-foreground">
                The next workflow step stays locked until you confirm or flag this output.
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isConfirmed || isFlagged ? (
            <button
              onClick={() => {
                resetStep(step);
                setShowFlagInput(false);
                setFlagNote("");
              }}
              className="inline-flex items-center gap-1.5 rounded border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reopen
            </button>
          ) : (
            <>
              <button
                onClick={() => setShowFlagInput((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent"
              >
                <Flag className="h-3.5 w-3.5" /> Flag for revision
              </button>
              {extraAction}
              <span
                className="group relative inline-flex"
                title={lockConfirm ? lockConfirmTooltip : undefined}
              >
                <button
                  disabled={lockConfirm}
                  onClick={() => {
                    if (lockConfirm) return;
                    confirmStep(step);
                    showToast("Step confirmed — next step unlocked", "success");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold ${
                    lockConfirm
                      ? "cursor-not-allowed bg-muted text-muted-foreground"
                      : "bg-primary text-primary-foreground hover:opacity-90"
                  }`}
                >
                  {lockConfirm && <Lock className="h-3.5 w-3.5" />}
                  {!lockConfirm && <CheckCircle2 className="h-3.5 w-3.5" />}
                  Confirm and proceed
                </button>
                {lockConfirm && lockConfirmTooltip && (
                  <span className="pointer-events-none absolute bottom-full right-0 z-50 mb-1 hidden w-64 rounded border border-border bg-popover px-2 py-1.5 text-[11px] font-normal leading-snug text-popover-foreground shadow-lg group-hover:block">
                    {lockConfirmTooltip}
                  </span>
                )}
              </span>
            </>
          )}

          {nextTo && (
            <span className="group relative inline-flex">
              <Link
                to={nextTo}
                onClick={(e) => {
                  if (!isConfirmed) {
                    e.preventDefault();
                    showToast(lockNextTooltip ?? "Confirm this step before continuing", "error");
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold ${
                  isConfirmed
                    ? "bg-foreground text-background hover:opacity-90"
                    : "cursor-not-allowed bg-muted text-muted-foreground"
                }`}
                aria-disabled={!isConfirmed}
              >
                {!isConfirmed && <Lock className="h-3.5 w-3.5" />}
                {nextLabel ?? "Continue to next step"} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              {!isConfirmed && lockNextTooltip && (
                <span className="pointer-events-none absolute bottom-full right-0 z-50 mb-1 hidden w-64 rounded border border-border bg-popover px-2 py-1.5 text-[11px] font-normal leading-snug text-popover-foreground shadow-lg group-hover:block">
                  {lockNextTooltip}
                </span>
              )}
            </span>
          )}
        </div>
      </div>

      {showFlagInput && !isConfirmed && !isFlagged && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded border border-warning/40 bg-warning/5 px-3 py-2">
          <input
            value={flagNote}
            onChange={(e) => setFlagNote(e.target.value)}
            placeholder="Reason for flagging (e.g. missing ETP declaration)…"
            className="flex-1 rounded border border-border bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <button
            onClick={() => {
              if (!flagNote.trim()) {
                showToast("Add a reason before flagging", "error");
                return;
              }
              flagStep(step, flagNote.trim());
              setShowFlagInput(false);
              setFlagNote("");
              showToast("Step flagged for revision", "info");
            }}
            className="rounded bg-warning px-3 py-1.5 text-xs font-semibold text-foreground"
          >
            Submit flag
          </button>
        </div>
      )}
    </div>
  );
}
