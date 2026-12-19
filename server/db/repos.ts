import type { GameState } from '../../src/game/types';
import { levelFromXp } from '../../src/game/engine';
import type { BotBehavior, MarketListing, MarketStock, MarketTrade } from '../../src/game/market';
import { normalizeBehavior, normalizeStock } from '../../src/game/market';
import type { Queryable } from './db';

/** Datenzugriff: nur SQL, keine Spiellogik. Läuft auf PGlite und Postgres gleich. */

export interface PlayerRecord {
  id: string;
  name: string;
  isBot: boolean;
  token: string | null;
  passwordHash: string | null;
  state: GameState;
  stock: MarketStock;
}

export interface PlayerSummary {
  id: string;
  name: string;
  isBot: boolean;
  day: number;
  level: number;
  cash: number;
  shops: number;
  xp: number;
  createdAt: number | null;
}

export interface BotRecord {
  playerId: string;
  name: string;
  enabled: boolean;
  behavior: BotBehavior;
  lastProducedDay: number;
  state: GameState;
  stock: MarketStock;
  updatedAt: string | null;
}

function num(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function parseJson<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T;
}

function mapListing(row: Record<string, unknown>): MarketListing {
  return {
    id: String(row.id),
    sellerId: String(row.seller_id),
    sellerName: String(row.seller_name ?? ''),
    sellerIsBot: row.seller_is_bot === true,
    productId: String(row.product_id),
    quantity: num(row.quantity),
    pricePerUnit: num(row.price_per_unit),
    createdAt: row.created_at instanceof Date ? row.created_at.getTime() : num(row.created_at),
  };
}

function mapPlayerRow(row: Record<string, unknown>): PlayerRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    isBot: row.is_bot === true,
    token: row.session_token === null || row.session_token === undefined ? null : String(row.session_token),
    passwordHash: row.password_hash === null || row.password_hash === undefined ? null : String(row.password_hash),
    state: parseJson<GameState>(row.state, {} as GameState),
    stock: normalizeStock(parseJson<unknown>(row.stock, {})),
  };
}

function mapTrade(row: Record<string, unknown>): MarketTrade {
  return {
    id: String(row.id),
    listingId: row.listing_id === null || row.listing_id === undefined ? null : String(row.listing_id),
    buyerId: String(row.buyer_id),
    buyerName: String(row.buyer_name ?? ''),
    sellerId: String(row.seller_id),
    sellerName: String(row.seller_name ?? ''),
    productId: String(row.product_id),
    quantity: num(row.quantity),
    pricePerUnit: num(row.price_per_unit),
    total: num(row.total),
    worldDay: num(row.world_day),
    createdAt: row.created_at instanceof Date ? row.created_at.getTime() : num(row.created_at),
  };
}

export class PlayerRepo {
  constructor(private db: Queryable) {}

  async create(input: {
    id: string;
    name: string;
    isBot: boolean;
    token: string | null;
    passwordHash?: string | null;
    state: GameState;
    stock?: MarketStock;
  }): Promise<PlayerRecord> {
    const state = input.state;
    const stock = input.stock ?? {};
    const passwordHash = input.passwordHash ?? null;
    await this.db.query(
      `insert into players (id, name, is_bot, session_token, password_hash, cash, day, level, state, stock)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb)`,
      [input.id, input.name, input.isBot, input.token, passwordHash, state.cash, state.day, levelFromXp(state.xp), JSON.stringify(state), JSON.stringify(stock)],
    );
    return { id: input.id, name: input.name, isBot: input.isBot, token: input.token, passwordHash, state, stock };
  }

  async findById(id: string): Promise<PlayerRecord | null> {
    const res = await this.db.query<Record<string, unknown>>(
      'select id, name, is_bot, session_token, password_hash, state, stock from players where id = $1',
      [id],
    );
    const row = res.rows[0];
    return row ? mapPlayerRow(row) : null;
  }

  async findByName(name: string): Promise<PlayerRecord | null> {
    const res = await this.db.query<Record<string, unknown>>(
      'select id, name, is_bot, session_token, password_hash, state, stock from players where name = $1',
      [name],
    );
    const row = res.rows[0];
    return row ? mapPlayerRow(row) : null;
  }

