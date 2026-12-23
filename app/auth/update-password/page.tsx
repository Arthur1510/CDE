import type { Metadata } from "next";
import { FormularioNovaSenha } from "@/components/conta/formularios";
import { MolduraConta } from "@/components/conta/moldura";

export const metadata: Metadata = { title: "Nova senha" };

export default function NovaSenhaPage() {
  return (
    <MolduraConta titulo="Nova senha" descricao="Escolha a senha que você vai usar daqui em diante.">
      <FormularioNovaSenha />
    </MolduraConta>
  );
}
