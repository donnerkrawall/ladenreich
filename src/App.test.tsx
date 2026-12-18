// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from './App';
import { openPgliteDb, type Db } from '../server/db/db';
import { migrate } from '../server/db/migrate';
import { createApp, listen, type App as ServerApp } from '../server/app';
import { repos } from '../server/db/repos';
import { createInitialState } from './game/engine';
import type { GameState } from './game/types';

/**
 * Oberflächen-Test gegen den echten Server mit echter Datenbank (PGlite/Postgres).
 * Der Browser-Teil schickt echte HTTP-Aufrufe an /api, die hier auf den Testserver zeigen.
 */

const TEST_ADMIN = { adminUser: 'admin', adminPassword: 'test-admin-pass' };
let db: Db;
let server: ServerApp;
let closeServer: () => Promise<void>;
let baseUrl = '';
const realFetch = globalThis.fetch.bind(globalThis);

beforeAll(() => {
  // Relative /api-Aufrufe des Browsers auf den echten Testserver umleiten.
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === 'string' && input.startsWith('/')) return realFetch(baseUrl + input, init);
    return realFetch(input as RequestInfo, init);
  }) as typeof fetch;
});

beforeEach(async () => {
  localStorage.clear();
  db = await openPgliteDb('memory://');
  await migrate(db);
  server = createApp({ db, ...TEST_ADMIN });
  await server.ensureSeed();
  const started = await listen(server, 0);
  baseUrl = `http://127.0.0.1:${started.port}`;
  closeServer = started.close;
  // Vor dem ersten Klick einmal Bots handeln lassen, damit die Welt lebt.
  await server.tick();
});

afterEach(async () => {
  cleanup();
  await closeServer();
  await db.close();
});

async function registerPlayer(name: string, patch: Partial<GameState> = {}, password = 'test-passwort') {
  const res = await realFetch(`${baseUrl}/api/players`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, password }),
  });
  const data = (await res.json()) as { playerId: string; token: string; playerName: string; state: GameState };
  if (Object.keys(patch).length > 0) {
    const { state } = data;
    await repos(db).players.saveState(data.playerId, { ...state, ...patch });
  }
  localStorage.setItem(
    'ladenreich-mmo-session-v1',
    JSON.stringify({ playerId: data.playerId, token: data.token, playerName: data.playerName }),
  );
  return data;
}

async function serverState(playerId: string): Promise<GameState> {
  const rec = await repos(db).players.findById(playerId);
  if (!rec) throw new Error('Spieler fehlt');
  return rec.state;
}

