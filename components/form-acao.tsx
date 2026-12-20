"use client";

import { useActionState } from "react";
import { estadoInicial, type EstadoForm } from "@/lib/form";

type Props = {
  action: (estado: EstadoForm, formData: FormData) => Promise<EstadoForm>;
  children: React.ReactNode;
  className?: string;
};

// Formulário genérico: chama uma Server Action, desabilita os campos
// enquanto envia e mostra a mensagem de erro que a action devolver.
export function FormAcao({ action, children, className }: Props) {
  const [estado, formAction, enviando] = useActionState(action, estadoInicial);

  return (
    <form action={formAction} className={className}>
      <fieldset disabled={enviando} className="contents">
        {children}
      </fieldset>
      {estado.erro && (
        <p className="text-sm text-red-500 basis-full">{estado.erro}</p>
      )}
    </form>
  );
}
