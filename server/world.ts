import type { Db } from './db/db';
import { repos } from './db/repos';
import type { MarketListing, MarketTrade, MarketStock, BotBehavior } from '../src/game/market';
import { normalizeNpcConfig } from '../src/game/npcs';
import type { NpcCompetitor } from '../src/game/types';

export interface WorldPlayer {
  id: string;
  name: string;
  isBot: boolean;
  day: number;
  level: number;
  cash: number;
  shops: number;
  xp: number;
  botEnabled?: boolean;
}

export interface WorldBot extends WorldPlayer {
  isBot: true;
  behavior: BotBehavior;
  lastTickAt: string | null;
  lastProducedDay: number;
}

export interface WorldSnapshot {
  worldNow: number;
  worldDay: number;
  clockOffsetMs: number;
  tick: number;
  dbDialect: string;
  players: WorldPlayer[];
  bots: WorldBot[];
  /** E1: aktuelle NPC-Vorlage der Welt (Admin kann sie im Admin-UI ändern). */
  npcs: NpcCompetitor[];
  listings: MarketListing[];
  trades: MarketTrade[];
  actionLog: { id: number; playerId: string | null; type: string; payload: unknown; createdAt: string }[];
}

/** Ein gemeinsamer Spieltag = 24 Stunden echte Zeit, wie im Einzelspieler-Modus. */
export const WORLD_DAY_MS = 24 * 60 * 60 * 1000;

/** Liest die komplette Welt für die Anzeige (Spielerliste, Markt, Bots, Protokoll). */
export async function buildWorldSnapshot(db: Db, now: number, viewer?: { id: string; state: unknown; stock: MarketStock }): Promise<WorldSnapshot> {
  const r = repos(db);
  const [offset, tick, players, botRecords, listings, trades, log, npcRaw] = await Promise.all([
    r.world.getClockOffsetMs(),
    r.world.getTick(),
    r.players.list(),
    r.bots.listBots(),
    r.market.listListings(),
    r.market.recentTrades(30),
    r.log.recent(30),
    r.world.getNpcConfig(),
  ]);
  const npcs = normalizeNpcConfig(npcRaw);
  const worldNow = now + offset;
  const worldDay = Math.floor(worldNow / WORLD_DAY_MS);
  const bots: WorldBot[] = botRecords.map((b) => {
    const summary = players.find((p) => p.id === b.playerId);
    return {
      id: b.playerId,
      name: b.name,
      isBot: true,
      day: summary?.day ?? b.state.day,
      level: summary?.level ?? 1,
      cash: summary?.cash ?? b.state.cash,
      shops: summary?.shops ?? b.state.shops.length,
      xp: summary?.xp ?? b.state.xp,
      behavior: b.behavior,
      botEnabled: b.enabled,
      lastTickAt: b.updatedAt,
      lastProducedDay: b.lastProducedDay,
    };
  });
  const worldPlayers: WorldPlayer[] = players.map((p) => {
    const bot = bots.find((b) => b.id === p.id);
    return {
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      day: p.day,
      level: p.level,
      cash: p.cash,
      shops: p.shops,
      xp: p.xp,
      botEnabled: bot?.botEnabled,
    };
  });
  void viewer;
  return {
    worldNow,
    worldDay,
    clockOffsetMs: offset,
    tick,
    dbDialect: db.dialect,
    players: worldPlayers,
    bots,
    npcs,
    listings,
    trades,
    actionLog: log,
  };
}
