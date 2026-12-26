import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getUserStudySheet, mapStudySheetRow } from "@/lib/data/sheets";
import type { Database, Json } from "@/types/database";

const PatchSheetSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  subject: z.string().trim().min(1).max(120).optional(),
  is_favorite: z.boolean().optional(),
  mastered_section_ids: z.array(z.string().trim().min(1).max(64)).max(20).optional(),
  quiz_answers: z.record(z.string().trim().min(1).max(64), z.number().int().min(0).max(10)).optional(),
  last_quiz_score: z.number().int().min(0).max(100).optional(),
  last_quiz_total: z.number().int().min(1).max(100).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const sheet = await getUserStudySheet(id);
  if (!sheet) {
    return NextResponse.json({ error: "Study sheet not found" }, { status: 404 });
  }

  return NextResponse.json({ sheet });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await getUserStudySheet(id);
  if (!existing) {
    return NextResponse.json({ error: "Study sheet not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = PatchSheetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const updates: Database["public"]["Tables"]["study_sheets"]["Update"] = {};
  const validSectionIds = new Set(existing.sections.map((s) => s.id));
  const validQuizIds = new Set(existing.quiz.map((q) => q.id));

  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.subject !== undefined) updates.subject = parsed.data.subject;
  if (parsed.data.is_favorite !== undefined) updates.is_favorite = parsed.data.is_favorite;

  if (parsed.data.mastered_section_ids !== undefined) {
    updates.mastered_section_ids = Array.from(
      new Set(parsed.data.mastered_section_ids.filter((secId) => validSectionIds.has(secId)))
    );
  }

  if (parsed.data.quiz_answers !== undefined) {
    const filteredAnswers: Record<string, number> = {};
    for (const [qId, choice] of Object.entries(parsed.data.quiz_answers)) {
      if (validQuizIds.has(qId)) {
        filteredAnswers[qId] = choice;
      }
    }
    updates.quiz_answers = filteredAnswers as NonNullable<Json>;
  }

  if (parsed.data.last_quiz_score !== undefined && parsed.data.last_quiz_total !== undefined) {
    const clampedScore = Math.min(parsed.data.last_quiz_score, parsed.data.last_quiz_total);
    updates.last_quiz_score = clampedScore;
    updates.last_quiz_total = parsed.data.last_quiz_total;
    const pct = Math.round((clampedScore / parsed.data.last_quiz_total) * 100);
    updates.best_quiz_score =
      existing.best_quiz_score !== null ? Math.max(existing.best_quiz_score, pct) : pct;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ sheet: existing });
  }

  const { data: updated, error } = await supabase
    .from("study_sheets")
    .update(updates)
    .eq("id", existing.id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: "Failed to update study sheet" }, { status: 500 });
  }

  return NextResponse.json({ sheet: mapStudySheetRow(updated) });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await getUserStudySheet(id);
  if (!existing) {
    return NextResponse.json({ error: "Study sheet not found" }, { status: 404 });
  }

  const { error } = await supabase.from("study_sheets").delete().eq("id", existing.id);
  if (error) {
    return NextResponse.json({ error: "Failed to delete study sheet" }, { status: 500 });
  }

  return NextResponse.json({ deleted: true, id: existing.id });
}
