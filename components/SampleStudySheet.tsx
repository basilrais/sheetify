"use client";

import { useLayoutEffect, useState } from "react";
import { AlertTriangle, RotateCcw, Volume2, VolumeX } from "lucide-react";

type RingId = "outer" | "middle" | "inner";

interface RingInfo {
  id: RingId;
  label: string;
  badge: string;
  location: string;
  yieldText: string;
  explanation: string;
  examTip: string;
  accentBg: string;
  accentBorder: string;
}

const RINGS: RingInfo[] = [
  {
    id: "outer",
    label: "Glycolysis",
    badge: "Outer Ring · Step 1",
    location: "Cell Cytosol (No oxygen needed)",
    yieldText: "2 Pyruvate + 2 net ATP + 2 NADH",
    explanation:
      "Splits one 6-carbon glucose molecule into two 3-carbon pyruvate molecules in the cytosol. This is the only stage that works without oxygen.",
    examTip:
      "4 ATP are made in total, but 2 are spent to start the reaction — always report 2 net ATP.",
    accentBg: "#e9f0ea",
    accentBorder: "#5d7f61",
  },
  {
    id: "middle",
    label: "Krebs Cycle",
    badge: "Middle Ring · Step 2",
    location: "Mitochondrial Matrix",
    yieldText: "CO₂ + 2 ATP + NADH & FADH₂",
    explanation:
      "Breaks down acetyl-CoA in a repeating loop, releasing carbon dioxide and loading electron carrier molecules (NADH and FADH₂) for the final stage.",
    examTip:
      "One glucose makes 2 pyruvates, so the Krebs cycle spins TWICE per glucose molecule.",
    accentBg: "#fff9dc",
    accentBorder: "#c5a92b",
  },
  {
    id: "inner",
    label: "Electron Transport Chain",
    badge: "Inner Core · Step 3",
    location: "Inner Mitochondrial Membrane",
    yieldText: "~28–34 ATP + H₂O",
    explanation:
      "Electrons from NADH and FADH₂ power proton pumps across the inner membrane. Oxygen catches the electrons at the end to form water while ATP synthase makes most of the cell's ATP.",
    examTip:
      "Oxygen is the final electron acceptor — without it, the entire chain backs up and stops.",
    accentBg: "#fff2ef",
    accentBorder: "#d96b52",
  },
];

const SAMPLE_AUDIO_TEXT =
  "Cellular respiration turns glucose and oxygen into usable ATP energy across three rings. Glycolysis starts in the cytosol with two net ATP. The Krebs cycle loads electron carriers in the matrix, and the inner electron transport chain uses oxygen to build up to thirty-four ATP.";

const SAMPLE_QUESTION = {
  question:
    "Which stage happens in the cytosol without oxygen, and what is its net ATP yield per glucose?",
  options: [
    "Krebs cycle; 4 net ATP",
    "Glycolysis; 2 net ATP",
    "Electron transport chain; 34 net ATP",
    "Glycolysis; 38 net ATP",
  ],
  correctIndex: 1,
  explanation:
    "Glycolysis occurs in the cytosol without oxygen. It produces 4 gross ATP minus 2 invested ATP, giving 2 net ATP per glucose.",
};

