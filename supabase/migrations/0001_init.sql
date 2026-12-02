-- fantasy-amii-street : schéma initial (cf. cahier des charges §4-6)

-- ========== TABLES ==========
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text unique,
  role text not null default 'student' check (role in ('student','admin')),
  total_points integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  short_name varchar(5) unique not null,
  logo_url text,
  kit_primary_color varchar(7) not null default '#E11D48',
  kit_secondary_color varchar(7) not null default '#FFFFFF'
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  name text not null,
  position text not null check (position in ('GK','DEF','MID','FWD')),
  price numeric(4,1) not null default 5.0,
  total_points integer not null default 0
);

create table public.phases (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  order_index integer not null,
  deadline_at timestamptz not null,
  is_active boolean not null default false
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  phase_id uuid not null references public.phases(id) on delete cascade,
  home_team_id uuid not null references public.teams(id),
  away_team_id uuid not null references public.teams(id),
  home_score integer not null default 0,
  away_score integer not null default 0,
  kickoff_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','live','finished'))
);

-- barème paramétrable
create table public.scoring_rules (
  event_type text primary key,
  points integer not null
);
insert into public.scoring_rules(event_type, points) values
  ('participation',2),('goal',5),('assist',3),('clean_sheet',4),
  ('yellow_card',-1),('red_card',-3),('own_goal',-2);

create table public.match_events (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id),
  event_type text not null check (event_type in
    ('participation','goal','assist','yellow_card','red_card','clean_sheet','own_goal')),
  points_awarded integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.fantasy_squads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  phase_id uuid not null references public.phases(id) on delete cascade,
  phase_points integer not null default 0,
  unique (user_id, phase_id)
);

create table public.fantasy_squad_players (
  id uuid primary key default gen_random_uuid(),
  squad_id uuid not null references public.fantasy_squads(id) on delete cascade,
  player_id uuid not null references public.players(id),
  is_starter boolean not null,
  unique (squad_id, player_id)
);

-- ========== INDEX ==========
create index idx_profiles_points on public.profiles (total_points desc);
create index idx_fsp_player_squad on public.fantasy_squad_players (player_id, squad_id);
create index idx_matches_phase_status on public.matches (phase_id, status);
create index idx_events_match on public.match_events (match_id);

