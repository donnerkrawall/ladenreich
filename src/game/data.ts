import type {
  ApartmentStaffTierInfo,
  BranchManagerProfile,
  CityEvent,
  CustomerTypeId,
  ExtraToolId,
  JobType,
  Location,
  NpcCompetitor,
  NpcOrderTemplate,
  OrderTemplate,
  Product,
  ProjectInfo,
  RoasteryQuality,
  RoasteryRoast,
  ShopTypeConfig,
  SkillId,
  StaffTier,
  ToolInfo,
  WeeklyProjectInfo,
} from './types';

/** Ein Spieltag entspricht 24 Stunden Echtzeit. */
export const DAY_MS = 24 * 60 * 60 * 1000;
export const START_CASH = 300;
export const START_DAY = 1;

/** Fokus: Obergrenze für Aufträge und eigene Schichten. */
export const FOCUS_MAX = 4;
export const FOCUS_REGEN_MS = 30 * 60 * 1000;
/** Fokus, den ein Auftrag, eine Firmenschicht oder deine Schicht im Betrieb kostet. */
export const FOCUS_COST = 1;

/** Maximal so viele Tage werden beim Offline-Kommen automatisch simuliert. */
export const MAX_OFFLINE_DAYS = 7;

/** Ab diesen Leveln darfst du einen zweiten bzw. dritten Betrieb eröffnen. */
export const SECOND_SHOP_LEVEL = 5;
export const THIRD_SHOP_LEVEL = 8;

/** Bot-Verhalten liegt zwischen 0 und diesem Wert; 1 ist neutral. */
export const BOT_BEHAVIOR_MAX = 2;
/** Markt: Bots zahlen beim Kauf bis Einkaufspreis × (1 + Basis + Aktivität × Stufe). */
export const BOT_BUY_MARGIN = { base: 0.05, perActivity: 0.1 };

/** Verkaufspreis-Faktor: pf = clamp(INTERCEPT - preis/referenzpreis * sens, MIN, MAX) */
export const PRICE_FACTOR_INTERCEPT = 2.1;
export const PRICE_FACTOR_MIN = 0.2;
export const PRICE_FACTOR_MAX = 1.6;

/** Wie stark eine Kundenart auf den Preis reagiert. */
export const PRICE_SENSITIVITY: Record<CustomerTypeId, number> = {
  eilig: 1.0,
  geniesser: 0.9,
  schnaeppchen: 1.3,
};

export const APPEAL_PER_DECOR_LEVEL = 0.07;
export const APPEAL_OWNER_SHIFT = 0.06;
export const UNSTAFFED_CAPACITY_FACTOR = 0.75;
export const OWNER_SHIFT_CAPACITY_BONUS = 0.1;

/** Werkzeug Logistik: +10 % Kapazität und ein extra Regalplatz. */
export const LOGISTICS_CAPACITY_BONUS = 0.1;
/** Werkzeug Handwerk: 15 % Rabatt auf Aufmachung und Umbau. */
export const CRAFT_COST_DISCOUNT = 0.15;

export const XP_PER_SHOP_DAY = 10;
export const XP_PER_OWNER_SHIFT = 8;
export const XP_PER_DECOR = 5;
export const XP_PER_OPEN_SHOP = 10;
export const XP_PER_UPGRADE = 20;
export const XP_GOAL = 15;
/** Tagesziel „Aufträge erledigen“: so viele Aufträge bis zum Ziel. */
export const GOAL_JOB_TARGET = 2;

export const MAX_HISTORY = 14;

/** Levelschwellen (kumulierte XP). Index 0 = Level 1. */
export const LEVEL_XP: number[] = [
  0, 25, 60, 110, 200, 290, 400, 530, 680, 850, 1040, 1250, 1480, 1730, 2000,
  2290, 2600, 2930, 3280, 3650, 4040, 4450, 4880, 5330, 5800,
];

