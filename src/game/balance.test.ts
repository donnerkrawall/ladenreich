import { describe, expect, it } from 'vitest';
import { DAY_MS, FOCUS_MAX, SHOP_TYPES } from './data';
import {
  createInitialState,
  doJob,
  endDay,
  getLocation,
  getProduct,
  goalOptions,
  hireStaff,
  jobBoardForDay,
  levelFromXp,
  openShop,
  setDailyGoal,
  simulateShopDay,
  suggestedPrice,
  upgradeCostFor,
  upgradeDecor,
  upgradeShopToLaden,
} from './engine';
import type { GameState, Shop } from './types';

const NOW = 1_700_000_000_000;

function cartAt(locId: string, mode: 'tip' | 'ref' = 'tip'): { state: GameState; shop: Shop } {
  const state = openShop({ ...createInitialState(NOW), cash: 5000 }, 'cart', locId);
  const shop = state.shops[0];
  if (mode === 'ref') {
    const loc = getLocation(locId);
    const prices: Record<string, number> = {};
    for (const id of Object.keys(shop.prices)) {
      prices[id] = Math.round(getProduct(id).basePrice * loc.priceIndex * 100) / 100;
    }
    return { state, shop: { ...shop, prices } };
  }
  return { state, shop };
}

function shopAt(locId: string): { state: GameState; shop: Shop } {
  const state = openShop({ ...createInitialState(NOW), cash: 9000, xp: 200 }, 'shop', locId);
  return { state, shop: state.shops[0] };
}

describe('Balance: Freelancing bleibt Nebenverdienst', () => {
  it('vier sichere Aufträge bringen 40 € am Tag', () => {
    let s = createInitialState(NOW);
    const job = jobBoardForDay(1)[0];
    for (let i = 0; i < FOCUS_MAX; i++) s = doJob(s, job.id, 'safe', NOW);
    expect(s.cash).toBe(340);
    expect(s.focus).toBe(0);
  });

  it('riskanter Auftrag hat einen Erwartungswert von 15,60 €', () => {
    const job = jobBoardForDay(1)[0];
    const ev = job.chance * job.riskyPay + (1 - job.chance) * job.riskyFailPay;
    expect(ev).toBeCloseTo(15.6, 5);
  });

  it('maximal 4 Aufträge pro Tag (2 pro Stunde) bleiben unter einem gut geführten Kramstand', () => {
    const riskyEvPerDay = 4 * 15.6;
    const { state, shop } = cartAt('markt');
    const cartProfit = simulateShopDay(state, shop, { ownerWorked: true }).profit;
    expect(riskyEvPerDay).toBeLessThan(cartProfit);
    expect(riskyEvPerDay).toBeLessThan(70);
  });

  it('eine eigene Schicht im Laden ist mehr wert als ein vierter Auftrag', () => {
    const { state, shop } = cartAt('markt');
    const ownerProfit = simulateShopDay(state, shop, { ownerWorked: true }).profit;
    const unstaffedProfit = simulateShopDay(state, shop, { ownerWorked: false }).profit;
    const threeJobsPlusShift = 30 + ownerProfit;
    const fourJobsPlusUnstaffed = 40 + unstaffedProfit;
    expect(threeJobsPlusShift).toBeGreaterThan(fourJobsPlusUnstaffed);
  });
});

describe('Balance: Preise und Standorte', () => {
  it('Tipp-Preise bringen am Wochenmarkt deutlich mehr als Referenzpreise', () => {
    const tip = cartAt('markt', 'tip');
    const ref = cartAt('markt', 'ref');
    const tipProfit = simulateShopDay(tip.state, tip.shop, { ownerWorked: true }).profit;
    const refProfit = simulateShopDay(ref.state, ref.shop, { ownerWorked: true }).profit;
    expect(tipProfit).toBeCloseTo(111.64, 1);
    expect(refProfit).toBeCloseTo(77.79, 1);
    expect(tipProfit / refProfit).toBeGreaterThan(1.35);
  });

  it('der Standort entscheidet: Wochenmarkt ist gut, Einkaufsmeile ist für einen Kramstand zu teuer', () => {
    const markt = cartAt('markt');
    const park = cartAt('parkwiese');
    const meile = cartAt('einkaufsmeile');
    const marktProfit = simulateShopDay(markt.state, markt.shop, { ownerWorked: true }).profit;
    const parkProfit = simulateShopDay(park.state, park.shop, { ownerWorked: true }).profit;
    const meileProfit = simulateShopDay(meile.state, meile.shop, { ownerWorked: true }).profit;
    expect(marktProfit).toBeGreaterThan(100);
    expect(parkProfit).toBeGreaterThan(80);
    expect(meileProfit).toBeLessThan(0);
  });

  it('Tipp-Preis liegt bei Referenzpreis plus halbem Einkaufspreis', () => {
    const loc = getLocation('altstadt');
    const coffee = getProduct('coffee');
    const expected = Math.round((coffee.basePrice * loc.priceIndex + coffee.cost / 2) * 20) / 20;
    expect(suggestedPrice(coffee, loc)).toBe(expected);
  });
});

