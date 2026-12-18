import { APARTMENT, APARTMENT_STAFF_TIERS, FOCUS_MAX, SKILL_IDS, STAT_MAX, STAT_MIN, STAT_STEP } from './data';
import { advanceOffline, createInitialState, initialStats, initialTraining, refreshFocus } from './engine';
import { ROASTERY } from './data';
import type {
  ApartmentStaff,
  ApartmentState,
  ContactCard,
  DayReport,
  GameState,
  RoasteryState,
  Shop,
  SkillId,
  WeeklyProjectStatus,
} from './types';

export const SAVE_KEY = 'ladenreich-save-v2';
const LEGACY_KEY = 'ladenreich-save-v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // Storage kann in privaten Browsern gesperrt sein.
  }
  return null;
}

/** Repariert fehlende Felder und übernimmt alte Spielstände (v1 → v2). */
export function normalizeState(raw: unknown, now: number = Date.now()): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (data.version !== 1 && data.version !== 2) return null;
  if (typeof data.day !== 'number' || typeof data.cash !== 'number' || !Array.isArray(data.shops)) {
    return null;
  }
  const base = createInitialState(
    typeof data.lastSimAt === 'number' ? data.lastSimAt : now,
    typeof data.playerName === 'string' ? data.playerName : 'Chef',
  );

  const tools: Record<SkillId, boolean> = { sales: false, craft: false, logistics: false, finance: false };
  if (data.version === 2 && data.tools && typeof data.tools === 'object') {
    const rawTools = data.tools as Partial<Record<SkillId, unknown>>;
    for (const id of SKILL_IDS) tools[id] = rawTools[id] === true;
  } else if (data.version === 1 && data.skills && typeof data.skills === 'object') {
    // Alte Skillstufen: ab Stufe 1 wird das Werkzeug freigeschaltet.
    const rawSkills = data.skills as Partial<Record<SkillId, unknown>>;
    for (const id of SKILL_IDS) {
      tools[id] = typeof rawSkills[id] === 'number' && rawSkills[id] >= 1;
    }
  }

  const focus = typeof data.focus === 'number' ? Math.min(FOCUS_MAX, Math.max(0, data.focus)) : FOCUS_MAX;
  const focusUpdatedAt =
    typeof data.focusUpdatedAt === 'number' ? data.focusUpdatedAt : now;

  const jobStreak: Record<SkillId, number> = { sales: 0, craft: 0, logistics: 0, finance: 0 };
  if (data.jobStreak && typeof data.jobStreak === 'object') {
    const rawStreak = data.jobStreak as Partial<Record<SkillId, unknown>>;
    for (const id of SKILL_IDS) {
      jobStreak[id] = typeof rawStreak[id] === 'number' && rawStreak[id] > 0 ? Math.min(1, Math.floor(rawStreak[id])) : 0;
    }
  }

  const cards: ContactCard[] = Array.isArray(data.cards)
    ? (data.cards as Partial<ContactCard>[])
        .filter((c) => c && typeof c.id === 'string' && typeof c.skill === 'string' && SKILL_IDS.includes(c.skill as SkillId))
        .map((c) => ({
          id: c.id as string,
          skill: c.skill as SkillId,
          earnedOnDay: typeof c.earnedOnDay === 'number' ? c.earnedOnDay : 1,
          used: c.used === true,
        }))
    : [];

  let weeklyProject: WeeklyProjectStatus | null = null;
  if (data.weeklyProject && typeof data.weeklyProject === 'object') {
    const wp = data.weeklyProject as Partial<WeeklyProjectStatus>;
    if (typeof wp.weekIndex === 'number' && (wp.mode === 'self' || wp.mode === 'partner')) {
      weeklyProject = { weekIndex: wp.weekIndex, mode: wp.mode };
    }
  }

  let roastery: RoasteryState | null = null;
  if (data.roastery && typeof data.roastery === 'object') {
    const r = data.roastery as Partial<RoasteryState>;
    const quantity = ROASTERY.quantities.includes(r.quantity as number) ? (r.quantity as number) : ROASTERY.quantities[0];
    const quality = ROASTERY.qualities.some((q) => q.id === r.quality) ? (r.quality as RoasteryState['quality']) : 'einfach';
    const roast = ROASTERY.roasts.some((x) => x.id === r.roast) ? (r.roast as RoasteryState['roast']) : 'mittel';
    roastery = { quantity, quality, roast };
  }

  const extraTools = { marginEye: false, craftKit: false };
  if (data.extraTools && typeof data.extraTools === 'object') {
    const rawExtra = data.extraTools as Partial<typeof extraTools>;
    extraTools.marginEye = rawExtra.marginEye === true;
    extraTools.craftKit = rawExtra.craftKit === true;
  }

  // Runde 9: Fähigkeiten, Training und Appartement ergänzen alte Spielstände mit Startwerten.
  const stats = initialStats();
  if (data.stats && typeof data.stats === 'object') {
    const rawStats = data.stats as Partial<Record<SkillId, unknown>>;
    for (const id of SKILL_IDS) {
      const value = rawStats[id];
      if (typeof value === 'number' && Number.isFinite(value)) {
        stats[id] = Math.min(STAT_MAX, Math.max(STAT_MIN, Math.round(value)));
      }
    }
  }
  const training = initialTraining();
  if (data.training && typeof data.training === 'object') {
    const rawTraining = data.training as Partial<Record<SkillId, unknown>>;
    for (const id of SKILL_IDS) {
      const value = rawTraining[id];
      if (typeof value === 'number' && Number.isFinite(value) && stats[id] < STAT_MAX) {
        training[id] = Math.min(STAT_STEP - 1, Math.max(0, Math.floor(value)));
      }
    }
  }
  let apartment: ApartmentState = { level: 1, staff: [] };
  if (data.apartment && typeof data.apartment === 'object') {
    const rawApt = data.apartment as Partial<ApartmentState>;
    const level = typeof rawApt.level === 'number' && Number.isFinite(rawApt.level)
      ? Math.min(APARTMENT.maxLevel, Math.max(1, Math.round(rawApt.level)))
      : 1;
    const staff: ApartmentStaff[] = Array.isArray(rawApt.staff)
      ? (rawApt.staff as Partial<ApartmentStaff>[])
          .filter(
            (m) =>
              m &&
              typeof m.id === 'string' &&
              typeof m.name === 'string' &&
              SKILL_IDS.includes(m.stat as SkillId) &&
              APARTMENT_STAFF_TIERS.some((t) => t.tier === m.tier),
          )
          .map((m) => ({ id: m.id as string, name: m.name as string, stat: m.stat as SkillId, tier: m.tier as 1 | 2 | 3 }))
      : [];
    apartment = { level: level as 1 | 2 | 3, staff };
  }

  const shops = (data.shops as Shop[]).map((s) => ({
    ...s,
    dayBoost:
      s.dayBoost === 'sales' || s.dayBoost === 'craft' || s.dayBoost === 'logistics' || s.dayBoost === 'finance'
        ? s.dayBoost
        : null,
  }));

  const state: GameState = {
    ...base,
    ...(data as Partial<GameState>),
    version: 2,
    tools,
    focus,
    focusUpdatedAt,
    skillPoints: typeof data.skillPoints === 'number' ? data.skillPoints : 0,
    jobsDoneToday: typeof data.jobsDoneToday === 'number' ? data.jobsDoneToday : 0,
    onboardingStep: typeof data.onboardingStep === 'number' ? data.onboardingStep : 5,
    dailyGoal: data.dailyGoal && typeof data.dailyGoal === 'object' ? (data.dailyGoal as GameState['dailyGoal']) : null,
    lastJobResult: null,
    shops,
    history: Array.isArray(data.history) ? (data.history as DayReport[]) : [],
    cards,
    jobStreak,
    weeklyProject,
    roastery,
    extraTools,
    stats,
    training,
    apartment,
    companyShifts: typeof data.companyShifts === 'number' && data.companyShifts > 0 ? Math.floor(data.companyShifts) : 0,
    lastWork: null,
  };
  return state;
}

