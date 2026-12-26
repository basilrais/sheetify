export interface KeyTerm {
  term: string;
  definition: string;
}

export interface StudySection {
  id: string;
  heading: string;
  tag: string;
  svg_diagram: string | null;
  diagram_caption: string | null;
  summary_bullets: string[];
  key_terms: KeyTerm[];
  formulas_or_rules: string[];
  exam_trap: string | null;
  audio_script: string;
}

export interface QuizQuestion {
  id: string;
  section_id: string;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

export interface StudySheetContent {
  title: string;
  subject: string;
  estimated_read_minutes: number;
  sections: StudySection[];
  quiz: QuizQuestion[];
}

export interface StudySheetRecord {
  id: string;
  user_id: string;
  title: string;
  subject: string;
  estimated_read_minutes: number;
  source_filename: string | null;
  source_mime_type: string | null;
  source_size_bytes: number | null;
  sections: StudySection[];
  quiz: QuizQuestion[];
  mastered_section_ids: string[];
  quiz_answers: Record<string, number>;
  best_quiz_score: number | null;
  last_quiz_score: number | null;
  last_quiz_total: number | null;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
}

export interface UsageSummary {
  plan_tier: "free" | "pro";
  used: number;
  limit: number;
  resets_at?: string;
}

export interface ProfileRecord {
  id: string;
  email: string | null;
  full_name: string | null;
  study_focus: string | null;
  plan_tier: "free" | "pro";
  monthly_limit: number;
  created_at: string;
  updated_at: string;
}
