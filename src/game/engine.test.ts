import { describe, expect, it } from 'vitest';
import {
  CRAFT_COST_DISCOUNT,
  FOCUS_MAX,
  FOCUS_REGEN_MS,
  LEVEL_XP,
  LOCATIONS,
  SHOP_TYPES,
  TOOLS,
} from './data';
import {
  addXp,
  advanceOffline,
  applyBrakeAction,
  applyPriceMultiplier,
  closeShop,
  completeTutorial,
  createInitialState,
  customerVoices,
  decorUpgradeCost,
  doJob,
  downgradeDecor,
  endDay,
  fireStaff,
  focusRegenRemainingMs,
  formatMoney,
  getLocation,
  getProduct,
  goalOptions,
  hireStaff,
  jobBoardForDay,
  levelFromXp,
  listedProductIds,
  mainBrake,
  maxShopsForLevel,
  moveShop,
  nextStepHint,
  openShop,
  previewShopToday,
  previewShopWith,
  refreshFocus,
  setDailyGoal,
  setPrice,
  simulateShopDay,
  skipOnboarding,
  slotsForShop,
  suggestedPrice,
  unlockTool,
  upgradeCostFor,
  upgradeDecor,
  upgradeShopToLaden,
  xpProgress,
} from './engine';
import { clearSave, loadGame, normalizeState, saveState, SAVE_KEY } from './save';
import type { GameState, Shop } from './types';

const NOW = 1_700_000_000_000;

function base(now = NOW): GameState {
  return createInitialState(now);
}

function withCart(state: GameState, locationId = 'markt'): GameState {
  return openShop({ ...state, cash: Math.max(state.cash, 1000) }, 'cart', locationId);
}

function withShop(state: GameState, locationId = 'altstadt'): GameState {
  return openShop({ ...state, cash: 5000, xp: 200 }, 'shop', locationId);
}

describe('Level und XP', () => {
  it('Levelschwellen steigen und Level 1 startet bei 0 XP', () => {
    expect(LEVEL_XP[0]).toBe(0);
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(24)).toBe(1);
    expect(levelFromXp(25)).toBe(2);
    expect(levelFromXp(60)).toBe(3);
    expect(levelFromXp(110)).toBe(4);
    expect(levelFromXp(200)).toBe(5);
  });

  it('addXp vergibt einen Werkzeugpunkt pro Levelaufstieg', () => {
    const s = addXp(base(), 25);
    expect(s.xp).toBe(25);
    expect(s.skillPoints).toBe(1);
    const s2 = addXp(s, 200);
    expect(levelFromXp(s2.xp)).toBe(5);
    expect(s2.skillPoints).toBe(4);
  });

  it('xpProgress zeigt den Fortschritt bis zur nächsten Stufe', () => {
    const p = xpProgress(30);
    expect(p.level).toBe(2);
    expect(p.current).toBe(5);
    expect(p.needed).toBe(35);
    expect(p.percent).toBe(14);
  });

  it('maxShopsForLevel: 1 bis Level 4, 2 ab Level 5, 3 ab Level 8', () => {
    expect(maxShopsForLevel(1)).toBe(1);
    expect(maxShopsForLevel(4)).toBe(1);
    expect(maxShopsForLevel(5)).toBe(2);
    expect(maxShopsForLevel(7)).toBe(2);
    expect(maxShopsForLevel(8)).toBe(3);
  });
});

