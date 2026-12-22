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
};

export default nextConfig;
