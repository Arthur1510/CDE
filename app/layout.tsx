import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import { MARCA_PADRAO, tituloDoApp } from "@/config/marca";
import { fonteTexto, fonteTitulos } from "./fontes";
import "./globals.css";

const defaultUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: tituloDoApp(),
  description: `Ambiente comum de dados da ${MARCA_PADRAO.nome}: documentos, revisões e apontamentos`,
  icons: { icon: MARCA_PADRAO.logos.icone, apple: MARCA_PADRAO.logos.icone },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${fonteTexto.variable} ${fonteTitulos.variable} ${fonteTexto.className} antialiased`}>
        <ThemeProvider
          attribute="class"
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
