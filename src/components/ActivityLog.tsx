import { useState } from "react";
import { Clock, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useCaseStore } from "@/store/useCaseStore";

type Role = "MAKER" | "CHECKER" | "ADMIN";

interface LogEntry {
  timestamp: string;
  user: string;
  role: Role;
  action: string;
}

const entries: LogEntry[] = [
  { timestamp: "2025-04-19 14:44", user: "Amol", role: "MAKER", action: "Application form uploaded: GOTS_Scope4_Application_Example.pdf" },
  { timestamp: "2025-04-19 14:45", user: "Amol", role: "MAKER", action: "Supporting document uploaded: Company_Registration_Certificate.pdf" },
  { timestamp: "2025-04-19 14:48", user: "Amol", role: "MAKER", action: "SDS uploaded: SDS_Example_Product_v1.0.pdf" },
  { timestamp: "2025-04-19 15:32", user: "Amol", role: "MAKER", action: "Supporting document uploaded: Eco_Passport_ZDHC_MRSL_Report.pdf" },
  { timestamp: "2025-04-21 09:10", user: "Amol", role: "MAKER", action: "AI Review run — 4 Critical, 6 Warning flags generated" },
  { timestamp: "2025-04-21 09:22", user: "Amol", role: "MAKER", action: "Application Review confirmed — proceeding to SDS Assessment" },
  { timestamp: "2025-04-21 10:05", user: "Amol", role: "MAKER", action: "SDS Assessment confirmed — 1 restricted substance flagged" },
  { timestamp: "2025-04-21 11:30", user: "Amol", role: "MAKER", action: "Calculation Engine confirmed — 4 of 4 parameters failed" },
  { timestamp: "2025-04-21 14:00", user: "Amol", role: "MAKER", action: "Checklist item overridden: Legal entity information — reason: address mismatch flagged" },
  { timestamp: "2025-04-21 15:00", user: "Senior Auditor", role: "CHECKER", action: "Desk Audit Checklist reviewed and approved for report generation" },
];

function roleBadgeClass(role: Role) {
  switch (role) {
    case "MAKER":
      return "bg-blue-600 text-white";
    case "CHECKER":
      return "bg-green-600 text-white";
    case "ADMIN":
      return "bg-gray-500 text-white";
  }
}

export function ActivityLog() {
  const [open, setOpen] = useState(false);
  const caseId = useCaseStore((s) => s.meta.caseId);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open activity log">
          <Clock className="h-4 w-4" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-border p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <SheetTitle className="text-base">Audit Trail — {caseId}</SheetTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Complete chronological record of case activity
              </p>
            </div>
            <Button variant="outline" size="sm" className="shrink-0">
              <Download className="h-3.5 w-3.5" />
              Export Log
            </Button>
          </div>
        </SheetHeader>
        <ScrollArea className="h-[calc(100vh-100px)]">
          <ol className="relative px-5 py-4">
            {entries.map((e, i) => (
              <li key={i} className="relative border-l border-border pb-5 pl-5 last:pb-0">
                <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] text-muted-foreground">{e.timestamp}</span>
                  <span className="text-xs font-medium text-foreground">{e.user}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wide ${roleBadgeClass(e.role)}`}>
                    {e.role}
                  </span>
                </div>
                <p className="mt-1 text-sm text-foreground/90">{e.action}</p>
              </li>
            ))}
          </ol>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
