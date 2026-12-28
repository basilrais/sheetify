export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      generation_events: {
        Row: {
          created_at: string;
          error_message: string | null;
          id: number;
          model: string;
          request_id: string;
          sheet_id: string | null;
          source_mime_type: string | null;
          source_size_bytes: number | null;
          status: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          error_message?: string | null;
          id?: never;
          model: string;
          request_id?: string;
          sheet_id?: string | null;
          source_mime_type?: string | null;
          source_size_bytes?: number | null;
          status: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          error_message?: string | null;
          id?: never;
          model?: string;
          request_id?: string;
          sheet_id?: string | null;
          source_mime_type?: string | null;
          source_size_bytes?: number | null;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "generation_events_sheet_id_fkey";
            columns: ["sheet_id"];
            isOneToOne: false;
            referencedRelation: "study_sheets";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string | null;
          full_name: string | null;
          id: string;
          monthly_limit: number;
          plan_tier: string;
          study_focus: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id: string;
          monthly_limit?: number;
          plan_tier?: string;
          study_focus?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id?: string;
          monthly_limit?: number;
          plan_tier?: string;
          study_focus?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      study_sheets: {
        Row: {
          best_quiz_score: number | null;
          created_at: string;
          estimated_read_minutes: number;
          id: string;
          is_favorite: boolean;
          last_quiz_score: number | null;
          last_quiz_total: number | null;
          mastered_section_ids: string[];
          quiz: NonNullable<Json>;
          quiz_answers: NonNullable<Json>;
          sections: NonNullable<Json>;
          source_filename: string | null;
          source_mime_type: string | null;
          source_size_bytes: number | null;
          subject: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          best_quiz_score?: number | null;
          created_at?: string;
          estimated_read_minutes?: number;
          id?: string;
          is_favorite?: boolean;
          last_quiz_score?: number | null;
          last_quiz_total?: number | null;
          mastered_section_ids?: string[];
          quiz: NonNullable<Json>;
          quiz_answers?: NonNullable<Json>;
          sections: NonNullable<Json>;
          source_filename?: string | null;
          source_mime_type?: string | null;
          source_size_bytes?: number | null;
          subject: string;
          title: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          best_quiz_score?: number | null;
          created_at?: string;
          estimated_read_minutes?: number;
          id?: string;
          is_favorite?: boolean;
          last_quiz_score?: number | null;
          last_quiz_total?: number | null;
          mastered_section_ids?: string[];
          quiz?: NonNullable<Json>;
          quiz_answers?: NonNullable<Json>;
          sections?: NonNullable<Json>;
          source_filename?: string | null;
          source_mime_type?: string | null;
          source_size_bytes?: number | null;
          subject?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      waitlist: {
        Row: {
          id: string;
          email: string;
          used_free_sheet: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          used_free_sheet?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          used_free_sheet?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_monthly_usage: { Args: Record<PropertyKey, never>; Returns: Json };
      reserve_generation_slot: {
        Args: {
          p_model: string;
          p_request_id: string;
          p_source_mime_type?: string;
          p_source_size_bytes?: number;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