export const SKILL_IDS: SkillId[] = ['sales', 'craft', 'logistics', 'finance'];

export const CUSTOMER_TYPES: { id: CustomerTypeId; label: string; description: string }[] = [
  { id: 'eilig', label: 'Eilig', description: 'Will schnell etwas mitnehmen.' },
  { id: 'geniesser', label: 'Genießer', description: 'Mag es gemütlich und achtet auf die Aufmachung.' },
  { id: 'schnaeppchen', label: 'Schnäppchenjäger', description: 'Achtet stark auf den Preis.' },
];

export const TOOLS: ToolInfo[] = [
  {
    id: 'sales',
    name: 'Kundenblick',
    branch: 'Verkauf',
    description: 'Du siehst vor dem Öffnen, wer heute kommt.',
    effect: 'Zeigt den Kundenmix deines Standorts und die Hauptbremse.',
  },
  {
    id: 'craft',
    name: 'Sauberer Aufbau',
    branch: 'Handwerk',
    description: 'Du baust selbst und sparst beim Material.',
    effect: 'Aufmachung und Umbau kosten 15 % weniger.',
  },
  {
    id: 'logistics',
    name: 'Lieferfenster',
    branch: 'Logistik',
    description: 'Deine Ware steht morgens schon bereit.',
    effect: 'Ein Regalplatz mehr und 10 % mehr Kapazität.',
  },
  {
    id: 'finance',
    name: 'Kassenblick',
    branch: 'Finanzen',
    description: 'Du siehst sofort, wo Geld liegen bleibt.',
    effect: 'Der Feierabendbericht nennt die Bremse in Euro und mit Knopf.',
  },
];

export const EXTRA_TOOLS: {
  id: ExtraToolId;
  branch: string;
  name: string;
  description: string;
  effect: string;
}[] = [
  {
    id: 'marginEye',
    branch: 'Verkauf',
    name: 'Preisblick',
    description: 'Du siehst bei jedem Produkt, was nach dem Einkauf übrig bleibt.',
    effect: 'Zeigt bei jedem Produkt im Regal die Marge pro Stück.',
  },
  {
    id: 'craftKit',
    branch: 'Handwerk',
    name: 'Werkzeugkiste',
    description: 'Eigenes Werkzeug spart Material beim Bauen.',
    effect: 'Umbau-Projekte und der Umbau zum Laden kosten weitere 10 % weniger.',
  },
];

/** Zusätzlicher Rabatt der Werkzeugkiste (Handwerk). */
export const EXTRA_CRAFT_DISCOUNT = 0.1;

/** Werkzeugpunkte je Levelaufstieg und Kosten je Werkzeug. */
export const TOOL_POINTS_PER_LEVEL = 1;
export const TOOL_UNLOCK_COST = 1;

export const PRODUCTS: Product[] = [
  {
    id: 'coffee',
    name: 'Kaffee',
    cost: 1.55,
    basePrice: 3.8,
    popularity: 1.2,
    category: 'Getränk',
    affinity: { eilig: 0.9, geniesser: 1.0, schnaeppchen: 0.6 },
  },
  {
    id: 'pastry',
    name: 'Gebäck',
    cost: 1.05,
    basePrice: 2.8,
    popularity: 1.0,
    category: 'Backware',
    affinity: { eilig: 0.6, geniesser: 1.0, schnaeppchen: 0.9 },
  },
  {
    id: 'sandwich',
    name: 'Sandwich',
    cost: 2.55,
    basePrice: 5.6,
    popularity: 0.8,
    category: 'Imbiss',
    affinity: { eilig: 1.0, geniesser: 0.5, schnaeppchen: 0.7 },
  },
  {
    id: 'lemonade',
    name: 'Limonade',
    cost: 1.25,
    basePrice: 3.2,
    popularity: 0.9,
    category: 'Getränk',
    affinity: { eilig: 0.7, geniesser: 0.8, schnaeppchen: 0.8 },
  },
];

