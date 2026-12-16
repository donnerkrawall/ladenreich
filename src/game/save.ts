import { ENERGY_PER_DAY, SKILL_IDS } from './data';
import { advanceOffline, createInitialState } from './engine';
import type { DayReport, GameState } from './types';

export const SAVE_KEY = 'ladenreich-save-v1';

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

/** Repariert fehlende Felder, falls ein alter Spielstand geladen wird. */
export function normalizeState(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Partial<GameState>;
  if (data.version !== 1) return null;
  if (typeof data.day !== 'number' || typeof data.cash !== 'number' || !Array.isArray(data.shops)) {
    return null;
  }
  const base = createInitialState(
    typeof data.lastSimAt === 'number' ? data.lastSimAt : Date.now(),
    typeof data.playerName === 'string' ? data.playerName : 'Chef',
  );
  const skills = { sales: 0, craft: 0, logistics: 0, finance: 0 };
  for (const id of SKILL_IDS) {
    const value = data.skills?.[id];
    skills[id] = typeof value === 'number' && value >= 0 ? value : 0;
  }
  return {
    ...base,
    ...data,
    version: 1,
    skills,
    energy: typeof data.energy === 'number' ? Math.min(ENERGY_PER_DAY, Math.max(0, data.energy)) : ENERGY_PER_DAY,
    shops: data.shops,
    history: Array.isArray(data.history) ? data.history : [],
  } as GameState;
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
      const text = storage.getItem(SAVE_KEY);
      if (text) {
        const state = normalizeState(JSON.parse(text));
        if (state) {
          const { state: advanced, reports } = advanceOffline(state, now);
          return { state: advanced, offlineReports: reports, loaded: true };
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
  } catch {
    // nichts zu tun
  }
}
