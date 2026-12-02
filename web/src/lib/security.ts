/**
 * Utilitaires de sécurité pour l'authentification (Google OAuth / Email),
 * la prévention des Open Redirects, du CSRF et des injections d'en-têtes.
 */

const ALLOWED_REDIRECT_PREFIXES = ["/", "/equipe", "/matchs", "/classement", "/clubs", "/profil", "/admin"];

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  oauth: "La connexion avec Google n'a pas abouti. Réessaie.",
  oauth_denied: "Connexion Google annulée. Tu peux réessayer quand tu veux.",
  session_expired: "Ta session a expiré. Reconnecte-toi pour continuer.",
  config: "L'authentification Supabase n'est pas encore configurée sur ce déploiement.",
};

/**
 * Valide un chemin de redirection interne post-login afin de bloquer tout Open Redirect
 * (ex. `//evil.com`, `/\evil.com`, `https://evil.com`, caractères de contrôle, etc.).
 */
export function sanitizeRedirectPath(raw: string | null | undefined, fallback = "/"): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (/[\r\n\t\0\\]/.test(trimmed)) return fallback;
  if (trimmed.includes("://") || trimmed.includes("@")) return fallback;

  let parsed: URL;
  try {
    parsed = new URL(trimmed, "https://app.invalid");
  } catch {
    return fallback;
  }
  if (parsed.origin !== "https://app.invalid") return fallback;

  const pathname = parsed.pathname;
  const allowed = ALLOWED_REDIRECT_PREFIXES.some((prefix) =>
    prefix === "/" ? pathname === "/" : pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (!allowed) return fallback;

  return `${pathname}${parsed.search}`;
}

/**
 * Valide un `x-forwarded-host` derrière un reverse-proxy (Vercel) pour empêcher le Host Header Injection.
 */
export function resolveSafeOrigin(request: Request): string {
  const url = new URL(request.url);
  if (process.env.NODE_ENV === "development") return url.origin;

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  if (forwardedHost && /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(forwardedHost)) {
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "http" ? "http" : "https";
    return `${proto}://${forwardedHost}`;
  }
  return url.origin;
}

/**
 * Protection CSRF sur les routes API mutantes : vérifie que la requête provient bien de la même origine.
 */
export function isSameOriginRequest(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }

  const origin = request.headers.get("origin");
  if (!origin) return true; // Requête non-navigateur ou same-origin sans header Origin

  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }

  const hostHeader = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host)
    .split(",")[0]
    .trim()
    .toLowerCase();

  return Boolean(hostHeader) && originHost === hostHeader;
}

/**
 * Convertit uniquement un code d'erreur d'authentification connu en message sûr
 * (empêche tout spoofing de texte via un paramètre `?error=...` arbitraire).
 */
export function authErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return AUTH_ERROR_MESSAGES[code] ?? null;
}

/**
 * Politique Content-Security-Policy adaptée à Next.js + Supabase Auth/Realtime/Storage + Google OAuth.
 */
export function buildCspHeader(): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.supabase.co https://*.googleusercontent.com",
    "font-src 'self' data:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    "form-action 'self' https://accounts.google.com https://*.supabase.co",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
  ].join("; ");
}
