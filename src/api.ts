import type { PlayerAction } from './game/actions';
import type { BotBehavior, MarketListing, MarketStock, MarketTrade } from './game/market';
import type { DayReport, GameState, NpcCompetitor, OrderBoardView } from './game/types';

/** Browser-Anbindung an den Ladenreich-Server. Der Browser rechnet nichts, er zeigt nur an und schickt Aktionen. */

export interface Session {
  playerId: string;
  token: string;
  playerName: string;
}

export interface WorldPlayer {
  id: string;
  name: string;
  isBot: boolean;
  day: number;
  level: number;
  cash: number;
  shops: number;
  xp: number;
  botEnabled?: boolean;
}

export interface WorldBot extends WorldPlayer {
  isBot: true;
  behavior: BotBehavior;
  lastTickAt: string | null;
  lastProducedDay: number;
}

export interface WorldLogEntry {
  id: number;
  playerId: string | null;
  type: string;
  payload: unknown;
  createdAt: string;
}

export interface WorldSnapshot {
  worldNow: number;
  worldDay: number;
  clockOffsetMs: number;
  tick: number;
  dbDialect: string;
  players: WorldPlayer[];
  bots: WorldBot[];
  /** E1: aktuelle NPC-Vorlage der Welt. */
  npcs: NpcCompetitor[];
  listings: MarketListing[];
  trades: MarketTrade[];
  actionLog: WorldLogEntry[];
}

export interface PlayerResponse {
  playerId: string;
  token: string;
  playerName: string;
  state: GameState;
  report: DayReport | null;
  offlineReports: DayReport[];
  world: WorldSnapshot;
  stock: MarketStock;
}

export interface WorldBundle {
  world: WorldSnapshot;
  stock: MarketStock;
}

const SESSION_KEY = 'ladenreich-mmo-session-v1';

export function loadStoredSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<Session>;
    if (typeof data.playerId === 'string' && typeof data.token === 'string' && typeof data.playerName === 'string') {
      return { playerId: data.playerId, token: data.token, playerName: data.playerName };
    }
  } catch {
    // kaputte Sitzung ignorieren
  }
  return null;
}

export function storeSession(session: Session | null): void {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Speicher gesperrt – Sitzung gilt dann nur für diesen Tab
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  session?: Session;
  adminKey?: string;
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opts.session) {
    headers['x-player-id'] = opts.session.playerId;
    headers['x-player-token'] = opts.session.token;
  }
  if (opts.adminKey) headers['x-admin-key'] = opts.adminKey;
  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new Error('Der Server ist nicht erreichbar. Läuft er? (npm run dev)');
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message =
      data && typeof data === 'object' && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : 'Das hat nicht geklappt.';
    throw new Error(message);
  }
  return data as T;
}

export async function createPlayer(name: string, password: string): Promise<Session & { response: PlayerResponse }> {
  const data = await request<PlayerResponse>('/api/players', { method: 'POST', body: { name, password } });
  const session: Session = { playerId: data.playerId, token: data.token, playerName: data.playerName };
  storeSession(session);
  return { ...session, response: data };
}

export async function loginPlayer(name: string, password: string): Promise<Session & { response: PlayerResponse }> {
  const data = await request<PlayerResponse>('/api/auth/login', { method: 'POST', body: { name, password } });
  const session: Session = { playerId: data.playerId, token: data.token, playerName: data.playerName };
  storeSession(session);
  return { ...session, response: data };
}

export async function changePassword(session: Session, currentPassword: string, newPassword: string): Promise<void> {
  await request<{ ok: boolean }>('/api/player/password', { session, method: 'POST', body: { currentPassword, newPassword } });
}

export async function resumeSession(session: Session): Promise<PlayerResponse> {
  return request<PlayerResponse>('/api/session', { method: 'POST', body: { playerId: session.playerId, token: session.token } });
}

export async function sendAction(session: Session, action: PlayerAction): Promise<PlayerResponse> {
  return request<PlayerResponse>('/api/player/action', { method: 'POST', session, body: { action } });
}

export async function fetchWorld(session: Session): Promise<WorldBundle> {
  return request<WorldBundle>('/api/world', { session });
}