export const LOCATIONS: Location[] = [
  {
    id: 'markt',
    name: 'Wochenmarkt',
    blurb: 'Günstige Miete, ruhige Lage. Viele Schnäppchenjäger.',
    footTraffic: 72,
    rent: 25,
    priceIndex: 0.9,
    competition: 0.2,
    mix: { eilig: 0.25, geniesser: 0.3, schnaeppchen: 0.45 },
  },
  {
    id: 'gewerbehof',
    name: 'Gewerbehof',
    blurb: 'Abgelegen und billig. Nur etwas für Sparfüchse.',
    footTraffic: 60,
    rent: 30,
    priceIndex: 0.85,
    competition: 0.2,
    mix: { eilig: 0.35, geniesser: 0.2, schnaeppchen: 0.45 },
  },
  {
    id: 'wohnviertel',
    name: 'Wohnviertel Süd',
    blurb: 'Solide Nachbarschaft mit Stammkunden.',
    footTraffic: 96,
    rent: 45,
    priceIndex: 1.0,
    competition: 0.4,
    mix: { eilig: 0.25, geniesser: 0.45, schnaeppchen: 0.3 },
  },
  {
    id: 'parkwiese',
    name: 'Parkwiese',
    blurb: 'Viele Spaziergänger, wenig Konkurrenz, niedrige Preise.',
    footTraffic: 110,
    rent: 55,
    priceIndex: 0.9,
    competition: 0.3,
    mix: { eilig: 0.2, geniesser: 0.55, schnaeppchen: 0.25 },
  },
  {
    id: 'campus',
    name: 'Uni-Campus',
    blurb: 'Viele junge Kunden, aber preisbewusst.',
    footTraffic: 150,
    rent: 85,
    priceIndex: 0.95,
    competition: 0.8,
    mix: { eilig: 0.35, geniesser: 0.2, schnaeppchen: 0.45 },
  },
  {
    id: 'altstadt',
    name: 'Altstadtgasse',
    blurb: 'Touristen zahlen mehr. Miete und Konkurrenz sind mittel.',
    footTraffic: 130,
    rent: 95,
    priceIndex: 1.15,
    competition: 0.9,
    mix: { eilig: 0.3, geniesser: 0.5, schnaeppchen: 0.2 },
  },
  {
    id: 'buero',
    name: 'Büroviertel',
    blurb: 'Hohe Preise, hohe Miete. Mittagspause ist Stoßzeit.',
    footTraffic: 160,
    rent: 125,
    priceIndex: 1.25,
    competition: 0.9,
    mix: { eilig: 0.6, geniesser: 0.25, schnaeppchen: 0.15 },
  },
  {
    id: 'hafen',
    name: 'Hafenpromenade',
    blurb: 'Viel Laufkundschaft, viel Konkurrenz.',
    footTraffic: 195,
    rent: 160,
    priceIndex: 1.05,
    competition: 1.0,
    mix: { eilig: 0.35, geniesser: 0.4, schnaeppchen: 0.25 },
  },
  {
    id: 'bahnhof',
    name: 'Bahnhofsvorplatz',
    blurb: 'Viel Verkehr, aber drei Läden streiten um jeden Kunden.',
    footTraffic: 180,
    rent: 150,
    priceIndex: 1.1,
    competition: 1.2,
    mix: { eilig: 0.6, geniesser: 0.15, schnaeppchen: 0.25 },
  },
  {
    id: 'einkaufsmeile',
    name: 'Einkaufsmeile',
    blurb: 'Die Top-Lage der Stadt. Teuer, aber riesige Reichweite.',
    footTraffic: 240,
    rent: 225,
    priceIndex: 1.1,
    competition: 1.5,
    mix: { eilig: 0.35, geniesser: 0.35, schnaeppchen: 0.3 },
  },
];