describe('Fokus', () => {
  it('startet mit 4 Fokus', () => {
    expect(base().focus).toBe(FOCUS_MAX);
  });

  it('füllt 1 Punkt pro 30 Minuten nach, höchstens bis 4', () => {
    const s = { ...base(), focus: 1, focusUpdatedAt: NOW };
    expect(refreshFocus(s, NOW + FOCUS_REGEN_MS - 1).focus).toBe(1);
    expect(refreshFocus(s, NOW + FOCUS_REGEN_MS).focus).toBe(2);
    expect(refreshFocus(s, NOW + FOCUS_REGEN_MS * 2).focus).toBe(3);
    const full = refreshFocus(s, NOW + FOCUS_REGEN_MS * 10);
    expect(full.focus).toBe(FOCUS_MAX);
    expect(full.focusUpdatedAt).toBe(NOW + FOCUS_REGEN_MS * 10);
  });

  it('focusRegenRemainingMs zeigt die Restzeit bis zum nächsten Punkt', () => {
    const s = { ...base(), focus: 2, focusUpdatedAt: NOW };
    expect(focusRegenRemainingMs(s, NOW)).toBe(FOCUS_REGEN_MS);
    expect(focusRegenRemainingMs(s, NOW + 10 * 60 * 1000)).toBe(20 * 60 * 1000);
    expect(focusRegenRemainingMs(base(), NOW)).toBe(0);
  });
});

describe('Fokus-Auftragsbrett', () => {
  it('zeigt drei Aufträge pro Tag, rotierend aus vier Zweigen', () => {
    const day1 = jobBoardForDay(1);
    expect(day1).toHaveLength(3);
    expect(new Set(day1.map((j) => j.id)).size).toBe(3);
    const day2 = jobBoardForDay(2);
    expect(day2[0].id).not.toBe(day1[0].id);
  });

  it('sicherer Auftrag bringt 10 €, 12 XP und kostet 1 Fokus', () => {
    const job = jobBoardForDay(1)[0];
    const next = doJob(base(), job.id, 'safe', NOW);
    expect(next.cash).toBe(310);
    expect(next.xp).toBe(12);
    expect(next.focus).toBe(3);
    expect(next.jobsDoneToday).toBe(1);
    expect(next.jobIncomeToday).toBe(10);
    expect(next.lastJobResult?.success).toBe(true);
    expect(next.onboardingStep).toBe(1);
  });

  it('riskanter Auftrag: Erfolg mit 24 € und 18 XP, Fehlschlag mit 3 € und 10 XP', () => {
    const job = jobBoardForDay(1)[0];
    const win = doJob(base(), job.id, 'risky', NOW, () => 0.1);
    expect(win.cash).toBe(324);
    expect(win.xp).toBe(18);
    expect(win.lastJobResult?.success).toBe(true);
    const lose = doJob(base(), job.id, 'risky', NOW, () => 0.9);
    expect(lose.cash).toBe(303);
    expect(lose.xp).toBe(10);
    expect(lose.lastJobResult?.success).toBe(false);
  });

  it('ohne Fokus gibt es eine klare Fehlermeldung', () => {
    const job = jobBoardForDay(1)[0];
    const s = { ...base(), focus: 0, focusUpdatedAt: NOW };
    expect(() => doJob(s, job.id, 'safe', NOW)).toThrow(/Kein Fokus/);
  });

  it('ein Auftrag, der nicht auf dem Brett steht, wird abgelehnt', () => {
    const board = jobBoardForDay(1).map((j) => j.id);
    const missing = (['sales', 'craft', 'logistics', 'finance'] as const).find((id) => !board.includes(id))!;
    expect(() => doJob(base(), missing, 'safe', NOW)).toThrow(/nicht auf dem Brett/);
  });

  it('Fokus regeneriert vor dem Auftrag automatisch', () => {
    const job = jobBoardForDay(1)[0];
    const s = { ...base(), focus: 0, focusUpdatedAt: NOW };
    const next = doJob(s, job.id, 'safe', NOW + FOCUS_REGEN_MS);
    expect(next.focus).toBe(0);
    expect(next.cash).toBe(310);
  });
});

