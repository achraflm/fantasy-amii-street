-- CRUD Joueurs : dédoublonnage + contrainte 6 joueurs max + 1 coach max par équipe

-- 1. Supprimer les éventuels doublons exacts (en gardant celui déjà utilisé dans une équipe fantasy si présent)
with ranked as (
  select
    p.id,
    row_number() over (
      partition by p.team_id, lower(trim(p.name)), p.position
      order by exists (
        select 1 from public.fantasy_squad_players fsp where fsp.player_id = p.id
      ) desc, p.id asc
    ) as rn
  from public.players p
)
delete from public.players
where id in (select id from ranked where rn > 1);

-- 2. Index unique anti-doublon par équipe et poste
create unique index if not exists idx_players_team_name_pos
  on public.players (team_id, lower(trim(name)), position);

-- 3. Trigger de contrôle des quotas par équipe : max 6 joueurs (GK/PLAYER) + max 1 coach (COACH)
create or replace function public.guard_team_roster_limits() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_count int;
begin
  if new.position = 'COACH' then
    select count(*) into v_count
      from public.players
     where team_id = new.team_id
       and position = 'COACH'
       and id is distinct from new.id;
    if v_count >= 1 then
      raise exception 'Limite atteinte : 1 coach maximum par équipe';
    end if;
  else
    select count(*) into v_count
      from public.players
     where team_id = new.team_id
       and position in ('GK', 'PLAYER')
       and id is distinct from new.id;
    if v_count >= 6 then
      raise exception 'Limite atteinte : 6 joueurs maximum par équipe';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_team_roster_limits on public.players;
create trigger trg_guard_team_roster_limits
  before insert or update of team_id, position on public.players
  for each row execute function public.guard_team_roster_limits();
