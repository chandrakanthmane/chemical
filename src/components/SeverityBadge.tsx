import { cn } from "@/lib/utils";

type Variant =
  | "critical"
  | "warning"
  | "info"
  | "pass"
  | "fail"
  | "flagged"
  | "low"
  | "medium"
  | "high"
  | "neutral";

const styles: Record<Variant, string> = {
  critical: "bg-destructive/10 text-destructive ring-destructive/30",
  fail: "bg-destructive/10 text-destructive ring-destructive/30",
  high: "bg-destructive/10 text-destructive ring-destructive/30",
  warning: "bg-warning/15 text-[oklch(0.45_0.12_70)] ring-warning/40",
  flagged: "bg-warning/15 text-[oklch(0.45_0.12_70)] ring-warning/40",
  medium: "bg-warning/15 text-[oklch(0.45_0.12_70)] ring-warning/40",
  info: "bg-info/10 text-info ring-info/30",
  pass: "bg-success/10 text-success ring-success/30",
  low: "bg-success/10 text-success ring-success/30",
  neutral: "bg-muted text-muted-foreground ring-border",
};

export function SeverityBadge({
  variant,
  children,
  className,
}: {
  variant: Variant;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1 ring-inset",
        styles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
