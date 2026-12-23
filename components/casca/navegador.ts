"use client";

// Informações que só existem no navegador, lidas com useSyncExternalStore:
// no servidor valem sempre false, então o HTML do servidor e a primeira
// renderização do cliente coincidem (sem erro de hidratação).

import { useCallback, useSyncExternalStore } from "react";

const semAssinatura = () => () => {};

/**
 * true depois da hidratação. Os componentes Modus só são desenhados a partir
 * daí: o navegador os transforma por conta própria e o React estranharia
 * encontrar um HTML diferente do que o servidor mandou.
 */
export const useMontado = () =>
  useSyncExternalStore(
    semAssinatura,
    () => true,
    () => false,
  );

export function useLarguraMinima(px: number): boolean {
  const assinar = useCallback(
    (avisar: () => void) => {
      const consulta = window.matchMedia(`(min-width: ${px}px)`);
      consulta.addEventListener("change", avisar);
      return () => consulta.removeEventListener("change", avisar);
    },
    [px],
  );
  return useSyncExternalStore(
    assinar,
    () => window.matchMedia(`(min-width: ${px}px)`).matches,
    () => false,
  );
}
