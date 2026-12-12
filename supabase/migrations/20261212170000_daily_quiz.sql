create table if not exists public.daily_quiz (
  quiz_date date primary key,
  grade int not null check (grade between 1 and 12),
  topic text not null,
  lesson text not null,
  question text not null,
  answer text not null,
  created_at timestamptz not null default now()
);
alter table public.daily_quiz enable row level security;
grant select on public.daily_quiz to anon, authenticated;
grant all on public.daily_quiz to service_role;
drop policy if exists "read daily quiz" on public.daily_quiz;
create policy "read daily quiz" on public.daily_quiz for select to anon, authenticated using (true);
