import { randomUUID } from 'node:crypto';
import { PRODUCTS, SHOP_TYPES } from '../src/game/data';
import {
  advanceOffline,
  createInitialState,
  decorUpgradeCost,
  doJob,
  formatMoney,
  getLocation,
  getProduct,
  hireStaff,
  jobBoardForDay,
  levelFromXp,
  listedProductIds,
  maxShopsForLevel,
  openShop,
  round2,
  roundTo5Cents,
  setPrice,
  suggestedPrice,
  upgradeDecor,
  upgradeShopToLaden,
} from '../src/game/engine';
import {
  DEFAULT_BEHAVIOR,
  MARKET,
  addStock,
  marketTargetPrice,
  botBuyLimit,
  normalizeBehavior,
  stockOf,
  type BotBehavior,
  type MarketStock,
} from '../src/game/market';
import type { GameState } from '../src/game/types';
import { normalizeNpcConfig } from '../src/game/npcs';
import type { Db } from './db/db';
import { repos, type BotRecord } from './db/repos';
import { MarketService } from './marketService';

export interface BotSeed {
  name: string;
  behavior: BotBehavior;
  locationIds: string[];
}

/** Die 5 Bots. Sie starten wie ein Mensch mit 300 € und nutzen dieselben Engine-Regeln. */
export const BOT_SEEDS: BotSeed[] = [
  { name: 'Mara Kessler', behavior: { priceAggression: 0.6, tradeActivity: 1.3, workEthic: 1.2 }, locationIds: ['wohnviertel', 'parkwiese', 'altstadt'] },
  { name: 'Tobias Brandt', behavior: { priceAggression: 1.4, tradeActivity: 0.7, workEthic: 1.0 }, locationIds: ['campus', 'bahnhof', 'buero'] },
  { name: 'Yusuf Demir', behavior: { priceAggression: 1.0, tradeActivity: 1.0, workEthic: 1.4 }, locationIds: ['altstadt', 'markt', 'campus'] },
  { name: 'Lena Hoffmann', behavior: { priceAggression: 0.8, tradeActivity: 1.6, workEthic: 0.9 }, locationIds: ['hafen', 'parkwiese', 'wohnviertel'] },
  { name: 'Piet Sanders', behavior: { priceAggression: 1.2, tradeActivity: 0.8, workEthic: 1.1 }, locationIds: ['gewerbehof', 'einkaufsmeile', 'buero'] },
];

export type AdminBotAction = 'work' | 'openShop' | 'price' | 'market';

export interface BotContext {
  db: Db;
  now: () => number;
  rng: () => number;
  makeId?: () => string;
  market?: MarketService;
}

function makeMarket(ctx: BotContext): MarketService {
  if (ctx.market) return ctx.market;
  return new MarketService({
    db: ctx.db,
    now: ctx.now,
    worldNow: async () => (await repos(ctx.db).world.getClockOffsetMs()) + ctx.now(),
    makeId: ctx.makeId,
  });
}

/** Legt fehlende Bots an. Vorhandene Bots bleiben unangetastet (Spielstand bleibt erhalten). */
export async function seedBots(ctx: BotContext, worldNow: number): Promise<number> {
  const r = repos(ctx.db);
  const existing = await r.bots.listBots();
  const names = new Set(existing.map((b) => b.name));
  let created = 0;
  for (const seed of BOT_SEEDS) {
    if (names.has(seed.name)) continue;
    const id = (ctx.makeId ?? randomUUID)();
    const state = { ...createInitialState(worldNow, seed.name), onboardingStep: 5 };
    try {
      await r.players.create({ id, name: seed.name, isBot: true, token: null, passwordHash: null, state, stock: {} });
      await r.bots.ensureConfig(id, normalizeBehavior(seed.behavior));
      created += 1;
    } catch {
      // Name schon vergeben (z. B. von einem Menschen) – dann diesen Bot überspringen.
    }
  }
  return created;
}

