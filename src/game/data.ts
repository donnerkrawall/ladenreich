import type {
  FreelanceJob,
  Location,
  Product,
  ShopTypeConfig,
  SkillId,
  SkillInfo,
  StaffTier,
} from './types';

/** Ein Spieltag entspricht 24 Stunden Echtzeit. */
export const DAY_MS = 24 * 60 * 60 * 1000;
export const ENERGY_PER_DAY = 6;
export const START_CASH = 300;
export const START_DAY = 1;

/** Maximal so viele Tage werden beim Offline-Kommen automatisch simuliert. */
export const MAX_OFFLINE_DAYS = 7;

/** Verkaufspreis-Faktor: pf = clamp(PRICE_FACTOR_INTERCEPT - preis/referenzpreis, MIN, MAX) */
export const PRICE_FACTOR_INTERCEPT = 2.0;
export const PRICE_FACTOR_MIN = 0.2;
export const PRICE_FACTOR_MAX = 1.6;

export const APPEAL_PER_DECOR_LEVEL = 0.07;
export const APPEAL_PER_SALES_LEVEL = 0.06;
export const APPEAL_OWNER_SHIFT = 0.06;
export const UNSTAFFED_CAPACITY_FACTOR = 0.75;
export const OWNER_SHIFT_CAPACITY_BONUS = 0.1;

export const COST_REDUCTION_PER_CRAFT_LEVEL = 0.08;
export const CAPACITY_BONUS_PER_LOGISTICS_LEVEL = 0.1;
export const EXTRA_SLOT_AT_LOGISTICS_LEVEL = 2;
export const FIXED_COST_REDUCTION_PER_FINANCE_LEVEL = 0.06;

export const XP_PER_SHOP_DAY = 10;
export const XP_PER_OWNER_SHIFT = 8;

export const MAX_SKILL_LEVEL = 3;
export const MAX_HISTORY = 14;

/** Levelschwellen (kumulierte XP). Index 0 = Level 1. */
export const LEVEL_XP: number[] = [
  0, 90, 230, 420, 660, 950, 1300, 1700, 2200, 2800, 3500, 4300, 5200, 6200,
  7300, 8500, 9800, 11200, 12700, 14300, 16000, 17800, 19700, 21700, 23800,
];

export const SKILLS: SkillInfo[] = [
  {
    id: 'sales',
    name: 'Verkauf',
    emoji: '🗣️',
    description: 'Du weißt, wie man Kunden anspricht.',
    effectPerLevel: '+6 % Nachfrage pro Stufe',
  },
  {
    id: 'craft',
    name: 'Handwerk',
    emoji: '🥣',
    description: 'Du kaufst klüger ein und arbeitest sauberer.',
    effectPerLevel: '−8 % Einkaufskosten pro Stufe',
  },
  {
    id: 'logistics',
    name: 'Logistik',
    emoji: '📦',
    description: 'Mehr Platz, mehr Regale, mehr Durchsatz.',
    effectPerLevel: '+10 % Kapazität pro Stufe, ab Stufe 2 ein extra Regalplatz',
  },
  {
    id: 'finance',
    name: 'Finanzen',
    emoji: '🧾',
    description: 'Du drückst Miete, Löhne und Deko-Kosten.',
    effectPerLevel: '−6 % Fixkosten pro Stufe',
  },
];

export const SKILL_IDS: SkillId[] = ['sales', 'craft', 'logistics', 'finance'];

export const PRODUCTS: Product[] = [
  { id: 'coffee', name: 'Kaffee', emoji: '☕', cost: 1.55, basePrice: 3.8, popularity: 1.2, category: 'Getränk' },
  { id: 'pastry', name: 'Gebäck', emoji: '🥐', cost: 1.05, basePrice: 2.8, popularity: 1.0, category: 'Backware' },
  { id: 'sandwich', name: 'Sandwich', emoji: '🥪', cost: 2.55, basePrice: 5.6, popularity: 0.8, category: 'Imbiss' },
  { id: 'lemonade', name: 'Limonade', emoji: '🍋', cost: 1.25, basePrice: 3.2, popularity: 0.9, category: 'Getränk' },
];

