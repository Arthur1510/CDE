import type { Metadata } from "next";
import { FormularioCadastro } from "@/components/conta/formularios";
import { MolduraConta } from "@/components/conta/moldura";

export const metadata: Metadata = { title: "Criar conta" };

export default function CadastroPage() {
  return (
    <MolduraConta titulo="Criar conta" descricao="O cadastro é só para convidados. Use o e-mail que recebeu o convite.">
      <FormularioCadastro />
    </MolduraConta>
  );
}
