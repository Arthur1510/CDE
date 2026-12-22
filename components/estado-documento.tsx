import { ROTULO_ESTADO, type EstadoDocumento } from "@/dominio/documento/documento";

// (as classes ficam aqui, e não em lib/, porque o Tailwind só procura classes em app/ e components/)
const COR: Record<EstadoDocumento, string> = {
  wip: "bg-amber-500",
  compartilhado: "bg-sky-500",
  publicado: "bg-emerald-500",
};

/** Estado do documento (ISO 19650) com um ponto colorido. */
export function SeloEstado({ estado }: { estado: EstadoDocumento }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
      <span className={`size-2 rounded-full ${COR[estado]}`} aria-hidden />
      {ROTULO_ESTADO[estado]}
    </span>
  );
}
