"use client";

import { useState } from "react";
import Crest from "@/components/Crest";
import { CheckIcon, ChevronIcon, ImageIcon, UploadIcon } from "@/components/Icons";
import Jersey from "@/components/Jersey";
import Sheet from "@/components/Sheet";
import { matchTeamByFilename, prepareLogo } from "@/lib/image";
import { toast, updateTeam, updateTeams, type AppState } from "@/lib/store";
import type { Team } from "@/lib/types";

const STORAGE_FULL = "Logo affiché, mais le stockage de cet appareil est plein : il ne sera pas gardé après rechargement.";

interface Report {
  imported: string[];
  unknown: string[];
  failed: string[];
}

function TeamEditor({ team, onClose }: { team: Team; onClose: () => void }) {
  const [primary, setPrimary] = useState(team.kit_primary_color);
  const [secondary, setSecondary] = useState(team.kit_secondary_color);
  const [busy, setBusy] = useState(false);
  const colorsChanged = primary !== team.kit_primary_color || secondary !== team.kit_secondary_color;

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const logo = await prepareLogo(file);
      setPrimary(logo.colors[0]);
      setSecondary(logo.colors[1]);
      const stored = updateTeam(team.id, { logo_url: logo.dataUrl, kit_primary_color: logo.colors[0], kit_secondary_color: logo.colors[1] });
      toast(stored ? "Logo importé, couleurs du maillot détectées" : STORAGE_FULL, stored ? "ok" : "error");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Import impossible.", "error");
    }
    setBusy(false);
  }

  return (
    <Sheet title={team.name} onClose={onClose}>
      <div className="flex items-center justify-center gap-6 rounded-[22px] bg-black/25 py-6">
        <span key={team.logo_url ?? "none"} className="pop">
          <Crest team={{ ...team, kit_primary_color: primary, kit_secondary_color: secondary }} size={84} />
        </span>
        <Jersey primary={primary} secondary={secondary} size={84} print={team.short_name} label="Aperçu du maillot" />
      </div>

      <div className="mt-4 grid gap-2.5">
        <label className={`btn btn-primary cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>
          <UploadIcon size={18} /> {team.logo_url ? "Remplacer le logo" : "Importer le logo"}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        {team.logo_url && (
          <button
            className="btn btn-danger"
            onClick={() => {
              updateTeam(team.id, { logo_url: null });
              toast("Logo retiré");
            }}
          >
            Retirer le logo
          </button>
        )}
      </div>
      <p className="mt-2.5 text-xs text-dust">PNG à fond transparent conseillé. L&apos;image est réduite à 256 px pour rester légère.</p>

      <h3 className="mt-6 mb-2 text-sm font-semibold">Couleurs du maillot</h3>
      <div className="grid grid-cols-2 gap-2.5">
        {(
          [
            ["Principale", primary, setPrimary],
            ["Secondaire", secondary, setSecondary],
          ] as const
        ).map(([label, value, setValue]) => (
          <label key={label} className="flex items-center gap-3 rounded-[16px] bg-black/25 p-2.5 text-sm font-semibold">
            <input
              type="color"
              value={value}
              onChange={(e) => setValue(e.target.value.toUpperCase())}
              className="size-10 shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0"
            />
            <span>
              {label}
              <span className="tabular block text-xs font-normal text-dust">{value}</span>
            </span>
          </label>
        ))}
      </div>
      <button
        className="btn btn-ghost mt-3 w-full"
        disabled={!colorsChanged}
        onClick={() => {
          updateTeam(team.id, { kit_primary_color: primary, kit_secondary_color: secondary });
          toast("Couleurs enregistrées");
        }}
      >
        Enregistrer les couleurs
      </button>
    </Sheet>
  );
}

/** Équipes : import des logos (un par un ou en lot) et couleurs des maillots. */
export default function TeamsSection({ state }: { state: AppState }) {
  const [teamId, setTeamId] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const team = state.teams.find((t) => t.id === teamId);
  const withLogo = state.teams.filter((t) => t.logo_url).length;

  async function importMany(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const result: Report = { imported: [], unknown: [], failed: [] };
    const patches = new Map<string, Partial<Team>>();
    for (const file of Array.from(files)) {
      const target = matchTeamByFilename(file.name, state.teams);
      if (!target) {
        result.unknown.push(file.name);
        continue;
      }
      try {
        const logo = await prepareLogo(file);
        patches.set(target.id, { logo_url: logo.dataUrl, kit_primary_color: logo.colors[0], kit_secondary_color: logo.colors[1] });
        result.imported.push(target.name);
      } catch {
        result.failed.push(file.name);
      }
    }
    const stored = patches.size ? updateTeams(patches) : true;
    setReport(result);
    setBusy(false);
    if (!stored) toast(STORAGE_FULL, "error");
    else if (result.imported.length) toast(`${result.imported.length} logo${result.imported.length > 1 ? "s" : ""} importé${result.imported.length > 1 ? "s" : ""}`);
  }

  return (
    <div className="space-y-5">
      <section className="card p-4">
        <div className="flex items-center gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-white/12 text-marker">
            <ImageIcon />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Importer ou remplacer plusieurs logos</p>
            <p className="text-[13px] text-dust">
              {withLogo} équipe{withLogo > 1 ? "s" : ""} sur {state.teams.length} {withLogo > 1 ? "ont leur logo" : "a son logo"}
            </p>
          </div>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/12">
          <div
            className="h-full rounded-full bg-gradient-to-r from-spray to-marker transition-[width] duration-700 ease-[var(--ease-out-soft)]"
            style={{ width: `${(withLogo / state.teams.length) * 100}%` }}
          />
        </div>
        <p className="mt-3 text-[13px] text-dust">
          Nomme chaque fichier avec le sigle ou le nom de l&apos;équipe, par exemple <span className="text-chalk">MOG.png</span> ou{" "}
          <span className="text-chalk">celtic.png</span>. Chaque logo est rangé dans la bonne équipe et les couleurs du maillot sont détectées.
        </p>
        <label className={`btn btn-primary mt-3.5 w-full cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>
          <UploadIcon size={18} /> {busy ? "Import en cours" : "Choisir les fichiers"}
          <input type="file" multiple accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={(e) => importMany(e.target.files)} />
        </label>

        {report && (
          <div className="fade-in mt-3.5 space-y-1.5 rounded-[16px] bg-black/25 p-3.5 text-[13px]" role="status">
            {report.imported.length > 0 && (
              <p>
                <strong>
                  {report.imported.length} logo{report.imported.length > 1 ? "s" : ""} importé{report.imported.length > 1 ? "s" : ""} :
                </strong>{" "}
                <span className="text-dust">{report.imported.join(", ")}</span>
              </p>
            )}
            {report.unknown.length > 0 && (
              <p className="text-spray">
                Équipe non reconnue pour : {report.unknown.join(", ")}. Renomme ces fichiers avec le sigle de l&apos;équipe, ou importe-les depuis la fiche de l&apos;équipe.
              </p>
            )}
            {report.failed.length > 0 && <p className="text-spray">Fichiers illisibles : {report.failed.join(", ")}. Utilise un PNG, un JPG ou un WebP.</p>}
          </div>
        )}
      </section>

      <ul className="card overflow-hidden">
        {state.teams.map((t) => (
          <li key={t.id} className="border-b border-white/8 last:border-0">
            <button onClick={() => setTeamId(t.id)} className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors active:bg-white/8">
              <Crest team={t} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{t.name}</span>
                <span className="flex items-center gap-1 text-xs text-dust">
                  {t.short_name}, {t.logo_url ? "logo en place" : "écusson provisoire"}
                  {t.logo_url && <CheckIcon size={13} strokeWidth={3} className="text-marker" />}
                </span>
              </span>
              <span className="flex shrink-0 gap-1" aria-hidden>
                <span className="size-4 rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.3)]" style={{ background: t.kit_primary_color }} />
                <span className="size-4 rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.3)]" style={{ background: t.kit_secondary_color }} />
              </span>
              <ChevronIcon size={17} className="text-dust" />
            </button>
          </li>
        ))}
      </ul>

      {team && <TeamEditor key={team.id} team={team} onClose={() => setTeamId(null)} />}
    </div>
  );
}
