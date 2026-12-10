-- Already applied to the live project on 2026-12-10. Commit this file so the repo matches.
create table if not exists public.enquiries (
  id            uuid primary key default gen_random_uuid(),
  parent_name   text not null check (char_length(parent_name) between 1 and 120),
  email         text not null check (char_length(email) <= 200),
  phone         text check (char_length(phone) <= 40),
  student_grade text check (char_length(student_grade) <= 20),
  subject       text check (char_length(subject) <= 120),
  message       text not null check (char_length(message) between 1 and 3000),
  status        text not null default 'new' check (status in ('new','replied','closed')),
  captcha_score numeric,
  created_at    timestamptz not null default now()
);
alter table public.enquiries enable row level security;
create policy "tutor reads enquiries"   on public.enquiries for select using (public.is_tutor());
create policy "tutor updates enquiries" on public.enquiries for update using (public.is_tutor()) with check (public.is_tutor());
create policy "tutor deletes enquiries" on public.enquiries for delete using (public.is_tutor());

create table if not exists public.testimonials (
  id          uuid primary key default gen_random_uuid(),
  author_name text not null check (char_length(author_name) between 1 and 80),
  relation    text check (char_length(relation) <= 80),
  message     text not null check (char_length(message) between 10 and 1000),
  rating      int  check (rating between 1 and 5),
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);
alter table public.testimonials enable row level security;
create policy "public reads approved testimonials" on public.testimonials
  for select using (status = 'approved' or public.is_tutor());
create policy "tutor updates testimonials" on public.testimonials for update using (public.is_tutor()) with check (public.is_tutor());
create policy "tutor deletes testimonials" on public.testimonials for delete using (public.is_tutor());

create table if not exists public.site_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;
create policy "public reads settings" on public.site_settings for select using (true);
create policy "tutor writes settings" on public.site_settings for all
  using (public.is_tutor()) with check (public.is_tutor());

insert into public.site_settings (key, value) values
  ('testimonials_enabled', 'true'::jsonb),
  ('testimonial_form_enabled', 'true'::jsonb)
on conflict (key) do nothing;
