import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  JOBS,
  LOCATIONS,
  PRODUCTS,
  SHOP_TYPES,
  STAFF_TIERS,
  START_CASH,
} from './data';
import {
  closeShop,
  createInitialState,
  doJob,
  endDay,
  getLocation,
  getProduct,
  hireStaff,
  jobPay,
  jobViews,
  levelFromXp,
  maxShopsForLevel,
  openShop,
  previewShopToday,
  round2,
  setPrice,
  simulateShopDay,
  suggestedPrice,
  upgradeDecor,
  upgradeShopToLaden,
  decorUpgradeCost,
  slotsForShop,
  listedProductIds,
  referencePrice,
} from './engine';
import type { GameState, Shop } from './types';

const T0 = 1_700_000_000_000;

const ALL_PRODUCT_IDS = PRODUCTS.map((p) => p.id);

/** Setzt alle Preise auf den Gewinn-maximierenden Vorschlag und füllt freie Regale. */
function optimizeShop(state: GameState, shopId: string): GameState {
  let s = state;
  const shop = s.shops.find((x) => x.id === shopId);
  if (!shop) return s;
  const loc = getLocation(shop.locationId);
  const slots = slotsForShop(shop, s.skills);
  // Erst bestehende Produkte bepreisen, dann freie Plätze mit weiteren Produkten füllen.
  const desired = [...listedProductIds(shop), ...ALL_PRODUCT_IDS.filter((id) => !(id in shop.prices))].slice(0, slots);
  for (const id of desired) {
    const p = getProduct(id);
    s = setPrice(s, shopId, id, suggestedPrice(p, loc));
  }
  return s;
}

function maxFreelanceIncome(state: GameState): number {
  // Beste Aufträge für 6 Energie (ohne Schicht in einem Laden).
  let energy = 6;
  let income = 0;
  const views = jobViews(state).filter((v) => !v.locked).sort((a, b) => b.pay / b.job.energy - a.pay / a.job.energy);
  while (energy > 0) {
    const best = views.find((v) => v.job.energy <= energy);
    if (!best) break;
    income += best.pay;
    energy -= best.job.energy;
  }
  return income;
}

/** Ein einfacher, sinnvoller Spieler für die 30-Tage-Simulation. */
function bestOpenLocation(state: GameState, type: 'cart' | 'shop'): string | null {
  let best: { id: string; profit: number } | null = null;
  for (const loc of LOCATIONS) {
    if (state.shops.some((s) => s.locationId === loc.id)) continue;
    const shop: Shop = {
      id: 'probe',
      name: 'probe',
      type,
      locationId: loc.id,
      decor: 0,
      prices: Object.fromEntries(
        (type === 'cart' ? ['coffee', 'pastry'] : ALL_PRODUCT_IDS).map((id) => [
          id,
          suggestedPrice(getProduct(id), loc),
        ]),
      ),
      staff: [],
      ownerWorks: false,
      openedOnDay: state.day,
    };
    const probeState = { ...state, shops: [...state.shops, shop] };
    const res = simulateShopDay(probeState, shop, { ownerWorked: false });
    if (!best || res.profit > best.profit) best = { id: loc.id, profit: res.profit };
  }
  return best?.id ?? null;
}

