"use client";

import { useEffect } from "react";

/**
 * Leva a página até o #trecho do endereço. O navegador faria isso sozinho, mas
 * só na chegada, quando o conteúdo (dentro do Suspense) ainda está carregando.
 * Coloque no fim do conteúdo que carrega depois.
 */
export function RolarParaAncora() {
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, []);
  return null;
}
