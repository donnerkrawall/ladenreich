import { describe, expect, it } from 'vitest';
import { DAY_MS, ENERGY_PER_DAY, MAX_OFFLINE_DAYS, PRODUCTS, SHOP_TYPES, STAFF_TIERS, START_CASH } from './data';
import {
  addXp,
  advanceOffline,
  closeShop,
  createInitialState,
  decorUpgradeCost,
  doJob,
  downgradeDecor,
  effectiveVisitors,
  endDay,
  fireStaff,
  formatMoney,
  getLocation,
  getProduct,
  hireStaff,
  jobPay,
  jobViews,
  levelFromXp,
  maxShopsForLevel,
  nextStepHint,
  openShop,
  previewShopToday,
  referencePrice,
  setOwnerWorks,
  setPrice,
  simulateShopDay,
  slotsForShop,
  suggestedPrice,
  upgradeDecor,
  upgradeShopToLaden,
  upgradeSkill,
  xpProgress,
  xpThresholdForLevel,
} from './engine';
import type { GameState } from './types';
import { clearSave, loadGame, normalizeState, saveState, SAVE_KEY, type StorageLike } from './save';

const T0 = 1_700_000_000_000;

function fresh(): GameState {
  return createInitialState(T0);
}

function rich(cash = 1000): GameState {
  return { ...fresh(), cash };
}

function withLevel(state: GameState, level: number): GameState {
  return { ...state, xp: xpThresholdForLevel(level), skillPoints: level - 1 };
}

function memStorage(): StorageLike & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

describe('Level und XP', () => {
  it('startet auf Level 1 mit 0 XP', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(89)).toBe(1);
    expect(levelFromXp(90)).toBe(2);
    expect(levelFromXp(230)).toBe(3);
    expect(levelFromXp(660)).toBe(5);
    expect(xpThresholdForLevel(1)).toBe(0);
    expect(xpThresholdForLevel(2)).toBe(90);
  });

  it('wächst über die Tabelle hinaus weiter', () => {
    const lvl30 = xpThresholdForLevel(30);
    const lvl31 = xpThresholdForLevel(31);
    expect(lvl31).toBeGreaterThan(lvl30);
    expect(levelFromXp(lvl30)).toBe(30);
  });

  it('gibt pro Levelaufstieg genau einen Skillpunkt', () => {
    const s = addXp(fresh(), 90);
    expect(s.skillPoints).toBe(1);
    expect(s.xpToday).toBe(90);
    const s2 = addXp(s, 140);
    expect(s2.skillPoints).toBe(2); // Level 3 nach 230 XP: ein Punkt pro Aufstieg
  });

  it('zeigt Fortschritt zwischen zwei Leveln', () => {
    const p = xpProgress(45);
    expect(p.level).toBe(1);
    expect(p.current).toBe(45);
    expect(p.needed).toBe(90);
    expect(p.percent).toBe(50);
  });

  it('erlaubt mehr Betriebe ab Level 5 und 8', () => {
    expect(maxShopsForLevel(1)).toBe(1);
    expect(maxShopsForLevel(4)).toBe(1);
    expect(maxShopsForLevel(5)).toBe(2);
    expect(maxShopsForLevel(7)).toBe(2);
    expect(maxShopsForLevel(8)).toBe(3);
  });
});

