import { cn } from "@/lib/utils";

export function MonthStatusBadge({
  status,
}: {
  status: "complete" | "in_progress";
}) {
  const complete = status === "complete";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[0.7rem] font-medium uppercase tracking-wide",
        complete
          ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
          : "border-amber-400/25 bg-amber-400/10 text-amber-300",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          complete ? "bg-emerald-400" : "animate-pulse bg-amber-400",
        )}
      />
      {complete ? "Complete" : "In Progress"}
    </span>
  );
}
