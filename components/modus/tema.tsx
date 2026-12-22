"use client";

// Liga o tema do Modus (data-theme) ao tema claro/escuro do app (next-themes).
// Tudo que usa componentes Modus fica dentro deste wrapper.
//
// Atenção: o CSS do Modus inclui o reset do Tailwind (html, body, a…), então
// ele vale para o app inteiro a partir do momento em que é carregado.

import "@trimble-oss/moduswebcomponents/modus-wc-styles.css";
// Fonte de ícones (o alerta usa o ícone "alert"). Hoje vem do CDN jsDelivr;
// para produção, servir os arquivos de @trimble-oss/modus-icons localmente.
import "@trimble-oss/moduswebcomponents/modus-icons.css";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

// true só no navegador, depois da hidratação (no servidor, sempre false)
const useMontado = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

export function TemaModus({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  const montado = useMontado();
  // Tema real escolhido no next-themes (só existe no navegador).
  const escuro = montado && resolvedTheme === "dark";

  // Os componentes Modus (Stencil, sem shadow DOM) desenham o próprio HTML
  // interno assim que o navegador os registra, às vezes antes de o React
  // hidratar, e o React acusa "hydration mismatch". Por isso eles só são
  // desenhados no navegador: no servidor sai um esqueleto simples. Os dados
  // continuam vindo do servidor (no payload do Server Component).
  if (!montado) {
    return <div aria-busy="true" className="min-h-40 animate-pulse rounded-md bg-muted" />;
  }

  return (
    <div data-theme={escuro ? "modus-modern-dark" : "modus-modern-light"} className="contents">
      {children}
    </div>
  );
}
