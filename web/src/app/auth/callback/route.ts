import { NextResponse } from "next/server";
import { resolveSafeOrigin, sanitizeRedirectPath } from "@/lib/security";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Callback OAuth (Google) & confirmation email (flux PKCE).
 * - Bloque les Open Redirects via sanitizeRedirectPath
 * - Vérifie l'origine canonique derrière proxy (Vercel)
 * - Empêche la mise en cache des réponses contenant des cookies de session (`Cache-Control: no-store`)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = resolveSafeOrigin(request);
  const code = searchParams.get("code");
  const providerError = searchParams.get("error");
  const safeNext = sanitizeRedirectPath(searchParams.get("next"), "/");

  const redirectNoStore = (target: string) => {
    const res = NextResponse.redirect(target);
    res.headers.set("Cache-Control", "no-store, max-age=0");
    return res;
  };

  if (providerError) {
    const errCode = providerError === "access_denied" ? "oauth_denied" : "oauth";
    return redirectNoStore(`${origin}/connexion?error=${errCode}`);
  }

  if (code) {
    try {
      const supabase = await createServerSupabaseClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return redirectNoStore(`${origin}${safeNext}`);
    } catch {
      return redirectNoStore(`${origin}/connexion?error=config`);
    }
  }

  return redirectNoStore(`${origin}/connexion?error=oauth`);
}
