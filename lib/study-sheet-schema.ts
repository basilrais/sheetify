import { z } from "zod";
import { sanitizeSvg } from "./sanitize-svg";
import type { StudySheetContent } from "../types/study-sheet";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const EXT_TO_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".heic": "image/heic",
  ".heif": "image/heif",
};

export const STUDY_SHEET_PROMPT = `
You are an expert visual study-sheet designer for any academic subject (sciences, math, humanities, business, medicine, law, languages).
Transform the uploaded PDF, slides, or photo of notes into a crisp, interactive study sheet.

RULES:
1. Break the material into 2 to 5 digestible sections following the logical order of the content.
2. Include a clean inline <svg> diagram inside "svg_diagram" (viewBox="0 0 360 220", readable labels, sage green #6f8f72 / deep sage #4f6b52 / dark ink #1f2421 / warm cream #fcfaf6 / highlight #fff0a6 / coral #d96b52 palette, no scripts or external images) for any concept, cycle, graph, timeline, or structure that helps a visual learner understand faster. Use null if no diagram fits a section.
3. Highlight common exam mistakes in "exam_trap" (or null).
4. Write a short, natural "audio_script" (2-3 sentences, plain text) for Read Aloud.
5. Create 5 to 8 multiple-choice quiz questions strictly from the uploaded file, referencing the corresponding section_id.
6. Return ONLY valid JSON matching this schema:
{
  "title": "Topic Title",
  "subject": "Subject Name",
  "estimated_read_minutes": 6,
  "sections": [
    {
      "id": "sec_1",
      "heading": "Section Title",
      "tag": "Core Concept | Formula | Process | Definition",
      "svg_diagram": "<svg viewBox='0 0 360 220' xmlns='http://www.w3.org/2000/svg'>...</svg>",
      "diagram_caption": "1-sentence caption explaining the visual",
      "summary_bullets": ["concise bullet max 15 words"],
      "key_terms": [{ "term": "Term", "definition": "1-sentence definition" }],
      "formulas_or_rules": ["Formula or rule"],
      "exam_trap": "Common exam mistake or null",
      "audio_script": "Natural spoken summary."
    }
  ],
  "quiz": [
    {
      "id": "q_1",
      "section_id": "sec_1",
      "question": "Question?",
      "options": ["A", "B", "C", "D"],
      "correct_index": 0,
      "explanation": "Why this option is right."
    }
  ]
}`.trim();

const KeyTermSchema = z.object({
  term: z.string().trim().min(1).max(120),
  definition: z.string().trim().min(1).max(500),
});

const RawSectionSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  heading: z.string().trim().min(1).max(180),
  tag: z.string().trim().min(1).max(60).default("Concept"),
  svg_diagram: z.string().nullable().optional(),
  diagram_caption: z.string().trim().max(400).nullable().optional(),
  summary_bullets: z.array(z.string().trim().min(1).max(300)).min(1).max(10),
  key_terms: z.array(KeyTermSchema).max(12).optional().default([]),
  formulas_or_rules: z.array(z.string().trim().min(1).max(400)).max(10).optional().default([]),
  exam_trap: z.string().trim().max(500).nullable().optional(),
  audio_script: z.string().trim().max(1500).optional(),
});

const RawQuizSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  section_id: z.string().trim().min(1).max(64).optional(),
  question: z.string().trim().min(1).max(500),
  options: z.array(z.string().trim().min(1).max(300)).min(2).max(6),
  correct_index: z.number().int().min(0),
  explanation: z.string().trim().max(800).optional().default(""),
});

const RawStudySheetSchema = z.object({
  title: z.string().trim().min(1).max(200),
  subject: z.string().trim().min(1).max(120),
  estimated_read_minutes: z.coerce.number().int().min(1).max(180).default(5),
  sections: z.array(RawSectionSchema).min(1).max(10),
  quiz: z.array(RawQuizSchema).min(1).max(15),
});

export function extractJsonFromModelText(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

export function parseAndSanitizeStudySheet(rawJson: unknown): StudySheetContent {
  const parsed = RawStudySheetSchema.parse(rawJson);

  const sections = parsed.sections.map((sec, index) => {
    const id = sec.id || `sec_${index + 1}`;
    const safeSvg = sanitizeSvg(sec.svg_diagram ?? null);
    const caption =
      safeSvg && sec.diagram_caption && sec.diagram_caption.toLowerCase() !== "null"
        ? sec.diagram_caption
        : null;
    const examTrap =
      sec.exam_trap && sec.exam_trap.toLowerCase() !== "null" ? sec.exam_trap : null;

    return {
      id,
      heading: sec.heading,
      tag: sec.tag || "Concept",
      svg_diagram: safeSvg,
      diagram_caption: caption,
      summary_bullets: sec.summary_bullets,
      key_terms: sec.key_terms ?? [],
      formulas_or_rules: sec.formulas_or_rules ?? [],
      exam_trap: examTrap,
      audio_script: sec.audio_script || `${sec.heading}. ${sec.summary_bullets.join(" ")}`,
    };
  });

  const validSectionIds = new Set(sections.map((s) => s.id));
  const fallbackSectionId = sections[0]?.id ?? "sec_1";

  const quiz = parsed.quiz.map((q, index) => {
    const clampedIndex = Math.min(Math.max(0, q.correct_index), q.options.length - 1);
    return {
      id: q.id || `q_${index + 1}`,
      section_id: q.section_id && validSectionIds.has(q.section_id) ? q.section_id : fallbackSectionId,
      question: q.question,
      options: q.options,
      correct_index: clampedIndex,
      explanation: q.explanation || "Review the corresponding study sheet section for full context.",
    };
  });

  return {
    title: parsed.title,
    subject: parsed.subject,
    estimated_read_minutes: parsed.estimated_read_minutes,
    sections,
    quiz,
  };
}

export function resolveMimeType(fileName: string, reportedType: string): string | null {
  const normalized = reportedType.trim().toLowerCase();
  if (ALLOWED_MIME_TYPES.has(normalized)) {
    return normalized;
  }
  const lowerName = fileName.toLowerCase();
  const dotIdx = lowerName.lastIndexOf(".");
  if (dotIdx !== -1) {
    const ext = lowerName.slice(dotIdx);
    return EXT_TO_MIME[ext] ?? null;
  }
  return null;
}

export function verifyFileMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 4) return false;

  if (mimeType === "application/pdf") {
    // "%PDF"
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
  }
  if (mimeType === "image/png") {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  // HEIC / HEIF ISO Base Media File Format ("ftyp" at offset 4)
  if (mimeType === "image/heic" || mimeType === "image/heif") {
    return (
      bytes.length >= 12 &&
      bytes[4] === 0x66 &&
      bytes[5] === 0x74 &&
      bytes[6] === 0x79 &&
      bytes[7] === 0x70
    );
  }

  return false;
}