/** Ein Bot setzt seine Preise an Nachfrage, Verhalten und die Konkurrenz am Standort an. */
function aiAlignPrices(
  state: GameState,
  botId: string,
  behavior: BotBehavior,
  competitors: { locationId: string; prices: Record<string, number> }[],
): GameState {
  let next = state;
  for (const shop of state.shops) {
    const loc = getLocation(shop.locationId);
    const factors: number[] = [];
    for (const other of competitors) {
      if (other.locationId !== shop.locationId) continue;
      for (const price of Object.values(other.prices)) factors.push(price);
    }
    for (const productId of listedProductIds(shop)) {
      const product = getProduct(productId);
      const base = suggestedPrice(product, loc);
      let price = roundTo5Cents(base * (0.88 + 0.14 * behavior.priceAggression));
      const floor = round2(product.cost * 1.05);
      const competitorMin = factors.length > 0 ? Math.min(...factors) : null;
      const cheapest = competitors
        .filter((c) => c.locationId === shop.locationId && c.prices[productId] !== undefined)
        .map((c) => c.prices[productId])
        .sort((a, b) => a - b)[0];
      // Auf die Konkurrenz reagieren: knapp unterbieten, aber nicht unter die Marge.
      if (cheapest !== undefined && price > cheapest && cheapest > floor) {
        price = Math.max(floor, roundTo5Cents(cheapest - 0.05));
      } else if (competitorMin === null) {
        price = Math.max(floor, price);
      }
      price = Math.max(floor, price);
      if (price !== shop.prices[productId]) {
        try {
          next = setPrice(next, shop.id, productId, price);
        } catch {
          // ungültiger Preis – alten Preis behalten
        }
      }
    }
  }
  void botId;
  return next;
}

function botWork(state: GameState, behavior: BotBehavior, now: number, rng: () => number, maxJobs: number): GameState {
  let next = state;
  let done = 0;
  const board = jobBoardForDay(next.day);
  while (done < maxJobs && next.focus >= 1) {
    const job = board[done % board.length];
    const mode = behavior.workEthic >= 1.1 ? 'risky' : 'safe';
    try {
      next = doJob(next, job.id, mode, now, rng);
    } catch {
      break;
    }
    done += 1;
  }
  return next;
}

function botOpenShop(state: GameState, seed: BotSeed): GameState {
  const level = levelFromXp(state.xp);
  if (state.shops.length >= maxShopsForLevel(level)) return state;
  const cartCost = SHOP_TYPES.cart.setupCost;
  const shopCost = SHOP_TYPES.shop.setupCost;
  const free = seed.locationIds.filter((loc) => !state.shops.some((s) => s.locationId === loc));
  if (free.length === 0) return state;
  const target = free[0];
  try {
    if (level >= SHOP_TYPES.shop.requiredLevel && state.cash >= shopCost + 120 && state.shops.length >= 1) {
      return openShop(state, 'shop', target);
    }
    if (state.cash >= cartCost + 10) {
      return openShop(state, 'cart', target);
    }
  } catch {
    // Standort belegt oder zu wenig Geld
  }
  return state;
}

function botInvest(state: GameState, behavior: BotBehavior): GameState {
  let next = state;
  for (const shop of next.shops) {
    const level = levelFromXp(next.xp);
    const cfg = SHOP_TYPES[shop.type];
    if (shop.type === 'cart' && level >= SHOP_TYPES.shop.requiredLevel && next.cash >= 2400 && behavior.workEthic >= 1) {
      try {
        next = upgradeShopToLaden(next, shop.id);
        continue;
      } catch {
        // weiter mit den kleinen Schritten
      }
    }
    if (shop.staff.length < Math.min(cfg.maxStaff, 1 + Math.floor(behavior.workEthic))) {
      try {
        next = hireStaff(next, shop.id, 1);
      } catch {
        // zu wenig Geld
      }
    }
    const cost = decorUpgradeCost(shop, next.tools);
    if (cost !== null && next.cash >= cost + 220 && behavior.workEthic >= 0.8) {
      try {
        next = upgradeDecor(next, shop.id);
      } catch {
        // nichts
      }
    }
  }
  return next;
}

function competitivePrice(
  productId: string,
  behavior: BotBehavior,
  otherListings: { productId: string; pricePerUnit: number }[],
): number {
  const product = getProduct(productId);
  const target = marketTargetPrice(productId, behavior);
  const floor = round2(product.cost * 1.04);
  const lowest = otherListings
    .filter((l) => l.productId === productId)
    .map((l) => l.pricePerUnit)
    .sort((a, b) => a - b)[0];
  if (lowest !== undefined && target >= lowest - 0.05) {
    return Math.max(floor, round2(lowest - 0.05));
  }
  return Math.max(floor, target);
}