export function SampleStudySheet() {
  const [activeTab, setActiveTab] = useState<"sheet" | "quiz">("sheet");
  const [selectedRing, setSelectedRing] = useState<RingId>("outer");
  const [speaking, setSpeaking] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);

  useLayoutEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setSpeaking(false);
    };
  }, []);

  const activeRing = RINGS.find((r) => r.id === selectedRing) ?? RINGS[0];

  const handleListen = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();

    if (speaking) {
      setSpeaking(false);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(SAMPLE_AUDIO_TEXT);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <section id="sample" className="scroll-mt-24 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-[#5d7f61]">
          Try a Sample Study Sheet
        </span>
        <span className="text-xs text-[#616862]">Tap the rings or switch to Quick Quiz</span>
      </div>

      <div className="study-card p-6 sm:p-7">
        {/* Card Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-block rounded-full bg-[#e9f0ea] px-3 py-1 text-xs font-bold text-[#4a684e]">
              Biology · Sample Sheet
            </span>
            <h2 className="mt-2.5 text-xl font-bold tracking-tight text-[#1f2421] sm:text-2xl">
              Cellular Respiration: How Cells Make Energy
            </h2>
          </div>

          <button
            type="button"
            onClick={handleListen}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              speaking
                ? "border-[#5d7f61] bg-[#e9f0ea] text-[#4a684e]"
                : "border-[#dfd8cc] bg-white text-[#1f2421] hover:bg-[#faf7f2]"
            }`}
          >
            {speaking ? (
              <>
                <VolumeX className="h-4 w-4" />
                Stop listening
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-[#5d7f61]" />
                Listen to this section
              </>
            )}
          </button>
        </div>

        {/* Tabs */}
        <div className="mt-4 inline-flex rounded-xl bg-[#f2ede3] p-1">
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
            Quick Quiz (1)
          </button>
        </div>

        {activeTab === "sheet" ? (
          <div className="mt-5 space-y-5 border-t border-dashed border-[#dfd8cc] pt-5">
            {/* Tappable SVG Ring Diagram */}
            <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-12">
              <div className="rounded-2xl border border-[#dfd8cc] bg-[#faf7f2] p-4 md:col-span-6">
                <svg
                  viewBox="0 0 320 240"
                  className="mx-auto block h-auto w-full max-w-[320px]"
                  role="img"
                  aria-label="Interactive cellular respiration rings diagram"
                >
                  {/* Outer Ring: Glycolysis */}
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label="Outer ring: Glycolysis"
                    onClick={() => setSelectedRing("outer")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedRing("outer");
                      }
                    }}
                    className="cursor-pointer outline-none"
                  >
                    <circle
                      cx="160"
                      cy="118"
                      r="104"
                      fill="#e9f0ea"
                      stroke={selectedRing === "outer" ? "#4a684e" : "#8fae93"}
                      strokeWidth={selectedRing === "outer" ? 3.5 : 1.5}
                    />
                    <text
                      x="160"
                      y="34"
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#1f2421"
                    >
                      1. Glycolysis (+2 ATP)
                    </text>
                  </g>

                  {/* Middle Ring: Krebs Cycle */}
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label="Middle ring: Krebs Cycle"
                    onClick={() => setSelectedRing("middle")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedRing("middle");
                      }
                    }}
                    className="cursor-pointer outline-none"
                  >
                    <circle
                      cx="160"
                      cy="126"
                      r="72"
                      fill="#ffef9f"
                      stroke={selectedRing === "middle" ? "#9d8216" : "#d5be51"}
                      strokeWidth={selectedRing === "middle" ? 3.5 : 1.5}
                    />
                    <text
                      x="160"
                      y="73"
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#1f2421"
                    >
                      2. Krebs Cycle (+2 ATP)
                    </text>
                  </g>

                  {/* Inner Core: Electron Transport Chain */}
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label="Inner core: Electron Transport Chain"
                    onClick={() => setSelectedRing("inner")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedRing("inner");
                      }
                    }}
                    className="cursor-pointer outline-none"
                  >
                    <circle
                      cx="160"
                      cy="134"
                      r="40"
                      fill="#fff2ef"
                      stroke={selectedRing === "inner" ? "#d96b52" : "#e39582"}
                      strokeWidth={selectedRing === "inner" ? 3.5 : 1.5}
                    />
                    <text
                      x="160"
                      y="131"
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="700"
                      fill="#1f2421"
                    >
                      3. ETC
                    </text>
                    <text
                      x="160"
                      y="146"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#b84329"
                    >
                      ~32 ATP
                    </text>
                  </g>

                  <text
                    x="160"
                    y="234"
                    textAnchor="middle"
                    fontSize="10"
                    fill="#616862"
                  >
                    Tap any ring to inspect
                  </text>
                </svg>

                {/* Ring Pills */}
                <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                  {RINGS.map((ring) => (
                    <button
                      key={ring.id}
                      type="button"
                      onClick={() => setSelectedRing(ring.id)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        selectedRing === ring.id
                          ? "border-[#5d7f61] bg-[#5d7f61] text-white"
                          : "border-[#dfd8cc] bg-white text-[#616862] hover:text-[#1f2421]"
                      }`}
                    >
                      {ring.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Ring Explanation */}
              <div className="space-y-3 md:col-span-6">
                <div
                  className="rounded-2xl border-[1.5px] p-4 transition-colors"
                  style={{
                    backgroundColor: activeRing.accentBg,
                    borderColor: activeRing.accentBorder,
                  }}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wide text-[#4a684e]">
                    {activeRing.badge}
                  </div>
                  <h3 className="mt-1 text-lg font-bold text-[#1f2421]">
                    {activeRing.label}
                  </h3>
                  <p className="text-xs font-semibold text-[#616862]">
                    {activeRing.location} · Output: {activeRing.yieldText}
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#1f2421]">
                    {activeRing.explanation}
                  </p>
                </div>

                <div className="flex items-start gap-2 rounded-xl border-l-4 border-[#d96b52] bg-[#fff2ef] px-3.5 py-2.5 text-xs leading-relaxed text-[#1f2421]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#d96b52]" />
                  <div>
                    <strong className="text-[#9e341c]">Exam Trap: </strong>
                    {activeRing.examTip}
                  </div>
                </div>
              </div>
            </div>

            {/* Key Terms */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-[#dfd8cc] bg-[#faf7f2] p-3 text-sm">
                <span className="term-highlight">ATP (Energy Currency)</span>
                <p className="mt-1 text-xs leading-relaxed text-[#616862]">
                  The molecule cells spend to power muscle contraction, transport, and biosynthesis.
                </p>
              </div>
              <div className="rounded-xl border border-[#dfd8cc] bg-[#faf7f2] p-3 text-sm">
                <span className="term-highlight">NADH &amp; FADH₂</span>
                <p className="mt-1 text-xs leading-relaxed text-[#616862]">
                  High-energy electron shuttles loaded during glycolysis and Krebs to power the final ring.
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* Quick Quiz Tab (1 Interactive Question) */
          <div className="mt-5 border-t border-dashed border-[#dfd8cc] pt-5">
            <div className="text-xs font-bold uppercase tracking-wide text-[#5d7f61]">
              Sample Question
            </div>
            <h3 className="mt-1.5 mb-3 text-base font-bold text-[#1f2421]">
              {SAMPLE_QUESTION.question}
            </h3>

            <div className="space-y-2">
              {SAMPLE_QUESTION.options.map((opt, idx) => {
                const answered = selectedAnswer !== null;
                const isCorrect = idx === SAMPLE_QUESTION.correctIndex;
                const isWrongChoice = answered && selectedAnswer === idx && !isCorrect;

                let cls =
                  "border-[#dfd8cc] bg-[#fcfbf8] hover:border-[#5d7f61] hover:bg-[#f4f8f4]";
                if (answered) {
                  if (isCorrect) {
                    cls = "border-[#2e8b57] bg-[#e7f6ea] font-semibold text-[#184c2f]";
                  } else if (isWrongChoice) {
                    cls = "border-[#c94a4a] bg-[#fdecec] text-[#7c2222]";
                  } else {
                    cls = "border-[#dfd8cc] bg-[#fcfbf8] opacity-70";
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered}
                    onClick={() => setSelectedAnswer(idx)}
                    className={`w-full rounded-xl border-[1.5px] px-4 py-2.5 text-left text-sm transition ${cls} ${
                      answered ? "cursor-default" : "cursor-pointer"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {selectedAnswer !== null && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border-l-4 border-[#5d7f61] bg-[#f5f2eb] px-3.5 py-2.5 text-xs leading-relaxed text-[#1f2421]">
                <div>
                  <strong>Explanation: </strong>
                  {SAMPLE_QUESTION.explanation}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAnswer(null)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#dfd8cc] bg-white px-2.5 py-1 font-semibold text-[#1f2421] hover:bg-[#faf7f2] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3 text-[#5d7f61]" />
                  Try Again
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
