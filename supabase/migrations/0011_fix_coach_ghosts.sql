-- Nettoyage des données après une première exécution d'une ancienne version de 0004_coaches.sql :
--  1. chaque entraîneur existe aussi en « joueur » (ou gardien) à 0 M : un participant pourrait le prendre
--     gratuitement et contourner le budget de 35 M ;
--  2. une équipe a son entraîneur enregistré comme gardien à 0 M (et donc aucun entraîneur) ;
--  3. des textes ont été enregistrés avec un mauvais encodage (« JournÃ©e » au lieu de « Journée »).
-- Sans effet sur une base propre : chaque étape ne touche que les lignes qui ont exactement ce défaut.

-- 1. Faux joueurs à 0 M qui doublent l'entraîneur de la même équipe.
--    On garde ceux qui sont déjà dans une équipe fantasy ou qui ont des actions de match (signalés plus bas).
delete from public.players p
 where p.position in ('GK', 'PLAYER')
   and p.price = 0
   and exists (
     select 1 from public.players c
      where c.team_id = p.team_id
        and c.position = 'COACH'
        and lower(trim(c.name)) = lower(trim(p.name))
   )
   and not exists (select 1 from public.fantasy_squad_players f where f.player_id = p.id)
   and not exists (select 1 from public.match_events e where e.player_id = p.id);

-- 2. Équipe sans entraîneur dont un « gardien » à 0 M porte le nom de l'entraîneur prévu par 0004 :
--    il redevient entraîneur, au prix des entraîneurs (5 M, voir 0007).
with coaches(team_short, name) as (
  values
    ('OXF', 'Si Brahim'), ('MOG', 'Othmane Kricha'), ('ANA', 'Omar Nadif'), ('BAJ', 'Ziyad Laalami'),
    ('EGL', 'Hamza Fakhech'), ('3WD', 'Lhassan Oubihi'), ('CEL', 'Talal Errafdi'), ('PRO', 'Mehdi Elamriche'),
    ('ELI', 'Walid Saif'), ('LOC', 'Amine Ouaghni'), ('ITC', 'Khadiri Yasser'), ('ATH', 'Zayd El Ghayati'),
    ('WAG', 'Mohamed Bakkali'), ('AZZ', 'Ismail Baziou'), ('YTB', 'Taha Hoummadi'), ('666', 'Hamza'),
    ('BLU', 'Salah Meftah'), ('7M7', 'Mohammed Aitelhaj'), ('NEX', 'Youssef Hajja'), ('ZWA', 'Yassine El Kanouni'),
    ('CAZ', 'Mohammed El Housni'), ('SLK', 'Ayman El Alami'), ('LAZ', 'Yassine Ainoukrane'), ('HAL', 'Mohamed Amine Sadgal'),
    ('BAN', 'Ismail El Achabi'), ('KHD', 'Ahmed Tourkzi'), ('FCB', 'Chafai Hamza'), ('FRC', 'Chahb Adam'),
    ('TAZ', 'Rida Ait Madi')
)
update public.players p
   set position = 'COACH', price = 5.0
  from coaches c
  join public.teams t on upper(t.short_name) = c.team_short
 where p.team_id = t.id
   and lower(trim(p.name)) = lower(trim(c.name))
   and p.position in ('GK', 'PLAYER')
   and p.price = 0
   and not exists (select 1 from public.players x where x.team_id = t.id and x.position = 'COACH');

-- 3. Textes en double encodage (UTF-8 relu en Latin-1) : « Ã© » → « é », « Ã¨ » → « è », etc.
-- Remplacement explicite des séquences connues (pas de conversion d'encodage, qui dépend de modules optionnels).
create or replace function pg_temp.fix_mojibake(t text) returns text language plpgsql immutable as $$
declare
  pairs text[][] := array[
    ['Ã©', 'é'], ['Ã¨', 'è'], ['Ãª', 'ê'], ['Ã«', 'ë'], ['Ã ', 'à'], ['Ã¢', 'â'], ['Ã§', 'ç'],
    ['Ã®', 'î'], ['Ã¯', 'ï'], ['Ã´', 'ô'], ['Ã¹', 'ù'], ['Ã»', 'û'], ['Ã‰', 'É'], ['Ãˆ', 'È'],
    ['Ã€', 'À'], ['Ã‡', 'Ç'], ['â€™', '’'], ['â€“', '–'], ['â€”', '—'], ['Â·', '·'], ['Â ', ' ']
  ];
  i int;
begin
  if t is null or t !~ '(Ã|Â|â€)' then return t; end if;
  for i in 1 .. array_length(pairs, 1) loop
    t := replace(t, pairs[i][1], pairs[i][2]);
  end loop;
  return t;
end $$;

update public.phases set name = pg_temp.fix_mojibake(name), short_label = pg_temp.fix_mojibake(short_label)
 where name ~ '(Ã|Â|â€)' or short_label ~ '(Ã|Â|â€)';
update public.teams set name = pg_temp.fix_mojibake(name), group_name = pg_temp.fix_mojibake(group_name)
 where name ~ '(Ã|Â|â€)' or group_name ~ '(Ã|Â|â€)';
update public.players set name = pg_temp.fix_mojibake(name) where name ~ '(Ã|Â|â€)';

-- 4. Ce qu'il reste à regarder à la main (affiché dans l'éditeur SQL de Supabase)
do $$
declare r record;
begin
  for r in
    select t.short_name, p.name, p.position
      from public.players p join public.teams t on t.id = p.team_id
     where p.price = 0
  loop
    raise notice 'Toujours à 0 M (déjà choisi en fantasy ou avec des actions de match) : % — % (%)', r.short_name, r.name, r.position;
  end loop;
  for r in
    select t.short_name,
           count(*) filter (where p.position = 'GK') as gk,
           count(*) filter (where p.position = 'COACH') as coach
      from public.teams t left join public.players p on p.team_id = t.id
     group by t.short_name
    having count(*) filter (where p.position = 'GK') <> 1 or count(*) filter (where p.position = 'COACH') <> 1
  loop
    raise notice 'Effectif à vérifier : % — % gardien(s), % entraîneur(s)', r.short_name, r.gk, r.coach;
  end loop;
end $$;
