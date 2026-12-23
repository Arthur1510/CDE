/**
 * Para onde ir depois de confirmar um link de e-mail. O destino vem na URL
 * (?next=...), que qualquer pessoa pode adulterar: sem esta checagem, um link
 * com o endereço do nosso site levaria a um site falso logo depois do login
 * ("redirecionamento aberto"). Só vale destino no próprio site; o resto vai
 * para a página inicial.
 */
export function destinoInterno(destino: string | null, origem: string): string {
  if (!destino) return "/";
  let url: URL;
  try {
    // Quem interpreta é o mesmo leitor de URLs dos navegadores: ele já trata
    // disfarces como "//site.com", "/\\site.com" e caracteres invisíveis.
    url = new URL(destino, origem);
  } catch {
    return "/";
  }
  if (url.origin !== new URL(origem).origin) return "/";
  // "/.//site.com" é deste site, mas o caminho que sobra é "//site.com",
  // que o navegador leria como outro site.
  if (url.pathname.startsWith("//")) return "/";
  return url.pathname + url.search + url.hash;
}