export const SHOP_TYPES: Record<'cart' | 'shop', ShopTypeConfig> = {
  cart: {
    type: 'cart',
    label: 'Kramstand',
    setupCost: 320,
    upgradeCost: 1150,
    requiredLevel: 1,
    baseCapacity: 55,
    baseSlots: 2,
    maxDecor: 3,
    maxStaff: 1,
    decorCosts: [35, 60, 90],
    upkeepPerDecorLevel: 3,
    moveCost: 80,
  },
  shop: {
    type: 'shop',
    label: 'Laden',
    setupCost: 1400,
    upgradeCost: 0,
    requiredLevel: 3,
    baseCapacity: 110,
    baseSlots: 4,
    maxDecor: 5,
    maxStaff: 3,
    decorCosts: [80, 130, 190, 260, 340],
    upkeepPerDecorLevel: 6,
    moveCost: 250,
  },
};

export const STAFF_TIERS: StaffTier[] = [
  { tier: 1, label: 'Aushilfe', hireCost: 45, wage: 22, capacityBonus: 16, serviceBonus: 0.05 },
  { tier: 2, label: 'Verkäufer:in', hireCost: 100, wage: 32, capacityBonus: 24, serviceBonus: 0.08 },
  { tier: 3, label: 'Profi', hireCost: 200, wage: 46, capacityBonus: 34, serviceBonus: 0.12 },
];

export const STAFF_NAMES = [
  'Lina', 'Tom', 'Mia', 'Jonas', 'Aylin', 'Ben', 'Sofia', 'Emre', 'Clara', 'Noah',
  'Mara', 'Finn', 'Leila', 'Oskar', 'Ida', 'Can', 'Rosa', 'Paul', 'Nora', 'Tim',
];

/** So viele Aufträge stehen jeden Tag auf dem Brett. */
export const JOBS_PER_DAY = 3;

export const JOBS: JobType[] = [
  {
    id: 'sales',
    title: 'Verkaufsaktion',
    description: 'Stände vor dem Supermarkt betreuen.',
    safePay: 10,
    safeXp: 12,
    riskyPay: 24,
    riskyXp: 18,
    riskyFailPay: 3,
    riskyFailXp: 10,
    chance: 0.6,
  },
  {
    id: 'craft',
    title: 'Bäckerei-Aushilfe',
    description: 'Frühschicht am Ofen.',
    safePay: 10,
    safeXp: 12,
    riskyPay: 24,
    riskyXp: 18,
    riskyFailPay: 3,
    riskyFailXp: 10,
    chance: 0.6,
  },
  {
    id: 'logistics',
    title: 'Kurierfahrt',
    description: 'Pakete durch die Stadt fahren.',
    safePay: 10,
    safeXp: 12,
    riskyPay: 24,
    riskyXp: 18,
    riskyFailPay: 3,
    riskyFailXp: 10,
    chance: 0.6,
  },
  {
    id: 'finance',
    title: 'Kassenprüfung',
    description: 'Quittungen sortieren und Kasse prüfen.',
    safePay: 10,
    safeXp: 12,
    riskyPay: 24,
    riskyXp: 18,
    riskyFailPay: 3,
    riskyFailXp: 10,
    chance: 0.6,
  },
];

/** Onboarding in fünf Schritten. */
export const ONBOARDING_STEPS: { title: string; tab: 'overview' | 'shops' | 'jobs' | 'character' }[] = [
  { title: 'Erledige deinen ersten Auftrag', tab: 'jobs' },
  { title: 'Eröffne deinen ersten Kramstand', tab: 'shops' },
  { title: 'Stelle Preis oder Aufmachung mit der Live-Vorschau ein', tab: 'shops' },
  { title: 'Schließe deinen ersten Tag ab', tab: 'overview' },
  { title: 'Schalte dein erstes Werkzeug frei', tab: 'character' },
];

