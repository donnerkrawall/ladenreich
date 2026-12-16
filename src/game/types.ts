export type SkillId = 'sales' | 'craft' | 'logistics' | 'finance';
export type ShopType = 'cart' | 'shop';

export interface Product {
  id: string;
  name: string;
  emoji: string;
  /** Einkaufspreis pro Stück in € */
  cost: number;
  /** Referenz-Verkaufspreis in € (vor Standortfaktor) */
  basePrice: number;
  /** Beliebtheit: bestimmt den Anteil am Sortiment */
  popularity: number;
  category: string;
}

export interface Location {
  id: string;
  name: string;
  blurb: string;
  /** Fußgänger pro Tag (Nachfrage-Basis) */
  footTraffic: number;
  /** Miete pro Tag in € */
  rent: number;
  /** Preisniveau: Referenzpreis = basePrice * priceIndex */
  priceIndex: number;
  /** NPC-Konkurrenz: senkt die wirksame Reichweite */
  competition: number;
}

export interface StaffTier {
  tier: 1 | 2 | 3;
  label: string;
  hireCost: number;
  wage: number;
  capacityBonus: number;
  serviceBonus: number;
}

export interface Staff {
  id: string;
  name: string;
  tier: 1 | 2 | 3;
}

export interface FreelanceJob {
  id: string;
  emoji: string;
  title: string;
  description: string;
  energy: number;
  basePay: number;
  xp: number;
  /** Verlangt Charakterlevel */
  minLevel?: number;
  /** Verlangt mindestens diesen Skill-Level */
  requiredSkill?: { skill: SkillId; level: number };
  /** Skill, der die Bezahlung erhöht */
  paySkill?: SkillId;
}

export interface ShopTypeConfig {
  type: ShopType;
  label: string;
  emoji: string;
  setupCost: number;
  /** Kosten, um einen Stand in einen Laden auszubauen */
  upgradeCost: number;
  requiredLevel: number;
  baseCapacity: number;
  baseSlots: number;
  maxDecor: number;
  maxStaff: number;
  decorCosts: number[];
  upkeepPerDecorLevel: number;
}

export interface SkillInfo {
  id: SkillId;
  name: string;
  emoji: string;
  description: string;
  effectPerLevel: string;
}

export interface Shop {
  id: string;
  name: string;
  type: ShopType;
  locationId: string;
  decor: number;
  /** productId -> Preis in €; nicht enthalten = nicht im Sortiment */
  prices: Record<string, number>;
  staff: Staff[];
  ownerWorks: boolean;
  openedOnDay: number;
}

export interface ProductLineResult {
  productId: string;
  name: string;
  price: number;
  units: number;
  revenue: number;
  margin: number;
}

export interface ShopDayResult {
  shopId: string;
  name: string;
  type: ShopType;
  locationName: string;
  revenue: number;
  cogs: number;
  rent: number;
  wages: number;
  upkeep: number;
  profit: number;
  units: number;
  demand: number;
  capacity: number;
  lostUnits: number;
  visitors: number;
  unstaffed: boolean;
  ownerWorked: boolean;
  lines: ProductLineResult[];
}

export interface DayReport {
  day: number;
  shopResults: ShopDayResult[];
  totalRevenue: number;
  totalProfit: number;
  cashAfter: number;
  jobIncome: number;
  xpGained: number;
  ownerShifts: number;
}

export interface GameState {
  version: 1;
  playerName: string;
  day: number;
  cash: number;
  energy: number;
  xp: number;
  skillPoints: number;
  skills: Record<SkillId, number>;
  shops: Shop[];
  history: DayReport[];
  jobsDone: number;
  totalRevenue: number;
  totalProfit: number;
  lastSimAt: number;
  /** Einnahmen aus Aufträgen im laufenden Tag */
  jobIncomeToday: number;
  xpToday: number;
}