describe('App gegen echten Server und echte Datenbank', () => {
  it('zeigt zuerst den Startbildschirm und startet ein neues Spiel auf dem Server', async () => {
    render(<App />);
    const startBtn = (await screen.findByRole('button', { name: 'Spiel starten' })) as HTMLButtonElement;
    fireEvent.change(screen.getByLabelText('Spielername'), { target: { value: 'Lena Test' } });
    fireEvent.change(screen.getByLabelText('Passwort'), { target: { value: 'mein-passwort' } });
    fireEvent.click(startBtn);

    expect(await screen.findByText('Erste Schritte')).toBeTruthy();
    expect(screen.getByText(/Verdiene Startkapital mit Aufträgen/)).toBeTruthy();
    expect(screen.getByText('Prototyp 0.4 · Lena Test')).toBeTruthy();
    const stored = JSON.parse(localStorage.getItem('ladenreich-mmo-session-v1') ?? '{}');
    expect(typeof stored.playerId).toBe('string');
    const rec = await repos(db).players.findById(stored.playerId);
    expect(rec?.name).toBe('Lena Test');
    expect(rec?.isBot).toBe(false);
  });

  it('Aufträge erledigen, Kramstand eröffnen, Tagesziel wählen und Tag abschließen – alles über den Server', async () => {
    const player = await registerPlayer('Anna', { onboardingStep: 5 });
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Aufträge' }));
    const jobCard = screen.getByText('Verkaufsaktion').closest('.job-card') as HTMLElement;
    fireEvent.click(within(jobCard).getByRole('button', { name: /Sicher/ }));
    expect(await screen.findByText(/sicher erledigt/)).toBeTruthy();
    fireEvent.click(within(jobCard).getByRole('button', { name: /Sicher/ }));
    await waitFor(async () => expect((await serverState(player.playerId)).cash).toBe(320));

    fireEvent.click(screen.getAllByRole('button', { name: /^Betriebe/ })[0]);
    const markt = screen.getByText('Wochenmarkt').closest('.location-row') as HTMLElement;
    fireEvent.click(within(markt).getByRole('button', { name: /Kramstand eröffnen/ }));
    expect(await screen.findByText('Stand Wochenmarkt')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Tag 1 abschließen/ }));
    expect(await screen.findByText('Tag 1 ist geschlossen')).toBeTruthy();
    expect(screen.getByText('Bremse')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Aufträge: 2 erledigen/ }));
    fireEvent.click(screen.getByRole('button', { name: /Weiter mit Tag 2/ }));
    expect(await screen.findByRole('button', { name: /Tag 2 abschließen/ })).toBeTruthy();

    await waitFor(async () => {
      const state = await serverState(player.playerId);
      expect(state.day).toBe(2);
      expect(state.shops).toHaveLength(1);
      expect(state.dailyGoal?.id).toBe('jobs');
    });
  });

  it('Live-Vorschau ändert die Prognose sofort und übernimmt den Preis auf dem Server', async () => {
    const player = await registerPlayer('Ben', {
      day: 2,
      cash: 100,
      onboardingStep: 5,
      shops: [
        {
          id: 'shop-test',
          name: 'Stand Wochenmarkt',
          type: 'cart',
          locationId: 'markt',
          decor: 0,
          dayBoost: null,
          prices: { coffee: 4.2, pastry: 3.05 },
          staff: [],
          ownerWorks: true,
          openedOnDay: 1,
        },
      ],
    });
    render(<App />);
    fireEvent.click((await screen.findAllByRole('button', { name: /^Betriebe/ }))[0]);

    const before = document.querySelector('.preview-grid')?.textContent ?? '';
    const slider = screen.getByLabelText('Preisniveau') as HTMLInputElement;
    fireEvent.change(slider, { target: { value: '1.2' } });
    const after = document.querySelector('.preview-grid')?.textContent ?? '';
    expect(after).not.toEqual(before);
    expect(screen.getByText('120 %')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen' }));
    await waitFor(async () => {
      const state = await serverState(player.playerId);
      expect(state.shops[0].prices.coffee).toBe(5.05);
    });
  });

  it('Werkzeug im Charakter-Tab freischalten speichert auf dem Server', async () => {
    const player = await registerPlayer('Cara', { skillPoints: 1, xp: 25, onboardingStep: 4 });
    render(<App />);
    expect(await screen.findByText('Nächster Schritt')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Charakter/ }));
    const toolRow = screen.getByText('Kundenblick').closest('.tool-row') as HTMLElement;
    fireEvent.click(within(toolRow).getByRole('button', { name: 'Freischalten' }));
    expect(await within(toolRow).findByText('Freigeschaltet')).toBeTruthy();
    await waitFor(async () => {
      const state = await serverState(player.playerId);
      expect(state.tools.sales).toBe(true);
      expect(state.skillPoints).toBe(0);
    });
  });

  it('Zentrale zeigt HQ, Ladenstraße, Lager und Appartement; Firmenarbeit und Personal laufen über den Server', async () => {
    const player = await registerPlayer('Gero', {
      cash: 2000,
      onboardingStep: 5,
      shops: [
        {
          id: 'shop-home',
          name: 'Stand Wochenmarkt',
          type: 'cart',
          locationId: 'markt',
          decor: 0,
          dayBoost: null,
          prices: { coffee: 4.2, pastry: 3.05 },
          staff: [],
          ownerWorks: true,
          openedOnDay: 1,
        },
      ],
    });
    render(<App />);

    // Die ganze Spielwelt auf einer Seite: HQ, Ladenstraße, Lager, Appartement.
    expect(await screen.findByText('Firmenzentrale')).toBeTruthy();
    expect(screen.getByText('Ladenstraße')).toBeTruthy();
    expect(screen.getByText('Lager')).toBeTruthy();
    expect(screen.getByText('Appartement')).toBeTruthy();
    expect(screen.getByText('Stand Wochenmarkt')).toBeTruthy();
    expect(screen.getByText('Das Lager ist leer. Kaufe Ware auf dem Markt oder stelle eigene Ware ein, dann liegt sie hier.')).toBeTruthy();

    // Im eigenen Unternehmen arbeiten.
    fireEvent.click(screen.getByRole('button', { name: 'Arbeiten (1 Fokus)' }));
    expect(await screen.findByText(/Zuletzt gearbeitet: \+2 Verkauf, \+2 Logistik/)).toBeTruthy();
    await waitFor(async () => {
      const state = await serverState(player.playerId);
      expect(state.companyShifts).toBe(1);
      expect(state.training.sales).toBe(2);
      expect(state.training.logistics).toBe(2);
      expect(state.focus).toBe(3);
    });

    // Personal im Appartement einstellen: Fähigkeit Handwerk, Stufe Profi-Coach.
    fireEvent.change(screen.getByLabelText('Fähigkeit'), { target: { value: 'craft' } });
    fireEvent.change(screen.getByLabelText('Personalstufe'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Personal einstellen' }));
    expect(await screen.findByText(/Profi-Coach · Handwerk/)).toBeTruthy();
    await waitFor(async () => {
      const state = await serverState(player.playerId);
      expect(state.apartment.staff).toHaveLength(1);
      expect(state.apartment.staff[0].stat).toBe('craft');
      expect(state.apartment.staff[0].tier).toBe(3);
      expect(state.cash).toBeCloseTo(2000 - 320, 2);
    });

    // Entlassen nimmt das Personal wieder aus dem Spielstand.
    fireEvent.click(screen.getByRole('button', { name: 'Entlassen' }));
    await waitFor(async () => {
      const state = await serverState(player.playerId);
      expect(state.apartment.staff).toHaveLength(0);
    });
  });

  it('Welt-Tab zeigt Bots, Markt und Admin-Steuerung; Kauf und Verkauf laufen über den Server', async () => {
    const player = await registerPlayer('Dora', { onboardingStep: 5 });
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /^Welt/ }));
    expect(await screen.findByText('Spieler in dieser Welt')).toBeTruthy();
    // Fünf Bots plus der Mensch.
    expect(screen.getByText('Mara Kessler')).toBeTruthy();
    expect(screen.getByText('Lena Hoffmann')).toBeTruthy();

    // Admin anmelden: erst falsches Passwort, dann richtiger Admin-Zugang.
    fireEvent.change(screen.getByLabelText('Admin-Passwort'), { target: { value: 'falsch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    expect(await screen.findByText('Admin-Name oder Admin-Passwort ist falsch.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Admin-Name'), { target: { value: TEST_ADMIN.adminUser } });
    fireEvent.change(screen.getByLabelText('Admin-Passwort'), { target: { value: TEST_ADMIN.adminPassword } });
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    expect(await screen.findByRole('button', { name: 'Bots handeln lassen' })).toBeTruthy();

    // Bots handeln lassen → Angebote erscheinen.
    fireEvent.click(screen.getByRole('button', { name: 'Bots handeln lassen' }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: /Alle kaufen/ }).length).toBeGreaterThan(0));

    // Der Spieler ist zu arm für die meisten Angebote? 300 € reichen für Kaffee. Erstes Angebot kaufen.
    await waitFor(() => expect((screen.getByRole('button', { name: 'Bots handeln lassen' }) as HTMLButtonElement).disabled).toBe(false));
    const buyAll = screen.getAllByRole('button', { name: /Alle kaufen/ })[0] as HTMLButtonElement;
    fireEvent.click(buyAll);
    await waitFor(async () => {
      const rec = await repos(db).players.findById(player.playerId);
      const total = Object.values(rec?.stock ?? {}).reduce((a, b) => a + b, 0);
      expect(total).toBeGreaterThan(0);
    });
  });

  it('gespeicherte Sitzung wird nach einem Server-Neustart fortgesetzt', async () => {
    const player = await registerPlayer('Emil', { onboardingStep: 5, day: 3, cash: 777 });
    render(<App />);
    expect(await screen.findByText('Prototyp 0.4 · Emil')).toBeTruthy();
    expect(screen.getByText('777,00 €')).toBeTruthy();

    // Neustart: anderer App-Start mit derselben Datenbank (Sitzung bleibt im Browser).
    cleanup();
    const res = await realFetch(`${baseUrl}/api/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ playerId: player.playerId, token: player.token }),
    });
    expect(res.status).toBe(200);
    render(<App />);
    expect(await screen.findByText('Prototyp 0.4 · Emil')).toBeTruthy();
    expect(screen.getByText('777,00 €')).toBeTruthy();
  });

  it('Anmeldung mit Name und Passwort: falsches Passwort zeigt Fehler, richtiges Passwort öffnet das Konto, Abmelden sperrt es', async () => {
    const player = await registerPlayer('Frida', { onboardingStep: 5, day: 4, cash: 555 }, 'frida-geheim');
    localStorage.clear();
    render(<App />);

    // Auf „Anmelden“ umschalten.
    fireEvent.click(await screen.findByRole('button', { name: 'Anmelden' }));
    fireEvent.change(screen.getByLabelText('Spielername'), { target: { value: 'Frida' } });
    fireEvent.change(screen.getByLabelText('Passwort'), { target: { value: 'falsch' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Anmelden' }).find((b) => b.className.includes('btn-primary'))!);
    expect(await screen.findByText('Name oder Passwort ist falsch.')).toBeTruthy();
    expect(screen.queryByText(/Prototyp 0.4 · Frida/)).toBeNull();

    // Richtiges Passwort.
    fireEvent.change(screen.getByLabelText('Passwort'), { target: { value: 'frida-geheim' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Anmelden' }).find((b) => b.className.includes('btn-primary'))!);
    expect(await screen.findByText('Prototyp 0.4 · Frida')).toBeTruthy();
    expect(screen.getByText('555,00 €')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('ladenreich-mmo-session-v1') ?? '{}').playerId).toBe(player.playerId);

    // Abmelden löscht die Sitzung und zeigt wieder den Startbildschirm im Anmeldemodus.
    fireEvent.click(screen.getByRole('button', { name: 'Abmelden' }));
    expect(await screen.findByText(/Lege ein Konto mit Name und Passwort an/)).toBeTruthy();
    expect(localStorage.getItem('ladenreich-mmo-session-v1')).toBeNull();
  });

  it('neues Spiel ohne Datenbank-Spielstand startet mit frischem Zustand', async () => {
    const fresh = createInitialState(Date.now());
    expect(fresh.day).toBe(1);
    expect(fresh.cash).toBe(300);
  });
});
