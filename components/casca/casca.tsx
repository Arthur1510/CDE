"use client";

// CASCA DO APP: barra do topo + menu lateral, em volta de todas as telas.
// Adaptada do modelo "app shell" da skill modus-wc-side-navigation para o
// App Router. As medidas e o comportamento por largura de tela estão em
// app/globals.css (seção CASCA DO APP).
//
//   ≥ 1280px   menu começa aberto e empurra o conteúdo
//   ≥ 1024px   menu começa recolhido (só ícones) e empurra o conteúdo
//   < 1024px   menu é uma gaveta por cima do conteúdo, fechada no início

import {
  ModusWcIcon,
  ModusWcMenu,
  ModusWcMenuItem,
  ModusWcNavbar,
  ModusWcSideNavigation,
} from "@trimble-oss/moduswebcomponents-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, Suspense, use, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LogoMarca } from "@/components/logo-marca";
import { MARCA_PADRAO } from "@/config/marca";
import { BotaoTema } from "./botao-tema";
import { ProvedorDeContexto, useContextoNavegacao } from "./contexto";
import { estaAtivo, secoesDoMenu } from "./itens";
import { LARGURA_MENU_ABERTO, LARGURA_MENU_FIXO, LARGURA_TOPO_COMPLETO } from "./medidas";
import { MenuUsuario } from "./menu-usuario";
import { useLarguraMinima, useMontado } from "./navegador";
import type { UsuarioDaCasca } from "./usuario-atual";

type Props = { usuario: Promise<UsuarioDaCasca | null>; children: React.ReactNode };

export function Casca(props: Props) {
  return (
    <ProvedorDeContexto>
      <Estrutura {...props} />
    </ProvedorDeContexto>
  );
}

function Estrutura({ usuario, children }: Props) {
  const montado = useMontado();
  const contexto = useContextoNavegacao();
  const menuFixo = useLarguraMinima(LARGURA_MENU_FIXO);
  const telaGrande = useLarguraMinima(LARGURA_MENU_ABERTO);
  const topoCompleto = useLarguraMinima(LARGURA_TOPO_COMPLETO);

  // Duas memórias: recolher o menu na tela grande não deve ser desfeito ao
  // navegar, e a tela menor começa sempre com ele fechado.
  const [abertoNaTelaGrande, setAbertoNaTelaGrande] = useState(true);
  const [abertoNaTelaMenor, setAbertoNaTelaMenor] = useState(false);
  const aberto = telaGrande ? abertoNaTelaGrande : abertoNaTelaMenor;
  const setAberto = telaGrande ? setAbertoNaTelaGrande : setAbertoNaTelaMenor;

  const topoRef = useRef<HTMLDivElement>(null);
  const navbarRef = useRef<HTMLModusWcNavbarElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const conteudoRef = useRef<HTMLElement>(null);

  const fecharGaveta = useCallback(() => setAbertoNaTelaMenor(false), []);

  // O navbar guarda o próprio "menu aberto". Com o menu fixo ele fica sempre
  // false (o clique só alterna o nosso estado); na gaveta, acompanha o nosso.
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (navbarRef.current) navbarRef.current.mainMenuOpen = !menuFixo && aberto;
      // O rótulo do botão vem fixo em inglês ("Main menu").
      topoRef.current
        ?.querySelector('[slot="start"] modus-wc-button button')
        ?.setAttribute("aria-label", aberto ? "Recolher menu" : "Abrir menu");
    }, 0);
    return () => window.clearTimeout(id);
  }, [menuFixo, aberto, montado]);

  // Gaveta fechada fica "inert" (fora do Tab). O foco sai dela antes.
  const gavetaFechada = !menuFixo && !aberto;
  useLayoutEffect(() => {
    if (gavetaFechada && menuRef.current?.contains(document.activeElement)) {
      conteudoRef.current?.focus({ preventScroll: true });
    }
  }, [gavetaFechada]);

  // Esc fecha a gaveta.
  useEffect(() => {
    if (menuFixo || !aberto) return;
    const aoTeclar = (e: KeyboardEvent) => e.key === "Escape" && setAbertoNaTelaMenor(false);
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [menuFixo, aberto]);

  const ondeEstou = contexto.projeto
    ? `${contexto.projeto.codigo} · ${contexto.projeto.nome}`
    : (contexto.organizacao?.nome ?? "");

  return (
    <div className={`casca ${montado ? "" : "casca-carregando"} ${montado && aberto ? "casca-aberta" : ""}`}>
      <div ref={topoRef} className="casca-topo">
        {montado && (
          <ModusWcNavbar
            ref={navbarRef}
            aria-label="Barra do topo"
            userCard={{ name: "", email: "" }}
            condensed={!topoCompleto}
            mainMenuOpen={!menuFixo && aberto}
            visibility={{
              mainMenu: true,
              logo: false,
              user: false,
              ai: false,
              apps: false,
              help: false,
              notifications: false,
              search: false,
              searchInput: false,
            }}
            onMainMenuOpenChange={(e) => (menuFixo ? setAberto((antes) => !antes) : setAberto(Boolean(e.detail)))}
          >
            <div slot="start" className="flex min-w-0 items-center gap-3">
              <Link href="/organizacoes" className="flex shrink-0 items-center gap-2 text-base font-semibold">
                <LogoMarca altura={28} />
                <span>{MARCA_PADRAO.produto}</span>
              </Link>
              <span className={topoCompleto && ondeEstou ? "min-w-0 truncate border-l pl-3 text-sm" : "hidden"}>
                {ondeEstou}
              </span>
            </div>
            <div slot="end" className="flex shrink-0 items-center gap-1">
              <BotaoTema />
              <Suspense>
                <MenuUsuario usuario={usuario} />
              </Suspense>
            </div>
          </ModusWcNavbar>
        )}
      </div>

      <nav ref={menuRef} className="casca-menu" aria-label="Menu principal" inert={montado && gavetaFechada}>
        {montado && (
          <Suspense>
            <MenuLateral
              usuario={usuario}
              menuFixo={menuFixo}
              aberto={aberto}
              aoMudar={setAberto}
              fecharGaveta={fecharGaveta}
            />
          </Suspense>
        )}
      </nav>

      {/* O conteúdo não espera o Modus: chega pronto do servidor. */}
      <main id="conteudo" ref={conteudoRef} tabIndex={-1} className="casca-conteudo">
        <div className="mx-auto w-full min-w-0 max-w-7xl px-4 py-6 sm:px-6">{children}</div>
      </main>
    </div>
  );
}

