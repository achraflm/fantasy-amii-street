"use client";

// Autorisation des notifications du navigateur et abonnement push (Web Push + VAPID).
// - Dans l'application ouverte, les annonces arrivent par Supabase Realtime (voir store.ts).
// - Application fermée / téléphone verrouillé : le service worker (public/sw.js) affiche le push envoyé par le serveur.

import { HAS_SUPABASE, createClient } from "./supabase/client";
import type { Notice } from "./types";

export type PermissionState = "unsupported" | "default" | "denied" | "granted";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? "";

export function notificationPermission(): PermissionState {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission as PermissionState;
}

/** iPhone / iPad dans Safari sans installation : iOS n'autorise les notifications qu'une fois l'app ajoutée à l'écran d'accueil. */
export function needsIosInstall(): boolean {
  if (typeof window === "undefined") return false;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/**
 * Demande l'autorisation, puis abonne cet appareil aux push si tout est prêt :
 * Supabase configuré, clé VAPID publique fournie, compte connecté et service worker actif (build de production).
 */
export async function enableNotifications(): Promise<{ permission: PermissionState; push: boolean }> {
  if (notificationPermission() === "unsupported") return { permission: "unsupported", push: false };
  const permission = (await Notification.requestPermission()) as PermissionState;
  if (permission !== "granted") return { permission, push: false };
  return { permission, push: await subscribeToPush() };
}

/** Réabonne silencieusement un appareil déjà autorisé (après connexion ou changement de compte). */
export async function subscribeToPush(): Promise<boolean> {
  if (!HAS_SUPABASE || !VAPID_PUBLIC_KEY || notificationPermission() !== "granted" || !("serviceWorker" in navigator)) return false;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration || !("pushManager" in registration)) return false;
    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(VAPID_PUBLIC_KEY) }));
    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return false;
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return false;
    const { error } = await supabase.rpc("save_push_subscription", {
      p_endpoint: json.endpoint,
      p_p256dh: json.keys.p256dh,
      p_auth: json.keys.auth,
    });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Notification système pour une annonce reçue pendant que l'application est ouverte mais en arrière-plan.
 * Même `tag` que le push du serveur : si les deux arrivent, le système n'en garde qu'une.
 */
export async function showSystemNotice(notice: Notice) {
  if (notificationPermission() !== "granted" || document.visibilityState === "visible") return;
  const options: NotificationOptions = { body: notice.body, tag: notice.id, icon: "/icons/icon-192.png", data: { url: notice.url } };
  try {
    const registration = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (registration) await registration.showNotification(notice.title, options);
    else new Notification(notice.title, options);
  } catch {
    // Certains navigateurs refusent `new Notification` hors service worker : la cloche suffit.
  }
}
