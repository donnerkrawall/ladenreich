/** Navigation nach Sim-Companies-Vorbild: 5 Haupt-Tabs unten, Unter-Tabs darüber, Menü im Header. */

export type MainTab = 'home' | 'business' | 'team' | 'freelance' | 'market';

export type SubTab =
  | 'start'
  | 'hq'
  | 'street'
  | 'warehouse'
  | 'sales'
  | 'production'
  | 'branches'
  | 'staff'
  | 'apartments'
  | 'tools'
  | 'jobs'
  | 'company'
  | 'worldmarket'
  | 'orders'
  | 'players'
  | 'admin';

export interface NavSub {
  id: SubTab;
  label: string;
}

export interface NavMain {
  id: MainTab;
  label: string;
  subs: NavSub[];
}

export const NAV: NavMain[] = [
  {
    id: 'home',
    label: 'Zentrale',
    subs: [
      { id: 'start', label: 'Start' },
      { id: 'hq', label: 'HQ' },
      { id: 'street', label: 'Ladenstraße' },
      { id: 'warehouse', label: 'Lager' },
    ],
  },
  {
    id: 'business',
    label: 'Geschäfte',
    subs: [
      { id: 'sales', label: 'Verkauf' },
      { id: 'production', label: 'Produktion' },
      { id: 'branches', label: 'Filialen' },
    ],
  },
  {
    id: 'team',
    label: 'Personal',
    subs: [
      { id: 'staff', label: 'Personal & Stats' },
      { id: 'apartments', label: 'Appartements' },
      { id: 'tools', label: 'Werkzeuge' },
    ],
  },
  {
    id: 'freelance',
    label: 'Freelancer',
    subs: [
      { id: 'jobs', label: 'Aufträge' },
      { id: 'company', label: 'Firmenarbeit' },
    ],
  },
  {
    id: 'market',
    label: 'Markt',
    subs: [
      { id: 'worldmarket', label: 'Weltmarkt' },
      { id: 'orders', label: 'Auftragsbörse' },
      { id: 'players', label: 'Spieler' },
      { id: 'admin', label: 'Admin' },
    ],
  },
];

/** Alte Tab-Ziele aus Engine, Onboarding, Modals und Panels. */
export type Tab = 'overview' | 'shops' | 'jobs' | 'character' | 'welt';

export function navMain(id: MainTab): NavMain {
  const found = NAV.find((m) => m.id === id);
  if (!found) throw new Error(`Unbekannter Bereich: ${id}`);
  return found;
}

export function defaultSub(id: MainTab): SubTab {
  return navMain(id).subs[0].id;
}

export function navLabel(main: MainTab, sub: SubTab): string {
  const m = navMain(main);
  const s = m.subs.find((x) => x.id === sub);
  return s ? `${m.label} · ${s.label}` : m.label;
}

/** Übersetzt alte Ziele in Haupt- und Unter-Tab. */
export function targetFor(tab: Tab): { main: MainTab; sub: SubTab } {
  switch (tab) {
    case 'overview':
      return { main: 'home', sub: 'start' };
    case 'shops':
      return { main: 'business', sub: 'sales' };
    case 'jobs':
      return { main: 'freelance', sub: 'jobs' };
    case 'character':
      return { main: 'team', sub: 'tools' };
    case 'welt':
      return { main: 'market', sub: 'worldmarket' };
  }
}
