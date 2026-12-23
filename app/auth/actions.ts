"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_USUARIO_MOCK, modoMock } from "@/infra/memoria/config";
import { createClient } from "@/infra/supabase/server";

/** Encerra a sessão: no modo mock, esquece o usuário escolhido em /mock. */
export async function sairAction() {
  if (modoMock) {
    (await cookies()).delete(COOKIE_USUARIO_MOCK);
    redirect("/mock");
  }
  await (await createClient()).auth.signOut();
  redirect("/auth/login");
}
