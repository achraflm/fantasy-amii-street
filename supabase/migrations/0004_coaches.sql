-- Entraîneurs : poste COACH, barème dynamique en fin de match, validation squad et seed des 29 entraîneurs du PDF
-- Règle entraîneur :
--   Défaite              -> 0 pt
--   Match nul            -> 1 pt
--   Victoire (écart 1)   -> 2 pts
--   Victoire (écart >=2) -> 2 + floor(écart / 2) pts (écart 2->3 pts, 4->4 pts, 6->5 pts, ...)

-- 1. Autoriser le poste 'COACH' dans players
alter table public.players drop constraint if exists players_position_check;
alter table public.players
  add constraint players_position_check check (position in ('GK', 'PLAYER', 'COACH'));

-- 2. Autoriser l'événement 'coach_points' dans match_events
alter table public.match_events drop constraint if exists match_events_event_type_check;
alter table public.match_events
  add constraint match_events_event_type_check check (event_type in
    ('participation','goal','assist','yellow_card','red_card','clean_sheet','own_goal','coach_points'));

-- 3. Fonction utilitaire de calcul des points entraîneur
create or replace function public.coach_match_points(goals_for int, goals_against int)
returns int language sql immutable as $$
  select case
    when goals_for < goals_against then 0
    when goals_for = goals_against then 1
    else 2 + ((goals_for - goals_against) / 2)
  end;
$$;

-- 4. Mettre à jour le trigger on_match_event pour conserver points_awarded quand event_type = 'coach_points'
create or replace function public.on_match_event() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r match_events; sign int; v_match matches; v_player players; v_pts int;
begin
  if tg_op = 'INSERT' then
    r := new; sign := 1;
    if r.event_type <> 'coach_points' then
      select points into v_pts from public.scoring_rules where event_type = r.event_type;
      new.points_awarded := coalesce(v_pts, 0);
    else
      new.points_awarded := coalesce(new.points_awarded, 0);
    end if;
    r.points_awarded := new.points_awarded;
  else
    r := old; sign := -1;
  end if;

  select * into v_match from public.matches where id = r.match_id;
  select * into v_player from public.players where id = r.player_id;

  if r.event_type = 'goal' then
    if v_player.team_id = v_match.home_team_id
      then update public.matches set home_score = home_score + sign where id = v_match.id;
      else update public.matches set away_score = away_score + sign where id = v_match.id; end if;
  elsif r.event_type = 'own_goal' then
    if v_player.team_id = v_match.home_team_id
      then update public.matches set away_score = away_score + sign where id = v_match.id;
      else update public.matches set home_score = home_score + sign where id = v_match.id; end if;
  end if;

  update public.players set total_points = total_points + sign * r.points_awarded where id = r.player_id;

  with affected as (
    select fs.id as squad_id, fs.user_id
    from public.fantasy_squads fs
    join public.fantasy_squad_players fsp on fsp.squad_id = fs.id
    where fsp.player_id = r.player_id and fsp.is_starter and fs.phase_id = v_match.phase_id
  ), upd as (
    update public.fantasy_squads fs set phase_points = phase_points + sign * r.points_awarded
    from affected a where fs.id = a.squad_id returning a.user_id
  )
  update public.profiles p set total_points = total_points + sign * r.points_awarded
  where p.id in (select user_id from upd);

  return coalesce(new, old);
end $$;

