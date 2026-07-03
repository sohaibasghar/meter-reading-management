import { getDashboard, getComparison } from "@/lib/queries";
import { MeterCard } from "@/components/meter-card";
import { ImportExportChart, TrendChart } from "@/components/consumption-chart";
import { EmptyState } from "@/components/empty-state";
import { Card, CardTitle } from "@/components/ui/card";
import { MonthStatusBadge } from "@/components/month-status-badge";
import { formatMonth } from "@/lib/utils";

export default async function DashboardPage() {
  const data = await getDashboard();

  if (!data.hasMeters) {
    return (
      <div className="space-y-6">
        <p className="eyebrow">Dashboard</p>
        <EmptyState />
      </div>
    );
  }

  const green = data.greenImportVsExport;
  const chartData =
    green.import != null || green.export != null
      ? [{ name: "This month", Import: green.import ?? 0, Export: green.export ?? 0 }]
      : [];

  const comparison = await getComparison();
  const trend = comparison.map((row) => ({
    month: formatMonth(row.billingMonth),
    total: row.values.reduce((sum, v) => sum + (v.units ?? 0), 0),
  }));

  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{formatMonth(data.month)}</p>
          <h1 className="mt-1 font-display text-4xl font-extrabold text-neutral-50">
            Dashboard
          </h1>
        </div>
        <MonthStatusBadge status={data.overallStatus} />
      </div>

      {/* Total import banner */}
      <div className="panel rise relative overflow-hidden p-7">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-500/15 blur-3xl" />
        <p className="eyebrow">Total household import — this month</p>
        <p className="tnum glow-grid mt-2 text-6xl font-bold leading-none text-emerald-300">
          {data.totalImport === null
            ? "—"
            : data.totalImport.toLocaleString("en-US", { maximumFractionDigits: 2 })}
          <span className="ml-2 text-2xl font-medium text-emerald-400/60">kWh</span>
        </p>
      </div>

      {/* Meter cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.meters.map((m) => (
          <MeterCard key={m.meterId} meter={m} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {chartData.length > 0 && (
          <Card className="rise">
            <CardTitle>Green meter · import vs export</CardTitle>
            <div className="mt-5">
              <ImportExportChart data={chartData} />
            </div>
          </Card>
        )}

        {trend.length > 1 && (
          <Card className="rise">
            <CardTitle>Import trend</CardTitle>
            <div className="mt-5">
              <TrendChart data={trend} series={[{ key: "total", color: "#34d399" }]} />
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