describe('Aufträge (Freelancing)', () => {
  it('Aushilfe bringt Geld, XP und kostet Energie', () => {
    const s = doJob(fresh(), 'helper');
    expect(s.cash).toBe(START_CASH + 11);
    expect(s.energy).toBe(ENERGY_PER_DAY - 1);
    expect(s.xp).toBe(10);
    expect(s.jobsDone).toBe(1);
    expect(s.jobIncomeToday).toBe(11);
  });

  it('sperrt Aufträge ohne Voraussetzung', () => {
    const views = jobViews(fresh());
    expect(views.find((v) => v.job.id === 'helper')?.locked).toBe(false);
    expect(views.find((v) => v.job.id === 'courier')?.locked).toBe(true);
    expect(views.find((v) => v.job.id === 'bake')?.locked).toBe(true);
    expect(() => doJob(fresh(), 'courier')).toThrow(/Level 2/);
    expect(() => doJob(fresh(), 'bake')).toThrow();
  });

  it('schaltet Aufträge über Level und Skills frei', () => {
    const s = withLevel(fresh(), 2);
    expect(jobViews(s).find((v) => v.job.id === 'courier')?.locked).toBe(false);
    const s2 = { ...s, skills: { ...s.skills, craft: 1 } };
    expect(jobViews(s2).find((v) => v.job.id === 'bake')?.locked).toBe(false);
  });

  it('erhöht die Bezahlung mit dem passenden Skill', () => {
    const job = { ...jobViews(fresh()).find((v) => v.job.id === 'helper')!.job };
    expect(jobPay(fresh(), job)).toBe(11);
    const s = { ...fresh(), skills: { ...fresh().skills, logistics: 3 } };
    const courier = jobViews(s).find((v) => v.job.id === 'courier')!;
    expect(jobPay(s, courier.job)).toBe(31);
  });

  it('verweigert Aufträge ohne Energie', () => {
    const s = { ...fresh(), energy: 0 };
    expect(() => doJob(s, 'helper')).toThrow(/Energie/);
  });
});