export const LOCATIONS: Location[] = [
  { id: 'markt', name: 'Wochenmarkt', blurb: 'Günstige Miete, ruhige Lage. Gut für den ersten Stand.', footTraffic: 72, rent: 25, priceIndex: 0.9, competition: 0.2 },
  { id: 'gewerbehof', name: 'Gewerbehof', blurb: 'Abgelegen und billig. Nur etwas für Sparfüchse.', footTraffic: 60, rent: 30, priceIndex: 0.85, competition: 0.2 },
  { id: 'wohnviertel', name: 'Wohnviertel Süd', blurb: 'Solide Nachbarschaft mit Stammkunden.', footTraffic: 96, rent: 45, priceIndex: 1.0, competition: 0.4 },
  { id: 'parkwiese', name: 'Parkwiese', blurb: 'Viele Spaziergänger, wenig Konkurrenz, niedrige Preise.', footTraffic: 110, rent: 55, priceIndex: 0.9, competition: 0.3 },
  { id: 'campus', name: 'Uni-Campus', blurb: 'Viele junge Kunden, aber preisbewusst.', footTraffic: 150, rent: 85, priceIndex: 0.95, competition: 0.8 },
  { id: 'altstadt', name: 'Altstadtgasse', blurb: 'Touristen zahlen mehr. Miete und Konkurrenz sind mittel.', footTraffic: 130, rent: 95, priceIndex: 1.15, competition: 0.9 },
  { id: 'buero', name: 'Büroviertel', blurb: 'Hohe Preise, hohe Miete. Mittagspause ist Stoßzeit.', footTraffic: 160, rent: 125, priceIndex: 1.25, competition: 0.9 },
  { id: 'hafen', name: 'Hafenpromenade', blurb: 'Viel Laufkundschaft, viel Konkurrenz.', footTraffic: 195, rent: 160, priceIndex: 1.05, competition: 1.0 },
  { id: 'bahnhof', name: 'Bahnhofsvorplatz', blurb: 'Viel Verkehr, aber drei Läden streiten um jeden Kunden.', footTraffic: 180, rent: 150, priceIndex: 1.1, competition: 1.2 },
  { id: 'einkaufsmeile', name: 'Einkaufsmeile', blurb: 'Die Top-Lage der Stadt. Teuer, aber riesige Reichweite.', footTraffic: 240, rent: 225, priceIndex: 1.1, competition: 1.5 },
];

export const SHOP_TYPES: Record<'cart' | 'shop', ShopTypeConfig> = {
  cart: {
    type: 'cart',
    label: 'Kramstand',
    emoji: '🛒',
    setupCost: 320,
    upgradeCost: 1150,
    requiredLevel: 1,
    baseCapacity: 55,
    baseSlots: 2,
    maxDecor: 3,
    maxStaff: 1,
    decorCosts: [35, 60, 90],
    upkeepPerDecorLevel: 3,
  },
  shop: {
    type: 'shop',
    label: 'Laden',
    emoji: '🏪',
    setupCost: 1400,
    upgradeCost: 0,
    requiredLevel: 3,
    baseCapacity: 110,
    baseSlots: 4,
    maxDecor: 5,
    maxStaff: 3,
    decorCosts: [80, 130, 190, 260, 340],
    upkeepPerDecorLevel: 6,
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

export const JOBS: FreelanceJob[] = [
  {
    id: 'helper',
    emoji: '🧹',
    title: 'Aushilfe im Café',
    description: 'Tische wischen, Kaffee servieren. Immer verfügbar, wenig Lohn.',
    energy: 1,
    basePay: 11,
    xp: 10,
  },
  {
    id: 'courier',
    emoji: '🚲',
    title: 'Kurierfahrt',
    description: 'Pakete durch die Stadt fahren. Braucht Level 2.',
    energy: 2,
    basePay: 24,
    xp: 22,
    minLevel: 2,
    paySkill: 'logistics',
  },
  {
    id: 'bake',
    emoji: '🥖',
    title: 'Bäckerei-Auftrag',
    description: 'Frühschicht am Ofen. Braucht Handwerk 1.',
    energy: 2,
    basePay: 24,
    xp: 22,
    requiredSkill: { skill: 'craft', level: 1 },
    paySkill: 'craft',
  },
  {
    id: 'sale',
    emoji: '📣',
    title: 'Verkaufsaktion',
    description: 'Stände vor dem Supermarkt betreuen. Braucht Verkauf 1.',
    energy: 2,
    basePay: 24,
    xp: 22,
    requiredSkill: { skill: 'sales', level: 1 },
    paySkill: 'sales',
  },
  {
    id: 'books',
    emoji: '🧮',
    title: 'Buchhaltung für den Kiosk',
    description: 'Quittungen sortieren und Kasse prüfen. Braucht Finanzen 1.',
    energy: 2,
    basePay: 24,
    xp: 24,
    requiredSkill: { skill: 'finance', level: 1 },
    paySkill: 'finance',
  },
];

/** Ordentliche Startbelegung für neue Shops (Preis = Referenzpreis). */
export const STARTER_PRODUCTS: Record<'cart' | 'shop', string[]> = {
  cart: ['coffee', 'pastry'],
  shop: ['coffee', 'pastry', 'sandwich', 'lemonade'],
};
