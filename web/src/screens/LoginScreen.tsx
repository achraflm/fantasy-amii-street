"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import Logo from "@/components/Logo";
import { authErrorMessage, sanitizeRedirectPath } from "@/lib/security";
import { HAS_SUPABASE, createClient } from "@/lib/supabase/client";
import { signIn } from "@/lib/store";

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
      <path fill="#4285F4" d="M17.640 9.200c0-.640-.060-1.250-.160-1.840H9v3.480h4.840a4.140 4.140 0 0 1-1.800 2.720v2.260h2.920c1.700-1.570 2.680-3.880 2.680-6.620Z" />
      <path fill="#34A853" d="M9 18c2.430 0 4.470-.800 5.960-2.180l-2.920-2.260c-.800.540-1.840.860-3.040.860-2.340 0-4.330-1.580-5.040-3.710H.960v2.330A9 9 0 0 0 9 18Z" />
      <path fill="#FBBC05" d="M3.960 10.710a5.410 5.410 0 0 1 0-3.420V4.960H.960a9 9 0 0 0 0 8.080l3-2.330Z" />
      <path fill="#EA4335" d="M9 3.580c1.320 0 2.500.450 3.440 1.350l2.580-2.590C13.460.890 11.430 0 9 0A9 9 0 0 0 .960 4.960l3 2.330C4.670 5.160 6.660 3.580 9 3.580Z" />
    </svg>
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeNext = sanitizeRedirectPath(searchParams.get("next"), "/");
  const urlError = authErrorMessage(searchParams.get("error"));

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(urlError);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const enterDemo = (displayName: string, mail: string) => {
    signIn({ name: displayName, email: mail, role: "admin" });
    router.push(safeNext);
  };

  async function withGoogle() {
    if (busy) return;
    setError(null);
    setInfo(null);
    if (!HAS_SUPABASE) return enterDemo("Compte démo", "demo@arti-street.ma");

    setBusy(true);
    const callbackUrl = new URL("/auth/callback", window.location.origin);
    if (safeNext !== "/") callbackUrl.searchParams.set("next", safeNext);

    const { error: oauthErr } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callbackUrl.toString(),
        queryParams: {
          prompt: "select_account",
        },
      },
    });
    if (oauthErr) {
      setBusy(false);
      setError("La connexion avec Google n'a pas abouti. Réessaie.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setInfo(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (password.length < 8) return setError("Le mot de passe doit contenir au moins 8 caractères.");
    const displayName = name.trim().slice(0, 80) || normalizedEmail.split("@")[0];

    if (!HAS_SUPABASE) return enterDemo(displayName, normalizedEmail);

    setBusy(true);
    const auth = createClient().auth;
    if (mode === "signin") {
      const { data, error: signInErr } = await auth.signInWithPassword({ email: normalizedEmail, password });
      setBusy(false);
      if (signInErr || !data.user) return setError("Email ou mot de passe incorrect.");
      // Le rôle exact ('student' ou 'admin') est chargé depuis PostgreSQL via onAuthStateChange / loadUserAndSquads.
      signIn({ id: data.user.id, name: displayName, email: normalizedEmail, role: "student" });
      router.push(safeNext);
      return;
    }

    const callbackUrl = new URL("/auth/callback", window.location.origin);
    const { data, error: signUpErr } = await auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: { full_name: displayName },
        emailRedirectTo: callbackUrl.toString(),
      },
    });
    setBusy(false);
    if (signUpErr) {
      const msg = signUpErr.message.toLowerCase();
      if (msg.includes("already registered") || msg.includes("already exists")) {
        return setError("Un compte existe déjà avec cet email. Connecte-toi ou clique sur « Continuer avec Google ».");
      }
      if (msg.includes("rate limit") || msg.includes("too many")) {
        return setError("Trop de tentatives d'envoi d'email. Utilise « Continuer avec Google » ou réessaie dans quelques minutes.");
      }
      if (msg.includes("password")) {
        return setError("Mot de passe refusé : choisis un mot de passe plus sûr (8+ caractères, lettres et chiffres).");
      }
      return setError(`Inscription impossible : ${signUpErr.message}`);
    }

    if (!data.session) {
      setInfo("Compte créé ! Vérifie ta boîte mail pour confirmer ton adresse avant de te connecter.");
      setMode("signin");
      setPassword("");
      return;
    }

    signIn({ id: data.user?.id, name: displayName, email: normalizedEmail, role: "student" });
    router.push(safeNext);
  }

  return (
    <div className="stagger mx-auto flex min-h-dvh max-w-sm flex-col justify-center py-10">
      <Logo variant="banner" className="mb-8" />
      <h1 className="text-[26px] font-bold tracking-tight">{mode === "signin" ? "Connecte-toi" : "Crée ton compte"}</h1>
      <p className="mt-1 text-sm text-dust">Cinq titulaires, un remplaçant, un entraîneur : ton équipe t&apos;attend sur le bitume.</p>

      <button type="button" className="btn mt-6 w-full bg-white text-black disabled:opacity-60" disabled={busy} onClick={withGoogle}>
        <GoogleMark /> {busy ? "Redirection vers Google…" : "Continuer avec Google"}
      </button>

      <div className="my-5 flex items-center gap-3 text-xs text-dust">
        <span className="h-px flex-1 bg-white/15" /> ou avec ton email <span className="h-px flex-1 bg-white/15" />
      </div>

      <form onSubmit={submit} className="space-y-3">
        {mode === "signup" && (
          <label className="block text-sm font-semibold">
            Nom complet
            <input
              className="field mt-1.5 font-normal"
              autoComplete="name"
              maxLength={80}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        <label className="block text-sm font-semibold">
          Email
          <input
            className="field mt-1.5 font-normal"
            type="email"
            autoComplete="email"
            required
            placeholder="prenom.nom@ecole.ma"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block text-sm font-semibold">
          Mot de passe
          <input
            className="field mt-1.5 font-normal"
            type="password"
            minLength={8}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {info && (
          <p role="status" className="rounded-[16px] bg-marker/15 px-3.5 py-2.5 text-sm text-marker">
            {info}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-spray">
            {error}
          </p>
        )}
        <button className="btn btn-primary w-full" disabled={busy}>
          {mode === "signin" ? "Se connecter" : "Créer mon compte"}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-dust">
        {mode === "signin" ? "Pas encore de compte ?" : "Déjà inscrit ?"}{" "}
        <button
          type="button"
          className="font-semibold text-marker"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError(null);
            setInfo(null);
          }}
        >
          {mode === "signin" ? "Créer un compte" : "Se connecter"}
        </button>
      </p>
      <p className="mt-8 text-center text-sm">
        <Link href="/matchs" className="text-dust underline underline-offset-4">
          Voir les matchs sans compte
        </Link>
      </p>
      <p className="mt-3 text-center text-xs text-dust">
        En te connectant, tu acceptes notre{" "}
        <Link href="/confidentialite" className="underline underline-offset-2">
          politique de confidentialité
        </Link>
        .
      </p>
    </div>
  );
}
