import type { StudySheetContent } from "@/types/study-sheet";

export const SAMPLE_STUDY_SHEET: StudySheetContent = {
  title: "Cellular Respiration & ATP Yield",
  subject: "Biology",
  estimated_read_minutes: 5,
  sections: [
    {
      id: "sec_1",
      heading: "1. The 3 Stages of Aerobic Respiration",
      tag: "Process",
      svg_diagram: `<svg viewBox="0 0 360 220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three stages of aerobic cellular respiration">
  <rect x="8" y="8" width="344" height="204" rx="12" fill="#fcfaf6" stroke="#dcd5c8" stroke-width="1.5"/>
  <rect x="20" y="34" width="94" height="86" rx="10" fill="#e7efe8" stroke="#6f8f72" stroke-width="1.5"/>
  <text x="67" y="58" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#1f2421">Glycolysis</text>
  <text x="67" y="76" text-anchor="middle" font-family="sans-serif" font-size="10" fill="#5f6761">Cytosol</text>
  <text x="67" y="96" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="700" fill="#4f6b52">+2 ATP net</text>
  <text x="67" y="110" text-anchor="middle" font-family="sans-serif" font-size="9.5" fill="#5f6761">2 Pyruvate</text>
  <line x1="114" y1="77" x2="132" y2="77" stroke="#4f6b52" stroke-width="2"/>
  <polygon points="130,72 138,77 130,82" fill="#4f6b52"/>
  <rect x="138" y="34" width="90" height="86" rx="10" fill="#fff0a6" stroke="#c8b347" stroke-width="1.5"/>
  <text x="183" y="58" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#1f2421">Krebs Cycle</text>
  <text x="183" y="76" text-anchor="middle" font-family="sans-serif" font-size="10" fill="#5f6761">Matrix</text>
  <text x="183" y="96" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="700" fill="#4f4200">+2 ATP</text>
  <text x="183" y="110" text-anchor="middle" font-family="sans-serif" font-size="9.5" fill="#5f6761">NADH &amp; FADH2</text>
  <line x1="228" y1="77" x2="246" y2="77" stroke="#4f6b52" stroke-width="2"/>
  <polygon points="244,72 252,77 244,82" fill="#4f6b52"/>
  <rect x="252" y="34" width="88" height="86" rx="10" fill="#fff2ef" stroke="#d96b52" stroke-width="1.5"/>
  <text x="296" y="58" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#1f2421">ETC</text>
  <text x="296" y="76" text-anchor="middle" font-family="sans-serif" font-size="10" fill="#5f6761">Inner Memb.</text>
  <text x="296" y="96" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="700" fill="#b93e24">+28-34 ATP</text>
  <text x="296" y="110" text-anchor="middle" font-family="sans-serif" font-size="9.5" fill="#5f6761">O2 -&gt; H2O</text>
  <rect x="20" y="140" width="320" height="54" rx="10" fill="#f4f1ea" stroke="#dcd5c8" stroke-width="1"/>
  <text x="180" y="162" text-anchor="middle" font-family="monospace" font-size="10.5" font-weight="700" fill="#1f2421">C6H12O6 + 6 O2 -&gt; 6 CO2 + 6 H2O + ~32-38 ATP</text>
  <text x="180" y="180" text-anchor="middle" font-family="sans-serif" font-size="10" fill="#5f6761">Only Glycolysis happens in the cytosol and requires no oxygen.</text>
</svg>`,
      diagram_caption:
        "Energy carriers (NADH, FADH2) feed electrons from the cytosol and matrix to the inner mitochondrial membrane.",
      summary_bullets: [
        "Glycolysis splits 6-carbon glucose into two 3-carbon pyruvate molecules in the cytosol.",
        "Krebs cycle oxidizes acetyl-CoA in the mitochondrial matrix, releasing CO2 and loading NADH.",
        "Electron Transport Chain uses an H+ gradient and oxygen to synthesize most ATP.",
      ],
      key_terms: [
        {
          term: "Oxidative Phosphorylation",
          definition:
            "ATP synthesis driven by electron flow to oxygen and chemiosmosis across the inner membrane.",
        },
        {
          term: "Substrate-Level Phosphorylation",
          definition:
            "Direct enzyme-mediated transfer of a phosphate group to ADP during glycolysis and Krebs.",
        },
      ],
      formulas_or_rules: [
        "Net Glycolysis = 2 Pyruvate + 2 ATP (net) + 2 NADH",
        "Final Electron Acceptor = O2 (forms H2O)",
      ],
      exam_trap:
        "Glycolysis produces 4 gross ATP, but consumes 2 ATP in the investment phase — always report 2 net ATP.",
      audio_script:
        "Aerobic respiration runs in three linked stages. Glycolysis splits glucose in the cytosol for two net ATP without oxygen. The Krebs cycle loads electron carriers in the matrix, and the electron transport chain uses oxygen to generate the vast majority of cellular ATP.",
    },
    {
      id: "sec_2",
      heading: "2. Fermentation When Oxygen Is Absent",
      tag: "Core Concept",
      svg_diagram: null,
      diagram_caption: null,
      summary_bullets: [
        "Without oxygen, the Electron Transport Chain backs up and stops regenerating NAD+.",
        "Fermentation oxidizes NADH back to NAD+ so glycolysis can keep producing 2 net ATP.",
      ],
      key_terms: [
        {
          term: "NAD+ Regeneration",
          definition:
            "Recycling NADH into NAD+ is the core purpose of fermentation, not making extra ATP directly.",
        },
      ],
      formulas_or_rules: [
        "Lactic Acid Fermentation: Pyruvate + NADH -> Lactate + NAD+",
      ],
      exam_trap:
        "Fermentation itself creates zero ATP — it merely unlocks glycolysis to keep making 2 ATP per glucose.",
      audio_script:
        "When oxygen runs out, the electron transport chain stalls. Fermentation exists solely to recycle NADH back into NAD plus so glycolysis can keep generating two ATP per glucose.",
    },
  ],
  quiz: [
    {
      id: "q_1",
      section_id: "sec_1",
      question: "Where does glycolysis take place, and what is its net ATP yield per glucose?",
      options: [
        "Mitochondrial matrix; 4 net ATP",
        "Cytosol; 2 net ATP",
        "Inner mitochondrial membrane; 32 net ATP",
        "Cytosol; 38 net ATP",
      ],
      correct_index: 1,
      explanation:
        "Glycolysis happens in the cytosol and yields 4 gross ATP minus 2 invested ATP = 2 net ATP.",
    },
    {
      id: "q_2",
      section_id: "sec_2",
      question: "What is the primary biochemical purpose of lactic acid fermentation?",
      options: [
        "Generate 30 additional ATP in the matrix",
        "Supply oxygen directly to pyruvate",
        "Regenerate NAD+ so glycolysis can continue",
        "Convert CO2 back into glucose",
      ],
      correct_index: 2,
      explanation:
        "Fermentation produces zero ATP on its own; it oxidizes NADH back into NAD+ so glycolysis does not stall.",
    },
  ],
};
