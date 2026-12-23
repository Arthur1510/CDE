import type { Metadata } from "next";
import { FormularioRecuperarSenha } from "@/components/conta/formularios";
import { MolduraConta } from "@/components/conta/moldura";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function RecuperarSenhaPage() {
  return (
    <MolduraConta titulo="Recuperar senha" descricao="Informe seu e-mail e enviaremos um link para criar outra senha.">
      <FormularioRecuperarSenha />
    </MolduraConta>
  );
}
