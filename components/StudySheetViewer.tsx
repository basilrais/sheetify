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
  Plus,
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
  mode: "saved" | "preview" | "generated";
  sourceFilename?: string | null;
  onGenerateAnother?: () => void;
}

function isSavedSheet(
  sheet: StudySheetContent | StudySheetRecord
): sheet is StudySheetRecord {
  return "id" in sheet && typeof sheet.id === "string";
}

export function StudySheetViewer({
  sheet,
  mode,
  sourceFilename,
  onGenerateAnother,
}: StudySheetViewerProps) {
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

  const displayFilename = (saved ? sheet.source_filename : sourceFilename) ?? null;
  const totalSections = sheet.sections.length;
  const masteredCount = masteredIds.size;
  const progressPct = totalSections ? Math.round((masteredCount / totalSections) * 100) : 0;

  const answeredCount = Object.keys(quizAnswers).length;
  const correctCount = sheet.quiz.reduce(
    (acc, q) => (quizAnswers[q.id] === q.correct_index ? acc + 1 : acc),
    0
  );

  return (
    <div className="mx-auto w-full max-w-[840px] space-y-4">
      {/* Header Summary Card */}
      <div className="study-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {mode === "saved" && (
              <Link
                href="/dashboard"
                className="no-print inline-flex items-center gap-1 rounded-lg border border-[#dfd8cc] bg-[#faf7f2] px-2.5 py-1 text-xs font-semibold text-[#616862] hover:text-[#1f2421]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Library
              </Link>
            )}
            <span className="inline-block rounded-full bg-[#e9f0ea] px-3 py-1 text-xs font-bold text-[#4a684e]">
              {sheet.subject}
            </span>
            {displayFilename && (
              <span className="rounded-full border border-[#dfd8cc] bg-[#faf7f2] px-2.5 py-0.5 text-xs text-[#616862]">
                {displayFilename}
              </span>
            )}
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {mode === "saved" && (
              <>
                {syncStatus === "saving" && (
                  <span className="text-xs font-medium text-[#616862]">Saving…</span>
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
                      ? "border-[#e2c95a] bg-[#ffef9f] text-[#4f4200]"
                      : "border-[#dfd8cc] bg-white text-[#616862] hover:text-[#1f2421]"
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${isFavorite ? "fill-current" : ""}`} />
                  {isFavorite ? "Pinned" : "Pin"}
                </button>
              </>
            )}

            {mode === "generated" && onGenerateAnother && (
              <button
                type="button"
                onClick={onGenerateAnother}
                className="inline-flex items-center gap-1 rounded-lg border border-[#dfd8cc] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1f2421] hover:bg-[#faf7f2] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#5d7f61]" />
                New Sheet
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd8cc] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1f2421] hover:bg-[#faf7f2] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-[#5d7f61]" />
              Print / Save PDF
            </button>

            {mode === "saved" && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                title="Delete study sheet"
                className="inline-flex items-center gap-1 rounded-lg border border-[#dfd8cc] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#616862] hover:border-[#c94a4a]/40 hover:bg-[#fdecec] hover:text-[#9f2c2c] cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
          </div>
        </div>

        <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#1f2421] sm:text-[26px]">
          {sheet.title}
        </h2>
        <p className="mt-1 text-sm text-[#616862]">
          ~{sheet.estimated_read_minutes} min read · {sheet.sections.length} sections ·{" "}
          {sheet.quiz.length} quiz questions
          {bestScore !== null ? ` · Best quiz score: ${bestScore}%` : ""}
        </p>

        <div className="no-print mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-[#f2ede3] p-1">
            <button
              type="button"
              onClick={() => setActiveTab("sheet")}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition cursor-pointer ${
                activeTab === "sheet"
                  ? "bg-white text-[#1f2421] shadow-xs"
                  : "text-[#616862] hover:text-[#1f2421]"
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
                  : "text-[#616862] hover:text-[#1f2421]"
              }`}
            >
              Quiz ({sheet.quiz.length})
            </button>
          </div>

          {activeTab === "sheet" && sheet.sections.length > 1 && (
            <button
              type="button"
              onClick={toggleExpandAll}
              className="text-xs font-semibold text-[#5d7f61] hover:underline cursor-pointer"
            >
              {openSections.size === sheet.sections.length ? "Collapse all" : "Expand all"}
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center gap-3 text-xs font-semibold text-[#616862]">
          <span>
            {masteredCount} / {totalSections} mastered
          </span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#efeae0]">
            <div
              className="h-full rounded-full bg-[#5d7f61] transition-all duration-300"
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
                      <span className="rounded-md bg-[#ffef9f] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#4f4200]">
                        {sec.tag || "Concept"}
                      </span>
                      {isMastered && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#e7f6ea] px-2 py-0.5 text-[11px] font-bold text-[#2e8b57]">
                          <CheckCircle2 className="h-3 w-3" />
                          Mastered
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-lg font-bold text-[#1f2421]">{sec.heading}</h3>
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
                          ? "border-[#5d7f61] bg-[#e9f0ea] text-[#4a684e]"
                          : "border-[#dfd8cc] bg-white text-[#1f2421] hover:bg-[#faf7f2]"
                      }`}
                    >
                      {isSpeaking ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5" />
                          Stop
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5 text-[#5d7f61]" />
                          Listen
                        </>
                      )}
                    </button>
                    <span className="rounded-lg border border-[#dfd8cc] bg-[#faf7f2] p-1.5 text-[#616862]">
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </div>
                </div>

                <div
                  className={`print-force-open mt-4 border-t border-dashed border-[#dfd8cc] pt-4 ${
                    isOpen ? "block" : "hidden"
                  }`}
                >
                  {safeSvg && (
                    <div className="mb-4 rounded-xl border border-[#dfd8cc] bg-[#faf7f2] p-3.5 text-center">
                      <div
                        className="svg-frame"
                        dangerouslySetInnerHTML={{ __html: safeSvg }}
                      />
                      {sec.diagram_caption && (
                        <p className="mt-2 text-xs text-[#616862]">{sec.diagram_caption}</p>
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
                          className="rounded-xl border border-[#dfd8cc] bg-[#faf7f2] p-3 text-sm"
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
                          className="rounded-lg border-l-4 border-[#5d7f61] bg-[#f4f1ea] px-3 py-2 font-mono text-[13px] text-[#1f2421]"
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

                  <label className="no-print mt-4 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#5d7f61]">
                    <input
                      type="checkbox"
                      checked={isMastered}
                      onChange={() => toggleMastered(sec.id)}
                      className="h-4 w-4 rounded accent-[#5d7f61] cursor-pointer"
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
                <span className="ml-2 text-xs font-normal text-[#616862]">
                  ({answeredCount} of {sheet.quiz.length} answered)
                </span>
              </div>
              <button
                type="button"
                onClick={handleRetakeQuiz}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd8cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#1f2421] hover:bg-[#faf7f2] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#5d7f61]" />
                Retake Quiz
              </button>
            </div>
          )}

          {sheet.quiz.map((q, idx) => {
            const chosen = quizAnswers[q.id];
            const isAnswered = chosen !== undefined;

            return (
              <div key={q.id} className="study-card p-5 sm:p-6">
                <div className="text-xs font-bold uppercase tracking-wide text-[#5d7f61]">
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
                      "border-[#dfd8cc] bg-[#fcfbf8] hover:border-[#5d7f61] hover:bg-[#f4f8f4]";
                    if (isAnswered) {
                      if (isCorrect) {
                        stateClasses =
                          "border-[#2e8b57] bg-[#e7f6ea] font-semibold text-[#184c2f]";
                      } else if (isWrongChoice) {
                        stateClasses = "border-[#c94a4a] bg-[#fdecec] text-[#7c2222]";
                      } else {
                        stateClasses = "border-[#dfd8cc] bg-[#fcfbf8] opacity-70";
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
                  <div className="mt-3 rounded-lg border-l-4 border-[#5d7f61] bg-[#f5f2eb] px-3.5 py-2.5 text-xs leading-relaxed text-[#1f2421]">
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
