import { type NextRequest, NextResponse } from "next/server";
import { COOKIE_USUARIO_MOCK, modoMock } from "@/infra/memoria/config";
import { updateSession } from "@/infra/supabase/proxy";
import { hasEnvVars } from "@/lib/utils";

export async function proxy(request: NextRequest) {
  if (modoMock) return proxyMock(request);
  // Sem Supabase configurado, toda página vira a explicação de como configurar.
  if (!hasEnvVars) return NextResponse.rewrite(new URL("/configuracao", request.url));
  return await updateSession(request);
}

// Modo mock: sem Supabase. Quem não escolheu um usuário vai para /mock.
function proxyMock(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/mock") || request.cookies.has(COOKIE_USUARIO_MOCK)) {
    return NextResponse.next();
  }
  const url = request.nextUrl.clone();
  url.pathname = "/mock";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - api/mock (arquivos do modo mock: o proxy cortaria os maiores de 10 MB)
     * - images - .svg, .png, .jpg, .jpeg, .gif, .webp
     * Feel free to modify this pattern to include more paths.
     */
    "/((?!_next/static|_next/image|favicon.ico|api/mock|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