/** Runde 9: Fähigkeiten des Spielers. Start bei 1, Maximum 10. */
export const STAT_DEFS: { id: SkillId; label: string; description: string; effect: string }[] = [
  {
    id: 'sales',
    label: 'Verkauf',
    description: 'Du kennst die Kunden und bringst das Sortiment an die Frau und den Mann.',
    effect: 'Je Punkt über 1: +2 % Nachfrage und Zufriedenheit in deinen Betrieben.',
  },
  {
    id: 'craft',
    label: 'Handwerk',
    description: 'Du baust und reparierst selbst, statt alles teuer einzukaufen.',
    effect: 'Je Punkt über 1: Aufmachung und Umbauten kosten 2 % weniger.',
  },
  {
    id: 'logistics',
    label: 'Logistik',
    description: 'Du hältst Regale voll und den Ablauf im Laden in Schwung.',
    effect: 'Je Punkt über 1: +2 % Kapazität in deinen Betrieben.',
  },
  {
    id: 'finance',
    label: 'Finanzen',
    description: 'Du achtest auf Miete, Löhne und laufende Kosten.',
    effect: 'Je Punkt über 1: Miete, Löhne und Unterhalt kosten 2 % weniger.',
  },
];

export const STAT_MIN = 1;
export const STAT_MAX = 10;
/** Trainingspunkte bis zum nächsten Fähigkeitspunkt. */
export const STAT_STEP = 6;
/** Wirkung je Fähigkeitspunkt über 1 (2 %). */
export const STAT_EFFECT_PER_POINT = 0.02;

/** Eigene Arbeit im Unternehmen: kostet Fokus, gibt XP und Training auf zwei Fähigkeiten. */
export const COMPANY_WORK: { xp: number; training: Partial<Record<SkillId, number>> } = {
  xp: 4,
  training: { sales: 2, logistics: 2 },
};

/** Appartement: Stufe 1 bis 3, mehr Platz für Personal und schönere Räume. */
export const APARTMENT: {
  maxLevel: 3;
  baseSlots: number;
  slotsPerLevel: number;
  /** Kosten für den Ausbau von Stufe x auf x+1 (Index 0 = Stufe 1 → 2) */
  upgradeCosts: number[];
  levelLabels: string[];
} = {
  maxLevel: 3,
  baseSlots: 2,
  slotsPerLevel: 1,
  upgradeCosts: [400, 900],
  levelLabels: ['1 Zimmer', '2 Zimmer', '3 Zimmer'],
};

/** Personal im Appartement: trainiert jeden Tag eine Fähigkeit. */
export const APARTMENT_STAFF_TIERS: ApartmentStaffTierInfo[] = [
  { tier: 1, label: 'Aushilfe', hireCost: 50, wage: 12, trainingPerDay: 1 },
  { tier: 2, label: 'Trainer:in', hireCost: 140, wage: 26, trainingPerDay: 2 },
  { tier: 3, label: 'Profi-Coach', hireCost: 320, wage: 44, trainingPerDay: 3 },
];

/** Ordentliche Startbelegung für neue Shops (Preis = Tipp-Preis). */
export const STARTER_PRODUCTS: Record<'cart' | 'shop', string[]> = {
  cart: ['coffee', 'pastry'],
  shop: ['coffee', 'pastry', 'sandwich', 'lemonade'],
};

/** D2: Nebenbetrieb Rösterei. Liefert eigenen Kaffee für die eigenen Betriebe. */
export const ROASTERY: {
  setupCost: number;
  requiredLevel: number;
  quantities: number[];
  qualities: { id: RoasteryQuality; label: string; cost: number; appealBonus: number }[];
  roasts: { id: RoasteryRoast; label: string; costFactor: number; appealBonus: number }[];
} = {
  setupCost: 750,
  requiredLevel: 4,
  quantities: [20, 40, 60],
  qualities: [
    { id: 'einfach', label: 'Einfach', cost: 0.65, appealBonus: 0 },
    { id: 'fein', label: 'Fein', cost: 0.8, appealBonus: 0.02 },
    { id: 'premium', label: 'Premium', cost: 1.15, appealBonus: 0.04 },
  ],
  roasts: [
    { id: 'hell', label: 'Hell', costFactor: 0.95, appealBonus: 0 },
    { id: 'mittel', label: 'Mittel', costFactor: 1.0, appealBonus: 0.01 },
    { id: 'dunkel', label: 'Dunkel', costFactor: 1.1, appealBonus: 0.02 },
  ],
};

