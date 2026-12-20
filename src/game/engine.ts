import {
  APARTMENT,
  APARTMENT_STAFF_TIERS,
  APPEAL_OWNER_SHIFT,
  BRANCH,
  BRANCH_MANAGERS,
  APPEAL_PER_DECOR_LEVEL,
  CARDS_PER_SKILL,
  CARD_APPEAL_BONUS,
  CARD_CAPACITY_BONUS,
  CARD_RENT_DISCOUNT,
  CARD_VISITOR_BONUS,
  CITY_EVENTS,
  COMPANY_WORK,
  CONTACT_CARDS,
  CRAFT_COST_DISCOUNT,
  EXTRA_CRAFT_DISCOUNT,
  CUSTOMER_TYPES,
  DAY_MS,
  FOCUS_COST,
  FOCUS_MAX,
  FOCUS_REGEN_MS,
  GOAL_JOB_TARGET,
  JOBS,
  JOBS_PER_DAY,
  LEVEL_XP,
  LOCATIONS,
  LOGISTICS_CAPACITY_BONUS,
  MAX_HISTORY,
  MAX_OFFLINE_DAYS,
  OWNER_SHIFT_CAPACITY_BONUS,
  PRICE_FACTOR_INTERCEPT,
  PRICE_FACTOR_MAX,
  PRICE_FACTOR_MIN,
  PRICE_SENSITIVITY,
  PRODUCTS,
  PROJECTS,
  ROASTERY,
  SECOND_SHOP_LEVEL,
  SHOP_TYPES,
  STAFF_NAMES,
  STAFF_TIERS,
  STARTER_PRODUCTS,
  STAT_EFFECT_PER_POINT,
  STAT_MAX,
  STAT_MIN,
  STAT_STEP,
  START_CASH,
  START_DAY,
  THIRD_SHOP_LEVEL,
  TOOL_POINTS_PER_LEVEL,
  TOOL_UNLOCK_COST,
  UNSTAFFED_CAPACITY_FACTOR,
  WEEKLY_PROJECTS,
  XP_GOAL,
  XP_PER_DECOR,
  XP_PER_OPEN_SHOP,
  XP_PER_OWNER_SHIFT,
  XP_PER_SHOP_DAY,
  XP_PER_UPGRADE,
} from './data';
import { defaultNpcs, npcDemandFactor, npcOverflowJobForDay } from './npcs';
import type {
  ApartmentStaff,
  ApartmentStaffTierInfo,
  BrakeAction,
  BranchCard,
  BranchCardOption,
  BranchManagerProfile,
  BranchManagerState,
  BranchOneDayEffect,
  CityEvent,
  CompanyWorkResult,
  ContactCard,
  CustomerTypeId,
  CustomerVoice,
  DailyGoal,
  DayReport,
  ExtraToolId,
  GameState,
  JobMode,
  JobResult,
  JobType,
  Location,
  NpcJobResult,
  Product,
  ProjectInfo,
  RoasteryState,
  Shop,
  ShopDayResult,
  ShopType,
  SkillId,
  Staff,
  StatGain,
  WeeklyProjectInfo,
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

export function formatPrice(n: number): string {
  return `${n.toFixed(2).replace('.', ',')} €`;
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

export function getJob(id: string): JobType {
  const j = JOBS.find((x) => x.id === id);
  if (!j) throw new Error(`Unbekannter Auftrag: ${id}`);
  return j;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/* ------------------------------------------------------------------ */
/* Level & Werkzeuge                                                   */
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
  if (level >= THIRD_SHOP_LEVEL) return 3;
  if (level >= SECOND_SHOP_LEVEL) return 2;
  return 1;
}

export function slotsForShop(shop: Shop, tools: Record<SkillId, boolean>): number {
  const base = SHOP_TYPES[shop.type].baseSlots;
  return base + (tools.logistics ? 1 : 0);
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
/* Startzustand & Fokus                                                */
/* ------------------------------------------------------------------ */

export function createInitialState(now: number, playerName = 'Chef'): GameState {
  return {
    version: 2,
    playerName,
    day: START_DAY,
    cash: START_CASH,
    focus: FOCUS_MAX,
    focusUpdatedAt: now,
    xp: 0,
    skillPoints: 0,
    tools: { sales: false, craft: false, logistics: false, finance: false },
    shops: [],
    history: [],
    jobsDone: 0,
    jobsDoneToday: 0,
    totalRevenue: 0,
    totalProfit: 0,
    lastSimAt: now,
    jobIncomeToday: 0,
    xpToday: 0,
    dailyGoal: null,
    onboardingStep: 0,
    tutorialDone: false,
    lastJobResult: null,
    cards: [],
    jobStreak: { sales: 0, craft: 0, logistics: 0, finance: 0 },
    weeklyProject: null,
    roastery: null,
    extraTools: { marginEye: false, craftKit: false },
    stats: initialStats(),
    training: initialTraining(),
    apartment: { level: 1, staff: [] },
    companyShifts: 0,
    lastWork: null,
    npcs: defaultNpcs(),
    branchCards: [],
    lastNpcJob: null,
  };
}

/** Alle Fähigkeiten starten bei 1. */
export function initialStats(): Record<SkillId, number> {
  return { sales: STAT_MIN, craft: STAT_MIN, logistics: STAT_MIN, finance: STAT_MIN };
}

export function initialTraining(): Record<SkillId, number> {
  return { sales: 0, craft: 0, logistics: 0, finance: 0 };
}

/** Füllt Fokuspunkte nach, die durch Zeit vergangen sind (1 pro 30 Minuten). */
export function refreshFocus(state: GameState, now: number): GameState {
  if (state.focus >= FOCUS_MAX) {
    return state.focusUpdatedAt === now ? state : { ...state, focusUpdatedAt: now };
  }
  const elapsed = Math.max(0, now - state.focusUpdatedAt);
  const gained = Math.floor(elapsed / FOCUS_REGEN_MS);
  if (gained <= 0) return state;
  const focus = Math.min(FOCUS_MAX, state.focus + gained);
  if (focus >= FOCUS_MAX) {
    return { ...state, focus, focusUpdatedAt: now };
  }
  return { ...state, focus, focusUpdatedAt: state.focusUpdatedAt + gained * FOCUS_REGEN_MS };
}

/** Restzeit bis zum nächsten Fokuspunkt in Millisekunden (0, wenn voll). */
export function focusRegenRemainingMs(state: GameState, now: number): number {
  if (state.focus >= FOCUS_MAX) return 0;
  const elapsed = Math.max(0, now - state.focusUpdatedAt);
  return Math.max(0, FOCUS_REGEN_MS - (elapsed % FOCUS_REGEN_MS));
}

/** XP hinzufügen und Levelaufstiege in Werkzeugpunkte umwandeln. */
export function addXp(state: GameState, amount: number): GameState {
  const before = levelFromXp(state.xp);
  const xp = state.xp + amount;
  const after = levelFromXp(xp);
  return {
    ...state,
    xp,
    skillPoints: state.skillPoints + Math.max(0, after - before) * TOOL_POINTS_PER_LEVEL,
    xpToday: state.xpToday + amount,
  };
}

/* ------------------------------------------------------------------ */
/* Onboarding                                                          */
/* ------------------------------------------------------------------ */

export function advanceOnboarding(state: GameState, step: number): GameState {
  if (state.onboardingStep <= step) return { ...state, onboardingStep: step + 1 };
  return state;
}

export function skipOnboarding(state: GameState): GameState {
  return { ...state, onboardingStep: 5 };
}

export function completeTutorial(state: GameState): GameState {
  return state.tutorialDone ? state : { ...state, tutorialDone: true };
}

/* ------------------------------------------------------------------ */
/* Tages-Simulation eines Ladens                                       */
/* ------------------------------------------------------------------ */

export interface SimulateOptions {
  ownerWorked: boolean;
}

export function shopCapacity(
  shop: Shop,
  tools: Record<SkillId, boolean>,
  ownerWorked: boolean,
  logisticsStat = STAT_MIN,
  staffedByManager = false,
): number {
  const cfg = SHOP_TYPES[shop.type];
  const staffCapacity = shop.staff.reduce((sum, s) => sum + getStaffTier(s.tier).capacityBonus, 0);
  let cap = cfg.baseCapacity * (tools.logistics ? 1 + LOGISTICS_CAPACITY_BONUS : 1) + staffCapacity;
  if (shop.staff.length === 0 && !ownerWorked && !staffedByManager) cap *= UNSTAFFED_CAPACITY_FACTOR;
  if (ownerWorked) cap *= 1 + OWNER_SHIFT_CAPACITY_BONUS;
  if (shop.dayBoost === 'logistics') cap *= 1 + CARD_CAPACITY_BONUS;
  cap *= 1 + STAT_EFFECT_PER_POINT * (Math.max(STAT_MIN, logisticsStat) - 1);
  return Math.round(cap);
}

export function shopAppeal(shop: Shop, ownerWorked: boolean, salesStat = STAT_MIN, staffedByManager = false): number {
  let appeal = 1 + APPEAL_PER_DECOR_LEVEL * shop.decor;
  appeal += shop.staff.reduce((sum, s) => sum + getStaffTier(s.tier).serviceBonus, 0);
  if (shop.staff.length === 0 && !ownerWorked && !staffedByManager) appeal -= 0.05;
  if (ownerWorked) appeal += APPEAL_OWNER_SHIFT;
  if (shop.dayBoost === 'craft') appeal += CARD_APPEAL_BONUS;
  appeal += STAT_EFFECT_PER_POINT * (Math.max(STAT_MIN, salesStat) - 1);
  return Math.max(0.5, appeal);
}

/* ------------------------------------------------------------------ */
/* Fähigkeiten & Appartement (Runde 9)                                 */
/* ------------------------------------------------------------------ */

/** Erhöht eine Fähigkeit bis max. 10 (durch Training). */
export function trainStat(state: GameState, stat: SkillId, points: number): { state: GameState; gain: StatGain | null } {
  if (!(stat in state.stats)) throw new Error('Unbekannte Fähigkeit.');
  if (!Number.isFinite(points) || points <= 0) return { state, gain: null };
  const from = Math.min(STAT_MAX, Math.max(STAT_MIN, Math.round(state.stats[stat])));
  if (from >= STAT_MAX) {
    return { state: state.training[stat] === 0 ? state : { ...state, training: { ...state.training, [stat]: 0 } }, gain: null };
  }
  let value = from;
  let progress = Math.max(0, Math.floor(state.training[stat])) + Math.floor(points);
  while (progress >= STAT_STEP && value < STAT_MAX) {
    progress -= STAT_STEP;
    value += 1;
  }
  if (value >= STAT_MAX) progress = 0;
  const next: GameState = {
    ...state,
    stats: { ...state.stats, [stat]: value },
    training: { ...state.training, [stat]: progress },
  };
  return { state: next, gain: value > from ? { stat, from, to: value } : null };
}

export function apartmentSlots(level: number): number {
  return APARTMENT.baseSlots + (Math.max(1, level) - 1) * APARTMENT.slotsPerLevel;
}

/** Kosten für den Ausbau von der aktuellen Stufe auf die nächste; null auf höchster Stufe. */
export function apartmentUpgradeCost(level: number): number | null {
  if (level >= APARTMENT.maxLevel) return null;
  return APARTMENT.upgradeCosts[level - 1] ?? null;
}

export function getApartmentStaffTier(tier: 1 | 2 | 3): ApartmentStaffTierInfo {
  const t = APARTMENT_STAFF_TIERS.find((x) => x.tier === tier);
  if (!t) throw new Error(`Unbekannte Personalstufe: ${tier}`);
  return t;
}

export function apartmentWagePerDay(apartment: GameState['apartment']): number {
  return round2(apartment.staff.reduce((sum, m) => sum + getApartmentStaffTier(m.tier).wage, 0));
}

export function hireApartmentStaff(state: GameState, stat: SkillId, tier: 1 | 2 | 3): GameState {
  if (!(stat in state.stats)) throw new Error('Unbekannte Fähigkeit.');
  const tierCfg = getApartmentStaffTier(tier);
  if (state.apartment.staff.length >= apartmentSlots(state.apartment.level)) {
    throw new Error('Im Appartement sind keine Plätze mehr frei. Baue es aus oder entlasse Personal.');
  }
  if (state.cash < tierCfg.hireCost) {
    throw new Error(`Nicht genug Geld. Einstellung kostet ${formatMoney(tierCfg.hireCost)}.`);
  }
  const usedNames = new Set(state.apartment.staff.map((m) => m.name));
  const start = (state.jobsDone + tier * 3 + state.apartment.staff.length * 5 + state.companyShifts) % STAFF_NAMES.length;
  let name = STAFF_NAMES[start];
  for (let i = 0; i < STAFF_NAMES.length; i++) {
    const candidate = STAFF_NAMES[(start + i) % STAFF_NAMES.length];
    if (!usedNames.has(candidate)) {
      name = candidate;
      break;
    }
  }
  const member: ApartmentStaff = { id: makeId('apt'), name, stat, tier };
  return {
    ...state,
    cash: round2(state.cash - tierCfg.hireCost),
    apartment: { ...state.apartment, staff: [...state.apartment.staff, member] },
  };
}

export function fireApartmentStaff(state: GameState, staffId: string): GameState {
  if (!state.apartment.staff.some((m) => m.id === staffId)) throw new Error('Mitarbeiter nicht gefunden.');
  return {
    ...state,
    apartment: { ...state.apartment, staff: state.apartment.staff.filter((m) => m.id !== staffId) },
  };
}

export function upgradeApartment(state: GameState): GameState {
  const cost = apartmentUpgradeCost(state.apartment.level);
  if (cost === null) throw new Error('Das Appartement ist auf der höchsten Stufe.');
  if (state.cash < cost) throw new Error(`Nicht genug Geld. Der Ausbau kostet ${formatMoney(cost)}.`);
  const level = (state.apartment.level + 1) as 1 | 2 | 3;
  return {
    ...state,
    cash: round2(state.cash - cost),
    apartment: { ...state.apartment, level },
  };
}

/** Eigene Arbeit im Unternehmen: kostet 1 Fokus, gibt XP und Training auf Verkauf und Logistik. */
export function workInCompany(state: GameState, now: number): GameState {
  if (state.shops.length === 0) {
    throw new Error('Du brauchst zuerst einen eigenen Betrieb, um im Unternehmen zu arbeiten.');
  }
  const refreshed = refreshFocus(state, now);
  if (refreshed.focus < FOCUS_COST) {
    throw new Error('Kein Fokus übrig. Warte 30 Minuten auf den nächsten Punkt oder schließe den Tag ab.');
  }
  const start = refreshed.focus >= FOCUS_MAX ? now : refreshed.focusUpdatedAt;
  let next: GameState = {
    ...refreshed,
    focus: refreshed.focus - FOCUS_COST,
    focusUpdatedAt: start,
    companyShifts: refreshed.companyShifts + 1,
  };
  const gains: StatGain[] = [];
  for (const [stat, points] of Object.entries(COMPANY_WORK.training)) {
    const res = trainStat(next, stat as SkillId, points ?? 0);
    next = res.state;
    if (res.gain) gains.push(res.gain);
  }
  next = addXp(next, COMPANY_WORK.xp);
  const result: CompanyWorkResult = {
    xp: COMPANY_WORK.xp,
    training: { ...COMPANY_WORK.training },
    statGains: gains,
  };
  return { ...next, lastWork: result };
}

export function getStaffTier(tier: 1 | 2 | 3) {
  const t = STAFF_TIERS.find((x) => x.tier === tier);
  if (!t) throw new Error(`Unbekannte Personalstufe: ${tier}`);
  return t;
}

/* ------------------------------------------------------------------ */
/* Stadtpuls (D3)                                                      */
/* ------------------------------------------------------------------ */

export function weekIndexOfDay(day: number): number {
  return Math.max(0, Math.floor((day - 1) / 7));
}

export interface CityPulseInfo {
  event: CityEvent;
  weekIndex: number;
  eventDay: number;
  activeToday: boolean;
  daysUntil: number;
}

/** Das Stadtpuls-Event der laufenden Woche und wie viele Tage es noch hin ist. */
export function cityPulseForDay(day: number): CityPulseInfo {
  const weekIndex = weekIndexOfDay(day);
  const event = CITY_EVENTS[weekIndex % CITY_EVENTS.length];
  const eventDay = weekIndex * 7 + event.dayOffset;
  const activeToday = day === eventDay;
  let daysUntil: number;
  if (activeToday) {
    daysUntil = 0;
  } else if (day < eventDay) {
    daysUntil = eventDay - day;
  } else {
    const nextWeek = weekIndex + 1;
    const nextEvent = CITY_EVENTS[nextWeek % CITY_EVENTS.length];
    daysUntil = nextWeek * 7 + nextEvent.dayOffset - day;
  }
  return { event, weekIndex, eventDay, activeToday, daysUntil };
}

/** Das Event, das heute an diesem Standort läuft (oder null). */
export function eventForLocationOnDay(day: number, locationId: string): CityEvent | null {
  const pulse = cityPulseForDay(day);
  if (!pulse.activeToday) return null;
  return pulse.event.locationIds.includes(locationId) ? pulse.event : null;
}

/** Kundenmix am Standort für einen Tag inkl. Event-Verschiebung. */
export function locationMixForDay(loc: Location, day: number): Record<CustomerTypeId, number> {
  const event = eventForLocationOnDay(day, loc.id);
  if (!event) return loc.mix;
  const mix = { ...loc.mix };
  for (const t of CUSTOMER_TYPES) {
    mix[t.id] = clamp(mix[t.id] + (event.mixShift[t.id] ?? 0), 0, 1);
  }
  return mix;
}

/** Wirksame Fußgängerzahl am Standort inkl. NPC-, Spielerkonkurrenz und Stadtpuls. */
export function effectiveVisitors(state: GameState, loc: Location): number {
  const otherPlayerShops = state.shops.filter((s) => s.locationId === loc.id).length - 1;
  const npcFactor = 1 - 0.1 * loc.competition;
  const playerFactor = 1 / (1 + 0.5 * Math.max(0, otherPlayerShops));
  const event = eventForLocationOnDay(state.day, loc.id);
  const eventFactor = event ? event.trafficFactor : 1;
  return loc.footTraffic * npcFactor * playerFactor * eventFactor;
}

/** Gewichteter Preisfaktor für ein Produkt an einem Standort. */
export function priceFactorFor(
  product: Product,
  loc: Location,
  price: number,
  mix: Record<CustomerTypeId, number> = loc.mix,
): number {
  const ref = referencePrice(product, loc);
  const ratio = price / ref;
  let num = 0;
  let den = 0;
  for (const t of CUSTOMER_TYPES) {
    const weight = mix[t.id] * product.affinity[t.id];
    const pf = clamp(PRICE_FACTOR_INTERCEPT - ratio * PRICE_SENSITIVITY[t.id], PRICE_FACTOR_MIN, PRICE_FACTOR_MAX);
    num += weight * pf;
    den += weight;
  }
  return den > 0 ? num / den : clamp(PRICE_FACTOR_INTERCEPT - ratio, PRICE_FACTOR_MIN, PRICE_FACTOR_MAX);
}

export function simulateShopDay(state: GameState, shop: Shop, opts: SimulateOptions): ShopDayResult {
  const loc = getLocation(shop.locationId);
  const cfg = SHOP_TYPES[shop.type];
  const manager = shop.manager ?? null;
  const profile = manager ? getBranchProfile(manager.profileId) : null;
  // D1: Eine Filiale läuft selbst. Der Spieler arbeitet dort nicht, die Leitung ist immer vor Ort.
  const ownerWorked = opts.ownerWorked && !manager;

  const mix = locationMixForDay(loc, state.day);
  let visitors = effectiveVisitors(state, loc);
  if (shop.dayBoost === 'sales') visitors *= 1 + CARD_VISITOR_BONUS;
  const usesOwnRoast = !!state.roastery && 'coffee' in shop.prices && roasteryCupsPerShop(state) > 0;
  let appeal =
    shopAppeal(shop, ownerWorked, state.stats.sales, !!manager) +
    (usesOwnRoast && state.roastery ? roasteryAppealBonus(state.roastery) : 0);
  let capacity = shopCapacity(shop, state.tools, ownerWorked, state.stats.logistics, !!manager);
  if (manager && profile) {
    appeal += profile.appealBonus + (manager.oneDay?.appealDelta ?? 0);
    capacity *= 1 + profile.capacityBonus;
    if (manager.oneDay?.capacityFactor) capacity *= manager.oneDay.capacityFactor;
    capacity = Math.round(capacity);
  }

  const listed = listedProductIds(shop)
    .map((id) => getProduct(id))
    .filter((p) => typeof shop.prices[p.id] === 'number' && shop.prices[p.id] > 0);

  const weighted = listed.map((product) => {
    const affinity = CUSTOMER_TYPES.reduce(
      (sum, t) => sum + mix[t.id] * product.affinity[t.id],
      0,
    );
    return { product, weight: product.popularity * affinity };
  });
  const sumWeight = weighted.reduce((sum, w) => sum + w.weight, 0);

  interface Raw {
    product: Product;
    price: number;
    ratio: number;
    demand: number;
  }
  const raw: Raw[] = [];
  if (listed.length > 0 && sumWeight > 0) {
    for (const { product, weight } of weighted) {
      const price = shop.prices[product.id];
      const share = weight / sumWeight;
      const priceFactor = priceFactorFor(product, loc, price, mix);
      // E1: NPC-Konkurrenz am selben Standort (nur für feste Läden, nicht für Kramstände).
      const demand = visitors * appeal * share * priceFactor * npcDemandFactor(state, shop, product, price);
      raw.push({ product, price, ratio: price / referencePrice(product, loc), demand });
    }
  }

  const rawDemand = raw.reduce((sum, r) => sum + r.demand, 0);
  const scale = rawDemand > 0 ? Math.min(1, capacity / rawDemand) : 0;

  let lines = raw.map((r) => {
    const units = r.demand * scale;
    return {
      productId: r.product.id,
      name: r.product.name,
      price: r.price,
      units,
      revenue: units * r.price,
      margin: units * (r.price - r.product.cost),
    };
  });

  // D1: Das Lagerbudget begrenzt, wie viel Ware die Filiale pro Tag einkaufen darf.
  let budgetLimited = false;
  if (manager && profile) {
    const budget = round2(Math.max(0, manager.stockBudget) * profile.budgetFactor);
    const cogsBefore = lines.reduce((sum, l) => sum + l.units * getProduct(l.productId).cost, 0);
    if (cogsBefore > budget + 0.0001) {
      const budgetScale = budget / cogsBefore;
      lines = lines.map((l) => ({
        ...l,
        units: l.units * budgetScale,
        revenue: l.revenue * budgetScale,
        margin: l.margin * budgetScale,
      }));
      budgetLimited = true;
    }
  }

  const units = lines.reduce((sum, l) => sum + l.units, 0);
  const revenue = round2(lines.reduce((sum, l) => sum + l.revenue, 0));
  let roastSaving = 0;
  if (usesOwnRoast && state.roastery) {
    const coffeeLine = lines.find((l) => l.productId === 'coffee');
    if (coffeeLine) {
      const cups = Math.min(coffeeLine.units, roasteryCupsPerShop(state));
      roastSaving = round2(cups * (getProduct('coffee').cost - roastCostPerCup(state.roastery)));
    }
  }
  const cogs = round2(lines.reduce((sum, l) => sum + l.units * getProduct(l.productId).cost, 0) - roastSaving);
  // Finanzen-Fähigkeit senkt Miete, Löhne und Unterhalt (je Punkt über 1 um 2 %).
  const financeFactor = 1 - STAT_EFFECT_PER_POINT * (Math.max(STAT_MIN, state.stats.finance) - 1);
  // D1: Das Profil der Filialleitung verändert die laufenden Kosten.
  const costFactor = profile?.costFactor ?? 1;
  const rent = round2(loc.rent * (shop.dayBoost === 'finance' ? 1 - CARD_RENT_DISCOUNT : 1) * financeFactor * costFactor);
  const wages = round2(shop.staff.reduce((sum, s) => sum + getStaffTier(s.tier).wage, 0) * financeFactor * costFactor);
  const upkeep = round2(shop.decor * cfg.upkeepPerDecorLevel * financeFactor * costFactor);
  const managerWage = profile ? round2(profile.wage * financeFactor) : 0;
  const profit = round2(revenue - cogs - rent - wages - upkeep - managerWage);
  const demand = round2(rawDemand);
  const lostUnits = Math.max(0, rawDemand - units);

  const unstaffed = shop.staff.length === 0 && !ownerWorked && !manager;
  const lostShare = rawDemand > 0 ? Math.max(0, rawDemand - capacity) / rawDemand : 0;
  const avgRatio =
    units > 0
      ? raw.reduce((sum, r) => sum + r.ratio * r.demand * scale, 0) / units
      : raw.length > 0
        ? raw.reduce((sum, r) => sum + r.ratio, 0) / raw.length
        : 1;
  const satisfaction = clamp(
    Math.round(68 + (appeal - 1) * 100 - lostShare * 45 - Math.max(0, avgRatio - 1.15) * 100 - (unstaffed ? 8 : 0)),
    0,
    100,
  );

  return {
    shopId: shop.id,
    name: shop.name,
    type: shop.type,
    locationName: loc.name,
    revenue,
    cogs,
    rent,
    wages,
    upkeep,
    profit,
    units: Math.round(units * 10) / 10,
    demand,
    capacity,
    lostUnits: Math.round(lostUnits * 10) / 10,
    visitors: Math.round(visitors * 10) / 10,
    unstaffed,
    ownerWorked,
    satisfaction,
    managerWage,
    budgetLimited,
    lines: lines.map((l) => ({
      ...l,
      units: Math.round(l.units * 10) / 10,
      revenue: round2(l.revenue),
      margin: round2(l.margin),
    })),
  };
}

/** Vorschau für heute: rechnet mit dem aktuellen Fokusvorrat, ohne etwas zu verändern. */
export function previewShopToday(state: GameState, shop: Shop): ShopDayResult {
  return simulateShopDay(state, shop, { ownerWorked: shop.ownerWorks && state.focus >= FOCUS_COST });
}

export interface ShopPatch {
  priceMultiplier?: number;
  decor?: number;
  ownerWorks?: boolean;
}

/** Wendet einen Änderungsvorschlag nur für die Vorschau an (Live-Vorschau A1). */
export function applyShopPatch(shop: Shop, patch: ShopPatch): Shop {
  let prices = shop.prices;
  if (patch.priceMultiplier && patch.priceMultiplier !== 1) {
    prices = {};
    for (const id of listedProductIds(shop)) {
      prices[id] = Math.max(0.05, roundTo5Cents(shop.prices[id] * patch.priceMultiplier));
    }
  }
  return {
    ...shop,
    prices,
    decor: patch.decor ?? shop.decor,
    ownerWorks: patch.ownerWorks ?? shop.ownerWorks,
  };
}

export function previewShopWith(state: GameState, shop: Shop, patch: ShopPatch): ShopDayResult {
  const nextShop = applyShopPatch(shop, patch);
  return simulateShopDay(state, nextShop, { ownerWorked: nextShop.ownerWorks && state.focus >= FOCUS_COST });
}

/* ------------------------------------------------------------------ */
/* Kundenstimmen & Bremse                                              */
/* ------------------------------------------------------------------ */

export function customerVoices(state: GameState, shop: Shop, res?: ShopDayResult): CustomerVoice[] {
  const r = res ?? previewShopToday(state, shop);
  const loc = getLocation(shop.locationId);
  const listed = listedProductIds(shop);
  const ratios = listed.map((id) => shop.prices[id] / referencePrice(getProduct(id), loc));
  const maxRatio = ratios.length > 0 ? Math.max(...ratios) : 0;
  const lostShare = r.demand > 0 ? r.lostUnits / r.demand : 0;
  const voices: CustomerVoice[] = [];
  const add = (type: CustomerTypeId, text: string) => {
    if (voices.some((v) => v.type === type && v.text === text)) return;
    const info = CUSTOMER_TYPES.find((c) => c.id === type)!;
    voices.push({ type, label: info.label, text });
  };

  if (r.lostUnits > 0.5) add('eilig', lostShare > 0.25 ? 'Alles weg!' : 'Zu langsam!');
  if (maxRatio > 1.25) add('schnaeppchen', 'Zu teuer!');
  if (shop.decor === 0 && locationMixForDay(loc, state.day).geniesser >= 0.3) add('geniesser', 'Kein Platz!');
  if (r.unstaffed) add('eilig', 'Zu langsam!');
  if (shop.type === 'shop') {
    const tooPricey = listed.some((id) => {
      const p = getProduct(id);
      return npcDemandFactor(state, shop, p, shop.prices[id]) < 0.999;
    });
    if (tooPricey) add('schnaeppchen', 'Beim Nachbarn billiger!');
  }
  if (voices.length === 0) {
    add('geniesser', 'Genau richtig!');
    add('eilig', 'Schnell bedient.');
  }
  return voices.slice(0, 3);
}

export interface BrakeInfo {
  text: string;
  /** Geschätzter Gewinnverlust in € pro Tag (0, wenn unbekannt) */
  loss: number;
  kind: 'soldout' | 'unstaffed' | 'lowDemand' | 'empty' | 'ok' | 'budget';
}

export function mainBrake(state: GameState, shop: Shop, res?: ShopDayResult): BrakeInfo {
  const r = res ?? previewShopToday(state, shop);
  if (listedProductIds(shop).length === 0) {
    return { kind: 'empty', text: 'Kein Produkt im Sortiment. Der Betrieb macht nur Verluste.', loss: 0 };
  }
  const avgMargin = r.units > 0 ? (r.revenue - r.cogs) / r.units : 0;
  if (r.budgetLimited) {
    const loss = round2(r.lostUnits * Math.max(0.5, avgMargin));
    return {
      kind: 'budget',
      text: `Das Lagerbudget bremst: ${Math.round(r.lostUnits)} Verkäufe blieben liegen, weil die Filiale nicht mehr Ware einkaufen durfte.`,
      loss,
    };
  }
  if (r.lostUnits > 0.5) {
    const loss = round2(r.lostUnits * Math.max(0.5, avgMargin));
    return {
      kind: 'soldout',
      text: `${Math.round(r.lostUnits)} Verkäufe blieben liegen, weil die Kapazität nicht reichte.`,
      loss,
    };
  }
  if (r.unstaffed) {
    const loss = round2(r.capacity * 0.25 * Math.max(0.5, avgMargin));
    return {
      kind: 'unstaffed',
      text: 'Niemand war da. Der Betrieb lief nur mit 75 % Kapazität.',
      loss,
    };
  }
  if (r.demand < r.capacity * 0.8) {
    return {
      kind: 'lowDemand',
      text: 'Zu wenig Nachfrage. Preis oder Aufmachung bremsen.',
      loss: 0,
    };
  }
  return { kind: 'ok', text: 'Nichts bremst. Der Betrieb läuft rund.', loss: 0 };
}

/* ------------------------------------------------------------------ */
/* Fokus-Auftragsbrett                                                 */
/* ------------------------------------------------------------------ */

/** Drei Auftragskarten pro Tag, rotierend aus den vier Zweigen. */
export function jobBoardForDay(day: number): JobType[] {
  const start = ((day - 1) % JOBS.length + JOBS.length) % JOBS.length;
  return Array.from({ length: JOBS_PER_DAY }, (_, i) => JOBS[(start + i) % JOBS.length]);
}

export function doJob(
  state: GameState,
  jobId: string,
  mode: JobMode,
  now: number,
  rng: () => number = Math.random,
): GameState {
  const job = getJob(jobId);
  if (!jobBoardForDay(state.day).some((j) => j.id === jobId)) {
    throw new Error('Dieser Auftrag steht heute nicht auf dem Brett.');
  }
  const refreshed = refreshFocus(state, now);
  if (refreshed.focus < FOCUS_COST) {
    throw new Error('Kein Fokus übrig. Warte 30 Minuten auf den nächsten Punkt oder schließe den Tag ab.');
  }
  const start = refreshed.focus >= FOCUS_MAX ? now : refreshed.focusUpdatedAt;

  let success = true;
  let pay: number;
  let xp: number;
  if (mode === 'safe') {
    pay = job.safePay;
    xp = job.safeXp;
  } else {
    success = rng() < job.chance;
    pay = success ? job.riskyPay : job.riskyFailPay;
    xp = success ? job.riskyXp : job.riskyFailXp;
  }

  const pulse = cityPulseForDay(state.day);
  if (pulse.activeToday) {
    pay += pulse.event.jobBonusPay;
    xp += pulse.event.jobBonusXp;
  }

  const result: JobResult = { jobId: job.id, title: job.title, mode, success, pay, xp };
  let next: GameState = {
    ...refreshed,
    focus: refreshed.focus - FOCUS_COST,
    focusUpdatedAt: start,
    cash: round2(refreshed.cash + pay),
    jobsDone: refreshed.jobsDone + 1,
    jobsDoneToday: refreshed.jobsDoneToday + 1,
    jobIncomeToday: round2(refreshed.jobIncomeToday + pay),
    lastJobResult: result,
  };
  // B2: Zwei erfolgreiche Aufträge derselben Art bringen eine Kontaktkarte.
  if (mode === 'safe' || success) {
    const streak = (next.jobStreak[job.id] ?? 0) + 1;
    if (streak >= CARDS_PER_SKILL) {
      const card: ContactCard = { id: makeId('card'), skill: job.id, earnedOnDay: state.day, used: false };
      next = {
        ...next,
        cards: [...next.cards, card],
        jobStreak: { ...next.jobStreak, [job.id]: 0 },
      };
    } else {
      next = { ...next, jobStreak: { ...next.jobStreak, [job.id]: streak } };
    }
  }
  next = addXp(next, xp);
  next = advanceOnboarding(next, 0);
  return next;
}

/* ------------------------------------------------------------------ */
/* Kontaktkarten (B2)                                                  */
/* ------------------------------------------------------------------ */

export function cardInfo(skill: SkillId): { title: string; description: string } {
  return CONTACT_CARDS[skill];
}

/** Setzt eine Kontaktkarte in einem Betrieb ein. Sie gilt für den nächsten Tagesabschluss. */
export function useContactCard(state: GameState, shopId: string, cardId: string): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  const card = state.cards.find((c) => c.id === cardId);
  if (!card || card.used) throw new Error('Kontaktkarte nicht gefunden.');
  if (shop.dayBoost) throw new Error('In diesem Betrieb ist schon eine Kontaktkarte aktiv.');
  return {
    ...state,
    cards: state.cards.map((c) => (c.id === cardId ? { ...c, used: true } : c)),
    shops: state.shops.map((s) => (s.id === shopId ? { ...s, dayBoost: card.skill } : s)),
  };
}

/* ------------------------------------------------------------------ */
/* Laden eröffnen / verwalten                                         */
/* ------------------------------------------------------------------ */

export function shopNameFor(type: ShopType, loc: Location): string {
  return type === 'cart' ? `Stand ${loc.name}` : `${loc.name} Laden`;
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
    dayBoost: null,
    prices: starterPrices(type, loc),
    staff: [],
    ownerWorks: true,
    openedOnDay: state.day,
    manager: null,
  };

  let next: GameState = {
    ...state,
    cash: round2(state.cash - cfg.setupCost),
    shops: [...state.shops, shop],
  };
  next = addXp(next, XP_PER_OPEN_SHOP);
  next = advanceOnboarding(next, 1);
  return next;
}

export function upgradeCostFor(state: GameState, shop: Shop): number {
  const base = SHOP_TYPES[shop.type].upgradeCost;
  const toolFactor = state.tools.craft ? (1 - CRAFT_COST_DISCOUNT) * (state.extraTools.craftKit ? 1 - EXTRA_CRAFT_DISCOUNT : 1) : 1;
  const statFactor = 1 - STAT_EFFECT_PER_POINT * (Math.max(STAT_MIN, state.stats.craft) - 1);
  return round2(base * toolFactor * statFactor);
}

export function upgradeShopToLaden(state: GameState, shopId: string): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  if (shop.type !== 'cart') throw new Error('Dieser Betrieb ist bereits ein Laden.');
  const cfg = SHOP_TYPES.shop;
  const level = levelFromXp(state.xp);
  if (level < cfg.requiredLevel) throw new Error(`Umbau zum Laden braucht Charakterlevel ${cfg.requiredLevel}.`);
  const cost = upgradeCostFor(state, shop);
  if (state.cash < cost) {
    throw new Error(`Nicht genug Geld. Der Umbau kostet ${formatMoney(cost)}.`);
  }
  let next: GameState = {
    ...state,
    cash: round2(state.cash - cost),
    shops: state.shops.map((s) => (s.id === shopId ? { ...s, type: 'shop' } : s)),
  };
  next = addXp(next, XP_PER_UPGRADE);
  return next;
}

