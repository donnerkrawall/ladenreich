-- Ladenreich MMO – Grundschema (Postgres). Läuft auf PGlite (lokal) und auf jeder Postgres-Instanz (z. B. Supabase).

create table if not exists schema_migrations (
  version integer primary key,
  name text not null,
  applied_at timestamptz not null default now()
);

-- Ein Spieler ist entweder ein Mensch oder ein Bot. Beide nutzen dieselben Regeln.
create table if not exists players (
  id uuid primary key,
  name text not null unique,
  is_bot boolean not null default false,
  session_token text,
  -- Aus dem Spielstand gespiegelt, damit Abfragen und Anzeigen schnell bleiben.
  cash numeric(14,2) not null default 0,
  day integer not null default 1,
  level integer not null default 1,
  -- Kompletter GameState (src/game/types.ts) als JSONB.
  state jsonb not null,
  -- Handelslager auf dem Spielermarkt: { "coffee": 12, "pastry": 4 }
  stock jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Steuerung der Bots (Admin-UI / Admin-API).
create table if not exists bot_configs (
  player_id uuid primary key references players(id) on delete cascade,
  enabled boolean not null default true,
  -- { priceAggression: 0..2, tradeActivity: 0..2, workEthic: 0..2 }
  behavior jsonb not null default '{"priceAggression":1,"tradeActivity":1,"workEthic":1}'::jsonb,
  last_produced_day integer not null default 0,
  last_tick_at timestamptz,
  updated_at timestamptz not null default now()
);

-- Angebote auf dem Spielermarkt.
create table if not exists market_listings (
  id uuid primary key,
  seller_id uuid not null references players(id) on delete cascade,
  product_id text not null,
  quantity integer not null check (quantity > 0),
  price_per_unit numeric(10,2) not null check (price_per_unit > 0),
  created_at timestamptz not null default now()
);

create index if not exists market_listings_product_idx on market_listings (product_id, price_per_unit);
create index if not exists market_listings_seller_idx on market_listings (seller_id);

-- Jeder Kauf auf dem Markt, egal ob Mensch oder Bot.
create table if not exists market_trades (
  id uuid primary key,
  listing_id uuid references market_listings(id) on delete set null,
  buyer_id uuid not null references players(id) on delete cascade,
  seller_id uuid not null references players(id) on delete cascade,
  product_id text not null,
  quantity integer not null check (quantity > 0),
  price_per_unit numeric(10,2) not null,
  total numeric(12,2) not null,
  world_day integer not null,
  created_at timestamptz not null default now()
);

create index if not exists market_trades_created_idx on market_trades (created_at desc);

-- Protokoll aller Spieler- und Admin-Aktionen.
create table if not exists action_log (
  id bigserial primary key,
  player_id uuid references players(id) on delete set null,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists action_log_created_idx on action_log (created_at desc);

-- Eine Zeile: Weltuhr (Versatz für Simulationstage) und Tick-Zähler.
create table if not exists world_state (
  id integer primary key check (id = 1),
  clock_offset_ms bigint not null default 0,
  tick integer not null default 0,
  updated_at timestamptz not null default now()
);

insert into world_state (id) values (1) on conflict (id) do nothing;