/** A3: Sichtbarer Umbau. Jede Stufe der Aufmachung ist ein konkretes Projekt. */
export const PROJECTS: Record<'cart' | 'shop', ProjectInfo[]> = {
  cart: [
    { name: 'Kreidetafel', description: 'Das heutige Angebot steht groß vor dem Stand.' },
    { name: 'Sitzbank', description: 'Kunden können kurz Platz nehmen und bleiben länger.' },
    { name: 'Sonnenschirm', description: 'Schutz vor Sonne und Regen macht den Stand gemütlich.' },
  ],
  shop: [
    { name: 'Kreidetafel', description: 'Das heutige Angebot steht groß an der Tür.' },
    { name: 'Sitzbank', description: 'Ein Platz zum Verweilen vor dem Laden.' },
    { name: 'Pflanzenkübel', description: 'Grün vor der Tür und am Fenster.' },
    { name: 'Glasaufsatz an der Theke', description: 'Die Auslage wirkt sauber und wertig.' },
    { name: 'Warme Beleuchtung', description: 'Licht, das den Laden abends einladend macht.' },
  ],
};

/** Jede Stufe Aufmachung gibt so viel Anziehung (7 %). */
export const CARD_VISITOR_BONUS = 0.25;
export const CARD_APPEAL_BONUS = 0.1;
export const CARD_CAPACITY_BONUS = 0.2;
export const CARD_RENT_DISCOUNT = 0.2;
/** So viele erfolgreiche Aufträge je Zweig bringen eine Kontaktkarte. */
export const CARDS_PER_SKILL = 2;

export const CONTACT_CARDS: Record<SkillId, { title: string; description: string }> = {
  sales: { title: 'Stammkunden-Tipp', description: 'Ein Tag: 25 % mehr Kundenstrom in einem Betrieb.' },
  craft: { title: 'Bauhilfe', description: 'Ein Tag: 10 % mehr Anziehung in einem Betrieb.' },
  logistics: { title: 'Extra-Lieferung', description: 'Ein Tag: 20 % mehr Kapazität in einem Betrieb.' },
  finance: { title: 'Mietnachlass', description: 'Ein Tag: 20 % weniger Miete in einem Betrieb.' },
};

/** D3: Stadtpuls. Die Events wechseln im Wochenrhythmus. */
export const CITY_EVENTS: CityEvent[] = [
  {
    id: 'wochenmarkt-fest',
    name: 'Wochenmarkt-Fest',
    description: 'Der Markt füllt sich. Eilige und Schnäppchenjäger kommen zahlreicher.',
    dayOffset: 4,
    locationIds: ['markt', 'parkwiese'],
    mixShift: { eilig: 0.1, schnaeppchen: 0.1, geniesser: -0.2 },
    trafficFactor: 1.3,
    jobBonusPay: 6,
    jobBonusXp: 4,
  },
  {
    id: 'buerofruehstueck',
    name: 'Bürofrühstück',
    description: 'Die Büros bestellen früh. Eilige Kunden drängen sich im Büroviertel und am Bahnhof.',
    dayOffset: 4,
    locationIds: ['buero', 'bahnhof'],
    mixShift: { eilig: 0.2, geniesser: -0.1, schnaeppchen: -0.1 },
    trafficFactor: 1.3,
    jobBonusPay: 6,
    jobBonusXp: 4,
  },
  {
    id: 'campusfest',
    name: 'Campusfest',
    description: 'Studierende feiern. Am Campus und in der Altstadt wird es voll und preisbewusst.',
    dayOffset: 4,
    locationIds: ['campus', 'altstadt'],
    mixShift: { eilig: 0.05, schnaeppchen: 0.15, geniesser: -0.2 },
    trafficFactor: 1.3,
    jobBonusPay: 6,
    jobBonusXp: 4,
  },
  {
    id: 'hafenfest',
    name: 'Hafenfest',
    description: 'Musik am Wasser. Genießer kommen an die Hafenpromenade und in die Altstadt.',
    dayOffset: 4,
    locationIds: ['hafen', 'altstadt'],
    mixShift: { geniesser: 0.2, eilig: -0.1, schnaeppchen: -0.1 },
    trafficFactor: 1.3,
    jobBonusPay: 6,
    jobBonusXp: 4,
  },
];