export function closeShop(state: GameState, shopId: string): GameState {
  if (!state.shops.some((s) => s.id === shopId)) throw new Error('Betrieb nicht gefunden.');
  return {
    ...state,
    shops: state.shops.filter((s) => s.id !== shopId),
    branchCards: (state.branchCards ?? []).filter((c) => c.shopId !== shopId),
  };
}

export function moveShop(state: GameState, shopId: string, newLocationId: string): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  const newLoc = getLocation(newLocationId);
  const oldLoc = getLocation(shop.locationId);
  if (shop.locationId === newLocationId) throw new Error('Der Betrieb steht bereits an diesem Standort.');
  if (state.shops.some((s) => s.locationId === newLocationId)) {
    throw new Error(`Am Standort ${newLoc.name} hast du schon einen Betrieb.`);
  }
  const cost = SHOP_TYPES[shop.type].moveCost;
  if (state.cash < cost) {
    throw new Error(`Nicht genug Geld. Der Umzug kostet ${formatMoney(cost)}.`);
  }
  const prices: Record<string, number> = {};
  for (const id of listedProductIds(shop)) {
    prices[id] = suggestedPrice(getProduct(id), newLoc);
  }
  const renamed = shop.name === shopNameFor(shop.type, oldLoc) ? shopNameFor(shop.type, newLoc) : shop.name;
  return {
    ...state,
    cash: round2(state.cash - cost),
    shops: state.shops.map((s) =>
      s.id === shopId
        ? {
            ...s,
            locationId: newLocationId,
            prices: s.manager ? branchPrices(s.manager.products, newLoc, s.manager.priceLevel) : prices,
            name: renamed,
          }
        : s,
    ),
  };
}