describe('Betriebe eröffnen und verwalten', () => {
  it('openShop prüft Geld, Standort und Level', () => {
    expect(() => openShop(base(), 'cart', 'markt')).toThrow(/Nicht genug Geld/);
    const rich = { ...base(), cash: 5000 };
    expect(() => openShop(rich, 'shop', 'markt')).toThrow(/Charakterlevel 3/);
    const opened = openShop(rich, 'cart', 'markt');
    expect(() => openShop(opened, 'cart', 'markt')).toThrow(/schon einen Betrieb/);
    expect(() => openShop(opened, 'cart', 'parkwiese')).toThrow(/maximale Zahl/);
  });

  it('openShop setzt Tipp-Preise, gibt 10 XP und schaltet das Onboarding weiter', () => {
    const s = withCart(base());
    const shop = s.shops[0];
    expect(shop.name).toBe('Stand Wochenmarkt');
    expect(shop.prices.coffee).toBe(suggestedPrice(getProduct('coffee'), getLocation('markt')));
    expect(s.xp).toBe(10);
    expect(s.cash).toBe(680);
    expect(s.onboardingStep).toBe(2);
  });

  it('setPrice prüft Preis, Regalplätze und gibt es nur für gelistete Produkte', () => {
    const s = withCart(base());
    const shop = s.shops[0];
    expect(() => setPrice(s, shop.id, 'coffee', 0)).toThrow(/größer als 0/);
    expect(() => setPrice(s, shop.id, 'coffee', 1000)).toThrow(/zu hoch/);
    expect(() => setPrice(s, shop.id, 'sandwich', 5)).toThrow(/Regalplätze/);
    const next = setPrice(s, shop.id, 'coffee', 4.4);
    expect(next.shops[0].prices.coffee).toBe(4.4);
    expect(next.onboardingStep).toBe(3);
    const removed = setPrice(next, shop.id, 'coffee', null);
    expect(listedProductIds(removed.shops[0])).toEqual(['pastry']);
  });

  it('Logistik-Werkzeug gibt einen Regalplatz und 10 % Kapazität', () => {
    const s = withCart(base());
    const shop = s.shops[0];
    expect(slotsForShop(shop, s.tools)).toBe(2);
    const withTool = { ...s, tools: { ...s.tools, logistics: true } };
    expect(slotsForShop(shop, withTool.tools)).toBe(3);
    const before = simulateShopDay(s, shop, { ownerWorked: true });
    const after = simulateShopDay(withTool, shop, { ownerWorked: true });
    expect(after.capacity).toBe(Math.round(before.capacity * 1.1));
  });

  it('Aufmachung kostet Geld, gibt 5 XP und wird mit Handwerk 15 % günstiger', () => {
    const s = withCart(base());
    const shop = s.shops[0];
    expect(decorUpgradeCost(shop, s.tools)).toBe(35);
    const next = upgradeDecor(s, shop.id);
    expect(next.shops[0].decor).toBe(1);
    expect(next.cash).toBe(1000 - 320 - 35);
    expect(next.xp).toBe(15);
    const craft = { ...s, tools: { ...s.tools, craft: true } };
    expect(decorUpgradeCost(shop, craft.tools)).toBe(Math.round(35 * (1 - CRAFT_COST_DISCOUNT) * 100) / 100);
    const down = downgradeDecor(next, shop.id);
    expect(down.shops[0].decor).toBe(0);
    expect(down.cash).toBe(next.cash);
  });

  it('Personal einstellen und entlassen', () => {
    const s = withCart(base());
    const shop = s.shops[0];
    const hired = hireStaff(s, shop.id, 1);
    expect(hired.shops[0].staff).toHaveLength(1);
    expect(hired.cash).toBe(s.cash - 45);
    expect(() => hireStaff(hired, shop.id, 1)).toThrow(/Belegschaft ist voll/);
    const fired = fireStaff(hired, shop.id, hired.shops[0].staff[0].id);
    expect(fired.shops[0].staff).toHaveLength(0);
  });

  it('Umbau zum Laden braucht Level 3 und kostet 1.150 € (mit Handwerk 15 % weniger)', () => {
    const s = withCart({ ...base(), xp: 60, cash: 2000 });
    const shop = s.shops[0];
    expect(upgradeCostFor(s, shop)).toBe(1150);
    const next = upgradeShopToLaden(s, shop.id);
    expect(next.shops[0].type).toBe('shop');
    expect(next.cash).toBe(2000 - 320 - 1150);
    expect(next.xp).toBe(60 + 10 + 20);
    const craft = { ...s, tools: { ...s.tools, craft: true } };
    expect(upgradeCostFor(craft, shop)).toBe(977.5);
    const low = withCart({ ...base(), xp: 0, cash: 2000 });
    expect(() => upgradeShopToLaden(low, low.shops[0].id)).toThrow(/Charakterlevel 3/);
  });

  it('Standortwechsel kostet Umzugsgebühr, setzt Preise neu und benennt den Standardnamen um', () => {
    const s = withCart(base());
    const shop = s.shops[0];
    const moved = moveShop(s, shop.id, 'parkwiese');
    expect(moved.shops[0].locationId).toBe('parkwiese');
    expect(moved.shops[0].name).toBe('Stand Parkwiese');
    expect(moved.cash).toBe(s.cash - SHOP_TYPES.cart.moveCost);
    expect(moved.shops[0].prices.coffee).toBe(suggestedPrice(getProduct('coffee'), getLocation('parkwiese')));
    expect(() => moveShop(s, shop.id, 'markt')).toThrow(/bereits/);
    const poor = { ...s, cash: 10 };
    expect(() => moveShop(poor, shop.id, 'parkwiese')).toThrow(/Nicht genug Geld/);
  });

  it('Standortwechsel lehnt belegte Standorte ab', () => {
    const s = withShop({ ...base(), xp: 200, cash: 5000 });
    const second = openShop(s, 'cart', 'markt');
    expect(() => moveShop(second, second.shops[1].id, 'altstadt')).toThrow(/schon einen Betrieb/);
  });

  it('Betrieb schließen entfernt ihn', () => {
    const s = withCart(base());
    const closed = closeShop(s, s.shops[0].id);
    expect(closed.shops).toHaveLength(0);
  });
});

