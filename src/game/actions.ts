import {
  applyBrakeAction,
  applyPriceMultiplier,
  closeRoastery,
  closeShop,
  completeTutorial,
  deliverWeeklyProject,
  doJob,
  doNpcJob,
  downgradeDecor,
  endDay,
  fireApartmentStaff,
  fireBranchManager,
  fireStaff,
  hireApartmentStaff,
  hireBranchManager,
  hireStaff,
  moveShop,
  openRoastery,
  openShop,
  resolveBranchCard,
  setDailyGoal,
  setOwnerWorks,
  setPrice,
  setRoastery,
  skipOnboarding,
  unlockExtraTool,
  unlockTool,
  updateBranch,
  upgradeDecor,
  upgradeShopToLaden,
  upgradeApartment,
  useContactCard,
  workInCompany,
} from './engine';
import type {
  BrakeAction,
  DailyGoal,
  DayReport,
  ExtraToolId,
  GameState,
  JobMode,
  RoasteryState,
  ShopType,
  SkillId,
} from './types';

/**
 * Jede Aktion, die ein Spieler auslöst, ist ein benannter Befehl.
 * Der Browser schickt nur diese Befehle an den Server, die Spiellogik läuft auf dem Server.
 */
export type PlayerAction =
  | { type: 'endDay' }
  | { type: 'setDailyGoal'; goal: DailyGoal }
  | { type: 'skipOnboarding' }
  | { type: 'completeTutorial' }
  | { type: 'brake'; action: BrakeAction }
  | { type: 'doJob'; jobId: string; mode: JobMode }
  | { type: 'setPrice'; shopId: string; productId: string; price: number | null }
  | { type: 'applyShopDraft'; shopId: string; priceMultiplier?: number; decorTo?: number; ownerWorks?: boolean }
  | { type: 'upgradeDecor'; shopId: string }
  | { type: 'downgradeDecor'; shopId: string }
  | { type: 'setOwnerWorks'; shopId: string; ownerWorks: boolean }
  | { type: 'useContactCard'; shopId: string; cardId: string }
  | { type: 'hireStaff'; shopId: string; tier: 1 | 2 | 3 }
  | { type: 'fireStaff'; shopId: string; memberId: string }
  | { type: 'upgradeShopToLaden'; shopId: string }
  | { type: 'moveShop'; shopId: string; locationId: string }
  | { type: 'closeShop'; shopId: string }
  | { type: 'openShop'; shopType: ShopType; locationId: string }
  | { type: 'openRoastery' }
  | { type: 'setRoastery'; patch: Partial<Pick<RoasteryState, 'quantity' | 'quality' | 'roast'>> }
  | { type: 'closeRoastery' }
  | { type: 'deliverWeekly'; mode: 'self' | 'partner' }
  | { type: 'unlockTool'; toolId: SkillId }
  | { type: 'unlockExtraTool'; toolId: ExtraToolId }
  | { type: 'workInCompany' }
  | { type: 'hireApartmentStaff'; stat: SkillId; tier: 1 | 2 | 3 }
  | { type: 'fireApartmentStaff'; memberId: string }
  | { type: 'upgradeApartment' }
  | { type: 'hireBranchManager'; shopId: string; profileId: string }
  | { type: 'updateBranch'; shopId: string; priceLevel?: number; productIds?: string[]; stockBudget?: number }
  | { type: 'fireBranchManager'; shopId: string }
  | { type: 'resolveBranchCard'; cardId: string; optionId: string }
  | { type: 'doNpcJob' };

export interface ActionResult {
  state: GameState;
  report?: DayReport;
}

/** So schicken die Oberflächen-Bausteine ihre Befehle an den Server. */
export type Act = (action: PlayerAction) => void;

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object';
}

