import { describe, expect, it } from 'vitest';
import { ROASTERY } from './data';
import {
  closeRoastery,
  createInitialState,
  openRoastery,
  openShop,
  roastCostPerCup,
  roasteryAppealBonus,
  roasteryCupsPerShop,
  roasteryUnlockBlock,
  setPrice,
  setRoastery,
  simulateShopDay,
} from './engine';
import { normalizeState } from './save';
import type { GameState } from './types';

const NOW = 1_700_000_000_000;

function cartState(locId: string): GameState {
  return openShop({ ...createInitialState(NOW), cash: 5000 }, 'cart', locId);
}

describe('D2: Rösterei', () => {
  it('braucht Level 4 und genug Geld', () => {
    const fresh = createInitialState(NOW);
    expect(roasteryUnlockBlock(fresh)).toContain('Level 4');
    expect(() => openRoastery(fresh)).toThrow('Level 4');
    const richLowLevel = { ...fresh, cash: 5000 };
    expect(() => openRoastery(richLowLevel)).toThrow('Level 4');
    const ready = { ...fresh, cash: 5000, xp: 110 };
    const opened = openRoastery(ready);
    expect(opened.cash).toBe(5000 - ROASTERY.setupCost);
    expect(opened.roastery).toEqual({ quantity: 20, quality: 'einfach', roast: 'mittel' });
    expect(() => openRoastery(opened)).toThrow('schon offen');
  });

  it('macht Kaffee im eigenen Betrieb billiger und den Gewinn höher', () => {
    let s = cartState('markt');
    const before = simulateShopDay(s, s.shops[0], { ownerWorked: true });
    s = { ...s, roastery: { quantity: 20, quality: 'einfach', roast: 'hell' } };
    const after = simulateShopDay(s, s.shops[0], { ownerWorked: true });
    expect(roastCostPerCup(s.roastery!)).toBeCloseTo(0.65 * 0.95, 2);
    expect(after.cogs).toBeLessThan(before.cogs);
    expect(after.profit).toBeGreaterThan(before.profit);
    expect(after.revenue).toBeGreaterThanOrEqual(before.revenue);
  });

  it('teilt die Menge auf alle Betriebe mit Kaffee auf', () => {
    let s = cartState('markt');
    s = openShop({ ...s, cash: 5000, xp: 200 }, 'shop', 'altstadt');
    s = { ...s, roastery: { quantity: 40, quality: 'einfach', roast: 'mittel' } };
    expect(roasteryCupsPerShop(s)).toBe(20);
    const fewer = { ...s, roastery: { ...s.roastery!, quantity: 20 } };
    expect(roasteryCupsPerShop(fewer)).toBe(10);
    // Ohne Kaffee im Sortiment wirkt die Rösterei nicht.
    const noCoffee = setPrice(s, s.shops[0].id, 'coffee', null);
    expect('coffee' in noCoffee.shops[0].prices).toBe(false);
    expect(roasteryCupsPerShop(noCoffee)).toBe(40);
  });

  it('Qualität und Röstung kosten mehr, heben aber die Anziehung', () => {
    let s = cartState('markt');
    s = { ...s, roastery: { quantity: 20, quality: 'einfach', roast: 'hell' } };
    const cheap = roastCostPerCup(s.roastery!);
    const cheapAppeal = roasteryAppealBonus(s.roastery!);
    s = setRoastery(s, { quality: 'premium', roast: 'dunkel' });
    expect(roastCostPerCup(s.roastery!)).toBeGreaterThan(cheap);
    expect(roasteryAppealBonus(s.roastery!)).toBeGreaterThan(cheapAppeal);
    expect(() => setRoastery(s, { quantity: 999 })).toThrow('Menge');
    expect(() => setRoastery(s, { quality: 'gold' as never })).toThrow('Qualität');
    expect(() => setRoastery({ ...s, roastery: null }, { quantity: 20 })).toThrow('Rösterei');
    const closed = closeRoastery(s);
    expect(closed.roastery).toBeNull();
  });

  it('alte Spielstände bekommen roastery = null', () => {
    const raw = JSON.parse(JSON.stringify(cartState('markt')));
    delete raw.roastery;
    const back = normalizeState(raw, NOW);
    expect(back?.roastery).toBeNull();
  });
});
