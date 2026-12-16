import {
  APPEAL_OWNER_SHIFT,
  APPEAL_PER_DECOR_LEVEL,
  APPEAL_PER_SALES_LEVEL,
  CAPACITY_BONUS_PER_LOGISTICS_LEVEL,
  COST_REDUCTION_PER_CRAFT_LEVEL,
  DAY_MS,
  ENERGY_PER_DAY,
  EXTRA_SLOT_AT_LOGISTICS_LEVEL,
  FIXED_COST_REDUCTION_PER_FINANCE_LEVEL,
  JOBS,
  LEVEL_XP,
  LOCATIONS,
  MAX_HISTORY,
  MAX_OFFLINE_DAYS,
  MAX_SKILL_LEVEL,
  OWNER_SHIFT_CAPACITY_BONUS,
  PRICE_FACTOR_INTERCEPT,
  PRICE_FACTOR_MAX,
  PRICE_FACTOR_MIN,
  PRODUCTS,
  SHOP_TYPES,
  STAFF_NAMES,
  STAFF_TIERS,
  STARTER_PRODUCTS,
  START_CASH,
  START_DAY,
  UNSTAFFED_CAPACITY_FACTOR,
  XP_PER_OWNER_SHIFT,
  XP_PER_SHOP_DAY,
} from './data';
import type {
  DayReport,
  FreelanceJob,
  GameState,
  Location,
  Product,
  Shop,
  ShopDayResult,
  ShopType,
  SkillId,
  Staff,
} from './types';

/* ------------------------------------------------------------------ */
/* Hilfsfunktionen                                                     */
/* ------------------------------------------------------------------ */

let idCounter = 0;
function makeId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function roundTo5Cents(n: number): number {
  return Math.round(n * 20) / 20;
}