/** Führt eine Spieleraktion auf dem Server aus. Wirft bei Regelverstößen einen deutschen Fehler. */
export function applyPlayerAction(
  state: GameState,
  rawAction: unknown,
  now: number,
  rng: () => number = Math.random,
): ActionResult {
  if (!isObject(rawAction) || typeof rawAction.type !== 'string') {
    throw new Error('Unbekannte Aktion.');
  }
  const a = rawAction as Record<string, unknown> & { type: string };
  const str = (key: string): string => {
    if (typeof a[key] !== 'string') throw new Error('Unbekannte Aktion.');
    return a[key] as string;
  };
  const shopId = () => str('shopId');

  switch (a.type) {
    case 'endDay': {
      const res = endDay(state, now);
      return { state: res.state, report: res.report };
    }
    case 'setDailyGoal':
      return { state: setDailyGoal(state, a.goal as DailyGoal) };
    case 'skipOnboarding':
      return { state: skipOnboarding(state) };
    case 'completeTutorial':
      return { state: completeTutorial(state) };
    case 'brake':
      return { state: applyBrakeAction(state, a.action as BrakeAction) };
    case 'doJob':
      return { state: doJob(state, str('jobId'), a.mode as JobMode, now, rng) };
    case 'setPrice': {
      const price = a.price === null ? null : Number(a.price);
      return { state: setPrice(state, shopId(), str('productId'), price) };
    }
    case 'applyShopDraft': {
      const shop = state.shops.find((s) => s.id === shopId());
      if (!shop) throw new Error('Diesen Betrieb gibt es nicht.');
      let next = state;
      const mult = typeof a.priceMultiplier === 'number' ? a.priceMultiplier : 1;
      if (mult !== 1) next = applyPriceMultiplier(next, shop.id, mult);
      const decorTo = typeof a.decorTo === 'number' ? Math.round(a.decorTo) : shop.decor;
      if (decorTo > shop.decor) {
        for (let i = shop.decor; i < decorTo; i++) {
          next = upgradeDecor(next, shop.id);
        }
      } else if (decorTo < shop.decor) {
        for (let i = shop.decor; i > decorTo; i--) {
          next = downgradeDecor(next, shop.id);
        }
      }
      if (typeof a.ownerWorks === 'boolean' && a.ownerWorks !== shop.ownerWorks) {
        next = setOwnerWorks(next, shop.id, a.ownerWorks);
      }
      return { state: next };
    }
    case 'upgradeDecor':
      return { state: upgradeDecor(state, shopId()) };
    case 'downgradeDecor':
      return { state: downgradeDecor(state, shopId()) };
    case 'setOwnerWorks':
      return { state: setOwnerWorks(state, shopId(), a.ownerWorks === true) };
    case 'useContactCard':
      return { state: useContactCard(state, shopId(), str('cardId')) };
    case 'hireStaff':
      return { state: hireStaff(state, shopId(), (Number(a.tier) as 1 | 2 | 3)) };
    case 'fireStaff':
      return { state: fireStaff(state, shopId(), str('memberId')) };
    case 'upgradeShopToLaden':
      return { state: upgradeShopToLaden(state, shopId()) };
    case 'moveShop':
      return { state: moveShop(state, shopId(), str('locationId')) };
    case 'closeShop':
      return { state: closeShop(state, shopId()) };
    case 'openShop':
      return { state: openShop(state, a.shopType as ShopType, str('locationId')) };
    case 'openRoastery':
      return { state: openRoastery(state) };
    case 'setRoastery':
      return { state: setRoastery(state, (a.patch ?? {}) as Partial<RoasteryState>) };
    case 'closeRoastery':
      return { state: closeRoastery(state) };
    case 'deliverWeekly':
      return { state: deliverWeeklyProject(state, a.mode === 'partner' ? 'partner' : 'self') };
    case 'unlockTool':
      return { state: unlockTool(state, a.toolId as SkillId) };
    case 'unlockExtraTool':
      return { state: unlockExtraTool(state, a.toolId as ExtraToolId) };
    case 'workInCompany':
      return { state: workInCompany(state, now) };
    case 'hireApartmentStaff':
      return { state: hireApartmentStaff(state, str('stat') as SkillId, Number(a.tier) as 1 | 2 | 3) };
    case 'fireApartmentStaff':
      return { state: fireApartmentStaff(state, str('memberId')) };
    case 'upgradeApartment':
      return { state: upgradeApartment(state) };
    case 'hireBranchManager':
      return { state: hireBranchManager(state, shopId(), str('profileId')) };
    case 'updateBranch': {
      const patch: { priceLevel?: number; productIds?: string[]; stockBudget?: number } = {};
      if (a.priceLevel !== undefined) patch.priceLevel = Number(a.priceLevel);
      if (Array.isArray(a.productIds)) patch.productIds = a.productIds.map((id) => String(id));
      if (a.stockBudget !== undefined) patch.stockBudget = Number(a.stockBudget);
      return { state: updateBranch(state, shopId(), patch) };
    }
    case 'fireBranchManager':
      return { state: fireBranchManager(state, shopId()) };
    case 'resolveBranchCard':
      return { state: resolveBranchCard(state, str('cardId'), str('optionId')) };
    case 'doNpcJob':
      return { state: doNpcJob(state, now) };
    default:
      throw new Error('Unbekannte Aktion.');
  }
}
