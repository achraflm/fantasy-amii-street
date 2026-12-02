import { NextResponse } from "next/server";
import { publishNotice, roundAnnouncement } from "@/lib/notify";
import { phaseImportSchema } from "@/lib/schemas";
import { isSameOriginRequest } from "@/lib/security";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Importation d'une phase et de ses matchs au format JSON (cahier des charges §5.2).
 * Validé côté serveur via Zod, protection CSRF same-origin, réservé aux administrateurs.
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Requête cross-origin refusée." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON invalide." }, { status: 400 });
  }

  const parsed = phaseImportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Structure JSON invalide.", issues: parsed.error.issues.map((i) => `${i.path.join(".") || "racine"} : ${i.message}`) },
      { status: 400 },
    );
  }

  let supabase;
  try {
    supabase = await createServerSupabaseClient();
  } catch {
    return NextResponse.json({ error: "Supabase non configuré." }, { status: 503 });
  }

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userData.user.id).single();
  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "Accès réservé aux administrateurs." }, { status: 403 });
  }

  const { data: teams, error: teamsErr } = await supabase.from("teams").select("id, short_name");
  if (teamsErr || !teams) {
    return NextResponse.json({ error: "Impossible de lire les équipes." }, { status: 500 });
  }

  const byShort = new Map(teams.map((t) => [t.short_name.toUpperCase(), t.id]));
  const missing = new Set<string>();
  for (const m of parsed.data.matches) {
    for (const s of [m.home_team_short, m.away_team_short]) {
      if (!byShort.has(s.toUpperCase())) missing.add(s);
    }
  }
  if (missing.size > 0) {
    return NextResponse.json({ error: "Sigles d'équipes inconnus.", missing: [...missing] }, { status: 400 });
  }

  // Si une phase avec ce order_index existe déjà (ex. Journée 1 ouverte avant le tournoi),
  // on la met à jour pour conserver les équipes déjà créées par les étudiants.
  const { data: existingPhase } = await supabase
    .from("phases")
    .select("id")
    .eq("order_index", parsed.data.order_index)
    .maybeSingle();

  let phase: { id: string; name: string; short_label: string | null; order_index: number; deadline_at: string } | null = null;
  let createdPhase = false;

  if (existingPhase) {
    const { data: updated, error: updErr } = await supabase
      .from("phases")
      .update({
        name: parsed.data.phase_name,
        short_label: parsed.data.phase_name,
        deadline_at: parsed.data.deadline_at,
      })
      .eq("id", existingPhase.id)
      .select("id, name, short_label, order_index, deadline_at")
      .single();
    if (updErr || !updated) {
      return NextResponse.json({ error: updErr?.message ?? "Erreur mise à jour de phase." }, { status: 500 });
    }
    phase = updated;
  } else {
    const { data: inserted, error: phaseErr } = await supabase
      .from("phases")
      .insert({
        name: parsed.data.phase_name,
        short_label: parsed.data.phase_name,
        order_index: parsed.data.order_index,
        deadline_at: parsed.data.deadline_at,
      })
      .select("id, name, short_label, order_index, deadline_at")
      .single();
    if (phaseErr || !inserted) {
      return NextResponse.json({ error: phaseErr?.message ?? "Erreur création de phase." }, { status: 500 });
    }
    phase = inserted;
    createdPhase = true;
  }

  const rows = parsed.data.matches.map((m) => ({
    phase_id: phase.id,
    home_team_id: byShort.get(m.home_team_short.toUpperCase())!,
    away_team_id: byShort.get(m.away_team_short.toUpperCase())!,
    kickoff_at: m.kickoff_at,
    status: "scheduled",
  }));

  const { data: insertedMatches, error: matchesErr } = await supabase
    .from("matches")
    .insert(rows)
    .select("id, phase_id, home_team_id, away_team_id, kickoff_at, status");

  if (matchesErr) {
    if (createdPhase) await supabase.from("phases").delete().eq("id", phase.id);
    return NextResponse.json({ error: matchesErr.message }, { status: 500 });
  }

  // Annonce de la journée : chaque participant retrouve son équipe précédente sur cette journée,
  // puis reçoit une notification (dans l'application, et en push sur les appareils abonnés).
  // Le calendrier est déjà enregistré : un échec ici est signalé sans annuler l'import.
  const warnings: string[] = [];
  const { data: carried, error: carryErr } = await supabase.rpc("carry_over_squads", { p_phase_id: phase.id });
  if (carryErr) warnings.push(`Report des équipes : ${carryErr.message}`);
  const announced = await publishNotice(supabase, roundAnnouncement(phase, insertedMatches?.length ?? rows.length));
  if (announced.error) warnings.push(`Notification : ${announced.error}`);

  return NextResponse.json(
    { phase, matches: insertedMatches ?? [], carried: carried ?? 0, ...announced, warnings },
    { status: 201 },
  );
}
