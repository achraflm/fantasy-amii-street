// Annonces de journée et notifications push, côté serveur uniquement (routes /api/admin/*).
// Tout passe par la session de l'admin (RLS) : aucune clé service_role n'est nécessaire.

import type { SupabaseClient } from "@supabase/supabase-js";
import webpush from "web-push";

export type NoticeKind = "round" | "reminder" | "info";

export interface NoticeInput {
  kind: NoticeKind;
  title: string;
  body: string;
  url: string;
  phase_id?: string | null;
}

export interface PublishResult {
  notice_id: string | null;
  /** false si les clés VAPID ne sont pas configurées : la notification reste visible dans l'application. */
  push_enabled: boolean;
  push_sent: number;
  error?: string;
}

// Les dates des messages sont écrites à l'heure du Maroc, quel que soit le fuseau du serveur (UTC sur Vercel).
const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Casablanca" });
const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Casablanca" });
export const deadlineText = (iso: string) => `${dayFmt.format(new Date(iso))} à ${timeFmt.format(new Date(iso))}`;

/** Message envoyé quand l'admin publie le calendrier d'une journée. */
export function roundAnnouncement(phase: { id: string; name: string; deadline_at: string }, matchCount: number): NoticeInput {
  return {
    kind: "round",
    title: `${phase.name} annoncée`,
    body: `${matchCount} ${matchCount > 1 ? "matchs" : "match"} au programme. Tu peux modifier ton équipe jusqu'au ${deadlineText(phase.deadline_at)}.`,
    url: "/equipe",
    phase_id: phase.id,
  };
}

/** Rappel avant la deadline d'une journée. */
export function deadlineReminder(phase: { id: string; name: string; deadline_at: string }): NoticeInput {
  return {
    kind: "reminder",
    title: `${phase.name} : dernière ligne droite`,
    body: `Les équipes se verrouillent le ${deadlineText(phase.deadline_at)}. Vérifie la tienne.`,
    url: "/equipe",
    phase_id: phase.id,
  };
}

/** Enregistre la notification pour tout le monde, puis l'envoie en push aux appareils abonnés. */
export async function publishNotice(supabase: SupabaseClient, input: NoticeInput): Promise<PublishResult> {
  const { data: notice, error } = await supabase
    .from("notifications")
    .insert({ kind: input.kind, title: input.title, body: input.body, url: input.url, phase_id: input.phase_id ?? null })
    .select("id")
    .single();
  if (error || !notice) {
    return { notice_id: null, push_enabled: false, push_sent: 0, error: error?.message ?? "Notification non enregistrée." };
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return { notice_id: notice.id, push_enabled: false, push_sent: 0 };

  webpush.setVapidDetails(process.env.VAPID_SUBJECT?.trim() || "https://fantasy-arti-street.vercel.app", publicKey, privateKey);

  const { data: subs } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth");
  const payload = JSON.stringify({ id: notice.id, title: input.title, body: input.body, url: input.url });

  const results = await Promise.allSettled(
    (subs ?? []).map((s) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 24 * 3600, urgency: "high" }),
    ),
  );

  // 404 / 410 : l'appareil s'est désabonné ou l'application a été désinstallée, on nettoie.
  const expired = (subs ?? [])
    .filter((_, i) => {
      const r = results[i];
      const code = r.status === "rejected" ? (r.reason as { statusCode?: number })?.statusCode : undefined;
      return code === 404 || code === 410;
    })
    .map((s) => s.id);
  if (expired.length) await supabase.from("push_subscriptions").delete().in("id", expired);

  return { notice_id: notice.id, push_enabled: true, push_sent: results.filter((r) => r.status === "fulfilled").length };
}
