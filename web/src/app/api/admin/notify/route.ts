import { NextResponse } from "next/server";
import { z } from "zod";
import { deadlineReminder, publishNotice } from "@/lib/notify";
import { isSameOriginRequest } from "@/lib/security";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const bodySchema = z.object({ phase_id: z.uuid() });

const noStore = { "Cache-Control": "no-store" };

/** Rappel de deadline envoyé à tous les participants pour une journée annoncée. Réservé aux administrateurs. */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Requête cross-origin refusée." }, { status: 403, headers: noStore });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Journée invalide." }, { status: 400, headers: noStore });

  let supabase;
  try {
    supabase = await createServerSupabaseClient();
  } catch {
    return NextResponse.json({ error: "Supabase non configuré." }, { status: 503, headers: noStore });
  }

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return NextResponse.json({ error: "Authentification requise." }, { status: 401, headers: noStore });

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userData.user.id).single();
  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "Accès réservé aux administrateurs." }, { status: 403, headers: noStore });
  }

  const { data: phase } = await supabase.from("phases").select("id, name, deadline_at").eq("id", parsed.data.phase_id).maybeSingle();
  if (!phase) return NextResponse.json({ error: "Journée introuvable." }, { status: 404, headers: noStore });
  if (Date.parse(phase.deadline_at) <= Date.now()) {
    return NextResponse.json({ error: "Cette journée est déjà verrouillée." }, { status: 409, headers: noStore });
  }

  const result = await publishNotice(supabase, deadlineReminder(phase));
  if (result.error) return NextResponse.json({ error: result.error }, { status: 500, headers: noStore });
  return NextResponse.json(result, { status: 201, headers: noStore });
}