-- 5. Clôture de match : clean sheet (GK) + points entraîneur (COACH)
create or replace function public.finish_match(p_match_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  m matches;
  v_home_coach_pts int;
  v_away_coach_pts int;
begin
  if not public.is_admin() then raise exception 'Réservé aux admins'; end if;
  select * into m from public.matches where id = p_match_id;
  update public.matches set status = 'finished' where id = p_match_id;

  -- Clean sheets (gardiens)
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

  -- Points entraîneurs
  v_home_coach_pts := public.coach_match_points(m.home_score, m.away_score);
  v_away_coach_pts := public.coach_match_points(m.away_score, m.home_score);

  if v_home_coach_pts > 0 then
    insert into public.match_events(match_id, player_id, event_type, points_awarded)
      select p_match_id, id, 'coach_points', v_home_coach_pts from public.players
      where team_id = m.home_team_id and position = 'COACH';
  end if;
  if v_away_coach_pts > 0 then
    insert into public.match_events(match_id, player_id, event_type, points_awarded)
      select p_match_id, id, 'coach_points', v_away_coach_pts from public.players
      where team_id = m.away_team_id and position = 'COACH';
  end if;
end $$;

-- 6. Validation FPL étendue : 1 GK + 4 PLAYER + 1 COACH titulaires, 1 remplaçant (GK ou PLAYER), budget <= 30M
create or replace function public.save_fantasy_squad(p_phase_id uuid, p_players jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_squad uuid; v_deadline timestamptz;
  v_count int; v_starters int; v_subs int;
  v_gk_starters int; v_player_starters int; v_coach_starters int; v_coach_subs int;
  v_cost numeric;
begin
  if auth.uid() is null then raise exception 'Non authentifié'; end if;
  select deadline_at into v_deadline from public.phases where id = p_phase_id;
  if v_deadline is null then raise exception 'Phase introuvable'; end if;
  if now() >= v_deadline then raise exception 'Deadline dépassée'; end if;

  select count(*),
         count(*) filter (where (e->>'is_starter')::boolean),
         count(*) filter (where not (e->>'is_starter')::boolean)
    into v_count, v_starters, v_subs from jsonb_array_elements(p_players) e;
  if v_count <> 7 or v_starters <> 6 or v_subs <> 1 then
    raise exception 'Il faut 1 gardien, 4 joueurs, 1 remplaçant et 1 entraîneur';
  end if;
  if (select count(distinct e->>'player_id') from jsonb_array_elements(p_players) e) <> 7 then
    raise exception 'Sélections en double';
  end if;

  select count(*) filter (where (e->>'is_starter')::boolean and p.position = 'GK'),
         count(*) filter (where (e->>'is_starter')::boolean and p.position = 'PLAYER'),
         count(*) filter (where (e->>'is_starter')::boolean and p.position = 'COACH'),
         count(*) filter (where not (e->>'is_starter')::boolean and p.position = 'COACH')
    into v_gk_starters, v_player_starters, v_coach_starters, v_coach_subs
    from jsonb_array_elements(p_players) e
    join public.players p on p.id = (e->>'player_id')::uuid;

  if v_gk_starters <> 1 or v_player_starters <> 4 or v_coach_starters <> 1 or v_coach_subs <> 0 then
    raise exception 'Composition invalide : 1 gardien, 4 joueurs titulaires, 1 remplaçant (gardien ou joueur) et 1 entraîneur';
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

-- 7. Seed des entraîneurs réels issus du PDF (prix initial 0.0M pour préserver le budget 30M des 6 joueurs à 5M)
with coaches(team_short, name) as (
  values
    ('OXF', 'Si Brahim'),
    ('MOG', 'Othmane Kricha'),
    ('ANA', 'Omar Nadif'),
    ('BAJ', 'Ziyad Laalami'),
    ('EGL', 'Hamza Fakhech'),
    ('3WD', 'Lhassan Oubihi'),
    ('CEL', 'Talal Errafdi'),
    ('PRO', 'Mehdi Elamriche'),
    ('ELI', 'Walid Saif'),
    ('LOC', 'Amine Ouaghni'),
    ('ITC', 'Khadiri Yasser'),
    ('ATH', 'Zayd El Ghayati'),
    ('WAG', 'Mohamed Bakkali'),
    ('AZZ', 'Ismail Baziou'),
    ('YTB', 'Taha Hoummadi'),
    ('666', 'Hamza'),
    ('BLU', 'Salah Meftah'),
    ('7M7', 'Mohammed Aitelhaj'),
    ('NEX', 'Youssef Hajja'),
    ('ZWA', 'Yassine El Kanouni'),
    ('CAZ', 'Mohammed El Housni'),
    ('SLK', 'Ayman El Alami'),
    ('LAZ', 'Yassine Ainoukrane'),
    ('HAL', 'Mohamed Amine Sadgal'),
    ('BAN', 'Ismail El Achabi'),
    ('KHD', 'Ahmed Tourkzi'),
    ('FCB', 'Chafai Hamza'),
    ('FRC', 'Chahb Adam'),
    ('TAZ', 'Rida Ait Madi')
)
insert into public.players (team_id, name, position, price)
select t.id, c.name, 'COACH', 0.0
from coaches c
join public.teams t on upper(t.short_name) = c.team_short
where not exists (
  select 1 from public.players p
  where p.team_id = t.id and p.position = 'COACH'
);
