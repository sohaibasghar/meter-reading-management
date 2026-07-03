import Link from "next/link";
import {
  getMeters,
  getPreviousReading,
  currentBillingMonth,
} from "@/lib/queries";
import { ReadingForm } from "@/components/reading-form";
import { AddMeterForm } from "@/components/add-meter-form";
import { Card, CardTitle } from "@/components/ui/card";
import { formatMonth, cn } from "@/lib/utils";

export default async function ReadingsPage({
  searchParams,
}: {
  searchParams: Promise<{ meter?: string }>;
}) {
  const { meter: selectedId } = await searchParams;
  const meters = await getMeters({ activeOnly: true });

  const selected = meters.find((m) => m.id === selectedId) ?? meters[0] ?? null;
  const month = currentBillingMonth();

  let previousLabel: string | null = null;
  if (selected) {
    const prev = await getPreviousReading(selected.id, month);
    if (prev) {
      if ("currentReading" in prev) {
        previousLabel = `${formatMonth(prev.billingMonth)} — ${prev.currentReading} kWh`;
      } else {
        previousLabel = `${formatMonth(prev.billingMonth)} — Import P ${prev.importPeak} / OP ${prev.importOffPeak}, Export P ${prev.exportPeak} / OP ${prev.exportOffPeak}`;
      }
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow">Log</p>
        <h1 className="mt-1 font-display text-4xl font-extrabold text-neutral-50">
          Add a reading
        </h1>
      </div>

      {meters.length === 0 ? (
        <Card className="max-w-md rise">
          <CardTitle>Add your first meter</CardTitle>
          <p className="mb-5 mt-2 text-sm text-neutral-500">
            You need a meter before you can log readings.
          </p>
          <AddMeterForm />
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {meters.map((m) => (
              <Link
                key={m.id}
                href={`/readings?meter=${m.id}`}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                  selected?.id === m.id
                    ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                    : "border-white/10 text-neutral-400 hover:border-white/20 hover:text-neutral-200",
                )}
              >
                {m.name}
                <span className="ml-1.5 text-xs opacity-60">{m.type}</span>
              </Link>
            ))}
          </div>

          {selected && (
            <Card className="max-w-2xl rise">
              <div className="flex items-center justify-between">
                <CardTitle>{selected.name}</CardTitle>
                <span className="eyebrow">{formatMonth(month)}</span>
              </div>
              <div className="mt-5">
                <ReadingForm
                  meterId={selected.id}
                  meterType={selected.type}
                  defaultMonth={month.slice(0, 7)}
                  previousLabel={previousLabel}
                />
              </div>
            </Card>
          )}

          <Card className="max-w-md">
            <CardTitle>Add another meter</CardTitle>
            <div className="mt-5">
              <AddMeterForm />
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