function simulateStrategy(days: number): { state: GameState; log: string[] } {
  let s = createInitialState(T0);
  const log: string[] = [];
  let firstCartDay: number | null = null;
  let firstLadenDay: number | null = null;
  let secondShopDay: number | null = null;
  let level5Day: number | null = null;

  for (let d = 0; d < days; d++) {
    const now = T0 + d * DAY_MS;
    s = { ...s, lastSimAt: now };

    // 1. Schichten reservieren: ohne Personal arbeitet der Chef selbst.
    let reserve = 0;
    for (const shop of s.shops) {
      if (shop.staff.length === 0 && shop.ownerWorks) reserve += 1;
    }
    // 2. Beste freie Aufträge erledigen, solange Energie über bleibt.
    let guard = 0;
    while (guard++ < 20) {
      const views = jobViews(s)
        .filter((v) => !v.locked && v.job.energy <= s.energy - reserve)
        .sort((a, b) => b.pay / b.job.energy - a.pay / a.job.energy);
      if (views.length === 0) break;
      s = doJob(s, views[0].job.id);
    }

    // 3. Ersten Kramstand kaufen, sobald bezahlbar.
    const level = levelFromXp(s.xp);
    if (s.shops.length === 0 && s.cash >= SHOP_TYPES.cart.setupCost) {
      s = openShop(s, 'cart', bestOpenLocation(s, 'cart')!);
      firstCartDay = s.day;
    }
    if (level >= 5 && level5Day === null) level5Day = s.day;

    // 4. Sortiment und Preise optimieren.
    for (const shop of s.shops) {
      if (levelFromXp(s.xp) < 3 && shop.type === 'cart') continue;
      s = optimizeShop(s, shop.id);
    }

    // 5. Kramstand zum Laden ausbauen.
    for (const shop of [...s.shops]) {
      if (shop.type === 'cart' && level >= 3 && s.cash >= SHOP_TYPES.cart.upgradeCost + 40) {
        s = upgradeShopToLaden(s, shop.id);
        if (firstLadenDay === null) firstLadenDay = s.day;
        s = optimizeShop(s, shop.id);
      }
    }

    // 6. Zweiten Laden eröffnen.
    if (level >= 5 && s.shops.length < maxShopsForLevel(level) && s.cash >= SHOP_TYPES.shop.setupCost + 120) {
      const loc = bestOpenLocation(s, 'shop');
      if (loc) {
        s = openShop(s, 'shop', loc);
        s = optimizeShop(s, s.shops[s.shops.length - 1].id);
        if (secondShopDay === null) secondShopDay = s.day;
      }
    }

    // 7. Personal einstellen, wenn es sich lohnt.
    for (const shop of [...s.shops]) {
      const cfg = SHOP_TYPES[shop.type];
      const targetStaff = shop.type === 'shop' ? (s.cash > 600 ? 2 : 1) : 1;
      while (shop.staff.length < targetStaff && shop.staff.length < cfg.maxStaff && s.cash >= STAFF_TIERS[0].hireCost + 60) {
        const cur = s.shops.find((x) => x.id === shop.id)!;
        const before = previewShopToday(s, cur).profit;
        const hired = hireStaff(s, shop.id, 1);
        const hiredShop = hired.shops.find((x) => x.id === shop.id)!;
        const after = simulateShopDay(hired, hiredShop, { ownerWorked: false }).profit;
        if (after > before) s = hired;
        else break;
      }
    }

    // 8. Aufmachung kaufen, wenn sie den Tagesgewinn steigert.
    for (const shop of [...s.shops]) {
      for (let step = 0; step < 6; step++) {
        const cur = s.shops.find((x) => x.id === shop.id)!;
        const cost = decorUpgradeCost(cur);
        if (cost === null || s.cash < cost + 40) break;
        const before = simulateShopDay(s, cur, { ownerWorked: cur.staff.length === 0 }).profit;
        const upgraded = upgradeDecor(s, cur.id);
        const upShop = upgraded.shops.find((x) => x.id === shop.id)!;
        const after = simulateShopDay(upgraded, upShop, { ownerWorked: upShop.staff.length === 0 }).profit;
        if (after > before) s = upgraded;
        else break;
      }
    }

    const { state: next, report } = endDay(s, now);
    s = next;
    if (d === 0 || d === 2 || d === 6 || d === 13 || d === days - 1) {
      log.push(
        `Tag ${report.day}: Cash ${report.cashAfter.toFixed(0)} €, Gewinn ${report.totalProfit.toFixed(0)} €, Jobs ${report.jobIncome.toFixed(0)} €, Level ${levelFromXp(next.xp)}, Betriebe ${next.shops.length}`,
      );
    }
  }

  log.push(
    `Erster Kramstand: Tag ${firstCartDay ?? '-'}, erster Laden: Tag ${firstLadenDay ?? '-'}, Level 5: Tag ${level5Day ?? '-'}, zweiter Betrieb: Tag ${secondShopDay ?? '-'}`,
  );
  return { state: s, log };
}

