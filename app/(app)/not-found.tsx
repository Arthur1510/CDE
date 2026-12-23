import Link from "next/link";

// Também aparece quando a pessoa não tem acesso: não dizemos se o endereço existe.
export default function NaoEncontrado() {
  return (
    <div className="flex flex-col items-start gap-3">
      <h1 className="text-2xl font-bold">Página não encontrada</h1>
      <p className="text-sm text-muted-foreground">
        O endereço não existe ou você não tem acesso a ele agora. Um documento pode sumir quando recebe uma nova revisão:
        ele volta quando a equipe o compartilhar de novo.
      </p>
      <Link href="/organizacoes" className="text-sm underline underline-offset-2">
        Ir para as organizações
      </Link>
    </div>
  );
}