describe('Betrieb eröffnen und verwalten', () => {
  it('zieht die Einrichtungskosten ab und legt Startpreise an', () => {
    const s = openShop(rich(), 'cart', 'markt');
    expect(s.cash).toBe(1000 - SHOP_TYPES.cart.setupCost);
    expect(s.shops).toHaveLength(1);
    const shop = s.shops[0];
    const loc = getLocation('markt');
    expect(shop.prices['coffee']).toBe(suggestedPrice(getProduct('coffee'), loc));
    expect(shop.prices['pastry']).toBe(suggestedPrice(getProduct('pastry'), loc));
    expect(Object.keys(shop.prices)).toHaveLength(2);
    expect(shop.ownerWorks).toBe(true);
  });

  it('prüft Geld, Standort, Level und maximale Betriebszahl', () => {
    expect(() => openShop(fresh(), 'shop', 'markt')).toThrow(/level 3/i);
    expect(() => openShop({ ...fresh(), cash: 100 }, 'cart', 'markt')).toThrow(/Nicht genug Geld/);
    const s1 = openShop(rich(), 'cart', 'markt');
    expect(() => openShop({ ...s1, cash: 1000 }, 'cart', 'markt')).toThrow(/Standort/);
    expect(() => openShop({ ...s1, cash: 1000 }, 'cart', 'campus')).toThrow(/maximale Zahl/);
    const s5 = withLevel({ ...fresh(), cash: 5000 }, 5);
    const a = openShop(s5, 'shop', 'markt');
    const b = openShop(a, 'shop', 'campus');
    expect(b.shops).toHaveLength(2);
  });

  it('baut einen Kramstand zum Laden aus', () => {
    const s = openShop(withLevel({ ...fresh(), cash: 3000 }, 3), 'cart', 'markt');
    const up = upgradeShopToLaden(s, s.shops[0].id);
    expect(up.shops[0].type).toBe('shop');
    expect(up.cash).toBe(s.cash - SHOP_TYPES.cart.upgradeCost);
    expect(() => upgradeShopToLaden(up, s.shops[0].id)).toThrow(/bereits ein Laden/);
    const low = openShop(rich(), 'cart', 'markt');
    expect(() => upgradeShopToLaden(low, low.shops[0].id)).toThrow(/level 3/i);
  });

  it('schließt einen Betrieb', () => {
    const s = openShop(rich(), 'cart', 'markt');
    const closed = closeShop(s, s.shops[0].id);
    expect(closed.shops).toHaveLength(0);
  });

  it('verwaltet Preise und Regalplätze', () => {
    const s = openShop(rich(), 'cart', 'markt');
    const id = s.shops[0].id;
    // Ein Kramstand hat 2 Regalplätze, beide sind am Start belegt.
    expect(() => setPrice(s, id, 'sandwich', 5)).toThrow(/Regalplätze/);
    const freed = setPrice(s, id, 'pastry', null);
    const withSandwich = setPrice(freed, id, 'sandwich', 5);
    expect(withSandwich.shops[0].prices['sandwich']).toBe(5);
    expect(withSandwich.shops[0].prices['pastry']).toBeUndefined();
    expect(() => setPrice(withSandwich, id, 'lemonade', 3)).toThrow(/Regalplätze/);
    const removed = setPrice(withSandwich, id, 'sandwich', null);
    expect(removed.shops[0].prices['sandwich']).toBeUndefined();
    expect(() => setPrice(s, id, 'coffee', 0)).toThrow();
    expect(() => setPrice(s, id, 'coffee', 5000)).toThrow();
    expect(() => setPrice(s, id, 'gibtsnicht', 3)).toThrow(/Unbekanntes Produkt/);
  });

  it('gibt mit Logistik ab Stufe 2 einen extra Regalplatz', () => {
    const s = openShop(rich(), 'cart', 'markt');
    const shop = s.shops[0];
    expect(slotsForShop(shop, s.skills)).toBe(2);
    expect(slotsForShop(shop, { ...s.skills, logistics: 2 })).toBe(3);
    expect(slotsForShop({ ...shop, type: 'shop' }, { ...s.skills, logistics: 3 })).toBe(5);
  });

  it('hebt und senkt die Aufmachung', () => {
    const s = { ...openShop(rich(), 'cart', 'markt'), cash: 500 };
    const id = s.shops[0].id;
    const up1 = upgradeDecor(s, id);
    expect(up1.shops[0].decor).toBe(1);
    expect(up1.cash).toBe(500 - SHOP_TYPES.cart.decorCosts[0]);
    expect(decorUpgradeCost(up1.shops[0])).toBe(SHOP_TYPES.cart.decorCosts[1]);
    const down = downgradeDecor(up1, id);
    expect(down.shops[0].decor).toBe(0);
    expect(down.cash).toBe(up1.cash);
    expect(() => downgradeDecor(down, id)).toThrow();
    const poor = openShop({ ...fresh(), cash: 330 }, 'cart', 'markt');
    expect(() => upgradeDecor(poor, poor.shops[0].id)).toThrow(/Nicht genug Geld/);
  });

  it('stellt Personal ein und entlässt es', () => {
    const s = { ...openShop(withLevel({ ...fresh(), cash: 500 }, 1), 'cart', 'markt'), cash: 500 };
    const id = s.shops[0].id;
    const hired = hireStaff(s, id, 1);
    expect(hired.shops[0].staff).toHaveLength(1);
    expect(hired.cash).toBe(500 - STAFF_TIERS[0].hireCost);
    expect(hired.shops[0].staff[0].name.length).toBeGreaterThan(1);
    expect(() => hireStaff(hired, id, 1)).toThrow(/Belegschaft/);
    const fired = fireStaff(hired, id, hired.shops[0].staff[0].id);
    expect(fired.shops[0].staff).toHaveLength(0);
    expect(() => fireStaff(fired, id, 'x')).toThrow();
    expect(() => hireStaff({ ...s, cash: 10 }, id, 3)).toThrow(/Nicht genug Geld/);
  });

  it('gibt für einen Laden bis zu drei Mitarbeiter frei', () => {
    const s = openShop(withLevel({ ...fresh(), cash: 5000 }, 3), 'shop', 'markt');
    const id = s.shops[0].id;
    let cur = hireStaff(s, id, 1);
    cur = hireStaff(cur, id, 1);
    cur = hireStaff(cur, id, 1);
    expect(cur.shops[0].staff).toHaveLength(3);
    expect(() => hireStaff(cur, id, 1)).toThrow(/Belegschaft/);
  });

  it('erhöht Skills mit Skillpunkten', () => {
    const s = { ...fresh(), skillPoints: 1 };
    const up = upgradeSkill(s, 'sales');
    expect(up.skills.sales).toBe(1);
    expect(up.skillPoints).toBe(0);
    expect(() => upgradeSkill(up, 'craft')).toThrow(/Keine Skillpunkte/);
    const maxed = { ...fresh(), skillPoints: 5, skills: { sales: 3, craft: 0, logistics: 0, finance: 0 } };
    expect(() => upgradeSkill(maxed, 'sales')).toThrow(/höchsten Stufe/);
  });
});