export function setPrice(state: GameState, shopId: string, productId: string, price: number | null): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  getProduct(productId);
  if (shop.manager) {
    throw new Error('Die Filiale stellt ihre Preise selbst. Ändere das Preisniveau unter Geschäfte → Filialen.');
  }

  const prices = { ...shop.prices };
  if (price === null) {
    delete prices[productId];
  } else {
    if (!Number.isFinite(price) || price <= 0) throw new Error('Der Preis muss größer als 0 sein.');
    if (price > 999) throw new Error('Der Preis ist zu hoch (maximal 999 €).');
    if (!(productId in prices)) {
      if (listedProductIds(shop).length >= slotsForShop(shop, state.tools)) {
        throw new Error('Alle Regalplätze sind belegt. Nimm erst ein Produkt heraus.');
      }
    }
    prices[productId] = round2(price);
  }
  const next = { ...state, shops: state.shops.map((s) => (s.id === shopId ? { ...s, prices } : s)) };
  return advanceOnboarding(next, 2);
}

export function applyPriceMultiplier(state: GameState, shopId: string, multiplier: number): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  if (shop.manager) {
    throw new Error('Die Filiale stellt ihre Preise selbst. Ändere das Preisniveau unter Geschäfte → Filialen.');
  }
  if (!Number.isFinite(multiplier) || multiplier < 0.5 || multiplier > 1.5) {
    throw new Error('Der Preisregler geht von 50 % bis 150 %.');
  }
  const prices: Record<string, number> = {};
  for (const id of listedProductIds(shop)) {
    prices[id] = Math.max(0.05, roundTo5Cents(shop.prices[id] * multiplier));
  }
  const next = { ...state, shops: state.shops.map((s) => (s.id === shopId ? { ...s, prices } : s)) };
  return advanceOnboarding(next, 2);
}