describe('Werkzeuge', () => {
  it('kosten 1 Punkt und schalten das Onboarding weiter', () => {
    const s = { ...base(), skillPoints: 1, onboardingStep: 4 };
    const next = unlockTool(s, 'sales');
    expect(next.tools.sales).toBe(true);
    expect(next.skillPoints).toBe(0);
    expect(next.onboardingStep).toBe(5);
    expect(() => unlockTool(next, 'sales')).toThrow(/schon/);
    expect(() => unlockTool(base(), 'craft')).toThrow(/Kein Werkzeugpunkt/);
  });

  it('es gibt vier Werkzeuge, kein Werkzeug erhöht den Umsatz direkt', () => {
    expect(TOOLS).toHaveLength(4);
    const s = withShop({ ...base(), xp: 200, cash: 5000 });
    const shop = s.shops[0];
    const baseRes = simulateShopDay(s, shop, { ownerWorked: true });
    for (const tool of TOOLS) {
      const withTool = { ...s, tools: { ...s.tools, [tool.id]: true } };
      const res = simulateShopDay(withTool, shop, { ownerWorked: true });
      if (tool.id === 'logistics') {
        expect(res.capacity).toBeGreaterThan(baseRes.capacity);
      } else {
        expect(res.revenue).toBe(baseRes.revenue);
      }
    }
  });

  it('Kundenblick zeigt Kundenmix und Hauptbremse, Kassenblick ändert keine Zahlen', () => {
    const s = withCart(base());
    const shop = s.shops[0];
    const res = previewShopToday(s, shop);
    const brake = mainBrake(s, shop, res);
    expect(['soldout', 'unstaffed', 'lowDemand', 'ok', 'empty']).toContain(brake.kind);
    const finance = { ...s, tools: { ...s.tools, finance: true } };
    expect(previewShopToday(finance, shop).profit).toBe(res.profit);
  });
});

