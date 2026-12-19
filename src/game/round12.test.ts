import { describe, expect, it } from 'vitest';
import { BRANCH, DAY_MS, DEFAULT_NPCS, NPC_ORDER_TEMPLATES, ORDER_RULES, ORDER_TEMPLATES } from './data';
import {
  advanceOffline,
  branchPrices,
  createInitialState,
  doNpcJob,
  endDay,
  fireBranchManager,
  getLocation,
  getProduct,
  hireBranchManager,
  openShop,
  previewShopToday,
  resolveBranchCard,
  simulateShopDay,
  suggestedPrice,
  updateBranch,
} from './engine';
import {
  defaultNpcs,
  npcDemandFactor,
  npcEffectivePrice,
  npcOverflowJobForDay,
  npcPriceRelation,
  npcPromoFor,
  parseNpcConfig,
  normalizeNpcConfig,
} from './npcs';
import {
  buildOrderBoardView,
  npcOrdersForDay,
  orderFee,
  orderPostCost,
  parseNpcOrderId,
  validateOrderReward,
} from './orders';
import { normalizeState } from './save';
import type { GameState, NpcCompetitor, Shop } from './types';

const NOW = 1_700_000_000_000;

function twoShops(): GameState {
  let s: GameState = { ...createInitialState(NOW), xp: 200, cash: 5000 };
  s = openShop(s, 'cart', 'markt');
  s = openShop(s, 'shop', 'altstadt');
  return s;
}

