import { describe, expect, it } from 'vitest';
import { DAY_MS } from './data';
import {
  cityPulseForDay,
  createInitialState,
  deliverWeeklyProject,
  doJob,
  effectiveVisitors,
  endDay,
  eventForLocationOnDay,
  getLocation,
  jobBoardForDay,
  locationMixForDay,
  openShop,
  projectPlan,
  selfDeliveryCost,
  simulateShopDay,
  upgradeDecor,
  useContactCard,
  weeklyProjectDone,
  weeklyProjectForDay,
} from './engine';
import { exportState, importState, normalizeState } from './save';
import type { GameState } from './types';

const NOW = 1_700_000_000_000;

function cartAt(locId: string, day = 1): { state: GameState; shop: GameState['shops'][0] } {
  let state = openShop({ ...createInitialState(NOW), cash: 5000 }, 'cart', locId);
  state = { ...state, day };
  return { state, shop: state.shops[0] };
}

describe('A3: Sichtbarer Umbau', () => {
  it('zeigt konkrete Projekte mit Vorher/Nachher und Payback', () => {
    const { state, shop } = cartAt('markt');
    const plan = projectPlan(state, shop);
    expect(plan.map((p) => p.status)).toEqual(['next', 'later', 'later']);
    expect(plan[0].info.name).toBe('Kreidetafel');
    expect(plan[0].cost).toBe(35);
    expect(plan[0].profitAfter).toBeGreaterThan(plan[0].profitBefore);
    expect(plan[0].paybackDays).toBeGreaterThan(0);
  });

  it('Bauen erhöht Stufe und Gewinn', () => {
    const { state, shop } = cartAt('markt');
    const before = simulateShopDay(state, shop, { ownerWorked: true });
    const built = upgradeDecor(state, shop.id);
    const after = simulateShopDay(built, built.shops[0], { ownerWorked: true });
    expect(built.shops[0].decor).toBe(1);
    expect(after.profit).toBeGreaterThan(before.profit);
    const plan = projectPlan(built, built.shops[0]);
    expect(plan[0].status).toBe('built');
    expect(plan[1].status).toBe('next');
  });

  it('Handwerk verbilligt das nächste Projekt', () => {
    const { state, shop } = cartAt('markt');
    const craft = { ...state, tools: { ...state.tools, craft: true } };
    expect(projectPlan(craft, shop)[0].cost).toBeCloseTo(35 * 0.85, 2);
  });
});

describe('B2: Kontaktkarten', () => {
  it('zwei sichere Aufträge bringen eine Karte, die im Betrieb wirkt', () => {
    let s = createInitialState(NOW);
    const job = jobBoardForDay(1)[0];
    s = doJob(s, job.id, 'safe', NOW);
    expect(s.cards).toHaveLength(0);
    expect(s.jobStreak[job.id]).toBe(1);
    s = doJob(s, job.id, 'safe', NOW);
    expect(s.cards).toHaveLength(1);
    expect(s.cards[0].skill).toBe(job.id);
    expect(s.jobStreak[job.id]).toBe(0);

    s = { ...s, cash: 5000 };
    s = openShop(s, 'cart', 'markt');
    const shopId = s.shops[0].id;
    const before = simulateShopDay(s, s.shops[0], { ownerWorked: true });
    s = useContactCard(s, shopId, s.cards[0].id);
    expect(s.cards[0].used).toBe(true);
    expect(s.shops[0].dayBoost).toBe(job.id);
    const after = simulateShopDay(s, s.shops[0], { ownerWorked: true });
    expect(after.profit).toBeGreaterThan(before.profit);

    const { state: next } = endDay(s, NOW);
    expect(next.shops[0].dayBoost).toBeNull();
  });

  it('eine Karte gilt nur einmal', () => {
    let s = createInitialState(NOW);
    const job = jobBoardForDay(1)[0];
    s = doJob(s, job.id, 'safe', NOW);
    s = doJob(s, job.id, 'safe', NOW);
    s = { ...s, cash: 5000 };
    s = openShop(s, 'cart', 'markt');
    s = useContactCard(s, s.shops[0].id, s.cards[0].id);
    expect(() => useContactCard(s, s.shops[0].id, s.cards[0].id)).toThrow();
  });
});

