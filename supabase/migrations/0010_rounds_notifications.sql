-- Journées (rounds) : report automatique des équipes, annonces et notifications
-- À exécuter après 0008_captain.sql (colonne is_captain) et 0009_player_crud_limits.sql.
--
-- Déroulé voulu :
--   1. L'étudiant compose son équipe avant l'annonce de la journée (phase « Journée 1 » ouverte, 0007).
--   2. L'admin annonce une journée (import du calendrier) : chaque participant reçoit une notification,
--      et son équipe de la journée précédente est copiée sur la nouvelle journée.
--   3. L'étudiant peut la modifier jusqu'à la deadline (save_fantasy_squad), puis elle est verrouillée.
--   4. Les points sont calculés par les triggers existants sur match_events.
--   5. Sans action de sa part, l'équipe est gardée telle quelle pour la journée suivante.

-- 1. Report des équipes ------------------------------------------------------------------------

-- Copie, pour chaque participant qui n'a pas encore d'équipe sur cette journée, sa dernière équipe
-- enregistrée sur une journée antérieure. Sans transfert ni pénalité. Renvoie le nombre d'équipes copiées.
create or replace function public.carry_over_squads(p_phase_id uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_order int;
  v_count int := 0;
  r record;
  v_new uuid;
begin
  -- Appel direct : admins uniquement. Les appels internes (start_match, triggers) passent avec le même contrôle.
  if not public.is_admin() then raise exception 'Réservé aux admins'; end if;

  select order_index into v_order from public.phases where id = p_phase_id;
  if v_order is null then raise exception 'Phase introuvable'; end if;

  for r in
    select distinct on (fs.user_id) fs.user_id, fs.id as squad_id
      from public.fantasy_squads fs
      join public.phases ph on ph.id = fs.phase_id
     where ph.order_index < v_order
       and not exists (
         select 1 from public.fantasy_squads x
          where x.user_id = fs.user_id and x.phase_id = p_phase_id
       )
     order by fs.user_id, ph.order_index desc
  loop
    insert into public.fantasy_squads(user_id, phase_id, transfers_made, transfer_cost, phase_points)
      values (r.user_id, p_phase_id, 0, 0, 0)
      on conflict (user_id, phase_id) do nothing
      returning id into v_new;
    if v_new is not null then
      -- Le capitaine (0008_captain) est repris aussi : ses points restent doublés.
      insert into public.fantasy_squad_players(squad_id, player_id, is_starter, is_captain)
        select v_new, player_id, is_starter, is_captain
          from public.fantasy_squad_players
         where squad_id = r.squad_id;
      v_count := v_count + 1;
    end if;
    v_new := null;
  end loop;

  return v_count;
end $$;

revoke execute on function public.carry_over_squads(uuid) from anon, public;
grant execute on function public.carry_over_squads(uuid) to authenticated;

-- Coup d'envoi : on reporte d'abord les équipes manquantes, pour que personne ne perde les points du match
-- (par exemple si un étudiant a enregistré son équipe sur la journée précédente après l'annonce de celle-ci).
create or replace function public.start_match(p_match_id uuid, p_starter_ids uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare
  v_phase uuid;
begin
  if not public.is_admin() then raise exception 'Réservé aux admins'; end if;
  select phase_id into v_phase from public.matches where id = p_match_id;
  if v_phase is null then raise exception 'Match introuvable'; end if;

  perform public.carry_over_squads(v_phase);

  update public.matches
    set status = 'live', kickoff_at = now()
    where id = p_match_id and status = 'scheduled';
  insert into public.match_events(match_id, player_id, event_type)
    select p_match_id, unnest(p_starter_ids), 'participation';
end $$;

revoke execute on function public.start_match(uuid, uuid[]) from anon, public;
grant execute on function public.start_match(uuid, uuid[]) to authenticated;

-- 2. Notifications dans l'application ----------------------------------------------------------

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  -- null = envoyée à tout le monde (annonce de journée, rappel de deadline)
  user_id uuid references public.profiles(id) on delete cascade,
  kind text not null default 'info' check (kind in ('round', 'reminder', 'info')),
  title text not null check (length(title) between 1 and 120),
  body text not null default '' check (length(body) <= 400),
  -- Lien interne uniquement (jamais vers un autre site)
  url text not null default '/equipe' check (url like '/%' and url not like '//%'),
  phase_id uuid references public.phases(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists notifications_created_at_idx on public.notifications (created_at desc);

alter table public.notifications enable row level security;

drop policy if exists notifications_read on public.notifications;
create policy notifications_read on public.notifications
  for select to anon, authenticated
  using (user_id is null or user_id = auth.uid());

drop policy if exists notifications_admin_write on public.notifications;
create policy notifications_admin_write on public.notifications
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end $$;

-- 3. Abonnements aux notifications push (téléphone verrouillé, application fermée) --------------

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%'),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

-- Chacun voit et supprime ses propres appareils ; l'admin lit tout pour envoyer les annonces
-- et supprime les abonnements expirés.
drop policy if exists push_own_read on public.push_subscriptions;
create policy push_own_read on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists push_own_delete on public.push_subscriptions;
create policy push_own_delete on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid() or public.is_admin());

-- L'enregistrement passe par une RPC : un même navigateur (même endpoint) peut changer de compte.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Non authentifié'; end if;
  if p_endpoint is null or p_endpoint not like 'https://%' or length(p_endpoint) > 1000 then
    raise exception 'Abonnement invalide';
  end if;
  insert into public.push_subscriptions(user_id, endpoint, p256dh, auth)
    values (auth.uid(), p_endpoint, p_p256dh, p_auth)
    on conflict (endpoint) do update
      set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
end $$;

revoke execute on function public.save_push_subscription(text, text, text) from anon, public;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
