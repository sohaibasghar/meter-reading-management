import { getMeters } from "@/lib/queries";
import { MeterManager } from "@/components/meter-manager";
import { AddMeterForm } from "@/components/add-meter-form";
import { EmptyState } from "@/components/empty-state";
import { Card, CardTitle } from "@/components/ui/card";

export default async function MetersPage() {
  const meters = await getMeters();

  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow">Manage</p>
        <h1 className="mt-1 font-display text-4xl font-extrabold text-neutral-50">
          Meters
        </h1>
      </div>

      <div className="grid gap-8 md:grid-cols-3">
        <div className="md:col-span-2">
          {meters.length === 0 ? (
            <EmptyState
              actionHref="#add-meter"
              actionLabel="Add a meter below"
              message="Use the form to add your first meter."
            />
          ) : (
            <MeterManager meters={meters} />
          )}
        </div>
        <Card id="add-meter" className="h-fit">
          <CardTitle>Add a meter</CardTitle>
          <div className="mt-4">
            <AddMeterForm />
          </div>
        </Card>
      </div>
    </div>
  );
}