/** D4: Wochenprojekt. Ein Projekt pro Woche, wechselt im Wochenrhythmus. */
/** D1: Filialleitung. Drei Profile mit je einer sichtbaren Stärke und Schwäche. */
export const BRANCH_MANAGERS: BranchManagerProfile[] = [
  {
    id: 'sparsam',
    name: 'Sparsame Leitung',
    strength: 'Miete, Unterhalt und Personallöhne kosten 10 % weniger.',
    weakness: 'Weniger Ausstrahlung: Anziehung −0,05.',
    hireCost: 180,
    wage: 34,
    costFactor: 0.9,
    appealBonus: -0.05,
    capacityBonus: 0,
    budgetFactor: 1,
  },
  {
    id: 'verkaeufer',
    name: 'Verkaufstalent',
    strength: 'Anziehung +0,08: mehr Kunden und Zufriedenheit.',
    weakness: 'Teurer: Miete, Unterhalt und Personallöhne kosten 10 % mehr.',
    hireCost: 220,
    wage: 42,
    costFactor: 1.1,
    appealBonus: 0.08,
    capacityBonus: 0,
    budgetFactor: 1,
  },
  {
    id: 'organisator',
    name: 'Organisationstalent',
    strength: 'Kapazität +12 %.',
    weakness: 'Plant vorsichtig: 10 % des Lagerbudgets bleiben als Reserve liegen.',
    hireCost: 200,
    wage: 38,
    costFactor: 1,
    appealBonus: 0,
    capacityBonus: 0.12,
    budgetFactor: 0.9,
  },
];

/** D1: Leitplanken, Karten und Kosten der Filialleitung. */
export const BRANCH = {
  minProducts: 1,
  maxProducts: 3,
  priceLevelMin: 80,
  priceLevelMax: 120,
  priceLevelStep: 5,
  budgetMin: 20,
  budgetMax: 400,
  budgetStep: 10,
  defaultBudget: { cart: 90, shop: 250 } as Record<'cart' | 'shop', number>,
  /** Höchstens so viele offene Ausnahme-Karten je Filiale. */
  maxOpenCards: 4,
  /** Jeden dritten Tag kommen zwei Karten statt einer. */
  secondCardEvery: 3,
  /** So viele Stück Ersatzware kauft die Leitung bei ausgefallener Lieferung. */
  deliveryUnits: 12,
  sickCost: 25,
  rivalCost: 15,
  deliveryAppealPenalty: -0.1,
  sickCapacityFactor: 0.85,
  rivalAppealPenalty: -0.06,
};

/** E1: Standardvorlage für das Stadtleben. Der Admin kann sie im Admin-UI ändern. */
export const DEFAULT_NPCS: NpcCompetitor[] = [
  {
    id: 'baeckerei-kruemel',
    name: 'Bäckerei Krümel',
    locationId: 'wohnviertel',
    productId: 'pastry',
    price: 2.8,
    specialty: 'Frisches Gebäck aus dem Ofen',
    enabled: true,
  },
  {
    id: 'cafe-am-eck',
    name: 'Café am Eck',
    locationId: 'campus',
    productId: 'coffee',
    price: 3.6,
    specialty: 'Kaffee für die Pause',
    enabled: true,
  },
  {
    id: 'hafenkiosk',
    name: 'Hafenkiosk',
    locationId: 'hafen',
    productId: 'sandwich',
    price: 5.9,
    specialty: 'Sandwiches für unterwegs',
    enabled: true,
  },
];

