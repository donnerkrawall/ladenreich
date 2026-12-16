import { FOCUS_MAX, SKILL_IDS } from './data';
import { advanceOffline, createInitialState, refreshFocus } from './engine';
import type { DayReport, GameState, SkillId } from './types';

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
    shops: data.shops as GameState['shops'],
    history: Array.isArray(data.history) ? (data.history as DayReport[]) : [],
  };
  return state;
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
