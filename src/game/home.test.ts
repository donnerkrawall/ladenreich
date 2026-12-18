import { describe, expect, it } from 'vitest';
import { APARTMENT, COMPANY_WORK, STAT_MAX, STAT_STEP } from './data';
import {
  apartmentSlots,
  apartmentUpgradeCost,
  createInitialState,
  decorUpgradeCost,
  endDay,
  fireApartmentStaff,
  hireApartmentStaff,
  hireStaff,
  openShop,
  previewShopToday,
  shopAppeal,
  shopCapacity,
  trainStat,
  upgradeApartment,
  upgradeCostFor,
  workInCompany,
} from './engine';
import { normalizeState } from './save';
import type { GameState } from './types';

const NOW = 1_700_000_000_000;

function withCart(cash = 2000): GameState {
  return openShop({ ...createInitialState(NOW), cash }, 'cart', 'markt');
}

describe('Runde 9: Fähigkeiten trainieren', () => {
  it('startet mit Fähigkeiten 1, leerem Training und Appartement-Stufe 1', () => {
    const s = createInitialState(NOW);
    expect(s.stats).toEqual({ sales: 1, craft: 1, logistics: 1, finance: 1 });
    expect(s.training).toEqual({ sales: 0, craft: 0, logistics: 0, finance: 0 });
    expect(s.apartment).toEqual({ level: 1, staff: [] });
    expect(s.companyShifts).toBe(0);
    expect(s.lastWork).toBeNull();
  });

  it('steigt bei genug Trainingspunkten auf und überträgt den Rest', () => {
    const base = createInitialState(NOW);
    const first = trainStat(base, 'sales', 4);
    expect(first.state.stats.sales).toBe(1);
    expect(first.state.training.sales).toBe(4);
    expect(first.gain).toBeNull();
    const second = trainStat(first.state, 'sales', 4);
    expect(second.state.stats.sales).toBe(2);
    expect(second.state.training.sales).toBe(2);
    expect(second.gain).toEqual({ stat: 'sales', from: 1, to: 2 });
  });

  it('ist bei Stufe 10 gedeckelt', () => {
    const base: GameState = { ...createInitialState(NOW), stats: { sales: STAT_MAX, craft: 1, logistics: 1, finance: 1 } };
    const res = trainStat(base, 'sales', 50);
    expect(res.state.stats.sales).toBe(STAT_MAX);
    expect(res.state.training.sales).toBe(0);
    expect(res.gain).toBeNull();
  });
});

describe('Runde 9: Eigene Arbeit im Unternehmen', () => {
  it('braucht einen eigenen Betrieb', () => {
    expect(() => workInCompany(createInitialState(NOW), NOW)).toThrow('eigenen Betrieb');
  });

  it('kostet 1 Fokus, gibt XP und trainiert Verkauf und Logistik', () => {
    let s = withCart();
    const before = s.cash;
    const xpBefore = s.xp;
    s = workInCompany(s, NOW);
    expect(s.focus).toBe(3);
    expect(s.xp).toBe(xpBefore + COMPANY_WORK.xp);
    expect(s.training.sales).toBe(2);
    expect(s.training.logistics).toBe(2);
    expect(s.companyShifts).toBe(1);
    expect(s.cash).toBe(before);
    expect(s.lastWork?.xp).toBe(COMPANY_WORK.xp);

    // Dritte Schicht: 6 Trainingspunkte → Verkauf und Logistik steigen auf 2.
    s = workInCompany(s, NOW);
    s = workInCompany(s, NOW);
    expect(s.stats.sales).toBe(2);
    expect(s.stats.logistics).toBe(2);
    expect(s.lastWork?.statGains.map((g) => g.stat).sort()).toEqual(['logistics', 'sales']);
    expect(s.focus).toBe(1);
  });

  it('geht nicht ohne Fokus', () => {
    const s: GameState = { ...withCart(), focus: 0 };
    expect(() => workInCompany(s, NOW)).toThrow('Kein Fokus');
  });
});