describe('Tages-Simulation eines Betriebs', () => {
  function cartState(prices: Record<string, number>, skills?: Partial<GameState['skills']>): GameState {
    const s = openShop(withLevel({ ...fresh(), cash: 1000 }, 3), 'cart', 'markt');
    const shop = s.shops[0];
    return {
      ...s,
      skills: { ...s.skills, ...(skills ?? {}) },
      shops: [{ ...shop, prices }],
    };
  }

  it('macht ohne Sortiment nur Verluste in Höhe der Fixkosten', () => {
    const s = openShop(rich(), 'cart', 'markt');
    const empty = { ...s, shops: [{ ...s.shops[0], prices: {} }] };
    const res = simulateShopDay(empty, empty.shops[0], { ownerWorked: false });
    expect(res.units).toBe(0);
    expect(res.revenue).toBe(0);
    expect(res.profit).toBe(-getLocation('markt').rent);
  });

  it('verkauft nicht mehr als die Kapazität', () => {
    const loc = getLocation('markt');
    const s = cartState({
      coffee: referencePrice(getProduct('coffee'), loc),
      pastry: referencePrice(getProduct('pastry'), loc),
    });
    const res = simulateShopDay(s, s.shops[0], { ownerWorked: true });
    expect(res.units).toBeLessThanOrEqual(res.capacity);
    expect(res.capacity).toBe(Math.round(SHOP_TYPES.cart.baseCapacity * 1.1));
    // Bei günstigen Preisen ist die Nachfrage größer als die Kapazität.
    expect(res.lostUnits).toBeGreaterThan(0);
    expect(res.units).toBeCloseTo(res.capacity, 1);
  });

  it('bestraft unbesetzte Betriebe mit weniger Kapazität', () => {
    const s = cartState({ coffee: 4.2, pastry: 3.05 });
    const unstaffed = simulateShopDay(s, s.shops[0], { ownerWorked: false });
    expect(unstaffed.unstaffed).toBe(true);
    expect(unstaffed.capacity).toBe(Math.round(SHOP_TYPES.cart.baseCapacity * 0.75));
    expect(unstaffed.profit).toBeLessThan(simulateShopDay(s, s.shops[0], { ownerWorked: true }).profit);
  });

  it('der vorgeschlagene Preis bringt mehr Gewinn als der Referenzpreis', () => {
    const loc = getLocation('markt');
    const coffee = getProduct('coffee');
    const pastry = getProduct('pastry');
    const base = cartState({
      coffee: referencePrice(coffee, loc),
      pastry: referencePrice(pastry, loc),
    });
    const optimized = cartState({
      coffee: suggestedPrice(coffee, loc),
      pastry: suggestedPrice(pastry, loc),
    });
    const naive = simulateShopDay(base, base.shops[0], { ownerWorked: true });
    const opt = simulateShopDay(optimized, optimized.shops[0], { ownerWorked: true });
    expect(opt.profit).toBeGreaterThan(naive.profit);
    // Referenzpreis ist zu günstig: Gewinn steigt deutlich.
    expect(opt.profit - naive.profit).toBeGreaterThan(20);
  });

  it('zu hohe Preise senken Nachfrage und Gewinn', () => {
    const s = cartState({ coffee: 4.2, pastry: 3.05 });
    const normal = simulateShopDay(s, s.shops[0], { ownerWorked: true });
    const tooExpensive = { ...s, shops: [{ ...s.shops[0], prices: { coffee: 9, pastry: 8 } }] };
    const res = simulateShopDay(tooExpensive, tooExpensive.shops[0], { ownerWorked: true });
    expect(res.demand).toBeLessThan(normal.demand);
    expect(res.profit).toBeLessThan(normal.profit);
  });

  it('Aufmachung lohnt sich, solange noch Nachfrage fehlt', () => {
    const s = openShop(withLevel({ ...fresh(), cash: 1000 }, 3), 'cart', 'gewerbehof');
    const loc = getLocation('gewerbehof');
    const prices = {
      coffee: suggestedPrice(getProduct('coffee'), loc),
      pastry: suggestedPrice(getProduct('pastry'), loc),
    };
    let prev = simulateShopDay({ ...s, shops: [{ ...s.shops[0], prices }] }, s.shops[0], { ownerWorked: true });
    for (let d = 1; d <= 3; d++) {
      const cur = simulateShopDay(
        { ...s, shops: [{ ...s.shops[0], prices, decor: d }] },
        { ...s.shops[0], prices, decor: d },
        { ownerWorked: true },
      );
      expect(cur.profit).toBeGreaterThan(prev.profit);
      prev = cur;
    }
    // Vierte Stufe gibt es für einen Kramstand nicht.
    expect(SHOP_TYPES.cart.maxDecor).toBe(3);
  });

  it('Personal erhöht Kapazität und Service', () => {
    let s = openShop(withLevel({ ...fresh(), cash: 2000 }, 3), 'shop', 'campus');
    const shopBefore = s.shops[0];
    const before = simulateShopDay(s, shopBefore, { ownerWorked: false });
    s = hireStaff(s, shopBefore.id, 1);
    const after = simulateShopDay(s, s.shops[0], { ownerWorked: false });
    expect(after.capacity).toBeGreaterThan(before.capacity);
    expect(after.unstaffed).toBe(false);
    expect(after.profit).toBeGreaterThan(before.profit + 5);
  });

  it('jeder Skill wirkt wie beschrieben', () => {
    const loc = getLocation('altstadt');
    const prices = {
      coffee: suggestedPrice(getProduct('coffee'), loc),
      pastry: suggestedPrice(getProduct('pastry'), loc),
      sandwich: suggestedPrice(getProduct('sandwich'), loc),
      lemonade: suggestedPrice(getProduct('lemonade'), loc),
    };
    let base = openShop(withLevel({ ...fresh(), cash: 2000 }, 3), 'cart', 'altstadt');
    base = { ...base, shops: [{ ...base.shops[0], prices, ownerWorks: false }] };
    const sim = (state: GameState) => simulateShopDay(state, state.shops[0], { ownerWorked: false });
    const plain = sim(base);

    const sales = { ...base, skills: { ...base.skills, sales: 3 } };
    expect(sim(sales).demand).toBeGreaterThan(plain.demand);

    const craft = { ...base, skills: { ...base.skills, craft: 3 } };
    expect(sim(craft).cogs).toBeLessThan(plain.cogs);

    const logistics = { ...base, skills: { ...base.skills, logistics: 3 } };
    expect(sim(logistics).capacity).toBeGreaterThan(plain.capacity);

    const finance = { ...base, skills: { ...base.skills, finance: 3 } };
    expect(sim(finance).profit).toBeGreaterThan(plain.profit);
    expect(sim(finance).rent).toBeLessThan(plain.rent);
  });

  it('Konkurrenz am Standort senkt die wirksamen Besucher', () => {
    const hafen = getLocation('hafen');
    const park = getLocation('parkwiese');
    expect(effectiveVisitors(fresh(), hafen)).toBeCloseTo(hafen.footTraffic * 0.9, 5);
    expect(effectiveVisitors(fresh(), park)).toBeCloseTo(park.footTraffic * 0.97, 5);
    expect(effectiveVisitors(fresh(), hafen)).toBeLessThan(hafen.footTraffic);
    expect(effectiveVisitors(fresh(), park)).toBeGreaterThan(park.footTraffic * 0.9);
  });

  it('formatiert Geldbeträge deutsch', () => {
    expect(formatMoney(1234.5)).toBe('1.234,50 €');
    expect(formatMoney(-25)).toBe('−25,00 €');
  });
});

