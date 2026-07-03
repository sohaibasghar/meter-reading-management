import { RegisterForm } from "@/components/auth-forms";
import { Card } from "@/components/ui/card";

export default function RegisterPage() {
  return (
    <div className="mx-auto mt-8 max-w-sm rise">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-xl border border-emerald-400/20 bg-emerald-400/10 text-xl shadow-[0_0_30px_-6px_rgba(52,211,153,0.6)]">
          ⚡
        </div>
        <h1 className="font-display text-3xl font-extrabold text-neutral-50">
          Create your account
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Start tracking your meters in minutes.
        </p>
      </div>
      <Card className="p-6">
        <RegisterForm />
      </Card>
    </div>
  );
}
