import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const RAW_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const SUPABASE_URL = (() => {
  try {
    return RAW_URL.startsWith("http") ? new URL(RAW_URL).origin : "";
  } catch {
    return "";
  }
})();
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  "";
const HAS_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_KEY);

/**
 * Proxy serveur Next.js 16 :
 * 1. Rafraîchit automatiquement les cookies de session Supabase (JWT vérifié via getUser()).
 * 2. Protège /admin côté serveur (exige une session valide + profiles.role = 'admin').
 */
export async function proxy(request: NextRequest) {
  if (!HAS_SUPABASE) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Toujours utiliser getUser() (vérifie la signature du JWT auprès de Supabase Auth, jamais getSession()).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (request.nextUrl.pathname.startsWith("/admin")) {
    if (!user) {
      const loginUrl = new URL("/connexion", request.url);
      loginUrl.searchParams.set("next", "/admin");
      const redirect = NextResponse.redirect(loginUrl);
      redirect.headers.set("Cache-Control", "no-store");
      return redirect;
    }

    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "admin") {
      const homeUrl = new URL("/", request.url);
      const redirect = NextResponse.redirect(homeUrl);
      redirect.headers.set("Cache-Control", "no-store");
      return redirect;
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|teams/|icons/|brand/|sw\\.js|offline\\.html|manifest\\.webmanifest).*)"],
};
