import type { Metadata } from "next";
import { FormularioCadastro } from "@/components/conta/formularios";
import { MolduraConta } from "@/components/conta/moldura";

export const metadata: Metadata = { title: "Criar conta" };

export default function CadastroPage() {
  return (
    <MolduraConta titulo="Criar conta" descricao="Com a conta criada, você pode ser convidado para organizações e projetos.">
      <FormularioCadastro />
    </MolduraConta>
  );
}
