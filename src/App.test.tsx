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
  const { state } = data;
  // Für die meisten Tests soll das Tutorial-Pop-up nicht im Weg stehen.
  await repos(db).players.saveState(data.playerId, { ...state, tutorialDone: true, ...patch });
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
    // Neue Spieler bekommen das Tutorial-Pop-up.
    expect(await screen.findByRole('heading', { name: 'Tutorial' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tutorial machen' })).toBeTruthy();
  });

  it('Hauptseite mit großer Karte, andere Seiten kompakt; Enzyklopädie und Tutorial laufen über den Server', async () => {
    const player = await registerPlayer('Tina', { tutorialDone: false, xp: 30, cash: 123.45, onboardingStep: 5 });
    render(<App />);

    // Start-Pop-up fragt nach dem Tutorial.
    expect(await screen.findByRole('heading', { name: 'Tutorial' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tutorial machen' })).toBeTruthy();

    // Auf der Hauptseite steht die große Karte.
    expect(screen.getByText('Werkzeugpunkte')).toBeTruthy();
    expect(screen.getByText('Tag')).toBeTruthy();

    // „Später“ schließt das Pop-up für diesen Aufruf.
    fireEvent.click(screen.getByRole('button', { name: 'Später' }));
    expect(screen.queryByRole('heading', { name: 'Tutorial' })).toBeNull();

    // Enzyklopädie mit Kapiteln öffnen und direkt das Tutorial starten.
    fireEvent.click(screen.getByRole('button', { name: 'Enzyklopädie' }));
    expect(await screen.findByRole('heading', { name: 'Enzyklopädie' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Warenbörse' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Freelancer' }));
    expect(screen.getByText(/Aufträge stehen jeden Tag zur Wahl/)).toBeTruthy();
    const encyclopedia = screen.getByRole('dialog', { name: 'Enzyklopädie' });
    fireEvent.click(within(encyclopedia).getByRole('button', { name: 'Tutorial starten' }));

    // Basic-Tutorial: Freelancer, Punkte, Geschäfte, Warenbörse.
    expect(await screen.findByText('Schritt 1 von 4')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Freelancer' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(await screen.findByRole('heading', { name: 'Punkte' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(await screen.findByRole('heading', { name: 'Geschäfte' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(await screen.findByRole('heading', { name: 'Warenbörse' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
    await waitFor(async () => expect((await serverState(player.playerId)).tutorialDone).toBe(true));

    // Andere Seiten: nur Level, Prozent bis zum nächsten Level und Kasse.
    fireEvent.click(screen.getByRole('button', { name: 'Freelancer' }));
    expect(await screen.findByRole('heading', { name: 'Fokus-Auftragsbrett' })).toBeTruthy();
    const compact = document.querySelector('.stats-compact') as HTMLElement;
    expect(compact).toBeTruthy();
    expect(compact.textContent).toContain('Level 2');
    expect(compact.textContent).toContain('14 % bis Level 3');
    expect(compact.textContent).toContain('Kasse 123,45 €');
    expect(screen.queryByText('Werkzeugpunkte')).toBeNull();

    // Zurück auf der Hauptseite ist die große Karte wieder da.
    fireEvent.click(screen.getByRole('button', { name: 'Zentrale' }));
    expect(await screen.findByText('Werkzeugpunkte')).toBeTruthy();
  });

  it('Aufträge erledigen, Kramstand eröffnen, Tagesziel wählen und Tag abschließen – alles über den Server', async () => {
    const player = await registerPlayer('Anna', { onboardingStep: 5 });
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Freelancer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aufträge' }));
    const jobCard = screen.getByText('Verkaufsaktion').closest('.job-card') as HTMLElement;
    fireEvent.click(within(jobCard).getByRole('button', { name: /Sicher/ }));
    expect(await screen.findByText(/sicher erledigt/)).toBeTruthy();
    fireEvent.click(within(jobCard).getByRole('button', { name: /Sicher/ }));
    await waitFor(async () => expect((await serverState(player.playerId)).cash).toBe(320));

    fireEvent.click(screen.getByRole('button', { name: 'Geschäfte' }));
    fireEvent.click(screen.getByRole('button', { name: 'Verkauf' }));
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
    fireEvent.click(await screen.findByRole('button', { name: 'Geschäfte' }));
    fireEvent.click(screen.getByRole('button', { name: 'Verkauf' }));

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

  it('Werkzeug im Personal-Bereich unter Werkzeuge freischalten speichert auf dem Server', async () => {
    const player = await registerPlayer('Cara', { skillPoints: 1, xp: 25, onboardingStep: 4 });
    render(<App />);
    expect(await screen.findByText('Nächster Schritt')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Personal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Werkzeuge' }));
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

    // Die ganze Spielwelt als Kacheln: Figur, Appartement, HQ, Geschäfte, Lager, Weltmarkt.
    expect(await screen.findByText('Dein Unternehmen')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Figur öffnen: Freelancer' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Appartement öffnen: Personal und Stats' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'HQ öffnen: Übersicht' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Geschäfte öffnen: Verkauf und Produktion' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lager öffnen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Weltmarkt öffnen: Markt' })).toBeTruthy();
    expect(screen.getByText(/Firmenzentrale · Prognose/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Geschäfte öffnen: Verkauf und Produktion' }).textContent).toContain('Ladenstraße');

    // Klick auf das Lager öffnet die Lagerseite.
    fireEvent.click(screen.getByRole('button', { name: 'Lager öffnen' }));
    expect(await screen.findByRole('heading', { name: 'Lager' })).toBeTruthy();
    expect(screen.getByText('Das Lager ist leer. Kaufe Ware auf dem Markt oder stelle eigene Ware ein, dann liegt sie hier.')).toBeTruthy();

    // Klick auf das HQ öffnet die Übersicht mit mehreren Untersektionen.
    fireEvent.click(screen.getByRole('button', { name: 'Zentrale' }));
    fireEvent.click(screen.getByRole('button', { name: 'HQ öffnen: Übersicht' }));
    expect(await screen.findByRole('heading', { name: 'Übersicht' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Stadtpuls' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Wochenprojekt' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Letzte Abrechnung' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Dein Fortschritt' })).toBeTruthy();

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

    // Klick auf das Appartement öffnet Personal & Stats; dort Personal einstellen: Handwerk, Profi-Coach.
    fireEvent.click(screen.getByRole('button', { name: 'Zentrale' }));
    fireEvent.click(screen.getByRole('button', { name: 'Appartement öffnen: Personal und Stats' }));
    expect(await screen.findByRole('heading', { name: 'Personal & Stats' })).toBeTruthy();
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

    // Unter-Tab Appartements: größeres Appartement kaufen.
    fireEvent.click(screen.getByRole('button', { name: 'Appartements' }));
    expect(await screen.findByRole('heading', { name: 'Appartements kaufen' })).toBeTruthy();
    expect(screen.getByText('Dein Appartement')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Kaufen \(/ }));
    await waitFor(async () => {
      const state = await serverState(player.playerId);
      expect(state.apartment.level).toBe(2);
      expect(state.cash).toBeCloseTo(2000 - 320 - 400, 2);
    });
    expect(await screen.findByText('Im Besitz')).toBeTruthy();
  });

  it('Markt-Bereich zeigt Weltmarkt, Spieler und Admin-Steuerung; Kauf und Verkauf laufen über den Server', async () => {
    const player = await registerPlayer('Dora', { onboardingStep: 5 });
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Markt' }));
    expect(await screen.findByRole('heading', { name: 'Marktplatz' })).toBeTruthy();

    // Unter-Tab Spieler: fünf Bots plus der Mensch.
    fireEvent.click(screen.getByRole('button', { name: 'Spieler' }));
    expect(await screen.findByText('Spieler in dieser Welt')).toBeTruthy();
    expect(screen.getByText('Mara Kessler')).toBeTruthy();
    expect(screen.getByText('Lena Hoffmann')).toBeTruthy();

    // Unter-Tab Admin: erst falsches Passwort, dann richtiger Admin-Zugang.
    fireEvent.click(screen.getByRole('button', { name: 'Admin' }));
    fireEvent.change(screen.getByLabelText('Admin-Passwort'), { target: { value: 'falsch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    expect(await screen.findByText('Admin-Name oder Admin-Passwort ist falsch.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Admin-Name'), { target: { value: TEST_ADMIN.adminUser } });
    fireEvent.change(screen.getByLabelText('Admin-Passwort'), { target: { value: TEST_ADMIN.adminPassword } });
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    expect(await screen.findByRole('button', { name: 'Bots handeln lassen' })).toBeTruthy();

    // E1: NPC-Vorlage im Admin-UI bearbeiten und speichern.
    const npcName = (await screen.findByLabelText('NPC-Name 1')) as HTMLInputElement;
    expect(npcName.value).toBe('Bäckerei Krümel');
    fireEvent.change(npcName, { target: { value: 'Café Sonne' } });
    fireEvent.click(screen.getByRole('button', { name: 'Vorlage speichern' }));
    await waitFor(async () => {
      const cfg = (await repos(db).world.getNpcConfig()) as any;
      expect(cfg[0].name).toBe('Café Sonne');
    });
    // Standardvorlage stellt die drei Läden wieder her.
    fireEvent.click(screen.getByRole('button', { name: 'Standardvorlage' }));
    await waitFor(async () => {
      const cfg = (await repos(db).world.getNpcConfig()) as any;
      expect(cfg[0].name).toBe('Bäckerei Krümel');
    });

    // Bots handeln lassen → Angebote erscheinen im Unter-Tab Weltmarkt.
    fireEvent.click(screen.getByRole('button', { name: 'Bots handeln lassen' }));
    await waitFor(() => expect((screen.getByRole('button', { name: 'Bots handeln lassen' }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Weltmarkt' }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: /Alle kaufen/ }).length).toBeGreaterThan(0));

    // Der Spieler ist zu arm für die meisten Angebote? 300 € reichen für Kaffee. Erstes Angebot kaufen.
    const buyAll = screen.getAllByRole('button', { name: /Alle kaufen/ })[0] as HTMLButtonElement;
    fireEvent.click(buyAll);
    await waitFor(async () => {
      const rec = await repos(db).players.findById(player.playerId);
      const total = Object.values(rec?.stock ?? {}).reduce((a, b) => a + b, 0);
      expect(total).toBeGreaterThan(0);
    });
  });

  it('Filialen und Auftragsbörse: Filialleitung, Leitplanken und feste Gesuche laufen über den Server', async () => {
    const player = await registerPlayer('Hanna', {
      onboardingStep: 5,
      cash: 5000,
      xp: 200,
      shops: [
        {
          id: 'shop-1',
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
        {
          id: 'shop-2',
          name: 'Altstadtgasse Laden',
          type: 'shop',
          locationId: 'altstadt',
          decor: 0,
          dayBoost: null,
          prices: { coffee: 5.05, pastry: 3.8, sandwich: 6.35, lemonade: 3.75 },
          staff: [],
          ownerWorks: true,
          openedOnDay: 2,
        },
      ],
    });
    render(<App />);
    expect(await screen.findByText('Dein Unternehmen')).toBeTruthy();

    // Geschäfte → Filialen: nur der zweite Betrieb bekommt eine Filialleitung.
    fireEvent.click(screen.getByRole('button', { name: 'Geschäfte' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Filialen' }));
    expect(await screen.findByRole('heading', { name: 'Filialleitung' })).toBeTruthy();
    const card = screen.getByText('Altstadtgasse Laden').closest('.shop-card') as HTMLElement;
    expect(card).toBeTruthy();
    expect(screen.queryByText('Stand Wochenmarkt')).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: /Einstellen \(180/ }));
    await waitFor(async () => {
      const s = await serverState(player.playerId);
      expect(s.shops[1].manager?.profileId).toBe('sparsam');
      expect(s.shops[1].ownerWorks).toBe(false);
    });

    // Leitplanken ändern: Lagerbudget senken und speichern.
    expect(await screen.findByText('Leitplanken')).toBeTruthy();
    fireEvent.change(within(card).getByLabelText('Lagerbudget'), { target: { value: '90' } });
    fireEvent.click(within(card).getByRole('button', { name: 'Leitplanken speichern' }));
    await waitFor(async () => {
      const s = await serverState(player.playerId);
      expect(s.shops[1].manager?.stockBudget).toBe(90);
    });

    // Markt → Auftragsbörse: leere Börse zeigt NPC-Aufträge, eigener Auftrag geht in Treuhand.
    fireEvent.click(screen.getByRole('button', { name: 'Markt' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Auftragsbörse' }));
    expect(await screen.findByRole('heading', { name: 'Auftragsbörse' })).toBeTruthy();
    expect(await screen.findByText('Die Börse ist gerade leer. NPC-Aufträge springen ein.')).toBeTruthy();
    const cashBefore = (await serverState(player.playerId)).cash;
    const postButtons = screen.getAllByRole('button', { name: /Einstellen \(/ });
    // Dritte Vorlage: 15 Sandwiches für 84 € Lohn.
    fireEvent.click(postButtons[2]);
    await waitFor(async () => {
      const s = await serverState(player.playerId);
      expect(s.cash).toBeLessThan(cashBefore - 50);
    });
    expect(await screen.findAllByText(/15 × Sandwich für 84,00 €/)).toBeTruthy();
    // Der eigene Auftrag zeigt keine Liefern-Schaltfläche, sondern einen klaren Hinweis.
    expect(screen.getByText('Nicht selbst annehmbar')).toBeTruthy();
    expect(screen.getByText(/Frist: morgen/)).toBeTruthy();
    expect(screen.getByText(/eigener Auftrag, du kannst nicht selbst liefern/)).toBeTruthy();
  });

  it('Navigation: 5 Haupt-Tabs unten, wechselnde Unter-Tabs, Header-Menü und Kacheln', async () => {
    await registerPlayer('Nora', { onboardingStep: 5, cash: 2000 });
    render(<App />);
    expect(await screen.findByText('Dein Unternehmen')).toBeTruthy();

    // Fünf Haupt-Tabs unten.
    for (const label of ['Zentrale', 'Geschäfte', 'Personal', 'Freelancer', 'Markt']) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    }
    // Unter-Tabs der Zentrale.
    for (const label of ['Start', 'HQ', 'Ladenstraße', 'Lager']) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    }
    expect(screen.queryByRole('button', { name: 'Verkauf' })).toBeNull();

    // Geschäfte: Verkauf, Produktion und Filialen.
    fireEvent.click(screen.getByRole('button', { name: 'Geschäfte' }));
    expect(screen.getByRole('button', { name: 'Verkauf' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Produktion' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Filialen' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Produktion' }));
    expect(await screen.findByRole('heading', { name: 'Produktion' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Rösterei' })).toBeTruthy();

    // Personal: Personal & Stats, Appartements, Werkzeuge.
    fireEvent.click(screen.getByRole('button', { name: 'Personal' }));
    expect(await screen.findByRole('heading', { name: 'Personal & Stats' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Appartements' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Werkzeuge' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Appartements' }));
    expect(await screen.findByRole('heading', { name: 'Appartements kaufen' })).toBeTruthy();

    // Freelancer: Aufträge und Firmenarbeit.
    fireEvent.click(screen.getByRole('button', { name: 'Freelancer' }));
    expect(await screen.findByRole('heading', { name: 'Fokus-Auftragsbrett' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Firmenarbeit' }));
    expect(await screen.findByRole('heading', { name: 'Firmenarbeit' })).toBeTruthy();

    // Markt: Weltmarkt, Spieler, Admin.
    fireEvent.click(screen.getByRole('button', { name: 'Markt' }));
    expect(await screen.findByRole('heading', { name: 'Marktplatz' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Auftragsbörse' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Spieler' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Admin' })).toBeTruthy();

    // Header-Menü: alle Kategorien, Klick zeigt Unterkategorien.
    fireEvent.click(screen.getByRole('button', { name: 'Menü' }));
    const menu = screen.getByRole('navigation', { name: 'Menü' });
    for (const label of ['Zentrale', 'Geschäfte', 'Personal', 'Freelancer', 'Markt']) {
      expect(within(menu).getByRole('button', { name: label })).toBeTruthy();
    }
    expect(within(menu).queryByRole('button', { name: 'Appartements' })).toBeNull();
    fireEvent.click(within(menu).getByRole('button', { name: 'Personal' }));
    expect(within(menu).getByRole('button', { name: 'Appartements' })).toBeTruthy();
    fireEvent.click(within(menu).getByRole('button', { name: 'Appartements' }));
    expect(await screen.findByRole('heading', { name: 'Appartements kaufen' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Menü' })).toBeNull();

    // Kacheln der Zentrale öffnen die passenden Seiten.
    fireEvent.click(screen.getByRole('button', { name: 'Zentrale' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Figur öffnen: Freelancer' }));
    expect(await screen.findByRole('heading', { name: 'Fokus-Auftragsbrett' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zentrale' }));
    fireEvent.click(await screen.findByRole('button', { name: 'HQ öffnen: Übersicht' }));
    expect(await screen.findByRole('heading', { name: 'Übersicht' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zentrale' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Geschäfte öffnen: Verkauf und Produktion' }));
    expect(await screen.findByRole('heading', { name: 'Neuer Betrieb' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zentrale' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Weltmarkt öffnen: Markt' }));
    expect(await screen.findByRole('heading', { name: 'Marktplatz' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zentrale' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Lager öffnen' }));
    expect(await screen.findByRole('heading', { name: 'Lager' })).toBeTruthy();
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
