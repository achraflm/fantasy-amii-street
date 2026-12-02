# Fantasy Arti Street : application web (PWA)

Interface du fantasy football de l'Arti Street League (tournoi 5 contre 5, AMII). Next.js 16, TypeScript, Tailwind CSS 4.

## Lancer en local

```bash
npm install
npm run dev
```

Puis ouvrir http://localhost:3000. `npm run build` vérifie les types et génère la version de production.

## Écrans

| Route | Écran |
| --- | --- |
| `/` | Accueil : prochaine deadline, match en direct, mes points, classement |
| `/equipe` | Mon équipe : terrain 5 titulaires + 1 remplaçant, budget, choix des joueurs |
| `/matchs` | Calendrier et résultats par phase |
| `/classement` | Classement général ou par phase, recherche |
| `/clubs` | Les 32 équipes et leurs effectifs |
| `/profil` | Compte, règles et barème, installation de l'app |
| `/connexion` | Connexion email / mot de passe et Google |
| `/admin` | Administration : vue d'ensemble, saisie des matchs en direct, équipes et logos, joueurs, calendrier JSON, barème |

## Données de démonstration

Tant que Supabase n'est pas branché, l'app tourne sur des données générées dans `src/lib/demo.ts` :
les 32 équipes sont les vraies, mais les joueurs, les matchs, les scores et les participants sont fictifs.
`src/lib/store.ts` reproduit côté navigateur la logique du backend (points, scores, clean sheets, verrouillage)
et sera à remplacer par les appels Supabase. Les types de `src/lib/types.ts` suivent les colonnes de la base.

La connexion passe en mode réel dès que `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` sont définies.

## Identité visuelle

Interface « verre » façon iOS : panneaux translucides (`.card`, `.glass`, `.glass-bar`) posés sur un fond de halos colorés
aux couleurs des affiches (rose, jaune, bleu). Tout est défini dans `src/app/globals.css` : couleurs, verre, boutons, animations.
Sur les appareils Apple l'app utilise la police système ; ailleurs, Inter.

- Logo : `public/brand/logo.webp`, le logo officiel à fond transparent. Pour le remplacer, déposer un nouveau fichier au même nom.
- Animations : arrivée des écrans et des blocs en cascade, onglet actif qui glisse, compteurs de points, rebond des maillots et des scores, feuilles modales. Elles sont coupées si l'appareil demande moins d'animations.

## Logos des équipes

Les 32 logos officiels sont dans `public/teams/<sigle>.webp` (256 px, fond transparent) et sont reliés aux équipes dans
`src/lib/demo.ts`, avec les deux couleurs de maillot choisies d'après chaque logo. Pour les régénérer depuis les PNG d'origine :

```bash
node scripts/import-team-logos.mjs ../teams/teams
```

Les organisateurs peuvent aussi remplacer un logo ou ajuster un maillot dans Administration > Équipes, un par un ou en lot
(chaque fichier est rangé d'après son nom : `MOG.png`, `celtic.png`…). Ces modifications sont gardées dans le navigateur
(`localStorage`) ; avec Supabase, `updateTeam` dans `src/lib/store.ts` devra envoyer le fichier dans Storage et enregistrer
son URL dans `teams.logo_url`.

## PWA

- `src/app/manifest.ts` : manifeste (nom, couleurs, icônes, raccourcis)
- `public/sw.js` : service worker (cache des fichiers statiques, page hors ligne), actif en production uniquement
- `node scripts/make-icons.mjs` : régénère les icônes de `public/icons`
