import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { mapStudySheetRow } from "@/lib/data/sheets";
import {
  MAX_UPLOAD_BYTES,
  parseAndSanitizeStudySheet,
} from "@/lib/study-sheet-schema";
import type { Json } from "@/types/database";

const SaveGuestSheetSchema = z.object({
  sheet: z.unknown(),
  source_filename: z.string().trim().max(255).nullable().optional(),
  source_mime_type: z.string().trim().max(100).nullable().optional(),
  source_size_bytes: z.number().int().min(0).max(MAX_UPLOAD_BYTES).nullable().optional(),
  mastered_section_ids: z.array(z.string().trim().min(1).max(64)).max(20).optional(),
  quiz_answers: z
    .record(z.string().trim().min(1).max(64), z.number().int().min(0).max(10))
    .optional(),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Sign in to save study sheets to your dashboard." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const envelope = SaveGuestSheetSchema.safeParse(body);
  if (!envelope.success) {
    return NextResponse.json({ error: "Invalid study sheet payload." }, { status: 400 });
  }

  let sanitizedSheet;
  try {
    sanitizedSheet = parseAndSanitizeStudySheet(envelope.data.sheet);
  } catch {
    return NextResponse.json(
      { error: "Study sheet content failed validation." },
      { status: 400 }
    );
  }

  const validSectionIds = new Set(sanitizedSheet.sections.map((s) => s.id));
  const validQuizIds = new Set(sanitizedSheet.quiz.map((q) => q.id));

  const masteredSectionIds = Array.from(
    new Set(
      (envelope.data.mastered_section_ids ?? []).filter((id) =>
        validSectionIds.has(id)
      )
    )
  );

  const quizAnswers: Record<string, number> = {};
  for (const [qId, choice] of Object.entries(envelope.data.quiz_answers ?? {})) {
    if (validQuizIds.has(qId)) {
      quizAnswers[qId] = choice;
    }
  }

  const totalQuiz = sanitizedSheet.quiz.length;
  const answeredAll = totalQuiz > 0 && Object.keys(quizAnswers).length === totalQuiz;
  const correctCount = sanitizedSheet.quiz.reduce(
    (acc, q) => (quizAnswers[q.id] === q.correct_index ? acc + 1 : acc),
    0
  );
  const pct = answeredAll ? Math.round((correctCount / totalQuiz) * 100) : null;

  const { data: inserted, error: insertError } = await supabase
    .from("study_sheets")
    .insert({
      user_id: user.id,
      title: sanitizedSheet.title,
      subject: sanitizedSheet.subject,
      estimated_read_minutes: sanitizedSheet.estimated_read_minutes,
      source_filename: envelope.data.source_filename ?? null,
      source_mime_type: envelope.data.source_mime_type ?? null,
      source_size_bytes: envelope.data.source_size_bytes ?? null,
      sections: sanitizedSheet.sections as unknown as NonNullable<Json>,
      quiz: sanitizedSheet.quiz as unknown as NonNullable<Json>,
      mastered_section_ids: masteredSectionIds,
      quiz_answers: quizAnswers as NonNullable<Json>,
      last_quiz_score: answeredAll ? correctCount : null,
      last_quiz_total: answeredAll ? totalQuiz : null,
      best_quiz_score: pct,
    })
    .select("*")
    .single();

  if (insertError || !inserted) {
    return NextResponse.json(
      { error: "Failed to save study sheet to your library." },
      { status: 500 }
    );
  }

  return NextResponse.json({ sheet: mapStudySheetRow(inserted) }, { status: 201 });
}
