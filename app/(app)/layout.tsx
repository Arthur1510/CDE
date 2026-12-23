import { Casca } from "@/components/casca/casca";
import { usuarioAtual } from "@/components/casca/usuario-atual";

// Pastas entre parênteses, como (app), são "route groups": servem para
// compartilhar este layout sem aparecer na URL.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  // Sem await: a promessa vai para a casca, que espera por ela dentro de um
  // Suspense. Assim a moldura da página não depende da leitura dos cookies.
  return <Casca usuario={usuarioAtual()}>{children}</Casca>;
}