describe('Balance: Laden und Umbau', () => {
  it('ein Laden in der Altstadt bringt rund 308 € am Tag', () => {
    const { state, shop } = shopAt('altstadt');
    const res = simulateShopDay(state, shop, { ownerWorked: true });
    expect(res.profit).toBeCloseTo(308.27, 1);
    expect(res.capacity).toBe(121);
  });

  it('eine Aushilfe bringt im Laden mehr als sie kostet', () => {
    const { state, shop } = shopAt('altstadt');
    const owner = simulateShopDay(state, shop, { ownerWorked: true }).profit;
    const withStaff = hireStaff(state, shop.id, 1);
    const staffRes = simulateShopDay(withStaff, withStaff.shops[0], { ownerWorked: false });
    expect(staffRes.profit).toBeGreaterThan(owner - 60);
    expect(staffRes.profit).toBeCloseTo(282.47, 1);
  });

  it('Aufmachung Stufe 2 verbessert den Laden sichtbar', () => {
    const { state, shop } = shopAt('altstadt');
    const base = simulateShopDay(state, shop, { ownerWorked: true });
    const decoState = upgradeDecor(upgradeDecor(state, shop.id), shop.id);
    const deco = simulateShopDay(decoState, decoState.shops[0], { ownerWorked: true });
    expect(deco.profit).toBeGreaterThan(base.profit);
    expect(deco.satisfaction).toBeGreaterThan(base.satisfaction);
  });

  it('der Umbau zum Laden bezahlt sich in unter 8 Tagen', () => {
    const cart = cartAt('markt');
    const cartProfit = simulateShopDay(cart.state, cart.shop, { ownerWorked: true }).profit;
    const shop = shopAt('altstadt');
    const shopProfit = simulateShopDay(shop.state, shop.shop, { ownerWorked: true }).profit;
    const payback = SHOP_TYPES.cart.upgradeCost / (shopProfit - cartProfit);
    expect(payback).toBeGreaterThan(4);
    expect(payback).toBeLessThan(8);
  });

  it('Werkzeuge geben keinen direkten Umsatzbonus', () => {
    const { state, shop } = shopAt('altstadt');
    const base = simulateShopDay(state, shop, { ownerWorked: true });
    for (const id of ['sales', 'finance'] as const) {
      const withTool = { ...state, tools: { ...state.tools, [id]: true } };
      expect(simulateShopDay(withTool, shop, { ownerWorked: true }).revenue).toBe(base.revenue);
    }
    const craft = { ...state, tools: { ...state.tools, craft: true } };
    expect(simulateShopDay(craft, shop, { ownerWorked: true }).revenue).toBe(base.revenue);
    const cart = cartAt('markt');
    const craftCart = { ...cart.state, tools: { ...cart.state.tools, craft: true } };
    expect(upgradeCostFor(craftCart, cart.shop)).toBeLessThan(upgradeCostFor(cart.state, cart.shop));
  });
});

describe('Balance: Fortschritt in 30 Tagen', () => {
  it('Tag 1: Kramstand, Level 3 und erstes Werkzeug sind erreichbar', () => {
    let s = createInitialState(NOW);
    const job = jobBoardForDay(1)[0];
    for (let i = 0; i < FOCUS_MAX; i++) s = doJob(s, job.id, 'risky', NOW, () => 0.1);
    expect(s.cash).toBe(396);
    s = openShop(s, 'cart', 'markt');
    s = setDailyGoal(s, goalOptions(s)[0]);
    const { state: next, report } = endDay(s, NOW);
    expect(report.goalMet).toBe(true);
    expect(levelFromXp(next.xp)).toBeGreaterThanOrEqual(3);
    expect(next.skillPoints).toBeGreaterThanOrEqual(2);
  });

  it('30-Tage-Simulation mit 4 sicheren Aufträgen pro Tag', () => {
    let s = createInitialState(NOW);
    let firstCartDay = 0;
    let firstShopDay = 0;
    let secondShopDay = 0;
    let level5Day = 0;

    for (let day = 1; day <= 30; day++) {
      const now = NOW + (day - 1) * DAY_MS;
      for (let i = 0; i < 4; i++) {
        if (s.focus < 1) break;
        s = doJob(s, jobBoardForDay(s.day)[0].id, 'safe', now);
      }
      if (s.shops.length === 0 && s.cash >= SHOP_TYPES.cart.setupCost) {
        s = openShop(s, 'cart', 'markt');
        firstCartDay = day;
      }
      if (s.shops.length > 0) {
        const shop = s.shops[0];
        if (shop.type === 'cart' && levelFromXp(s.xp) >= 3 && s.cash >= upgradeCostFor(s, shop)) {
          s = upgradeShopToLaden(s, shop.id);
          firstShopDay = day;
        }
        if (levelFromXp(s.xp) >= 5 && level5Day === 0) level5Day = day;
        if (s.shops.length === 1 && levelFromXp(s.xp) >= 5 && s.cash >= SHOP_TYPES.shop.setupCost) {
          s = openShop(s, 'shop', 'altstadt');
          secondShopDay = day;
        }
      }
      s = setDailyGoal(s, goalOptions(s)[0]);
      s = endDay(s, now).state;
    }

    expect(firstCartDay).toBe(1);
    expect(level5Day).toBeLessThanOrEqual(6);
    expect(firstShopDay).toBeGreaterThanOrEqual(8);
    expect(firstShopDay).toBeLessThanOrEqual(14);
    expect(secondShopDay).toBeGreaterThanOrEqual(18);
    expect(secondShopDay).toBeLessThanOrEqual(26);
    expect(s.shops).toHaveLength(2);
    expect(s.cash).toBeGreaterThan(2000);
    expect(levelFromXp(s.xp)).toBeGreaterThanOrEqual(10);
  });
});
