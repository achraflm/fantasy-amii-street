"use client";

import Link from "next/link";
import { useState } from "react";
import { fmtAgo } from "@/lib/format";
import { enableNotifications, needsIosInstall, notificationPermission, type PermissionState } from "@/lib/push";
import { markNoticesSeen, toast, unreadNotices, type AppState } from "@/lib/store";
import type { Notice } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { BellIcon } from "./Icons";
import Sheet from "./Sheet";

const KIND_LABEL: Record<Notice["kind"], string> = {
  round: "Journée annoncée",
  reminder: "Rappel",
  info: "Info",
};

/** Bloc d'autorisation : on explique avant de déclencher la demande du navigateur. */
function PermissionCard() {
  const [permission, setPermission] = useState<PermissionState>(notificationPermission);
  const [busy, setBusy] = useState(false);

  if (permission === "granted") return null;
  if (needsIosInstall()) {
    return (
      <div className="mb-4 rounded-[20px] bg-white/8 p-4 text-sm">
        <p className="font-semibold">Recevoir les annonces sur ton iPhone</p>
        <p className="mt-1 text-dust">Ajoute d&apos;abord l&apos;app à ton écran d&apos;accueil (Partager, puis « Sur l&apos;écran d&apos;accueil »), ouvre-la depuis l&apos;icône et reviens ici.</p>
      </div>
    );
  }
  if (permission === "unsupported") return null;
  if (permission === "denied") {
    return (
      <p className="mb-4 rounded-[20px] bg-white/8 p-4 text-sm text-dust">
        Les notifications sont bloquées pour ce site. Autorise-les dans les réglages du navigateur pour être prévenu des prochaines journées.
      </p>
    );
  }
  return (
    <div className="mb-4 rounded-[20px] bg-gradient-to-br from-spray/20 to-marker/15 p-4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]">
      <p className="font-semibold">Être prévenu à chaque journée</p>
      <p className="mt-1 text-sm text-dust">Une alerte quand une journée est annoncée et avant la deadline, même app fermée.</p>
      <button
        className="btn btn-primary mt-3 min-h-[42px] w-full text-sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const result = await enableNotifications();
          setBusy(false);
          setPermission(result.permission);
          if (result.permission === "granted") toast("Notifications activées");
        }}
      >
        {busy ? "Activation…" : "Activer les notifications"}
      </button>
    </div>
  );
}

/** Cloche de l'en-tête : nombre d'annonces non lues et liste des notifications. */
export default function NoticeBell({ state }: { state: AppState }) {
  const [open, setOpen] = useState(false);
  const unread = unreadNotices(state);
  const now = useNow();

  return (
    <>
      <button
        onClick={() => {
          setOpen(true);
          markNoticesSeen();
        }}
        aria-label={unread ? `Notifications, ${unread} non lue${unread > 1 ? "s" : ""}` : "Notifications"}
        className="relative grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-chalk transition-transform active:scale-90"
      >
        <BellIcon size={19} />
        {unread > 0 && (
          <span
            key={unread}
            className="pop tabular absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-spray px-1 text-[10.5px] font-bold text-white shadow-[0_0_0_2px_var(--color-wall)]"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <Sheet title="Notifications" onClose={() => setOpen(false)}>
          <PermissionCard />
          {state.notices.length === 0 ? (
            <p className="py-8 text-center text-sm text-dust">Aucune notification pour l&apos;instant. Tu seras prévenu dès l&apos;annonce de la prochaine journée.</p>
          ) : (
            <ul>
              {state.notices.map((n) => (
                <li key={n.id} className="border-b border-white/8 last:border-0">
                  <Link href={n.url} onClick={() => setOpen(false)} className="flex gap-3 py-3 transition-opacity active:opacity-70">
                    <span
                      aria-hidden
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${n.kind === "round" ? "bg-marker" : n.kind === "reminder" ? "bg-spray" : "bg-sky"}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="text-xs font-semibold text-dust">{KIND_LABEL[n.kind]}</span>
                        <span className="shrink-0 text-xs text-dust">{fmtAgo(n.created_at, now)}</span>
                      </span>
                      <span className="mt-0.5 block font-semibold">{n.title}</span>
                      {n.body && <span className="mt-0.5 block text-sm text-dust">{n.body}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Sheet>
      )}
    </>
  );
}
