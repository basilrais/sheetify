"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Printer,
  RotateCcw,
  Star,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { sanitizeSvg } from "@/lib/sanitize-svg";
import type { StudySheetContent, StudySheetRecord } from "@/types/study-sheet";

interface StudySheetViewerProps {
  sheet: StudySheetContent | StudySheetRecord;
  mode: "saved" | "preview";
}

function isSavedSheet(
  sheet: StudySheetContent | StudySheetRecord
): sheet is StudySheetRecord {
  return "id" in sheet && typeof sheet.id === "string";
}

function toMarkdown(sheet: StudySheetContent): string {
  const lines: string[] = [
    `# ${sheet.title}`,
    `**Subject:** ${sheet.subject} | **Estimated read:** ~${sheet.estimated_read_minutes} min`,
    "",
  ];

  sheet.sections.forEach((sec, index) => {
    lines.push(`## ${index + 1}. ${sec.heading} (${sec.tag})`);
    sec.summary_bullets.forEach((b) => lines.push(`- ${b}`));
    if (sec.key_terms.length) {
      lines.push("", "### Key Terms");
      sec.key_terms.forEach((t) => lines.push(`- **${t.term}**: ${t.definition}`));
    }
    if (sec.formulas_or_rules.length) {
      lines.push("", "### Formulas & Rules");
      sec.formulas_or_rules.forEach((f) => lines.push(`- \`${f}\``));
    }
    if (sec.exam_trap) {
      lines.push("", `> **Exam Trap:** ${sec.exam_trap}`);
    }
    lines.push("");
  });

  if (sheet.quiz.length) {
    lines.push("## Practice Quiz", "");
    sheet.quiz.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question}`);
      q.options.forEach((opt, oi) => {
        const mark = oi === q.correct_index ? "[x]" : "[ ]";
        lines.push(`   - ${mark} ${opt}`);
      });
      lines.push(`   *Explanation:* ${q.explanation}`, "");
    });
  }

  return lines.join("\n");
}

export function StudySheetViewer({ sheet, mode }: StudySheetViewerProps) {
  const router = useRouter();
  const saved = isSavedSheet(sheet);
  const sheetId = saved ? sheet.id : null;

  const [activeTab, setActiveTab] = useState<"sheet" | "quiz">("sheet");
  const [openSections, setOpenSections] = useState<Set<string>>(() =>
    new Set(sheet.sections[0]?.id ? [sheet.sections[0].id] : [])
  );
  const [masteredIds, setMasteredIds] = useState<Set<string>>(() =>
    new Set(saved ? sheet.mastered_section_ids : [])
  );
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>(() =>
    saved ? { ...sheet.quiz_answers } : {}
  );
  const [isFavorite, setIsFavorite] = useState<boolean>(saved ? sheet.is_favorite : false);
  const [bestScore, setBestScore] = useState<number | null>(
    saved ? sheet.best_quiz_score : null
  );
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [deleting, setDeleting] = useState(false);

  const sanitizedDiagrams = useMemo(() => {
    const map = new Map<string, string | null>();
    sheet.sections.forEach((sec) => {
      map.set(sec.id, sanitizeSvg(sec.svg_diagram));
    });
    return map;
  }, [sheet.sections]);

  useLayoutEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setSpeakingId(null);
    };
  }, []);

  useEffect(() => {
    if (syncStatus !== "saved") return;
    const timer = window.setTimeout(() => setSyncStatus("idle"), 1800);
    return () => window.clearTimeout(timer);
  }, [syncStatus]);

  const persistUpdate = useCallback(
    async (payload: Record<string, unknown>) => {
      if (mode !== "saved" || !sheetId) return;
      setSyncStatus("saving");
      try {
        const res = await fetch(`/api/sheets/${sheetId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          setSyncStatus("error");
          return;
        }
        const data = (await res.json()) as { sheet?: StudySheetRecord };
        if (data.sheet && data.sheet.best_quiz_score !== undefined) {
          setBestScore(data.sheet.best_quiz_score);
        }
        setSyncStatus("saved");
      } catch {
        setSyncStatus("error");
      }
    },
    [mode, sheetId]
  );

  const toggleSectionOpen = (id: string) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleExpandAll = () => {
    if (openSections.size === sheet.sections.length) {
      setOpenSections(new Set());
    } else {
      setOpenSections(new Set(sheet.sections.map((s) => s.id)));
    }
  };

  const toggleMastered = (sectionId: string) => {
    const next = new Set(masteredIds);
    if (next.has(sectionId)) next.delete(sectionId);
    else next.add(sectionId);
    setMasteredIds(next);
    void persistUpdate({ mastered_section_ids: Array.from(next) });
  };

  const handleSelectAnswer = (questionId: string, optionIndex: number) => {
    if (quizAnswers[questionId] !== undefined) return;
    const nextAnswers = { ...quizAnswers, [questionId]: optionIndex };
    setQuizAnswers(nextAnswers);

    const total = sheet.quiz.length;
    const correctCount = sheet.quiz.reduce((acc, q) => {
      return nextAnswers[q.id] === q.correct_index ? acc + 1 : acc;
    }, 0);

    const payload: Record<string, unknown> = { quiz_answers: nextAnswers };
    if (Object.keys(nextAnswers).length === total && total > 0) {
      payload.last_quiz_score = correctCount;
      payload.last_quiz_total = total;
    }
    void persistUpdate(payload);
  };

  const handleRetakeQuiz = () => {
    setQuizAnswers({});
    void persistUpdate({ quiz_answers: {} });
  };

  const handleSpeak = (sectionId: string, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();

    if (speakingId === sectionId) {
      setSpeakingId(null);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(sectionId);
    window.speechSynthesis.speak(utterance);
  };

  const handleToggleFavorite = () => {
    const next = !isFavorite;
    setIsFavorite(next);
    void persistUpdate({ is_favorite: next });
  };

  const handleExportMarkdown = () => {
    const md = toMarkdown(sheet);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${sheet.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "study-sheet"}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async () => {
    if (!sheetId || deleting) return;
    const confirmed = window.confirm(
      `Delete "${sheet.title}"? This action cannot be undone.`
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/sheets/${sheetId}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/dashboard");
        router.refresh();
      } else {
        setDeleting(false);
      }
    } catch {
      setDeleting(false);
    }
  };

  const totalSections = sheet.sections.length;
  const masteredCount = masteredIds.size;
  const progressPct = totalSections ? Math.round((masteredCount / totalSections) * 100) : 0;

  const answeredCount = Object.keys(quizAnswers).length;
  const correctCount = sheet.quiz.reduce(
    (acc, q) => (quizAnswers[q.id] === q.correct_index ? acc + 1 : acc),
    0
  );

  return (
    <div className="mx-auto w-full max-w-[860px] space-y-4">
      {/* Header Summary Card */}
      <div className="study-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {mode === "saved" && (
              <Link
                href="/dashboard"
                className="no-print inline-flex items-center gap-1 rounded-lg border border-[#dcd5c8] bg-[#fcfaf6] px-2.5 py-1 text-xs font-semibold text-[#5f6761] hover:text-[#1f2421]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Library
              </Link>
            )}
            <span className="inline-block rounded-full bg-[#e7efe8] px-3 py-1 text-xs font-bold text-[#4f6b52]">
              {sheet.subject}
            </span>
            {saved && sheet.source_filename && (
              <span className="rounded-full border border-[#dcd5c8] bg-[#faf8f3] px-2.5 py-0.5 text-xs text-[#5f6761]">
                {sheet.source_filename}
              </span>
            )}
            {mode === "preview" && (
              <span className="rounded-full bg-[#fff0a6] px-2.5 py-0.5 text-xs font-bold text-[#4f4200]">
                Interactive Sample
              </span>
            )}
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {mode === "saved" && (
              <>
                {syncStatus === "saving" && (
                  <span className="text-xs font-medium text-[#5f6761]">Saving…</span>
                )}
                {syncStatus === "saved" && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2e8b57]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Saved
                  </span>
                )}
                {syncStatus === "error" && (
                  <span className="text-xs font-semibold text-[#c94a4a]">Sync failed</span>
                )}
                <button
                  type="button"
                  onClick={handleToggleFavorite}
                  title={isFavorite ? "Remove from favorites" : "Pin to top"}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    isFavorite
                      ? "border-[#e2c95a] bg-[#fff0a6] text-[#4f4200]"
                      : "border-[#dcd5c8] bg-white text-[#5f6761] hover:text-[#1f2421]"
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${isFavorite ? "fill-current" : ""}`} />
                  {isFavorite ? "Pinned" : "Pin"}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dcd5c8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1f2421] hover:bg-[#faf8f3] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#4f6b52]" />
              Export .md
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dcd5c8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1f2421] hover:bg-[#faf8f3] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-[#4f6b52]" />
              Print / PDF
            </button>

            {mode === "saved" && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                title="Delete study sheet"
                className="inline-flex items-center gap-1 rounded-lg border border-[#dcd5c8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#5f6761] hover:border-[#c94a4a]/40 hover:bg-[#fdecec] hover:text-[#9f2c2c] cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
          </div>
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#1f2421] sm:text-[26px]">
          {sheet.title}
        </h1>
        <p className="mt-1 text-sm text-[#5f6761]">
          ~{sheet.estimated_read_minutes} min read · {sheet.sections.length} sections ·{" "}
          {sheet.quiz.length} quiz Qs
          {bestScore !== null ? ` · Best quiz score: ${bestScore}%` : ""}
        </p>

        <div className="no-print mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-[#f1ece2] p-1">
            <button
              type="button"
              onClick={() => setActiveTab("sheet")}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition cursor-pointer ${
                activeTab === "sheet"
                  ? "bg-white text-[#1f2421] shadow-xs"
                  : "text-[#5f6761] hover:text-[#1f2421]"
              }`}
            >
              Study Sheet
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("quiz")}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition cursor-pointer ${
                activeTab === "quiz"
                  ? "bg-white text-[#1f2421] shadow-xs"
                  : "text-[#5f6761] hover:text-[#1f2421]"
              }`}
            >
              Quiz ({sheet.quiz.length})
            </button>
          </div>

          {activeTab === "sheet" && sheet.sections.length > 1 && (
            <button
              type="button"
              onClick={toggleExpandAll}
              className="text-xs font-semibold text-[#4f6b52] hover:underline cursor-pointer"
            >
              {openSections.size === sheet.sections.length ? "Collapse all" : "Expand all"}
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center gap-3 text-xs font-semibold text-[#5f6761]">
          <span>
            {masteredCount} / {totalSections} mastered
          </span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#efeae0]">
            <div
              className="h-full rounded-full bg-[#6f8f72] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span>{progressPct}%</span>
        </div>
      </div>

      {/* Study Sheet Sections */}
      {activeTab === "sheet" && (
        <div className="space-y-4">
          {sheet.sections.map((sec) => {
            const isOpen = openSections.has(sec.id);
            const isMastered = masteredIds.has(sec.id);
            const safeSvg = sanitizedDiagrams.get(sec.id);
            const isSpeaking = speakingId === sec.id;

            return (
              <section key={sec.id} className="study-card p-5 sm:p-6">
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={isOpen}
                  onClick={() => toggleSectionOpen(sec.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleSectionOpen(sec.id);
                    }
                  }}
                  className="flex cursor-pointer items-start justify-between gap-3 select-none"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#fff0a6] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#4f4200]">
                        {sec.tag || "Concept"}
                      </span>
                      {isMastered && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#e7f6ea] px-2 py-0.5 text-[11px] font-bold text-[#2e8b57]">
                          <CheckCircle2 className="h-3 w-3" />
                          Mastered
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 text-lg font-bold text-[#1f2421]">{sec.heading}</h2>
                  </div>

                  <div className="no-print flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSpeak(sec.id, sec.audio_script || sec.heading);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        isSpeaking
                          ? "border-[#6f8f72] bg-[#e7efe8] text-[#4f6b52]"
                          : "border-[#dcd5c8] bg-white text-[#1f2421] hover:bg-[#faf8f3]"
                      }`}
                    >
                      {isSpeaking ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5" />
                          Stop
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5 text-[#4f6b52]" />
                          Listen
                        </>
                      )}
                    </button>
                    <span className="rounded-lg border border-[#dcd5c8] bg-[#fcfaf6] p-1.5 text-[#5f6761]">
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </div>
                </div>

                <div
                  className={`print-force-open mt-4 border-t border-dashed border-[#dcd5c8] pt-4 ${
                    isOpen ? "block" : "hidden"
                  }`}
                >
                  {safeSvg && (
                    <div className="mb-4 rounded-xl border border-[#dcd5c8] bg-[#fcfaf6] p-3.5 text-center">
                      <div
                        className="svg-frame"
                        dangerouslySetInnerHTML={{ __html: safeSvg }}
                      />
                      {sec.diagram_caption && (
                        <p className="mt-2 text-xs text-[#5f6761]">{sec.diagram_caption}</p>
                      )}
                    </div>
                  )}

                  <ul className="mb-3 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-[#1f2421]">
                    {sec.summary_bullets.map((bullet, idx) => (
                      <li key={idx}>{bullet}</li>
                    ))}
                  </ul>

                  {sec.key_terms.length > 0 && (
                    <div className="my-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {sec.key_terms.map((t, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-[#dcd5c8] bg-[#faf8f3] p-3 text-sm"
                        >
                          <span className="term-highlight">{t.term}</span>
                          <p className="mt-1 text-[#1f2421]/90">{t.definition}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {sec.formulas_or_rules.length > 0 && (
                    <div className="my-3 space-y-1.5">
                      {sec.formulas_or_rules.map((formula, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border-l-4 border-[#6f8f72] bg-[#f4f1ea] px-3 py-2 font-mono text-[13px] text-[#1f2421]"
                        >
                          {formula}
                        </div>
                      ))}
                    </div>
                  )}

                  {sec.exam_trap && (
                    <div className="mt-3 flex items-start gap-2 rounded-lg border-l-4 border-[#d96b52] bg-[#fff2ef] px-3.5 py-2.5 text-sm text-[#1f2421]">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#d96b52]" />
                      <div>
                        <strong className="text-[#9e341c]">Exam Trap: </strong>
                        {sec.exam_trap}
                      </div>
                    </div>
                  )}

                  <label className="no-print mt-4 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#4f6b52]">
                    <input
                      type="checkbox"
                      checked={isMastered}
                      onChange={() => toggleMastered(sec.id)}
                      className="h-4 w-4 rounded accent-[#4f6b52] cursor-pointer"
                    />
                    Mark section mastered
                  </label>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Interactive Quiz */}
      {activeTab === "quiz" && (
        <div className="space-y-4">
          {answeredCount > 0 && (
            <div className="study-card flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="text-sm font-semibold text-[#1f2421]">
                Score: {correctCount} / {sheet.quiz.length} correct (
                {sheet.quiz.length
                  ? Math.round((correctCount / sheet.quiz.length) * 100)
                  : 0}
                %)
                <span className="ml-2 text-xs font-normal text-[#5f6761]">
                  ({answeredCount} of {sheet.quiz.length} answered)
                </span>
              </div>
              <button
                type="button"
                onClick={handleRetakeQuiz}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#dcd5c8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1f2421] hover:bg-[#faf8f3] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#4f6b52]" />
                Retake Quiz
              </button>
            </div>
          )}

          {sheet.quiz.map((q, idx) => {
            const chosen = quizAnswers[q.id];
            const isAnswered = chosen !== undefined;

            return (
              <div key={q.id} className="study-card p-5 sm:p-6">
                <div className="text-xs font-bold uppercase tracking-wide text-[#4f6b52]">
                  Question {idx + 1}
                </div>
                <h3 className="mt-1.5 mb-3 text-base font-bold text-[#1f2421]">
                  {q.question}
                </h3>

                <div className="space-y-2">
                  {q.options.map((opt, oi) => {
                    const isCorrect = oi === q.correct_index;
                    const isWrongChoice = isAnswered && chosen === oi && !isCorrect;

                    let stateClasses =
                      "border-[#dcd5c8] bg-[#fcfbf8] hover:border-[#6f8f72] hover:bg-[#f7faf7]";
                    if (isAnswered) {
                      if (isCorrect) {
                        stateClasses =
                          "border-[#2e8b57] bg-[#e7f6ea] font-semibold text-[#184c2f]";
                      } else if (isWrongChoice) {
                        stateClasses = "border-[#c94a4a] bg-[#fdecec] text-[#7c2222]";
                      } else {
                        stateClasses = "border-[#dcd5c8] bg-[#fcfbf8] opacity-70";
                      }
                    }

                    return (
                      <button
                        key={oi}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleSelectAnswer(q.id, oi)}
                        className={`w-full rounded-xl border-[1.5px] px-4 py-2.5 text-left text-sm transition ${stateClasses} ${
                          isAnswered ? "cursor-default" : "cursor-pointer"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <div className="mt-3 rounded-lg border-l-4 border-[#6f8f72] bg-[#f5f2eb] px-3.5 py-2.5 text-xs leading-relaxed text-[#1f2421]">
                    <strong>Explanation: </strong>
                    {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
