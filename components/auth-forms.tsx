"use client";

import { useActionState } from "react";
import Link from "next/link";
import { register, login } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/action-result";

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <p className="mt-1 text-xs text-red-600">{errors.join(" ")}</p>;
}

export function LoginForm() {
  const [state, action, pending] = useActionState<ActionResult | undefined, FormData>(
    login,
    undefined,
  );
  return (
    <form action={action} className="space-y-4">
      {state && !state.ok && state.error && (
        <p className="text-sm text-red-600">{state.error}</p>
      )}
      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-center text-sm text-neutral-500">
        No account?{" "}
        <Link href="/register" className="text-emerald-700 hover:underline">
          Register
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState<ActionResult | undefined, FormData>(
    register,
    undefined,
  );
  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="space-y-4">
      {state && !state.ok && state.error && (
        <p className="text-sm text-red-600">{state.error}</p>
      )}
      <div>
        <Label htmlFor="name">Name (optional)</Label>
        <Input id="name" name="name" autoComplete="name" />
        <FieldError errors={fieldErrors?.name} />
      </div>
      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
        <FieldError errors={fieldErrors?.email} />
      </div>
      <div>
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
        <FieldError errors={fieldErrors?.password} />
        <p className="mt-1 text-xs text-neutral-400">
          At least 8 characters, with a letter and a number.
        </p>
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-center text-sm text-neutral-500">
        Already have an account?{" "}
        <Link href="/login" className="text-emerald-700 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
