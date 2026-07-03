"use client";

import { useActionState } from "react";
import { createMeter } from "@/lib/actions/meters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/action-result";

export function AddMeterForm() {
  const [state, action, pending] = useActionState<
    ActionResult<{ id: string }> | undefined,
    FormData
  >(createMeter, undefined);
  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <form action={action} className="space-y-3">
      <div>
        <Label htmlFor="name">Meter name</Label>
        <Input id="name" name="name" placeholder="e.g. Home Green Meter" required />
        {fieldErrors?.name && (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.name.join(" ")}</p>
        )}
      </div>
      <div>
        <Label htmlFor="type">Type</Label>
        <select
          id="type"
          name="type"
          className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-neutral-100 outline-none focus:border-emerald-400/60 [color-scheme:dark]"
          defaultValue="simple"
        >
          <option value="simple">Simple meter</option>
          <option value="green">Green (net/solar) meter</option>
        </select>
      </div>
      <div>
        <Label htmlFor="meterNumber">Meter number (optional)</Label>
        <Input id="meterNumber" name="meterNumber" />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add meter"}
      </Button>
    </form>
  );
}
