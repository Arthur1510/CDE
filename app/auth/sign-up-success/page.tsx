import type { Metadata } from "next";
import { LinkConta } from "@/components/conta/formulario";
import { MolduraConta } from "@/components/conta/moldura";

export const metadata: Metadata = { title: "Confirme seu e-mail" };

export default function CadastroConcluidoPage() {
  return (
    <MolduraConta
      titulo="Confirme seu e-mail"
      descricao="Sua conta foi criada. Abra a mensagem que enviamos e clique no link para poder entrar."
    >
      <LinkConta href="/auth/login">Voltar para o login</LinkConta>
    </MolduraConta>
  );
}
