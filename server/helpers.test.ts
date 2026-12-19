import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openPgliteDb, type Db } from './db/db';
import { migrate } from './db/migrate';
import { createApp, DEFAULT_ADMIN_KEY, listen, requireAdminCredentials, type App } from './app';
import { repos } from './db/repos';
import { createInitialState, getProduct, openShop } from '../src/game/engine';

const ADMIN = { 'x-admin-key': DEFAULT_ADMIN_KEY, 'content-type': 'application/json' };
const TEST_ADMIN = { adminUser: 'admin', adminPassword: 'test-admin-pass' };

interface TestServer {
  base: string;
  app: App;
  close: () => Promise<void>;
}

async function boot(db: Db, now: () => number): Promise<TestServer> {
  const app = createApp({ db, now, ...TEST_ADMIN });
  await app.ensureSeed();
  const srv = await listen(app, 0);
  return {
    base: `http://127.0.0.1:${srv.port}`,
    app,
    close: async () => {
      await srv.close();
    },
  };
}

async function call<T = Record<string, unknown>>(
  base: string,
  path: string,
  opts: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<{ status: number; data: T }> {
  const res = await fetch(base + path, {
    method: opts.method ?? 'GET',
    headers: { 'content-type': 'application/json', ...(opts.headers ?? {}) },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const data = (await res.json()) as T;
  return { status: res.status, data };
}

async function createPlayer(base: string, name: string, password = 'geheim1234') {
  const res = await call<{ playerId: string; token: string; state: any }>(base, '/api/players', {
    method: 'POST',
    body: { name, password },
  });
  expect(res.status).toBe(201);
  const auth = { 'x-player-id': res.data.playerId, 'x-player-token': res.data.token };
  return { id: res.data.playerId, token: res.data.token, auth, state: res.data.state };
}

async function act(base: string, auth: Record<string, string>, action: unknown) {
  return call<any>(base, '/api/player/action', { method: 'POST', headers: auth, body: { action } });
}

describe('MMO-Server mit echter Datenbank (PGlite/Postgres)', () => {
  let db: Db;
  let srv: TestServer;
  let clock: number;

  beforeEach(async () => {
    clock = Date.UTC(2026, 11, 17, 10, 0, 0);
    db = await openPgliteDb('memory://');
    const applied = await migrate(db);
    expect(applied.length).toBeGreaterThan(0);
    // Zweiter Lauf darf nichts mehr anwenden (Migrationen sind wiederholbar).
    expect((await migrate(db)).length).toBe(0);
    srv = await boot(db, () => clock);
  });

  afterEach(async () => {
    await srv.close();
    await db.close();
  });

  it('startet mit Schema, 5 Bots gleicher Regeln und Gesundheitsprüfung', async () => {
    const health = await call<{ ok: boolean; db: string }>(srv.base, '/api/health');
    expect(health.data).toMatchObject({ ok: true, db: 'pglite' });

    const world = await call<any>(srv.base, '/api/world');
    expect(world.data.world.players.filter((p: any) => p.isBot)).toHaveLength(5);
    for (const bot of world.data.world.bots) {
      expect(bot.isBot).toBe(true);
      expect(bot.botEnabled).toBe(true);
      expect(bot.level).toBeGreaterThanOrEqual(1);
    }

    const player = await createPlayer(srv.base, 'Testchef');
    expect(player.state.cash).toBe(300);
    expect(player.state.day).toBe(1);

    // Ohne Passwort kein Konto.
    const noPw = await call(srv.base, '/api/players', { method: 'POST', body: { name: 'OhnePasswort' } });
    expect(noPw.status).toBe(400);
    const shortPw = await call(srv.base, '/api/players', { method: 'POST', body: { name: 'Kurz', password: 'abc' } });
    expect(shortPw.status).toBe(400);

    // Gleicher Name ist vergeben, auch mit anderem Passwort.
    const dup = await call(srv.base, '/api/players', { method: 'POST', body: { name: 'Testchef', password: 'anderes-passwort' } });
    expect(dup.status).toBe(409);
  });

  it('echte Anmeldung mit Passwort: richtiges Passwort klappt, falsches nicht, alter Sitzungstoken bleibt gültig', async () => {
    const player = await createPlayer(srv.base, 'Lena', 'mein-passwort');

    // Passwort wird nicht im Klartext gespeichert.
    const stored = await db.query<{ password_hash: string | null }>('select password_hash from players where name = $1', ['Lena']);
    expect(stored.rows[0].password_hash).toBeTruthy();
    expect(stored.rows[0].password_hash).not.toContain('mein-passwort');
    expect(stored.rows[0].password_hash).toMatch(/^scrypt\$/);

    // Falsches Passwort und unbekannter Name werden gleich abgelehnt.
    const wrong = await call<any>(srv.base, '/api/auth/login', { method: 'POST', body: { name: 'Lena', password: 'falsch' } });
    expect(wrong.status).toBe(401);
    expect(wrong.data.error).toBe('Name oder Passwort ist falsch.');
    const unknown = await call<any>(srv.base, '/api/auth/login', { method: 'POST', body: { name: 'GibtEsNicht', password: 'mein-passwort' } });
    expect(unknown.status).toBe(401);
    const noPw = await call<any>(srv.base, '/api/auth/login', { method: 'POST', body: { name: 'Lena' } });
    expect(noPw.status).toBe(401);

    // Bots haben kein Passwort und können sich nicht anmelden.
    const botLogin = await call<any>(srv.base, '/api/auth/login', { method: 'POST', body: { name: 'Mara Kessler', password: 'geheim1234' } });
    expect(botLogin.status).toBe(401);

    // Richtiges Passwort liefert dieselbe Sitzung.
    const login = await call<any>(srv.base, '/api/auth/login', { method: 'POST', body: { name: 'Lena', password: 'mein-passwort' } });
    expect(login.status).toBe(200);
    expect(login.data.playerId).toBe(player.id);
    expect(login.data.token).toBe(player.token);
    expect(login.data.state.cash).toBe(300);
    expect(login.data.world).toBeTruthy();

    // Bestehende Sitzung (playerId + token) funktioniert weiter.
    const session = await call<any>(srv.base, '/api/session', { method: 'POST', body: { playerId: player.id, token: player.token } });
    expect(session.status).toBe(200);
    const job = await act(srv.base, player.auth, { type: 'doJob', jobId: 'sales', mode: 'safe' });
    expect(job.status).toBe(200);

    // Nach dem Login ist der alte Spielstand da.
    const again = await call<any>(srv.base, '/api/auth/login', { method: 'POST', body: { name: 'Lena', password: 'mein-passwort' } });
    expect(again.status).toBe(200);
    expect(again.data.state.jobsDone).toBe(1);

    // Passwort ändern: nur mit dem aktuellen Passwort.
    const badChange = await call<any>(srv.base, '/api/player/password', {
      method: 'POST',
      headers: player.auth,
      body: { currentPassword: 'falsch', newPassword: 'neues-passwort' },
    });
    expect(badChange.status).toBe(403);
    const changed = await call<any>(srv.base, '/api/player/password', {
      method: 'POST',
      headers: player.auth,
      body: { currentPassword: 'mein-passwort', newPassword: 'neues-passwort' },
    });
    expect(changed.status).toBe(200);
    expect((await call(srv.base, '/api/auth/login', { method: 'POST', body: { name: 'Lena', password: 'mein-passwort' } })).status).toBe(401);
    expect((await call(srv.base, '/api/auth/login', { method: 'POST', body: { name: 'Lena', password: 'neues-passwort' } })).status).toBe(200);
  });

  it('altes Konto ohne Passwort (nur Sitzungstoken) bleibt nutzbar und kann ein Passwort nachtragen', async () => {
    const id = '11111111-1111-4111-8111-111111111111';
    const token = 'alte-sitzung-token';
    const state = (await createPlayer(srv.base, 'Temporär')).state;
    await db.query('insert into players (id, name, is_bot, session_token, cash, day, level, state, stock) values ($1, $2, false, $3, $4, $5, 1, $6::jsonb, $7::jsonb)', [
      id,
      'Altkonto',
      token,
      state.cash,
      state.day,
      JSON.stringify({ ...state, playerName: 'Altkonto' }),
      '{}',
    ]);
    const auth = { 'x-player-id': id, 'x-player-token': token };
    const session = await call<any>(srv.base, '/api/session', { method: 'POST', body: { playerId: id, token } });
    expect(session.status).toBe(200);
    expect((await act(srv.base, auth, { type: 'doJob', jobId: 'sales', mode: 'safe' })).status).toBe(200);
    // Ohne Passwort ist eine Anmeldung über den Namen noch nicht möglich.
    expect((await call(srv.base, '/api/auth/login', { method: 'POST', body: { name: 'Altkonto', password: 'irgendwas' } })).status).toBe(401);
    // Eingeloggte Sitzung setzt ein Passwort.
    const set = await call<any>(srv.base, '/api/player/password', { method: 'POST', headers: auth, body: { newPassword: 'nachgetragen' } });
    expect(set.status).toBe(200);
    const login = await call<any>(srv.base, '/api/auth/login', { method: 'POST', body: { name: 'Altkonto', password: 'nachgetragen' } });
    expect(login.status).toBe(200);
    expect(login.data.playerId).toBe(id);
    expect(login.data.state.jobsDone).toBe(1);
  });

  it('ein Spieltag des Spielers läuft über echte HTTP-Aufrufe und wird gespeichert', async () => {
    const player = await createPlayer(srv.base, 'Anna');
    // 1) Auftrag sicher erledigen
    const job = await act(srv.base, player.auth, { type: 'doJob', jobId: 'sales', mode: 'safe' });
    expect(job.status).toBe(200);
    expect(job.data.state.focus).toBe(3);
    expect(job.data.state.cash).toBeGreaterThan(300);

    // 2) Genug Geld für einen Kramstand? Falls nicht, weitere Aufträge.
    let state = job.data.state;
    let guard = 0;
    while (state.cash < 320 && guard < 8) {
      const board = ['sales', 'craft', 'logistics', 'finance'];
      const j = board[guard % 4];
      clock += 31 * 60 * 1000; // Fokus regeneriert
      const r = await act(srv.base, player.auth, { type: 'doJob', jobId: j, mode: 'safe' });
      state = r.data.state;
      guard += 1;
    }
    expect(state.cash).toBeGreaterThanOrEqual(320);

    const opened = await act(srv.base, player.auth, { type: 'openShop', shopType: 'cart', locationId: 'markt' });
    expect(opened.status).toBe(200);
    expect(opened.data.state.shops).toHaveLength(1);

    const day = await act(srv.base, player.auth, { type: 'endDay' });
    expect(day.status).toBe(200);
    expect(day.data.report.day).toBe(1);
    expect(day.data.state.day).toBe(2);

    // Ein Fehler kommt als deutscher Klartext zurück und ändert nichts.
    const bad = await act(srv.base, player.auth, { type: 'setPrice', shopId: 'nein', productId: 'coffee', price: 3 });
    expect(bad.status).toBe(400);
    expect(bad.data.error).toContain('Betrieb');

    const session = await call<any>(srv.base, '/api/session', { method: 'POST', body: { playerId: player.id, token: player.token } });
    expect(session.status).toBe(200);
    expect(session.data.state.day).toBe(2);
    expect(session.data.state.shops).toHaveLength(1);
  });

  it('Bots spielen mehrere Tage mit: arbeiten, eröffnen Betriebe, bieten an und handeln', async () => {
    await createPlayer(srv.base, 'Beobachter');
    // Tag 1: Bots arbeiten und eröffnen Kramstände
    for (let i = 0; i < 6; i++) {
      const t = await call(srv.base, '/api/admin/tick', { method: 'POST', headers: ADMIN });
      expect(t.status).toBe(200);
    }
    let world = (await call<any>(srv.base, '/api/world')).data.world;
    const withShopDay1 = world.bots.filter((b: any) => b.shops > 0);
    expect(withShopDay1.length).toBeGreaterThanOrEqual(3);

    // Drei weitere Spieltage simulieren: Admin spult vor, Bots handeln weiter.
    const adv = await call<any>(srv.base, '/api/admin/advance', { method: 'POST', headers: ADMIN, body: { days: 3 } });
    expect(adv.status).toBe(200);
    for (let i = 0; i < 4; i++) await call(srv.base, '/api/admin/tick', { method: 'POST', headers: ADMIN });

    world = (await call<any>(srv.base, '/api/world')).data.world;
    expect(world.worldDay).toBeGreaterThan(1);
    for (const bot of world.bots) {
      expect(bot.day).toBeGreaterThanOrEqual(4);
      expect(bot.shops).toBeGreaterThanOrEqual(1);
    }
    expect(world.listings.length).toBeGreaterThan(0);
    expect(world.trades.length).toBeGreaterThan(0);

    // Preise der Bots entstehen aus Engine + Verhalten (nicht identisch, aber in der Nähe der Tipps).
    const dbPlayers = await repos(db).players.list();
    const shopStates = [];
    for (const p of dbPlayers.filter((x) => x.isBot)) {
      const rec = await repos(db).players.findById(p.id);
      if (rec) shopStates.push(...rec.state.shops);
    }
    const prices = new Set(shopStates.flatMap((s) => Object.values(s.prices).map((v) => v.toFixed(2))));
    expect(prices.size).toBeGreaterThan(2);
  });

  it('Handel zwischen Spieler und Bots: kaufen, einstellen, Bot kauft, zurückziehen', async () => {
    const player = await createPlayer(srv.base, 'Händler');
    await call(srv.base, '/api/admin/tick', { method: 'POST', headers: ADMIN });
    const world = (await call<any>(srv.base, '/api/world')).data.world;
    expect(world.listings.length).toBeGreaterThan(0);

    // 1) Spieler kauft 3 Stück vom günstigsten Angebot eines Bots.
    const cheapest = world.listings
      .filter((l: any) => l.quantity >= 3)
      .sort((a: any, b: any) => a.pricePerUnit - b.pricePerUnit)[0];
    expect(cheapest).toBeDefined();
    const buyQty = 3;
    const total = Math.round(cheapest.pricePerUnit * buyQty * 100) / 100;
    const bought = await call<any>(srv.base, `/api/market/listings/${cheapest.id}/buy`, {
      method: 'POST',
      headers: player.auth,
      body: { quantity: buyQty },
    });
    expect(bought.status).toBe(200);
    expect(bought.data.trade.total).toBeCloseTo(total, 2);
    expect(bought.data.buyerState.cash).toBeCloseTo(300 - total, 2);
    expect(bought.data.stock[cheapest.productId]).toBe(buyQty);
    expect(bought.data.world.trades[0].buyerId).toBe(player.id);

    // 2) Spieler stellt zwei Angebote ein: eines teuer (bleibt liegen), eines günstig unter der Kaufgrenze der Bots.
    const product = getProduct(cheapest.productId);
    const cheapPrice = Math.round(product.cost * 1.02 * 100) / 100;
    const expensive = await call<any>(srv.base, '/api/market/listings', {
      method: 'POST',
      headers: player.auth,
      body: { productId: cheapest.productId, quantity: 1, pricePerUnit: 9.5 },
    });
    expect(expensive.status).toBe(201);
    const own = await call<any>(srv.base, '/api/market/listings', {
      method: 'POST',
      headers: player.auth,
      body: { productId: cheapest.productId, quantity: 2, pricePerUnit: cheapPrice },
    });
    expect(own.status).toBe(201);

    // Eigenes Angebot kaufen ist verboten.
    const selfBuy = await call<any>(srv.base, `/api/market/listings/${own.data.listing.id}/buy`, {
      method: 'POST',
      headers: player.auth,
      body: { quantity: 1 },
    });
    expect(selfBuy.status).toBe(400);

    // Damit Bots überhaupt Geld haben (Tag 1, Kasse nach der Betriebseröffnung klein), setzt der Admin Kasse.
    const worldNow = (await call<any>(srv.base, '/api/world')).data.world;
    for (const bot of worldNow.bots.slice(0, 3)) {
      await call<any>(srv.base, `/api/admin/bots/${bot.id}`, { method: 'PATCH', headers: ADMIN, body: { cash: 400 } });
    }
    const playerListing = own.data.listing;
    let sold = false;
    for (let i = 0; i < 8 && !sold; i++) {
      const tick = await call<any>(srv.base, '/api/admin/tick', { method: 'POST', headers: ADMIN });
      const trade = tick.data.world.trades.find(
        (t: any) => t.listingId === playerListing.id || (t.sellerId === player.id && t.buyerId !== player.id && t.productId === cheapest.productId),
      );
      if (trade) sold = true;
    }
    expect(sold).toBe(true);
    const after = await call<any>(srv.base, '/api/world', { headers: player.auth });
    const playerAfter = after.data.world.players.find((p: any) => p.id === player.id);
    expect(playerAfter.cash).toBeCloseTo(300 - total + 2 * cheapPrice, 2);
    // Das teure Angebot steht noch, das günstige ist verkauft.
    expect(after.data.world.listings.some((l: any) => l.id === expensive.data.listing.id)).toBe(true);
    expect(after.data.world.listings.some((l: any) => l.id === own.data.listing.id)).toBe(false);

    // 3) Angebot zurückziehen bringt die Ware ins Lager zurück.
    const listing = expensive;
    const cancel = await call<any>(srv.base, `/api/market/listings/${listing.data.listing.id}`, { method: 'DELETE', headers: player.auth });
    expect(cancel.status).toBe(200);
    expect(cancel.data.stock[cheapest.productId]).toBe(1);

    // Zurückgezogenes Angebot ist weg.
    const gone = await call<any>(srv.base, `/api/market/listings/${listing.data.listing.id}/buy`, {
      method: 'POST',
      headers: player.auth,
      body: { quantity: 1 },
    });
    expect(gone.status).toBe(404);
  });

  it('eigene Firma: im Unternehmen arbeiten und Appartement-Personal über echte HTTP-Aufrufe und Datenbank', async () => {
    const player = await createPlayer(srv.base, 'Gründer');
    const rec = (await repos(db).players.findById(player.id))!;
    await repos(db).players.saveState(player.id, { ...rec.state, cash: 3000 });

    // Ohne Betrieb klappt keine Firmenarbeit.
    const noShop = await act(srv.base, player.auth, { type: 'workInCompany' });
    expect(noShop.status).toBe(400);
    expect(noShop.data.error).toMatch(/eigenen Betrieb/);

    const opened = await act(srv.base, player.auth, { type: 'openShop', shopType: 'cart', locationId: 'markt' });
    expect(opened.status).toBe(200);
    expect(opened.data.state.shops).toHaveLength(1);

    // Dreimal arbeiten: Fokus 4 → 1, Verkauf und Logistik steigen auf 2.
    for (let i = 0; i < 3; i++) {
      const worked = await act(srv.base, player.auth, { type: 'workInCompany' });
      expect(worked.status).toBe(200);
    }
    const afterWork = (await call<any>(srv.base, '/api/session', { method: 'POST', body: { playerId: player.id, token: player.token } }));
    expect(afterWork.data.state.focus).toBe(1);
    expect(afterWork.data.state.stats.sales).toBe(2);
    expect(afterWork.data.state.stats.logistics).toBe(2);
    expect(afterWork.data.state.companyShifts).toBe(3);
    expect(afterWork.data.state.lastWork.statGains.length).toBe(2);

    // Appartement-Personal einstellen (Stufe 2 Verkauf) und ausbauen.
    const hired = await act(srv.base, player.auth, { type: 'hireApartmentStaff', stat: 'sales', tier: 2 });
    expect(hired.status).toBe(200);
    expect(hired.data.state.apartment.staff).toHaveLength(1);
    expect(hired.data.state.cash).toBeCloseTo(3000 - 320 - 140, 2);
    const hired2 = await act(srv.base, player.auth, { type: 'hireApartmentStaff', stat: 'craft', tier: 1 });
    expect(hired2.status).toBe(200);
    const full = await act(srv.base, player.auth, { type: 'hireApartmentStaff', stat: 'finance', tier: 1 });
    expect(full.status).toBe(400);
    expect(full.data.error).toMatch(/Plätze/);
    const upgraded = await act(srv.base, player.auth, { type: 'upgradeApartment' });
    expect(upgraded.status).toBe(200);
    expect(upgraded.data.state.apartment.level).toBe(2);
    const hired3 = await act(srv.base, player.auth, { type: 'hireApartmentStaff', stat: 'finance', tier: 3 });
    expect(hired3.status).toBe(200);
    expect(hired3.data.state.apartment.staff).toHaveLength(3);

    // Tag abschließen: Lohn wird abgezogen, Training läuft und steht in der Datenbank.
    const beforeDay = hired3.data.state;
    const dayRes = await act(srv.base, player.auth, { type: 'endDay' });
    expect(dayRes.status).toBe(200);
    expect(dayRes.data.report.apartmentWages).toBe(26 + 12 + 44);
    expect(dayRes.data.state.training.sales).toBe(2);
    expect(dayRes.data.state.training.craft).toBe(1);
    expect(dayRes.data.state.training.finance).toBe(3);
    expect(dayRes.data.state.cash).toBeCloseTo(beforeDay.cash + dayRes.data.report.totalProfit, 2);

    const stored = (await repos(db).players.findById(player.id))!;
    expect(stored.state.stats).toEqual(dayRes.data.state.stats);
    expect(stored.state.apartment.staff).toHaveLength(3);
    expect(stored.state.lastWork).toBeNull();
    const reopened = await call<any>(srv.base, '/api/session', { method: 'POST', body: { playerId: player.id, token: player.token } });
    expect(reopened.data.state.apartment.level).toBe(2);
    expect(reopened.data.state.companyShifts).toBe(3);
    expect(reopened.data.state.training.finance).toBe(3);
  });

  it('Admin steuert Bots: pausieren, Geld setzen, Verhalten ändern, Aktion auslösen', async () => {
    const world0 = (await call<any>(srv.base, '/api/world')).data.world;
    const bots = world0.bots;
    expect(bots).toHaveLength(5);
    const [b1, b2] = bots;

    // Ohne Schlüssel kein Zugriff.
    expect((await call(srv.base, '/api/admin/bots')).status).toBe(403);

    // Ohne ADMIN_USER und ADMIN_PASSWORD startet der Server nicht.
    expect(() => requireAdminCredentials({}, {})).toThrow('ADMIN_USER und ADMIN_PASSWORD müssen gesetzt sein');
    expect(requireAdminCredentials({}, { ADMIN_USER: 'chef', ADMIN_PASSWORD: 'pw' })).toEqual({ adminUser: 'chef', adminPassword: 'pw' });

    // Admin-Login mit Name und Passwort (Testwerte aus createApp).
    const adminWrong = await call<any>(srv.base, '/api/admin/login', { method: 'POST', body: { name: 'admin', password: 'falsch' } });
    expect(adminWrong.status).toBe(401);
    const adminWrongName = await call<any>(srv.base, '/api/admin/login', { method: 'POST', body: { name: 'chef', password: TEST_ADMIN.adminPassword } });
    expect(adminWrongName.status).toBe(401);
    const adminOk = await call<any>(srv.base, '/api/admin/login', { method: 'POST', body: { name: TEST_ADMIN.adminUser, password: TEST_ADMIN.adminPassword } });
    expect(adminOk.status).toBe(200);
    expect(adminOk.data.ok).toBe(true);
    // Das Login-Token funktioniert als Admin-Schlüssel für die Bot-Steuerung.
    const withToken = await call<any>(srv.base, '/api/admin/bots', { headers: { 'x-admin-key': adminOk.data.token } });
    expect(withToken.status).toBe(200);
    expect(withToken.data.world.bots).toHaveLength(5);

    // Pausieren: Bot arbeitet nicht mehr.
    const before1 = (await repos(db).players.findById(b1.id))!;
    const paused = await call<any>(srv.base, `/api/admin/bots/${b1.id}`, {
      method: 'PATCH',
      headers: ADMIN,
      body: { enabled: false },
    });
    expect(paused.status).toBe(200);
    await call(srv.base, '/api/admin/tick', { method: 'POST', headers: ADMIN });
    const after1 = (await repos(db).players.findById(b1.id))!;
    expect(after1.state.jobsDone).toBe(before1.state.jobsDone);
    expect(after1.state.day).toBe(before1.state.day);
    expect(paused.data.world.bots.find((b: any) => b.id === b1.id).botEnabled).toBe(false);

    // Geld setzen.
    const rich = await call<any>(srv.base, `/api/admin/bots/${b2.id}`, {
      method: 'PATCH',
      headers: ADMIN,
      body: { cash: 5000, behavior: { priceAggression: 0.2, tradeActivity: 1.8, workEthic: 1.5 } },
    });
    expect(rich.status).toBe(200);
    const b2rec = (await repos(db).players.findById(b2.id))!;
    expect(b2rec.state.cash).toBe(5000);
    const b2cfg = rich.data.world.bots.find((b: any) => b.id === b2.id);
    expect(b2cfg.behavior).toMatchObject({ priceAggression: 0.2, tradeActivity: 1.8, workEthic: 1.5 });

    // Aktion auslösen: Betrieb eröffnen.
    const sp = await call<any>(srv.base, `/api/admin/bots/${b2.id}/action`, {
      method: 'POST',
      headers: ADMIN,
      body: { action: 'openShop' },
    });
    expect(sp.status).toBe(200);
    const b2after = (await repos(db).players.findById(b2.id))!;
    expect(b2after.state.shops.length).toBeGreaterThanOrEqual(1);
    // Mit 5000 € und Level ohne Laden: Kramstand am ersten Wunschstandort.
    expect(b2after.state.shops[0].locationId).toBe('campus');

    // Auftrag auslösen.
    const work = await call<any>(srv.base, `/api/admin/bots/${b2.id}/action`, {
      method: 'POST',
      headers: ADMIN,
      body: { action: 'work' },
    });
    expect(work.status).toBe(200);
    const b2worked = (await repos(db).players.findById(b2.id))!;
    expect(b2worked.state.jobsDone).toBeGreaterThan(b2after.state.jobsDone);

    // Unbekannte Aktion wird abgelehnt.
    const bad = await call<any>(srv.base, `/api/admin/bots/${b2.id}/action`, {
      method: 'POST',
      headers: ADMIN,
      body: { action: 'explode' },
    });
    expect(bad.status).toBe(400);
  });

  it('Filialleitung (D1): zweiter Betrieb läuft mit Leitplanken und Ausnahme-Karten über HTTP', async () => {
    const player = await createPlayer(srv.base, 'Filialchef');
    let st = { ...createInitialState(clock, 'Filialchef'), xp: 200, cash: 5000 };
    st = openShop(st, 'cart', 'markt');
    st = openShop(st, 'shop', 'altstadt');
    await repos(db).players.saveState(player.id, st);
    const [first, second] = st.shops;

    // Filialleitung nur für den zweiten Betrieb.
    const wrong = await act(srv.base, player.auth, { type: 'hireBranchManager', shopId: first.id, profileId: 'sparsam' });
    expect(wrong.status).toBe(400);
    expect(wrong.data.error).toMatch(/eigene Leitung/);
    const hired = await act(srv.base, player.auth, { type: 'hireBranchManager', shopId: second.id, profileId: 'verkaeufer' });
    expect(hired.status).toBe(200);
    expect(hired.data.state.shops[1].manager.profileId).toBe('verkaeufer');
    expect(hired.data.state.shops[1].ownerWorks).toBe(false);

    // Leitplanken ändern; direkte Preiseingriffe sind gesperrt.
    const updated = await act(srv.base, player.auth, {
      type: 'updateBranch',
      shopId: second.id,
      priceLevel: 110,
      productIds: ['coffee', 'pastry'],
      stockBudget: 90,
    });
    expect(updated.status).toBe(200);
    expect(updated.data.state.shops[1].manager.priceLevel).toBe(110);
    expect(updated.data.state.shops[1].manager.stockBudget).toBe(90);
    expect(Object.keys(updated.data.state.shops[1].prices).sort()).toEqual(['coffee', 'pastry']);
    const manual = await act(srv.base, player.auth, { type: 'setPrice', shopId: second.id, productId: 'coffee', price: 3 });
    expect(manual.status).toBe(400);
    expect(manual.data.error).toMatch(/stellt ihre Preise selbst/);

    // Tag abschließen: nur der eigene Betrieb kostet Fokus, die Filiale erzeugt eine Karte.
    const day = await act(srv.base, player.auth, { type: 'endDay' });
    expect(day.status).toBe(200);
    expect(day.data.report.ownerShifts).toBe(1);
    expect(day.data.state.focus).toBe(3);
    const cards = day.data.state.branchCards;
    expect(cards).toHaveLength(1);
    expect(cards[0].shopId).toBe(second.id);
    const card = cards[0];
    expect(card.options).toHaveLength(2);

    // Karte bezahlen: Geld weg, Karte erledigt.
    const pay = card.options.find((o: any) => typeof o.cost === 'number');
    expect(pay).toBeDefined();
    const cashBefore = day.data.state.cash;
    const resolved = await act(srv.base, player.auth, { type: 'resolveBranchCard', cardId: card.id, optionId: pay.id });
    expect(resolved.status).toBe(200);
    expect(resolved.data.state.cash).toBeCloseTo(cashBefore - pay.cost, 2);
    expect(resolved.data.state.branchCards.some((c: any) => c.id === card.id)).toBe(false);

    // Karte wirken lassen: Tageswirkung gilt bis zum nächsten Tagesabschluss.
    const day2 = await act(srv.base, player.auth, { type: 'endDay' });
    expect(day2.status).toBe(200);
    const card2 = day2.data.state.branchCards[0];
    const wait = card2.options.find((o: any) => o.effect);
    expect(wait).toBeDefined();
    const waited = await act(srv.base, player.auth, { type: 'resolveBranchCard', cardId: card2.id, optionId: wait.id });
    expect(waited.status).toBe(200);
    expect(waited.data.state.shops[1].manager.oneDay).not.toBeNull();
    const day3 = await act(srv.base, player.auth, { type: 'endDay' });
    expect(day3.status).toBe(200);
    expect(day3.data.state.shops[1].manager.oneDay).toBeNull();

    // Entlassen: danach führt der Spieler wieder selbst.
    const fired = await act(srv.base, player.auth, { type: 'fireBranchManager', shopId: second.id });
    expect(fired.status).toBe(200);
    expect(fired.data.state.shops[1].manager).toBeNull();
    expect(fired.data.state.branchCards).toHaveLength(0);
    // Die Leitung bleibt nach einem Server-Neustart erhalten, wenn sie besteht.
    const again = await act(srv.base, player.auth, { type: 'hireBranchManager', shopId: second.id, profileId: 'organisator' });
    expect(again.status).toBe(200);
    const stored = (await repos(db).players.findById(player.id))!;
    expect(stored.state.shops[1].manager?.profileId).toBe('organisator');
  });

  it('Admin stellt die NPC-Vorlage ein; Spieler laden sie beim nächsten Zug', async () => {
    const player = await createPlayer(srv.base, 'Stadtkind');
    // Standardvorlage: 3 NPCs im Welt-Snapshot.
    const world0 = (await call<any>(srv.base, '/api/world')).data.world;
    expect(world0.npcs).toHaveLength(3);
    expect(world0.npcs[0].name).toBe('Bäckerei Krümel');

    // Ohne Admin-Schlüssel kein Speichern.
    const forbidden = await call<any>(srv.base, '/api/admin/npcs', { method: 'PUT', body: { npcs: [] } });
    expect(forbidden.status).toBe(403);

    // Preis unter Selbstkosten wird mit deutschem Fehler abgelehnt.
    const cheap = await call<any>(srv.base, '/api/admin/npcs', {
      method: 'PUT',
      headers: ADMIN,
      body: {
        npcs: [{ id: 'test-laden', name: 'Testladen', locationId: 'parkwiese', productId: 'coffee', price: 0.5, specialty: 'Billig', enabled: true }],
      },
    });
    expect(cheap.status).toBe(400);
    expect(cheap.data.error).toMatch(/mindestens/);

    // Gültige Vorlage mit zwei Läden speichern.
    const template = [
      { id: 'test-laden', name: 'Testladen', locationId: 'parkwiese', productId: 'coffee', price: 3.9, specialty: 'Kaffee am Park', enabled: true },
      { id: 'zweiter-laden', name: 'Zweiter Laden', locationId: 'wohnviertel', productId: 'sandwich', price: 6.2, specialty: 'Snacks', enabled: false },
    ];
    const saved = await call<any>(srv.base, '/api/admin/npcs', { method: 'PUT', headers: ADMIN, body: { npcs: template } });
    expect(saved.status).toBe(200);
    expect(saved.data.world.npcs).toHaveLength(2);
    expect(saved.data.world.npcs[0].name).toBe('Testladen');

    // Der nächste Zug des Spielers übernimmt die neue Vorlage.
    const job = await act(srv.base, player.auth, { type: 'doJob', jobId: 'sales', mode: 'safe' });
    expect(job.status).toBe(200);
    expect(job.data.state.npcs).toHaveLength(2);
    expect(job.data.state.npcs[0].name).toBe('Testladen');
    expect(job.data.state.npcs[1].enabled).toBe(false);
    const world1 = (await call<any>(srv.base, '/api/world')).data.world;
    expect(world1.npcs.map((n: any) => n.id)).toEqual(['test-laden', 'zweiter-laden']);
  });

  it('Auftragsbörse (E2): einstellen mit Gebühr, liefern, Tageslimit, NPC-Ersatz und Ablauf mit Rückzahlung', async () => {
    const p1 = await createPlayer(srv.base, 'Bäckerin');
    const p2 = await createPlayer(srv.base, 'Lieferant');
    const rec1 = (await repos(db).players.findById(p1.id))!;
    await repos(db).players.saveState(p1.id, { ...rec1.state, cash: 1000 });

    // Leere Börse: NPC-Aufträge springen ein.
    const initial = await call<any>(srv.base, '/api/orders', { headers: p1.auth });
    expect(initial.status).toBe(200);
    expect(initial.data.board.npcFallback).toBe(true);
    expect(initial.data.board.orders.length).toBeGreaterThan(0);
    expect(initial.data.board.orders.every((o: any) => o.isNpc)).toBe(true);

    // Fester Auftrag: 15 Sandwiches für 84 € Lohn + 5 % Gebühr (4,20 €).
    const posted = await call<any>(srv.base, '/api/orders', { method: 'POST', headers: p1.auth, body: { templateId: 'sandwich-15' } });
    expect(posted.status).toBe(201);
    expect(posted.data.state.cash).toBeCloseTo(1000 - 88.2, 2);
    expect(posted.data.board.npcFallback).toBe(false);
    expect(posted.data.board.orders).toHaveLength(1);
    const orderId = posted.data.board.orders[0].id;
    expect(posted.data.board.orders[0].isOwn).toBe(true);
    expect(posted.data.board.orders[0].isNpc).toBe(false);

    // Zweiter eigener Auftrag am selben Tag wird abgelehnt.
    const again = await call<any>(srv.base, '/api/orders', { method: 'POST', headers: p1.auth, body: { templateId: 'kaffee-20' } });
    expect(again.status).toBe(400);
    expect(again.data.error).toMatch(/einen eigenen Auftrag/);
    // Unbekannte Vorlage und Freitext werden abgelehnt.
    const unknown = await call<any>(srv.base, '/api/orders', { method: 'POST', headers: p1.auth, body: { templateId: 'gratis' } });
    expect(unknown.status).toBe(400);
    expect(unknown.data.error).toMatch(/Auftrag gibt es nicht/);

    // Eigener Auftrag kann nicht selbst angenommen werden.
    const self = await call<any>(srv.base, `/api/orders/${encodeURIComponent(orderId)}/deliver`, { method: 'POST', headers: p1.auth, body: {} });
    expect(self.status).toBe(400);
    expect(self.data.error).toMatch(/eigenen Auftrag/);

    // Ohne Ware im Handelslager keine Lieferung.
    const empty = await call<any>(srv.base, `/api/orders/${encodeURIComponent(orderId)}/deliver`, { method: 'POST', headers: p2.auth, body: {} });
    expect(empty.status).toBe(400);

    // p2 liefert aus dem Handelslager und bekommt den vollen Lohn (keine Gebühr auf den Lohn).
    await repos(db).players.saveStock(p2.id, { sandwich: 40 });
    const delivered = await call<any>(srv.base, `/api/orders/${encodeURIComponent(orderId)}/deliver`, { method: 'POST', headers: p2.auth, body: {} });
    expect(delivered.status).toBe(200);
    expect(delivered.data.delivered.reward).toBe(84);
    expect(delivered.data.state.cash).toBeCloseTo(384, 2);
    expect(delivered.data.stock.sandwich).toBe(25);
    // Börse wieder leer → NPC-Aufträge übernehmen die Anzeige.
    expect(delivered.data.board.npcFallback).toBe(true);
    // Die gelieferte Ware landet im Handelslager des Einstellers.
    const p1stock = (await call<any>(srv.base, '/api/world', { headers: p1.auth })).data.stock;
    expect(p1stock.sandwich).toBe(15);
    const p1rec = (await repos(db).players.findById(p1.id))!;
    expect(p1rec.state.cash).toBeCloseTo(1000 - 88.2, 2);

    // p2 hat heute schon einmal geliefert (den Spieler-Auftrag) und darf nur noch einen NPC-Auftrag annehmen.
    await repos(db).players.saveStock(p2.id, { sandwich: 40, coffee: 40, pastry: 40 });
    const board2 = await call<any>(srv.base, '/api/orders', { headers: p2.auth });
    expect(board2.data.board.npcFallback).toBe(true);
    expect(board2.data.board.takenToday).toBe(1);
    const npcOrders = board2.data.board.orders;
    expect(npcOrders).toHaveLength(2);
    const npc1 = await call<any>(srv.base, `/api/orders/${encodeURIComponent(npcOrders[0].id)}/deliver`, { method: 'POST', headers: p2.auth, body: {} });
    expect(npc1.status).toBe(200);
    expect(npc1.data.delivered.isNpc).toBe(true);
    const npc2 = await call<any>(srv.base, `/api/orders/${encodeURIComponent(npcOrders[1].id)}/deliver`, { method: 'POST', headers: p2.auth, body: {} });
    expect(npc2.status).toBe(400);
    expect(npc2.data.error).toMatch(/höchstens 2/);

    // Ablauf: neuer Auftrag am nächsten Welt-Tag, zwei Tage später kommt der Lohn zurück, die Gebühr bleibt.
    clock += 24 * 60 * 60 * 1000;
    const rec1b = (await repos(db).players.findById(p1.id))!;
    await repos(db).players.saveState(p1.id, { ...rec1b.state, cash: 1000 });
    // p2's Tageslimit ist an einem neuen Welt-Tag wieder frei, hier zählt nur p1.
    const posted2 = await call<any>(srv.base, '/api/orders', { method: 'POST', headers: p1.auth, body: { templateId: 'kaffee-20' } });
    expect(posted2.status).toBe(201);
    expect(posted2.data.state.cash).toBeCloseTo(1000 - 79.8, 2);
    clock += 48 * 60 * 60 * 1000;
    const expiredBoard = await call<any>(srv.base, '/api/orders', { headers: p1.auth });
    expect(expiredBoard.status).toBe(200);
    expect(expiredBoard.data.board.npcFallback).toBe(true);
    const p1after = (await repos(db).players.findById(p1.id))!;
    expect(p1after.state.cash).toBeCloseTo(1000 - 79.8 + 76, 2);
  });
});

describe('Spielstand bleibt nach Server-Neustart erhalten', () => {
  it('Spieler, Bots, Markt und Protokoll überleben Schließen und Neuöffnen der Datenbank', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ladenreich-db-'));
    const clock = Date.UTC(2026, 11, 17, 12, 0, 0);
    try {
      // Erster Serverlauf mit Datei-Datenbank (wie lokal mit PGlite-Ordner).
      let db = await openPgliteDb(dir);
      await migrate(db);
      let app = createApp({ db, now: () => clock, ...TEST_ADMIN });
      await app.ensureSeed();
      let srv = await listen(app, 0);
      const base = `http://127.0.0.1:${srv.port}`;

      const player = await createPlayer(base, 'Neustart');
      await act(base, player.auth, { type: 'doJob', jobId: 'sales', mode: 'safe' });
      for (let i = 0; i < 2; i++) await call(base, '/api/admin/tick', { method: 'POST', headers: ADMIN });
      const world1 = (await call<any>(base, '/api/world')).data.world;
      expect(world1.listings.length).toBeGreaterThan(0);
      const cheap = world1.listings
        .filter((l: any) => l.quantity >= 2)
        .sort((a: any, b: any) => a.pricePerUnit - b.pricePerUnit)[0];
      expect(cheap).toBeDefined();
      const bought = await call<any>(base, `/api/market/listings/${cheap.id}/buy`, {
        method: 'POST',
        headers: player.auth,
        body: { quantity: 2 },
      });
      expect(bought.status).toBe(200);
      const listing = await call<any>(base, '/api/market/listings', {
        method: 'POST',
        headers: player.auth,
        body: { productId: cheap.productId, quantity: 1, pricePerUnit: 12.5 },
      });
      expect(listing.status).toBe(201);
      await call(base, '/api/admin/tick', { method: 'POST', headers: ADMIN });
      const beforeWorld = (await call<any>(base, '/api/world')).data.world;

      await srv.close();
      await db.close();

      // Zweiter Serverlauf auf demselben Ordner.
      db = await openPgliteDb(dir);
      await migrate(db);
      app = createApp({ db, now: () => clock, ...TEST_ADMIN });
      await app.ensureSeed();
      srv = await listen(app, 0);
      const base2 = `http://127.0.0.1:${srv.port}`;

      const session = await call<any>(base2, '/api/session', { method: 'POST', body: { playerId: player.id, token: player.token } });
      expect(session.status).toBe(200);
      expect(session.data.state.jobsDone).toBe(1);
      expect(session.data.state.playerName).toBe('Neustart');
      expect(session.data.stock[cheap.productId]).toBeGreaterThanOrEqual(1);

      const afterWorld = (await call<any>(base2, '/api/world')).data.world;
      expect(afterWorld.players.filter((p: any) => p.isBot)).toHaveLength(5);
      expect(afterWorld.trades.length).toBe(beforeWorld.trades.length);
      // Das eigene Angebot (12,50 €, zu teuer für Bots) steht nach dem Neustart noch.
      expect(afterWorld.listings.some((l: any) => l.id === listing.data.listing.id)).toBe(true);
      expect(afterWorld.listings.length).toBeGreaterThanOrEqual(beforeWorld.listings.length - 0);
      for (const botBefore of beforeWorld.bots) {
        const botAfter = afterWorld.bots.find((b: any) => b.id === botBefore.id);
        expect(botAfter).toBeDefined();
        expect(botAfter.shops).toBe(botBefore.shops);
      }

      await srv.close();
      await db.close();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