-- ========== AUTH : création auto du profil ==========
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email), new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ========== SAUVEGARDE DE L'EQUIPE (RPC) ==========
-- p_players : [{ "player_id": uuid, "is_starter": bool }, ...] (6 éléments)
create function public.save_fantasy_squad(p_phase_id uuid, p_players jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_squad uuid; v_deadline timestamptz; v_count int; v_starters int; v_cost numeric;
begin
  if auth.uid() is null then raise exception 'Non authentifié'; end if;
  select deadline_at into v_deadline from phases where id = p_phase_id;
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

  select sum(p.price) into v_cost from players p
   where p.id in (select (e->>'player_id')::uuid from jsonb_array_elements(p_players) e);
  if v_cost is null or v_cost > 30.0 then raise exception 'Budget de 30M dépassé'; end if;

  insert into fantasy_squads(user_id, phase_id) values (auth.uid(), p_phase_id)
    on conflict (user_id, phase_id) do update set user_id = excluded.user_id
    returning id into v_squad;
  delete from fantasy_squad_players where squad_id = v_squad;
  insert into fantasy_squad_players(squad_id, player_id, is_starter)
    select v_squad, (e->>'player_id')::uuid, (e->>'is_starter')::boolean
    from jsonb_array_elements(p_players) e;
  return v_squad;
end $$;

-- ========== TRIGGER : événements de match ==========
create function public.on_match_event() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r match_events; sign int; v_match matches; v_player players; v_pts int;
begin
  if tg_op = 'INSERT' then
    r := new; sign := 1;
    select points into v_pts from scoring_rules where event_type = r.event_type;
    new.points_awarded := coalesce(v_pts, 0);
    r.points_awarded := new.points_awarded;
  else
    r := old; sign := -1;
  end if;

  select * into v_match from matches where id = r.match_id;
  select * into v_player from players where id = r.player_id;

  -- score : but pour l'équipe du joueur ; csc pour l'adversaire
  if r.event_type = 'goal' then
    if v_player.team_id = v_match.home_team_id
      then update matches set home_score = home_score + sign where id = v_match.id;
      else update matches set away_score = away_score + sign where id = v_match.id; end if;
  elsif r.event_type = 'own_goal' then
    if v_player.team_id = v_match.home_team_id
      then update matches set away_score = away_score + sign where id = v_match.id;
      else update matches set home_score = home_score + sign where id = v_match.id; end if;
  end if;

  update players set total_points = total_points + sign * r.points_awarded where id = r.player_id;

  -- points fantasy : titulaires uniquement, pour la phase du match
  with affected as (
    select fs.id as squad_id, fs.user_id
    from fantasy_squads fs
    join fantasy_squad_players fsp on fsp.squad_id = fs.id
    where fsp.player_id = r.player_id and fsp.is_starter and fs.phase_id = v_match.phase_id
  ), upd as (
    update fantasy_squads fs set phase_points = phase_points + sign * r.points_awarded
    from affected a where fs.id = a.squad_id returning a.user_id
  )
  update profiles p set total_points = total_points + sign * r.points_awarded
  where p.id in (select user_id from upd);

  return coalesce(new, old);
end $$;

create trigger trg_match_event_ins before insert on public.match_events
  for each row execute function public.on_match_event();
create trigger trg_match_event_del after delete on public.match_events
  for each row execute function public.on_match_event();

-- ========== CLOTURE DE MATCH : clean sheets ==========
create function public.finish_match(p_match_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m matches;
begin
  if not is_admin() then raise exception 'Réservé aux admins'; end if;
  select * into m from matches where id = p_match_id;
  update matches set status = 'finished' where id = p_match_id;
  if m.away_score = 0 then  -- clean sheet équipe domicile
    insert into match_events(match_id, player_id, event_type)
      select p_match_id, id, 'clean_sheet' from players
      where team_id = m.home_team_id and position in ('GK','DEF');
  end if;
  if m.home_score = 0 then
    insert into match_events(match_id, player_id, event_type)
      select p_match_id, id, 'clean_sheet' from players
      where team_id = m.away_team_id and position in ('GK','DEF');
  end if;
end $$;

-- ========== RLS ==========
alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.phases enable row level security;
alter table public.matches enable row level security;
alter table public.match_events enable row level security;
alter table public.scoring_rules enable row level security;
alter table public.fantasy_squads enable row level security;
alter table public.fantasy_squad_players enable row level security;

create policy read_all on public.profiles for select to authenticated using (true);
create policy update_own_profile on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and role = 'student' or public.is_admin());

do $$ declare t text; begin
  foreach t in array array['teams','players','phases','matches','match_events','scoring_rules'] loop
    execute format('create policy read_all on public.%I for select to authenticated using (true)', t);
    execute format('create policy admin_write on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

create policy squads_read on public.fantasy_squads for select to authenticated using (true);
create policy squads_own on public.fantasy_squads for all to authenticated
  using (user_id = auth.uid()
    and now() < (select deadline_at from public.phases where id = phase_id))
  with check (user_id = auth.uid());

create policy fsp_read on public.fantasy_squad_players for select to authenticated using (true);
create policy fsp_own on public.fantasy_squad_players for all to authenticated
  using (exists (select 1 from public.fantasy_squads fs join public.phases ph on ph.id = fs.phase_id
                 where fs.id = squad_id and fs.user_id = auth.uid() and now() < ph.deadline_at))
  with check (exists (select 1 from public.fantasy_squads fs where fs.id = squad_id and fs.user_id = auth.uid()));
