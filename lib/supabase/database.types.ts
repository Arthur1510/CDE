// Tipos do banco. Este é o formato gerado pelo comando:
//   npx supabase gen types typescript --project-id <ref> > lib/supabase/database.types.ts
// Por enquanto foi escrito à mão; quando configurarmos a CLI, ele passa a ser gerado.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; email: string; full_name: string | null; created_at: string };
        Insert: { id: string; email: string; full_name?: string | null; created_at?: string };
        Update: { full_name?: string | null };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          code: string;
          name: string;
          description: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          name: string;
          description?: string | null;
          created_by?: string;
          created_at?: string;
        };
        Update: { code?: string; name?: string; description?: string | null };
        Relationships: [
          {
            foreignKeyName: "projects_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      project_members: {
        Row: {
          project_id: string;
          user_id: string;
          role: Database["public"]["Enums"]["project_role"];
          added_at: string;
        };
        Insert: {
          project_id: string;
          user_id: string;
          role?: Database["public"]["Enums"]["project_role"];
          added_at?: string;
        };
        Update: { role?: Database["public"]["Enums"]["project_role"] };
        Relationships: [
          {
            foreignKeyName: "project_members_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      add_member_by_email: {
        Args: {
          p_project: string;
          p_email: string;
          p_role?: Database["public"]["Enums"]["project_role"];
        };
        Returns: undefined;
      };
      is_member: { Args: { p_project: string }; Returns: boolean };
      can_edit: { Args: { p_project: string }; Returns: boolean };
      is_admin: { Args: { p_project: string }; Returns: boolean };
    };
    Enums: {
      project_role: "admin" | "editor" | "leitor";
    };
    CompositeTypes: Record<never, never>;
  };
};

export type ProjectRole = Database["public"]["Enums"]["project_role"];
