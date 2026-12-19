-- Runde 12: Spieler-Auftragsbörse (E2) und NPC-Vorlage für das Stadtleben (E1).

-- Angebote auf der Auftragsbörse. Feste Vorlagen; Lohn und Gebühr werden beim Einstellen vom Server eingezogen.
create table if not exists order_board (
  id uuid primary key,
  creator_id uuid not null references players(id) on delete cascade,
  product_id text not null,
  quantity integer not null check (quantity > 0),
  reward numeric(12,2) not null check (reward > 0),
  fee numeric(12,2) not null default 0,
  status text not null default 'open',
  taker_id uuid references players(id) on delete set null,
  created_world_day bigint not null,
  due_world_day bigint not null,
  delivered_world_day bigint,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);

create index if not exists order_board_status_idx on order_board (status, due_world_day);
create index if not exists order_board_creator_idx on order_board (creator_id, created_world_day);

-- Jede angenommene Lieferung (Spieler- oder NPC-Auftrag). Zählt das Tageslimit von zwei Annahmen.
create table if not exists order_deliveries (
  id uuid primary key,
  order_id uuid references order_board(id) on delete set null,
  npc_name text,
  taker_id uuid not null references players(id) on delete cascade,
  product_id text not null,
  quantity integer not null check (quantity > 0),
  reward numeric(12,2) not null,
  world_day bigint not null,
  created_at timestamptz not null default now()
);

create index if not exists order_deliveries_taker_idx on order_deliveries (taker_id, world_day);

-- E1: NPC-Vorlage als Teil der Welt (JSONB-Liste; leer = Standardvorlage aus data.ts).
alter table world_state add column if not exists npc_config jsonb;