  async setPasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db.query('update players set password_hash = $2, updated_at = now() where id = $1', [id, passwordHash]);
  }

  async list(): Promise<PlayerSummary[]> {
    const res = await this.db.query<Record<string, unknown>>(
      `select p.id, p.name, p.is_bot, p.day, p.level, p.cash,
              coalesce((p.state->>'xp')::numeric, 0) as xp, p.created_at,
              (select count(*) from jsonb_array_elements(p.state->'shops')) as shops
       from players p
       order by p.is_bot asc, p.created_at asc`,
    );
    return res.rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      isBot: row.is_bot === true,
      day: num(row.day),
      level: num(row.level),
      cash: num(row.cash),
      shops: num(row.shops),
      xp: num(row.xp),
      createdAt: row.created_at instanceof Date ? row.created_at.getTime() : null,
    }));
  }

  async saveState(id: string, state: GameState): Promise<void> {
    await this.db.query(
      `update players set state = $2::jsonb, cash = $3, day = $4, level = $5, updated_at = now() where id = $1`,
      [id, JSON.stringify(state), state.cash, state.day, levelFromXp(state.xp)],
    );
  }

  async saveStateAndStock(id: string, state: GameState, stock: MarketStock): Promise<void> {
    await this.db.query(
      `update players set state = $2::jsonb, stock = $3::jsonb, cash = $4, day = $5, level = $6, updated_at = now()
       where id = $1`,
      [id, JSON.stringify(state), JSON.stringify(stock), state.cash, state.day, levelFromXp(state.xp)],
    );
  }

  async saveStock(id: string, stock: MarketStock): Promise<void> {
    await this.db.query('update players set stock = $2::jsonb, updated_at = now() where id = $1', [id, JSON.stringify(stock)]);
  }

  async delete(id: string): Promise<void> {
    await this.db.query('delete from players where id = $1', [id]);
  }

  async countHumans(): Promise<number> {
    const res = await this.db.query<{ n: string | number }>('select count(*) as n from players where is_bot = false');
    return num(res.rows[0]?.n);
  }
}

export class MarketRepo {
  constructor(private db: Queryable) {}

  async listListings(productId?: string): Promise<MarketListing[]> {
    const res = await this.db.query<Record<string, unknown>>(
      `select l.id, l.seller_id, l.product_id, l.quantity, l.price_per_unit, l.created_at,
              p.name as seller_name, p.is_bot as seller_is_bot
       from market_listings l join players p on p.id = l.seller_id
       ${productId ? 'where l.product_id = $1' : ''}
       order by l.product_id asc, l.price_per_unit asc, l.created_at asc`,
      productId ? [productId] : [],
    );
    return res.rows.map(mapListing);
  }

  async listingsBySeller(sellerId: string): Promise<MarketListing[]> {
    const res = await this.db.query<Record<string, unknown>>(
      `select l.id, l.seller_id, l.product_id, l.quantity, l.price_per_unit, l.created_at,
              p.name as seller_name, p.is_bot as seller_is_bot
       from market_listings l join players p on p.id = l.seller_id
       where l.seller_id = $1
       order by l.created_at asc`,
      [sellerId],
    );
    return res.rows.map(mapListing);
  }

  async findListing(id: string, forUpdate = false): Promise<MarketListing | null> {
    const res = await this.db.query<Record<string, unknown>>(
      `select l.id, l.seller_id, l.product_id, l.quantity, l.price_per_unit, l.created_at,
              p.name as seller_name, p.is_bot as seller_is_bot
       from market_listings l join players p on p.id = l.seller_id
       where l.id = $1 ${forUpdate ? 'for update of l' : ''}`,
      [id],
    );
    const row = res.rows[0];
    return row ? mapListing(row) : null;
  }

  async insertListing(input: { id: string; sellerId: string; productId: string; quantity: number; pricePerUnit: number }): Promise<void> {
    await this.db.query(
      'insert into market_listings (id, seller_id, product_id, quantity, price_per_unit) values ($1, $2, $3, $4, $5)',
      [input.id, input.sellerId, input.productId, input.quantity, input.pricePerUnit],
    );
  }

  async updateListingQuantity(id: string, quantity: number): Promise<void> {
    if (quantity <= 0) {
      await this.deleteListing(id);
      return;
    }
    await this.db.query('update market_listings set quantity = $2 where id = $1', [id, quantity]);
  }

  async deleteListing(id: string): Promise<void> {
    await this.db.query('delete from market_listings where id = $1', [id]);
  }

