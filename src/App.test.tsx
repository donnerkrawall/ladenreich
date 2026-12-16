// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';
import { SAVE_KEY } from './game/save';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('App: erster Durchlauf im Browser', () => {
  it('zeigt den Startbildschirm mit Hinweis und Marke', () => {
    render(<App />);
    expect(screen.getAllByText('Ladenreich').length).toBeGreaterThan(0);
    expect(screen.getByText(/Verdiene Startkapital mit Aufträgen/)).toBeTruthy();
  });

  it('Auftrag erledigen, Kramstand eröffnen und Tag abschließen', () => {
    render(<App />);

    // Aufträge öffnen und zweimal die Aushilfe machen (300 + 22 = 322 €).
    fireEvent.click(screen.getByRole('button', { name: 'Aufträge' }));
    const helperCard = screen.getByText('Aushilfe im Café').closest('.job-card') as HTMLElement;
    fireEvent.click(within(helperCard).getByRole('button', { name: /Erledigen/ }));
    fireEvent.click(within(helperCard).getByRole('button', { name: /Erledigen/ }));

    // Betriebe öffnen und am Wochenmarkt eröffnen.
    fireEvent.click(screen.getByRole('button', { name: /Betriebe/ }));
    const markt = screen.getByText('Wochenmarkt').closest('.location-card') as HTMLElement;
    fireEvent.click(within(markt).getByRole('button', { name: 'Eröffnen' }));

    // Der Betrieb erscheint mit Prognose.
    expect(screen.getByText('Stand Wochenmarkt')).toBeTruthy();
    expect(document.querySelector('.shop-card')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tag 1 abschließen/ })).toBeTruthy();

    // Tag abschließen: Abrechnung erscheint.
    fireEvent.click(screen.getByRole('button', { name: /Tag 1 abschließen/ }));
    expect(screen.getByText('Tag 1 ist geschlossen')).toBeTruthy();
    expect(screen.getByText(/Weiter mit Tag 2/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Weiter mit Tag 2/ }));

    // Tag 2 läuft, der Spielstand wurde gespeichert.
    expect(screen.getByRole('button', { name: /Tag 2 abschließen/ })).toBeTruthy();
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}');
    expect(saved.day).toBe(2);
    expect(saved.shops).toHaveLength(1);
    expect(saved.cash).toBeGreaterThan(0);
  });

  it('Preis ändern aktualisiert die Prognose sofort', () => {
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        day: 2,
        cash: 100,
        energy: 6,
        xp: 0,
        skillPoints: 0,
        skills: { sales: 0, craft: 0, logistics: 0, finance: 0 },
        shops: [
          {
            id: 'shop-test',
            name: 'Stand Wochenmarkt',
            type: 'cart',
            locationId: 'markt',
            decor: 0,
            prices: { coffee: 4.2, pastry: 3.05 },
            staff: [],
            ownerWorks: true,
            openedOnDay: 1,
          },
        ],
        history: [],
        jobsDone: 2,
        totalRevenue: 0,
        totalProfit: 0,
        lastSimAt: Date.now(),
        jobIncomeToday: 0,
        xpToday: 0,
      }),
    );
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /^Betriebe/ })[0]);
    const coffeeRow = screen.getByText('Kaffee').closest('.product-row') as HTMLElement;
    const before = document.querySelector('.profit-pill')?.textContent ?? '';
    fireEvent.click(within(coffeeRow).getByRole('button', { name: /Preis erhöhen/ }));
    const after = document.querySelector('.profit-pill')?.textContent ?? '';
    expect(after).not.toEqual(before);
  });
});
