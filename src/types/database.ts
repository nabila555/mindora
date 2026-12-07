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
        ComputedFields: never;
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
        ComputedFields: never;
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
        Relationships: [
          {
            foreignKeyName: "graph_positions_note_id_user_id_fkey";
            columns: ["note_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "notes";
            referencedColumns: ["id", "user_id"];
          },
        ];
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
        ComputedFields: never;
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
        Relationships: [
          {
            foreignKeyName: "note_links_source_note_id_user_id_fkey";
            columns: ["source_note_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "notes";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "note_links_target_note_id_user_id_fkey";
            columns: ["target_note_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "notes";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      note_tags: {
        Row: {
          created_at: string;
          note_id: string;
          tag_id: string;
          user_id: string;
        };
        ComputedFields: never;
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
        Relationships: [
          {
            foreignKeyName: "note_tags_note_id_user_id_fkey";
            columns: ["note_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "notes";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "note_tags_tag_id_user_id_fkey";
            columns: ["tag_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "tags";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "note_tags_tag_id_user_id_fkey";
            columns: ["tag_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "tags_with_counts";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      note_views: {
        Row: {
          note_id: string;
          user_id: string;
          viewed_at: string;
        };
        ComputedFields: never;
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
        Relationships: [
          {
            foreignKeyName: "note_views_note_id_user_id_fkey";
            columns: ["note_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "notes";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      notes: {
        Row: {
          archived_at: string | null;
          collection_id: string | null;
          content: NonNullable<Json>;
          content_text: string;
          created_at: string;
          deleted_at: string | null;
          excerpt: string | null;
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
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          collection_id?: string | null;
          content?: NonNullable<Json>;
          content_text?: string;
          created_at?: string;
          deleted_at?: string | null;
          excerpt?: never;
          id?: string;
          is_pinned?: boolean;
          journal_date?: string | null;
          kind?: Database["public"]["Enums"]["note_kind"];
          search_vector?: never;
          title?: string;
          updated_at?: string;
          url?: string | null;
          url_meta?: Json | null;
          user_id?: string;
        };
        Update: {
          archived_at?: string | null;
          collection_id?: string | null;
          content?: NonNullable<Json>;
          content_text?: string;
          created_at?: string;
          deleted_at?: string | null;
          excerpt?: never;
          id?: string;
          is_pinned?: boolean;
          journal_date?: string | null;
          kind?: Database["public"]["Enums"]["note_kind"];
          search_vector?: never;
          title?: string;
          updated_at?: string;
          url?: string | null;
          url_meta?: Json | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notes_collection_same_owner";
            columns: ["collection_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "collections";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "notes_collection_same_owner";
            columns: ["collection_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "collections_with_counts";
            referencedColumns: ["id", "user_id"];
          },
        ];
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
        ComputedFields: never;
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
        ComputedFields: never;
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
      collections_with_counts: {
        Row: {
          color: string | null;
          created_at: string;
          description: string | null;
          icon: string | null;
          id: string;
          name: string;
          note_count: number | null;
          position: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          color?: string | null;
          created_at?: string | null;
          description?: string | null;
          icon?: string | null;
          id?: string | null;
          name?: string | null;
          note_count?: never;
          position?: number | null;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Update: {
          color?: string | null;
          created_at?: string | null;
          description?: string | null;
          icon?: string | null;
          id?: string | null;
          name?: string | null;
          note_count?: never;
          position?: number | null;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Relationships: [];
      };
      tags_with_counts: {
        Row: {
          color: string | null;
          created_at: string;
          id: string;
          name: string;
          note_count: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          color?: string | null;
          created_at?: string | null;
          id?: string | null;
          name?: string | null;
          note_count?: never;
          user_id?: string | null;
        };
        Update: {
          color?: string | null;
          created_at?: string | null;
          id?: string | null;
          name?: string | null;
          note_count?: never;
          user_id?: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      is_valid_timezone: { Args: { tz: string }; Returns: boolean };
      search_notes: {
        Args: { query: string; result_limit?: number };
        Returns: {
          id: string;
          is_archived: boolean;
          journal_date: string;
          kind: Database["public"]["Enums"]["note_kind"];
          rank: number;
          snippet: string;
          title: string;
          updated_at: string;
          url: string;
          url_meta: Json;
        }[];
      };
      search_query: { Args: { raw: string }; Returns: unknown };
    };
    Enums: {
      note_kind: "note" | "idea" | "bookmark" | "journal";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      note_kind: ["note", "idea", "bookmark", "journal"],
    },
  },
} as const;
