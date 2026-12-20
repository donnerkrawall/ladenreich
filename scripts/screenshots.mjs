import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

// Nimmt Screenshots gegen die echte App mit Server und Datenbank auf.
// Der Server muss laufen und /api bereichbar sein (CI startet ihn vorher, lokal: npm run dev).
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const ADMIN_USER = process.env.ADMIN_USER ?? '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? '';
if (!ADMIN_USER || !ADMIN_PASSWORD) {
  console.error('ADMIN_USER und ADMIN_PASSWORD müssen gesetzt sein.');
  process.exit(1);
}
const OUT = 'docs/screenshots';
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 1250 } });
const page = await context.newPage();
const hideToast = () => page.addStyleTag({ content: '.toast { display: none !important; }' });
const skipTutorial = async () => {
  const later = page.getByRole('button', { name: 'Später', exact: true });
  try {
    await later.waitFor({ state: 'visible', timeout: 2000 });
    await later.click();
  } catch {
    // Kein Tutorial-Pop-up sichtbar.
  }
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await hideToast();

// 1) Startbildschirm: neuen Spieler auf dem Server anlegen.
await page.getByLabel('Spielername').fill('Chef');
await page.getByLabel('Passwort').fill('screenshot-passwort');
await page.getByRole('button', { name: 'Spiel starten' }).click();
await page.waitForSelector('.hint-text');
await skipTutorial();
await page.screenshot({ path: `${OUT}/uebersicht-desktop.png` });

// 2) Auftragsbrett mit einem erledigten Auftrag.
await page.getByRole('button', { name: 'Freelancer', exact: true }).click();
await page.getByRole('button', { name: 'Aufträge', exact: true }).click();
await page.waitForSelector('.job-card');
const first = page.locator('.job-card').first();
await first.getByRole('button', { name: /Sicher/ }).click();
await page.waitForSelector('.job-result');
await page.screenshot({ path: `${OUT}/auftraege-desktop.png` });

// 3) Für die weiteren Ansichten einen fortgeschrittenen Spielstand über die echte Import-Schnittstelle laden.
const session = await page.evaluate(() => JSON.parse(localStorage.getItem('ladenreich-mmo-session-v1') ?? '{}'));
const now = Date.now();
const state = {
  version: 2,
  playerName: 'Chef',
  day: 5,
  cash: 640,
  focus: 4,
  focusUpdatedAt: now,
  xp: 210,
  skillPoints: 1,
  tools: { sales: true, craft: false, logistics: false, finance: true },
  extraTools: { marginEye: true, craftKit: false },
  stats: { sales: 3, craft: 2, logistics: 2, finance: 1 },
  training: { sales: 4, craft: 1, logistics: 3, finance: 0 },
  apartment: { level: 2, staff: [{ id: 'apt-a', name: 'Lina', stat: 'sales', tier: 2 }] },
  companyShifts: 3,
  shops: [
    {
      id: 'shop-a',
      name: 'Stand Wochenmarkt',
      type: 'cart',
      locationId: 'markt',
      decor: 1,
      dayBoost: null,
      prices: { coffee: 4.2, pastry: 3.05 },
      staff: [],
      ownerWorks: true,
      openedOnDay: 1,
    },
  ],
  history: [],
  jobsDone: 10,
  jobsDoneToday: 0,
  jobIncomeToday: 0,
  xpToday: 0,
  totalRevenue: 0,
  totalProfit: 0,
  lastSimAt: now,
  dailyGoal: null,
  onboardingStep: 5,
  lastJobResult: null,
  jobStreak: { sales: 0, craft: 0, logistics: 0, finance: 0 },
  cards: [],
  weeklyProject: null,
  roastery: null,
  tutorialDone: true,
};
const imported = await fetch(`${BASE}/api/player/import`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-player-id': session.playerId, 'x-player-token': session.token },
  body: JSON.stringify({ text: JSON.stringify(state) }),
});
if (!imported.ok) throw new Error(`Import für Screenshots fehlgeschlagen: ${imported.status} ${await imported.text()}`);
await page.reload({ waitUntil: 'networkidle' });
await hideToast();
await page.waitForSelector('.hint-text');
await skipTutorial();

await page.getByRole('button', { name: 'Geschäfte', exact: true }).click();
await page.getByRole('button', { name: 'Verkauf', exact: true }).click();
await page.waitForSelector('.shop-card');
await page.getByLabel('Preisniveau').fill('1.15');
await page.waitForTimeout(150);
await page.screenshot({ path: `${OUT}/betriebe-desktop.png` });

await page.getByRole('button', { name: 'Übernehmen' }).click();
await page.getByRole('button', { name: /Tag 5 abschließen/ }).click();
await page.waitForSelector('.modal');
await page.screenshot({ path: `${OUT}/feierabend-desktop.png` });
await page.getByRole('button', { name: /Weiter mit Tag/ }).click();
await page.getByRole('button', { name: 'Personal', exact: true }).click();
await page.getByRole('button', { name: 'Werkzeuge', exact: true }).click();
await page.waitForSelector('.tool-row');
await page.screenshot({ path: `${OUT}/charakter-desktop.png` });

// 4) Markt: Admin-Steuerung, erst Bots handeln lassen, dann Weltmarkt zeigen.
await page.getByRole('button', { name: 'Markt', exact: true }).click();
await page.getByRole('button', { name: 'Admin', exact: true }).click();
await page.waitForSelector('text=Admin: Bots steuern');
await page.getByLabel('Admin-Name').fill(ADMIN_USER);
await page.getByLabel('Admin-Passwort').fill(ADMIN_PASSWORD);
await page.getByRole('button', { name: 'Anmelden' }).click();
await page.waitForSelector('text=Bots handeln lassen');
await page.getByRole('button', { name: 'Bots handeln lassen' }).click();
await page.waitForFunction(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Bots handeln lassen'));
  return btn && !btn.disabled;
});
await page.getByRole('button', { name: 'Weltmarkt', exact: true }).click();
await page.waitForSelector('text=Angebote');
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/welt-desktop.png` });

// 5) Mobil 390 px.
await page.setViewportSize({ width: 390, height: 1100 });
await page.getByRole('button', { name: 'Zentrale', exact: true }).click();
await page.waitForSelector('.site-tiles');
await page.screenshot({ path: `${OUT}/uebersicht-mobil.png` });
await page.getByRole('button', { name: 'Geschäfte', exact: true }).click();
await page.getByRole('button', { name: 'Verkauf', exact: true }).click();
await page.waitForSelector('.shop-card');
await page.screenshot({ path: `${OUT}/betriebe-mobil.png` });
await page.getByRole('button', { name: 'Freelancer', exact: true }).click();
await page.getByRole('button', { name: 'Aufträge', exact: true }).click();
await page.waitForSelector('.job-card');
await page.screenshot({ path: `${OUT}/auftraege-mobil.png` });
await page.getByRole('button', { name: 'Markt', exact: true }).click();
await page.getByRole('button', { name: 'Weltmarkt', exact: true }).click();
await page.waitForSelector('text=Angebote');
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/welt-mobil.png` });

await browser.close();
console.log('Screenshots geschrieben nach', OUT);
