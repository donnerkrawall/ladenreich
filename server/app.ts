import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { applyPlayerAction } from '../src/game/actions';
import { advanceOffline, createInitialState } from '../src/game/engine';
import { importState } from '../src/game/save';
import { normalizeBehavior, type BotBehavior } from '../src/game/market';
import type { DayReport, GameState } from '../src/game/types';
import type { Db } from './db/db';
import { repos, type PlayerRecord } from './db/repos';
import { hashPassword, passwordProblem, safeEqual, verifyAgainstDummy, verifyPassword } from './auth';
import { MarketService, OrderService, ServiceError } from './marketService';
import { normalizeNpcConfig, parseNpcConfig } from '../src/game/npcs';
import { runAdminBotAction, seedBots, setBotCash, tickBots, type AdminBotAction, type BotContext } from './bots';
import { buildWorldSnapshot, WORLD_DAY_MS } from './world';

export const DEFAULT_ADMIN_KEY = 'ladenreich-admin';
export interface AppDeps {
  db: Db;
  now?: () => number;
  rng?: () => number;
  adminKey?: string;
  adminUser?: string;
  adminPassword?: string;
  makeId?: () => string;
}

/** Admin-Zugang kommt aus der Umgebung (oder aus deps im Test). Beides muss gesetzt sein. */
export function requireAdminCredentials(
  deps: Pick<AppDeps, 'adminUser' | 'adminPassword'> = {},
  env: Record<string, string | undefined> = process.env,
): { adminUser: string; adminPassword: string } {
  const adminUser = (deps.adminUser ?? env.ADMIN_USER ?? '').trim();
  const adminPassword = deps.adminPassword ?? env.ADMIN_PASSWORD ?? '';
  if (!adminUser || !adminPassword) {
    throw new Error('ADMIN_USER und ADMIN_PASSWORD müssen gesetzt sein, bevor der Server startet.');
  }
  return { adminUser, adminPassword };
}

export interface App {
  handle(req: IncomingMessage, res: ServerResponse): Promise<void>;
  tick(): Promise<{ active: number }>;
  ensureSeed(): Promise<void>;
  ctx: BotContext;
}

const MAX_BODY = 2 * 1024 * 1024;

function json(res: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(text);
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new ServiceError('Anfrage zu groß.', 413));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        reject(new ServiceError('Ungültige Anfrage.', 400));
      }
    });
    req.on('error', (error) => reject(error));
  });
}

