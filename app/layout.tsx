import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import { MARCA_PADRAO, tituloDoApp } from "@/config/marca";
import { cssDaMarca, TEMA_CLARO, TEMA_ESCURO } from "@/lib/tema-marca";
import { fonteTexto, fonteTitulos } from "./fontes";
// A ordem importa: Modus primeiro, os estilos do app depois.
import "@trimble-oss/moduswebcomponents/modus-wc-styles.css";
import "@trimble-oss/moduswebcomponents/modus-icons-regular.css";
import "@trimble-oss/moduswebcomponents/modus-icons.css";
import "./globals.css";

const defaultUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  // Cada página define só o seu nome; o Next completa: "Entrar | CDE · WCC".
  title: { default: tituloDoApp(), template: `%s | ${tituloDoApp()}` },
  description: `Ambiente comum de dados da ${MARCA_PADRAO.nome}: documentos, revisões e apontamentos`,
  icons: { icon: MARCA_PADRAO.logos.icone, apple: MARCA_PADRAO.logos.icone },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${fonteTexto.variable} ${fonteTitulos.variable}`} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: cssDaMarca(MARCA_PADRAO.cores) }} />
      </head>
      <body className="antialiased">
        {/* O tema claro/escuro tem uma fonte só: o data-theme do <html>, que o
            next-themes escreve antes da primeira pintura. Tanto o Modus quanto
            o Tailwind (tailwind.config.ts → darkMode) leem esse atributo. */}
        <ThemeProvider
          attribute="data-theme"
          value={{ light: TEMA_CLARO, dark: TEMA_ESCURO }}
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
