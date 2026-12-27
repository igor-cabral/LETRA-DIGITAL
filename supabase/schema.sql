-- LetraDigital: cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez.
-- As tabelas começam com ld_ para não se misturar com outras do mesmo projeto.

create table if not exists public.ld_ministries (
  id text primary key,
  name text not null,
  login text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.ld_masses (
  id text primary key,
  title text not null,
  date text not null,
  time text not null,
  ministry_id text references public.ld_ministries(id) on delete set null,
  sections_json text not null default '[]',
  created_at timestamptz not null default now()
);
create table if not exists public.ld_notices (
  id text primary key,
  title text not null,
  subtitle text not null default '',
  body text not null,
  color text not null default '#E0B34A',
  icon text not null default 'alerta',
  position integer not null default 0,
  active integer not null default 1,
  created_at timestamptz not null default now()
);
create table if not exists public.ld_meta (key text primary key, value bigint not null);
create table if not exists public.ld_sessions (
  token_hash text primary key,
  role text not null,
  ministry_id text,
  expires_at bigint not null
);
create table if not exists public.ld_screen (
  id integer primary key check (id = 1),
  mass_id text,
  seq bigint not null default 0
);
create table if not exists public.ld_live_states (
  mass_id text primary key references public.ld_masses(id) on delete cascade,
  current_index integer not null default 0,
  black integer not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.ld_login_attempts (key text not null, at timestamptz not null default now());
create index if not exists ld_login_attempts_key on public.ld_login_attempts(key, at);
create index if not exists ld_masses_date on public.ld_masses(date, time);

-- v0.7.0: formatação, modelos de celebração e Novena. Pode rodar de novo sem problema.
alter table public.ld_masses add column if not exists template_id text;
alter table public.ld_masses add column if not exists format_json text not null default '{}';
create table if not exists public.ld_settings (key text primary key, value text not null);
create table if not exists public.ld_templates (
  id text primary key,
  name text not null,
  kind text not null default 'celebration',
  sections_json text not null default '[]',
  created_at timestamptz not null default now()
);

-- Ninguém acessa pelo navegador: RLS ligado sem políticas. Só o servidor (chave secreta) entra.
do $$
declare t text;
begin
  foreach t in array array['ld_ministries','ld_masses','ld_notices','ld_meta','ld_sessions','ld_screen','ld_live_states','ld_login_attempts','ld_settings','ld_templates'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

create or replace function public.ld_poll(p_token text, p_mass text default null) returns json
language sql stable set search_path = public as $$
  select json_build_object(
    'user', (select json_build_object('role', role, 'ministry_id', ministry_id) from ld_sessions
             where token_hash = p_token and expires_at > extract(epoch from now())),
    'rev', coalesce((select value from ld_meta where key = 'rev'), 0),
    'screen', (select json_build_object('massId', mass_id, 'seq', seq) from ld_screen where id = 1),
    'mass', (select row_to_json(m) from (select id, date, time, ministry_id from ld_masses where id = p_mass) m),
    'live', (select row_to_json(l) from (select current_index, black, updated_at from ld_live_states where mass_id = p_mass) l)
  )
$$;

create or replace function public.ld_touch() returns void
language sql set search_path = public as $$
  insert into ld_meta (key, value) values ('rev', 1) on conflict (key) do update set value = ld_meta.value + 1
$$;

create or replace function public.ld_set_screen(p_mass text) returns json
language sql set search_path = public as $$
  insert into ld_screen (id, mass_id, seq) values (1, p_mass, 1)
  on conflict (id) do update set mass_id = excluded.mass_id, seq = ld_screen.seq + 1
  returning json_build_object('massId', mass_id, 'seq', seq)
$$;

-- apaga missas vencidas e sessões expiradas
create or replace function public.ld_cleanup(p_limit text) returns integer
language plpgsql set search_path = public as $$
declare gone integer;
begin
  delete from ld_masses where date || 'T' || time <= p_limit;
  get diagnostics gone = row_count;
  delete from ld_sessions where expires_at <= extract(epoch from now());
  if gone > 0 then perform ld_touch(); end if;
  return gone;
end $$;

-- trava tentativas de senha: 10 por aparelho e 50 por login a cada 15 minutos
create or replace function public.ld_login_attempt(p_ip_key text, p_login_key text) returns boolean
language plpgsql set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_login_key));
  delete from ld_login_attempts where at < now() - interval '15 minutes';
  if (select count(*) from ld_login_attempts where key = p_ip_key) >= 10
     or (select count(*) from ld_login_attempts where key = p_login_key) >= 50 then
    return false;
  end if;
  insert into ld_login_attempts (key) values (p_ip_key), (p_login_key);
  return true;
end $$;

do $$
declare f text;
begin
  foreach f in array array['ld_poll(text,text)','ld_touch()','ld_set_screen(text)','ld_cleanup(text)','ld_login_attempt(text,text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
