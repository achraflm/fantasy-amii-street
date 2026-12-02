import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Confidentialité" };

/** Politique de confidentialité (lien exigé par Google pour la connexion « Continuer avec Google »). */
export default function Page() {
  return (
    <article className="mx-auto max-w-2xl space-y-6 pb-6 text-[15px] leading-relaxed text-chalk/90">
      <header>
        <h1 className="text-[30px] font-bold tracking-tight text-chalk">Confidentialité</h1>
        <p className="mt-1 text-sm text-dust">Fantasy Arti Street, jeu de l&apos;Arti Street League organisé par l&apos;AMII. Mise à jour le 2 décembre 2026.</p>
      </header>

      <section className="card space-y-2 p-5">
        <h2 className="text-lg font-bold text-chalk">Ce que nous enregistrons</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Ton nom et ton adresse e-mail, fournis par Google ou saisis à l&apos;inscription.</li>
          <li>Le nom de ton équipe fantasy, tes compositions par journée, tes transferts et tes points.</li>
          <li>Si tu actives les notifications : l&apos;identifiant technique de ton appareil pour recevoir les annonces de journée.</li>
        </ul>
        <p className="text-dust">Nous ne lisons ni tes contacts, ni tes fichiers, ni rien d&apos;autre de ton compte Google.</p>
      </section>

      <section className="card space-y-2 p-5">
        <h2 className="text-lg font-bold text-chalk">À quoi ça sert</h2>
        <p>Uniquement à faire fonctionner le jeu : te connecter, enregistrer ton équipe, calculer tes points et afficher le classement.</p>
        <p>
          Le classement public montre ton nom et le nom de ton équipe, <strong className="text-chalk">jamais ton adresse e-mail</strong>. Pas de publicité, et
          aucune donnée n&apos;est vendue ni partagée avec des tiers.
        </p>
      </section>

      <section className="card space-y-2 p-5">
        <h2 className="text-lg font-bold text-chalk">Où sont les données</h2>
        <p>
          Les comptes et les équipes sont stockés chez Supabase (base de données et connexion), le site est hébergé par Vercel. Seuls les organisateurs du tournoi
          ont un accès administrateur.
        </p>
      </section>

      <section className="card space-y-2 p-5">
        <h2 className="text-lg font-bold text-chalk">Combien de temps</h2>
        <p>Pendant le tournoi, puis jusqu&apos;à la publication du classement final. Ensuite, les comptes peuvent être supprimés à la demande.</p>
      </section>

      <section className="card space-y-2 p-5">
        <h2 className="text-lg font-bold text-chalk">Tes droits</h2>
        <p>
          Tu peux demander à consulter, corriger ou supprimer tes données à tout moment auprès des organisateurs de l&apos;Arti Street League (AMII). Supprimer ton
          compte retire aussi ton équipe du classement.
        </p>
      </section>

      <p className="text-center text-sm">
        <Link href="/" className="text-dust underline underline-offset-4">
          Retour à l&apos;accueil
        </Link>
      </p>
    </article>
  );
}