/** Bot produziert einmal pro Spieltag eine Charge Handelsware und stellt sie auf den Markt. */
async function botProduceAndList(
  ctx: BotContext,
  bot: BotRecord,
  index: number,
  state: GameState,
  stock: MarketStock,
  worldNow: number,
  market: MarketService,
  listings: { sellerId: string; productId: string; pricePerUnit: number }[],
): Promise<{ state: GameState; stock: MarketStock; listed: boolean }> {
  if (bot.lastProducedDay >= state.day) return { state, stock, listed: false };
  if (bot.behavior.tradeActivity < 0.35) {
    await repos(ctx.db).bots.updateConfig(bot.playerId, { lastProducedDay: state.day });
    return { state, stock, listed: false };
  }
  const product = PRODUCTS[(index + state.day) % PRODUCTS.length];
  const qty = MARKET.botProductionBase + Math.round(bot.behavior.tradeActivity * MARKET.botProductionStep);
  let nextStock = addStock(stock, product.id, qty);
  await repos(ctx.db).bots.updateConfig(bot.playerId, { lastProducedDay: state.day });
  // Charge zuerst ins Lager legen, damit das Angebot auf dem echten Spielerstand aufsetzt.
  await repos(ctx.db).players.saveStock(bot.playerId, nextStock);
  let listed = false;
  try {
    const price = competitivePrice(product.id, bot.behavior, listings.filter((l) => l.sellerId !== bot.playerId));
    const res = await market.createListing({ playerId: bot.playerId, productId: product.id, quantity: qty, pricePerUnit: price });
    nextStock = res.stock;
    listed = true;
  } catch {
    // Angebotslimit erreicht: Ware bleibt im Lager
  }
  void worldNow;
  return { state, stock: nextStock, listed };
}

/** Bot kauft günstige Angebote anderer Spieler (Mensch oder Bot), wenn sie unter seiner Grenze liegen. */
async function botBuy(
  bot: BotRecord,
  state: GameState,
  stock: MarketStock,
  market: MarketService,
  listings: { id: string; sellerId: string; productId: string; quantity: number; pricePerUnit: number }[],
): Promise<{ state: GameState; stock: MarketStock; bought: number }> {
  let nextState = state;
  let nextStock = stock;
  let bought = 0;
  const maxTrades = bot.behavior.tradeActivity < 0.5 ? 1 : 3;
  const triedProducts = new Set<string>();
  // Günstigste Angebote zuerst, aber je Produkt höchstens ein Kauf pro Tick (faire Verteilung).
  const sorted = [...listings].sort((a, b) => a.pricePerUnit - b.pricePerUnit);
  for (const listing of sorted) {
    if (bought >= maxTrades) break;
    if (listing.sellerId === bot.playerId) continue;
    if (triedProducts.has(listing.productId)) continue;
    triedProducts.add(listing.productId);
    if (stockOf(nextStock, listing.productId) >= MARKET.botMaxStock) continue;
    const limit = botBuyLimit(listing.productId, bot.behavior);
    if (listing.pricePerUnit > limit) continue;
    const room = MARKET.botMaxStock - stockOf(nextStock, listing.productId);
    const affordable = Math.floor((nextState.cash / listing.pricePerUnit) * 100) / 100;
    const qty = Math.floor(Math.min(listing.quantity, MARKET.botBuyPerTick, room, affordable));
    if (qty < 1) continue;
    try {
      const res = await market.buyListing({ buyerId: bot.playerId, listingId: listing.id, quantity: qty, worldDay: nextState.day });
      nextState = res.buyerState;
      nextStock = res.buyerStock;
      bought += 1;
    } catch {
      // Angebot inzwischen weg oder zu teuer
    }
  }
  return { state: nextState, stock: nextStock, bought };
}

/** Reaktion auf Preise: Bots brauchen die Shops der anderen Spieler. */
async function loadCompetitors(ctx: BotContext, botId: string): Promise<{ locationId: string; prices: Record<string, number> }[]> {
  const r = repos(ctx.db);
  const players = await r.players.list();
  const out: { locationId: string; prices: Record<string, number> }[] = [];
  for (const p of players) {
    if (p.id === botId) continue;
    const rec = await r.players.findById(p.id);
    if (!rec) continue;
    for (const shop of rec.state.shops ?? []) {
      out.push({ locationId: shop.locationId, prices: shop.prices ?? {} });
    }
  }
  return out;
}

async function saveBot(ctx: BotContext, botId: string, state: GameState, stock: MarketStock): Promise<void> {
  await repos(ctx.db).players.saveStateAndStock(botId, state, stock);
}

