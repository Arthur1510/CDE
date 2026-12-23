import Link from "next/link";
import { subpastas, type Pasta } from "@/dominio/documento/pasta";

type Props = { pastas: Pasta[]; aberta: string | null; hrefDaPasta: (id: string | null) => string };

const ITEM = "flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted";
const ABERTA = "bg-muted font-semibold";

/** A árvore inteira, sempre aberta: dá para ver onde cada pasta está sem clicar. */
export function ArvorePastas({ pastas, aberta, hrefDaPasta }: Props) {
  const item = (id: string | null, nome: string) => (
    <Link
      href={hrefDaPasta(id)}
      aria-current={id === aberta ? "page" : undefined}
      className={`${ITEM} ${id === aberta ? ABERTA : ""}`}
    >
      <span className="min-w-0 break-words">{nome}</span>
    </Link>
  );
  const nivel = (paiId: string | null) => {
    const filhas = subpastas(pastas, paiId);
    if (filhas.length === 0) return null;
    return (
      <ul className={paiId ? "ml-3 border-l pl-2" : ""}>
        {filhas.map((pasta) => (
          <li key={pasta.id}>
            {item(pasta.id, pasta.nome)}
            {nivel(pasta.id)}
          </li>
        ))}
      </ul>
    );
  };
  return (
    <nav aria-label="Pastas do projeto">
      {item(null, "Todas as pastas")}
      {nivel(null)}
    </nav>
  );
}
