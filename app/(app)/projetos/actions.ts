"use server";

// Server Actions: funções que rodam no SERVIDOR mas podem ser chamadas
// por formulários. O Supabase recebe a requisição com a sessão do usuário,
// então o RLS do banco decide o que ele pode ou não fazer.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { campo, type EstadoForm } from "@/lib/form";
import type { ProjectRole } from "@/lib/supabase/database.types";

const PAPEIS: ProjectRole[] = ["admin", "editor", "leitor"];

export async function criarProjeto(
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  const code = campo(formData, "code").toUpperCase();
  const name = campo(formData, "name");
  const description = campo(formData, "description") || null;

  if (!/^[A-Z0-9]{2,10}$/.test(code)) {
    return { erro: "O código deve ter de 2 a 10 letras ou números (ex.: EDF01)." };
  }
  if (!name) return { erro: "Informe o nome do projeto." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .insert({ code, name, description })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { erro: `Já existe um projeto com o código ${code}.` };
    return { erro: error.message };
  }

  revalidatePath("/projetos");
  redirect(`/projetos/${data.id}`);
}

export async function adicionarMembro(
  projectId: string,
  _estado: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  const email = campo(formData, "email");
  const role = campo(formData, "role") as ProjectRole;
  if (!email) return { erro: "Informe o e-mail." };
  if (!PAPEIS.includes(role)) return { erro: "Papel inválido." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_member_by_email", {
    p_project: projectId,
    p_email: email,
    p_role: role,
  });
  if (error) return { erro: error.message };

  revalidatePath(`/projetos/${projectId}`);
  return { erro: null };
}

export async function removerMembro(
  projectId: string,
  userId: string,
): Promise<EstadoForm> {
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("project_members")
    .delete({ count: "exact" })
    .eq("project_id", projectId)
    .eq("user_id", userId);

  if (error) return { erro: error.message };
  // RLS não dá erro quando bloqueia um delete: simplesmente apaga 0 linhas
  if (count === 0) return { erro: "Você não tem permissão para remover este membro." };

  revalidatePath(`/projetos/${projectId}`);
  return { erro: null };
}
