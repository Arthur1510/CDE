import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { createClient } from "@/infra/supabase/server";
import { destinoInterno } from "@/lib/destino-interno";

// Destino dos links de e-mail do Supabase (confirmar conta, recuperar senha):
// /auth/confirm?token_hash=...&type=...&next=/para-onde-ir
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  if (token_hash && type) {
    const { error } = await (await createClient()).auth.verifyOtp({ type, token_hash });
    if (!error) redirect(destinoInterno(searchParams.get("next"), origin));
    console.error("Link de e-mail recusado:", error.message);
  }
  redirect("/auth/error");
}
