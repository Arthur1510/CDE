import type { Metadata } from "next";
import { FormularioEntrar } from "@/components/conta/formularios";
import { MolduraConta } from "@/components/conta/moldura";

export const metadata: Metadata = { title: "Entrar" };

export default function EntrarPage() {
  return (
    <MolduraConta titulo="Entrar" descricao="Use seu e-mail e sua senha.">
      <FormularioEntrar />
    </MolduraConta>
  );
}