export async function exportText(session: Session): Promise<string> {
  const data = await request<{ text: string }>('/api/player/export', { session });
  return data.text;
}

export async function importText(session: Session, text: string): Promise<PlayerResponse> {
  return request<PlayerResponse>('/api/player/import', { session, method: 'POST', body: { text } });
}

export async function resetPlayer(session: Session): Promise<PlayerResponse> {
  return request<PlayerResponse>('/api/player/reset', { session, method: 'POST', body: {} });
}

export async function createListing(session: Session, productId: string, quantity: number, pricePerUnit: number): Promise<WorldBundle> {
  return request<WorldBundle>('/api/market/listings', { session, method: 'POST', body: { productId, quantity, pricePerUnit } });
}

export async function buyListing(
  session: Session,
  listingId: string,
  quantity?: number,
): Promise<WorldBundle & { state: GameState; trade: MarketTrade }> {
  return request<WorldBundle & { state: GameState; trade: MarketTrade }>(
    `/api/market/listings/${encodeURIComponent(listingId)}/buy`,
    { session, method: 'POST', body: quantity === undefined ? {} : { quantity } },
  );
}

export async function cancelListing(session: Session, listingId: string): Promise<WorldBundle> {
  return request<WorldBundle>(`/api/market/listings/${encodeURIComponent(listingId)}`, { session, method: 'DELETE' });
}

export async function adminLogin(name: string, password: string): Promise<string> {
  const data = await request<{ ok: boolean; token: string }>('/api/admin/login', {
    method: 'POST',
    body: { name, password },
  });
  return data.token;
}

export async function adminFetchBots(adminKey: string): Promise<WorldBundle> {
  return request<WorldBundle>('/api/admin/bots', { adminKey });
}

export async function adminPatchBot(
  adminKey: string,
  botId: string,
  patch: { enabled?: boolean; behavior?: Partial<BotBehavior>; cash?: number },
): Promise<WorldBundle> {
  return request<WorldBundle>(`/api/admin/bots/${encodeURIComponent(botId)}`, { adminKey, method: 'PATCH', body: patch });
}

export async function adminBotAction(adminKey: string, botId: string, action: 'work' | 'openShop' | 'price' | 'market'): Promise<WorldBundle> {
  return request<WorldBundle>(`/api/admin/bots/${encodeURIComponent(botId)}/action`, { adminKey, method: 'POST', body: { action } });
}

export async function adminTick(adminKey: string): Promise<WorldBundle & { active: number }> {
  return request<WorldBundle & { active: number }>('/api/admin/tick', { adminKey, method: 'POST', body: {} });
}

export async function adminAdvance(adminKey: string, days: number): Promise<WorldBundle & { days: number }> {
  return request<WorldBundle & { days: number }>('/api/admin/advance', { adminKey, method: 'POST', body: { days } });
}

/** E1: NPC-Vorlage (Stadtleben) über das Admin-UI speichern. */
export async function adminSaveNpcs(adminKey: string, npcs: NpcCompetitor[]): Promise<WorldBundle> {
  return request<WorldBundle>('/api/admin/npcs', { adminKey, method: 'PUT', body: { npcs } });
}

/** E2: Spieler-Auftragsbörse. */
export interface OrderResult {
  state: GameState;
  stock: MarketStock;
  board: OrderBoardView;
  delivered?: {
    orderId: string;
    creatorName: string;
    isNpc: boolean;
    productId: string;
    quantity: number;
    reward: number;
  };
}

export async function fetchOrderBoard(session: Session): Promise<{ board: OrderBoardView }> {
  return request<{ board: OrderBoardView }>('/api/orders', { session });
}

export async function postOrder(session: Session, templateId: string): Promise<OrderResult> {
  return request<OrderResult>('/api/orders', { session, method: 'POST', body: { templateId } });
}

export async function deliverOrder(session: Session, orderId: string): Promise<OrderResult> {
  return request<OrderResult>(`/api/orders/${encodeURIComponent(orderId)}/deliver`, { session, method: 'POST', body: {} });
}