describe('Balance: Einkommensquellen', () => {
  it('Freelancing bleibt unter einem gut geführten Laden', () => {
    const s = createInitialState(T0);
    const maxFreelance = maxFreelanceIncome(s);
    const cart = openShop({ ...s, cash: 1000 }, 'cart', 'markt');
    const cartProfit = previewShopToday(cart, cart.shops[0]).profit;
    expect(maxFreelance).toBe(66); // 6 × Aushilfe zu je 11 €
    expect(cartProfit).toBeGreaterThan(maxFreelance);
  });

  it('auch mit allen Skills auf Stufe 3 schlägt Freelancing keinen optimierten Laden', () => {
    const maxed: GameState = {
      ...createInitialState(T0),
      xp: 30000,
      skills: { sales: 3, craft: 3, logistics: 3, finance: 3 },
    };
    const freelance = maxFreelanceIncome(maxed);
    expect(freelance).toBeLessThanOrEqual(95);
    const cartState = openShop({ ...maxed, cash: 5000 }, 'cart', 'markt');
    const opt = optimizeShop(cartState, cartState.shops[0].id);
    const profit = simulateShopDay(opt, opt.shops[0], { ownerWorked: true }).profit;
    expect(profit).toBeGreaterThan(freelance * 1.5);
  });

  it('jeder Auftrag zahlt ungefähr gleich viel pro Energie', () => {
    const s = { ...createInitialState(T0), xp: 5000, skills: { sales: 1, craft: 1, logistics: 1, finance: 1 } };
    const perEnergy = JOBS.map((job) => jobPay(s, job) / job.energy);
    for (const v of perEnergy) {
      expect(v).toBeGreaterThan(10);
      expect(v).toBeLessThan(16);
    }
  });
});

describe('Balance: Laden-Optimierung', () => {
  it('Kramstand: Referenzpreis vs. optimierter Preis (Wochenmarkt, Chef arbeitet)', () => {
    const loc = getLocation('markt');
    const base = openShop({ ...createInitialState(T0), cash: 1000 }, 'cart', 'markt');
    const naive = {
      ...base,
      shops: [
        {
          ...base.shops[0],
          prices: {
            coffee: referencePrice(getProduct('coffee'), loc),
            pastry: referencePrice(getProduct('pastry'), loc),
          },
        },
      ],
    };
    const naiveRes = simulateShopDay(naive, naive.shops[0], { ownerWorked: true });
    const optState = optimizeShop(base, base.shops[0].id);
    const optRes = simulateShopDay(optState, optState.shops[0], { ownerWorked: true });

    // Dokumentierte Zielwerte: naiv ca. 80 €, optimiert ca. 110 €.
    expect(naiveRes.profit).toBeGreaterThan(65);
    expect(naiveRes.profit).toBeLessThan(90);
    expect(optRes.profit).toBeGreaterThan(105);
    expect(optRes.profit - naiveRes.profit).toBeGreaterThan(25);
  });

  it('Laden schlägt Kramstand deutlich', () => {
    const start = openShop({ ...createInitialState(T0), cash: 5000 }, 'cart', 'markt');
    const cart = optimizeShop(start, start.shops[0].id);
    const cartRes = simulateShopDay(cart, cart.shops[0], { ownerWorked: true });

    const ladenState = openShop({ ...createInitialState(T0), cash: 5000, xp: 300 }, 'shop', 'altstadt');
    const laden = optimizeShop(ladenState, ladenState.shops[0].id);
    const ladenRes = simulateShopDay(laden, laden.shops[0], { ownerWorked: true });

    expect(ladenRes.profit).toBeGreaterThan(cartRes.profit * 1.5);
  });

  it('jeder Standort lohnt sich mit der richtigen Betriebsgröße', () => {
    const cartIds = ['markt', 'gewerbehof', 'wohnviertel', 'parkwiese'];
    for (const loc of LOCATIONS) {
      const base = { ...createInitialState(T0), cash: 5000, xp: 300 };
      const useCart = cartIds.includes(loc.id);
      const s = openShop(base, useCart ? 'cart' : 'shop', loc.id);
      const opt = optimizeShop(s, s.shops[0].id);
      const res = simulateShopDay(opt, opt.shops[0], { ownerWorked: true });
      const plain = simulateShopDay(s, s.shops[0], { ownerWorked: true });
      const naiveState = {
        ...s,
        shops: [
          {
            ...s.shops[0],
            prices: { coffee: referencePrice(getProduct('coffee'), loc), pastry: referencePrice(getProduct('pastry'), loc) },
          },
        ],
      };
      const naive = simulateShopDay(naiveState, naiveState.shops[0], { ownerWorked: true });
      expect(plain.profit, `Startpreise ${loc.name}`).toBeGreaterThan(20);
      expect(res.profit, `optimiert ${loc.name}`).toBeGreaterThanOrEqual(plain.profit);
      expect(res.profit, `optimiert vs. naiv ${loc.name}`).toBeGreaterThan(naive.profit);
      expect(res.profit, `Gewinn ${loc.name}`).toBeGreaterThan(0);
    }
  });

  it('Personal lohnt sich für einen Laden', () => {
    const s0 = { ...createInitialState(T0), cash: 5000, xp: 300 };
    const shopState = openShop(s0, 'shop', 'altstadt');
    const opt = optimizeShop(shopState, shopState.shops[0].id);
    const noStaff = simulateShopDay(opt, opt.shops[0], { ownerWorked: false }).profit;
    const hired = hireStaff(opt, opt.shops[0].id, 1);
    const withStaff = simulateShopDay(hired, hired.shops[0], { ownerWorked: false }).profit;
    expect(withStaff).toBeGreaterThan(noStaff + 20);
    expect(withStaff).toBeGreaterThan(200);
  });

  it('Mitarbeiter lohnen sich, wenn der Laden ausgelastet ist', () => {
    const s0 = { ...createInitialState(T0), cash: 5000, xp: 300 };
    const shopState = openShop(s0, 'shop', 'einkaufsmeile');
    let s = optimizeShop(shopState, shopState.shops[0].id);
    const results: number[] = [];
    for (let i = 0; i < 3; i++) {
      const shop = s.shops[0];
      results.push(simulateShopDay(s, shop, { ownerWorked: false }).profit);
      const hired = hireStaff({ ...s, cash: 5000 }, shop.id, 1);
      s = hired;
    }
    results.push(simulateShopDay(s, s.shops[0], { ownerWorked: false }).profit);
    // Jede weitere Aushilfe erhöht den Gewinn (bis zur Belegschaftsgrenze).
    for (let i = 1; i < results.length; i++) {
      expect(results[i]).toBeGreaterThan(results[i - 1]);
    }
  });

  it('der Umbau zum Laden zahlt sich innerhalb von 12 Tagen aus', () => {
    const s0 = { ...createInitialState(T0), cash: 5000, xp: 300 };
    const cartOpen = openShop({ ...createInitialState(T0), cash: 5000 }, 'cart', 'campus');
    const cart = optimizeShop(cartOpen, cartOpen.shops[0].id);
    const cartProfit = simulateShopDay(cart, cart.shops[0], { ownerWorked: true }).profit;
    let s = { ...s0, cash: 5000 };
    s = openShop(s, 'cart', 'campus');
    s = optimizeShop(s, s.shops[0].id);
    s = upgradeShopToLaden(s, s.shops[0].id);
    s = optimizeShop(s, s.shops[0].id);
    const ladenProfit = simulateShopDay(s, s.shops[0], { ownerWorked: true }).profit;
    const extra = ladenProfit - cartProfit;
    expect(extra).toBeGreaterThan(60);
    const paybackDays = SHOP_TYPES.cart.upgradeCost / extra;
    expect(paybackDays).toBeLessThan(12);
  });
});