  async insertTrade(input: {
    id: string;
    listingId: string | null;
    buyerId: string;
    sellerId: string;
    productId: string;
    quantity: number;
    pricePerUnit: number;
    total: number;
    worldDay: number;
  }): Promise<void> {
    await this.db.query(
      `insert into market_trades (id, listing_id, buyer_id, seller_id, product_id, quantity, price_per_unit, total, world_day)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [input.id, input.listingId, input.buyerId, input.sellerId, input.productId, input.quantity, input.pricePerUnit, input.total, input.worldDay],
    );
  }

  async recentTrades(limit = 25): Promise<MarketTrade[]> {
    const res = await this.db.query<Record<string, unknown>>(
      `select t.id, t.listing_id, t.buyer_id, t.seller_id, t.product_id, t.quantity, t.price_per_unit, t.total,
              t.world_day, t.created_at, b.name as buyer_name, s.name as seller_name
       from market_trades t
       join players b on b.id = t.buyer_id
       join players s on s.id = t.seller_id
       order by t.created_at desc, t.id desc
       limit $1`,
      [limit],
    );
    return res.rows.map(mapTrade);
  }
}

export interface OrderRecord {
  id: string;
  creatorId: string;
  creatorName: string;
  productId: string;
  quantity: number;
  reward: number;
  fee: number;
  status: string;
  takerId: string | null;
  createdWorldDay: number;
  dueWorldDay: number;
  deliveredWorldDay: number | null;
  createdAt: number;
}

export interface OrderDeliveryRecord {
  id: string;
  orderId: string | null;
  npcName: string | null;
  takerId: string;
  takerName: string;
  creatorName: string;
  productId: string;
  quantity: number;
  reward: number;
  worldDay: number;
  createdAt: number;
}

function mapOrder(row: Record<string, unknown>): OrderRecord {
  return {
    id: String(row.id),
    creatorId: String(row.creator_id),
    creatorName: String(row.creator_name ?? ''),
    productId: String(row.product_id),
    quantity: num(row.quantity),
    reward: num(row.reward),
    fee: num(row.fee),
    status: String(row.status),
    takerId: row.taker_id === null || row.taker_id === undefined ? null : String(row.taker_id),
    createdWorldDay: num(row.created_world_day),
    dueWorldDay: num(row.due_world_day),
    deliveredWorldDay: row.delivered_world_day === null || row.delivered_world_day === undefined ? null : num(row.delivered_world_day),
    createdAt: row.created_at instanceof Date ? row.created_at.getTime() : num(row.created_at),
  };
}

function mapDelivery(row: Record<string, unknown>): OrderDeliveryRecord {
  return {
    id: String(row.id),
    orderId: row.order_id === null || row.order_id === undefined ? null : String(row.order_id),
    npcName: row.npc_name === null || row.npc_name === undefined ? null : String(row.npc_name),
    takerId: String(row.taker_id),
    takerName: String(row.taker_name ?? ''),
    creatorName: String(row.creator_name ?? row.npc_name ?? ''),
    productId: String(row.product_id),
    quantity: num(row.quantity),
    reward: num(row.reward),
    worldDay: num(row.world_day),
    createdAt: row.created_at instanceof Date ? row.created_at.getTime() : num(row.created_at),
  };
}

export class OrderRepo {
  constructor(private db: Queryable) {}

  async insertOrder(input: {
    id: string;
    creatorId: string;
    productId: string;
    quantity: number;
    reward: number;
    fee: number;
    createdWorldDay: number;
    dueWorldDay: number;
  }): Promise<void> {
    await this.db.query(
      `insert into order_board (id, creator_id, product_id, quantity, reward, fee, status, created_world_day, due_world_day)
       values ($1, $2, $3, $4, $5, $6, 'open', $7, $8)`,
      [input.id, input.creatorId, input.productId, input.quantity, input.reward, input.fee, input.createdWorldDay, input.dueWorldDay],
    );
  }

  async listOpenOrders(): Promise<OrderRecord[]> {
    const res = await this.db.query<Record<string, unknown>>(
      `select o.id, o.creator_id, o.product_id, o.quantity, o.reward, o.fee, o.status, o.taker_id,
              o.created_world_day, o.due_world_day, o.delivered_world_day, o.created_at, p.name as creator_name
       from order_board o join players p on p.id = o.creator_id
       where o.status = 'open'
       order by o.created_at asc, o.id asc`,
    );
    return res.rows.map(mapOrder);
  }

  async findOrder(id: string, forUpdate = false): Promise<OrderRecord | null> {
    const res = await this.db.query<Record<string, unknown>>(
      `select o.id, o.creator_id, o.product_id, o.quantity, o.reward, o.fee, o.status, o.taker_id,
              o.created_world_day, o.due_world_day, o.delivered_world_day, o.created_at, p.name as creator_name
       from order_board o join players p on p.id = o.creator_id
       where o.id = $1 ${forUpdate ? 'for update of o' : ''}`,
      [id],
    );
    const row = res.rows[0];
    return row ? mapOrder(row) : null;
  }

  async listExpiredOpen(worldDay: number): Promise<OrderRecord[]> {
    const res = await this.db.query<Record<string, unknown>>(
      `select o.id, o.creator_id, o.product_id, o.quantity, o.reward, o.fee, o.status, o.taker_id,
              o.created_world_day, o.due_world_day, o.delivered_world_day, o.created_at, p.name as creator_name
       from order_board o join players p on p.id = o.creator_id
       where o.status = 'open' and o.due_world_day < $1
       order by o.created_at asc
       for update of o`,
      [worldDay],
    );
    return res.rows.map(mapOrder);
  }

  async markDelivered(id: string, takerId: string, worldDay: number): Promise<void> {
    await this.db.query(
      `update order_board set status = 'delivered', taker_id = $2, delivered_world_day = $3, delivered_at = now() where id = $1`,
      [id, takerId, worldDay],
    );
  }

  async markExpired(id: string): Promise<void> {
    await this.db.query(`update order_board set status = 'expired' where id = $1`, [id]);
  }

  async countPostedByCreatorOnDay(creatorId: string, worldDay: number): Promise<number> {
    const res = await this.db.query<{ n: string | number }>(
      'select count(*) as n from order_board where creator_id = $1 and created_world_day = $2',
      [creatorId, worldDay],
    );
    return num(res.rows[0]?.n);
  }

  async countDeliveriesByTakerOnDay(takerId: string, worldDay: number): Promise<number> {
    const res = await this.db.query<{ n: string | number }>(
      'select count(*) as n from order_deliveries where taker_id = $1 and world_day = $2',
      [takerId, worldDay],
    );
    return num(res.rows[0]?.n);
  }

  async insertDelivery(input: {
    id: string;
    orderId: string | null;
    npcName: string | null;
    takerId: string;
    productId: string;
    quantity: number;
    reward: number;
    worldDay: number;
  }): Promise<void> {
    await this.db.query(
      `insert into order_deliveries (id, order_id, npc_name, taker_id, product_id, quantity, reward, world_day)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [input.id, input.orderId, input.npcName, input.takerId, input.productId, input.quantity, input.reward, input.worldDay],
    );
  }

