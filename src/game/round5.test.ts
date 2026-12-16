import { describe, expect, it } from 'vitest';
import { EXTRA_TOOLS } from './data';
import {
  createInitialState,
  decorUpgradeCost,
  marginFor,
  openShop,
  projectPlan,
  setPrice,
  unlockExtraTool,
  upgradeCostFor,
} from './engine';
import { normalizeState } from './save';

const NOW = 1_700_000_000_000;

describe('Weitere Werkzeuge: Preisblick', () => {
  it('ist in der Liste und startet gesperrt', () => {
    expect(EXTRA_TOOLS.map((t) => t.id)).toContain('marginEye');
    expect(createInitialState(NOW).extraTools.marginEye).toBe(false);
  });

  it('kostet 1 Werkzeugpunkt und lässt sich nur einmal holen', () => {
    const base = createInitialState(NOW);
    expect(() => unlockExtraTool(base, 'marginEye')).toThrow('Kein Werkzeugpunkt');
    const withPoint = { ...base, skillPoints: 1 };
    const next = unlockExtraTool(withPoint, 'marginEye');
    expect(next.extraTools.marginEye).toBe(true);
    expect(next.skillPoints).toBe(0);
    expect(() => unlockExtraTool(next, 'marginEye')).toThrow('schon');
  });

  it('zeigt die Marge pro Stück nur für Produkte im Regal', () => {
    let s = openShop({ ...createInitialState(NOW), cash: 5000 }, 'cart', 'markt');
    const shopId = s.shops[0].id;
    const price = s.shops[0].prices.coffee;
    expect(marginFor(s, shopId, 'coffee')).toBeCloseTo(price - 1.55, 2);
    expect(marginFor(s, shopId, 'sandwich')).toBeNull();
    s = setPrice(s, shopId, 'pastry', null);
    s = setPrice(s, shopId, 'sandwich', 6.3);
    expect(marginFor(s, shopId, 'sandwich')).toBeCloseTo(6.3 - 2.55, 2);
  });

  it('alte Spielstände bekommen extraTools mit false', () => {
    const raw = JSON.parse(JSON.stringify(createInitialState(NOW)));
    delete raw.extraTools;
    const back = normalizeState(raw, NOW);
    expect(back?.extraTools).toEqual({ marginEye: false, craftKit: false });
  });
});

describe('Weitere Werkzeuge: Werkzeugkiste (Handwerk)', () => {
  it('ist in der Liste und startet gesperrt', () => {
    expect(EXTRA_TOOLS.map((t) => t.id)).toContain('craftKit');
    expect(createInitialState(NOW).extraTools.craftKit).toBe(false);
  });

  it('gibt 10 % extra Rabatt nur zusammen mit Sauberer Aufbau', () => {
    let s = openShop({ ...createInitialState(NOW), cash: 5000, xp: 200 }, 'cart', 'markt');
    const shop = s.shops[0];
    const plain = decorUpgradeCost(shop, s.tools)!;
    const kitOnly = { ...s, extraTools: { ...s.extraTools, craftKit: true } };
    expect(decorUpgradeCost(shop, kitOnly.tools, kitOnly.extraTools.craftKit)).toBe(plain);

    const craft = { ...s, tools: { ...s.tools, craft: true } };
    const withCraft = decorUpgradeCost(shop, craft.tools, false)!;
    const withKit = decorUpgradeCost(shop, craft.tools, true)!;
    expect(withCraft).toBeCloseTo(35 * 0.85, 2);
    expect(withKit).toBeCloseTo(35 * 0.85 * 0.9, 2);
    expect(projectPlan(craft, shop)[0].cost).toBeCloseTo(withCraft, 2);

    const kit = { ...craft, extraTools: { ...craft.extraTools, craftKit: true } };
    expect(decorUpgradeCost(shop, kit.tools, kit.extraTools.craftKit)).toBeCloseTo(withKit, 2);
    expect(upgradeCostFor(kit, shop)).toBeLessThan(upgradeCostFor(craft, shop));
    expect(upgradeCostFor(kit, shop)).toBeCloseTo(1150 * 0.85 * 0.9, 2);
  });
});