/**
 * Separado da Estrutura porque lê a URL (usePathname): isso só pode acontecer
 * no navegador, senão impediria o Next de preparar a moldura com antecedência.
 */
function MenuLateral({
  usuario,
  menuFixo,
  aberto,
  aoMudar,
  fecharGaveta,
}: {
  usuario: Props["usuario"];
  menuFixo: boolean;
  aberto: boolean;
  aoMudar: (aberto: boolean) => void;
  fecharGaveta: () => void;
}) {
  const router = useRouter();
  const caminho = usePathname();
  const contexto = useContextoNavegacao();
  const central = use(usuario)?.central ?? false;

  // Trocar de página fecha a gaveta (também com o botão "voltar" do navegador).
  useEffect(() => fecharGaveta(), [caminho, fecharGaveta]);

  // O Modus move os itens para dentro da própria lista, e o React se perde ao
  // tirar ou pôr um só. Com a chave, o menu inteiro é refeito quando muda.
  const chaveDoMenu = [menuFixo ? "fixo" : "gaveta", central, contexto.organizacao?.id, contexto.projeto?.id].join("|");

  return (
    <ModusWcSideNavigation
      key={chaveDoMenu}
      mode={menuFixo ? "push" : "overlay"}
      expanded={aberto}
      maxWidth="256px"
      collapseOnClickOutside={!menuFixo}
      onExpandedChange={(e) => aoMudar(Boolean(e.detail))}
    >
      <ModusWcMenu size="md" customClass="w-full">
        {secoesDoMenu(contexto, central).map((secao) => (
          <Fragment key={secao.titulo ?? "inicio"}>
            {secao.titulo && (
              <li className="casca-secao" title={secao.titulo}>
                {secao.titulo}
              </li>
            )}
            {secao.itens.map((item) => (
              <ModusWcMenuItem
                key={item.href}
                label={item.rotulo}
                value={item.href}
                size="md"
                selected={estaAtivo(item, caminho)}
                tooltipContent={aberto ? undefined : item.rotulo}
                tooltipPosition="right"
                onItemSelect={() => {
                  // Clicar no item da página atual não muda a rota: fecha aqui.
                  if (!menuFixo) fecharGaveta();
                  router.push(item.href);
                }}
              >
                <ModusWcIcon slot="start-icon" name={item.icone} version="2.0" size="md" decorative />
              </ModusWcMenuItem>
            ))}
          </Fragment>
        ))}
      </ModusWcMenu>
    </ModusWcSideNavigation>
  );
}
