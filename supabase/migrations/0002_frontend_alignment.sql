-- Alignement du schéma Supabase avec l'interface PWA et le cahier des charges (§4-7)

-- 1. Colonnes complémentaires utilisées par le front
alter table public.profiles
  add column if not exists team_name text;

alter table public.teams
  add column if not exists group_name text;

alter table public.phases
  add column if not exists short_label text;

-- 1b. Deux postes uniquement en 5vs5 : Gardien (GK) et Joueur (PLAYER)
alter table public.players drop constraint if exists players_position_check;
update public.players set position = 'PLAYER' where position <> 'GK';
alter table public.players
  add constraint players_position_check check (position in ('GK', 'PLAYER'));

-- Clean sheet attribué au gardien uniquement en 5vs5
create or replace function public.finish_match(p_match_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m matches;
begin
  if not public.is_admin() then raise exception 'Réservé aux admins'; end if;
  select * into m from public.matches where id = p_match_id;
  update public.matches set status = 'finished' where id = p_match_id;
  if m.away_score = 0 then
    insert into public.match_events(match_id, player_id, event_type)
      select p_match_id, id, 'clean_sheet' from public.players
      where team_id = m.home_team_id and position = 'GK';
  end if;
  if m.home_score = 0 then
    insert into public.match_events(match_id, player_id, event_type)
      select p_match_id, id, 'clean_sheet' from public.players
      where team_id = m.away_team_id and position = 'GK';
  end if;
end $$;

-- Validation FPL côté serveur : 1 gardien + 4 joueurs titulaires, 1 remplaçant (gardien ou joueur), budget <= 30M
create or replace function public.save_fantasy_squad(p_phase_id uuid, p_players jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_squad uuid; v_deadline timestamptz; v_count int; v_starters int; v_gk_starters int; v_cost numeric;
begin
  if auth.uid() is null then raise exception 'Non authentifié'; end if;
  select deadline_at into v_deadline from public.phases where id = p_phase_id;
  if v_deadline is null then raise exception 'Phase introuvable'; end if;
  if now() >= v_deadline then raise exception 'Deadline dépassée'; end if;

  select count(*), count(*) filter (where (e->>'is_starter')::boolean)
    into v_count, v_starters from jsonb_array_elements(p_players) e;
  if v_count <> 6 or v_starters <> 5 then
    raise exception 'Il faut 6 joueurs : 5 titulaires + 1 remplaçant';
  end if;
  if (select count(distinct e->>'player_id') from jsonb_array_elements(p_players) e) <> 6 then
    raise exception 'Joueurs en double';
  end if;

  select count(*) into v_gk_starters
    from jsonb_array_elements(p_players) e
    join public.players p on p.id = (e->>'player_id')::uuid
   where (e->>'is_starter')::boolean and p.position = 'GK';
  if v_gk_starters <> 1 then
    raise exception 'Tu dois aligner exactement 1 gardien titulaire et 4 joueurs de champ';
  end if;

  select sum(p.price) into v_cost from public.players p
   where p.id in (select (e->>'player_id')::uuid from jsonb_array_elements(p_players) e);
  if v_cost is null or v_cost > 30.0 then raise exception 'Budget de 30M dépassé'; end if;

  insert into public.fantasy_squads(user_id, phase_id) values (auth.uid(), p_phase_id)
    on conflict (user_id, phase_id) do update set user_id = excluded.user_id
    returning id into v_squad;
  delete from public.fantasy_squad_players where squad_id = v_squad;
  insert into public.fantasy_squad_players(squad_id, player_id, is_starter)
    select v_squad, (e->>'player_id')::uuid, (e->>'is_starter')::boolean
    from jsonb_array_elements(p_players) e;
  return v_squad;
end $$;

-- Mettre à jour handle_new_user pour initialiser team_name
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, email, team_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'team_name', 'Équipe ' || split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- 2. Lecture publique (visiteurs sans compte + étudiants) sur les données du tournoi
do $$ declare t text; begin
  foreach t in array array['teams','players','phases','matches','match_events','scoring_rules'] loop
    execute format('drop policy if exists read_public on public.%I', t);
    execute format('create policy read_public on public.%I for select to anon using (true)', t);
  end loop;
end $$;

-- Vue classement public (n'expose jamais l'email, utilise l'index profiles(total_points desc))
create or replace view public.public_leaderboard as
select
  id,
  coalesce(full_name, 'Participant') as full_name,
  coalesce(team_name, coalesce(full_name, 'Équipe')) as team_name,
  total_points
from public.profiles;

grant select on public.public_leaderboard to anon, authenticated;

-- Lecture publique des classements par phase (id, user_id, phase_id, phase_points)
drop policy if exists squads_read_anon on public.fantasy_squads;
create policy squads_read_anon on public.fantasy_squads for select to anon using (true);

-- 3. RPC atomique de coup d'envoi (admin uniquement)
create or replace function public.start_match(p_match_id uuid, p_starter_ids uuid[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Réservé aux admins'; end if;
  update public.matches
    set status = 'live', kickoff_at = now()
    where id = p_match_id and status = 'scheduled';
  insert into public.match_events(match_id, player_id, event_type)
    select p_match_id, unnest(p_starter_ids), 'participation';
end $$;

-- 4. Bucket Storage pour les logos d'équipes (lecture publique, écriture admin)
insert into storage.buckets (id, name, public)
values ('team-logos', 'team-logos', true)
on conflict (id) do nothing;

drop policy if exists "team_logos_public_read" on storage.objects;
create policy "team_logos_public_read"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'team-logos');

drop policy if exists "team_logos_admin_write" on storage.objects;
create policy "team_logos_admin_write"
  on storage.objects for all to authenticated
  using (bucket_id = 'team-logos' and public.is_admin())
  with check (bucket_id = 'team-logos' and public.is_admin());

-- 5. Publication Realtime pour les scores et actions en direct
do $$ begin
  alter publication supabase_realtime add table public.matches;
exception when duplicate_object then null;
end $$;

do $$ begin
  alter publication supabase_realtime add table public.match_events;
exception when duplicate_object then null;
end $$;

-- 6. Seed des 32 équipes officielles de l'Arti Street League
insert into public.teams (name, short_name, logo_url, kit_primary_color, kit_secondary_color, group_name) values
  ('FC Oxford', 'OXF', '/teams/oxf.webp', '#12A84C', '#F28483', 'Poule A'),
  ('Mogador 212', 'MOG', '/teams/mog.webp', '#E01515', '#0B0B0B', 'Poule A'),
  ('Anassi FC', 'ANA', '/teams/ana.webp', '#141310', '#C9A24A', 'Poule A'),
  ('Bajjo FC', 'BAJ', '/teams/baj.webp', '#E8731A', '#141414', 'Poule A'),
  ('Eagles', 'EGL', '/teams/egl.webp', '#0B1D3D', '#C9A45C', 'Poule B'),
  ('3na Wdir Dhna', '3WD', '/teams/3wd.webp', '#B5272C', '#1E7A46', 'Poule B'),
  ('Celtic', 'CEL', '/teams/cel.webp', '#029A48', '#FFFFFF', 'Poule B'),
  ('FC Proctor', 'PRO', '/teams/pro.webp', '#132B5E', '#D9DEE8', 'Poule B'),
  ('Elite XI', 'ELI', '/teams/eli.webp', '#0B0B0B', '#D81E2C', 'Poule C'),
  ('Loci Causa', 'LOC', '/teams/loc.webp', '#5E3B1C', '#E3B04B', 'Poule C'),
  ('Ittihad Chlou7', 'ITC', '/teams/itc.webp', '#1B2A4B', '#F6F6F7', 'Poule C'),
  ('Athletico 5', 'ATH', '/teams/ath.webp', '#F28C1B', '#2D6CC0', 'Poule C'),
  ('FC Wagande', 'WAG', '/teams/wag.webp', '#5A1717', '#0D0B0D', 'Poule D'),
  ('Azzuri', 'AZZ', '/teams/azz.webp', '#0171CE', '#FFFFFF', 'Poule D'),
  ('Ytoub', 'YTB', '/teams/ytb.webp', '#02AFF3', '#071226', 'Poule D'),
  ('666', '666', '/teams/666.webp', '#AF0C2C', '#1A1A1A', 'Poule D'),
  ('Blues FC', 'BLU', '/teams/blu.webp', '#144799', '#19D3C5', 'Poule E'),
  ('7M7', '7M7', '/teams/7m7.webp', '#2A5BD0', '#C9D3E6', 'Poule E'),
  ('FC Nexus', 'NEX', '/teams/nex.webp', '#FDEA0D', '#141414', 'Poule E'),
  ('FC Zwafria', 'ZWA', '/teams/zwa.webp', '#B8141A', '#E0A63A', 'Poule E'),
  ('Cazadores', 'CAZ', '/teams/caz.webp', '#D9A12C', '#141414', 'Poule F'),
  ('Slak FC', 'SLK', '/teams/slk.webp', '#1553C4', '#F4F5F7', 'Poule F'),
  ('Lazarus', 'LAZ', '/teams/laz.webp', '#1E1B16', '#C8A24A', 'Poule F'),
  ('FC Halazon', 'HAL', '/teams/hal.webp', '#0F2145', '#C9A45C', 'Poule F'),
  ('FC Bananito', 'BAN', '/teams/ban.webp', '#FAD009', '#F2671F', 'Poule G'),
  ('Khfaf Draf', 'KHD', '/teams/khd.webp', '#F86E05', '#141414', 'Poule G'),
  ('FCB', 'FCB', '/teams/fcb.webp', '#A50044', '#004D98', 'Poule G'),
  ('Fer9a Casawya', 'FRC', '/teams/frc.webp', '#1D6B52', '#C4283C', 'Poule G'),
  ('Tazz FC', 'TAZ', '/teams/taz.webp', '#E9B316', '#0E2B53', 'Poule H'),
  ('Bnaya', 'BNA', '/teams/bna.webp', '#F9AF0C', '#1E63B0', 'Poule H'),
  ('Dfee3 Keroussa', 'DFK', '/teams/dfk.webp', '#12303B', '#5EC6D0', 'Poule H'),
  ('Lkarwa 07', 'LK7', '/teams/lk7.webp', '#6E1518', '#C9B79C', 'Poule H')
on conflict (short_name) do nothing;