describe('D1: Filialleitung', () => {
  it('gibt es nur für den zweiten oder dritten Betrieb und kostet Einstellungsgebühr', () => {
    const base = createInitialState(NOW);
    expect(() => hireBranchManager(base, 'x', 'sparsam')).toThrow(/Betrieb nicht gefunden/);
    let one = openShop({ ...base, cash: 5000 }, 'cart', 'markt');
    expect(() => hireBranchManager(one, one.shops[0].id, 'sparsam')).toThrow(/zweiten Betrieb/);
    one = twoShops();
    expect(() => hireBranchManager(one, one.shops[0].id, 'sparsam')).toThrow(/bleibt deine eigene Leitung/);
    expect(() => hireBranchManager(one, one.shops[1].id, 'gibtsnicht')).toThrow(/Profil/);
    const hired = hireBranchManager(one, one.shops[1].id, 'sparsam');
    expect(hired.shops[1].manager?.profileId).toBe('sparsam');
    expect(hired.shops[1].ownerWorks).toBe(false);
    expect(hired.cash).toBe(one.cash - 180);
    expect(hired.shops[1].manager?.products).toEqual(['coffee', 'pastry', 'sandwich']);
    expect(hired.shops[1].manager?.stockBudget).toBe(BRANCH.defaultBudget.shop);
    expect(() => hireBranchManager(hired, hired.shops[1].id, 'verkaeufer')).toThrow(/schon eine Filialleitung/);
  });

  it('setzt die drei Leitplanken Preisniveau, Sortiment und Lagerbudget', () => {
    let s = twoShops();
    const id = s.shops[1].id;
    s = hireBranchManager(s, id, 'organisator');
    const loc = getLocation(s.shops[1].locationId);

    const raised = updateBranch(s, id, { priceLevel: 110 });
    const coffee = getProduct('coffee');
    expect(raised.shops[1].manager?.priceLevel).toBe(110);
    expect(raised.shops[1].prices.coffee).toBe(Math.round(suggestedPrice(coffee, loc) * 1.1 * 20) / 20);
    expect(raised.shops[1].manager?.oneDay).toBeNull();

    const smaller = updateBranch(raised, id, { productIds: ['coffee', 'pastry'], stockBudget: 90 });
    expect(Object.keys(smaller.shops[1].prices).sort()).toEqual(['coffee', 'pastry']);
    expect(smaller.shops[1].manager?.stockBudget).toBe(90);

    expect(() => updateBranch(smaller, id, { productIds: ['coffee', 'pastry', 'sandwich', 'lemonade'] })).toThrow(/höchstens 3/);
    expect(() => updateBranch(smaller, id, { productIds: [] })).toThrow(/mindestens ein Produkt/);
    expect(() => updateBranch(smaller, id, { priceLevel: 150 })).toThrow(/80 % bis 120 %/);
    expect(() => updateBranch(smaller, id, { stockBudget: 2 })).toThrow(/Lagerbudget/);
    expect(() => updateBranch(s, s.shops[0].id, { priceLevel: 100 })).toThrow(/keine Filialleitung/);

    // Direkte Preiseingriffe sind bei einer Filiale gesperrt (setPrice wirft); die Preise leitet die Filiale ab.
    expect(branchPrices(['coffee'], loc, 100).coffee).toBe(suggestedPrice(coffee, loc));
  });

  it('das Lagerbudget begrenzt den Einkauf und die Leitung führt das Sortiment selbst', () => {
    let s = twoShops();
    const id = s.shops[1].id;
    s = hireBranchManager(s, id, 'sparsam');
    const wide = updateBranch(s, id, { stockBudget: 400, priceLevel: 100 });
    const tight = updateBranch(wide, id, { stockBudget: 20 });
    const big = simulateShopDay(wide, wide.shops[1], { ownerWorked: false });
    const small = simulateShopDay(tight, tight.shops[1], { ownerWorked: false });
    expect(big.budgetLimited).toBe(false);
    expect(small.budgetLimited).toBe(true);
    expect(small.cogs).toBeLessThanOrEqual(20.0001);
    expect(small.units).toBeLessThan(big.units);
    expect(small.lostUnits).toBeGreaterThan(0);
    expect(small.unstaffed).toBe(false);
    expect(small.managerWage).toBe(34);
  });

  it('die drei Profile haben sichtbare Stärken und Schwächen', () => {
    let base = twoShops();
    const id = base.shops[1].id;
    const sparsam = updateBranch(hireBranchManager(base, id, 'sparsam'), id, { stockBudget: 400, priceLevel: 100 });
    const verkaeufer = updateBranch(hireBranchManager(base, id, 'verkaeufer'), id, { stockBudget: 400, priceLevel: 100 });
    const organisator = updateBranch(hireBranchManager(base, id, 'organisator'), id, { stockBudget: 400, priceLevel: 100 });
    const a = simulateShopDay(sparsam, sparsam.shops[1], { ownerWorked: false });
    const b = simulateShopDay(verkaeufer, verkaeufer.shops[1], { ownerWorked: false });
    const c = simulateShopDay(organisator, organisator.shops[1], { ownerWorked: false });
    expect(b.demand).toBeGreaterThan(a.demand);
    expect(b.rent).toBeGreaterThan(a.rent);
    expect(c.capacity).toBeGreaterThan(a.capacity);
    expect(c.budgetLimited || c.demand > 0).toBe(true);
  });

  it('ein Tag erzeugt eine Ausnahme-Karte, bezahlen oder Tageswirkung wählen', () => {
    let s = twoShops();
    const id = s.shops[1].id;
    s = hireBranchManager(s, id, 'sparsam');
    const day = endDay(s, NOW);
    expect(day.report.ownerShifts).toBe(1);
    expect(day.state.focus).toBe(3);
    expect(day.state.branchCards).toHaveLength(1);
    const card = day.state.branchCards![0];
    expect(card.shopId).toBe(id);
    expect(card.kind).toBe('rival');
    expect(card.options).toHaveLength(2);

    // Bezahlen kostet sofort Geld und lässt die Prognose unverändert.
    const pay = card.options.find((o) => o.cost)!;
    const paid = resolveBranchCard(day.state, card.id, pay.id);
    expect(paid.cash).toBe(day.state.cash - pay.cost!);
    expect(paid.branchCards).toHaveLength(0);
    expect(paid.shops[1].manager?.oneDay).toBeNull();

    // Ohne Bezahlen gilt die Wirkung für genau den nächsten Tagesabschluss.
    const wait = card.options.find((o) => o.effect)!;
    const waited = resolveBranchCard(day.state, card.id, wait.id);
    expect(waited.cash).toBe(day.state.cash);
    expect(waited.shops[1].manager?.oneDay?.appealDelta).toBeLessThan(0);
    const before = simulateShopDay({ ...day.state, branchCards: [] }, day.state.shops[1], { ownerWorked: false });
    const after = simulateShopDay(waited, waited.shops[1], { ownerWorked: false });
    expect(after.demand).toBeLessThan(before.demand);
    const next = endDay(waited, NOW);
    expect(next.state.shops[1].manager?.oneDay).toBeNull();
    expect(next.state.branchCards!.length).toBeGreaterThanOrEqual(1);
  });

  it('höchstens vier offene Karten je Filiale, Entlassen räumt auf', () => {
    let s = twoShops();
    const id = s.shops[1].id;
    s = hireBranchManager(s, id, 'verkaeufer');
    const offline = advanceOffline(s, NOW + 7 * DAY_MS);
    expect(offline.state.branchCards!.length).toBeGreaterThan(0);
    expect(offline.state.branchCards!.length).toBeLessThanOrEqual(BRANCH.maxOpenCards);
    expect(offline.state.branchCards!.every((c) => c.shopId === id)).toBe(true);

    s = endDay(s, NOW).state;
    const fired = fireBranchManager(s, id);
    expect(fired.shops[1].manager).toBeNull();
    expect(fired.branchCards).toHaveLength(0);
    expect(() => fireBranchManager(fired, id)).toThrow(/keine Filialleitung/);
    // Danach arbeitet der Spieler wieder selbst im Betrieb.
    const owner = { ...fired, shops: fired.shops.map((x) => (x.id === id ? { ...x, ownerWorks: true } : x)) };
    expect(previewShopToday(owner, owner.shops[1]).ownerWorked).toBe(true);
  });

  it('alte Spielstände bekommen Filialleitung, Karten und NPC-Vorlage ergänzt', () => {
    const raw = JSON.parse(JSON.stringify(createInitialState(NOW)));
    delete raw.npcs;
    delete raw.branchCards;
    delete raw.lastNpcJob;
    raw.shops = [
      {
        id: 'old-shop',
        name: 'Stand Wochenmarkt',
        type: 'cart',
        locationId: 'markt',
        decor: 0,
        dayBoost: null,
        prices: { coffee: 4.2, pastry: 3.05 },
        staff: [],
        ownerWorks: true,
        openedOnDay: 1,
      },
    ];
    const state = normalizeState(raw, NOW)!;
    expect(state.npcs).toHaveLength(3);
    expect(state.branchCards).toEqual([]);
    expect(state.shops[0].manager).toBeNull();

    // Gespeicherte Filialleitung und Karten bleiben erhalten.
    let s = twoShops();
    s = hireBranchManager(s, s.shops[1].id, 'organisator');
    s = endDay(s, NOW).state;
    const roundtrip = normalizeState(JSON.parse(JSON.stringify(s)), NOW)!;
    expect(roundtrip.shops[1].manager?.profileId).toBe('organisator');
    expect(roundtrip.branchCards).toHaveLength(s.branchCards!.length);

    // Kaputte Leitung wird verworfen, der Betrieb bleibt.
    const broken = JSON.parse(JSON.stringify(s));
    broken.shops[1].manager.profileId = 'unbekannt';
    const repaired = normalizeState(broken, NOW)!;
    expect(repaired.shops[1].manager).toBeNull();
    expect(repaired.branchCards).toEqual([]);
  });
});