  async recentDeliveries(limit = 6): Promise<OrderDeliveryRecord[]> {
    const res = await this.db.query<Record<string, unknown>>(
      `select d.id, d.order_id, d.npc_name, d.taker_id, d.product_id, d.quantity, d.reward, d.world_day, d.created_at,
              p.name as taker_name, coalesce(d.npc_name, c.name, 'Auftrag') as creator_name
       from order_deliveries d
       join players p on p.id = d.taker_id
       left join order_board o on o.id = d.order_id
       left join players c on c.id = o.creator_id
       order by d.created_at desc, d.id desc
       limit $1`,
      [limit],
    );
    return res.rows.map(mapDelivery);
  }
}

export class BotRepo {
  constructor(private db: Queryable) {}

  async ensureConfig(playerId: string, behavior: BotBehavior = normalizeBehavior({})): Promise<void> {
    await this.db.query(
      `insert into bot_configs (player_id, enabled, behavior) values ($1, true, $2::jsonb)
       on conflict (player_id) do nothing`,
      [playerId, JSON.stringify(behavior)],
    );
  }

  async listBots(): Promise<BotRecord[]> {
    const res = await this.db.query<Record<string, unknown>>(
      `select p.id, p.name, p.state, p.stock, c.enabled, c.behavior, c.last_produced_day, c.updated_at
       from bot_configs c join players p on p.id = c.player_id
       order by p.created_at asc, p.name asc`,
    );
    return res.rows.map((row) => ({
      playerId: String(row.id),
      name: String(row.name),
      enabled: row.enabled === true,
      behavior: normalizeBehavior(parseJson<unknown>(row.behavior, {})),
      lastProducedDay: num(row.last_produced_day),
      state: parseJson<GameState>(row.state, {} as GameState),
      stock: normalizeStock(parseJson<unknown>(row.stock, {})),
      updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : null,
    }));
  }