export function setOwnerWorks(state: GameState, shopId: string, works: boolean): GameState {
  const target = state.shops.find((s) => s.id === shopId);
  if (!target) throw new Error('Betrieb nicht gefunden.');
  if (target.manager && works) {
    throw new Error('Die Filiale läuft selbst. Entlasse zuerst die Filialleitung, wenn du dort arbeiten willst.');
  }
  const next = {
    ...state,
    shops: state.shops.map((s) => (s.id === shopId ? { ...s, ownerWorks: works } : s)),
  };
  return advanceOnboarding(next, 2);
}

export function decorUpgradeCost(
  shop: Shop,
  tools: Record<SkillId, boolean>,
  craftKit = false,
  craftStat = STAT_MIN,
): number | null {
  const cfg = SHOP_TYPES[shop.type];
  if (shop.decor >= cfg.maxDecor) return null;
  const base = cfg.decorCosts[shop.decor];
  const toolFactor = tools.craft ? (1 - CRAFT_COST_DISCOUNT) * (craftKit ? 1 - EXTRA_CRAFT_DISCOUNT : 1) : 1;
  const statFactor = 1 - STAT_EFFECT_PER_POINT * (Math.max(STAT_MIN, craftStat) - 1);
  return round2(base * toolFactor * statFactor);
}

