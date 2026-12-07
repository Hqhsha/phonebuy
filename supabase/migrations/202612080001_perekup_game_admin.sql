-- Перекупыч: серверные данные игры и закрытая роль владельца.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin')),
  created_at timestamptz not null default now()
);
revoke all on private.admin_users from public, anon, authenticated;
alter table private.admin_users enable row level security;

create table if not exists public.game_players (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  nickname text not null default 'Новый игрок',
  balance bigint not null default 10000 check (balance >= 0),
  level integer not null default 1,
  experience bigint not null default 0,
  is_banned boolean not null default false,
  ban_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.game_vehicles (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.game_players(id) on delete cascade,
  title text not null,
  brand text,
  model text,
  year integer,
  condition integer not null default 100 check (condition between 0 and 100),
  mileage integer not null default 0,
  purchase_price bigint not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.game_listings (
  id uuid primary key default gen_random_uuid(),
  player_id uuid references public.game_players(id) on delete set null,
  vehicle_id uuid references public.game_vehicles(id) on delete set null,
  title text not null,
  price bigint not null default 0,
  status text not null default 'active' check (status in ('active','sold','removed')),
  created_at timestamptz not null default now()
);
create table if not exists public.game_clans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  owner_player_id uuid references public.game_players(id) on delete set null,
  members_count integer not null default 1,
  created_at timestamptz not null default now()
);
create table if not exists public.admin_audit (
  id bigint generated always as identity primary key,
  admin_user_id uuid not null references auth.users(id),
  action text not null,
  target_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists game_players_nickname_idx on public.game_players (lower(nickname));
create index if not exists game_listings_status_idx on public.game_listings(status);
alter table public.game_players enable row level security;
alter table public.game_vehicles enable row level security;
alter table public.game_listings enable row level security;
alter table public.game_clans enable row level security;
alter table public.admin_audit enable row level security;
-- Нет клиентских политик: чтение/изменение игровых таблиц идёт только через проверенную Edge Function.
revoke all on public.game_players, public.game_vehicles, public.game_listings, public.game_clans, public.admin_audit from anon, authenticated;
grant usage on schema public to anon, authenticated;