describe('E1: NPC-Konkurrenz als Stadtleben', () => {
  it('die Standardvorlage hat drei benannte Läden; der Admin kann sie prüfen und ändern', () => {
    expect(createInitialState(NOW).npcs).toHaveLength(3);
    expect(parseNpcConfig(defaultNpcs())).toHaveLength(3);

    const custom: NpcCompetitor[] = [
      { id: 'test-laden', name: 'Testladen', locationId: 'parkwiese', productId: 'coffee', price: 3.9, specialty: 'Kaffee am Park', enabled: true },
    ];
    expect(parseNpcConfig(custom)).toEqual(custom);
    expect(() => parseNpcConfig([{ ...custom[0], price: 0.5 }])).toThrow(/mindestens/);
    expect(() => parseNpcConfig([{ ...custom[0], locationId: 'nirgendwo' }])).toThrow(/Standort/);
    expect(() => parseNpcConfig([{ ...custom[0], id: 'Gross' }])).toThrow(/Kennung/);
    expect(() => parseNpcConfig([])).toThrow(/mindestens einen Laden/);
    expect(() =>
      parseNpcConfig([1, 2, 3, 4].map((i) => ({ ...custom[0], id: `laden-${i}` }))),
    ).toThrow(/höchstens 3/);
    // Unbrauchbare gespeicherte Werte fallen auf die Standardvorlage zurück.
    expect(normalizeNpcConfig('kaputt')).toHaveLength(3);
    expect(normalizeNpcConfig(null)).toEqual(DEFAULT_NPCS);
  });

  it('einmal pro Woche senkt ein NPC den Preis drei Tage um 10 %, nie unter Selbstkosten', () => {
    const npcs = defaultNpcs();
    const baeckerei = npcs[0];
    const cafe = npcs[1];
    expect(npcPromoFor(baeckerei, npcs, 1)?.percent).toBe(-10);
    expect(npcPromoFor(baeckerei, npcs, 3)?.untilDay).toBe(3);
    expect(npcPromoFor(baeckerei, npcs, 4)).toBeNull();
    expect(npcEffectivePrice(baeckerei, npcs, 1)).toBe(2.52);
    expect(npcEffectivePrice(baeckerei, npcs, 4)).toBe(2.8);
    expect(npcPromoFor(cafe, npcs, 1)).toBeNull();
    expect(npcEffectivePrice(cafe, npcs, 8)).toBe(Math.round(3.6 * 0.9 * 100) / 100);
    // Auch mit niedrigem Preis fällt die Aktion nicht unter den Einkaufspreis.
    const cheap: NpcCompetitor = { ...baeckerei, price: Math.round(getProduct('pastry').cost * 1.02 * 100) / 100 };
    expect(npcEffectivePrice(cheap, [cheap], 1)).toBeGreaterThanOrEqual(getProduct('pastry').cost);
  });

  it('Kunden tolerieren ±15 % um den NPC-Preis; nur feste Läden reagieren', () => {
    const npcs = defaultNpcs();
    let shopState = openShop({ ...createInitialState(NOW), xp: 200, cash: 5000 }, 'shop', 'wohnviertel');
    const shop: Shop = shopState.shops[0];
    const pastry = getProduct('pastry');
    const npcPrice = npcEffectivePrice(npcs[0], npcs, shopState.day);
    expect(npcPrice).toBe(2.52);
    expect(npcDemandFactor(shopState, shop, pastry, npcPrice)).toBe(1);
    expect(npcDemandFactor(shopState, shop, pastry, npcPrice * 1.14)).toBe(1);
    expect(npcDemandFactor(shopState, shop, pastry, npcPrice * 1.4)).toBeLessThan(1);
    expect(npcDemandFactor(shopState, shop, pastry, npcPrice * 0.65)).toBeGreaterThan(1);
    expect(npcDemandFactor(shopState, shop, pastry, npcPrice * 0.65)).toBeLessThanOrEqual(1.06);
    // Kaffee ist am Standort keine NPC-Spezialität.
    expect(npcDemandFactor(shopState, shop, getProduct('coffee'), 9)).toBe(1);
    // Ein Kramstand wird von der NPC-Konkurrenz nicht beeinflusst.
    const cartState = openShop({ ...createInitialState(NOW), cash: 5000 }, 'cart', 'wohnviertel');
    expect(npcDemandFactor(cartState, cartState.shops[0], pastry, 9)).toBe(1);

    // Teurer Preis senkt die Nachfrage im festen Laden sichtbar.
    shopState = { ...shopState, shops: [{ ...shop, prices: { ...shop.prices, pastry: 4.6 } }] };
    const disabled = { ...shopState, npcs: defaultNpcs().map((n) => ({ ...n, enabled: false })) };
    const withNpc = simulateShopDay(shopState, shopState.shops[0], { ownerWorked: false });
    const withoutNpc = simulateShopDay(disabled, shopState.shops[0], { ownerWorked: false });
    expect(withNpc.demand).toBeLessThan(withoutNpc.demand);
    expect(npcPriceRelation(4.6, npcPrice).status).toBe('expensive');
    expect(npcPriceRelation(npcPrice, npcPrice).status).toBe('ok');
    expect(npcPriceRelation(npcPrice * 0.5, npcPrice).status).toBe('cheaper');
  });

  it('Überlauf-Auftrag: höchstens einer pro Tag, nur mit festem Laden und an geraden Tagen', () => {
    const cartOnly = openShop({ ...createInitialState(NOW), cash: 5000 }, 'cart', 'markt');
    expect(npcOverflowJobForDay({ ...cartOnly, day: 2 })).toBeNull();

    let s: GameState = { ...openShop({ ...createInitialState(NOW), xp: 200, cash: 5000 }, 'shop', 'altstadt'), day: 2 };
    expect(npcOverflowJobForDay({ ...s, day: 1 })).toBeNull();
    const job = npcOverflowJobForDay(s)!;
    expect(job).not.toBeNull();
    expect(job.units).toBe(6);
    expect(job.pay).toBeGreaterThan(0);
    expect(job.xp).toBe(10);
    expect(defaultNpcs().some((n) => n.name === job.npcName)).toBe(true);

    const before = s.cash;
    const beforeXp = s.xp;
    const done = doNpcJob(s, NOW);
    expect(done.cash).toBeCloseTo(before + job.pay, 2);
    expect(done.focus).toBe(3);
    expect(done.jobIncomeToday).toBeCloseTo(job.pay, 2);
    expect(done.xp).toBe(beforeXp + job.xp);
    expect(done.lastNpcJob?.day).toBe(2);
    expect(() => doNpcJob(done, NOW)).toThrow(/schon erledigt/);
    // Am nächsten Tag ist wieder Platz.
    const nextDay = { ...done, day: 3, lastNpcJob: null };
    expect(() => doNpcJob(nextDay, NOW)).toThrow(/keinen Überlauf-Auftrag/);
  });
});

