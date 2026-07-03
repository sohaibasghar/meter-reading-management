import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/dal";
import { logout } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/readings", label: "Readings" },
  { href: "/meters", label: "Meters" },
  { href: "/stats", label: "Stats" },
];

export async function NavBar() {
  const user = await getCurrentUser();
  if (!user) return null;

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#070b0a]/70 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3.5">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2 font-display text-[0.95rem] font-extrabold tracking-tight text-neutral-50">
            <span className="grid h-6 w-6 place-items-center rounded-md bg-emerald-400/15 text-emerald-300 shadow-[0_0_16px_-2px_rgba(52,211,153,0.6)]">
              ⚡
            </span>
            <span>
              Volt<span className="text-emerald-400">meter</span>
            </span>
          </Link>
          <div className="hidden items-center gap-1 text-sm sm:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-md px-3 py-1.5 text-neutral-400 transition-colors hover:bg-white/5 hover:text-neutral-100"
              >
                {l.label}
              </Link>
            ))}
            <a
              href="/api/export"
              className="rounded-md px-3 py-1.5 text-neutral-400 transition-colors hover:bg-white/5 hover:text-neutral-100"
            >
              Export
            </a>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-neutral-500 sm:inline">
            {user.name || user.email}
          </span>
          <form action={logout}>
            <Button variant="secondary" type="submit" className="px-3 py-1.5 text-xs">
              Sign out
            </Button>
          </form>
        </div>
      </nav>
    </header>
  );
}