describe('Runde 9: Appartement und Personal', () => {
  it('baut das Appartement in drei Stufen aus und schafft mehr Plätze', () => {
    expect(apartmentSlots(1)).toBe(2);
    expect(apartmentSlots(3)).toBe(4);
    expect(apartmentUpgradeCost(1)).toBe(APARTMENT.upgradeCosts[0]);
    expect(apartmentUpgradeCost(3)).toBeNull();

    let s: GameState = { ...createInitialState(NOW), cash: 2000 };
    s = upgradeApartment(s);
    expect(s.apartment.level).toBe(2);
    expect(s.cash).toBe(2000 - APARTMENT.upgradeCosts[0]);
    s = upgradeApartment(s);
    expect(s.apartment.level).toBe(3);
    expect(s.cash).toBe(2000 - APARTMENT.upgradeCosts[0] - APARTMENT.upgradeCosts[1]);
    expect(() => upgradeApartment(s)).toThrow('höchsten Stufe');
    expect(() => upgradeApartment({ ...createInitialState(NOW), cash: 10 })).toThrow('Nicht genug Geld');
  });

  it('stellt Personal ein, begrenzt auf freie Plätze und entlässt wieder', () => {
    let s: GameState = { ...createInitialState(NOW), cash: 1000 };
    s = hireApartmentStaff(s, 'sales', 2);
    expect(s.apartment.staff).toHaveLength(1);
    expect(s.apartment.staff[0].stat).toBe('sales');
    expect(s.apartment.staff[0].tier).toBe(2);
    expect(s.cash).toBe(1000 - 140);
    s = hireApartmentStaff(s, 'finance', 1);
    expect(s.apartment.staff).toHaveLength(2);
    // Stufe 1 hat 2 Plätze.
    expect(() => hireApartmentStaff(s, 'craft', 1)).toThrow('Plätze');
    const memberId = s.apartment.staff[0].id;
    s = fireApartmentStaff(s, memberId);
    expect(s.apartment.staff).toHaveLength(1);
    expect(() => fireApartmentStaff(s, memberId)).toThrow('nicht gefunden');
    expect(() => hireApartmentStaff({ ...createInitialState(NOW), cash: 10 }, 'sales', 1)).toThrow('Nicht genug Geld');
  });

  it('zahlt Lohn, trainiert jeden Tag und steigert Fähigkeiten am Tagesende', () => {
    let s: GameState = { ...createInitialState(NOW), cash: 2000 };
    s = openShop(s, 'cart', 'markt');
    s = hireApartmentStaff(s, 'sales', 2); // 26 €/Tag, +2 Training/Tag
    const cashBefore = s.cash;
    const first = endDay(s, NOW);
    expect(first.report.apartmentWages).toBe(26);
    expect(first.state.training.sales).toBe(2);
    expect(first.state.cash).toBeCloseTo(cashBefore + first.report.totalProfit, 2);
    expect(first.report.statGains).toEqual([]);

    let current = first.state;
    let gains: { stat: string; from: number; to: number }[] = [];
    for (let i = 0; i < 2; i++) {
      const res = endDay(current, NOW);
      current = res.state;
      gains = gains.concat(res.report.statGains ?? []);
    }
    expect(current.stats.sales).toBe(2);
    expect(current.training.sales).toBe(0);
    expect(gains).toContainEqual({ stat: 'sales', from: 1, to: 2 });
    expect(STAT_STEP).toBe(6);
    expect(current.stats.sales).toBeLessThanOrEqual(STAT_MAX);
  });
});

describe('Runde 9: Fähigkeiten wirken im Betrieb', () => {
  it('Verkauf erhöht Nachfrage und Zufriedenheit', () => {
    const base = withCart(5000);
    const shop = base.shops[0];
    const low = previewShopToday(base, shop);
    const high = previewShopToday({ ...base, stats: { ...base.stats, sales: 6 } }, shop);
    expect(high.demand).toBeGreaterThan(low.demand);
    expect(shopAppeal(shop, true, 6)).toBeGreaterThan(shopAppeal(shop, true, 1));
  });

  it('Logistik erhöht die Kapazität', () => {
    const base = withCart(5000);
    const shop = base.shops[0];
    expect(shopCapacity(shop, base.tools, true, 6)).toBeCloseTo(shopCapacity(shop, base.tools, true, 1) * 1.1, 0);
    const low = previewShopToday(base, shop);
    const high = previewShopToday({ ...base, stats: { ...base.stats, logistics: 6 } }, shop);
    expect(high.capacity).toBeGreaterThan(low.capacity);
  });

  it('Handwerk senkt Kosten für Aufmachung und Umbau', () => {
    const base = withCart(5000);
    const shop = base.shops[0];
    expect(decorUpgradeCost(shop, base.tools, false, 6)).toBeCloseTo(35 * 0.9, 2);
    expect(upgradeCostFor({ ...base, stats: { ...base.stats, craft: 6 } }, shop)).toBeCloseTo(1150 * 0.9, 2);
  });

  it('Finanzen senkt Miete, Löhne und Unterhalt', () => {
    let base = withCart(5000);
    base = hireStaff(base, base.shops[0].id, 1);
    const shop = base.shops[0];
    const low = previewShopToday(base, shop);
    const high = previewShopToday({ ...base, stats: { ...base.stats, finance: 6 } }, shop);
    expect(low.rent).toBe(25);
    expect(high.rent).toBeCloseTo(25 * 0.9, 2);
    expect(high.wages).toBeCloseTo(low.wages * 0.9, 2);
    expect(high.profit).toBeGreaterThan(low.profit);
  });
});

describe('Runde 9: Alte Spielstände', () => {
  it('bekommen Standardwerte für Fähigkeiten, Training und Appartement', () => {
    const raw = JSON.parse(JSON.stringify(createInitialState(NOW)));
    delete raw.stats;
    delete raw.training;
    delete raw.apartment;
    delete raw.companyShifts;
    delete raw.lastWork;
    const back = normalizeState(raw, NOW);
    expect(back?.stats).toEqual({ sales: 1, craft: 1, logistics: 1, finance: 1 });
    expect(back?.training).toEqual({ sales: 0, craft: 0, logistics: 0, finance: 0 });
    expect(back?.apartment).toEqual({ level: 1, staff: [] });
    expect(back?.companyShifts).toBe(0);
    expect(back?.lastWork).toBeNull();
  });

  it('begrenzt kaputte Werte und wirft ungültiges Personal weg', () => {
    const raw = JSON.parse(JSON.stringify(createInitialState(NOW)));
    raw.stats = { sales: 99, craft: -5, logistics: 3.4, finance: 'x' };
    raw.training = { sales: 99, craft: 2, logistics: 0, finance: 0 };
    raw.apartment = {
      level: 7,
      staff: [
        { id: 'a', name: 'Lina', stat: 'sales', tier: 2 },
        { id: 'b', name: 'Tom', stat: 'unbekannt', tier: 1 },
        { id: 'c', name: 'Mia', stat: 'craft', tier: 9 },
      ],
    };
    const back = normalizeState(raw, NOW)!;
    expect(back.stats).toEqual({ sales: 10, craft: 1, logistics: 3, finance: 1 });
    expect(back.training.sales).toBe(0);
    expect(back.apartment.level).toBe(3);
    expect(back.apartment.staff).toHaveLength(1);
    expect(back.apartment.staff[0].name).toBe('Lina');
  });
});