export function upgradeDecor(state: GameState, shopId: string): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  const cost = decorUpgradeCost(shop, state.tools, false, state.stats.craft);
  if (cost === null) throw new Error('Die Aufmachung ist auf der höchsten Stufe.');
  if (state.cash < cost) throw new Error(`Nicht genug Geld. Die nächste Stufe kostet ${formatMoney(cost)}.`);
  let next: GameState = {
    ...state,
    cash: round2(state.cash - cost),
    shops: state.shops.map((s) => (s.id === shopId ? { ...s, decor: s.decor + 1 } : s)),
  };
  next = addXp(next, XP_PER_DECOR);
  next = advanceOnboarding(next, 2);
  return next;
}

export interface ProjectStep {
  index: number;
  info: ProjectInfo;
  status: 'built' | 'next' | 'later';
  cost: number | null;
  profitBefore: number;
  profitAfter: number;
  paybackDays: number | null;
  canAfford: boolean;
}

/** A3: Sichtbarer Umbau. Liste der Projekte mit Vorher/Nachher und Payback. */
export function projectPlan(state: GameState, shop: Shop): ProjectStep[] {
  const list = PROJECTS[shop.type];
  const base = simulateShopDay(state, shop, { ownerWorked: shop.ownerWorks && state.focus >= FOCUS_COST });
  return list.map((info, index) => {
    if (index < shop.decor) {
      return {
        index,
        info,
        status: 'built' as const,
        cost: null,
        profitBefore: base.profit,
        profitAfter: base.profit,
        paybackDays: null,
        canAfford: true,
      };
    }
    if (index === shop.decor) {
      const cost = decorUpgradeCost(shop, state.tools, state.extraTools.craftKit, state.stats.craft) ?? 0;
      const afterShop = applyShopPatch(shop, { decor: index + 1 });
      const after = simulateShopDay(state, afterShop, {
        ownerWorked: afterShop.ownerWorks && state.focus >= FOCUS_COST,
      });
      const delta = round2(after.profit - base.profit);
      return {
        index,
        info,
        status: 'next' as const,
        cost,
        profitBefore: base.profit,
        profitAfter: after.profit,
        paybackDays: delta > 0 ? Math.round((cost / delta) * 10) / 10 : null,
        canAfford: state.cash >= cost,
      };
    }
    return {
      index,
      info,
      status: 'later' as const,
      cost: null,
      profitBefore: base.profit,
      profitAfter: base.profit,
      paybackDays: null,
      canAfford: false,
    };
  });
}

export function downgradeDecor(state: GameState, shopId: string): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  if (shop.decor <= 0) throw new Error('Die Aufmachung ist bereits auf Stufe 0.');
  const next = {
    ...state,
    shops: state.shops.map((s) => (s.id === shopId ? { ...s, decor: s.decor - 1 } : s)),
  };
  return advanceOnboarding(next, 2);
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

/** Runde 4: Weitere Werkzeuge. Jedes kostet 1 Werkzeugpunkt. */
export function unlockExtraTool(state: GameState, id: ExtraToolId): GameState {
  if (state.extraTools[id]) throw new Error('Dieses Werkzeug hast du schon.');
  if (state.skillPoints < TOOL_UNLOCK_COST) throw new Error('Kein Werkzeugpunkt übrig. Steige im Level auf.');
  let next: GameState = {
    ...state,
    skillPoints: state.skillPoints - TOOL_UNLOCK_COST,
    extraTools: { ...state.extraTools, [id]: true },
  };
  next = advanceOnboarding(next, 4);
  return next;
}

/** Marge pro Stück = Preis minus Einkaufspreis. */
export function marginFor(state: GameState, shopId: string, productId: string): number | null {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop || typeof shop.prices[productId] !== 'number') return null;
  return round2(shop.prices[productId] - getProduct(productId).cost);
}