/** E1: Regeln der NPC-Konkurrenz. */
export const NPC_RULES = {
  /** Preistoleranz um den NPC-Preis (±15 %). */
  tolerance: 0.15,
  /** Einmal pro Woche senkt ein NPC seinen Preis um 10 %, nie unter die Selbstkosten. */
  weeklyPromoPercent: -10,
  promoDays: 3,
  /** NPC-Preis muss mindestens Einkaufspreis × 1,02 sein. */
  minPriceFactor: 1.02,
  maxNpcs: 3,
  overflowEveryDays: 2,
  overflowUnits: 6,
  overflowPayFactor: 1.8,
  overflowXp: 10,
};

/** E2: Regeln der Spieler-Auftragsbörse. */
export const ORDER_RULES = {
  /** Einstellgebühr als Geldsenke; auf den Lohn gibt es keine Gebühr. */
  feeRate: 0.05,
  maxOwnPerDay: 1,
  maxTakenPerDay: 2,
  /** Erlaubtes Band um den Referenzpreis (±15 %). */
  tolerance: 0.15,
  /** Frist: bis zum Ende des nächsten Welt-Tags. */
  deadlineDays: 1,
};

/** E2: Drei Waren, ein Auftragstyp – feste Vorlagen ohne freie Preise. */
export const ORDER_TEMPLATES: OrderTemplate[] = [
  { id: 'kaffee-20', productId: 'coffee', quantity: 20, reward: 76 },
  { id: 'gebaeck-20', productId: 'pastry', quantity: 20, reward: 56 },
  { id: 'sandwich-15', productId: 'sandwich', quantity: 15, reward: 84 },
];

/** E2: NPC-Aufträge springen ein, wenn die Börse leer ist. */
export const NPC_ORDER_TEMPLATES: NpcOrderTemplate[] = [
  { id: 'stadtkueche', buyerName: 'Stadtküche', productId: 'sandwich', quantity: 10, reward: 56 },
  { id: 'baeckerei', buyerName: 'Bäckerei Krümel', productId: 'pastry', quantity: 12, reward: 33.6 },
  { id: 'buero', buyerName: 'Büroteam am Markt', productId: 'coffee', quantity: 15, reward: 57 },
];

export const WEEKLY_PROJECTS: WeeklyProjectInfo[] = [
  {
    id: 'stadtfest',
    title: 'Stadtfest am Markt',
    description: 'Für das Stadtfest braucht der Markt Gebäck aus deiner Stadt.',
    productId: 'pastry',
    units: 40,
    rewardCash: 96,
    rewardXp: 25,
    partnerCost: 52,
    partnerXp: 10,
  },
  {
    id: 'buero-woche',
    title: 'Bürowoche',
    description: 'Die Büros im Viertel wollen eine Woche lang guten Kaffee.',
    productId: 'coffee',
    units: 30,
    rewardCash: 130,
    rewardXp: 25,
    partnerCost: 76,
    partnerXp: 10,
  },
  {
    id: 'schulfest',
    title: 'Schulfest',
    description: 'Zum Schulfest werden kalte Getränke für die Klassen gebraucht.',
    productId: 'lemonade',
    units: 45,
    rewardCash: 140,
    rewardXp: 25,
    partnerCost: 82,
    partnerXp: 10,
  },
  {
    id: 'stadtlauf',
    title: 'Stadtlauf',
    description: 'Nach dem Lauf hungern die Teilnehmer. Die Stadt bestellt Sandwiches.',
    productId: 'sandwich',
    units: 25,
    rewardCash: 150,
    rewardXp: 25,
    partnerCost: 88,
    partnerXp: 10,
  },
];

