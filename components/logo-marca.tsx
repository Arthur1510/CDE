import Image from "next/image";
import { MARCA_PADRAO } from "@/config/marca";

// Proporção das logos em public/marca (largura ÷ altura). Ajuste ao trocar de marca.
const PROPORCAO = 1327 / 547;

/**
 * Logo da marca padrão (config/marca.ts), com a versão certa para o tema:
 * a escura no tema claro e a negativa (branca) no tema escuro.
 */
export function LogoMarca({ altura = 28, sempreNegativa = false }: { altura?: number; sempreNegativa?: boolean }) {
  const largura = Math.round(altura * PROPORCAO);
  const { logos, nomeCurto } = MARCA_PADRAO;

  if (sempreNegativa) {
    return <Image src={logos.sobreFundoEscuro} alt={nomeCurto} width={largura} height={altura} priority />;
  }
  return (
    <>
      <Image src={logos.sobreFundoClaro} alt={nomeCurto} width={largura} height={altura} priority className="dark:hidden" />
      <Image src={logos.sobreFundoEscuro} alt={nomeCurto} width={largura} height={altura} priority className="hidden dark:block" />
    </>
  );
}