export function formatMoney(n: number): string {
  const sign = n < 0 ? '−' : '';
  const abs = Math.abs(n);
  return `${sign}${abs.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
}

export function getProduct(id: string): Product {
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p) throw new Error(`Unbekanntes Produkt: ${id}`);
  return p;
}

export function getLocation(id: string): Location {
  const l = LOCATIONS.find((x) => x.id === id);
  if (!l) throw new Error(`Unbekannter Standort: ${id}`);
  return l;
}

export function getJob(id: string): FreelanceJob {
  const j = JOBS.find((x) => x.id === id);
  if (!j) throw new Error(`Unbekannter Auftrag: ${id}`);
  return j;
}

/* ------------------------------------------------------------------ */
/* Level & Skills                                                      */
/* ------------------------------------------------------------------ */

export function xpThresholdForLevel(level: number): number {
  if (level <= 1) return 0;
  if (level <= LEVEL_XP.length) return LEVEL_XP[level - 1];
  let xp = LEVEL_XP[LEVEL_XP.length - 1];
  for (let l = LEVEL_XP.length + 1; l <= level; l++) {
    xp += 2000 + 250 * (l - LEVEL_XP.length);
  }
  return xp;
}

export function levelFromXp(xp: number): number {
  let level = 1;
  while (xp >= xpThresholdForLevel(level + 1)) level += 1;
  return level;
}

export function xpProgress(xp: number): { level: number; current: number; needed: number; percent: number } {
  const level = levelFromXp(xp);
  const base = xpThresholdForLevel(level);
  const next = xpThresholdForLevel(level + 1);
  const current = xp - base;
  const needed = next - base;
  return { level, current, needed, percent: Math.min(100, Math.round((current / needed) * 100)) };
}

export function maxShopsForLevel(level: number): number {
  if (level >= 8) return 3;
  if (level >= 5) return 2;
  return 1;
}

export function slotsForShop(shop: Shop, skills: Record<SkillId, number>): number {
  const base = SHOP_TYPES[shop.type].baseSlots;
  return base + (skills.logistics >= EXTRA_SLOT_AT_LOGISTICS_LEVEL ? 1 : 0);
}

export function listedProductIds(shop: Shop): string[] {
  return Object.keys(shop.prices).filter((id) => PRODUCTS.some((p) => p.id === id));
}

export function referencePrice(product: Product, loc: Location): number {
  return product.basePrice * loc.priceIndex;
}

/**
 * Preis, der den Gewinn eines Produkts maximiert, wenn genug Nachfrage da ist:
 * Referenzpreis + halbe Stückkosten. Gerundet auf 5 Cent.
 */
export function suggestedPrice(product: Product, loc: Location): number {
  return roundTo5Cents(referencePrice(product, loc) + product.cost / 2);
}

/* ------------------------------------------------------------------ */
/* Startzustand                                                        */
/* ------------------------------------------------------------------ */

export function createInitialState(now: number, playerName = 'Chef'): GameState {
  return {
    version: 1,
    playerName,
    day: START_DAY,
    cash: START_CASH,
    energy: ENERGY_PER_DAY,
    xp: 0,
    skillPoints: 0,
    skills: { sales: 0, craft: 0, logistics: 0, finance: 0 },
    shops: [],
    history: [],
    jobsDone: 0,
    totalRevenue: 0,
    totalProfit: 0,
    lastSimAt: now,
    jobIncomeToday: 0,
    xpToday: 0,
  };
}

/** XP hinzufügen und Levelaufstiege in Skillpunkte umwandeln. */
export function addXp(state: GameState, amount: number): GameState {
  const before = levelFromXp(state.xp);
  const xp = state.xp + amount;
  const after = levelFromXp(xp);
  return {
    ...state,
    xp,
    skillPoints: state.skillPoints + Math.max(0, after - before),
    xpToday: state.xpToday + amount,
  };
}

/* ------------------------------------------------------------------ */
/* Tages-Simulation eines Ladens                                       */
/* ------------------------------------------------------------------ */

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export interface SimulateOptions {
  ownerWorked: boolean;
}

export function shopCapacity(shop: Shop, skills: Record<SkillId, number>, ownerWorked: boolean): number {
  const cfg = SHOP_TYPES[shop.type];
  const staffCapacity = shop.staff.reduce((sum, s) => sum + getStaffTier(s.tier).capacityBonus, 0);
  let cap = cfg.baseCapacity * (1 + CAPACITY_BONUS_PER_LOGISTICS_LEVEL * skills.logistics) + staffCapacity;
  if (shop.staff.length === 0 && !ownerWorked) cap *= UNSTAFFED_CAPACITY_FACTOR;
  if (ownerWorked) cap *= 1 + OWNER_SHIFT_CAPACITY_BONUS;
  return Math.round(cap);
}

export function shopAppeal(shop: Shop, skills: Record<SkillId, number>, ownerWorked: boolean): number {
  let appeal = 1 + APPEAL_PER_DECOR_LEVEL * shop.decor + APPEAL_PER_SALES_LEVEL * skills.sales;
  appeal += shop.staff.reduce((sum, s) => sum + getStaffTier(s.tier).serviceBonus, 0);
  if (shop.staff.length === 0 && !ownerWorked) appeal -= 0.05;
  if (ownerWorked) appeal += APPEAL_OWNER_SHIFT;
  return Math.max(0.5, appeal);
}

export function getStaffTier(tier: 1 | 2 | 3) {
  const t = STAFF_TIERS.find((x) => x.tier === tier);
  if (!t) throw new Error(`Unbekannte Personalstufe: ${tier}`);
  return t;
}

/** Wirksame Fußgängerzahl am Standort inkl. NPC- und Spielerkonkurrenz. */
export function effectiveVisitors(state: GameState, loc: Location): number {
  const otherPlayerShops = state.shops.filter((s) => s.locationId === loc.id).length - 1;
  const npcFactor = 1 - 0.1 * loc.competition;
  const playerFactor = 1 / (1 + 0.5 * Math.max(0, otherPlayerShops));
  return loc.footTraffic * npcFactor * playerFactor;
}

export function simulateShopDay(state: GameState, shop: Shop, opts: SimulateOptions): ShopDayResult {
  const loc = getLocation(shop.locationId);
  const cfg = SHOP_TYPES[shop.type];
  const { ownerWorked } = opts;
  const skills = state.skills;

  const visitors = effectiveVisitors(state, loc);
  const appeal = shopAppeal(shop, skills, ownerWorked);
  const capacity = shopCapacity(shop, skills, ownerWorked);

  const listed = listedProductIds(shop)
    .map((id) => getProduct(id))
    .filter((p) => typeof shop.prices[p.id] === 'number' && shop.prices[p.id] > 0);

  const sumPop = listed.reduce((sum, p) => sum + p.popularity, 0);

  interface Raw {
    product: Product;
    price: number;
    demand: number;
  }
  const raw: Raw[] = [];
  if (listed.length > 0 && sumPop > 0) {
    for (const product of listed) {
      const price = shop.prices[product.id];
      const ref = referencePrice(product, loc);
      const ratio = price / ref;
      const priceFactor = clamp(PRICE_FACTOR_INTERCEPT - ratio, PRICE_FACTOR_MIN, PRICE_FACTOR_MAX);
      const share = product.popularity / sumPop;
      const demand = visitors * share * appeal * priceFactor;
      raw.push({ product, price, demand });
    }
  }

  const rawDemand = raw.reduce((sum, r) => sum + r.demand, 0);
  const scale = rawDemand > 0 ? Math.min(1, capacity / rawDemand) : 0;
  const costFactor = 1 - COST_REDUCTION_PER_CRAFT_LEVEL * skills.craft;

  const lines = raw.map((r) => {
    const units = r.demand * scale;
    const unitCost = r.product.cost * costFactor;
    return {
      productId: r.product.id,
      name: r.product.name,
      price: r.price,
      units,
      revenue: units * r.price,
      margin: units * (r.price - unitCost),
    };
  });

  const units = lines.reduce((sum, l) => sum + l.units, 0);
  const revenue = round2(lines.reduce((sum, l) => sum + l.revenue, 0));
  const cogs = round2(lines.reduce((sum, l) => sum + (l.revenue - l.margin), 0));
  const rent = round2(loc.rent);
  const wages = round2(shop.staff.reduce((sum, s) => sum + getStaffTier(s.tier).wage, 0));
  const upkeep = round2(shop.decor * cfg.upkeepPerDecorLevel);
  const fixedFactor = 1 - FIXED_COST_REDUCTION_PER_FINANCE_LEVEL * skills.finance;
  const fixed = round2((rent + wages + upkeep) * fixedFactor);
  const profit = round2(revenue - cogs - fixed);
  const demand = round2(rawDemand);
  const lostUnits = Math.max(0, demand - capacity);

  return {
    shopId: shop.id,
    name: shop.name,
    type: shop.type,
    locationName: loc.name,
    revenue,
    cogs,
    rent: round2(rent * fixedFactor),
    wages: round2(wages * fixedFactor),
    upkeep: round2(upkeep * fixedFactor),
    profit,
    units: Math.round(units * 10) / 10,
    demand,
    capacity,
    lostUnits: Math.round(lostUnits * 10) / 10,
    visitors: Math.round(visitors * 10) / 10,
    unstaffed: shop.staff.length === 0 && !ownerWorked,
    ownerWorked,
    lines: lines.map((l) => ({
      ...l,
      units: Math.round(l.units * 10) / 10,
      revenue: round2(l.revenue),
      margin: round2(l.margin),
    })),
  };
}

/** Vorschau für heute: rechnet mit dem aktuellen Energievorrat, ohne etwas zu verändern. */
export function previewShopToday(state: GameState, shop: Shop): ShopDayResult {
  return simulateShopDay(state, shop, { ownerWorked: shop.ownerWorks && state.energy > 0 });
}

/* ------------------------------------------------------------------ */
/* Freelance-Aufträge                                                  */
/* ------------------------------------------------------------------ */

export interface JobView {
  job: FreelanceJob;
  pay: number;
  locked: boolean;
  reason: string;
  affordable: boolean;
}

export function jobPay(state: GameState, job: FreelanceJob): number {
  if (!job.paySkill) return job.basePay;
  return Math.round(job.basePay * (1 + 0.1 * state.skills[job.paySkill]));
}

export function jobViews(state: GameState): JobView[] {
  const level = levelFromXp(state.xp);
  return JOBS.map((job) => {
    let reason = '';
    if (job.minLevel && level < job.minLevel) reason = `Braucht Level ${job.minLevel}`;
    if (job.requiredSkill && state.skills[job.requiredSkill.skill] < job.requiredSkill.level) {
      reason = `Braucht Skill ${job.requiredSkill.skill} Stufe ${job.requiredSkill.level}`;
    }
    return {
      job,
      pay: jobPay(state, job),
      locked: reason !== '',
      reason,
      affordable: state.energy >= job.energy,
    };
  });
}

export function doJob(state: GameState, jobId: string): GameState {
  const job = getJob(jobId);
  const view = jobViews(state).find((v) => v.job.id === jobId);
  if (!view) throw new Error('Auftrag nicht gefunden.');
  if (view.locked) throw new Error(view.reason);
  if (state.energy < job.energy) throw new Error('Nicht genug Energie für heute. Schließe den Tag ab.');

  const pay = view.pay;
  let next: GameState = {
    ...state,
    energy: state.energy - job.energy,
    cash: round2(state.cash + pay),
    jobsDone: state.jobsDone + 1,
    jobIncomeToday: round2(state.jobIncomeToday + pay),
  };
  next = addXp(next, job.xp);
  return next;
}

/* ------------------------------------------------------------------ */
/* Laden eröffnen / verwalten                                         */
/* ------------------------------------------------------------------ */

export function shopNameFor(type: ShopType, loc: Location): string {
  return type === 'cart' ? `Stand ${loc.name}` : `${loc.name} ${type === 'shop' ? 'Laden' : 'Stand'}`;
}

function starterPrices(type: ShopType, loc: Location): Record<string, number> {
  const prices: Record<string, number> = {};
  for (const id of STARTER_PRODUCTS[type]) {
    const product = getProduct(id);
    prices[id] = suggestedPrice(product, loc);
  }
  return prices;
}

export function openShop(state: GameState, type: ShopType, locationId: string, name?: string): GameState {
  const cfg = SHOP_TYPES[type];
  const loc = getLocation(locationId);
  const level = levelFromXp(state.xp);

  if (level < cfg.requiredLevel) {
    throw new Error(`${cfg.label} braucht Charakterlevel ${cfg.requiredLevel}.`);
  }
  if (state.shops.some((s) => s.locationId === locationId)) {
    throw new Error(`Am Standort ${loc.name} hast du schon einen Betrieb.`);
  }
  if (state.shops.length >= maxShopsForLevel(level)) {
    throw new Error('Du hast die maximale Zahl an Betrieben für dein Level erreicht.');
  }
  if (state.cash < cfg.setupCost) {
    throw new Error(`Nicht genug Geld. ${cfg.label} kostet ${formatMoney(cfg.setupCost)}.`);
  }

  const shop: Shop = {
    id: makeId('shop'),
    name: name?.trim() || shopNameFor(type, loc),
    type,
    locationId,
    decor: 0,
    prices: starterPrices(type, loc),
    staff: [],
    ownerWorks: true,
    openedOnDay: state.day,
  };

  return {
    ...state,
    cash: round2(state.cash - cfg.setupCost),
    shops: [...state.shops, shop],
  };
}

export function upgradeShopToLaden(state: GameState, shopId: string): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  if (shop.type !== 'cart') throw new Error('Dieser Betrieb ist bereits ein Laden.');
  const cfg = SHOP_TYPES.shop;
  const level = levelFromXp(state.xp);
  if (level < cfg.requiredLevel) throw new Error(`Umbau zum Laden braucht Charakterlevel ${cfg.requiredLevel}.`);
  if (state.cash < SHOP_TYPES.cart.upgradeCost) {
    throw new Error(`Nicht genug Geld. Der Umbau kostet ${formatMoney(SHOP_TYPES.cart.upgradeCost)}.`);
  }
  return {
    ...state,
    cash: round2(state.cash - SHOP_TYPES.cart.upgradeCost),
    shops: state.shops.map((s) => (s.id === shopId ? { ...s, type: 'shop' } : s)),
  };
}

export function closeShop(state: GameState, shopId: string): GameState {
  if (!state.shops.some((s) => s.id === shopId)) throw new Error('Betrieb nicht gefunden.');
  return { ...state, shops: state.shops.filter((s) => s.id !== shopId) };
}

export function setPrice(state: GameState, shopId: string, productId: string, price: number | null): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  getProduct(productId);

  const prices = { ...shop.prices };
  if (price === null) {
    delete prices[productId];
  } else {
    if (!Number.isFinite(price) || price <= 0) throw new Error('Der Preis muss größer als 0 sein.');
    if (price > 999) throw new Error('Der Preis ist zu hoch (maximal 999 €).');
    if (!(productId in prices)) {
      if (listedProductIds(shop).length >= slotsForShop(shop, state.skills)) {
        throw new Error('Alle Regalplätze sind belegt. Nimm erst ein Produkt heraus.');
      }
    }
    prices[productId] = round2(price);
  }
  return { ...state, shops: state.shops.map((s) => (s.id === shopId ? { ...s, prices } : s)) };
}

export function setOwnerWorks(state: GameState, shopId: string, works: boolean): GameState {
  if (!state.shops.some((s) => s.id === shopId)) throw new Error('Betrieb nicht gefunden.');
  return {
    ...state,
    shops: state.shops.map((s) => (s.id === shopId ? { ...s, ownerWorks: works } : s)),
  };
}

export function decorUpgradeCost(shop: Shop): number | null {
  const cfg = SHOP_TYPES[shop.type];
  if (shop.decor >= cfg.maxDecor) return null;
  return cfg.decorCosts[shop.decor];
}

export function upgradeDecor(state: GameState, shopId: string): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  const cost = decorUpgradeCost(shop);
  if (cost === null) throw new Error('Die Aufmachung ist auf der höchsten Stufe.');
  if (state.cash < cost) throw new Error(`Nicht genug Geld. Die nächste Stufe kostet ${formatMoney(cost)}.`);
  return {
    ...state,
    cash: round2(state.cash - cost),
    shops: state.shops.map((s) => (s.id === shopId ? { ...s, decor: s.decor + 1 } : s)),
  };
}

export function downgradeDecor(state: GameState, shopId: string): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  if (shop.decor <= 0) throw new Error('Die Aufmachung ist bereits auf Stufe 0.');
  return {
    ...state,
    shops: state.shops.map((s) => (s.id === shopId ? { ...s, decor: s.decor - 1 } : s)),
  };
}

export function hireStaff(state: GameState, shopId: string, tier: 1 | 2 | 3): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  const cfg = SHOP_TYPES[shop.type];
  if (shop.staff.length >= cfg.maxStaff) throw new Error('Die Belegschaft ist voll.');
  const tierCfg = getStaffTier(tier);
  if (state.cash < tierCfg.hireCost) {
    throw new Error(`Nicht genug Geld. Einstellung kostet ${formatMoney(tierCfg.hireCost)}.`);
  }

  const usedNames = new Set(state.shops.flatMap((s) => s.staff.map((m) => m.name)));
  const start = (state.jobsDone + tier * 3 + shop.staff.length * 5) % STAFF_NAMES.length;
  let name = STAFF_NAMES[start];
  for (let i = 0; i < STAFF_NAMES.length; i++) {
    const candidate = STAFF_NAMES[(start + i) % STAFF_NAMES.length];
    if (!usedNames.has(candidate)) {
      name = candidate;
      break;
    }
  }

  const staff: Staff = { id: makeId('staff'), name, tier };
  return {
    ...state,
    cash: round2(state.cash - tierCfg.hireCost),
    shops: state.shops.map((s) => (s.id === shopId ? { ...s, staff: [...s.staff, staff] } : s)),
  };
}

export function fireStaff(state: GameState, shopId: string, staffId: string): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  if (!shop.staff.some((m) => m.id === staffId)) throw new Error('Mitarbeiter nicht gefunden.');
  return {
    ...state,
    shops: state.shops.map((s) =>
      s.id === shopId ? { ...s, staff: s.staff.filter((m) => m.id !== staffId) } : s,
    ),
  };
}

export function upgradeSkill(state: GameState, skill: SkillId): GameState {
  const current = state.skills[skill] ?? 0;
  if (current >= MAX_SKILL_LEVEL) throw new Error('Dieser Skill ist bereits auf der höchsten Stufe.');
  if (state.skillPoints < 1) throw new Error('Keine Skillpunkte übrig. Steige im Level auf.');
  return {
    ...state,
    skillPoints: state.skillPoints - 1,
    skills: { ...state.skills, [skill]: current + 1 },
  };
}

/* ------------------------------------------------------------------ */
/* Tagesabschluss & Offline-Fortschritt                                */
/* ------------------------------------------------------------------ */

export interface EndDayOptions {
  ignoreOwnerWorks?: boolean;
}

/** Schließt den aktuellen Tag ab und liefert den neuen Zustand plus Tagesbericht. */
export function endDayWithReport(
  state: GameState,
  now: number,
  opts: EndDayOptions = {},
): { state: GameState; report: DayReport } {
  let energy = state.energy;
  let ownerShifts = 0;
  const shopResults: ShopDayResult[] = [];

  for (const shop of state.shops) {
    let ownerWorked = false;
    if (!opts.ignoreOwnerWorks && shop.ownerWorks && energy >= 1) {
      ownerWorked = true;
      energy -= 1;
      ownerShifts += 1;
    }
    shopResults.push(simulateShopDay(state, shop, { ownerWorked }));
  }

  const totalRevenue = round2(shopResults.reduce((sum, r) => sum + r.revenue, 0));
  const totalProfit = round2(shopResults.reduce((sum, r) => sum + r.profit, 0));
  const xpGained =
    shopResults.reduce((sum, r) => sum + (r.units > 0 ? XP_PER_SHOP_DAY : 0), 0) +
    ownerShifts * XP_PER_OWNER_SHIFT;

  const report: DayReport = {
    day: state.day,
    shopResults,
    totalRevenue,
    totalProfit,
    cashAfter: round2(state.cash + totalProfit),
    jobIncome: state.jobIncomeToday,
    xpGained,
    ownerShifts,
  };

  let next: GameState = {
    ...state,
    day: state.day + 1,
    cash: report.cashAfter,
    energy: ENERGY_PER_DAY,
    jobIncomeToday: 0,
    xpToday: 0,
    history: [report, ...state.history].slice(0, MAX_HISTORY),
    totalRevenue: round2(state.totalRevenue + totalRevenue),
    totalProfit: round2(state.totalProfit + totalProfit),
    lastSimAt: now,
  };
  next = addXp(next, xpGained);
  return { state: next, report };
}

export function endDay(state: GameState, now: number): { state: GameState; report: DayReport } {
  return endDayWithReport(state, now);
}

/**
 * Simuliert volle Tage, die der Spieler nicht da war (max. MAX_OFFLINE_DAYS).
 * Der Spieler arbeitet in dieser Zeit nicht selbst in den Läden.
 */
export function advanceOffline(
  state: GameState,
  now: number,
): { state: GameState; reports: DayReport[] } {
  const elapsed = Math.floor((now - state.lastSimAt) / DAY_MS);
  const days = Math.max(0, Math.min(MAX_OFFLINE_DAYS, elapsed));
  if (days === 0) return { state, reports: [] };

  let current = state;
  const reports: DayReport[] = [];
  for (let i = 0; i < days; i++) {
    const res = endDayWithReport(current, now, { ignoreOwnerWorks: true });
    current = res.state;
    reports.push(res.report);
  }
  return { state: current, reports };
}

/** Nächster sinnvoller Schritt für das Dashboard. */
export function nextStepHint(state: GameState): string {
  const level = levelFromXp(state.xp);
  if (state.shops.length === 0) {
    if (state.energy === 0) return 'Erledige heute keine Aufträge mehr. Schließe den Tag ab und kaufe morgen deinen ersten Stand.';
    if (state.cash >= SHOP_TYPES.cart.setupCost) return 'Du hast genug Geld für deinen ersten Kramstand. Öffne einen Betrieb und wähle einen Standort.';
    return 'Verdiene Startkapital mit Aufträgen. Ein Kramstand kostet 320 €.';
  }
  const anyUnlisted = state.shops.some((s) => listedProductIds(s).length === 0);
  if (anyUnlisted) return 'Ein Betrieb hat kein Produkt im Sortiment und macht nur Verluste. Lege Preise fest.';
  const anyUnstaffed = state.shops.some((s) => s.staff.length === 0 && !s.ownerWorks);
  if (anyUnstaffed) return 'Ein Betrieb ist weder von dir noch von Personal besetzt. Stelle Personal ein oder arbeite selbst.';
  if (state.shops.some((s) => s.type === 'cart') && level >= SHOP_TYPES.shop.requiredLevel && state.cash < SHOP_TYPES.cart.upgradeCost) {
    return 'Spare 1.150 €, um deinen Kramstand zu einem Laden auszubauen.';
  }
  if (state.shops.some((s) => s.type === 'cart') && level >= SHOP_TYPES.shop.requiredLevel) {
    return 'Du kannst deinen Kramstand zu einem Laden ausbauen. Das verdoppelt etwa die Kapazität.';
  }
  if (state.skillPoints > 0) return 'Du hast Skillpunkte übrig. Investiere sie im Charakter-Tab.';
  if (state.shops.every((s) => s.staff.length === 0) && state.cash >= STAFF_TIERS[0].hireCost) {
    return 'Stelle eine Aushilfe ein. Dann läuft dein Laden auch ohne deine Schicht besser.';
  }
  if (level >= 5 && state.shops.length < maxShopsForLevel(level)) {
    return 'Du darfst einen zweiten Betrieb eröffnen. Ein zweiter Laden bringt mehr als das letzte Dekostück.';
  }
  return 'Feile an Preisen und Sortiment. Prüfe die Vorschau: Bringt eine Preiserhöhung mehr Gewinn?';
}

export function maxShops(state: GameState): number {
  return maxShopsForLevel(levelFromXp(state.xp));
}

export function topLevelUpInfo(state: GameState): { level: number; current: number; needed: number; percent: number } {
  return xpProgress(state.xp);
}
