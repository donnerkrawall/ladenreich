import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const OUT = 'docs/screenshots';
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.hint-text');
await page.screenshot({ path: `${OUT}/uebersicht-desktop.png`, fullPage: true });

await page.getByRole('button', { name: 'Aufträge', exact: true }).click();
await page.waitForSelector('.job-card');
const first = page.locator('.job-card').first();
await first.getByRole('button', { name: /Sicher/ }).click();
await page.screenshot({ path: `${OUT}/auftraege-desktop.png`, fullPage: true });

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
  shops: [
    {
      id: 'shop-a',
      name: 'Stand Wochenmarkt',
      type: 'cart',
      locationId: 'markt',
      decor: 1,
      prices: { coffee: 4.2, pastry: 3.05 },
      staff: [],
      ownerWorks: true,
      openedOnDay: 1,
    },
  ],
  history: [],
  jobsDone: 10,
  jobsDoneToday: 0,
  totalRevenue: 0,
  totalProfit: 0,
  lastSimAt: now,
  jobIncomeToday: 0,
  xpToday: 0,
  dailyGoal: null,
  onboardingStep: 5,
  lastJobResult: null,
};
await page.evaluate((s) => localStorage.setItem('ladenreich-save-v2', JSON.stringify(s)), state);
await page.reload({ waitUntil: 'networkidle' });
await page.locator('.tab', { hasText: 'Betriebe' }).click();
await page.waitForSelector('.shop-card');
await page.getByLabel('Preisniveau').fill('1.15');
await page.waitForTimeout(150);
await page.screenshot({ path: `${OUT}/betriebe-desktop.png`, fullPage: true });

await page.getByRole('button', { name: 'Übernehmen' }).click();
await page.getByRole('button', { name: /Tag 5 abschließen/ }).click();
await page.waitForSelector('.modal');
await page.screenshot({ path: `${OUT}/feierabend-desktop.png`, fullPage: true });
await page.getByRole('button', { name: /Weiter mit Tag/ }).click();
await page.locator('.tab', { hasText: 'Charakter' }).click();
await page.waitForSelector('.tool-row');
await page.screenshot({ path: `${OUT}/charakter-desktop.png`, fullPage: true });

await page.setViewportSize({ width: 390, height: 844 });
await page.locator('.tab', { hasText: 'Übersicht' }).click();
await page.waitForSelector('.hint-text');
await page.screenshot({ path: `${OUT}/uebersicht-mobil.png`, fullPage: true });
await page.locator('.tab', { hasText: 'Betriebe' }).click();
await page.waitForSelector('.shop-card');
await page.screenshot({ path: `${OUT}/betriebe-mobil.png`, fullPage: true });
await page.locator('.tab', { hasText: 'Aufträge' }).click();
await page.waitForSelector('.job-card');
await page.screenshot({ path: `${OUT}/auftraege-mobil.png`, fullPage: true });

await browser.close();
console.log('Screenshots geschrieben nach', OUT);
