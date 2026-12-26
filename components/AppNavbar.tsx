import Link from "next/link";
import { BookOpen, CreditCard, LogOut, Sparkles } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import type { UsageSummary } from "@/types/study-sheet";

interface AppNavbarProps {
  email: string | null;
  fullName?: string | null;
  usage: UsageSummary;
  activePath?: "dashboard" | "account" | "sheet";
}

export function AppNavbar({
  email,
  fullName,
  usage,
  activePath = "dashboard",
}: AppNavbarProps) {
  const remaining = Math.max(0, usage.limit - usage.used);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#dcd5c8] bg-[#f9f6f0]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <BrandLogo href="/dashboard" />
          <nav className="flex items-center gap-1.5 text-sm font-semibold">
            <Link
              href="/dashboard"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                activePath === "dashboard" || activePath === "sheet"
                  ? "bg-white text-[#1f2421] shadow-xs border border-[#dcd5c8]"
                  : "text-[#5f6761] hover:bg-white/60 hover:text-[#1f2421]"
              }`}
            >
              <BookOpen className="h-4 w-4 text-[#4f6b52]" />
              Library
            </Link>
            <Link
              href="/account"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                activePath === "account"
                  ? "bg-white text-[#1f2421] shadow-xs border border-[#dcd5c8]"
                  : "text-[#5f6761] hover:bg-white/60 hover:text-[#1f2421]"
              }`}
            >
              <CreditCard className="h-4 w-4 text-[#4f6b52]" />
              Account &amp; Plan
            </Link>
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/account"
            title="Monthly study sheet generation quota"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dcd5c8] bg-white px-3 py-1 text-xs font-semibold text-[#1f2421] hover:border-[#6f8f72]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#4f6b52]" />
            <span>
              {usage.used} / {usage.limit} used
            </span>
            <span className="rounded-full bg-[#e7efe8] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#4f6b52]">
              {usage.plan_tier}
            </span>
            <span className="hidden text-[#5f6761] sm:inline">
              ({remaining} left)
            </span>
          </Link>

          <span className="hidden max-w-[180px] truncate text-xs font-medium text-[#5f6761] md:inline">
            {fullName || email}
          </span>

          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dcd5c8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1f2421] transition hover:border-[#c94a4a]/40 hover:bg-[#fdecec] hover:text-[#9f2c2c] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
