"use client";

import { ModusWcButton, ModusWcIcon } from "@trimble-oss/moduswebcomponents-react";
import { useTheme } from "next-themes";
import { useMontado } from "./navegador";

/**
 * Alterna claro/escuro pelo next-themes. O ModusWcThemeSwitcher guarda o tema
 * por conta própria, e aí seriam dois donos para o mesmo data-theme.
 */
export function BotaoTema() {
  const { resolvedTheme, setTheme } = useTheme();
  if (!useMontado()) return <span className="inline-block h-8 w-8" aria-hidden />;
  const escuro = resolvedTheme === "dark";
  return (
    <ModusWcButton
      variant="borderless"
      color="tertiary"
      size="sm"
      shape="square"
      aria-label="Alternar tema claro e escuro"
      onButtonClick={() => setTheme(escuro ? "light" : "dark")}
    >
      <ModusWcIcon name={escuro ? "sun" : "moon"} version="2.0" size="sm" decorative />
    </ModusWcButton>
  );
}