function header(req: IncomingMessage, name: string): string {
  const value = req.headers[name];
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

export function createApp(deps: AppDeps): App {
  const db = deps.db;
  const now = deps.now ?? (() => Date.now());
  const rng = deps.rng ?? Math.random;
  const adminKey = deps.adminKey ?? process.env.ADMIN_KEY ?? DEFAULT_ADMIN_KEY;
  const { adminUser, adminPassword } = requireAdminCredentials(deps);
  const ctx: BotContext = { db, now, rng, makeId: deps.makeId };
  const market = new MarketService({
    db,
    now,
    worldNow: async () => now() + (await repos(db).world.getClockOffsetMs()),
    makeId: deps.makeId,
  });
  const orders = new OrderService({ db, now, makeId: deps.makeId });

  async function worldNow(): Promise<number> {
    return now() + (await repos(db).world.getClockOffsetMs());
  }

  async function worldDayNow(): Promise<number> {
    return Math.floor((await worldNow()) / WORLD_DAY_MS);
  }

  /** E1: aktuelle NPC-Vorlage der Welt (Admin-Vorlage oder Standard aus data.ts). */
  async function currentNpcs() {
    return normalizeNpcConfig(await repos(db).world.getNpcConfig());
  }

  async function authPlayer(req: IncomingMessage): Promise<PlayerRecord> {
    const id = header(req, 'x-player-id');
    const token = header(req, 'x-player-token');
    if (!id || !token) throw new ServiceError('Bitte zuerst anmelden.', 401);
    const player = await repos(db).players.findById(id);
    if (!player || player.token !== token) throw new ServiceError('Anmeldung ungültig. Bitte neu starten.', 401);
    return player;
  }

  function authAdmin(req: IncomingMessage): void {
    if (header(req, 'x-admin-key') !== adminKey) throw new ServiceError('Admin-Schlüssel fehlt oder ist falsch.', 403);
  }

  /** Lädt den Spieler, holt verpasste Tage nach und gibt den aktuellen Zustand zurück. */
  async function advancePlayer(player: PlayerRecord, worldNowMs: number): Promise<{ state: GameState; reports: DayReport[] }> {
    // Die NPC-Vorlage der Welt gilt für alle Spieler und wird bei jedem Laden aufgesetzt.
    const npcs = await currentNpcs();
    const res = advanceOffline({ ...player.state, npcs }, worldNowMs);
    if (res.reports.length > 0) {
      await repos(db).players.saveState(player.id, res.state);
    }
    return { state: res.state, reports: res.reports };
  }

  async function snapshot(playerId?: string) {
    const r = repos(db);
    const world = await buildWorldSnapshot(db, now());
    let stock = {};
    if (playerId) {
      const p = await r.players.findById(playerId);
      stock = p?.stock ?? {};
    }
    return { world, stock };
  }

  async function route(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const method = (req.method ?? 'GET').toUpperCase();
    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = url.pathname;

    if (method === 'GET' && path === '/api/health') {
      json(res, 200, { ok: true, db: db.dialect, now: now() });
      return;
    }

    if (method === 'POST' && path === '/api/players') {
      const body = await readJson(req);
      const r = repos(db);
      let name = typeof body.name === 'string' ? body.name.trim().slice(0, 24) : '';
      if (!name) name = `Spieler ${Math.floor(1000 + rng() * 9000)}`;
      const pwError = passwordProblem(body.password);
      if (pwError) throw new ServiceError(pwError, 400);
      const password = body.password as string;
      if (await r.players.findByName(name)) {
        throw new ServiceError('Dieser Name ist schon vergeben. Bitte melde dich an oder wähle einen anderen Namen.', 409);
      }
      const id = (deps.makeId ?? randomUUID)();
      const token = (deps.makeId ?? randomUUID)() + '-' + (deps.makeId ?? randomUUID)();
      const wn = await worldNow();
      const state = { ...createInitialState(wn, name), npcs: await currentNpcs() };
      await r.players.create({ id, name, isBot: false, token, passwordHash: hashPassword(password), state, stock: {} });
      await r.log.add(id, 'player.create', { name });
      const snap = await snapshot(id);
      json(res, 201, { playerId: id, token, playerName: name, state, offlineReports: [], ...snap });
      return;
    }

    if (method === 'POST' && path === '/api/auth/login') {
      const body = await readJson(req);
      const r = repos(db);
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 24) : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const player = name ? await r.players.findByName(name) : null;
      const valid = player && !player.isBot && verifyPassword(password, player.passwordHash);
      if (!valid) {
        verifyAgainstDummy(password);
        throw new ServiceError('Name oder Passwort ist falsch.', 401);
      }
      const found = player as PlayerRecord;
      if (!found.token) throw new ServiceError('Für dieses Konto gibt es keine Sitzung. Bitte neu anlegen.', 401);
      const wn = await worldNow();
      const { state, reports } = await advancePlayer(found, wn);
      await r.log.add(found.id, 'player.login', { name: found.name });
      const snap = await snapshot(found.id);
      json(res, 200, { playerId: found.id, token: found.token, playerName: found.name, state, offlineReports: reports, ...snap });
      return;
    }

    if (method === 'POST' && path === '/api/session') {
      const body = await readJson(req);
      const r = repos(db);
      const player = await r.players.findById(String(body.playerId ?? ''));
      if (!player || player.isBot || player.token !== body.token) throw new ServiceError('Anmeldung ungültig. Bitte neu starten.', 401);
      const wn = await worldNow();
      const { state, reports } = await advancePlayer(player, wn);
      const snap = await snapshot(player.id);
      json(res, 200, { playerId: player.id, token: player.token, playerName: player.name, state, offlineReports: reports, ...snap });
      return;
    }

    if (method === 'POST' && path === '/api/player/password') {
      const player = await authPlayer(req);
      const body = await readJson(req);
      const pwError = passwordProblem(body.newPassword);
      if (pwError) throw new ServiceError(pwError, 400);
      if (player.passwordHash) {
        const current = typeof body.currentPassword === 'string' ? body.currentPassword : '';
        if (!verifyPassword(current, player.passwordHash)) {
          throw new ServiceError('Das aktuelle Passwort ist falsch.', 403);
        }
      }
      await repos(db).players.setPasswordHash(player.id, hashPassword(body.newPassword as string));
      await repos(db).log.add(player.id, 'player.password', {});
      json(res, 200, { ok: true });
      return;
    }

    if (method === 'POST' && path === '/api/player/action') {
      const player = await authPlayer(req);
      const body = await readJson(req);
      const r = repos(db);
      const wn = await worldNow();
      const { state: current } = await advancePlayer(player, wn);
      const result = applyPlayerAction(current, body.action, wn, rng);
      await r.players.saveState(player.id, result.state);
      const type = (body.action as { type?: string })?.type ?? 'unknown';
      await r.log.add(player.id, `player.${type}`, { day: result.state.day });
      const snap = await snapshot(player.id);
      json(res, 200, { state: result.state, report: result.report ?? null, offlineReports: [], ...snap });
      return;
    }

    if (method === 'GET' && path === '/api/player/export') {
      const player = await authPlayer(req);
      json(res, 200, { text: JSON.stringify(player.state) });
      return;
    }

    if (method === 'POST' && path === '/api/player/import') {
      const player = await authPlayer(req);
      const body = await readJson(req);
      if (typeof body.text !== 'string') throw new ServiceError('Der Text ist kein gültiger Spielstand.');
      const wn = await worldNow();
      const imported = importState(body.text, wn);
      const state: GameState = { ...imported, playerName: player.name, npcs: await currentNpcs() };
      await repos(db).players.saveState(player.id, state);
      await repos(db).log.add(player.id, 'player.import', { day: state.day });
      const snap = await snapshot(player.id);
      json(res, 200, { state, report: null, offlineReports: [], ...snap });
      return;
    }

    if (method === 'POST' && path === '/api/player/reset') {
      const player = await authPlayer(req);
      const wn = await worldNow();
      const state = { ...createInitialState(wn, player.name), npcs: await currentNpcs() };
      await repos(db).players.saveState(player.id, state);
      await repos(db).players.saveStock(player.id, {});
      await repos(db).log.add(player.id, 'player.reset', {});
      const snap = await snapshot(player.id);
      json(res, 200, { state, report: null, offlineReports: [], ...snap });
      return;
    }

    if (method === 'GET' && path === '/api/world') {
      const playerId = header(req, 'x-player-id');
      const snap = await snapshot(playerId || undefined);
      json(res, 200, snap);
      return;
    }

    if (method === 'POST' && path === '/api/market/listings') {
      const player = await authPlayer(req);
      const body = await readJson(req);
      const listing = await market.createListing({
        playerId: player.id,
        productId: String(body.productId ?? ''),
        quantity: Number(body.quantity),
        pricePerUnit: Number(body.pricePerUnit),
      });
      const snap = await snapshot(player.id);
      json(res, 201, { ...listing, ...snap });
      return;
    }

    const buyMatch = path.match(/^\/api\/market\/listings\/([^/]+)\/buy$/);
    if (method === 'POST' && buyMatch) {
      const player = await authPlayer(req);
      const body = await readJson(req);
      const wn = await worldNow();
      const worldOffset = await repos(db).world.getClockOffsetMs();
      const res2 = await market.buyListing({
        buyerId: player.id,
        listingId: decodeURIComponent(buyMatch[1]),
        quantity: body.quantity === undefined ? undefined : Number(body.quantity),
        worldDay: Math.floor((now() + worldOffset) / WORLD_DAY_MS) % 100000,
      });
      const state = res2.buyerState;
      const snap = await snapshot(player.id);
      json(res, 200, { trade: res2.trade, buyerState: state, state, ...snap, worldNow: wn });
      return;
    }

    const cancelMatch = path.match(/^\/api\/market\/listings\/([^/]+)$/);
    if (method === 'DELETE' && cancelMatch) {
      const player = await authPlayer(req);
      await market.cancelListing(player.id, decodeURIComponent(cancelMatch[1]));
      const snap = await snapshot(player.id);
      json(res, 200, snap);
      return;
    }

    if (method === 'GET' && path === '/api/orders') {
      const player = await authPlayer(req);
      const worldDay = await worldDayNow();
      const board = await orders.getBoard(player.id, worldDay);
      json(res, 200, { board });
      return;
    }

    if (method === 'POST' && path === '/api/orders') {
      const player = await authPlayer(req);
      const body = await readJson(req);
      const templateId = typeof body.templateId === 'string' ? body.templateId : '';
      const worldDay = await worldDayNow();
      const result = await orders.postOrder(player.id, templateId, worldDay);
      json(res, 201, result);
      return;
    }

    const deliverOrderMatch = path.match(/^\/api\/orders\/([^/]+)\/deliver$/);
    if (method === 'POST' && deliverOrderMatch) {
      const player = await authPlayer(req);
      const worldDay = await worldDayNow();
      const result = await orders.deliverOrder(player.id, decodeURIComponent(deliverOrderMatch[1]), worldDay);
      json(res, 200, result);
      return;
    }

    if (method === 'POST' && path === '/api/admin/login') {
      const body = await readJson(req);
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const okName = safeEqual(name, adminUser);
      const okPassword = safeEqual(password, adminPassword);
      if (!okName || !okPassword) throw new ServiceError('Admin-Name oder Admin-Passwort ist falsch.', 401);
      await repos(db).log.add(null, 'admin.login', { name: adminUser });
      // Die Admin-Sitzung nutzt danach wie bisher den Admin-Schlüssel im Header x-admin-key.
      json(res, 200, { ok: true, token: adminKey, name: adminUser });
      return;
    }

    if (method === 'GET' && path === '/api/admin/bots') {
      authAdmin(req);
      const snap = await snapshot();
      json(res, 200, snap);
      return;
    }

    if (method === 'PUT' && path === '/api/admin/npcs') {
      authAdmin(req);
      const body = await readJson(req);
      let npcs;
      try {
        npcs = parseNpcConfig(body.npcs);
      } catch (error) {
        throw new ServiceError(error instanceof Error ? error.message : 'Die NPC-Vorlage ist ungültig.', 400);
      }
      await repos(db).world.setNpcConfig(npcs);
      await repos(db).log.add(null, 'admin.npcs', { count: npcs.length, names: npcs.map((n) => n.name) });
      json(res, 200, await snapshot());
      return;
    }

    const botMatch = path.match(/^\/api\/admin\/bots\/([^/]+)$/);
    if (method === 'PATCH' && botMatch) {
      authAdmin(req);
      const body = await readJson(req);
      const botId = decodeURIComponent(botMatch[1]);
      const r = repos(db);
      const bot = (await r.bots.listBots()).find((b) => b.playerId === botId);
      if (!bot) throw new ServiceError('Bot nicht gefunden.', 404);
      const patch: { enabled?: boolean; behavior?: BotBehavior } = {};
      if (typeof body.enabled === 'boolean') patch.enabled = body.enabled;
      if (body.behavior && typeof body.behavior === 'object') {
        patch.behavior = normalizeBehavior({ ...bot.behavior, ...(body.behavior as Record<string, unknown>) });
      }
      await r.bots.updateConfig(botId, patch);
      await r.log.add(botId, 'admin.botConfig', { enabled: patch.enabled, behavior: patch.behavior });
      if (body.cash !== undefined) await setBotCash(ctx, botId, Number(body.cash));
      const snap = await snapshot();
      json(res, 200, snap);
      return;
    }

    const botActionMatch = path.match(/^\/api\/admin\/bots\/([^/]+)\/action$/);
    if (method === 'POST' && botActionMatch) {
      authAdmin(req);
      const body = await readJson(req);
      const action = String(body.action ?? '') as AdminBotAction;
      if (!['work', 'openShop', 'price', 'market'].includes(action)) throw new ServiceError('Unbekannte Bot-Aktion.');
      await runAdminBotAction(ctx, decodeURIComponent(botActionMatch[1]), action);
      json(res, 200, await snapshot());
      return;
    }

    if (method === 'POST' && path === '/api/admin/tick') {
      authAdmin(req);
      const result = await tickBots(ctx);
      json(res, 200, { ...result, ...(await snapshot()) });
      return;
    }

    if (method === 'POST' && path === '/api/admin/advance') {
      authAdmin(req);
      const body = await readJson(req);
      const days = Math.floor(Number(body.days ?? 1));
      if (!Number.isInteger(days) || days < 1 || days > 7) throw new ServiceError('Bitte 1 bis 7 Tage vorspulen.');
      const r = repos(db);
      const offset = await r.world.addClockOffsetMs(days * WORLD_DAY_MS);
      await r.log.add(null, 'admin.advance', { days, offsetMs: offset });
      const tick = await tickBots(ctx);
      json(res, 200, { days, tick, ...(await snapshot()) });
      return;
    }

    throw new ServiceError('Nicht gefunden.', 404);
  }

  return {
    ctx,
    async ensureSeed(): Promise<void> {
      const offset = await repos(db).world.getClockOffsetMs();
      await seedBots(ctx, now() + offset);
    },
    async tick(): Promise<{ active: number }> {
      const res = await tickBots(ctx);
      return { active: res.active };
    },
    async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
      try {
        await route(req, res);
      } catch (error) {
        if (error instanceof ServiceError) {
          json(res, error.status, { error: error.message });
        } else if (error instanceof Error) {
          json(res, 400, { error: error.message });
        } else {
          json(res, 500, { error: 'Serverfehler.' });
        }
      }
    },
  };
}

/** Startet einen echten HTTP-Server auf Port 0 (Tests) oder einem festen Port. */
export async function listen(app: App, port: number, host = '127.0.0.1'): Promise<{ server: import('node:http').Server; port: number; close: () => Promise<void> }> {
  const { createServer } = await import('node:http');
  const server = createServer((req, res) => {
    void app.handle(req, res);
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve());
  });
  const address = server.address();
  const actual = typeof address === 'object' && address ? address.port : port;
  return {
    server,
    port: actual,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}
