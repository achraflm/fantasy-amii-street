-- Barème inspiré de la Fantasy Premier League, adapté au 5 contre 5 de l'Arti Street League :
--  - deux postes de terrain seulement : le gardien (GK) et le joueur (PLAYER), compté comme un milieu FPL ;
--  - matchs de 30 minutes : « au moins 60 min » devient « titulaire » (participation), et « moins de 60 min » « entré en jeu » ;
--  - les stats fines (arrêts, contributions défensives, bonus) sont saisies par l'organisateur pendant ou après le match.
--
--   Titulaire (au moins la moitié du match) ............ +2   participation
--   Entré en jeu ....................................... +1   sub_appearance
--   But d'un gardien ................................... +10  goal (règle goal_gk)
--   But d'un joueur .................................... +5   goal
--   Passe décisive ..................................... +3   assist
--   Clean sheet gardien ................................ +4   clean_sheet          (auto en fin de match, s'il a joué)
--   Clean sheet joueur ................................. +1   clean_sheet (règle clean_sheet_player)
--   3 arrêts (gardien) ................................. +1   saves_3
--   Penalty arrêté ..................................... +5   penalty_save
--   Contributions défensives (seuil atteint) ........... +2   defensive_contribution
--   Bonus meilleurs joueurs du match ............ +3/+2/+1   bonus_3, bonus_2, bonus_1
--   Penalty raté ....................................... -2   penalty_miss
--   2 buts encaissés (gardien) ......................... -1   goals_conceded_2     (auto en fin de match, s'il a joué)
--   Carton jaune / rouge ........................... -1 / -3  yellow_card, red_card
--   But contre son camp ................................ -2   own_goal
--   Entraîneur et capitaine (x2) : inchangés (0004, 0008).

-- 1. Nouveaux types d'action
alter table public.match_events drop constraint if exists match_events_event_type_check;
alter table public.match_events
  add constraint match_events_event_type_check check (event_type in (
    'participation', 'sub_appearance', 'goal', 'assist', 'clean_sheet', 'saves_3', 'penalty_save',
    'defensive_contribution', 'bonus_3', 'bonus_2', 'bonus_1', 'penalty_miss', 'goals_conceded_2',
    'yellow_card', 'red_card', 'own_goal', 'coach_points'
  ));

-- 2. Barème. Une règle « <action>_<poste> » (goal_gk, clean_sheet_player) l'emporte sur la règle générale.
insert into public.scoring_rules(event_type, points) values
  ('participation', 2), ('sub_appearance', 1),
  ('goal', 5), ('goal_gk', 10), ('assist', 3),
  ('clean_sheet', 4), ('clean_sheet_player', 1),
  ('saves_3', 1), ('penalty_save', 5), ('defensive_contribution', 2),
  ('bonus_3', 3), ('bonus_2', 2), ('bonus_1', 1),
  ('penalty_miss', -2), ('goals_conceded_2', -1),
  ('yellow_card', -1), ('red_card', -3), ('own_goal', -2)
on conflict (event_type) do update set points = excluded.points;

-- 3. Calcul des points d'une action : reprend 0008 (capitaine x2), avec la règle propre au poste.
create or replace function public.on_match_event() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r match_events; sign int; v_match matches; v_player players; v_pts int;
begin
  if tg_op = 'INSERT' then
    r := new; sign := 1;
    if r.event_type <> 'coach_points' then
      select * into v_player from public.players where id = r.player_id;
      select points into v_pts from public.scoring_rules
       where event_type = r.event_type || '_' || lower(v_player.position);
      if v_pts is null then
        select points into v_pts from public.scoring_rules where event_type = r.event_type;
      end if;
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
    select
      fs.id as squad_id,
      fs.user_id,
      (case when fsp.is_captain then 2 else 1 end) * sign * r.points_awarded as delta
    from public.fantasy_squads fs
    join public.fantasy_squad_players fsp on fsp.squad_id = fs.id
    where fsp.player_id = r.player_id and fsp.is_starter and fs.phase_id = v_match.phase_id
  ), upd as (
    update public.fantasy_squads fs
       set phase_points = phase_points + a.delta
      from affected a
     where fs.id = a.squad_id
     returning a.user_id, a.delta
  )
  update public.profiles p
     set total_points = total_points + u.delta
    from upd u
   where p.id = u.user_id;

  return coalesce(new, old);
end $$;

-- 4. Clôture du match : clean sheets et buts encaissés pour ceux qui ont joué, puis entraîneurs (0004).
create or replace function public.finish_match(p_match_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  m matches;
  v_side record;
  v_home_coach_pts int;
  v_away_coach_pts int;
begin
  if not public.is_admin() then raise exception 'Réservé aux admins'; end if;
  select * into m from public.matches where id = p_match_id;
  if m.id is null then raise exception 'Match introuvable'; end if;
  if m.status = 'finished' then return; end if; -- une seule clôture : pas de points en double
  update public.matches set status = 'finished' where id = p_match_id;

  for v_side in
    select m.home_team_id as team_id, m.away_score as conceded
    union all
    select m.away_team_id, m.home_score
  loop
    -- Clean sheet : gardiens (+4) et joueurs (+1) qui ont joué le match (titulaires ou entrés en jeu)
    if v_side.conceded = 0 then
      insert into public.match_events(match_id, player_id, event_type)
        select p_match_id, p.id, 'clean_sheet'
          from public.players p
         where p.team_id = v_side.team_id
           and p.position in ('GK', 'PLAYER')
           and exists (
             select 1 from public.match_events e
              where e.match_id = p_match_id and e.player_id = p.id
                and e.event_type in ('participation', 'sub_appearance')
           );
    end if;
    -- Buts encaissés : -1 par tranche de 2 pour les gardiens qui ont joué
    if v_side.conceded >= 2 then
      insert into public.match_events(match_id, player_id, event_type)
        select p_match_id, p.id, 'goals_conceded_2'
          from public.players p
          cross join generate_series(1, v_side.conceded / 2)
         where p.team_id = v_side.team_id
           and p.position = 'GK'
           and exists (
             select 1 from public.match_events e
              where e.match_id = p_match_id and e.player_id = p.id
                and e.event_type in ('participation', 'sub_appearance')
           );
    end if;
  end loop;

  -- Points entraîneurs (inchangé)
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

revoke execute on function public.finish_match(uuid) from anon, public;
grant execute on function public.finish_match(uuid) to authenticated;
