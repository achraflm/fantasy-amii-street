import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { authErrorMessage, buildCspHeader, isSameOriginRequest, resolveSafeOrigin, sanitizeRedirectPath } from "../src/lib/security.ts";

describe("1. Protection Open Redirect (OAuth callback `next`)", () => {
  it("autorise uniquement les routes internes légitimes", () => {
    assert.equal(sanitizeRedirectPath("/"), "/");
    assert.equal(sanitizeRedirectPath("/equipe"), "/equipe");
    assert.equal(sanitizeRedirectPath("/admin"), "/admin");
    assert.equal(sanitizeRedirectPath("/matchs?phase=1"), "/matchs?phase=1");
  });

  it("bloque tous les vecteurs d'Open Redirect et d'injection", () => {
    const attacks = [
      "https://evil.com",
      "http://evil.com/equipe",
      "//evil.com",
      "///evil.com",
      "//evil.com/equipe",
      "/\\evil.com",
      "/equipe\\..\\evil",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "/@evil.com",
      "/equipe@evil.com",
      "/equipe\r\nSet-Cookie: pwn=1",
      "/equipe\0/evil",
      "/api/admin/import-phase",
      "/route-inconnue",
      "",
      null,
      undefined,
    ];
    for (const payload of attacks) {
      assert.equal(sanitizeRedirectPath(payload), "/", `Payload non bloqué: ${String(payload)}`);
    }
  });
});

describe("2. Protection Host Header Injection (resolveSafeOrigin)", () => {
  it("accepte un x-forwarded-host valide en production", () => {
    const prev = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    try {
      const req = new Request("http://127.0.0.1:3000/auth/callback", {
        headers: { "x-forwarded-host": "fantasy-amii-street.vercel.app", "x-forwarded-proto": "https" },
      });
      assert.equal(resolveSafeOrigin(req), "https://fantasy-amii-street.vercel.app");
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prev;
    }
  });

  it("rejette les x-forwarded-host malveillants et retombe sur l'origine de la requête", () => {
    const prev = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    try {
      for (const badHost of ["evil.com/path", "evil.com@good.com", "evil.com?x=1", "bad host"]) {
        const req = new Request("https://app.vercel.app/auth/callback", {
          headers: { "x-forwarded-host": badHost, "x-forwarded-proto": "https" },
        });
        assert.equal(resolveSafeOrigin(req), "https://app.vercel.app", `Host malveillant accepté: ${badHost}`);
      }
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prev;
    }
  });
});

describe("3. Protection CSRF same-origin sur les routes API", () => {
  it("accepte une requête POST same-origin", () => {
    const req = new Request("https://fantasy-amii-street.vercel.app/api/admin/import-phase", {
      method: "POST",
      headers: {
        host: "fantasy-amii-street.vercel.app",
        origin: "https://fantasy-amii-street.vercel.app",
        "sec-fetch-site": "same-origin",
      },
    });
    assert.equal(isSameOriginRequest(req), true);
  });

  it("bloque les requêtes cross-origin / cross-site", () => {
    const crossOrigin = new Request("https://fantasy-amii-street.vercel.app/api/admin/import-phase", {
      method: "POST",
      headers: {
        host: "fantasy-amii-street.vercel.app",
        origin: "https://evil.example",
      },
    });
    assert.equal(isSameOriginRequest(crossOrigin), false);

    const crossSite = new Request("https://fantasy-amii-street.vercel.app/api/admin/import-phase", {
      method: "POST",
      headers: {
        host: "fantasy-amii-street.vercel.app",
        "sec-fetch-site": "cross-site",
      },
    });
    assert.equal(isSameOriginRequest(crossSite), false);

    const badOrigin = new Request("https://fantasy-amii-street.vercel.app/api/admin/import-phase", {
      method: "POST",
      headers: {
        host: "fantasy-amii-street.vercel.app",
        origin: "not-a-valid-url",
      },
    });
    assert.equal(isSameOriginRequest(badOrigin), false);
  });
});

describe("4. Anti-spoofing & XSS sur les codes d'erreur OAuth", () => {
  it("mappe uniquement les codes connus", () => {
    assert.ok(authErrorMessage("oauth")?.includes("Google"));
    assert.ok(authErrorMessage("oauth_denied")?.includes("annulée"));
    assert.ok(authErrorMessage("session_expired"));
    assert.ok(authErrorMessage("config"));
  });

  it("ignore tout texte ou payload XSS arbitraire dans ?error=", () => {
    assert.equal(authErrorMessage("<script>alert(1)</script>"), null);
    assert.equal(authErrorMessage("Compte bloqué, envoyez votre mot de passe ici"), null);
    assert.equal(authErrorMessage(null), null);
  });
});

describe("5. Politique CSP & Audit statique du code Auth / SQL RLS", () => {
  it("génère une CSP stricte compatible Supabase + Google OAuth", () => {
    const csp = buildCspHeader();
    assert.ok(csp.includes("frame-ancestors 'none'"));
    assert.ok(csp.includes("object-src 'none'"));
    assert.ok(csp.includes("base-uri 'self'"));
    assert.ok(csp.includes("https://*.supabase.co"));
    assert.ok(csp.includes("wss://*.supabase.co"));
    assert.ok(csp.includes("https://accounts.google.com"));
  });

  it("proxy.ts vérifie le JWT côté serveur via getUser() et jamais .getSession()", () => {
    const proxySrc = readFileSync(resolve(process.cwd(), "src/proxy.ts"), "utf8");
    assert.ok(proxySrc.includes("supabase.auth.getUser()"));
    assert.equal(/\.getSession\s*\(/.test(proxySrc), false, "Ne jamais appeler .getSession() côté serveur !");
    assert.ok(proxySrc.includes('"/admin"'));
  });

  it("la migration 0006 durcit bien RLS, PII, anti-triche et RPC", () => {
    const sql = readFileSync(resolve(process.cwd(), "../supabase/migrations/0006_security_hardening.sql"), "utf8");
    assert.ok(sql.includes("drop policy if exists read_all on public.profiles"));
    assert.ok(sql.includes("profiles_read_own_or_admin"));
    assert.ok(sql.includes("guard_profile_update"));
    assert.ok(sql.includes("new.total_points is distinct from old.total_points"));
    assert.ok(sql.includes("new.role is distinct from old.role"));
    assert.ok(sql.includes("drop policy if exists squads_own on public.fantasy_squads"));
    assert.ok(sql.includes("drop policy if exists fsp_own on public.fantasy_squad_players"));
    assert.ok(sql.includes("revoke execute on function public.save_fantasy_squad"));
    assert.ok(sql.includes("revoke execute on function public.finish_match"));
    assert.ok(sql.includes("revoke execute on function public.start_match"));
  });
});
