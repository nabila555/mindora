// Database types for the `public` schema.
//
// Regenerate with `npm run db:types` (local Supabase) after changing migrations.
// CI regenerates this file from the migrations and fails if the app no longer
// type-checks against the real schema.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      collections: {
        Row: {
          color: string | null;
          created_at: string;
          description: string | null;
          icon: string | null;
          id: string;
          name: string;
          position: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          color?: string | null;
          created_at?: string;
          description?: string | null;
          icon?: string | null;
          id?: string;
          name: string;
          position?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          color?: string | null;
          created_at?: string;
          description?: string | null;
          icon?: string | null;
          id?: string;
          name?: string;
          position?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      graph_positions: {
        Row: {
          note_id: string;
          updated_at: string;
          user_id: string;
          x: number;
          y: number;
        };
        Insert: {
          note_id: string;
          updated_at?: string;
          user_id?: string;
          x: number;
          y: number;
        };
        Update: {
          note_id?: string;
          updated_at?: string;
          user_id?: string;
          x?: number;
          y?: number;
        };
        Relationships: [];
      };
      note_links: {
        Row: {
          created_at: string;
          id: string;
          label: string | null;
          source_note_id: string;
          target_note_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          label?: string | null;
          source_note_id: string;
          target_note_id: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          label?: string | null;
          source_note_id?: string;
          target_note_id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      note_tags: {
        Row: {
          created_at: string;
          note_id: string;
          tag_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          note_id: string;
          tag_id: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          note_id?: string;
          tag_id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      note_views: {
        Row: {
          note_id: string;
          user_id: string;
          viewed_at: string;
        };
        Insert: {
          note_id: string;
          user_id?: string;
          viewed_at?: string;
        };
        Update: {
          note_id?: string;
          user_id?: string;
          viewed_at?: string;
        };
        Relationships: [];
      };
      notes: {
        Row: {
          archived_at: string | null;
          collection_id: string | null;
          content: Json;
          content_text: string;
          created_at: string;
          deleted_at: string | null;
          id: string;
          is_pinned: boolean;
          journal_date: string | null;
          kind: Database["public"]["Enums"]["note_kind"];
          search_vector: unknown;
          title: string;
          updated_at: string;
          url: string | null;
          url_meta: Json | null;
          user_id: string;
        };
        Insert: {
          archived_at?: string | null;
          collection_id?: string | null;
          content?: Json;
          content_text?: string;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          is_pinned?: boolean;
          journal_date?: string | null;
          kind?: Database["public"]["Enums"]["note_kind"];
          title?: string;
          updated_at?: string;
          url?: string | null;
          url_meta?: Json | null;
          user_id?: string;
        };
        Update: {
          archived_at?: string | null;
          collection_id?: string | null;
          content?: Json;
          content_text?: string;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          is_pinned?: boolean;
          journal_date?: string | null;
          kind?: Database["public"]["Enums"]["note_kind"];
          title?: string;
          updated_at?: string;
          url?: string | null;
          url_meta?: Json | null;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          display_name: string;
          id: string;
          timezone: string;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          display_name: string;
          id: string;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tags: {
        Row: {
          color: string | null;
          created_at: string;
          id: string;
          name: string;
          user_id: string;
        };
        Insert: {
          color?: string | null;
          created_at?: string;
          id?: string;
          name: string;
          user_id?: string;
        };
        Update: {
          color?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_valid_timezone: { Args: { tz: string }; Returns: boolean };
    };
    Enums: {
      note_kind: "note" | "idea" | "bookmark" | "journal";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