describe('Simulation, Kundenstimmen und Live-Vorschau', () => {
  it('Gewinn = Umsatz minus Wareneinsatz, Miete, Löhne und Aufmachung', () => {
    const s = withShop({ ...base(), xp: 200, cash: 5000 });
    const shop = s.shops[0];
    const res = simulateShopDay(s, shop, { ownerWorked: true });
    expect(res.profit).toBeCloseTo(res.revenue - res.cogs - res.rent - res.wages - res.upkeep, 2);
    expect(res.satisfaction).toBeGreaterThanOrEqual(0);
    expect(res.satisfaction).toBeLessThanOrEqual(100);
    expect(res.units).toBeLessThanOrEqual(res.capacity);
  });

  it('Kapazitätsgrenze erzeugt verlorene Verkäufe und eine Warnung', () => {
    const s = withShop({ ...base(), xp: 200, cash: 5000 });
    const shop = s.shops[0];
    const res = simulateShopDay(s, shop, { ownerWorked: false });
    expect(res.unstaffed).toBe(true);
    expect(res.lostUnits).toBeGreaterThan(0);
    expect(res.demand).toBeGreaterThan(res.capacity);
    const voices = customerVoices(s, shop, res);
    expect(voices.some((v) => v.text === 'Alles weg!' || v.text === 'Zu langsam!')).toBe(true);
  });

  it('zu hohe Preise erzeugen die Stimme "Zu teuer!"', () => {
    const s = withCart(base());
    const shop = s.shops[0];
    const pricey: Shop = { ...shop, prices: { coffee: 9, pastry: 7 } };
    const res = simulateShopDay(s, pricey, { ownerWorked: true });
    const voices = customerVoices(s, pricey, res);
    expect(voices.some((v) => v.text === 'Zu teuer!')).toBe(true);
  });

  it('ohne Aufmachung an einem Genießer-Standort kommt "Kein Platz!"', () => {
    const s = withCart(base(), 'parkwiese');
    const shop = s.shops[0];
    const res = simulateShopDay(s, shop, { ownerWorked: true });
    const voices = customerVoices(s, shop, res);
    expect(voices.some((v) => v.text === 'Kein Platz!')).toBe(true);
  });

  it('ein runder Betrieb erzeugt positive Kundenstimmen', () => {
    const s = withShop({ ...base(), xp: 200, cash: 5000 }, 'parkwiese');
    const shop = { ...s.shops[0], decor: 2 };
    const res = simulateShopDay(s, shop, { ownerWorked: true });
    const voices = customerVoices(s, shop, res);
    expect(voices.length).toBeGreaterThan(0);
    expect(voices.some((v) => v.text === 'Genau richtig!' || v.text === 'Schnell bedient.')).toBe(true);
  });

  it('Live-Vorschau: höherer Preis senkt Nachfrage und ändert den Gewinn', () => {
    const s = withCart(base());
    const shop = s.shops[0];
    const current = previewShopToday(s, shop);
    const higher = previewShopWith(s, shop, { priceMultiplier: 1.2 });
    expect(higher.demand).toBeLessThan(current.demand);
    expect(higher.profit).not.toBe(current.profit);
    const cheaper = previewShopWith(s, shop, { priceMultiplier: 0.85 });
    expect(cheaper.demand).toBeGreaterThan(current.demand);
  });

  it('Live-Vorschau: mehr Aufmachung erhöht Nachfrage und Zufriedenheit', () => {
    const s = withCart(base());
    const shop = s.shops[0];
    const current = previewShopToday(s, shop);
    const nicer = previewShopWith(s, shop, { decor: 2 });
    expect(nicer.demand).toBeGreaterThan(current.demand);
    expect(nicer.satisfaction).toBeGreaterThan(current.satisfaction);
  });

  it('Live-Vorschau: Schicht aus macht den Betrieb unbesetzt', () => {
    const s = withCart(base());
    const shop = s.shops[0];
    const off = previewShopWith(s, shop, { ownerWorks: false });
    expect(off.unstaffed).toBe(true);
    expect(off.capacity).toBeLessThan(previewShopToday(s, shop).capacity);
  });

  it('applyPriceMultiplier setzt alle gelisteten Preise auf 5-Cent-Schritte', () => {
    const s = withCart(base());
    const shop = s.shops[0];
    const next = applyPriceMultiplier(s, shop.id, 1.1);
    for (const id of listedProductIds(shop)) {
      expect(next.shops[0].prices[id]).toBe(Math.round(shop.prices[id] * 1.1 * 20) / 20);
    }
    expect(() => applyPriceMultiplier(s, shop.id, 2)).toThrow(/50 % bis 150 %/);
  });
});

