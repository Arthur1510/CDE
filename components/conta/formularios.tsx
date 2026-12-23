"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/infra/supabase/client";
import { ErroDeFormulario, FormularioConta, LinkConta, type CampoConta } from "./formulario";

const EMAIL: CampoConta = { nome: "email", rotulo: "E-mail", tipo: "email", autoComplete: "email" };
const NOVA_SENHA: CampoConta = { nome: "senha", rotulo: "Senha", tipo: "password", autoComplete: "new-password" };
const REPETIR: CampoConta = {
  nome: "repetir",
  rotulo: "Repita a senha",
  tipo: "password",
  autoComplete: "new-password",
};

function conferirSenhas({ senha, repetir }: Record<string, string>) {
  if (senha !== repetir) throw new ErroDeFormulario("As senhas não são iguais.");
}

export function FormularioEntrar() {
  const router = useRouter();
  return (
    <>
      <FormularioConta
        campos={[
          { ...EMAIL, autoComplete: "username" },
          { nome: "senha", rotulo: "Senha", tipo: "password", autoComplete: "current-password" },
        ]}
        botao="Entrar"
        entreCamposEBotao={
          <div className="text-right">
            <LinkConta href="/auth/forgot-password">Esqueci a senha</LinkConta>
          </div>
        }
        aoEnviar={async ({ email, senha }) => {
          const { error } = await createClient().auth.signInWithPassword({ email, password: senha });
          if (error) throw error;
          router.push("/organizacoes");
        }}
      />
      <p className="text-sm text-muted-foreground">
        Ainda não tem conta? <LinkConta href="/auth/sign-up">Criar conta</LinkConta>
      </p>
    </>
  );
}

export function FormularioCadastro() {
  const router = useRouter();
  return (
    <>
      <FormularioConta
        campos={[EMAIL, NOVA_SENHA, REPETIR]}
        botao="Criar conta"
        aoEnviar={async (valores) => {
          conferirSenhas(valores);
          const { error } = await createClient().auth.signUp({
            email: valores.email,
            password: valores.senha,
            options: { emailRedirectTo: `${window.location.origin}/organizacoes` },
          });
          if (error) throw error;
          router.push("/auth/sign-up-success");
        }}
      />
      <p className="text-sm text-muted-foreground">
        Já tem conta? <LinkConta href="/auth/login">Entrar</LinkConta>
      </p>
    </>
  );
}

export function FormularioRecuperarSenha() {
  const [enviado, setEnviado] = useState(false);
  return (
    <>
      {enviado ? (
        <p role="status" className="rounded-md border p-4 text-sm">
          Se houver uma conta com esse e-mail, você receberá um link para criar outra senha. Confira também a caixa de
          spam.
        </p>
      ) : (
        <FormularioConta
          campos={[EMAIL]}
          botao="Enviar link"
          aoEnviar={async ({ email }) => {
            // Este endereço precisa estar liberado no Supabase:
            // Authentication → URL Configuration → Redirect URLs.
            const { error } = await createClient().auth.resetPasswordForEmail(email, {
              redirectTo: `${window.location.origin}/auth/update-password`,
            });
            if (error) throw error;
            setEnviado(true);
          }}
        />
      )}
      <LinkConta href="/auth/login">Voltar para o login</LinkConta>
    </>
  );
}

export function FormularioNovaSenha() {
  const router = useRouter();
  return (
    <FormularioConta
      campos={[{ ...NOVA_SENHA, rotulo: "Nova senha" }, REPETIR]}
      botao="Salvar senha"
      aoEnviar={async (valores) => {
        conferirSenhas(valores);
        const { error } = await createClient().auth.updateUser({ password: valores.senha });
        if (error) throw error;
        router.push("/organizacoes");
      }}
    />
  );
}
