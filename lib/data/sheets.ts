import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type {
  ProfileRecord,
  QuizQuestion,
  StudySection,
  StudySheetRecord,
  UsageSummary,
} from "@/types/study-sheet";
import type { Database } from "@/types/database";

type StudySheetRow = Database["public"]["Tables"]["study_sheets"]["Row"];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function mapStudySheetRow(row: StudySheetRow): StudySheetRecord {
  return {
    id: row.id,
    user_id: row.user_id,
    title: row.title,
    subject: row.subject,
    estimated_read_minutes: row.estimated_read_minutes,
    source_filename: row.source_filename,
    source_mime_type: row.source_mime_type,
    source_size_bytes: row.source_size_bytes,
    sections: Array.isArray(row.sections) ? (row.sections as unknown as StudySection[]) : [],
    quiz: Array.isArray(row.quiz) ? (row.quiz as unknown as QuizQuestion[]) : [],
    mastered_section_ids: row.mastered_section_ids ?? [],
    quiz_answers:
      row.quiz_answers && typeof row.quiz_answers === "object" && !Array.isArray(row.quiz_answers)
        ? (row.quiz_answers as Record<string, number>)
        : {},
    best_quiz_score: row.best_quiz_score,
    last_quiz_score: row.last_quiz_score,
    last_quiz_total: row.last_quiz_total,
    is_favorite: row.is_favorite,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export const getAuthenticatedContext = cache(async (): Promise<{
  user: { id: string; email: string | null };
  profile: ProfileRecord | null;
  usage: UsageSummary;
} | null> => {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const [{ data: profileData }, { data: usageData }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.rpc("get_monthly_usage"),
  ]);

  const rawUsage = (usageData ?? {}) as Partial<UsageSummary>;
  const usage: UsageSummary = {
    plan_tier: rawUsage.plan_tier === "pro" ? "pro" : "free",
    used: typeof rawUsage.used === "number" ? rawUsage.used : 0,
    limit: typeof rawUsage.limit === "number" ? rawUsage.limit : 10,
    resets_at: typeof rawUsage.resets_at === "string" ? rawUsage.resets_at : undefined,
  };

  const profile: ProfileRecord | null = profileData
    ? {
        id: profileData.id,
        email: profileData.email ?? user.email ?? null,
        full_name: profileData.full_name,
        study_focus: profileData.study_focus,
        plan_tier: profileData.plan_tier === "pro" ? "pro" : "free",
        monthly_limit: profileData.monthly_limit,
        created_at: profileData.created_at,
        updated_at: profileData.updated_at,
      }
    : null;

  return {
    user: { id: user.id, email: user.email ?? null },
    profile,
    usage,
  };
});

export async function listUserStudySheets(): Promise<StudySheetRecord[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_sheets")
    .select("*")
    .order("is_favorite", { ascending: false })
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data.map(mapStudySheetRow);
}

export async function getUserStudySheet(id: string): Promise<StudySheetRecord | null> {
  if (!UUID_RE.test(id)) {
    return null;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_sheets")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return mapStudySheetRow(data);
}