describe('Tagesabschluss, Tagesziel und Offline', () => {
  it('endDay rechnet ab, zieht Fokus für die eigene Schicht und gibt XP', () => {
    const s = withCart(base());
    const { state: next, report } = endDay(s, NOW);
    expect(next.day).toBe(2);
    expect(next.focus).toBe(3);
    expect(report.ownerShifts).toBe(1);
    expect(report.xpGained).toBe(18);
    expect(next.xp).toBe(10 + 18);
    expect(report.cashAfter).toBe(next.cash);
    expect(next.onboardingStep).toBe(4);
    expect(next.dailyGoal).toBeNull();
  });

  it('Tagesziel Umsatz wird bei Erreichen mit 15 XP belohnt', () => {
    const s = withCart(base());
    const goal = goalOptions(s)[0];
    const withGoal = setDailyGoal(s, { ...goal, target: 10 });
    const { state: next, report } = endDay(withGoal, NOW);
    expect(report.goalMet).toBe(true);
    expect(report.goalXp).toBe(15);
    expect(report.xpGained).toBe(18 + 15);
    expect(next.xp).toBe(10 + 18 + 15);
  });

  it('Tagesziel Aufträge zählt erledigte Aufträge des Tages', () => {
    const job = jobBoardForDay(1)[0];
    let s = base();
    s = doJob(s, job.id, 'safe', NOW);
    s = doJob(s, job.id, 'safe', NOW);
    const goal = goalOptions(s).find((g) => g.id === 'jobs')!;
    s = setDailyGoal(s, goal);
    const { report } = endDay(s, NOW);
    expect(report.goalMet).toBe(true);
    expect(report.goalXp).toBe(15);
  });

  it('verpasstes Tagesziel gibt kein XP', () => {
    const s = withCart(base());
    const goal = goalOptions(s)[0];
    const withGoal = setDailyGoal(s, { ...goal, target: 99999 });
    const { report } = endDay(withGoal, NOW);
    expect(report.goalMet).toBe(false);
    expect(report.goalXp).toBe(0);
  });

  it('Offline: max. 7 Tage, kein XP, Fokus voll, niemand arbeitet selbst', () => {
    const s = withCart(base());
    const { state: next, reports } = advanceOffline(s, NOW + 3 * 24 * 60 * 60 * 1000);
    expect(reports).toHaveLength(3);
    expect(next.day).toBe(4);
    expect(next.xp).toBe(s.xp);
    expect(next.focus).toBe(FOCUS_MAX);
    expect(reports.every((r) => r.xpGained === 0 && r.ownerShifts === 0)).toBe(true);
    const capped = advanceOffline(s, NOW + 30 * 24 * 60 * 60 * 1000);
    expect(capped.reports).toHaveLength(7);
  });

  it('Offline unter einem Tag passiert nichts', () => {
    const s = withCart(base());
    const { state: next, reports } = advanceOffline(s, NOW + 60 * 60 * 1000);
    expect(reports).toHaveLength(0);
    expect(next.day).toBe(1);
  });

  it('applyBrakeAction: Aushilfe einstellen, Schicht übernehmen, Tipp-Preise, Umbau', () => {
    const s = withCart({ ...base(), cash: 1000 });
    const shop = s.shops[0];
    const hired = applyBrakeAction(s, { type: 'hire', shopId: shop.id });
    expect(hired.shops[0].staff).toHaveLength(1);
    const owner = applyBrakeAction({ ...s, shops: [{ ...shop, ownerWorks: false }] }, { type: 'owner', shopId: shop.id });
    expect(owner.shops[0].ownerWorks).toBe(true);
    const tipped = applyBrakeAction(
      { ...s, shops: [{ ...shop, prices: { coffee: 9, pastry: 7 } }] },
      { type: 'tip', shopId: shop.id },
    );
    expect(tipped.shops[0].prices.coffee).toBe(suggestedPrice(getProduct('coffee'), getLocation('markt')));
    const upgraded = applyBrakeAction({ ...s, xp: 60, cash: 2000 }, { type: 'upgrade', shopId: shop.id });
    expect(upgraded.shops[0].type).toBe('shop');
  });

  it('nextStepHint führt durch die ersten Schritte', () => {
    expect(nextStepHint(base())).toMatch(/Verdiene Startkapital/);
    expect(nextStepHint({ ...base(), cash: 400 })).toMatch(/ersten Kramstand/);
    expect(nextStepHint({ ...base(), cash: 400, focus: 0 })).toMatch(/Kein Fokus/);
    const s = withCart({ ...base(), skillPoints: 1 });
    expect(nextStepHint(s)).toMatch(/Werkzeugpunkt/);
  });

  it('completeTutorial merkt sich das erledigte Tutorial; alte Spielstände starten mit false', () => {
    const start = base();
    expect(start.tutorialDone).toBe(false);
    const next = completeTutorial(start);
    expect(next.tutorialDone).toBe(true);
    expect(next.cash).toBe(start.cash);
    const raw = JSON.parse(JSON.stringify(start)) as Record<string, unknown>;
    delete raw.tutorialDone;
    expect(normalizeState(raw, NOW)?.tutorialDone).toBe(false);
  });

  it('skipOnboarding beendet die Erste-Schritte-Liste', () => {
    expect(skipOnboarding(base()).onboardingStep).toBe(5);
  });
});

