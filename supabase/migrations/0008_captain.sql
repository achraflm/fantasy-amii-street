-- Capitaine (C) : 1 titulaire choisi capitaine par journée -> ses points sont doublés (x2)

alter table public.fantasy_squad_players
  add column if not exists is_captain boolean not null default false;

-- 1. Mettre à jour le trigger on_match_event pour doubler les points du capitaine (x2)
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

-- 2. Mettre à jour save_fantasy_squad : exactement 1 capitaine parmi les 5 titulaires sur le terrain (GK ou PLAYER)
-- Si p_phase_id est NULL (aucune journée encore initialisée), crée automatiquement la Journée 1 ouverte.
create or replace function public.save_fantasy_squad(p_phase_id uuid, p_players jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_phase_id uuid := p_phase_id;
  v_squad uuid;
  v_deadline timestamptz;
  v_order int;
  v_count int; v_starters int; v_subs int;
  v_gk_starters int; v_player_starters int; v_coach_starters int; v_coach_subs int;
  v_valid_captains int; v_invalid_captains int;
  v_cost numeric;
  v_prev_squad uuid;
  v_first_order int;
  v_free int := 1;
  v_phase_rec record;
  v_transfers int := 0;
  v_new_penalty int := 0;
  v_old_penalty int := 0;
  v_delta_penalty int := 0;
begin
  if auth.uid() is null then raise exception 'Non authentifié'; end if;

  -- S'assurer que la ligne profiles existe pour auth.uid() (évite toute erreur FK sur un compte créé manuellement)
  insert into public.profiles (id, full_name, email, team_name)
  select
    u.id,
    coalesce(nullif(u.raw_user_meta_data->>'full_name', ''), nullif(u.raw_user_meta_data->>'name', ''), split_part(coalesce(u.email, 'participant'), '@', 1)),
    u.email,
    'Équipe ' || split_part(coalesce(u.email, 'participant'), '@', 1)
  from auth.users u
  where u.id = auth.uid()
  on conflict (id) do nothing;

  if v_phase_id is null then
    select id into v_phase_id from public.phases order by order_index asc limit 1;
    if v_phase_id is null then
      insert into public.phases (name, short_label, order_index, deadline_at, is_active)
      values ('Phase de groupes - Journée 1', 'Journée 1', 1, now() + interval '30 days', true)
      returning id into v_phase_id;
    end if;
  end if;

  select deadline_at, order_index into v_deadline, v_order from public.phases where id = v_phase_id;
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
         count(*) filter (where not (e->>'is_starter')::boolean and p.position = 'COACH'),
         count(*) filter (where coalesce((e->>'is_captain')::boolean, false) and (e->>'is_starter')::boolean and p.position in ('GK', 'PLAYER')),
         count(*) filter (where coalesce((e->>'is_captain')::boolean, false) and (not (e->>'is_starter')::boolean or p.position = 'COACH'))
    into v_gk_starters, v_player_starters, v_coach_starters, v_coach_subs, v_valid_captains, v_invalid_captains
    from jsonb_array_elements(p_players) e
    join public.players p on p.id = (e->>'player_id')::uuid;

  if v_gk_starters <> 1 or v_player_starters <> 4 or v_coach_starters <> 1 or v_coach_subs <> 0 then
    raise exception 'Composition invalide : 1 gardien, 4 joueurs titulaires, 1 remplaçant (gardien ou joueur) et 1 entraîneur';
  end if;

  if v_valid_captains <> 1 or v_invalid_captains <> 0 then
    raise exception 'Tu dois choisir exactement 1 capitaine parmi tes 5 titulaires';
  end if;

  select sum(p.price) into v_cost from public.players p
   where p.id in (select (e->>'player_id')::uuid from jsonb_array_elements(p_players) e);
  if v_cost is null or v_cost > 35.0 then raise exception 'Budget de 35M dépassé'; end if;

  select fs.id into v_prev_squad
    from public.fantasy_squads fs
    join public.phases ph on ph.id = fs.phase_id
   where fs.user_id = auth.uid() and ph.order_index < v_order
   order by ph.order_index desc
   limit 1;

  if v_prev_squad is not null then
    select min(ph.order_index) into v_first_order
      from public.fantasy_squads fs
      join public.phases ph on ph.id = fs.phase_id
     where fs.user_id = auth.uid() and ph.order_index < v_order;

    v_free := 0;
    for v_phase_rec in
      select ph.order_index, coalesce(fs.transfers_made, 0) as used
        from public.phases ph
        left join public.fantasy_squads fs
          on fs.phase_id = ph.id and fs.user_id = auth.uid()
       where ph.order_index > v_first_order and ph.order_index <= v_order
       order by ph.order_index asc
    loop
      v_free := least(5, v_free + 1);
      if v_phase_rec.order_index < v_order then
        v_free := greatest(0, v_free - v_phase_rec.used);
      end if;
    end loop;

    select count(*) into v_transfers
      from jsonb_array_elements(p_players) e
     where (e->>'player_id')::uuid not in (
       select player_id from public.fantasy_squad_players where squad_id = v_prev_squad
     );
    v_new_penalty := greatest(0, v_transfers - v_free) * 4;
  end if;

  select id, transfer_cost into v_squad, v_old_penalty
    from public.fantasy_squads
   where user_id = auth.uid() and phase_id = v_phase_id;

  if v_squad is null then
    insert into public.fantasy_squads(user_id, phase_id, transfers_made, transfer_cost, phase_points)
      values (auth.uid(), v_phase_id, v_transfers, v_new_penalty, -v_new_penalty)
      returning id into v_squad;
    v_delta_penalty := v_new_penalty;
  else
    v_delta_penalty := v_new_penalty - coalesce(v_old_penalty, 0);
    update public.fantasy_squads
       set transfers_made = v_transfers,
           transfer_cost = v_new_penalty,
           phase_points = phase_points - v_delta_penalty
     where id = v_squad;
  end if;

  if v_delta_penalty <> 0 then
    update public.profiles
       set total_points = total_points - v_delta_penalty
     where id = auth.uid();
  end if;

  delete from public.fantasy_squad_players where squad_id = v_squad;
  insert into public.fantasy_squad_players(squad_id, player_id, is_starter, is_captain)
    select v_squad,
           (e->>'player_id')::uuid,
           (e->>'is_starter')::boolean,
           coalesce((e->>'is_captain')::boolean, false)
    from jsonb_array_elements(p_players) e;

  return v_squad;
end $$;