  async updateConfig(
    playerId: string,
    patch: { enabled?: boolean; behavior?: BotBehavior; lastProducedDay?: number; touchTick?: boolean },
  ): Promise<void> {
    const sets: string[] = [];
    const params: unknown[] = [playerId];
    if (patch.enabled !== undefined) {
      params.push(patch.enabled);
      sets.push(`enabled = $${params.length}`);
    }
    if (patch.behavior !== undefined) {
      params.push(JSON.stringify(patch.behavior));
      sets.push(`behavior = $${params.length}::jsonb`);
    }
    if (patch.lastProducedDay !== undefined) {
      params.push(patch.lastProducedDay);
      sets.push(`last_produced_day = $${params.length}`);
    }
    if (patch.touchTick) sets.push('last_tick_at = now()');
    if (sets.length === 0) return;
    sets.push('updated_at = now()');
    await this.db.query(`update bot_configs set ${sets.join(', ')} where player_id = $1`, params);
  }
}

export class WorldRepo {
  constructor(private db: Queryable) {}

  async getClockOffsetMs(): Promise<number> {
    const res = await this.db.query<{ clock_offset_ms: string | number }>('select clock_offset_ms from world_state where id = 1');
    return num(res.rows[0]?.clock_offset_ms);
  }

  async addClockOffsetMs(deltaMs: number): Promise<number> {
    const res = await this.db.query<{ clock_offset_ms: string | number }>(
      `update world_state set clock_offset_ms = clock_offset_ms + $1, updated_at = now() where id = 1 returning clock_offset_ms`,
      [deltaMs],
    );
    return num(res.rows[0]?.clock_offset_ms);
  }

  async incrementTick(): Promise<number> {
    const res = await this.db.query<{ tick: string | number }>(
      'update world_state set tick = tick + 1, updated_at = now() where id = 1 returning tick',
    );
    return num(res.rows[0]?.tick);
  }

  async getTick(): Promise<number> {
    const res = await this.db.query<{ tick: string | number }>('select tick from world_state where id = 1');
    return num(res.rows[0]?.tick);
  }

  /** E1: gespeicherte NPC-Vorlage (JSONB) oder null, wenn die Standardvorlage gilt. */
  async getNpcConfig(): Promise<unknown> {
    const res = await this.db.query<{ npc_config: unknown }>('select npc_config from world_state where id = 1');
    const raw = res.rows[0]?.npc_config;
    return parseJson<unknown>(raw ?? null, null);
  }

  async setNpcConfig(config: unknown): Promise<void> {
    await this.db.query('update world_state set npc_config = $1::jsonb, updated_at = now() where id = 1', [
      JSON.stringify(config),
    ]);
  }
}

export class ActionLogRepo {
  constructor(private db: Queryable) {}

  async add(playerId: string | null, type: string, payload: unknown = {}): Promise<void> {
    await this.db.query('insert into action_log (player_id, type, payload) values ($1, $2, $3::jsonb)', [
      playerId,
      type,
      JSON.stringify(payload ?? {}),
    ]);
  }

  async recent(limit = 40): Promise<{ id: number; playerId: string | null; type: string; payload: unknown; createdAt: string }[]> {
    const res = await this.db.query<Record<string, unknown>>(
      'select id, player_id, type, payload, created_at from action_log order by id desc limit $1',
      [limit],
    );
    return res.rows.map((row) => ({
      id: num(row.id),
      playerId: row.player_id === null ? null : String(row.player_id),
      type: String(row.type),
      payload: parseJson<unknown>(row.payload, {}),
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? ''),
    }));
  }
}

export interface Repos {
  players: PlayerRepo;
  market: MarketRepo;
  orders: OrderRepo;
  bots: BotRepo;
  world: WorldRepo;
  log: ActionLogRepo;
}

export function repos(db: Queryable): Repos {
  return {
    players: new PlayerRepo(db),
    market: new MarketRepo(db),
    orders: new OrderRepo(db),
    bots: new BotRepo(db),
    world: new WorldRepo(db),
    log: new ActionLogRepo(db),
  };
}
