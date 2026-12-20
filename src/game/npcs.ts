import { DEFAULT_NPCS, LOCATIONS, NPC_RULES, PRODUCTS } from './data';
import type { GameState, NpcCompetitor, NpcOverflowJob, Product, Shop } from './types';

/** E1: NPC-Konkurrenz als Stadtleben. Reine Regeln, ohne Datenbank und ohne React. */

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function roundTo5Cents(n: number): number {
  return Math.round(n * 20) / 20;
}

/** Kopie der Standardvorlage. */
export function defaultNpcs(): NpcCompetitor[] {
  return DEFAULT_NPCS.map((npc) => ({ ...npc }));
}

function productOf(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

/**
 * Prüft eine NPC-Vorlage streng und wirft deutsche Klartext-Fehler.
 * Wird für die Admin-Eingabe und zum Sanitieren gespeicherter Vorlagen genutzt.
 */
export function parseNpcConfig(raw: unknown): NpcCompetitor[] {
  if (!Array.isArray(raw)) throw new Error('Die NPC-Vorlage muss eine Liste sein.');
  if (raw.length < 1) throw new Error('Die NPC-Vorlage braucht mindestens einen Laden.');
  if (raw.length > NPC_RULES.maxNpcs) throw new Error(`Die NPC-Vorlage erlaubt höchstens ${NPC_RULES.maxNpcs} Läden.`);
  const seen = new Set<string>();
  const out: NpcCompetitor[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') throw new Error('Jeder NPC-Eintrag muss ein Objekt sein.');
    const item = entry as Record<string, unknown>;
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!/^[a-z0-9-]{1,40}$/.test(id)) {
      throw new Error('Jeder NPC braucht eine Kennung aus Kleinbuchstaben, Zahlen und Bindestrichen (höchstens 40 Zeichen).');
    }
    if (seen.has(id)) throw new Error(`Die Kennung ${id} kommt doppelt vor.`);
    seen.add(id);
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 40) : '';
    if (!name) throw new Error('Jeder NPC braucht einen Namen (höchstens 40 Zeichen).');
    const locationId = typeof item.locationId === 'string' ? item.locationId : '';
    if (!LOCATION_IDS.has(locationId)) throw new Error(`${name}: Unbekannter Standort.`);
    const productId = typeof item.productId === 'string' ? item.productId : '';
    const product = productOf(productId);
    if (!product) throw new Error(`${name}: Unbekanntes Produkt.`);
    const price = typeof item.price === 'number' ? item.price : Number(item.price);
    const minPrice = round2(product.cost * NPC_RULES.minPriceFactor);
    if (!Number.isFinite(price)) throw new Error(`${name}: Bitte einen Preis eingeben.`);
    if (price < minPrice - 0.0001) {
      throw new Error(`${name}: Der Preis muss mindestens ${minPrice.toFixed(2).replace('.', ',')} € sein (nicht unter den Selbstkosten).`);
    }
    if (price > 999) throw new Error(`${name}: Der Preis darf höchstens 999 € sein.`);
    const specialty =
      typeof item.specialty === 'string' && item.specialty.trim()
        ? item.specialty.trim().slice(0, 80)
        : `${product.name} im Angebot`;
    out.push({
      id,
      name,
      locationId,
      productId,
      price: round2(price),
      specialty,
      enabled: item.enabled !== false,
    });
  }
  return out;
}

const LOCATION_IDS = new Set(LOCATIONS.map((l) => l.id));

/** Nimmt gespeicherte oder fehlende Werte und fällt auf die Standardvorlage zurück. */
export function normalizeNpcConfig(raw: unknown): NpcCompetitor[] {
  if (raw === null || raw === undefined) return defaultNpcs();
  try {
    return parseNpcConfig(raw);
  } catch {
    return defaultNpcs();
  }
}

/** Aktive NPC-Läden; ohne Angabe gilt die Standardvorlage. */
export function activeNpcs(npcs?: NpcCompetitor[] | null): NpcCompetitor[] {
  const list = npcs && npcs.length > 0 ? npcs : defaultNpcs();
  return list.filter((npc) => npc.enabled !== false);
}

/** Woche (7 Tage) und Tag innerhalb der Woche (1 bis 7). */
export function npcWeekInfo(day: number): { weekIndex: number; dayInWeek: number } {
  const d = Math.max(1, Math.floor(day));
  const weekIndex = Math.floor((d - 1) / 7);
  return { weekIndex, dayInWeek: d - weekIndex * 7 };
}

export interface NpcPromoInfo {
  percent: number;
  untilDay: number;
}

/**
 * Einmal pro Woche ändert ein NPC eine Sache: Er senkt seinen Spezialpreis für
 * die ersten drei Tage der Woche um 10 %, nie unter die Selbstkosten.
 */
export function npcPromoFor(npc: NpcCompetitor, npcs: NpcCompetitor[] | undefined, day: number): NpcPromoInfo | null {
  const active = activeNpcs(npcs);
  const index = active.findIndex((n) => n.id === npc.id);
  if (index < 0) return null;
  const { weekIndex, dayInWeek } = npcWeekInfo(day);
  if (weekIndex % active.length !== index) return null;
  if (dayInWeek > NPC_RULES.promoDays) return null;
  return { percent: NPC_RULES.weeklyPromoPercent, untilDay: weekIndex * 7 + NPC_RULES.promoDays };
}