describe('Speichern und Laden', () => {
  function memoryStorage() {
    const data = new Map<string, string>();
    return {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
      data,
    };
  }

  it('speichert und lädt einen v2-Spielstand', () => {
    const storage = memoryStorage();
    const s = withCart(base());
    expect(saveState(s, storage)).toBe(true);
    const loaded = loadGame(NOW, storage);
    expect(loaded.loaded).toBe(true);
    expect(loaded.state.shops).toHaveLength(1);
    expect(loaded.state.cash).toBe(s.cash);
    expect(loaded.state.version).toBe(2);
  });

  it('übernimmt alte v1-Spielstände: Skills werden Werkzeuge, Energie wird Fokus', () => {
    const old = {
      version: 1,
      day: 3,
      cash: 500,
      energy: 2,
      xp: 90,
      skillPoints: 1,
      skills: { sales: 1, craft: 0, logistics: 2, finance: 0 },
      shops: [],
      history: [],
      jobsDone: 4,
      totalRevenue: 0,
      totalProfit: 0,
      lastSimAt: NOW,
      jobIncomeToday: 0,
      xpToday: 0,
    };
    const state = normalizeState(old, NOW)!;
    expect(state.version).toBe(2);
    expect(state.tools).toEqual({ sales: true, craft: false, logistics: true, finance: false });
    expect(state.focus).toBe(FOCUS_MAX);
    expect(state.skillPoints).toBe(1);
  });

  it('clearSave löscht den Spielstand', () => {
    const storage = memoryStorage();
    saveState(withCart(base()), storage);
    clearSave(storage);
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    expect(loadGame(NOW, storage).loaded).toBe(false);
  });

  it('formatMoney schreibt deutsche Beträge', () => {
    expect(formatMoney(1234.5)).toBe('1.234,50 €');
    expect(formatMoney(-3)).toBe('−3,00 €');
  });
});

describe('Datenkonsistenz', () => {
  it('jeder Standort hat einen Kundenmix mit Summe 1', () => {
    for (const loc of LOCATIONS) {
      const sum = loc.mix.eilig + loc.mix.geniesser + loc.mix.schnaeppchen;
      expect(sum).toBeCloseTo(1, 5);
    }
  });

  it('jedes Produkt hat Affinitäten für alle Kundenarten', () => {
    for (const id of ['coffee', 'pastry', 'sandwich', 'lemonade']) {
      const p = getProduct(id);
      expect(p.affinity.eilig).toBeGreaterThan(0);
      expect(p.affinity.geniesser).toBeGreaterThan(0);
      expect(p.affinity.schnaeppchen).toBeGreaterThan(0);
    }
  });
});