describe('D3: Stadtpuls', () => {
  it('kündigt ein Event pro Woche an und aktiviert es an Tag 4', () => {
    const d1 = cityPulseForDay(1);
    expect(d1.activeToday).toBe(false);
    expect(d1.eventDay).toBe(4);
    expect(d1.daysUntil).toBe(3);
    expect(cityPulseForDay(4).activeToday).toBe(true);
    expect(eventForLocationOnDay(4, 'markt')).not.toBeNull();
    expect(eventForLocationOnDay(4, 'hafen')).toBeNull();
  });

  it('verschiebt Kundenmix und Kundenstrom am Event-Standort', () => {
    const loc = getLocation('markt');
    const base = locationMixForDay(loc, 3);
    const mix = locationMixForDay(loc, 4);
    expect(mix.eilig).toBeGreaterThan(base.eilig);
    expect(mix.eilig + mix.geniesser + mix.schnaeppchen).toBeCloseTo(1, 5);
    const s = createInitialState(NOW);
    expect(effectiveVisitors({ ...s, day: 4 }, loc)).toBeGreaterThan(effectiveVisitors({ ...s, day: 3 }, loc));
  });

  it('Aufträge am Event-Tag bringen Zuschlag', () => {
    const s = { ...createInitialState(NOW), day: 4 };
    const job = jobBoardForDay(4)[0];
    const next = doJob(s, job.id, 'safe', NOW);
    const event = cityPulseForDay(4).event;
    expect(next.lastJobResult?.pay).toBe(job.safePay + event.jobBonusPay);
    expect(next.lastJobResult?.xp).toBe(job.safeXp + event.jobBonusXp);
  });
});

describe('D4: Wochenprojekt', () => {
  it('selbst liefern bringt mehr als ein Partner und braucht die Ware im Sortiment', () => {
    let s = { ...createInitialState(NOW), cash: 5000 };
    const { project, weekIndex } = weeklyProjectForDay(1);
    expect(project.productId).toBe('pastry');
    expect(() => deliverWeeklyProject(s, 'self')).toThrow();

    s = openShop(s, 'cart', 'markt');
    const before = s.cash;
    const xpBefore = s.xp;
    s = deliverWeeklyProject(s, 'self');
    expect(s.cash).toBeCloseTo(before + project.rewardCash - selfDeliveryCost(project), 2);
    expect(s.xp).toBe(xpBefore + project.rewardXp);
    expect(weeklyProjectDone(s)).toBe(true);
    expect(s.weeklyProject?.weekIndex).toBe(weekIndex);
    expect(() => deliverWeeklyProject(s, 'partner')).toThrow();
  });

  it('Partner geht ohne eigenes Sortiment, bringt aber weniger Gewinn', () => {
    const s = { ...createInitialState(NOW), cash: 5000 };
    const { project } = weeklyProjectForDay(1);
    const next = deliverWeeklyProject(s, 'partner');
    expect(next.cash).toBeCloseTo(5000 + project.rewardCash - project.partnerCost, 2);
    expect(project.rewardCash - project.partnerCost).toBeLessThan(
      project.rewardCash - selfDeliveryCost(project),
    );
    expect(weeklyProjectDone(next)).toBe(true);
    expect(weeklyProjectForDay(8).weekIndex).toBe(1);
    expect(weeklyProjectDone({ ...next, day: 8 })).toBe(false);
  });
});

describe('Export und Import', () => {
  it('exportiert und importiert denselben Spielstand', () => {
    let s = openShop({ ...createInitialState(NOW), cash: 5000 }, 'cart', 'markt');
    s = {
      ...s,
      cards: [{ id: 'c1', skill: 'sales', earnedOnDay: 2, used: false }],
      jobStreak: { sales: 1, craft: 0, logistics: 0, finance: 0 },
      weeklyProject: { weekIndex: 0, mode: 'partner' },
    };
    const text = exportState(s);
    const back = importState(text, NOW + DAY_MS);
    expect(back.cash).toBe(s.cash);
    expect(back.cards).toHaveLength(1);
    expect(back.jobStreak.sales).toBe(1);
    expect(back.weeklyProject).toEqual({ weekIndex: 0, mode: 'partner' });
    expect(back.shops[0].dayBoost).toBeNull();
  });

  it('weist kaputten Text ab', () => {
    expect(() => importState('kein json')).toThrow('kein gültiger Spielstand');
    expect(() => importState('{"foo":1}')).toThrow('passt nicht');
  });

  it('ergänzt fehlende neue Felder bei alten Spielständen', () => {
    const s = createInitialState(NOW);
    const raw = JSON.parse(JSON.stringify(s));
    delete raw.cards;
    delete raw.jobStreak;
    delete raw.weeklyProject;
    const back = normalizeState(raw, NOW);
    expect(back?.cards).toEqual([]);
    expect(back?.jobStreak).toEqual({ sales: 0, craft: 0, logistics: 0, finance: 0 });
    expect(back?.weeklyProject).toBeNull();
  });
});