describe('Tagesabschluss', () => {
  it('zählt Einnahmen, XP und setzt Energie zurück', () => {
    let s = openShop(withLevel({ ...fresh(), cash: 1000 }, 2), 'cart', 'markt');
    s = doJob(s, 'helper');
    s = doJob(s, 'courier');
    expect(s.energy).toBe(ENERGY_PER_DAY - 3);
    const before = s.cash;
    const { state, report } = endDay(s, T0 + 1000);
    expect(report.day).toBe(1);
    expect(report.jobIncome).toBe(s.jobIncomeToday);
    expect(report.ownerShifts).toBe(1);
    expect(report.xpGained).toBe(10 + 8);
    expect(report.cashAfter).toBeCloseTo(before + report.totalProfit, 2);
    expect(state.day).toBe(2);
    expect(state.energy).toBe(ENERGY_PER_DAY);
    expect(state.jobIncomeToday).toBe(0);
    expect(state.history).toHaveLength(1);
    expect(state.history[0].shopResults[0].profit).toBe(report.totalProfit);
    expect(state.lastSimAt).toBe(T0 + 1000);
  });

  it('lässt die Schicht aus, wenn keine Energie mehr da ist', () => {
    let s = openShop(withLevel({ ...fresh(), cash: 1000 }, 2), 'cart', 'markt');
    s = { ...s, energy: 0 };
    const { report } = endDay(s, T0);
    expect(report.ownerShifts).toBe(0);
    expect(report.shopResults[0].unstaffed).toBe(true);
  });

  it('respektiert die Einstellung ownerWorks', () => {
    let s = openShop(withLevel({ ...fresh(), cash: 1000 }, 2), 'cart', 'markt');
    s = setOwnerWorks(s, s.shops[0].id, false);
    const { report } = endDay(s, T0);
    expect(report.ownerShifts).toBe(0);
    expect(report.shopResults[0].ownerWorked).toBe(false);
  });

  it('daily preview verändert den Zustand nicht', () => {
    const s = openShop(rich(), 'cart', 'markt');
    const snapshot = JSON.stringify(s);
    const preview = previewShopToday(s, s.shops[0]);
    expect(JSON.stringify(s)).toBe(snapshot);
    expect(preview.ownerWorked).toBe(true);
  });

  it('schließt den Tag auch ohne Betriebe ab', () => {
    const { state, report } = endDay(fresh(), T0 + 5);
    expect(report.totalProfit).toBe(0);
    expect(state.day).toBe(2);
    expect(state.cash).toBe(START_CASH);
  });

  it('behält nur die letzten 14 Berichte', () => {
    let s = fresh();
    for (let i = 0; i < 20; i++) s = endDay(s, T0 + i * 1000).state;
    expect(s.history).toHaveLength(14);
    expect(s.history[0].day).toBe(20);
  });
});

