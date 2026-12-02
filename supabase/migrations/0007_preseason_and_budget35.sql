-- Budget 35M + phase initiale "Journée 1" ouverte avant la programmation des matchs
-- Permet à chaque étudiant d'initialiser et modifier librement son équipe + entraîneur (0 pénalité)
-- dès son inscription, même avant l'import du calendrier.

-- 1. Créer "Journée 1" ouverte si aucune phase n'existe encore
insert into public.phases (name, short_label, order_index, deadline_at, is_active)
select 'Phase de groupes - Journée 1', 'Journée 1', 1, now() + interval '30 days', true
where not exists (select 1 from public.phases);

-- 1b. Initialiser le prix de tous les entraîneurs à 5.0M (6 joueurs x 5M + 1 entraîneur x 5M = 35M)
update public.players set price = 5.0 where position = 'COACH';

-- 2. Mettre à jour save_fantasy_squad : budget 35.0M + modifications gratuites illimitées tant qu'aucune phase précédente n'existe
create or replace function public.save_fantasy_squad(p_phase_id uuid, p_players jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_squad uuid;
  v_deadline timestamptz;
  v_order int;
  v_count int; v_starters int; v_subs int;
  v_gk_starters int; v_player_starters int; v_coach_starters int; v_coach_subs int;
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
  select deadline_at, order_index into v_deadline, v_order from public.phases where id = p_phase_id;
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
  if v_cost is null or v_cost > 35.0 then raise exception 'Budget de 35M dépassé'; end if;

  -- Si l'utilisateur n'a pas encore d'équipe sur une phase antérieure (1ère création / avant début du tournoi),
  -- il peut composer et modifier son équipe librement sans pénalité (v_transfers = 0, v_new_penalty = 0).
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
   where user_id = auth.uid() and phase_id = p_phase_id;

  if v_squad is null then
    insert into public.fantasy_squads(user_id, phase_id, transfers_made, transfer_cost, phase_points)
      values (auth.uid(), p_phase_id, v_transfers, v_new_penalty, -v_new_penalty)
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
  insert into public.fantasy_squad_players(squad_id, player_id, is_starter)
    select v_squad, (e->>'player_id')::uuid, (e->>'is_starter')::boolean
    from jsonb_array_elements(p_players) e;

  return v_squad;
end $$;
