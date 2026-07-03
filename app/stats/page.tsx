import Link from "next/link";
import {
  getMeters,
  getGreenHistory,
  getSimpleHistory,
  getComparison,
} from "@/lib/queries";
import { TrendChart } from "@/components/consumption-chart";
import { EmptyState } from "@/components/empty-state";
import { Card, CardTitle } from "@/components/ui/card";
import { formatMonth, kwh, cn } from "@/lib/utils";

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ meter?: string; from?: string; to?: string }>;
}) {
  const { meter: selectedId, from, to } = await searchParams;
  const meters = await getMeters();

  if (meters.length === 0) {
    return (
      <div className="space-y-6">
        <p className="eyebrow">Analyse</p>
        <EmptyState />
      </div>
    );
  }

  const selected = meters.find((m) => m.id === selectedId) ?? meters[0];
  const range = { from, to };

  const green =
    selected.type === "green" ? await getGreenHistory(selected.id, range) : [];
  const simple =
    selected.type === "simple" ? await getSimpleHistory(selected.id, range) : [];

  const trendData =
    selected.type === "green"
      ? green.map((r) => ({
          month: formatMonth(r.billingMonth),
          Import: r.unitsImport,
          Export: r.unitsExport,
          Net: r.netUnits,
        }))
      : simple.map((r) => ({
          month: formatMonth(r.billingMonth),
          Consumed: r.unitsConsumed,
        }));

  const comparison = await getComparison(range);

  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow">Analyse</p>
        <h1 className="mt-1 font-display text-4xl font-extrabold text-neutral-50">
          Stats &amp; trends
        </h1>
      </div>

      <div className="flex flex-wrap gap-2">
        {meters.map((m) => (
          <Link
            key={m.id}
            href={`/stats?meter=${m.id}`}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
              selected.id === m.id
                ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                : "border-white/10 text-neutral-400 hover:border-white/20 hover:text-neutral-200",
            )}
          >
            {m.name}
            <span className="ml-1.5 text-xs opacity-60">{m.type}</span>
          </Link>
        ))}
      </div>

      <Card className="rise">
        <CardTitle>{selected.name} · trend</CardTitle>
        <div className="mt-5">
          {selected.type === "green" ? (
            <TrendChart
              data={trendData}
              series={[
                { key: "Import", color: "#34d399" },
                { key: "Export", color: "#f6b545" },
                { key: "Net", color: "#56c6f5" },
              ]}
            />
          ) : (
            <TrendChart data={trendData} series={[{ key: "Consumed", color: "#34d399" }]} />
          )}
        </div>
      </Card>

      <Card className="overflow-x-auto">
        <CardTitle>{selected.name} · month by month</CardTitle>
        <table className="mt-5 w-full min-w-[600px] text-sm">
          <thead>
            <tr className="eyebrow text-left [&>th]:pb-3 [&>th]:font-semibold">
              {selected.type === "green" ? (
                <>
                  <th>Month</th>
                  <th className="text-right">Imp Peak</th>
                  <th className="text-right">Imp Off</th>
                  <th className="text-right">Exp Peak</th>
                  <th className="text-right">Exp Off</th>
                  <th className="text-right">Net</th>
                </>
              ) : (
                <>
                  <th>Month</th>
                  <th className="text-right">Reading</th>
                  <th className="text-right">Consumed</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="tnum">
            {selected.type === "green"
              ? green.map((r) => (
                  <tr key={r.billingMonth} className="border-t border-white/[0.06] [&>td]:py-2.5">
                    <td className="font-sans text-neutral-300">
                      {formatMonth(r.billingMonth)}
                      {r.isBaseline && (
                        <span className="ml-2 rounded bg-white/5 px-1.5 py-0.5 text-[0.65rem] text-neutral-500">
                          baseline
                        </span>
                      )}
                    </td>
                    <td className="text-right text-neutral-400">{r.importPeak}</td>
                    <td className="text-right text-neutral-400">{r.importOffPeak}</td>
                    <td className="text-right text-neutral-400">{r.exportPeak}</td>
                    <td className="text-right text-neutral-400">{r.exportOffPeak}</td>
                    <td className="text-right font-semibold text-sky-300">{kwh(r.netUnits)}</td>
                  </tr>
                ))
              : simple.map((r) => (
                  <tr key={r.billingMonth} className="border-t border-white/[0.06] [&>td]:py-2.5">
                    <td className="font-sans text-neutral-300">
                      {formatMonth(r.billingMonth)}
                      {r.isBaseline && (
                        <span className="ml-2 rounded bg-white/5 px-1.5 py-0.5 text-[0.65rem] text-neutral-500">
                          baseline
                        </span>
                      )}
                    </td>
                    <td className="text-right text-neutral-400">{r.currentReading}</td>
                    <td className="text-right font-semibold text-emerald-300">
                      {kwh(r.unitsConsumed)}
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </Card>

      {comparison.length > 0 && (
        <Card className="overflow-x-auto">
          <CardTitle>All meters · side by side</CardTitle>
          <table className="mt-5 w-full min-w-[600px] text-sm">
            <thead>
              <tr className="eyebrow text-left [&>th]:pb-3 [&>th]:font-semibold">
                <th>Month</th>
                {meters.map((m) => (
                  <th key={m.id} className="text-right">
                    {m.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tnum">
              {comparison.map((row) => (
                <tr key={row.billingMonth} className="border-t border-white/[0.06] [&>td]:py-2.5">
                  <td className="font-sans text-neutral-300">
                    {formatMonth(row.billingMonth)}
                  </td>
                  {meters.map((m) => {
                    const v = row.values.find((x) => x.meterId === m.id);
                    return (
                      <td key={m.id} className="text-right text-neutral-400">
                        {kwh(v?.units ?? null)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
