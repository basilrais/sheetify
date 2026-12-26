"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Clock,
  FileText,
  Search,
  Star,
  Trash2,
  Trophy,
} from "lucide-react";
import type { StudySheetRecord } from "@/types/study-sheet";

interface LibraryGridProps {
  initialSheets: StudySheetRecord[];
}

export function LibraryGrid({ initialSheets }: LibraryGridProps) {
  const router = useRouter();
  const [sheets, setSheets] = useState<StudySheetRecord[]>(initialSheets);
  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const subjects = useMemo(() => {
    const set = new Set<string>();
    sheets.forEach((s) => {
      if (s.subject) set.add(s.subject);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [sheets]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sheets.filter((sheet) => {
      if (favoritesOnly && !sheet.is_favorite) return false;
      if (subjectFilter !== "all" && sheet.subject !== subjectFilter) return false;
      if (!q) return true;
      return (
        sheet.title.toLowerCase().includes(q) ||
        sheet.subject.toLowerCase().includes(q) ||
        (sheet.source_filename ?? "").toLowerCase().includes(q)
      );
    });
  }, [sheets, query, subjectFilter, favoritesOnly]);

  const handleDelete = async (sheet: StudySheetRecord) => {
    if (deletingId) return;
    if (!window.confirm(`Delete "${sheet.title}" from your library?`)) return;

    setDeletingId(sheet.id);
    try {
      const res = await fetch(`/api/sheets/${sheet.id}`, { method: "DELETE" });
      if (res.ok) {
        setSheets((prev) => prev.filter((item) => item.id !== sheet.id));
        router.refresh();
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1f2421]">
            Your Study Library{" "}
            <span className="ml-1 text-sm font-medium text-[#5f6761]">
              ({sheets.length})
            </span>
          </h2>
        </div>

        {sheets.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#5f6761]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title or subject…"
                className="w-52 rounded-xl border border-[#dcd5c8] bg-white py-1.5 pr-3 pl-8 text-xs text-[#1f2421] outline-none focus:border-[#6f8f72]"
              />
            </div>

            {subjects.length > 1 && (
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                aria-label="Filter by subject"
                className="rounded-xl border border-[#dcd5c8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1f2421] outline-none focus:border-[#6f8f72]"
              >
                <option value="all">All subjects</option>
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setFavoritesOnly((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                favoritesOnly
                  ? "border-[#e2c95a] bg-[#fff0a6] text-[#4f4200]"
                  : "border-[#dcd5c8] bg-white text-[#5f6761] hover:text-[#1f2421]"
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${favoritesOnly ? "fill-current" : ""}`} />
              Pinned
            </button>
          </div>
        )}
      </div>

      {sheets.length === 0 ? (
        <div className="study-card p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#e7efe8] text-[#4f6b52]">
            <BookOpen className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-base font-bold text-[#1f2421]">
            No study sheets yet
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#5f6761]">
            Upload your first lecture PDF or photo of handwritten notes above. Every sheet
            is saved here with section mastery and quiz scores.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="study-card p-6 text-center text-sm text-[#5f6761]">
          No study sheets match your current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((sheet) => {
            const totalSections = sheet.sections.length;
            const masteredCount = sheet.mastered_section_ids.length;
            const masteryPct = totalSections
              ? Math.round((masteredCount / totalSections) * 100)
              : 0;
            const dateStr = new Date(sheet.created_at).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            });

            return (
              <article
                key={sheet.id}
                className="study-card flex flex-col justify-between p-5 transition hover:border-[#6f8f72]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#e7efe8] px-2.5 py-0.5 text-[11px] font-bold text-[#4f6b52]">
                        {sheet.subject}
                      </span>
                      {sheet.is_favorite && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#fff0a6] px-2 py-0.5 text-[10px] font-bold text-[#4f4200]">
                          <Star className="h-2.5 w-2.5 fill-current" />
                          Pinned
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleDelete(sheet)}
                      disabled={deletingId === sheet.id}
                      aria-label={`Delete ${sheet.title}`}
                      className="rounded-lg p-1 text-[#5f6761] hover:bg-[#fdecec] hover:text-[#c94a4a] cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <Link href={`/sheets/${sheet.id}`} className="mt-2.5 block group">
                    <h3 className="text-base font-bold text-[#1f2421] group-hover:text-[#4f6b52]">
                      {sheet.title}
                    </h3>
                  </Link>

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#5f6761]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />~{sheet.estimated_read_minutes}m
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" />
                      {totalSections} sections · {sheet.quiz.length} Qs
                    </span>
                    {sheet.best_quiz_score !== null && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#2e8b57]">
                        <Trophy className="h-3.5 w-3.5" />
                        {sheet.best_quiz_score}%
                      </span>
                    )}
                    <span>{dateStr}</span>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] font-semibold text-[#5f6761]">
                      <span>
                        Mastery: {masteredCount}/{totalSections}
                      </span>
                      <span>{masteryPct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#efeae0]">
                      <div
                        className="h-full rounded-full bg-[#6f8f72]"
                        style={{ width: `${masteryPct}%` }}
                      />
                    </div>
                  </div>

                  <Link
                    href={`/sheets/${sheet.id}`}
                    className="inline-flex w-full items-center justify-center rounded-xl border border-[#dcd5c8] bg-[#fcfaf6] px-3 py-2 text-xs font-semibold text-[#1f2421] transition hover:border-[#6f8f72] hover:bg-[#e7efe8]/60"
                  >
                    Open Study Sheet
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
