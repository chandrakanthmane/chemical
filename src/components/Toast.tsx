import { useCaseStore } from "@/store/useCaseStore";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export function Toast() {
  const toast = useCaseStore((s) => s.toast);
  const clear = useCaseStore((s) => s.clearToast);
  if (!toast) return null;

  const Icon = toast.tone === "success" ? CheckCircle2 : toast.tone === "error" ? AlertCircle : Info;
  const tone =
    toast.tone === "success"
      ? "border-success/40 bg-success/10 text-success"
      : toast.tone === "error"
        ? "border-destructive/40 bg-destructive/10 text-destructive"
        : "border-info/40 bg-info/10 text-info";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      <div
        className={`pointer-events-auto flex items-center gap-3 rounded-md border bg-card px-4 py-2.5 shadow-lg ${tone}`}
      >
        <Icon className="h-4 w-4" />
        <span className="text-sm font-medium">{toast.message}</span>
        <button onClick={clear} className="ml-2 opacity-60 hover:opacity-100">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
