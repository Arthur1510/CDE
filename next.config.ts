import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  experimental: {
    serverActions: {
      // envio de documentos: até 50 MB por arquivo (TAMANHO_MAXIMO_ARQUIVO)
      // + a "embalagem" do multipart/form-data
      bodySizeLimit: "51mb",
    },
  },
  async redirects() {
    return [{ source: "/", destination: "/organizacoes", permanent: false }];
  },
  turbopack: {
    rules: {
      // Trimble Modus: remove um import() morto do runtime Stencil que o
      // Turbopack não consegue resolver (ver o comentário no loader).
      "*.js": {
        condition: {
          all: [
            { path: /@trimble-oss\/moduswebcomponents\/components\// },
            { content: /\.entry\.js/ },
          ],
        },
        loaders: [path.resolve("scripts/turbopack/stencil-sem-import-dinamico.cjs")],
      },
    },
  },
};

export default nextConfig;
