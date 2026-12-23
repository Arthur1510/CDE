// Leva as cores da marca (config/marca.ts) para as variáveis CSS do Modus.
// O app/layout.tsx escreve o resultado num <style>, então a cor certa já
// chega no primeiro HTML, sem piscar.

import { corDeTextoSobre } from "@/dominio/organizacao/marca";

export const TEMA_CLARO = "modus-modern-light";
export const TEMA_ESCURO = "modus-modern-dark";

/** #rrggbb → "L% C H" (OKLCH), o formato das variáveis --p/--pc do DaisyUI, que o Modus usa por baixo. */
export function hexParaOklch(hex: string): string {
  const linear = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = [linear(1), linear(3), linear(5)];
  // sRGB linear → OKLab (Björn Ottosson)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(A, B);
  const H = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  return `${(L * 100).toFixed(4)}% ${C.toFixed(6)} ${H.toFixed(4)}`;
}

/**
 * Os componentes leem a cor principal por três caminhos: --p/--pc (botões),
 * --fallback-p (selos) e --modus-wc-color-primary (links, foco, menu).
 * Trocar só um deixaria pedaços da tela no azul padrão do Modus.
 */
function variaveis(cor: string): string {
  const texto = corDeTextoSobre(cor);
  return Object.entries({
    "--p": hexParaOklch(cor),
    "--pc": hexParaOklch(texto),
    "--fallback-p": cor,
    "--fallback-pc": texto,
    "--modus-wc-color-primary": cor,
    "--modus-wc-color-primary-content": texto,
    "--modus-wc-color-primary-pale": `color-mix(in srgb, ${cor} 14%, transparent)`,
  })
    .map(([nome, valor]) => `${nome}:${valor}`)
    .join(";");
}

/**
 * CSS dos dois temas. No escuro a cor principal vira a de destaque: um
 * azul-marinho sobre fundo quase preto não teria contraste.
 */
export function cssDaMarca(cores: { primaria: string; destaque: string }): string {
  return (
    `html:root[data-theme=${TEMA_CLARO}]{${variaveis(cores.primaria)}}` +
    `html:root[data-theme=${TEMA_ESCURO}]{${variaveis(cores.destaque)}}`
  );
}
