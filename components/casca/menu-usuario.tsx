"use client";

import {
  ModusWcAvatar,
  ModusWcDropdownMenu,
  ModusWcIcon,
  ModusWcMenuItem,
} from "@trimble-oss/moduswebcomponents-react";
import { useRouter } from "next/navigation";
import { use, useState, useTransition } from "react";
import { sairAction } from "@/app/auth/actions";
import type { UsuarioDaCasca } from "./usuario-atual";

/** "Ana Ribeiro" → "AR"; "ana@x.com" → "A". */
function iniciais(nome: string): string {
  const partes = nome.split("@")[0].split(/\s+/).filter(Boolean);
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return ((partes[0]?.[0] ?? "?") + ultima).toUpperCase();
}

// Não usamos o menu de usuário do próprio navbar do Modus porque ele sempre
// mostra o botão "Access MyTrimble", e a marca Trimble não deve aparecer.
export function MenuUsuario({ usuario: promessa }: { usuario: Promise<UsuarioDaCasca | null> }) {
  const usuario = use(promessa);
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [, iniciar] = useTransition();
  if (!usuario) return null;

  return (
    <ModusWcDropdownMenu
      buttonAriaLabel={`Conta de ${usuario.nome}`}
      buttonVariant="borderless"
      buttonColor="tertiary"
      buttonSize="sm"
      menuPlacement="bottom-end"
      menuVisible={aberto}
      onMenuVisibilityChange={(e) => setAberto(e.detail.isVisible)}
    >
      <div slot="button" className="flex items-center gap-2">
        <ModusWcAvatar alt="" initials={iniciais(usuario.nome)} size="xs" />
        <span className="hidden max-w-40 truncate lg:inline">{usuario.nome}</span>
        <ModusWcIcon name="caret-down" version="2.0" size="xs" decorative />
      </div>
      <div slot="menu" className="w-64 max-w-[calc(100vw-2rem)]">
        <div className="border-b px-4 py-3 text-sm text-foreground">
          <p className="truncate font-semibold">{usuario.nome}</p>
          <p className="truncate text-muted-foreground">{usuario.email}</p>
          <p className={usuario.mock ? "mt-1 text-xs text-muted-foreground" : "hidden"}>Modo mock, sem Supabase</p>
        </div>
        {usuario.mock && (
          <ModusWcMenuItem
            label="Trocar usuário"
            value="trocar"
            onItemSelect={() => {
              setAberto(false);
              router.push("/mock");
            }}
          >
            <ModusWcIcon slot="start-icon" name="user-switch" version="2.0" size="sm" decorative />
          </ModusWcMenuItem>
        )}
        <ModusWcMenuItem
          label="Sair"
          value="sair"
          onItemSelect={() => {
            setAberto(false);
            iniciar(() => sairAction());
          }}
        >
          <ModusWcIcon slot="start-icon" name="sign-out" version="2.0" size="sm" decorative />
        </ModusWcMenuItem>
      </div>
    </ModusWcDropdownMenu>
  );
}
