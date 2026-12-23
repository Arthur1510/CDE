"use client";

// Células das tabelas do Modus: são elementos do DOM, não React (é a API dele).

import { defineCustomElement as registrarSelo } from "@trimble-oss/moduswebcomponents/components/modus-wc-badge.js";
import { defineCustomElement as registrarBotao } from "@trimble-oss/moduswebcomponents/components/modus-wc-button.js";
import type { EstadoDocumento } from "@/dominio/documento/documento";

export type CorDoSelo = "default" | "primary" | "success" | "warning" | "danger";

/** A cor de cada estado, igual em todas as telas. */
export const COR_DO_ESTADO: Record<EstadoDocumento, CorDoSelo> = {
  wip: "warning",
  compartilhado: "primary",
  publicado: "success",
};

export function celulaSelo(texto: string, cor: CorDoSelo) {
  // Os componentes usados em JSX se registram sozinhos; estes só existem aqui.
  registrarSelo();
  const el = document.createElement("modus-wc-badge");
  el.color = cor;
  el.size = "sm";
  el.textContent = texto;
  return el;
}

/** O alvo ("Construtora X") completa o nome do botão para leitores de tela. */
export function celulaBotao(rotulo: string, alvo: string, aoClicar: () => void) {
  registrarBotao();
  const el = document.createElement("modus-wc-button");
  el.size = "sm";
  el.color = "tertiary";
  el.variant = "outlined";
  el.setAttribute("aria-label", `${rotulo}: ${alvo}`);
  el.textContent = rotulo;
  el.addEventListener("buttonClick", aoClicar);
  return el;
}

/** Link de verdade (abre em outra aba com Ctrl), mas sem recarregar o app no clique comum. */
export function celulaLink(texto: string, href: string, navegar: (href: string) => void) {
  const el = document.createElement("a");
  el.href = href;
  el.textContent = texto;
  el.className = "font-medium underline underline-offset-2 [overflow-wrap:anywhere]";
  el.addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    navegar(href);
  });
  return el;
}
