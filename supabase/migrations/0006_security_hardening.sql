-- Durcissement de sécurité (Auth Google, protection PII, anti-triche RLS/Triggers)

-- 1. Google OAuth envoie parfois "name" au lieu de "full_name" dans raw_user_meta_data
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_name text;
begin
  v_name := left(
    trim(coalesce(
      nullif(new.raw_user_meta_data->>'full_name', ''),
      nullif(new.raw_user_meta_data->>'name', ''),
      split_part(coalesce(new.email, 'participant'), '@', 1)
    )),
    80
  );
  insert into public.profiles(id, full_name, email, team_name, role)
  values (
    new.id,
    v_name,
    new.email,
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'team_name'), ''), 'Équipe ' || v_name), 40),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- 2. Protection PII : ne plus exposer tous les emails via SELECT direct sur public.profiles.
-- Le classement public passe uniquement par la vue public.public_leaderboard (id, full_name, team_name, total_points).
drop policy if exists read_all on public.profiles;
drop policy if exists profiles_read_own_or_admin on public.profiles;
create policy profiles_read_own_or_admin
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- 3. Anti-triche sur profiles : un étudiant ne peut jamais modifier son role, total_points, email ou id
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Les opérations internes postgres / triggers (auth.uid() is null) et les admins sont autorisés
  if auth.uid() is not null and not public.is_admin() then
    if new.id is distinct from old.id
      or new.role is distinct from old.role
      or new.total_points is distinct from old.total_points
      or new.email is distinct from old.email
      or new.created_at is distinct from old.created_at then
      raise exception 'Modification de champs protégés interdite';
    end if;
    if new.team_name is not null and length(trim(new.team_name)) > 40 then
      raise exception 'Nom d''équipe trop long (40 caractères max)';
    end if;
    if new.full_name is not null and length(trim(new.full_name)) > 80 then
      raise exception 'Nom complet trop long (80 caractères max)';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_profile_update on public.profiles;
create trigger trg_guard_profile_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- 4. Anti-triche sur fantasy_squads & fantasy_squad_players :
-- Supprimer les politiques d'écriture directe étudiant pour forcer TOUTES les sauvegardes
-- à passer par la RPC atomique save_fantasy_squad (budget 30M, deadline, 1 GK, 1 Coach, -4 pts).
drop policy if exists squads_own on public.fantasy_squads;
drop policy if exists fsp_own on public.fantasy_squad_players;

-- Lecture des joueurs d'une équipe limitée à son propriétaire ou aux admins (ou après deadline)
drop policy if exists fsp_read on public.fantasy_squad_players;
create policy fsp_read_owner_or_after_deadline
  on public.fantasy_squad_players for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.fantasy_squads fs
      join public.phases ph on ph.id = fs.phase_id
      where fs.id = squad_id
        and (fs.user_id = auth.uid() or now() >= ph.deadline_at)
    )
  );

-- 5. Restreindre l'exécution des RPC aux utilisateurs authentifiés (jamais anon)
revoke execute on function public.save_fantasy_squad(uuid, jsonb) from anon, public;
grant execute on function public.save_fantasy_squad(uuid, jsonb) to authenticated;

revoke execute on function public.start_match(uuid, uuid[]) from anon, public;
grant execute on function public.start_match(uuid, uuid[]) to authenticated;

revoke execute on function public.finish_match(uuid) from anon, public;
grant execute on function public.finish_match(uuid) to authenticated;