describe('E2: Spieler-Auftragsbörse (Regeln)', () => {
  it('feste Vorlagen liegen im Band von ±15 % um den Referenzpreis', () => {
    for (const template of ORDER_TEMPLATES) {
      expect(() => validateOrderReward(template.productId, template.quantity, template.reward)).not.toThrow();
    }
    for (const template of NPC_ORDER_TEMPLATES) {
      expect(() => validateOrderReward(template.productId, template.quantity, template.reward)).not.toThrow();
    }
    expect(() => validateOrderReward('coffee', 20, 100)).toThrow(/Band/);
    expect(() => validateOrderReward('gibtsnicht', 1, 1)).toThrow(/Unbekanntes Produkt/);
    expect(ORDER_TEMPLATES).toHaveLength(3);
    expect(ORDER_RULES.feeRate).toBe(0.05);
  });

  it('Gebühr 5 %, Lohn im Treuhand, keine Gebühr auf den Lohn', () => {
    expect(orderFee(84)).toBe(4.2);
    expect(orderPostCost(84)).toBe(88.2);
    expect(orderFee(76)).toBe(3.8);
    expect(orderPostCost(76)).toBe(79.8);
  });

  it('NPC-Aufträge springen ein, wenn die Börse leer ist', () => {
    const day = 20700;
    const npcOrders = npcOrdersForDay(day);
    expect(npcOrders).toHaveLength(2);
    expect(npcOrders.every((o) => o.isNpc && !o.isOwn && o.dueWorldDay === day)).toBe(true);
    expect(new Set(npcOrders.map((o) => o.id)).size).toBe(2);
    const parsed = parseNpcOrderId(npcOrders[0].id);
    expect(parsed).toEqual({ worldDay: day, templateId: npcOrders[0].id.split(':')[2] });
    expect(parseNpcOrderId('npc:kaputt')).toBeNull();
    expect(parseNpcOrderId('kein-npc')).toBeNull();

    const empty = buildOrderBoardView({ worldDay: day, playerId: 'p1', open: [], postedToday: 0, takenToday: 0, deliveries: [] });
    expect(empty.npcFallback).toBe(true);
    expect(empty.orders).toEqual(npcOrders);

    const open = buildOrderBoardView({
      worldDay: day,
      playerId: 'p1',
      open: [
        { id: 'o1', creatorId: 'p1', creatorName: 'Anna', productId: 'sandwich', quantity: 15, reward: 84, dueWorldDay: day + 1 },
        { id: 'o2', creatorId: 'p2', creatorName: 'Ben', productId: 'coffee', quantity: 20, reward: 76, dueWorldDay: day + 1 },
      ],
      postedToday: 1,
      takenToday: 0,
      deliveries: [],
    });
    expect(open.npcFallback).toBe(false);
    expect(open.orders).toHaveLength(2);
    expect(open.orders[0].isOwn).toBe(true);
    expect(open.orders[1].isOwn).toBe(false);
    expect(open.orders.every((o) => !o.isNpc)).toBe(true);
  });
});
