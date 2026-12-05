# Fantasy Arti Street (fantasy-amii-street)

Plateforme web (PWA) de Fantasy Football 5vs5 dédiée à l'Arti Street League (AMII), inspirée de la Fantasy Premier League.

## Architecture du dépôt

- `web/` : Application Next.js 16 (App Router, TypeScript, Tailwind CSS 4, PWA)
- `supabase/migrations/` : Schéma PostgreSQL, RPC, triggers de calcul automatique des points, politiques RLS, Storage et seeds :
  - `0001_init.sql` : tables principales, index, `save_fantasy_squad`, triggers `match_events`, `finish_match`, RLS
  - `0002_frontend_alignment.sql` : colonnes front, vue `public_leaderboard`, RPC `start_match`, bucket Storage `team-logos`, Realtime, seed des 32 équipes
  - `0003_seed_players.sql` : seed des joueurs réels initialisés à **5.0 M** (1 gardien provisoire parmi 6 par équipe)
  - `0004_coaches.sql` : ajout du poste **Entraîneur (`COACH`)**, barème dynamique en fin de match (défaite 0, nul +1, victoire +2, +1 par palier de 2 buts d'écart) et seed des entraîneurs réels
  - `0005_transfers.sql` : règle des transferts façon FPL (1 transfert gratuit par journée, cumulable jusqu'à 5 max, `-4 pts` par transfert supplémentaire)
  - `0006_security_hardening.sql` : durcissement sécurité (masquage PII des emails, trigger anti-triche sur `profiles`, verrouillage des écritures directes sur `fantasy_squads`, metadata Google OAuth)
  - `0007_preseason_and_budget35.sql` : budget à **35 M** et phase initiale `Journée 1` ouverte avant les matchs (création/modifications illimitées sans pénalité avant la 1ère deadline)
  - `0008_captain.sql` : choix d'un **Capitaine (`C`)** parmi les 5 titulaires avec **points doublés (×2)**
  - `0009_player_crud_limits.sql` : dédoublonnage des joueurs + quotas **6 joueurs max + 1 coach max** par équipe
  - `0010_rounds_notifications.sql` : annonce des journées (report automatique de l'équipe précédente sur la nouvelle journée, aussi garanti au coup d'envoi), table `notifications` (Realtime) et abonnements push `push_subscriptions`
  - `0011_fix_coach_ghosts.sql` : nettoyage après une ancienne version de 0004 (entraîneurs dupliqués en joueurs à 0 M, entraîneur enregistré comme gardien, textes mal encodés) ; sans effet sur une base propre
  - `0012_squad_pick_order.sql` : ordre d'enregistrement des joueurs (`pick_order`), pour que l'équipe se réaffiche telle que l'étudiant l'a placée
  - `0013_fpl_scoring.sql` : barème inspiré de la FPL adapté au 5 contre 5 (but gardien 10 / joueur 5, clean sheet gardien 4 / joueur 1, arrêts, penalties, contributions défensives, bonus 3-2-1, buts encaissés) ; clean sheets et buts encaissés calculés à la clôture pour ceux qui ont joué

## Déploiement continu (GitHub → Vercel)

Si ton projet Vercel est lié à ce dépôt GitHub, **chaque `git push` sur `main` déclenche automatiquement un nouveau déploiement** sur Vercel :

1. Dans **Vercel → Project Settings → General**, vérifie que **Root Directory** est bien réglé sur `web`.
2. Dans **Vercel → Project Settings → Environment Variables**, ajoute les 2 variables suivantes (pour *Production*, *Preview* et *Development*) :
   - `NEXT_PUBLIC_SUPABASE_URL` : URL de ton projet Supabase (`https://<project-ref>.supabase.co`, disponible dans *Supabase → Project Settings → Data API*)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` : ta clé publique Supabase (`sb_publishable_...`)
   - Facultatif, pour les notifications push quand l'app est fermée : `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (secrète) et `VAPID_SUBJECT` (`mailto:` d'un contact de l'organisation). Génère la paire avec `npx web-push generate-vapid-keys`. Sans elles, les annonces restent visibles dans la cloche de l'application.
3. Redéploie depuis Vercel (ou pousse un commit sur `main`). Dès que les 2 variables sont présentes, le site passe automatiquement du mode démo au backend Supabase.

## Configuration du backend Supabase

1. **Exécuter les migrations SQL** : ouvre *Supabase → SQL Editor* et exécute dans l'ordre :
   1. `supabase/migrations/0001_init.sql`
   2. `supabase/migrations/0002_frontend_alignment.sql`
   3. `supabase/migrations/0003_seed_players.sql`
   4. `supabase/migrations/0004_coaches.sql`
   5. `supabase/migrations/0005_transfers.sql`
   6. `supabase/migrations/0006_security_hardening.sql`
   7. `supabase/migrations/0007_preseason_and_budget35.sql`
   8. `supabase/migrations/0008_captain.sql`
   9. `supabase/migrations/0009_player_crud_limits.sql`
   10. `supabase/migrations/0010_rounds_notifications.sql`
   11. `supabase/migrations/0011_fix_coach_ghosts.sql`
   12. `supabase/migrations/0012_squad_pick_order.sql`
   13. `supabase/migrations/0013_fpl_scoring.sql`
2. **Configurer l'authentification Google OAuth (étape par étape)** :
   - Dans **Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID (Web application)** :
     - **Authorized JavaScript origins** : `https://<ton-site>.vercel.app` et `http://localhost:3000`
     - **Authorized redirect URIs** : `https://<project-ref>.supabase.co/auth/v1/callback`
   - Dans **Supabase → Authentication → Providers → Google** : active Google et colle ton **Client ID** et **Client Secret**.
   - Dans **Supabase → Authentication → URL Configuration** :
     - **Site URL** : `https://<ton-site>.vercel.app`
     - **Redirect URLs** : ajoute `https://<ton-site>.vercel.app/auth/callback` et `http://localhost:3000/auth/callback`
3. **Activer un compte administrateur** : inscris-toi d'abord sur le site (`/connexion`), puis exécute dans *SQL Editor* :
   ```sql
   update public.profiles
   set role = 'admin'
   where email = 'ton-email@exemple.com';
   ```
   L'accès à `/admin` (saisie des matchs en direct, gestion des équipes/logos, joueurs, import calendrier JSON, barème) apparaîtra automatiquement dans **Profil → Administration**.

## Développement local

```bash
cd web
cp .env.example .env.local   # puis renseigner NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev
```

L'application est ensuite accessible sur `http://localhost:3000` (et l'interface organisateur sur `http://localhost:3000/admin`).

> Tant que `NEXT_PUBLIC_SUPABASE_URL` n'est pas renseignée dans `web/.env.local`, l'application fonctionne en mode démo local avec les équipes et joueurs pré-initialisés à 5M.
