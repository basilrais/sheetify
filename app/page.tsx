import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  FileText,
  Lock,
  Sparkles,
  Volume2,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { StudySheetViewer } from "@/components/StudySheetViewer";
import { SAMPLE_STUDY_SHEET } from "@/lib/sample-sheet";
import { getAuthenticatedContext } from "@/lib/data/sheets";

async function LandingHeaderCta() {
  const ctx = await getAuthenticatedContext();

  if (ctx) {
    return (
      <div className="flex items-center gap-2.5">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#6f8f72] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4f6b52]"
        >
          Open Workspace
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5">
      <Link
        href="/login"
        className="rounded-xl border border-[#dcd5c8] bg-white px-3.5 py-2 text-sm font-semibold text-[#1f2421] hover:bg-[#faf8f3]"
      >
        Sign in
      </Link>
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 rounded-xl bg-[#6f8f72] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4f6b52]"
      >
        Start Free
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

async function HeroPrimaryCta() {
  const ctx = await getAuthenticatedContext();

  if (ctx) {
    return (
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 rounded-xl bg-[#6f8f72] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4f6b52]"
      >
        Go to Study Library
        <ArrowRight className="h-4 w-4" />
      </Link>
    );
  }

  return (
    <Link
      href="/login"
      className="inline-flex items-center gap-2 rounded-xl bg-[#6f8f72] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4f6b52]"
    >
      Generate Your First Sheet Free
      <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-[#dcd5c8] bg-[#f9f6f0]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <BrandLogo href="/" />
          <Suspense
            fallback={
              <div className="h-9 w-28 animate-pulse rounded-xl bg-[#ebe5d9]" />
            }
          >
            <LandingHeaderCta />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-12 px-4 py-10 sm:px-6 sm:py-14">
        {/* Hero */}
        <section className="study-card p-6 sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e7efe8] px-3 py-1 text-xs font-bold text-[#4f6b52]">
            <Sparkles className="h-3.5 w-3.5" />
            Visual Study Sheets · All Subjects
          </span>

          <h1 className="mt-4 max-w-2xl text-3xl font-bold tracking-tight text-[#1f2421] sm:text-4xl">
            Turn messy lecture PDFs &amp; handwritten notes into visual study sheets.
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#5f6761]">
            Upload any PDF, lecture slide deck, or phone photo. Sheetify builds structured
            collapsible sections, custom SVG diagrams, exam-trap alerts, read-aloud audio,
            and active-recall quizzes — saved securely to your personal workspace.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Suspense
              fallback={
                <div className="h-11 w-56 animate-pulse rounded-xl bg-[#ebe5d9]" />
              }
            >
              <HeroPrimaryCta />
            </Suspense>
            <a
              href="#sample-sheet"
              className="inline-flex items-center gap-2 rounded-xl border border-[#dcd5c8] bg-white px-5 py-3 text-sm font-semibold text-[#1f2421] hover:bg-[#faf8f3]"
            >
              Try Live Sample Below
            </a>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 border-t border-dashed border-[#dcd5c8] pt-6 sm:grid-cols-3">
            <div className="flex items-start gap-2.5 text-sm">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#4f6b52]" />
              <div>
                <div className="font-bold text-[#1f2421]">No API Key Setup for Users</div>
                <p className="text-xs text-[#5f6761]">
                  Gemini runs behind authenticated Next.js routes with per-user quotas.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-sm">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#4f6b52]" />
              <div>
                <div className="font-bold text-[#1f2421]">Sanitized SVG Diagrams</div>
                <p className="text-xs text-[#5f6761]">
                  Process flows, timelines, and structures tailored to your uploaded notes.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-sm">
              <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4f6b52]" />
              <div>
                <div className="font-bold text-[#1f2421]">Audio + Saved Mastery</div>
                <p className="text-xs text-[#5f6761]">
                  Listen to summaries aloud and sync mastered sections &amp; quiz scores.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Sample */}
        <section id="sample-sheet" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-[#1f2421]">
                Interactive Study Sheet Preview
              </h2>
              <p className="text-sm text-[#5f6761]">
                Expand sections, listen to audio summaries, check off mastery, and test the
                quiz tab.
              </p>
            </div>
            <BookOpen className="h-5 w-5 text-[#4f6b52]" />
          </div>

          <StudySheetViewer sheet={SAMPLE_STUDY_SHEET} mode="preview" />
        </section>

        {/* Pricing */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="study-card p-6">
            <span className="rounded-full bg-[#e7efe8] px-3 py-1 text-xs font-bold text-[#4f6b52]">
              Free Forever
            </span>
            <h3 className="mt-3 text-xl font-bold text-[#1f2421]">Free Scholar</h3>
            <p className="mt-1 text-3xl font-bold text-[#1f2421]">
              $0<span className="text-sm font-normal text-[#5f6761]"> / month</span>
            </p>
            <ul className="mt-4 space-y-2 text-sm text-[#5f6761]">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#4f6b52]" />
                10 AI study sheets generated per month
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#4f6b52]" />
                PDF &amp; handwritten photo uploads up to 10 MB
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#4f6b52]" />
                Cloud library, quiz persistence &amp; PDF/Markdown export
              </li>
            </ul>
          </div>

          <div className="study-card border-[#6f8f72] p-6">
            <span className="rounded-full bg-[#fff0a6] px-3 py-1 text-xs font-bold text-[#4f4200]">
              Exam Season
            </span>
            <h3 className="mt-3 text-xl font-bold text-[#1f2421]">Pro Ace</h3>
            <p className="mt-1 text-3xl font-bold text-[#1f2421]">
              $12<span className="text-sm font-normal text-[#5f6761]"> / month</span>
            </p>
            <ul className="mt-4 space-y-2 text-sm text-[#5f6761]">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#4f6b52]" />
                200 AI study sheets generated per month
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#4f6b52]" />
                Full course libraries across all semesters
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#4f6b52]" />
                Server-enforced tier limits &amp; audit logs
              </li>
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}
