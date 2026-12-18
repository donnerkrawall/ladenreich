export type SkillId = 'sales' | 'craft' | 'logistics' | 'finance';
export type ShopType = 'cart' | 'shop';
export type CustomerTypeId = 'eilig' | 'geniesser' | 'schnaeppchen';
export type JobMode = 'safe' | 'risky';

export interface Product {
  id: string;
  name: string;
  /** Einkaufspreis pro Stück in € */
  cost: number;
  /** Referenz-Verkaufspreis in € (vor Standortfaktor) */
  basePrice: number;
  /** Beliebtheit: bestimmt den Anteil am Sortiment */
  popularity: number;
  category: string;
  /** Wie stark die Kundenart das Produkt mag (0 bis 1) */
  affinity: Record<CustomerTypeId, number>;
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
  /** Anteil der Kundenarten am Standort (Summe = 1) */
  mix: Record<CustomerTypeId, number>;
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

export interface JobType {
  id: SkillId;
  title: string;
  description: string;
  safePay: number;
  safeXp: number;
  riskyPay: number;
  riskyXp: number;
  riskyFailPay: number;
  riskyFailXp: number;
  /** Erfolgschance beim riskanten Weg (0 bis 1) */
  chance: number;
}

export interface ShopTypeConfig {
  type: ShopType;
  label: string;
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
  /** Kosten für einen Standortwechsel */
  moveCost: number;
}

export interface ToolInfo {
  id: SkillId;
  name: string;
  branch: string;
  description: string;
  effect: string;
}

export interface ProjectInfo {
  name: string;
  description: string;
}

export interface CityEvent {
  id: string;
  name: string;
  description: string;
  /** Tag im 7-Tage-Zyklus, an dem das Event läuft (1 bis 7) */
  dayOffset: number;
  locationIds: string[];
  /** Verschiebung des Kundenmix an den Event-Standorten (Summe 0) */
  mixShift: Partial<Record<CustomerTypeId, number>>;
  trafficFactor: number;
  jobBonusPay: number;
  jobBonusXp: number;
}

export interface WeeklyProjectInfo {
  id: string;
  title: string;
  description: string;
  productId: string;
  units: number;
  rewardCash: number;
  rewardXp: number;
  partnerCost: number;
  partnerXp: number;
}

export interface ContactCard {
  id: string;
  skill: SkillId;
  earnedOnDay: number;
  used: boolean;
}

export interface WeeklyProjectStatus {
  weekIndex: number;
  mode: 'self' | 'partner';
}

export type ExtraToolId = 'marginEye' | 'craftKit';

export type PlayerStats = Record<SkillId, number>;
export type StatTraining = Record<SkillId, number>;

export interface StatGain {
  stat: SkillId;
  from: number;
  to: number;
}

export interface ApartmentStaffTierInfo {
  tier: 1 | 2 | 3;
  label: string;
  hireCost: number;
  wage: number;
  /** Trainingspunkte für die zugehörige Fähigkeit pro Tag */
  trainingPerDay: number;
}

export interface ApartmentStaff {
  id: string;
  name: string;
  stat: SkillId;
  tier: 1 | 2 | 3;
}

/** Runde 9: Appartement mit Personal, das Fähigkeiten trainiert. */
export interface ApartmentState {
  level: 1 | 2 | 3;
  staff: ApartmentStaff[];
}

export interface CompanyWorkResult {
  xp: number;
  training: Partial<Record<SkillId, number>>;
  statGains: StatGain[];
}

export type RoasteryQuality = 'einfach' | 'fein' | 'premium';
export type RoasteryRoast = 'hell' | 'mittel' | 'dunkel';

/** D2: Nebenbetrieb Rösterei. Drei Regler, liefert günstigeren Kaffee für eigene Betriebe. */
export interface RoasteryState {
  /** Tassen Kaffee, die die Rösterei pro Tag liefert */
  quantity: number;
  quality: RoasteryQuality;
  roast: RoasteryRoast;
}

export interface Shop {
  id: string;
  name: string;
  type: ShopType;
  locationId: string;
  decor: number;
  /** Kontaktkarte, die für den nächsten Tagesabschluss in diesem Betrieb gilt */
  dayBoost: SkillId | null;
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
  /** Zufriedenheit 0 bis 100 */
  satisfaction: number;
  lines: ProductLineResult[];
}

export interface CustomerVoice {
  type: CustomerTypeId;
  label: string;
  text: string;
}

export interface DailyGoal {
  id: 'revenue' | 'jobs';
  label: string;
  target: number;
  rewardXp: number;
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
  goalLabel: string | null;
  goalMet: boolean | null;
  goalXp: number;
  /** Löhne des Appartement-Personals (Runde 9); fehlt in alten Berichten */
  apartmentWages?: number;
  /** Fähigkeitsaufstiege durch Appartement-Training */
  statGains?: StatGain[];
}

export type BrakeActionType = 'hire' | 'owner' | 'tip' | 'upgrade';

export interface BrakeAction {
  type: BrakeActionType;
  shopId: string;
}

export interface JobResult {
  jobId: SkillId;
  title: string;
  mode: JobMode;
  success: boolean;
  pay: number;
  xp: number;
}

export interface GameState {
  version: 2;
  playerName: string;
  day: number;
  cash: number;
  /** Fokus für Aufträge und eigene Schichten (0 bis FOCUS_MAX) */
  focus: number;
  /** Zeitpunkt, ab dem der nächste Fokuspunkt entsteht */
  focusUpdatedAt: number;
  xp: number;
  skillPoints: number;
  tools: Record<SkillId, boolean>;
  shops: Shop[];
  history: DayReport[];
  jobsDone: number;
  jobsDoneToday: number;
  totalRevenue: number;
  totalProfit: number;
  lastSimAt: number;
  /** Einnahmen aus Aufträgen im laufenden Tag */
  jobIncomeToday: number;
  xpToday: number;
  dailyGoal: DailyGoal | null;
  /** 0 bis 5; 5 = Onboarding abgeschlossen */
  onboardingStep: number;
  lastJobResult: JobResult | null;
  /** Kontaktkarten aus Aufträgen (B2) */
  cards: ContactCard[];
  /** Erfolgreiche Aufträge in Folge je Zweig, bis zur nächsten Karte */
  jobStreak: Record<SkillId, number>;
  /** Wochenprojekt der laufenden Woche (D4) */
  weeklyProject: WeeklyProjectStatus | null;
  /** Nebenbetrieb Rösterei (D2), null = noch nicht gebaut */
  roastery: RoasteryState | null;
  /** Weitere Werkzeuge (Runde 4), kosten je 1 Werkzeugpunkt */
  extraTools: Record<ExtraToolId, boolean>;
  /** Fähigkeiten des Spielers (Runde 9), je 1 bis 10 */
  stats: PlayerStats;
  /** Trainingsfortschritt je Fähigkeit bis zum nächsten Punkt (0 bis STAT_STEP-1) */
  training: StatTraining;
  /** Appartement mit Personal (Runde 9) */
  apartment: ApartmentState;
  /** Schichten, die der Spieler im eigenen Unternehmen gearbeitet hat */
  companyShifts: number;
  /** Ergebnis der letzten eigenen Firmenarbeit */
  lastWork: CompanyWorkResult | null;
}
