import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { UsuarioMock } from "@/components/usuario-mock";
import { modoMock } from "@/infra/memoria/config";
import Link from "next/link";
import { Suspense } from "react";

// Pastas entre parênteses, como (app), são "route groups": servem para
// compartilhar este layout sem aparecer na URL.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b">
        <nav className="mx-auto max-w-5xl flex items-center justify-between h-14 px-5 text-sm">
          <div className="flex items-center gap-6">
            <Link href="/organizacoes" className="font-bold text-base">
              CDE
            </Link>
            <Link href="/organizacoes" className="text-muted-foreground hover:text-foreground">
              Organizações
            </Link>
          </div>
          <div className="flex items-center gap-3">
            {/* Lê os cookies da sessão, por isso fica em Suspense */}
            <Suspense>{modoMock ? <UsuarioMock /> : <AuthButton />}</Suspense>
            <ThemeSwitcher />
          </div>
        </nav>
      </header>
      <main className="flex-1 w-full mx-auto max-w-5xl p-5">{children}</main>
    </div>
  );
}
