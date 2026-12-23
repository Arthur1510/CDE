import type { Metadata } from "next";
import { LinkConta } from "@/components/conta/formulario";
import { MolduraConta } from "@/components/conta/moldura";

export const metadata: Metadata = { title: "Link inválido" };

// Quem chega aqui veio de app/auth/confirm: o link do e-mail não valeu.
export default function ErroDeContaPage() {
  return (
    <MolduraConta
      titulo="Link inválido"
      descricao="O link do e-mail expirou ou já foi usado. Entre com sua senha ou peça um link novo."
    >
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <LinkConta href="/auth/login">Entrar</LinkConta>
        <LinkConta href="/auth/forgot-password">Recuperar senha</LinkConta>
      </div>
    </MolduraConta>
  );
}
