"use client";

// A casca fica no layout de fora e não sabe em que organização ou projeto a
// pessoa está. Os layouts de dentro (organizacoes/[id] e projetos/[id])
// descobrem isso no servidor e avisam a casca com <DefinirContexto>.

import { createContext, useContext, useEffect, useState } from "react";
import type { ContextoNavegacao } from "@/aplicacao/navegacao/casos-de-uso";

const VAZIO: ContextoNavegacao = { organizacao: null, projeto: null };

const Contexto = createContext<ContextoNavegacao>(VAZIO);
const Definir = createContext<(contexto: ContextoNavegacao) => void>(() => {});

export function ProvedorDeContexto({ children }: { children: React.ReactNode }) {
  const [contexto, definir] = useState(VAZIO);
  return (
    <Definir.Provider value={definir}>
      <Contexto.Provider value={contexto}>{children}</Contexto.Provider>
    </Definir.Provider>
  );
}

export const useContextoNavegacao = () => useContext(Contexto);

/** Não desenha nada: informa a casca ao entrar e limpa ao sair. */
export function DefinirContexto({ contexto }: { contexto: ContextoNavegacao }) {
  const definir = useContext(Definir);
  useEffect(() => {
    definir(contexto);
    return () => definir(VAZIO);
  }, [definir, contexto]);
  return null;
}
