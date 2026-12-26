"use client";

import { useState } from "react";
import { Check, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import type { ProfileRecord, UsageSummary } from "@/types/study-sheet";

interface AccountSettingsFormProps {
  email: string | null;
  profile: ProfileRecord | null;
  usage: UsageSummary;
}

export function AccountSettingsForm({
  email,
  profile,
  usage,
}: AccountSettingsFormProps) {
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [studyFocus, setStudyFocus] = useState(profile?.study_focus ?? "");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const usagePct = usage.limit
    ? Math.min(100, Math.round((usage.used / usage.limit) * 100))
    : 0;
  const resetDate = usage.resets_at
    ? new Date(usage.resets_at).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : "Next month";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    setErrorMsg("");

    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim() || null,
          study_focus: studyFocus.trim() || null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || "Could not update profile.");
        return;
      }
      setSavedMsg("Profile saved.");
    } catch {
      setErrorMsg("Network error saving profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="study-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e7efe8] px-3 py-1 text-xs font-bold uppercase text-[#4f6b52]">
              <Sparkles className="h-3.5 w-3.5" />
              {usage.plan_tier} plan
            </span>
            <h1 className="mt-2 text-2xl font-bold text-[#1f2421]">Account &amp; Plan</h1>
            <p className="mt-1 text-sm text-[#5f6761]">
              Manage your profile preferences and track monthly AI generation usage.
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-[#dcd5c8] bg-[#faf8f3] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-[#1f2421]">
            <span>
              Monthly Study Sheet Generations: {usage.used} / {usage.limit}
            </span>
            <span className="text-xs font-medium text-[#5f6761]">
              Resets {resetDate}
            </span>
          </div>
          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#ebe5d9]">
            <div
              className="h-full rounded-full bg-[#6f8f72] transition-all"
              style={{ width: `${usagePct}%` }}
            />
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div>
            <label htmlFor="acc-email" className="block text-xs font-semibold text-[#1f2421]">
              Account Email
            </label>
            <input
              id="acc-email"
              type="text"
              disabled
              value={email ?? ""}
              className="mt-1 w-full rounded-xl border border-[#dcd5c8] bg-[#f4f1ea] px-3.5 py-2.5 text-sm text-[#5f6761]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="acc-name" className="block text-xs font-semibold text-[#1f2421]">
                Full Name
              </label>
              <input
                id="acc-name"
                type="text"
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your name"
                className="mt-1 w-full rounded-xl border-[1.5px] border-[#dcd5c8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#6f8f72]"
              />
            </div>

            <div>
              <label htmlFor="acc-focus" className="block text-xs font-semibold text-[#1f2421]">
                Primary Study Focus
              </label>
              <input
                id="acc-focus"
                type="text"
                maxLength={120}
                value={studyFocus}
                onChange={(e) => setStudyFocus(e.target.value)}
                placeholder="e.g., Medicine, Organic Chem, CS"
                className="mt-1 w-full rounded-xl border-[1.5px] border-[#dcd5c8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#6f8f72]"
              />
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-semibold text-[#c94a4a]">{errorMsg}</p>
          )}
          {savedMsg && (
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2e8b57]">
              <CheckCircle2 className="h-4 w-4" />
              {savedMsg}
            </p>
          )}

          <div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#6f8f72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4f6b52] cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </section>

      {/* Plan Comparison */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div
          className={`study-card p-6 ${
            usage.plan_tier === "free" ? "border-[#6f8f72]" : ""
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#1f2421]">Free Scholar</h2>
            {usage.plan_tier === "free" && (
              <span className="rounded-full bg-[#e7efe8] px-2.5 py-0.5 text-xs font-bold text-[#4f6b52]">
                Current Plan
              </span>
            )}
          </div>
          <p className="mt-1 text-2xl font-bold text-[#1f2421]">
            $0<span className="text-sm font-normal text-[#5f6761]"> / month</span>
          </p>
          <ul className="mt-4 space-y-2 text-sm text-[#5f6761]">
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-[#4f6b52]" />
              10 AI visual study sheets / month
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-[#4f6b52]" />
              Inline SVG diagrams &amp; exam traps
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-[#4f6b52]" />
              Saved library, mastery progress &amp; quizzes
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-[#4f6b52]" />
              Markdown &amp; Print / PDF export
            </li>
          </ul>
        </div>

        <div
          className={`study-card p-6 ${
            usage.plan_tier === "pro" ? "border-[#6f8f72]" : ""
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#1f2421]">Pro Ace</h2>
            <span className="rounded-full bg-[#fff0a6] px-2.5 py-0.5 text-xs font-bold text-[#4f4200]">
              {usage.plan_tier === "pro" ? "Current Plan" : "200 Sheets / mo"}
            </span>
          </div>
          <p className="mt-1 text-2xl font-bold text-[#1f2421]">
            $12<span className="text-sm font-normal text-[#5f6761]"> / month</span>
          </p>
          <ul className="mt-4 space-y-2 text-sm text-[#5f6761]">
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-[#4f6b52]" />
              200 AI visual study sheets / month
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-[#4f6b52]" />
              Priority Gemini generation throughput
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-[#4f6b52]" />
              Unlimited saved study library &amp; quiz attempts
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-[#4f6b52]" />
              Stripe checkout-ready tier enforcement via Postgres RLS
            </li>
          </ul>
          <p className="mt-4 rounded-xl border border-[#dcd5c8] bg-[#faf8f3] px-3 py-2 text-xs text-[#5f6761]">
            Plan tier &amp; <code>monthly_limit</code> are enforced server-side in{" "}
            <code>public.profiles</code> (protected from client edits via column grants) for
            clean Stripe webhook integration.
          </p>
        </div>
      </section>
    </div>
  );
}
