"use client";

import { useActionState, useState } from "react";
import { updateMeter, deactivateMeter } from "@/lib/actions/meters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import type { ActionResult } from "@/lib/action-result";
import type { MeterListItem } from "@/lib/queries";

function MeterRow({ meter }: { meter: MeterListItem }) {
  const [editing, setEditing] = useState(false);
  const [updateState, update, updating] = useActionState<ActionResult | undefined, FormData>(
    updateMeter,
    undefined,
  );
  const [, deactivate, deactivating] = useActionState<ActionResult | undefined, FormData>(
    deactivateMeter,
    undefined,
  );

  return (
    <div className="panel p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`h-2 w-2 rounded-full ${
              meter.type === "green" ? "bg-amber-400" : "bg-emerald-400"
            }`}
          />
          <div>
            <p className="font-medium text-neutral-100">{meter.name}</p>
            <p className="text-xs text-neutral-500">
              {meter.type} · {meter.meterNumber || "no number"} · last reading:{" "}
              <span className="tnum">{meter.lastReadingDate ?? "—"}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={meter.isActive ? "green" : "neutral"}>
            {meter.isActive ? "Active" : "Inactive"}
          </Badge>
          <Button variant="ghost" onClick={() => setEditing((v) => !v)}>
            {editing ? "Cancel" : "Edit"}
          </Button>
        </div>
      </div>

      {editing && (
        <div className="mt-4 space-y-4 border-t border-white/[0.06] pt-4">
          <form action={update} className="space-y-3">
            <input type="hidden" name="id" value={meter.id} />
            <div>
              <Label htmlFor={`name-${meter.id}`}>Name</Label>
              <Input id={`name-${meter.id}`} name="name" defaultValue={meter.name} required />
            </div>
            <div>
              <Label htmlFor={`num-${meter.id}`}>Meter number</Label>
              <Input id={`num-${meter.id}`} name="meterNumber" defaultValue={meter.meterNumber ?? ""} />
            </div>
            <label className="flex items-center gap-2 text-sm text-neutral-400">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={meter.isActive}
                className="h-4 w-4 rounded border-white/20 bg-black/30 accent-emerald-400"
              />
              Active
            </label>
            {updateState && !updateState.ok && updateState.error && (
              <p className="text-sm text-red-600">{updateState.error}</p>
            )}
            <Button type="submit" disabled={updating}>
              {updating ? "Saving…" : "Save changes"}
            </Button>
          </form>

          {meter.isActive && (
            <form action={deactivate}>
              <input type="hidden" name="id" value={meter.id} />
              <Button type="submit" variant="destructive" disabled={deactivating}>
                {deactivating ? "Deactivating…" : "Deactivate meter"}
              </Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

export function MeterManager({ meters }: { meters: MeterListItem[] }) {
  return (
    <div className="space-y-3">
      {meters.map((m) => (
        <MeterRow key={m.id} meter={m} />
      ))}
    </div>
  );
}
