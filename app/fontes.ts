// Fontes da marca (config/marca.ts → fontes). O next/font exige importações
// estáticas, então ao trocar de fonte troque também as duas importações abaixo.
// As fontes viram as variáveis CSS --fonte-texto e --fonte-titulos.

import { Inter, Montserrat } from "next/font/google";

export const fonteTexto = Inter({
  variable: "--fonte-texto",
  display: "swap",
  subsets: ["latin"],
});

export const fonteTitulos = Montserrat({
  variable: "--fonte-titulos",
  display: "swap",
  subsets: ["latin"],
});
