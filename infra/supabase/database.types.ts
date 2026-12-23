// Tipos do banco. Este é o formato gerado pelo comando:
//   npx supabase gen types typescript --project-id <ref> > infra/supabase/database.types.ts
// Por enquanto é escrito à mão; quando configurarmos a CLI, passa a ser gerado.
// Só a infraestrutura importa este arquivo: o domínio tem os próprios tipos.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Fk<Nome extends string, Coluna extends string, Tabela extends string> = {
  foreignKeyName: Nome;
  columns: [Coluna];
  isOneToOne: false;
  referencedRelation: Tabela;
  referencedColumns: ["id"] | ["key"];
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; email: string; full_name: string | null; created_at: string };
        Insert: { id: string; email: string; full_name?: string | null; created_at?: string };
        Update: { full_name?: string | null };
        Relationships: [];
      };
      organizations: {
        Row: {
          id: string;
          name: string;
          created_by: string;
          created_at: string;
          suspended_at: string | null;
          brand_name: string | null;
          brand_color: string | null;
          brand_logo_path: string | null;
          brand_logo_type: string | null;
        };
        // só pela função create_organization (migration 0005)
        Insert: Record<string, never>;
        Update: {
          name?: string;
          brand_name?: string | null;
          brand_color?: string | null;
          brand_logo_path?: string | null;
          brand_logo_type?: string | null;
        };
        Relationships: [Fk<"organizations_created_by_fkey", "created_by", "profiles">];
      };
      organization_invitations: {
        Row: {
          id: string;
          organization_id: string;
          email: string;
          role: Database["public"]["Enums"]["org_role"];
          created_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [Fk<"organization_invitations_organization_id_fkey", "organization_id", "organizations">];
      };
      organization_members: {
        Row: {
          organization_id: string;
          user_id: string;
          role: Database["public"]["Enums"]["org_role"];
          added_at: string;
        };
        Insert: {
          organization_id: string;
          user_id: string;
          role?: Database["public"]["Enums"]["org_role"];
          added_at?: string;
        };
        Update: { role?: Database["public"]["Enums"]["org_role"] };
        Relationships: [
          Fk<"organization_members_organization_id_fkey", "organization_id", "organizations">,
          Fk<"organization_members_user_id_fkey", "user_id", "profiles">,
        ];
      };
      permissions: {
        Row: { key: string; grupo: string; description: string; sort_order: number };
        Insert: { key: string; grupo: string; description: string; sort_order: number };
        Update: Record<string, never>;
        Relationships: [];
      };
      roles: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          description: string | null;
          system_key: "administrador" | "editor" | "leitor" | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          name: string;
          description?: string | null;
          created_at?: string;
        };
        Update: { name?: string; description?: string | null };
        Relationships: [Fk<"roles_organization_id_fkey", "organization_id", "organizations">];
      };
      role_permissions: {
        Row: { role_id: string; permission: string };
        Insert: { role_id: string; permission: string };
        Update: Record<string, never>;
        Relationships: [
          Fk<"role_permissions_role_id_fkey", "role_id", "roles">,
          Fk<"role_permissions_permission_fkey", "permission", "permissions">,
        ];
      };
      projects: {
        Row: {
          id: string;
          organization_id: string;
          code: string;
          name: string;
          description: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          code: string;
          name: string;
          description?: string | null;
          created_by?: string;
          created_at?: string;
        };
        Update: { code?: string; name?: string; description?: string | null };
        Relationships: [
          Fk<"projects_organization_id_fkey", "organization_id", "organizations">,
          Fk<"projects_created_by_fkey", "created_by", "profiles">,
        ];
      };
      project_members: {
        Row: { project_id: string; user_id: string; role_id: string; added_at: string };
        Insert: { project_id: string; user_id: string; role_id: string; added_at?: string };
        Update: { role_id?: string };
        Relationships: [
          Fk<"project_members_project_id_fkey", "project_id", "projects">,
          Fk<"project_members_user_id_fkey", "user_id", "profiles">,
          Fk<"project_members_role_id_fkey", "role_id", "roles">,
        ];
      };
      project_teams: {
        Row: { id: string; project_id: string; code: string; name: string; created_at: string };
        Insert: { id?: string; project_id: string; code: string; name: string; created_at?: string };
        Update: { name?: string };
        Relationships: [Fk<"project_teams_project_id_fkey", "project_id", "projects">];
      };
      team_members: {
        Row: { team_id: string; project_id: string; user_id: string; added_at: string };
        Insert: { team_id: string; project_id: string; user_id: string; added_at?: string };
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_project_id_fkey";
            columns: ["team_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_teams";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "team_members_project_id_user_id_fkey";
            columns: ["project_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "project_members";
            referencedColumns: ["project_id", "user_id"];
          },
          Fk<"team_members_user_id_fkey", "user_id", "profiles">,
        ];
      };
      folders: {
        Row: { id: string; project_id: string; parent_id: string | null; name: string; created_at: string };
        Insert: { id?: string; project_id: string; parent_id?: string | null; name: string; created_at?: string };
        Update: { name?: string };
        Relationships: [Fk<"folders_project_id_fkey", "project_id", "projects">];
      };
      documents: {
        Row: {
          id: string;
          project_id: string;
          folder_id: string | null;
          team_id: string;
          name: string;
          state: Database["public"]["Enums"]["document_state"];
          created_at: string;
        };
        Insert: never; // só pela função create_document
        Update: never; // só pela função advance_document_state
        Relationships: [Fk<"documents_project_id_fkey", "project_id", "projects">];
      };
      document_revisions: {
        Row: {
          id: string;
          document_id: string;
          number: number;
          file_name: string;
          mime_type: string;
          size_bytes: number; // do arquivo original
          compressed: boolean;
          stored_bytes: number | null; // null nas revisões anteriores à 0006
          storage_path: string;
          uploaded_by: string;
          uploaded_at: string;
        };
        Insert: {
          document_id: string;
          number?: number; // o banco define
          file_name: string;
          mime_type: string;
          size_bytes: number;
          compressed?: boolean;
          stored_bytes?: number | null;
          storage_path: string;
          uploaded_by?: string; // o banco define
        };
        Update: never;
        Relationships: [
          Fk<"document_revisions_document_id_fkey", "document_id", "documents">,
          Fk<"document_revisions_uploaded_by_fkey", "uploaded_by", "profiles">,
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      add_member_by_email: {
        Args: { p_project: string; p_email: string; p_role: string };
        Returns: undefined;
      };
      add_org_member_by_email: {
        Args: { p_org: string; p_email: string; p_role: Database["public"]["Enums"]["org_role"] };
        Returns: string;
      };
      is_platform_admin: { Args: Record<string, never>; Returns: boolean };
      list_platform_organizations: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          name: string;
          created_at: string;
          suspended_at: string | null;
          member_count: number;
          admin_emails: string[];
          invited_admin_emails: string[];
        }[];
      };
      create_organization: { Args: { p_name: string; p_admin_email: string }; Returns: string };
      set_first_org_admin: { Args: { p_org: string; p_email: string }; Returns: undefined };
      set_organization_suspended: { Args: { p_org: string; p_suspended: boolean }; Returns: undefined };
      save_role: {
        Args: {
          p_org: string;
          p_role: string | null;
          p_name: string;
          p_description: string;
          p_permissions: string[];
        };
        Returns: string;
      };
      has_permission: { Args: { p_project: string; p_permission: string }; Returns: boolean };
      is_project_member: { Args: { p_project: string }; Returns: boolean };
      is_team_member: { Args: { p_team: string }; Returns: boolean };
      is_org_member: { Args: { p_org: string }; Returns: boolean };
      is_org_admin: { Args: { p_org: string }; Returns: boolean };
      create_document: {
        Args: {
          p_project: string;
          p_folder: string | null;
          p_team: string;
          p_name: string;
          p_file_name: string;
          p_mime_type: string;
          p_size: number;
          p_storage_path: string;
          p_compressed?: boolean;
          p_stored_size?: number | null;
        };
        Returns: string;
      };
      advance_document_state: {
        Args: { p_document: string; p_state: Database["public"]["Enums"]["document_state"] };
        Returns: undefined;
      };
    };
    Enums: {
      org_role: "admin" | "membro" | "convidado";
      document_state: "wip" | "compartilhado" | "publicado";
    };
    CompositeTypes: Record<never, never>;
  };
};
