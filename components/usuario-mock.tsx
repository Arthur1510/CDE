import { cookies } from "next/headers";
import Link from "next/link";
import { sairMockAction } from "@/app/mock/actions";
import { COOKIE_USUARIO_MOCK, usuarioMock } from "@/infra/memoria/mock";
import { Button } from "./ui/button";

/** No modo mock, mostra quem está "logado" no lugar do AuthButton do Supabase. */
export async function UsuarioMock() {
  const usuario = usuarioMock((await cookies()).get(COOKIE_USUARIO_MOCK)?.value);

  return (
    <div className="flex items-center gap-3">
      <span className="text-xs font-semibold uppercase rounded bg-amber-100 text-amber-900 px-2 py-0.5">
        mock
      </span>
      <span>{usuario?.nome ?? "ninguém"}</span>
      <Button asChild size="sm" variant="outline">
        <Link href="/mock">Trocar usuário</Link>
      </Button>
      <form action={sairMockAction}>
        <Button type="submit" size="sm" variant="ghost">
          Sair
        </Button>
      </form>
    </div>
  );
}