describe('Offline-Fortschritt', () => {
  it('simuliert nichts vor Ablauf eines Tages', () => {
    const s = openShop(withLevel({ ...fresh(), cash: 1000 }, 2), 'cart', 'markt');
    const res = advanceOffline(s, T0 + DAY_MS - 1);
    expect(res.reports).toHaveLength(0);
    expect(res.state.day).toBe(s.day);
  });

  it('simuliert mehrere Tage ohne Owner-Schicht', () => {
    const s = openShop(withLevel({ ...fresh(), cash: 1000 }, 2), 'cart', 'markt');
    const res = advanceOffline(s, T0 + DAY_MS * 3 + 50);
    expect(res.reports).toHaveLength(3);
    expect(res.state.day).toBe(s.day + 3);
    expect(res.reports.every((r) => r.ownerShifts === 0 && r.shopResults[0].unstaffed)).toBe(true);
    expect(res.state.cash).toBeGreaterThan(s.cash);
    expect(res.state.energy).toBe(ENERGY_PER_DAY);
  });

  it('deckelt auf 7 Tage', () => {
    const s = openShop(withLevel({ ...fresh(), cash: 1000 }, 2), 'cart', 'markt');
    const res = advanceOffline(s, T0 + DAY_MS * 40);
    expect(res.reports).toHaveLength(MAX_OFFLINE_DAYS);
    expect(res.state.day).toBe(s.day + MAX_OFFLINE_DAYS);
  });
});