/** Exportiert den Spielstand als Text. */
export function exportState(state: GameState): string {
  return JSON.stringify(state);
}

/** Liest einen exportierten Spielstand ein. Wirft einen deutschen Fehler, wenn der Text nicht passt. */
export function importState(text: string, now: number = Date.now()): GameState {
  let raw: unknown;
  try {
    raw = JSON.parse(text.trim());
  } catch {
    throw new Error('Der Text ist kein gültiger Spielstand.');
  }
  const state = normalizeState(raw, now);
  if (!state) throw new Error('Der Text passt nicht zu Ladenreich.');
  return { ...state, lastSimAt: now };
}

export function serializeState(state: GameState): string {
  return JSON.stringify(state);
}

export function saveState(state: GameState, storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, serializeState(state));
    return true;
  } catch {
    return false;
  }
}

export interface LoadResult {
  state: GameState;
  offlineReports: DayReport[];
  loaded: boolean;
}

/**
 * Lädt den Spielstand und simuliert verpasste Tage (max. 7).
 * Ohne Spielstand startet ein neues Spiel.
 */
export function loadGame(
  now: number,
  storage: StorageLike | null = defaultStorage(),
): LoadResult {
  if (storage) {
    try {
      const text = storage.getItem(SAVE_KEY) ?? storage.getItem(LEGACY_KEY);
      if (text) {
        const state = normalizeState(JSON.parse(text), now);
        if (state) {
          const { state: advanced, reports } = advanceOffline(state, now);
          return { state: refreshFocus(advanced, now), offlineReports: reports, loaded: true };
        }
      }
    } catch {
      // Kaputten Spielstand ignorieren und neu starten.
    }
  }
  return { state: createInitialState(now), offlineReports: [], loaded: false };
}

export function clearSave(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(SAVE_KEY);
    storage.removeItem(LEGACY_KEY);
  } catch {
    // nichts zu tun
  }
}
