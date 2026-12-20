import { describe, expect, it } from 'vitest';
import { ENCYCLOPEDIA } from './Encyclopedia';
import { TUTORIAL_STEPS } from './Tutorial';
import {
  BOT_BEHAVIOR_MAX,
  BOT_BUY_MARGIN,
  BRANCH,
  BRANCH_MANAGERS,
  CARDS_PER_SKILL,
  FOCUS_COST,
  FOCUS_MAX,
  FOCUS_REGEN_MS,
  MAX_OFFLINE_DAYS,
  NPC_RULES,
  ORDER_RULES,
  ORDER_TEMPLATES,
  PRODUCTS,
  ROASTERY,
  SECOND_SHOP_LEVEL,
  SHOP_TYPES,
  START_CASH,
  STAT_STEP,
  THIRD_SHOP_LEVEL,
  TOOL_POINTS_PER_LEVEL,
  TOOL_UNLOCK_COST,
  XP_GOAL,
} from '../game/data';

const encyclopedia = ENCYCLOPEDIA.flatMap((c) => c.entries.map((e) => `${e.term}: ${e.text}`)).join('\n');
const tutorial = TUTORIAL_STEPS.flatMap((s) => s.points).join('\n');
const euro = (n: number) => `${n.toLocaleString('de-DE', { maximumFractionDigits: 2 })} €`;
const productName = (id: string) => PRODUCTS.find((p) => p.id === id)?.name ?? id;
const regenMinutes = Math.round(FOCUS_REGEN_MS / 60000);
const botBuyMin = Math.round(BOT_BUY_MARGIN.base * 100);
const botBuyMax = Math.round((BOT_BUY_MARGIN.base + BOT_BUY_MARGIN.perActivity * BOT_BEHAVIOR_MAX) * 100);

describe('Enzyklopädie und Tutorial nutzen die Spielzahlen aus data.ts', () => {
  it('Enzyklopädie nennt die Werte aus den Konstanten', () => {
    expect(encyclopedia).toContain(`${euro(START_CASH)} Startkapital`);
    expect(encyclopedia).toContain(`Höchstens ${FOCUS_MAX} Punkte`);
    expect(encyclopedia).toContain(`Alle ${regenMinutes} Minuten`);
    expect(encyclopedia).toContain(`kostet ${FOCUS_COST} Fokus`);
    expect(encyclopedia).toContain(`Bis zu ${MAX_OFFLINE_DAYS} Tage`);
    expect(encyclopedia).toContain(`Nach ${CARDS_PER_SKILL} erfolgreichen Aufträgen`);
    expect(encyclopedia).toContain(`Ein Kramstand kostet ${euro(SHOP_TYPES.cart.setupCost)}`);
    expect(encyclopedia).toContain(`braucht Level ${SHOP_TYPES.shop.requiredLevel}`);
    expect(encyclopedia).toContain(`ab Level ${SECOND_SHOP_LEVEL}`);
    expect(encyclopedia).toContain(`ab Level ${THIRD_SHOP_LEVEL}`);
    expect(encyclopedia).toContain(`${BRANCH_MANAGERS.length} Profile`);
    expect(encyclopedia).toContain(`${BRANCH.priceLevelMin}–${BRANCH.priceLevelMax} %`);
    expect(encyclopedia).toContain(`${BRANCH.minProducts}–${BRANCH.maxProducts} Produkte`);
    expect(encyclopedia).toContain(`${ORDER_RULES.maxOwnPerDay} Auftrag pro Tag`);
    expect(encyclopedia).toContain(`${ORDER_RULES.maxTakenPerDay} Aufträge pro Tag`);
    expect(encyclopedia).toContain(`${Math.round(ORDER_RULES.feeRate * 100)} % Einstellgebühr`);
    for (const t of ORDER_TEMPLATES) {
      expect(encyclopedia).toContain(`${t.quantity} ${productName(t.productId)} für ${euro(t.reward)}`);
    }
    expect(encyclopedia).toContain(`Je ${STAT_STEP} Trainingspunkte`);
    expect(encyclopedia).toContain(`Einkaufspreis +${botBuyMin} bis ${botBuyMax} %`);
    expect(encyclopedia).toContain(`bis +${Math.round(NPC_RULES.tolerance * 100)} %`);
    expect(encyclopedia).toContain(`${Math.abs(NPC_RULES.weeklyPromoPercent)} % für ${NPC_RULES.promoDays} Tage`);
    expect(encyclopedia).toContain(`${NPC_RULES.overflowUnits} Stück`);
    expect(encyclopedia).toContain(`${NPC_RULES.overflowXp} XP`);
    expect(encyclopedia).toContain(`Ab Level ${ROASTERY.requiredLevel} für ${euro(ROASTERY.setupCost)}`);
    expect(encyclopedia).toContain(`+${XP_GOAL} XP`);
    expect(encyclopedia).toContain(`kostet ${TOOL_UNLOCK_COST} Werkzeugpunkt`);
    expect(encyclopedia).toContain(`bringt ${TOOL_POINTS_PER_LEVEL} Werkzeugpunkt`);
  });

  it('Tutorial nennt Fokus, Werkzeugpunkte und Geschäftskosten aus den Konstanten', () => {
    expect(tutorial).toContain(`höchstens ${FOCUS_MAX} Punkte`);
    expect(tutorial).toContain(`Alle ${regenMinutes} Minuten`);
    expect(tutorial).toContain(`kostet ${FOCUS_COST} Fokus`);
    expect(tutorial).toContain(`mit ${FOCUS_COST} Fokus`);
    expect(tutorial).toContain(`bekommst du ${TOOL_POINTS_PER_LEVEL} Werkzeugpunkt`);
    expect(tutorial).toContain(`Ein Kramstand kostet ${euro(SHOP_TYPES.cart.setupCost)}`);
    expect(tutorial).toContain(`Ab Level ${SHOP_TYPES.shop.requiredLevel}`);
    expect(tutorial).toContain(`ab Level ${SECOND_SHOP_LEVEL}`);
  });
});