/** Wirksamer Preis des NPC heute (inkl. laufender Aktion, nie unter Selbstkosten). */
export function npcEffectivePrice(npc: NpcCompetitor, npcs: NpcCompetitor[] | undefined, day: number): number {
  const product = productOf(npc.productId);
  const promo = npcPromoFor(npc, npcs, day);
  let price = npc.price;
  if (promo) price *= 1 + promo.percent / 100;
  if (product) price = Math.max(product.cost, price);
  return round2(price);
}

export interface NpcRival {
  npc: NpcCompetitor;
  price: number;
  promo: NpcPromoInfo | null;
}

/** NPC-Läden, die am selben Standort dasselbe Produkt anbieten. */
export function npcRivalsFor(
  npcs: NpcCompetitor[] | undefined,
  locationId: string,
  productId: string,
  day: number,
): NpcRival[] {
  return activeNpcs(npcs)
    .filter((npc) => npc.locationId === locationId && npc.productId === productId)
    .map((npc) => ({ npc, price: npcEffectivePrice(npc, npcs, day), promo: npcPromoFor(npc, npcs, day) }));
}

/**
 * Nachfragefaktor durch die NPC-Konkurrenz. Gilt nur für feste Läden (kein Kramstand).
 * Innerhalb von ±15 % um den NPC-Preis: 1. Teurer: bis −25 % Nachfrage.
 * Deutlich günstiger: kleiner Vorteil bis +6 %.
 */
export function npcDemandFactor(state: GameState, shop: Shop, product: Product, price: number): number {
  if (shop.type !== 'shop') return 1;
  const rivals = npcRivalsFor(state.npcs, shop.locationId, product.id, state.day);
  if (rivals.length === 0) return 1;
  const npcPrice = Math.min(...rivals.map((r) => r.price));
  if (npcPrice <= 0) return 1;
  const ratio = price / npcPrice;
  const low = 1 - NPC_RULES.tolerance;
  const high = 1 + NPC_RULES.tolerance;
  if (ratio > high) return Math.max(0.75, 1 - (ratio - high) * 0.9);
  if (ratio < low) return Math.min(1.06, 1 + (low - ratio) * 0.5);
  return 1;
}

export type NpcPriceStatus = 'cheaper' | 'ok' | 'expensive';

export interface NpcPriceRelation {
  status: NpcPriceStatus;
  text: string;
}

/** Vergleicht den eigenen Preis mit dem NPC-Preis für die Anzeige. */
export function npcPriceRelation(ownPrice: number, npcPrice: number): NpcPriceRelation {
  const ratio = ownPrice / npcPrice;
  const low = 1 - NPC_RULES.tolerance;
  const high = 1 + NPC_RULES.tolerance;
  if (ratio > high) return { status: 'expensive', text: `${Math.round((ratio - 1) * 100)} % teurer als der NPC` };
  if (ratio < low) return { status: 'cheaper', text: `${Math.round((1 - ratio) * 100)} % günstiger als der NPC` };
  return { status: 'ok', text: 'im Toleranzband (±15 %)' };
}

function formatNpcMoney(n: number): string {
  return `${n.toFixed(2).replace('.', ',')} €`;
}

/** E1: Höchstens ein Überlauf-Auftrag pro Tag, nur mit festem Laden und an geraden Tagen. */
export function npcOverflowJobForDay(state: GameState): NpcOverflowJob | null {
  if (!state.shops.some((s) => s.type === 'shop')) return null;
  const npcs = activeNpcs(state.npcs);
  if (npcs.length === 0) return null;
  const day = Math.max(1, Math.floor(state.day));
  if (day % NPC_RULES.overflowEveryDays !== 0) return null;
  const index = (Math.floor(day / NPC_RULES.overflowEveryDays) - 1) % npcs.length;
  const npc = npcs[index];
  const product = productOf(npc.productId);
  if (!product) return null;
  const units = NPC_RULES.overflowUnits;
  const pay = roundTo5Cents(units * product.cost * NPC_RULES.overflowPayFactor);
  return {
    npcId: npc.id,
    npcName: npc.name,
    productId: product.id,
    productName: product.name,
    units,
    pay,
    xp: NPC_RULES.overflowXp,
  };
}

/** Text für Admin-Anzeige: aktueller NPC-Preis inkl. Aktion. */
export function npcPriceNote(npc: NpcCompetitor, npcs: NpcCompetitor[] | undefined, day: number): string {
  const promo = npcPromoFor(npc, npcs, day);
  const price = npcEffectivePrice(npc, npcs, day);
  return promo
    ? `Aktueller Preis ${formatNpcMoney(price)} (Aktion: −${Math.abs(promo.percent)} % bis Tag ${promo.untilDay})`
    : `Aktueller Preis ${formatNpcMoney(price)}`;
}

export { round2 as roundNpcMoney };
