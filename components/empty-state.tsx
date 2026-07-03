import Link from "next/link";
import { Button } from "@/components/ui/button";

export function EmptyState({
  title = "No meters yet",
  message = "Add your first meter to start tracking monthly readings and consumption.",
  actionHref = "/meters",
  actionLabel = "Add your first meter",
}: {
  title?: string;
  message?: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="panel rise flex flex-col items-center justify-center overflow-hidden px-6 py-20 text-center">
      <div className="mb-5 grid h-16 w-16 place-items-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10 text-3xl shadow-[0_0_40px_-8px_rgba(52,211,153,0.5)]">
        ⚡
      </div>
      <h2 className="font-display text-xl font-bold text-neutral-100">{title}</h2>
      <p className="mt-2 max-w-sm text-sm text-neutral-500">{message}</p>
      <Link href={actionHref} className="mt-6">
        <Button>{actionLabel}</Button>
      </Link>
    </div>
  );
}
