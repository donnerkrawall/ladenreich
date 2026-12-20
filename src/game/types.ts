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

/** E1: Benannter NPC-Laden mit sichtbarem Preis und Spezialität. */
export interface NpcCompetitor {
  id: string;
  name: string;
  locationId: string;
  /** Produkt, das der NPC vor allem verkauft */
  productId: string;
  /** Normalpreis der Spezialität in € pro Stück */
  price: number;
  /** Kurztext zur Spezialität */
  specialty: string;
  enabled: boolean;
}

/** D1: Drei Profile für die Filialleitung, jedes mit sichtbarer Stärke und Schwäche. */
export type BranchManagerId = 'sparsam' | 'verkaeufer' | 'organisator';

export interface BranchManagerProfile {
  id: BranchManagerId;
  name: string;
  strength: string;
  weakness: string;
  hireCost: number;
  /** Lohn pro Tag in € */
  wage: number;
  /** Faktor auf Miete, Unterhalt und Personallöhne der Filiale */
  costFactor: number;
  /** Zuschlag auf die Anziehung */
  appealBonus: number;
  /** Zuschlag auf die Kapazität */
  capacityBonus: number;
  /** Faktor auf das Lagerbudget */
  budgetFactor: number;
}

/** Wirkung einer Ausnahme-Karte für genau einen Tagesabschluss. */
export interface BranchOneDayEffect {
  label: string;
  appealDelta?: number;
  capacityFactor?: number;
}

/** D1: Filialleitung eines Betriebs mit den drei Leitplanken. */
export interface BranchManagerState {
  profileId: BranchManagerId;
  /** Preisniveau in Prozent (80 bis 120) auf die Tipp-Preise */
  priceLevel: number;
  /** Sortiment der Filiale: bis zu drei Produkt-IDs */
  products: string[];
  /** Lagerbudget in € pro Tag */
  stockBudget: number;
  hiredOnDay: number;
  /** Wirkung einer Ausnahme-Karte für den nächsten Tagesabschluss */
  oneDay: BranchOneDayEffect | null;
}

export interface BranchCardOption {
  id: string;
  label: string;
  /** Sofort fällige Kosten in € */
  cost?: number;
  /** Wirkung für den nächsten Tagesabschluss */
  effect?: BranchOneDayEffect;
}

/** D1: Ausnahme-Karte, über die nur der Spieler entscheidet. */
export interface BranchCard {
  id: string;
  shopId: string;
  shopName: string;
  kind: 'delivery' | 'sick' | 'rival';
  title: string;
  text: string;
  options: BranchCardOption[];
  createdOnDay: number;
}

/** E1: Kleiner Überlauf-Auftrag eines NPC-Ladens. */
export interface NpcOverflowJob {
  npcId: string;
  npcName: string;
  productId: string;
  productName: string;
  units: number;
  pay: number;
  xp: number;
}

export interface NpcJobResult {
  title: string;
  pay: number;
  xp: number;
  day: number;
}

/** E2: Feste Vorlage für die Spieler-Auftragsbörse. */
export interface OrderTemplate {
  id: string;
  productId: string;
  quantity: number;
  reward: number;
}

/** E2: NPC-Ersatzauftrag, wenn die Börse leer ist. */
export interface NpcOrderTemplate {
  id: string;
  buyerName: string;
  productId: string;
  quantity: number;
  reward: number;
}

/** E2: Auftrag, wie er auf der Börse angezeigt wird. */
export interface BoardOrder {
  id: string;
  creatorName: string;
  isNpc: boolean;
  isOwn: boolean;
  productId: string;
  quantity: number;
  reward: number;
  dueWorldDay: number;
}

export interface OrderDeliveryView {
  id: string;
  creatorName: string;
  productId: string;
  quantity: number;
  reward: number;
  worldDay: number;
}

export interface OrderBoardView {
  worldDay: number;
  /** Offene Spieler-Aufträge; ist die Börse leer, stehen hier NPC-Aufträge. */
  orders: BoardOrder[];
  npcFallback: boolean;
  postedToday: number;
  takenToday: number;
  deliveries: OrderDeliveryView[];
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
  /** D1: Filialleitung; null oder fehlend = keine Leitung */
  manager?: BranchManagerState | null;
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
  /** D1: Lohn der Filialleitung (0 oder fehlend = keine Leitung) */
  managerWage?: number;
  /** D1: Das Lagerbudget hat den Verkauf begrenzt */
  budgetLimited?: boolean;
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
  /** true = Tutorial abgeschlossen, das Start-Pop-up erscheint nicht mehr */
  tutorialDone: boolean;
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
  /** E1: NPC-Vorlage der Welt (vom Server aus der Welt-Konfiguration gesetzt) */
  npcs?: NpcCompetitor[];
  /** D1: Offene Ausnahme-Karten der Filialleitungen */
  branchCards?: BranchCard[];
  /** E1: Ergebnis des letzten Überlauf-Auftrags */
  lastNpcJob?: NpcJobResult | null;
}
