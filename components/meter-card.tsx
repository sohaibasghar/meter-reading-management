import { MonthStatusBadge } from "@/components/month-status-badge";
import { cn } from "@/lib/utils";
import type { DashboardMeter } from "@/lib/queries";

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | null;
  tone: "grid" | "solar" | "net";
}) {
  const colors = {
    grid: "text-emerald-300",
    solar: "text-amber-300",
    net: "text-sky-300",
  } as const;
  return (
    <div className="flex items-baseline justify-between">
      <span className="eyebrow">{label}</span>
      <span className={cn("tnum text-sm font-semibold", colors[tone])}>
        {value === null ? "—" : value.toLocaleString("en-US", { maximumFractionDigits: 2 })}
      </span>
    </div>
  );
}

export function MeterCard({ meter }: { meter: DashboardMeter }) {
  const dotColor = meter.kind === "green" ? "bg-amber-400" : "bg-emerald-400";
  return (
    <div className="panel panel-hover rise p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className={cn("h-2 w-2 rounded-full", dotColor)} />
          <h3 className="text-sm font-medium text-neutral-200">{meter.name}</h3>
        </div>
        <MonthStatusBadge status={meter.status} />
      </div>

      {meter.kind === "simple" ? (
        <div className="mt-4">
          <p className="tnum text-3xl font-bold text-neutral-50">
            {meter.unitsConsumed === null
              ? "—"
              : meter.unitsConsumed.toLocaleString("en-US", { maximumFractionDigits: 2 })}
          </p>
          <p className="eyebrow mt-1">kWh consumed</p>
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          <Stat label="Import" value={meter.unitsImport} tone="grid" />
          <Stat label="Export" value={meter.unitsExport} tone="solar" />
          <div className="border-t border-white/[0.06] pt-2">
            <div className="flex items-baseline justify-between">
              <span className="eyebrow">Net</span>
              <span className="tnum text-lg font-bold text-sky-300">
                {meter.netUnits === null
                  ? "—"
                  : meter.netUnits.toLocaleString("en-US", { maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
