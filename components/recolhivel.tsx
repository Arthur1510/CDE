/**
 * Bloco que abre e fecha. Deixa os formulários à mão sem ocupar a tela: a
 * lista aparece primeiro, e a pessoa abre só o que vai usar. É o <details> do
 * navegador, então funciona com teclado e sem JavaScript.
 */
export function Recolhivel({
  titulo,
  aberto = false,
  children,
}: {
  titulo: React.ReactNode;
  aberto?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={aberto} className="group rounded-lg border">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium hover:bg-accent [&::-webkit-details-marker]:hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="size-3 shrink-0 fill-current transition-transform group-open:rotate-90"
        >
          <path d="M5 2l7 6-7 6z" />
        </svg>
        {titulo}
      </summary>
      <div className="flex flex-col gap-3 border-t p-4">{children}</div>
    </details>
  );
}
