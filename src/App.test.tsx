// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';
import { SAVE_KEY } from './game/save';
import { createInitialState } from './game/engine';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function savedState(overrides: Record<string, unknown> = {}) {
  const base = createInitialState(Date.now());
  return {
    ...base,
    onboardingStep: 5,
    ...overrides,
  };
}

describe('App: erster Durchlauf im Browser', () => {
  it('zeigt den Startbildschirm mit Marke, Hinweis und Erste-Schritte-Liste', () => {
    render(<App />);
    expect(screen.getAllByText('Ladenreich').length).toBeGreaterThan(0);
    expect(screen.getByText(/Verdiene Startkapital mit Aufträgen/)).toBeTruthy();
    expect(screen.getByText('Erste Schritte')).toBeTruthy();
    expect(screen.getByText('Erledige deinen ersten Auftrag')).toBeTruthy();
  });

  it('Auftrag erledigen, Kramstand eröffnen, Tagesziel wählen und Tag abschließen', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Aufträge' }));
    const jobCard = screen.getByText('Verkaufsaktion').closest('.job-card') as HTMLElement;
    fireEvent.click(within(jobCard).getByRole('button', { name: /Sicher/ }));
    fireEvent.click(within(jobCard).getByRole('button', { name: /Sicher/ }));
    expect(screen.getByText(/sicher erledigt/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Betriebe/ }));
    const markt = screen.getByText('Wochenmarkt').closest('.location-row') as HTMLElement;
    fireEvent.click(within(markt).getByRole('button', { name: /Kramstand eröffnen/ }));

    expect(screen.getByText('Stand Wochenmarkt')).toBeTruthy();
    expect(document.querySelector('.shop-card')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Tag 1 abschließen/ }));
    expect(screen.getByText('Tag 1 ist geschlossen')).toBeTruthy();
    expect(screen.getByText('Bremse')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Aufträge: 2 erledigen/ }));
    fireEvent.click(screen.getByRole('button', { name: /Weiter mit Tag 2/ }));

    expect(screen.getByRole('button', { name: /Tag 2 abschließen/ })).toBeTruthy();
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}');
    expect(saved.day).toBe(2);
    expect(saved.shops).toHaveLength(1);
    expect(saved.dailyGoal?.id).toBe('jobs');
  });

  it('Live-Vorschau ändert die Prognose sofort und übernimmt den Preis', () => {
    const state = savedState({
      day: 2,
      cash: 100,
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
    });
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /^Betriebe/ })[0]);

    const before = document.querySelector('.preview-grid')?.textContent ?? '';
    const slider = screen.getByLabelText('Preisniveau') as HTMLInputElement;
    fireEvent.change(slider, { target: { value: '1.2' } });
    const after = document.querySelector('.preview-grid')?.textContent ?? '';
    expect(after).not.toEqual(before);
    expect(screen.getByText('120 %')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen' }));
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}');
    expect(saved.shops[0].prices.coffee).toBe(5.05);
  });

  it('Werkzeug im Charakter-Tab freischalten', () => {
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify(savedState({ skillPoints: 1, xp: 25, onboardingStep: 4 })),
    );
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Charakter/ }));
    const toolRow = screen.getByText('Kundenblick').closest('.tool-row') as HTMLElement;
    fireEvent.click(within(toolRow).getByRole('button', { name: 'Freischalten' }));
    expect(within(toolRow).getByText('Freigeschaltet')).toBeTruthy();
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}');
    expect(saved.tools.sales).toBe(true);
    expect(saved.skillPoints).toBe(0);
  });
});