/** Ein Tick für einen Bot: arbeitet, öffnet einen Betrieb, richtet Preise, handelt. */
async function runOneBot(ctx: BotContext, bot: BotRecord, index: number, worldNow: number, mode: 'tick' | AdminBotAction): Promise<GameState> {
  const r = repos(ctx.db);
  const market = makeMarket(ctx);
  const seed = BOT_SEEDS.find((s) => s.name === bot.name) ?? BOT_SEEDS[index % BOT_SEEDS.length];
  let state = advanceOffline(bot.state, worldNow).state;
  let stock = bot.stock;

  if (mode === 'tick' || mode === 'work') {
    const jobs = Math.max(1, Math.round(bot.behavior.workEthic * 3));
    state = botWork(state, bot.behavior, worldNow, ctx.rng, mode === 'work' ? 4 : jobs);
  }
  if (mode === 'tick' || mode === 'openShop') {
    state = botOpenShop(state, seed);
    state = botInvest(state, bot.behavior);
  }
  if (mode === 'tick' || mode === 'price' || mode === 'openShop') {
    const competitors = await loadCompetitors(ctx, bot.playerId);
    state = aiAlignPrices(state, bot.playerId, bot.behavior, competitors);
  }
  await saveBot(ctx, bot.playerId, state, stock);

  if (mode === 'tick' || mode === 'market') {
    const listings = await r.market.listListings();
    const prod = await botProduceAndList(ctx, bot, index, state, stock, worldNow, market, listings);
    stock = prod.stock;
    const afterProd = await r.market.listListings();
    const buyRes = await botBuy(bot, state, stock, market, afterProd);
    state = buyRes.state;
    stock = buyRes.stock;
    if (prod.listed || buyRes.bought > 0) {
      await saveBot(ctx, bot.playerId, state, stock);
      await r.log.add(
        bot.playerId,
        'bot.market',
        { listed: prod.listed, bought: buyRes.bought, name: bot.name, day: state.day },
      );
    }
  }
  await r.bots.updateConfig(bot.playerId, { touchTick: true });
  return state;
}

export function marketServiceFor(ctx: BotContext): MarketService {
  return makeMarket(ctx);
}

/** Lässt alle aktiven Bots einen Tick laufen. Gibt zurück, wie viele Bots aktiv waren. */
export async function tickBots(ctx: BotContext): Promise<{ active: number; worldNow: number }> {
  const r = repos(ctx.db);
  const offset = await r.world.getClockOffsetMs();
  const worldNow = ctx.now() + offset;
  await r.world.incrementTick();
  const npcs = normalizeNpcConfig(await r.world.getNpcConfig());
  const bots = await r.bots.listBots();
  let active = 0;
  for (let i = 0; i < bots.length; i++) {
    const bot = bots[i];
    if (!bot.enabled) continue;
    active += 1;
    try {
      await runOneBot(ctx, { ...bot, state: { ...bot.state, npcs } }, i, worldNow, 'tick');
    } catch (error) {
      await r.log.add(bot.playerId, 'bot.error', { message: error instanceof Error ? error.message : String(error) });
    }
  }
  return { active, worldNow };
}

/** Admin löst eine einzelne Aktion bei einem Bot aus (auch wenn er pausiert ist). */
export async function runAdminBotAction(ctx: BotContext, botId: string, action: AdminBotAction): Promise<void> {
  const r = repos(ctx.db);
  const bot = (await r.bots.listBots()).find((b) => b.playerId === botId);
  if (!bot) throw new Error('Bot nicht gefunden.');
  const offset = await r.world.getClockOffsetMs();
  const worldNow = ctx.now() + offset;
  const npcs = normalizeNpcConfig(await r.world.getNpcConfig());
  const index = BOT_SEEDS.findIndex((s) => s.name === bot.name);
  await runOneBot(ctx, { ...bot, state: { ...bot.state, npcs } }, index >= 0 ? index : 0, worldNow, action);
  await r.log.add(bot.playerId, 'admin.botAction', { action, name: bot.name });
}

/** Admin setzt das Geld eines Bots (Kasse im Spielstand und Spiegelspalte). */
export async function setBotCash(ctx: BotContext, botId: string, cash: number): Promise<GameState> {
  if (!Number.isFinite(cash) || cash < 0 || cash > 10_000_000) throw new Error('Der Betrag muss zwischen 0 und 10.000.000 € liegen.');
  const r = repos(ctx.db);
  const player = await r.players.findById(botId);
  if (!player || !player.isBot) throw new Error('Bot nicht gefunden.');
  const state = { ...player.state, cash: round2(cash) };
  await r.players.saveState(botId, state);
  await r.log.add(botId, 'admin.setCash', { cash: round2(cash), name: player.name });
  return state;
}

export { DEFAULT_BEHAVIOR, formatMoney, round2, saveBot, makeMarket };
