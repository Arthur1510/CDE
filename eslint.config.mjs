import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

// ---------------------------------------------------------------------
// FRONTEIRAS DA ARQUITETURA (a regra de dependência da Clean Architecture)
//
//   app (telas/actions) ──► aplicacao (casos de uso) ──► dominio (regras)
//          │                                                 ▲
//          └──────► infra/container ──► infra/supabase ──────┘
//
// As setas só apontam para dentro: o domínio não conhece ninguém.
// ---------------------------------------------------------------------
const FRAMEWORKS = {
  group: ["@supabase/*", "@trimble-oss/*", "next", "next/*", "react", "react/*", "react-dom"],
  message: "Esta camada não pode depender de framework nem de banco de dados.",
};

const MODUS_SO_NO_ADAPTADOR = {
  group: ["@trimble-oss/*"],
  message: "Importe os componentes Modus de @/components/modus (o adaptador), nunca da biblioteca direto.",
};

const eslintConfig = [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    files: ["dominio/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            FRAMEWORKS,
            {
              group: ["@/aplicacao/*", "@/infra/*", "@/app/*", "@/components/*", "@/lib/*"],
              message: "O domínio é o centro: ele não importa nenhuma outra camada.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["aplicacao/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            FRAMEWORKS,
            {
              group: ["@/infra/*", "@/app/*", "@/components/*"],
              message: "Casos de uso recebem as dependências por parâmetro; não importam a infra.",
            },
          ],
        },
      ],
    },
  },
  {
    // Telas do CDE: falam com os casos de uso, nunca direto com o Supabase.
    // (As telas de login em app/auth usam o Supabase Auth diretamente, de propósito.)
    files: ["app/(app)/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@supabase/*", "@/infra/supabase/*"],
              message: "Use os casos de uso de @/aplicacao (e @/infra/container para as dependências).",
            },
            MODUS_SO_NO_ADAPTADOR,
          ],
        },
      ],
    },
  },
  {
    // Biblioteca de UI só dentro do adaptador: trocar de biblioteca = mexer só nele
    files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}"],
    ignores: ["app/(app)/**", "components/modus/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [MODUS_SO_NO_ADAPTADOR] }],
    },
  },
];

export default eslintConfig;