describe('Speichern und Laden', () => {
  it('speichert und lädt denselben Zustand', () => {
    const storage = memStorage();
    const s = openShop(rich(), 'cart', 'markt');
    expect(saveState(s, storage)).toBe(true);
    expect(storage.data[SAVE_KEY]).toBeTruthy();
    const res = loadGame(s.lastSimAt + 10, storage);
    expect(res.loaded).toBe(true);
    expect(res.state.shops).toHaveLength(1);
    expect(res.state.cash).toBe(s.cash);
    expect(res.offlineReports).toHaveLength(0);
  });

  it('startet ohne Speicherstand ein neues Spiel', () => {
    const res = loadGame(T0, memStorage());
    expect(res.loaded).toBe(false);
    expect(res.state.day).toBe(1);
    expect(res.state.cash).toBe(START_CASH);
  });

  it('ignoriert kaputte Spielstände', () => {
    const storage = memStorage();
    storage.data[SAVE_KEY] = '{nicht json';
    expect(loadGame(T0, storage).loaded).toBe(false);
    expect(normalizeState({ version: 2 })).toBeNull();
    storage.data[SAVE_KEY] = JSON.stringify({ version: 1, day: 3, cash: 100, shops: [] });
    const res = loadGame(T0, storage);
    expect(res.loaded).toBe(true);
    expect(res.state.skills.sales).toBe(0);
  });

  it('simuliert verpasste Tage beim Laden', () => {
    const storage = memStorage();
    const s = openShop(withLevel({ ...fresh(), cash: 1000 }, 2), 'cart', 'markt');
    saveState(s, storage);
    const res = loadGame(T0 + DAY_MS * 2 + 100, storage);
    expect(res.offlineReports).toHaveLength(2);
    expect(res.state.day).toBe(3);
  });

  it('löscht den Speicherstand', () => {
    const storage = memStorage();
    saveState(fresh(), storage);
    clearSave(storage);
    expect(storage.data[SAVE_KEY]).toBeUndefined();
  });
});

describe('Nächster-Schritt-Hinweis', () => {
  it('führt durch die ersten Schritte', () => {
    expect(nextStepHint(fresh())).toMatch(/Aufträgen/);
    expect(nextStepHint({ ...fresh(), cash: 400 })).toMatch(/Kramstand/);
    const bought = openShop(rich(), 'cart', 'markt');
    expect(nextStepHint(bought)).toMatch(/Spare|ausbauen|Aushilfe|Preise/);
    const empty = { ...bought, shops: [{ ...bought.shops[0], prices: {} }] };
    expect(nextStepHint(empty)).toMatch(/kein Produkt/);
  });

  it('kennt alle Produkte', () => {
    expect(PRODUCTS.map((p) => p.id)).toEqual(['coffee', 'pastry', 'sandwich', 'lemonade']);
  });
});
