"use client";

import { useState } from "react";
import { z } from "zod";
import { BellIcon, UploadIcon } from "@/components/Icons";
import { fmtDay, fmtTime } from "@/lib/format";
import { phaseImportSchema, type PhaseImport } from "@/lib/schemas";
import { importPhase, notifyPhase, toast, type AppState } from "@/lib/store";
import { useNow } from "@/lib/useNow";

z.config(z.locales.fr());

const EXAMPLE = JSON.stringify(
  {
    phase_name: "Huitièmes de finale",
    order_index: 4,
    deadline_at: "2026-12-14T13:00:00Z",
    matches: [
      { home_team_short: "MOG", away_team_short: "CEL", kickoff_at: "2026-12-14T14:00:00Z" },
      { home_team_short: "AZZ", away_team_short: "NEX", kickoff_at: "2026-12-14T14:40:00Z" },
    ],
  },
  null,
  2,
);

/**
 * Calendrier : phases existantes et import d'une phase au format JSON (cahier des charges §5.2).
 * Importer le calendrier d'une journée, c'est l'annoncer : équipes reportées et notification à tous.
 */
export default function CalendarSection({ state }: { state: AppState }) {
  const now = useNow();
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState<PhaseImport | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const byShort = new Map(state.teams.map((t) => [t.short_name.toUpperCase(), t]));

  function check(source: string) {
    setPreview(null);
    let json: unknown;
    try {
      json = JSON.parse(source);
    } catch {
      return setErrors(["Ce fichier n'est pas un JSON valide. Vérifie les virgules et les guillemets."]);
    }
    const result = phaseImportSchema.safeParse(json);
    if (!result.success) return setErrors(result.error.issues.map((i) => `${i.path.join(".") || "fichier"} : ${i.message}`));
    const unknown = new Set<string>();
    for (const m of result.data.matches)
      for (const s of [m.home_team_short, m.away_team_short]) if (!byShort.has(s.toUpperCase())) unknown.add(s);
    if (unknown.size) return setErrors([`Sigle d'équipe inconnu : ${[...unknown].join(", ")}. Utilise les sigles de la liste des équipes.`]);
    setErrors([]);
    setPreview(result.data);
  }

  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-2.5 px-1 text-[19px] font-bold tracking-tight">Phases du tournoi</h2>
        <ul className="card overflow-hidden">
          {state.phases.map((p) => {
            const count = state.matches.filter((m) => m.phase_id === p.id).length;
            const locked = p.deadline_at <= now;
            const status = locked ? "Verrouillée" : count ? "Annoncée" : "Pas annoncée";
            return (
              <li key={p.id} className="border-b border-white/8 px-4 py-3 last:border-0">
                <div className="flex items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{p.name}</span>
                    <span className="block text-xs text-dust">
                      {count
                        ? `Deadline ${fmtDay(p.deadline_at).toLowerCase()} à ${fmtTime(p.deadline_at)}, ${count} matchs`
                        : "Pas encore de calendrier : l'importer annonce la journée."}
                    </span>
                  </span>
                  <span className={`chip ${locked ? "text-dust" : count ? "text-marker" : "text-sky"}`}>{status}</span>
                </div>
                {!locked && count > 0 && (
                  <button
                    className="mt-2.5 flex items-center gap-1.5 text-[13px] font-semibold text-marker disabled:opacity-50"
                    disabled={busy === p.id}
                    onClick={async () => {
                      setBusy(p.id);
                      const res = await notifyPhase(p.id);
                      setBusy(null);
                      if (!res.ok) return toast(res.error ?? "Rappel impossible", "error");
                      toast(res.push ? `Rappel envoyé sur ${res.push} appareils` : "Rappel envoyé");
                    }}
                  >
                    <BellIcon size={15} /> {busy === p.id ? "Envoi…" : "Envoyer un rappel de deadline"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-3.5">
        <div className="px-1">
          <h2 className="text-[19px] font-bold tracking-tight">Importer une phase</h2>
          <p className="mt-1 text-sm text-dust">
            Fichier <span className="text-chalk">.json</span> avec le nom de la phase, son ordre, la deadline et les matchs. Rien n&apos;est enregistré tant que le fichier
            n&apos;est pas validé. L&apos;import annonce la journée : chaque participant reçoit une notification et retrouve son équipe précédente, modifiable
            jusqu&apos;à la deadline.
          </p>
        </div>

        <label className="card flex cursor-pointer flex-col items-center gap-1.5 p-6 text-center transition-transform active:scale-[0.98]">
          <span className="grid size-12 place-items-center rounded-full bg-white/12 text-marker">
            <UploadIcon />
          </span>
          <span className="mt-1 font-semibold">Choisir un fichier JSON</span>
          <span className="text-xs text-dust">ou colle son contenu ci-dessous</span>
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const content = await file.text();
              setText(content);
              check(content);
            }}
          />
        </label>

        <label className="block text-sm font-semibold">
          Contenu du fichier
          <textarea
            className="field mt-1.5 h-48 py-3 font-mono text-[12.5px] leading-relaxed font-normal"
            spellCheck={false}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPreview(null);
              setErrors([]);
            }}
          />
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            className="btn btn-ghost"
            onClick={() => {
              setText(EXAMPLE);
              setPreview(null);
              setErrors([]);
            }}
          >
            Charger un exemple
          </button>
          <button className="btn btn-primary" disabled={!text.trim()} onClick={() => check(text)}>
            Vérifier le fichier
          </button>
        </div>

        {errors.length > 0 && (
          <div role="alert" className="fade-in rounded-[20px] bg-spray/12 p-4 text-sm shadow-[inset_0_0_0_1px_rgb(255_79_190/0.45)]">
            <p className="font-semibold text-spray">Le fichier ne peut pas être importé</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {preview && (
          <div className="card pop p-4">
            <p className="font-semibold">{preview.phase_name}</p>
            <p className="text-sm text-dust">
              Deadline le {fmtDay(Date.parse(preview.deadline_at)).toLowerCase()} à {fmtTime(Date.parse(preview.deadline_at))}
            </p>
            <ul className="mt-3 border-t border-white/10 text-sm">
              {preview.matches.map((m, i) => (
                <li key={i} className="flex justify-between gap-3 border-b border-white/8 py-2.5 last:border-0">
                  <span className="truncate">
                    {byShort.get(m.home_team_short.toUpperCase())!.name} <span className="text-dust">contre</span>{" "}
                    {byShort.get(m.away_team_short.toUpperCase())!.name}
                  </span>
                  <span className="tabular shrink-0 text-dust">{fmtTime(Date.parse(m.kickoff_at))}</span>
                </li>
              ))}
            </ul>
            <button
              className="btn btn-primary mt-4 w-full"
              onClick={async () => {
                const res = await importPhase(preview);
                if (!res.ok) {
                  toast(res.error ?? "Import impossible", "error");
                  return;
                }
                if (res.warnings?.length) toast(`Calendrier importé, mais : ${res.warnings.join(" ; ")}`, "error");
                else toast(`${preview.phase_name} annoncée, participants notifiés`);
                setPreview(null);
                setText("");
              }}
            >
              Importer et annoncer ({preview.matches.length} matchs)
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
