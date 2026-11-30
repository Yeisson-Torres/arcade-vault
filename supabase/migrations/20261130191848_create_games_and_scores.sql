create table public.games (
  id         text primary key,
  title      text not null,
  short      text not null,
  long       text not null,
  cat        text not null check (cat in ('ARCADE', 'PUZZLE', 'SHOOTER')),
  cover      text not null,
  color      text not null check (color in ('cyan', 'magenta', 'yellow', 'green')),
  created_at timestamptz not null default now()
);

create table public.scores (
  id          uuid primary key default gen_random_uuid(),
  game_id     text not null references public.games (id),
  player_name text not null check (player_name ~ '^[A-Z0-9_]{3,10}$'),
  score       integer not null check (score >= 0),
  user_id     uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create index scores_ranking_idx on public.scores (game_id, score desc, created_at);
create index scores_user_idx on public.scores (user_id);
create index scores_recent_idx on public.scores (created_at desc);

alter table public.games enable row level security;
alter table public.scores enable row level security;

revoke all on public.games, public.scores from anon, authenticated;
grant select on public.games, public.scores to anon, authenticated;
-- El cliente no puede fijar id, user_id ni created_at: los pone la base de datos.
grant insert (game_id, player_name, score) on public.scores to anon, authenticated;

create policy "Juegos de lectura pública"
  on public.games for select to anon, authenticated using (true);

create policy "Puntuaciones de lectura pública"
  on public.scores for select to anon, authenticated using (true);

create policy "Con sesión se usa el nombre del perfil y sin sesión uno libre"
  on public.scores for insert to anon, authenticated
  with check (
    user_id is not distinct from (select auth.uid())
    and case
      when user_id is null then not exists (
        select 1 from public.profiles p where p.username = scores.player_name
      )
      else exists (
        select 1 from public.profiles p
        where p.id = scores.user_id and p.username = scores.player_name
      )
    end
  );

create view public.game_stats with (security_invoker = true) as
  select game_id, max(score) as best, count(*) as total
  from public.scores
  group by game_id;

create function public.top_players(since timestamptz)
returns table (player_name text, score integer)
language sql stable security invoker set search_path = ''
as $$
  select s.player_name, max(s.score)
  from public.scores s
  where s.created_at >= since
  group by s.player_name
  order by 2 desc, min(s.created_at)
  limit 5;
$$;

revoke all on public.game_stats from anon, authenticated;
grant select on public.game_stats to anon, authenticated;
revoke execute on function public.top_players(timestamptz) from public;
grant execute on function public.top_players(timestamptz) to anon, authenticated;

insert into public.games (id, title, short, long, cat, cover, color)
values (
  'rompe-rocas',
  'ROMPE ROCAS',
  'Rompe rocas, caza gemas y encadena.',
  'Pilota un dron minero por un cinturón sin bordes. Parte las rocas hasta liberar sus gemas y recógelas antes de que se apaguen. Encadena para multiplicar, y no te acerques a las rojas.',
  'ARCADE',
  'cover-rompe-rocas',
  'green'
);
