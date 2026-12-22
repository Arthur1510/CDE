"use server";

// Ações do modo mock: escolher quem está "logado" e restaurar os dados.

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import {
  COOKIE_USUARIO_MOCK,
  modoMock,
  restaurarBancoMock,
  usuarioMock,
} from "@/infra/memoria/mock";

function exigirModoMock() {
  if (!modoMock) notFound();
}

export async function entrarComoAction(usuarioId: string) {
  exigirModoMock();
  if (!usuarioMock(usuarioId)) notFound();
  (await cookies()).set(COOKIE_USUARIO_MOCK, usuarioId, { httpOnly: true, sameSite: "lax", path: "/" });
  redirect("/organizacoes");
}

export async function sairMockAction() {
  exigirModoMock();
  (await cookies()).delete(COOKIE_USUARIO_MOCK);
  redirect("/mock");
}

export async function restaurarDadosMockAction() {
  exigirModoMock();
  restaurarBancoMock();
  revalidatePath("/", "layout");
}
