import { BOT_BEHAVIOR_MAX, BOT_BUY_MARGIN, PRODUCTS } from './data';
import { getProduct, round2 } from './engine';

/** Spielermarkt: Regeln und Typen, rein und ohne Datenbank. Der Handel ist das wirtschaftliche „PvP“. */

export type MarketStock = Record<string, number>;

export interface MarketListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerIsBot: boolean;
  productId: string;
  quantity: number;
  pricePerUnit: number;
  createdAt: number;
}

export interface MarketTrade {
  id: string;
  listingId: string | null;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  productId: string;
  quantity: number;
  pricePerUnit: number;
  total: number;
  worldDay: number;
  createdAt: number;
}

/** Verhalten eines Bots. Alle Werte 0..2, 1 ist neutral. */
export interface BotBehavior {
  /** Höher = teurer anbieten, langsamer mit Preisen runtergehen. */
  priceAggression: number;
  /** Höher = kauft mehr und produziert mehr Handelsware. */
  tradeActivity: number;
  /** Höher = arbeitet mehr Aufträge und baut schneller aus. */
  workEthic: number;
}

export const DEFAULT_BEHAVIOR: BotBehavior = { priceAggression: 1, tradeActivity: 1, workEthic: 1 };

export const MARKET = {
  maxListingsPerSeller: 4,
  maxQuantityPerListing: 50,
  minPrice: 0.05,
  maxPrice: 999,
  /** Angebotspreis = Einkaufspreis × (1 + Basis + Aggression × Stufe). */
  botBaseMargin: 0.08,
  botMarginPerAggression: 0.07,
  /** Höchstpreis, den ein Bot beim Kauf zahlt = Einkaufspreis × (1 + Basis + Aktivität × Stufe). */
  botBuyBase: BOT_BUY_MARGIN.base,
  botBuyPerActivity: BOT_BUY_MARGIN.perActivity,
  /** Tagesproduktion eines Bots für den Markt. */
  botProductionBase: 10,
  botProductionStep: 4,
  /** So viel kauft ein Bot höchstens pro Tick und Produkt. */
  botBuyPerTick: 4,
  botMaxStock: 8,
} as const;

export function clampBehaviorValue(value: unknown): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 1;
  return Math.max(0, Math.min(BOT_BEHAVIOR_MAX, Math.round(n * 100) / 100));
}

export function normalizeBehavior(raw: unknown): BotBehavior {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof BotBehavior, unknown>>;
  return {
    priceAggression: clampBehaviorValue(data.priceAggression ?? 1),
    tradeActivity: clampBehaviorValue(data.tradeActivity ?? 1),
    workEthic: clampBehaviorValue(data.workEthic ?? 1),
  };
}

export function marketTargetPrice(productId: string, behavior: BotBehavior): number {
  const product = getProduct(productId);
  const margin = MARKET.botBaseMargin + behavior.priceAggression * MARKET.botMarginPerAggression;
  return round2(product.cost * (1 + margin));
}

export function botBuyLimit(productId: string, behavior: BotBehavior): number {
  const product = getProduct(productId);
  return round2(product.cost * (1 + MARKET.botBuyBase + behavior.tradeActivity * MARKET.botBuyPerActivity));
}

export function stockOf(stock: MarketStock, productId: string): number {
  const n = stock[productId];
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function addStock(stock: MarketStock, productId: string, delta: number): MarketStock {
  const next = { ...stock };
  const value = stockOf(stock, productId) + Math.floor(delta);
  if (value <= 0) delete next[productId];
  else next[productId] = value;
  return next;
}

export function normalizeStock(raw: unknown): MarketStock {
  const out: MarketStock = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const product of PRODUCTS) {
    const value = (raw as Record<string, unknown>)[product.id];
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      out[product.id] = Math.min(999, Math.floor(value));
    }
  }
  return out;
}

/** Prüft ein neues Angebot und wirft bei Fehlern einen deutschen Klartext-Fehler. */
export function validateListingInput(
  stock: MarketStock,
  productId: string,
  quantity: number,
  pricePerUnit: number,
  openListingsOfSeller: number,
): { productId: string; quantity: number; pricePerUnit: number } {
  getProduct(productId);
  if (openListingsOfSeller >= MARKET.maxListingsPerSeller) {
    throw new Error(`Mehr als ${MARKET.maxListingsPerSeller} Angebote gleichzeitig gehen nicht. Nimm erst ein Angebot zurück.`);
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error('Die Menge muss mindestens 1 Stück sein.');
  }
  if (quantity > MARKET.maxQuantityPerListing) {
    throw new Error(`Pro Angebot gehen höchstens ${MARKET.maxQuantityPerListing} Stück.`);
  }
  if (quantity > stockOf(stock, productId)) {
    throw new Error('So viel hast du nicht im Handelslager.');
  }
  if (!Number.isFinite(pricePerUnit) || pricePerUnit < MARKET.minPrice || pricePerUnit > MARKET.maxPrice) {
    throw new Error(`Der Preis muss zwischen ${MARKET.minPrice.toFixed(2).replace('.', ',')} € und ${MARKET.maxPrice.toFixed(2).replace('.', ',')} € liegen.`);
  }
  return { productId, quantity, pricePerUnit: round2(pricePerUnit) };
}

export function tradeTotal(quantity: number, pricePerUnit: number): number {
  return round2(quantity * pricePerUnit);
}
