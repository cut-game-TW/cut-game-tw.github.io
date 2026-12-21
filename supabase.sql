create table public.scores (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 12),
  score int not null check (score between 1 and 60000),
  done int not null default 0 check (done between 0 and 200),
  chops int not null default 0 check (chops between 0 and 900),
  cps int not null default 0 check (cps between 0 and 40),
  created_at timestamptz not null default now()
);
alter table public.scores enable row level security;
create policy "everyone can read" on public.scores for select using (true);
create policy "everyone can add" on public.scores for insert with check (true);
grant select, insert on public.scores to anon;