describe('Balance: 30-Tage-Simulation', () => {
  it('ein sinnvoller Spieler kommt in 30 Tagen vom Kramstand zum zweiten Laden', () => {
    const { state, log } = simulateStrategy(30);
    // Bericht für die Design-Doku ausgeben.
    console.log('\n=== 30-Tage-Balancebericht ===\n' + log.join('\n'));

    expect(state.day).toBe(31);
    expect(state.shops.length).toBeGreaterThanOrEqual(2);
    expect(levelFromXp(state.xp)).toBeGreaterThanOrEqual(5);
    expect(state.cash).toBeGreaterThan(3000);
    expect(state.totalProfit).toBeGreaterThan(5000);
    // Kein Totalverlust zwischendurch: Der Kontostand darf nicht dauerhaft negativ sein.
    const minCash = Math.min(...state.history.map((h) => h.cashAfter), state.cash);
    expect(minCash).toBeGreaterThan(-500);
  });

  it('lässt sich allein durch Freelancing nicht aus dem Nichts pushen', () => {
    // Ohne Betrieb wächst der Kontostand nur linear: 66 €/Tag.
    let s = createInitialState(T0);
    for (let d = 0; d < 10; d++) {
      for (let i = 0; i < 6; i++) s = doJob(s, 'helper');
      s = endDay(s, T0 + d * DAY_MS).state;
    }
    expect(s.cash).toBe(START_CASH + 10 * 66);
    expect(s.shops).toHaveLength(0);
    expect(levelFromXp(s.xp)).toBeGreaterThanOrEqual(3);
  });

  it('schließt einen Verlustladen notfalls rechtzeitig', () => {
    let s = openShop({ ...createInitialState(T0), cash: 1000 }, 'cart', 'gewerbehof');
    s = { ...s, shops: [{ ...s.shops[0], prices: {} , ownerWorks: false }] };
    s = closeShop(s, s.shops[0].id);
    expect(s.shops).toHaveLength(0);
    s = { ...s, cash: round2(s.cash) };
    expect(s.cash).toBe(680);
  });
});
