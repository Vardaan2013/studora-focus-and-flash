import { cn } from "@/lib/utils";

const COLOR_CLASS: Record<string, string> = {
  "chart-1": "bg-chart-1",
  "chart-2": "bg-chart-2",
  "chart-3": "bg-chart-3",
  "chart-4": "bg-chart-4",
  "chart-5": "bg-chart-5",
};

export function subjectColorClass(color?: string | null) {
  return COLOR_CLASS[color ?? ""] ?? "bg-chart-1";
}

export function SubjectDot({ color, className }: { color?: string | null; className?: string }) {
  return <span className={cn("inline-block size-2.5 shrink-0 rounded-full", subjectColorClass(color), className)} />;
}