export function unlockTool(state: GameState, skill: SkillId): GameState {
  if (state.tools[skill]) throw new Error('Dieses Werkzeug hast du schon.');
  if (state.skillPoints < TOOL_UNLOCK_COST) throw new Error('Kein Werkzeugpunkt übrig. Steige im Level auf.');
  let next: GameState = {
    ...state,
    skillPoints: state.skillPoints - TOOL_UNLOCK_COST,
    tools: { ...state.tools, [skill]: true },
  };
  next = advanceOnboarding(next, 4);
  return next;
}

/** Führt die Ein-Klick-Aktion aus dem Feierabendbericht aus. */
export function applyBrakeAction(state: GameState, action: BrakeAction): GameState {
  const shop = state.shops.find((s) => s.id === action.shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  switch (action.type) {
    case 'hire':
      return hireStaff(state, shop.id, 1);
    case 'owner':
      return setOwnerWorks(state, shop.id, true);
    case 'tip': {
      const loc = getLocation(shop.locationId);
      let next = state;
      for (const id of listedProductIds(shop)) {
        next = setPrice(next, shop.id, id, suggestedPrice(getProduct(id), loc));
      }
      return next;
    }
    case 'upgrade':
      return upgradeShopToLaden(state, shop.id);
    default:
      throw new Error('Unbekannte Aktion.');
  }
}

/* ------------------------------------------------------------------ */
/* Nebenbetrieb Rösterei (D2)                                          */
/* ------------------------------------------------------------------ */

export function roastCostPerCup(r: RoasteryState): number {
  const q = ROASTERY.qualities.find((x) => x.id === r.quality) ?? ROASTERY.qualities[0];
  const ro = ROASTERY.roasts.find((x) => x.id === r.roast) ?? ROASTERY.roasts[0];
  return round2(q.cost * ro.costFactor);
}

export function roasteryAppealBonus(r: RoasteryState): number {
  const q = ROASTERY.qualities.find((x) => x.id === r.quality) ?? ROASTERY.qualities[0];
  const ro = ROASTERY.roasts.find((x) => x.id === r.roast) ?? ROASTERY.roasts[0];
  return round2(q.appealBonus + ro.appealBonus);
}

/** Wie viele Tassen eigener Kaffee jeder Betrieb mit Kaffee im Sortiment bekommt. */
export function roasteryCupsPerShop(state: GameState): number {
  if (!state.roastery) return 0;
  const coffeeShops = state.shops.filter((s) => 'coffee' in s.prices).length;
  if (coffeeShops === 0) return 0;
  return Math.floor(state.roastery.quantity / coffeeShops);
}

export function roasteryUnlockBlock(state: GameState): string | null {
  if (state.roastery) return 'Die Rösterei ist schon offen.';
  const level = levelFromXp(state.xp);
  if (level < ROASTERY.requiredLevel) return `Die Rösterei braucht Level ${ROASTERY.requiredLevel}.`;
  if (state.cash < ROASTERY.setupCost) {
    return `Nicht genug Geld. Die Rösterei kostet ${formatMoney(ROASTERY.setupCost)}.`;
  }
  return null;
}

export function openRoastery(state: GameState): GameState {
  const block = roasteryUnlockBlock(state);
  if (block) throw new Error(block);
  return {
    ...state,
    cash: round2(state.cash - ROASTERY.setupCost),
    roastery: { quantity: ROASTERY.quantities[0], quality: 'einfach', roast: 'mittel' },
  };
}

export function setRoastery(state: GameState, patch: Partial<RoasteryState>): GameState {
  if (!state.roastery) throw new Error('Du hast noch keine Rösterei. Eröffne sie zuerst.');
  const next: RoasteryState = { ...state.roastery, ...patch };
  if (!ROASTERY.quantities.includes(next.quantity)) throw new Error('Diese Menge geht nicht.');
  if (!ROASTERY.qualities.some((q) => q.id === next.quality)) throw new Error('Diese Qualität gibt es nicht.');
  if (!ROASTERY.roasts.some((r) => r.id === next.roast)) throw new Error('Diese Röstung gibt es nicht.');
  return { ...state, roastery: next };
}

export function closeRoastery(state: GameState): GameState {
  if (!state.roastery) throw new Error('Du hast keine Rösterei.');
  return { ...state, roastery: null };
}

/* ------------------------------------------------------------------ */
/* Wochenprojekt (D4)                                                  */
/* ------------------------------------------------------------------ */

export function weeklyProjectForDay(day: number): {
  weekIndex: number;
  project: WeeklyProjectInfo;
  deadlineDay: number;
} {
  const weekIndex = weekIndexOfDay(day);
  return {
    weekIndex,
    project: WEEKLY_PROJECTS[weekIndex % WEEKLY_PROJECTS.length],
    deadlineDay: weekIndex * 7 + 7,
  };
}

export function weeklyProjectDone(state: GameState): boolean {
  return state.weeklyProject?.weekIndex === weekIndexOfDay(state.day);
}

export function selfDeliveryCost(project: WeeklyProjectInfo): number {
  return round2(project.units * getProduct(project.productId).cost);
}

export function hasProductInShop(state: GameState, productId: string): boolean {
  return state.shops.some((s) => productId in s.prices);
}

/** Liefert das Wochenprojekt selbst (aus eigenem Sortiment) oder über einen Partner. */
export function deliverWeeklyProject(state: GameState, mode: 'self' | 'partner'): GameState {
  const { weekIndex, project } = weeklyProjectForDay(state.day);
  if (state.weeklyProject?.weekIndex === weekIndex) {
    throw new Error('Das Wochenprojekt dieser Woche ist schon erledigt.');
  }
  let net: number;
  let xp: number;
  if (mode === 'self') {
    if (!hasProductInShop(state, project.productId)) {
      throw new Error(
        `${getProduct(project.productId).name} muss in einem deiner Betriebe im Sortiment sein.`,
      );
    }
    net = round2(project.rewardCash - selfDeliveryCost(project));
    xp = project.rewardXp;
  } else {
    net = round2(project.rewardCash - project.partnerCost);
    xp = project.partnerXp;
  }
  let next: GameState = {
    ...state,
    cash: round2(state.cash + net),
    weeklyProject: { weekIndex, mode },
  };
  next = addXp(next, xp);
  return next;
}

/* ------------------------------------------------------------------ */
/* D1: Filialleitung                                                   */
/* ------------------------------------------------------------------ */

export function getBranchProfile(id: string): BranchManagerProfile {
  const profile = BRANCH_MANAGERS.find((p) => p.id === id);
  if (!profile) throw new Error('Unbekanntes Profil für die Filialleitung.');
  return profile;
}

export interface BranchPatch {
  priceLevel?: number;
  productIds?: string[];
  stockBudget?: number;
}

/** Preise einer Filiale: Tipp-Preis am Standort × Preisniveau. */
export function branchPrices(products: string[], loc: Location, priceLevel: number): Record<string, number> {
  const prices: Record<string, number> = {};
  for (const id of products) {
    const tip = suggestedPrice(getProduct(id), loc);
    prices[id] = Math.max(0.05, roundTo5Cents((tip * priceLevel) / 100));
  }
  return prices;
}

function requireBranchShop(state: GameState, shopId: string): { shop: Shop; manager: BranchManagerState } {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  if (!shop.manager) throw new Error('Dieser Betrieb hat keine Filialleitung.');
  return { shop, manager: shop.manager };
}

/** Stellt eine Filialleitung für den zweiten oder dritten Betrieb ein. */
export function hireBranchManager(state: GameState, shopId: string, profileId: string): GameState {
  const shop = state.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error('Betrieb nicht gefunden.');
  if (state.shops.length < 2) {
    throw new Error('Eine Filialleitung braucht einen zweiten Betrieb. Ab Level 5 darfst du einen zweiten Betrieb eröffnen.');
  }
  if (state.shops[0].id === shop.id) {
    throw new Error('Dein erster Betrieb bleibt deine eigene Leitung. Die Filialleitung führt den zweiten oder dritten Betrieb.');
  }
  if (shop.manager) throw new Error('Dieser Betrieb hat schon eine Filialleitung.');
  const profile = getBranchProfile(profileId);
  if (state.cash < profile.hireCost) {
    throw new Error(`Nicht genug Geld. Die Einstellung kostet ${formatMoney(profile.hireCost)}.`);
  }
  const loc = getLocation(shop.locationId);
  const listed = listedProductIds(shop).slice(0, BRANCH.maxProducts);
  const products = listed.length > 0 ? listed : STARTER_PRODUCTS[shop.type].slice(0, BRANCH.maxProducts);
  const manager: BranchManagerState = {
    profileId: profile.id,
    priceLevel: 100,
    products,
    stockBudget: BRANCH.defaultBudget[shop.type],
    hiredOnDay: state.day,
    oneDay: null,
  };
  return {
    ...state,
    cash: round2(state.cash - profile.hireCost),
    shops: state.shops.map((s) =>
      s.id === shopId ? { ...s, ownerWorks: false, manager, prices: branchPrices(products, loc, 100) } : s,
    ),
  };
}

/** Setzt die drei Leitplanken der Filiale: Preisniveau, Sortiment, Lagerbudget. */
export function updateBranch(state: GameState, shopId: string, patch: BranchPatch): GameState {
  const { shop, manager } = requireBranchShop(state, shopId);
  const loc = getLocation(shop.locationId);
  let priceLevel = manager.priceLevel;
  if (patch.priceLevel !== undefined) {
    const value = Number(patch.priceLevel);
    if (!Number.isFinite(value) || value < BRANCH.priceLevelMin || value > BRANCH.priceLevelMax) {
      throw new Error(`Das Preisniveau geht von ${BRANCH.priceLevelMin} % bis ${BRANCH.priceLevelMax} %.`);
    }
    priceLevel = Math.min(
      BRANCH.priceLevelMax,
      Math.max(BRANCH.priceLevelMin, Math.round(value / BRANCH.priceLevelStep) * BRANCH.priceLevelStep),
    );
  }
  let products = manager.products;
  if (patch.productIds !== undefined) {
    if (!Array.isArray(patch.productIds)) throw new Error('Das Sortiment muss eine Liste sein.');
    const unique = [...new Set(patch.productIds.map((id) => String(id)))];
    if (unique.length < BRANCH.minProducts) throw new Error('Die Filiale braucht mindestens ein Produkt im Sortiment.');
    if (unique.length > BRANCH.maxProducts) {
      throw new Error(`Die Filiale führt höchstens ${BRANCH.maxProducts} Produkte.`);
    }
    for (const id of unique) getProduct(id);
    products = unique;
  }
  let stockBudget = manager.stockBudget;
  if (patch.stockBudget !== undefined) {
    const value = Number(patch.stockBudget);
    if (!Number.isFinite(value) || value < BRANCH.budgetMin || value > BRANCH.budgetMax) {
      throw new Error(`Das Lagerbudget geht von ${formatMoney(BRANCH.budgetMin)} bis ${formatMoney(BRANCH.budgetMax)} pro Tag.`);
    }
    stockBudget = Math.min(
      BRANCH.budgetMax,
      Math.max(BRANCH.budgetMin, Math.round(value / BRANCH.budgetStep) * BRANCH.budgetStep),
    );
  }
  const prices = branchPrices(products, loc, priceLevel);
  return {
    ...state,
    shops: state.shops.map((s) =>
      s.id === shopId ? { ...s, ownerWorks: false, prices, manager: { ...manager, priceLevel, products, stockBudget } } : s,
    ),
  };
}

/** Entlässt die Filialleitung. Offene Ausnahme-Karten der Filiale verfallen. */
export function fireBranchManager(state: GameState, shopId: string): GameState {
  requireBranchShop(state, shopId);
  return {
    ...state,
    shops: state.shops.map((s) => (s.id === shopId ? { ...s, manager: null } : s)),
    branchCards: (state.branchCards ?? []).filter((c) => c.shopId !== shopId),
  };
}

function combineOneDay(
  previous: BranchOneDayEffect | null | undefined,
  next: BranchOneDayEffect | undefined,
): BranchOneDayEffect | null {
  if (!next) return previous ?? null;
  if (!previous) return { ...next };
  return {
    label: `${previous.label} · ${next.label}`,
    appealDelta: (previous.appealDelta ?? 0) + (next.appealDelta ?? 0),
    capacityFactor: (previous.capacityFactor ?? 1) * (next.capacityFactor ?? 1),
  };
}

/** Entscheidet eine Ausnahme-Karte: sofort bezahlen oder eine Tageswirkung hinnehmen. */
export function resolveBranchCard(state: GameState, cardId: string, optionId: string): GameState {
  const cards = state.branchCards ?? [];
  const card = cards.find((c) => c.id === cardId);
  if (!card) throw new Error('Diese Ausnahme-Karte gibt es nicht mehr.');
  const shop = state.shops.find((s) => s.id === card.shopId);
  if (!shop?.manager) throw new Error('Diese Filiale gibt es nicht mehr.');
  const option = card.options.find((o) => o.id === optionId);
  if (!option) throw new Error('Diese Auswahl gibt es nicht.');
  let cash = state.cash;
  if (option.cost && option.cost > 0) {
    if (cash < option.cost) throw new Error(`Nicht genug Geld. Die Auswahl kostet ${formatMoney(option.cost)}.`);
    cash = round2(cash - option.cost);
  }
  const manager = option.effect
    ? { ...shop.manager, oneDay: combineOneDay(shop.manager.oneDay, option.effect) }
    : shop.manager;
  return {
    ...state,
    cash,
    shops: state.shops.map((s) => (s.id === shop.id ? { ...s, manager } : s)),
    branchCards: cards.filter((c) => c.id !== cardId),
  };
}

function cardCost(label: string, cost: number): BranchCardOption {
  return { id: 'pay', label: `${label} (${formatMoney(cost)})`, cost };
}

function cardWait(label: string, effect: BranchOneDayEffect): BranchCardOption {
  return { id: 'wait', label, effect };
}

/** Baut die Ausnahme-Karten eines Tages für eine Filiale, abhängig von Tag und Betrieb. */
function branchCardsForShop(shop: Shop, shopIndex: number, day: number, pending: number): BranchCard[] {
  const manager = shop.manager;
  if (!manager) return [];
  const free = Math.max(0, BRANCH.maxOpenCards - pending);
  if (free === 0) return [];
  const count = Math.min(free, day % BRANCH.secondCardEvery === 0 ? 2 : 1);
  const cards: BranchCard[] = [];
  for (let i = 0; i < count; i++) {
    const kind = (day + shopIndex + i) % 3;
    const base = { id: `branch-${shop.id}-${day}-${i}`, shopId: shop.id, shopName: shop.name, createdOnDay: day };
    if (kind === 0) {
      const productId = manager.products[(day + i) % Math.max(1, manager.products.length)] ?? 'coffee';
      const product = getProduct(productId);
      const cost = roundTo5Cents(product.cost * BRANCH.deliveryUnits);
      cards.push({
        ...base,
        kind: 'delivery',
        title: 'Lieferung ausgefallen',
        text: `Die Lieferung ${product.name} für ${shop.name} kommt nicht. Die Leitung braucht eine Entscheidung.`,
        options: [
          cardCost(`Ersatz kaufen für ${BRANCH.deliveryUnits} Stück`, cost),
          cardWait('Heute ohne Ersatz öffnen', {
            label: 'Weniger Ware, Anziehung −0,10 für den nächsten Tagesabschluss',
            appealDelta: BRANCH.deliveryAppealPenalty,
          }),
        ],
      });
    } else if (kind === 1) {
      cards.push({
        ...base,
        kind: 'sick',
        title: 'Personal krank',
        text: `In ${shop.name} fällt eine Kraft aus. Die Leitung fragt, ob du eine Aushilfe bezahlst.`,
        options: [
          cardCost('Aushilfe bezahlen', BRANCH.sickCost),
          cardWait('Schmal besetzt öffnen', {
            label: `Kapazität −${Math.round((1 - BRANCH.sickCapacityFactor) * 100)} % für den nächsten Tagesabschluss`,
            capacityFactor: BRANCH.sickCapacityFactor,
          }),
        ],
      });
    } else {
      cards.push({
        ...base,
        kind: 'rival',
        title: 'Aktion der Konkurrenz',
        text: `Ein Laden in der Nähe wirbt mit Rabatten. ${shop.name} kann mit Schildern und Rabattmarken dagegenhalten.`,
        options: [
          cardCost('Aktion mitmachen', BRANCH.rivalCost),
          cardWait('Nichts tun', {
            label: 'Kunden bleiben aus, Anziehung −0,06 für den nächsten Tagesabschluss',
            appealDelta: BRANCH.rivalAppealPenalty,
          }),
        ],
      });
    }
  }
  return cards;
}

/* ------------------------------------------------------------------ */
/* E1: Überlauf-Auftrag eines NPC-Ladens                               */
/* ------------------------------------------------------------------ */

/** Führt den Überlauf-Auftrag des Tages aus. Er kostet 1 Fokus und ist sicher. */
export function doNpcJob(state: GameState, now: number): GameState {
  if (state.lastNpcJob && state.lastNpcJob.day === state.day) {
    throw new Error('Der Überlauf-Auftrag für heute ist schon erledigt.');
  }
  const job = npcOverflowJobForDay(state);
  if (!job) throw new Error('Heute gibt es keinen Überlauf-Auftrag.');
  const refreshed = refreshFocus(state, now);
  if (refreshed.focus < FOCUS_COST) {
    throw new Error('Kein Fokus übrig. Warte 30 Minuten auf den nächsten Punkt oder schließe den Tag ab.');
  }
  const start = refreshed.focus >= FOCUS_MAX ? now : refreshed.focusUpdatedAt;
  const result: NpcJobResult = {
    title: `${job.npcName}: ${job.units} × ${job.productName}`,
    pay: job.pay,
    xp: job.xp,
    day: state.day,
  };
  let next: GameState = {
    ...refreshed,
    focus: refreshed.focus - FOCUS_COST,
    focusUpdatedAt: start,
    cash: round2(refreshed.cash + job.pay),
    jobsDone: refreshed.jobsDone + 1,
    jobsDoneToday: refreshed.jobsDoneToday + 1,
    jobIncomeToday: round2(refreshed.jobIncomeToday + job.pay),
    lastNpcJob: result,
  };
  next = addXp(next, job.xp);
  return next;
}

/* ------------------------------------------------------------------ */
/* Tagesziele                                                          */
/* ------------------------------------------------------------------ */

export function goalOptions(state: GameState): DailyGoal[] {
  const lastRevenue = state.history[0]?.totalRevenue ?? 0;
  const base = lastRevenue > 0 ? lastRevenue * 1.05 : 80;
  const revenueTarget = Math.max(60, Math.round(base / 5) * 5);
  return [
    { id: 'revenue', label: `Umsatz: ${revenueTarget} €`, target: revenueTarget, rewardXp: XP_GOAL },
    { id: 'jobs', label: `Aufträge: ${GOAL_JOB_TARGET} erledigen`, target: GOAL_JOB_TARGET, rewardXp: XP_GOAL },
  ];
}

export function setDailyGoal(state: GameState, goal: DailyGoal): GameState {
  return { ...state, dailyGoal: { ...goal } };
}

/* ------------------------------------------------------------------ */
/* Tagesabschluss & Offline-Fortschritt                                */
/* ------------------------------------------------------------------ */

export interface EndDayOptions {
  ignoreOwnerWorks?: boolean;
  offline?: boolean;
}

/** Schließt den aktuellen Tag ab und liefert den neuen Zustand plus Tagesbericht. */
export function endDayWithReport(
  state: GameState,
  now: number,
  opts: EndDayOptions = {},
): { state: GameState; report: DayReport } {
  const refreshed = refreshFocus(state, now);
  const wasFull = refreshed.focus >= FOCUS_MAX;
  let focus = refreshed.focus;
  let focusUpdatedAt = refreshed.focusUpdatedAt;
  let ownerShifts = 0;
  const shopResults: ShopDayResult[] = [];

  for (const shop of refreshed.shops) {
    let ownerWorked = false;
    if (!opts.ignoreOwnerWorks && !shop.manager && shop.ownerWorks && focus >= FOCUS_COST) {
      ownerWorked = true;
      focus -= FOCUS_COST;
      ownerShifts += 1;
    }
    shopResults.push(simulateShopDay(refreshed, shop, { ownerWorked }));
  }
  if (ownerShifts > 0 && wasFull) focusUpdatedAt = now;

  const totalRevenue = round2(shopResults.reduce((sum, r) => sum + r.revenue, 0));
  const shopProfit = round2(shopResults.reduce((sum, r) => sum + r.profit, 0));

  // Runde 9: Appartement-Personal bekommt Lohn und trainiert jeden Tag seine Fähigkeit.
  let working = refreshed;
  let apartmentWages = 0;
  const statGains: StatGain[] = [];
  for (const member of refreshed.apartment.staff) {
    const tierCfg = getApartmentStaffTier(member.tier);
    apartmentWages = round2(apartmentWages + tierCfg.wage);
    const trained = trainStat(working, member.stat, tierCfg.trainingPerDay);
    working = trained.state;
    if (trained.gain) statGains.push(trained.gain);
  }
  const totalProfit = round2(shopProfit - apartmentWages);

  let goalLabel: string | null = null;
  let goalMet: boolean | null = null;
  let goalXp = 0;
  let xpGained = 0;

  if (!opts.offline) {
    xpGained =
      shopResults.reduce((sum, r) => sum + (r.units > 0 ? XP_PER_SHOP_DAY : 0), 0) +
      ownerShifts * XP_PER_OWNER_SHIFT;
    if (refreshed.dailyGoal) {
      goalLabel = refreshed.dailyGoal.label;
      if (refreshed.dailyGoal.id === 'revenue') {
        goalMet = round2(totalRevenue + refreshed.jobIncomeToday) >= refreshed.dailyGoal.target;
      } else {
        goalMet = refreshed.jobsDoneToday >= refreshed.dailyGoal.target;
      }
      goalXp = goalMet ? refreshed.dailyGoal.rewardXp : 0;
      xpGained += goalXp;
    }
  }

  const report: DayReport = {
    day: refreshed.day,
    shopResults,
    totalRevenue,
    totalProfit,
    cashAfter: round2(refreshed.cash + totalProfit),
    jobIncome: refreshed.jobIncomeToday,
    xpGained,
    ownerShifts,
    goalLabel,
    goalMet,
    goalXp,
    apartmentWages,
    statGains,
  };

  // Kontaktkarten und Tageswirkungen der Filialleitung gelten für genau einen Tagesabschluss.
  const shopsAfter = refreshed.shops.map((s) => ({
    ...s,
    dayBoost: s.dayBoost ? null : s.dayBoost,
    manager: s.manager ? { ...s.manager, oneDay: null } : s.manager,
  }));
  // D1: Jede Filiale erzeugt ein bis zwei Ausnahme-Karten (höchstens vier offen).
  const existingCards = (refreshed.branchCards ?? []).filter((c) =>
    shopsAfter.some((s) => s.id === c.shopId && s.manager),
  );
  const newCards: BranchCard[] = [];
  refreshed.shops.forEach((shop, index) => {
    if (!shop.manager) return;
    const pending =
      existingCards.filter((c) => c.shopId === shop.id).length + newCards.filter((c) => c.shopId === shop.id).length;
    newCards.push(...branchCardsForShop(shop, index, refreshed.day, pending));
  });
  let next: GameState = {
    ...working,
    shops: shopsAfter,
    branchCards: [...existingCards, ...newCards],
    day: refreshed.day + 1,
    cash: report.cashAfter,
    focus,
    focusUpdatedAt,
    jobIncomeToday: 0,
    jobsDoneToday: 0,
    xpToday: 0,
    dailyGoal: null,
    lastJobResult: null,
    lastWork: null,
    lastNpcJob: null,
    history: [report, ...refreshed.history].slice(0, MAX_HISTORY),
    totalRevenue: round2(refreshed.totalRevenue + totalRevenue),
    totalProfit: round2(refreshed.totalProfit + totalProfit),
    lastSimAt: now,
  };
  if (!opts.offline) {
    next = addXp(next, xpGained);
    next = advanceOnboarding(next, 3);
  }
  return { state: next, report };
}

export function endDay(state: GameState, now: number): { state: GameState; report: DayReport } {
  return endDayWithReport(state, now);
}

/**
 * Simuliert volle Tage, die der Spieler nicht da war (max. MAX_OFFLINE_DAYS).
 * Offline gibt es kein XP; der Fokus füllt sich in dieser Zeit auf.
 */
export function advanceOffline(
  state: GameState,
  now: number,
): { state: GameState; reports: DayReport[] } {
  const refreshed = refreshFocus(state, now);
  const elapsed = Math.floor((now - refreshed.lastSimAt) / DAY_MS);
  const days = Math.max(0, Math.min(MAX_OFFLINE_DAYS, elapsed));
  if (days === 0) return { state: refreshed, reports: [] };

  let current = refreshed;
  const reports: DayReport[] = [];
  for (let i = 0; i < days; i++) {
    const res = endDayWithReport(current, now, { ignoreOwnerWorks: true, offline: true });
    current = res.state;
    reports.push(res.report);
  }
  return { state: refreshFocus(current, now), reports };
}

/** Nächster sinnvoller Schritt für die Übersicht. */
export function nextStepHint(state: GameState): string {
  const level = levelFromXp(state.xp);
  if (state.shops.length === 0) {
    if (state.focus === 0) return 'Kein Fokus mehr. Schließe den Tag ab oder warte 30 Minuten auf den nächsten Punkt.';
    if (state.cash >= SHOP_TYPES.cart.setupCost) return 'Du hast genug Geld für deinen ersten Kramstand. Öffne einen Betrieb und wähle einen Standort.';
    return 'Verdiene Startkapital mit Aufträgen. Ein Kramstand kostet 320 €.';
  }
  const anyUnlisted = state.shops.some((s) => listedProductIds(s).length === 0);
  if (anyUnlisted) return 'Ein Betrieb hat kein Produkt im Sortiment und macht nur Verluste. Lege Preise fest.';
  const anyUnstaffed = state.shops.some((s) => s.staff.length === 0 && !s.ownerWorks);
  if (anyUnstaffed) return 'Ein Betrieb ist weder von dir noch von Personal besetzt. Stelle Personal ein oder arbeite selbst.';
  if (state.skillPoints > 0) return 'Du hast einen Werkzeugpunkt übrig. Schalte im Bereich Personal unter Werkzeuge ein Werkzeug frei.';
  if (state.shops.some((s) => s.type === 'cart') && level >= SHOP_TYPES.shop.requiredLevel) {
    const cost = upgradeCostFor(state, state.shops.find((s) => s.type === 'cart')!);
    if (state.cash < cost) return `Spare ${formatMoney(cost)}, um deinen Kramstand zu einem Laden auszubauen.`;
    return 'Du kannst deinen Kramstand zu einem Laden ausbauen. Das verdoppelt etwa die Kapazität.';
  }
  if (level >= 5 && state.shops.length < maxShopsForLevel(level)) {
    return 'Du darfst einen zweiten Betrieb eröffnen. Ein zweiter Laden bringt mehr als das letzte Dekostück.';
  }
  return 'Feile an Preisen und Aufmachung. Die Live-Vorschau zeigt dir vorher, was sich ändert.';
}

export function maxShops(state: GameState): number {
  return maxShopsForLevel(levelFromXp(state.xp));
}

export function topLevelUpInfo(state: GameState): { level: number; current: number; needed: number; percent: number } {
  return xpProgress(state.xp);
}
