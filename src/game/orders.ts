import { NPC_ORDER_TEMPLATES, ORDER_RULES, ORDER_TEMPLATES, PRODUCTS } from './data';
import type { BoardOrder, NpcOrderTemplate, OrderBoardView, OrderDeliveryView, OrderTemplate } from './types';

/** E2: Spieler-Auftragsbörse. Feste Vorlagen, kein Freitext, keine Auktion. Reine Regeln. */

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function productOf(productId: string) {
  const product = PRODUCTS.find((p) => p.id === productId);
  if (!product) throw new Error(`Unbekanntes Produkt: ${productId}`);
  return product;
}

/** Einstellgebühr (5 % des Lohns) als Geldsenke. */
export function orderFee(reward: number): number {
  return round2(reward * ORDER_RULES.feeRate);
}

/** Was der Einsteller beim Absenden bezahlt: Lohn (Treuhand) plus Gebühr. */
export function orderPostCost(reward: number): number {
  return round2(reward + orderFee(reward));
}

/** Referenzpreis eines Auftrags: Basispreis × Menge. */
export function orderReferenceReward(productId: string, quantity: number): number {
  return round2(productOf(productId).basePrice * quantity);
}

/** Prüft den Lohn gegen das Band von ±15 % um den Referenzpreis. */
export function validateOrderReward(productId: string, quantity: number, reward: number): void {
  const product = productOf(productId);
  if (!Number.isInteger(quantity) || quantity < 1) throw new Error('Die Menge muss mindestens 1 Stück sein.');
  if (!Number.isFinite(reward) || reward <= 0) throw new Error('Der Lohn muss größer als 0 sein.');
  const reference = orderReferenceReward(productId, quantity);
  if (Math.abs(reward - reference) > reference * ORDER_RULES.tolerance + 0.0001) {
    throw new Error(
      `Der Lohn für ${product.name} muss im Band von ±${Math.round(ORDER_RULES.tolerance * 100)} % um den Referenzpreis liegen.`,
    );
  }
}

export function findOrderTemplate(id: string): OrderTemplate {
  const template = ORDER_TEMPLATES.find((t) => t.id === id);
  if (!template) throw new Error('Diesen Auftrag gibt es nicht.');
  return template;
}

export function findNpcOrderTemplate(id: string): NpcOrderTemplate {
  const template = NPC_ORDER_TEMPLATES.find((t) => t.id === id);
  if (!template) throw new Error('Diesen NPC-Auftrag gibt es nicht.');
  return template;
}

export function npcOrderId(worldDay: number, templateId: string): string {
  return `npc:${worldDay}:${templateId}`;
}

export function parseNpcOrderId(id: string): { worldDay: number; templateId: string } | null {
  const match = /^npc:(\d+):([a-z0-9-]+)$/.exec(id);
  if (!match) return null;
  return { worldDay: Number(match[1]), templateId: match[2] };
}

/** Zwei NPC-Ersatzaufträge pro Welt-Tag, rotierend aus den festen Vorlagen. */
export function npcOrdersForDay(worldDay: number): BoardOrder[] {
  const count = NPC_ORDER_TEMPLATES.length;
  if (count === 0) return [];
  const first = ((Math.floor(worldDay) % count) + count) % count;
  const picks = count >= 2 ? [first, (first + 1) % count] : [first];
  return picks.map((index) => {
    const template = NPC_ORDER_TEMPLATES[index];
    return {
      id: npcOrderId(worldDay, template.id),
      creatorName: template.buyerName,
      isNpc: true,
      isOwn: false,
      productId: template.productId,
      quantity: template.quantity,
      reward: round2(template.reward),
      dueWorldDay: worldDay,
    };
  });
}

export interface OpenOrderRecord {
  id: string;
  creatorId: string;
  creatorName: string;
  productId: string;
  quantity: number;
  reward: number;
  dueWorldDay: number;
}

/** Baut die Anzeige der Börse. Ist sie leer, springen NPC-Aufträge ein. */
export function buildOrderBoardView(input: {
  worldDay: number;
  playerId: string;
  open: OpenOrderRecord[];
  postedToday: number;
  takenToday: number;
  deliveries: OrderDeliveryView[];
}): OrderBoardView {
  const npcFallback = input.open.length === 0;
  const orders: BoardOrder[] = npcFallback
    ? npcOrdersForDay(input.worldDay)
    : input.open.map((o) => ({
        id: o.id,
        creatorName: o.creatorName,
        isNpc: false,
        isOwn: o.creatorId === input.playerId,
        productId: o.productId,
        quantity: o.quantity,
        reward: round2(o.reward),
        dueWorldDay: o.dueWorldDay,
      }));
  return {
    worldDay: input.worldDay,
    orders,
    npcFallback,
    postedToday: input.postedToday,
    takenToday: input.takenToday,
    deliveries: input.deliveries,
  };
}
