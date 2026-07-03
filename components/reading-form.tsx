"use client";

import { useActionState } from "react";
import { saveGreenReading, saveSimpleReading } from "@/lib/actions/readings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/action-result";

type Props = {
  meterId: string;
  meterType: "green" | "simple";
  defaultMonth: string; // YYYY-MM
  previousLabel: string | null; // human-readable previous reading, if any
};

function NumberField({ name, label }: { name: string; label: string }) {
  return (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type="number" step="0.01" min="0" required />
    </div>
  );
}

export function ReadingForm({ meterId, meterType, defaultMonth, previousLabel }: Props) {
  const action = meterType === "green" ? saveGreenReading : saveSimpleReading;
  const [state, formAction, pending] = useActionState<ActionResult | undefined, FormData>(
    action,
    undefined,
  );
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="meterId" value={meterId} />

      {state && !state.ok && state.error && (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {state.error}
        </p>
      )}
      {state && state.ok && (
        <p className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-300">
          ✓ Reading saved.
        </p>
      )}

      {previousLabel && (
        <p className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-sm text-neutral-400">
          <span className="eyebrow mr-2">Previous</span>
          <span className="tnum">{previousLabel}</span>
        </p>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="billingMonth">Billing month</Label>
          <Input id="billingMonth" name="billingMonth" type="month" defaultValue={defaultMonth} min="2026-06" required />
        </div>
        <div>
          <Label htmlFor="readingDate">Reading date</Label>
          <Input id="readingDate" name="readingDate" type="date" defaultValue={today} required />
        </div>
      </div>

      {meterType === "green" ? (
        <div className="grid grid-cols-2 gap-4">
          <NumberField name="importPeak" label="Import Peak" />
          <NumberField name="importOffPeak" label="Import Off-Peak" />
          <NumberField name="exportPeak" label="Export Peak" />
          <NumberField name="exportOffPeak" label="Export Off-Peak" />
        </div>
      ) : (
        <NumberField name="currentReading" label="Current Reading" />
      )}

      <div>
        <Label htmlFor="notes">Notes (optional)</Label>
        <Input id="notes" name="notes" />
      </div>

      <label className="flex items-center gap-2 text-sm text-neutral-400">
        <input
          type="checkbox"
          name="allowOverride"
          value="true"
          className="h-4 w-4 rounded border-white/20 bg-black/30 accent-emerald-400"
        />
        Allow override (meter replacement / rollover — value may be lower than last month)
      </label>

      <div className="flex items-center gap-3 pt-1">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save reading"}
        </Button>
        <p className="text-xs text-neutral-500">
          Consumption is computed automatically from the previous month.
        </p>
      </div>
    </form>
  );
}
