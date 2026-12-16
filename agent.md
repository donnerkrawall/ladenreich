# Hinweise für Agenten

## Projekt

Ladenreich ist ein Browser-Wirtschaftsspiel (React 19, TypeScript 7, Vite 8, Vitest 5). Ein Spieltag entspricht 24 Stunden Echtzeit. Der Spielstand liegt im `localStorage` (`ladenreich-save-v2`), alte v1-Spielstände werden übernommen. Version 0.3 (Runde 3 plus Runde-4-Nachträge: Hinweis bei unrentablem Umbau, Rösterei, Preisblick, Werkzeugkiste).

## Regeln

- **Engine rein halten:** `src/game/engine.ts` enthält die komplette Spiellogik ohne React. Oberfläche und Tests rufen nur Engine-Funktionen auf.
- **Alle Zahlen in `src/game/data.ts`.** Keine Magic Numbers in Komponenten oder der Engine.
- **Fehler auf Deutsch werfen**, `act()` in `App.tsx` zeigt sie als Toast.
- **Reihenfolge der Prüfungen** in Aktionen beibehalten: Level, Standort/Belegung, Maximum, Geld.
- **Kein Werkzeug als reiner Umsatzmultiplikator.** Vorteile sind 10–25 % oder eine konkrete Aktion/Anzeige.
- **Freelancing bleibt Nebenverdienst:** max. 4 Fokus, 1 Punkt pro 30 Minuten, nicht kaufbar.
- **Offline:** max. 7 Tage, kein XP, Fokus füllt sich, keine eigene Schicht.
- **Neue Spielstandfelder** immer in `normalizeState` in `save.ts` mit Standardwert ergänzen, damit alte Spielstände weiter laden.
- **Umbau-Projekte ehrlich anzeigen:** Nur wenn der Gewinnzuwachs > 0 ist, gibt es Payback; sonst steht der Hinweis „Lohnt sich am aktuellen Stand gerade nicht“ im Panel.
- **Design schlicht halten:** eine Akzentfarbe (#1f5c3f), neutrale Flächen, keine Verläufe, keine Glows, keine Emojis in Überschriften oder Buttons, keine Pill-Badges, keine bunten Karten. Schrift: System-Sans. Mobil bedienbar (Breakpoint 680 px). Neue Ansichten nutzen vorhandene Klassen (`panel`, `row`, `subsection`, `actions`, `btn`, `muted`, `small`, `warn-line`).
- **Sprache:** kurze, klare deutsche Sätze. Keine internen Begriffe in der Oberfläche, wo es ein einfaches Wort gibt.
- **Fortschritt.md nach jedem Arbeitsschritt aktualisieren:** was fertig ist, was getestet wurde, was als Nächstes kommt.

## Befehle

```bash
npm install
npm run dev        # 0.0.0.0:3000
npm test           # Vitest
npm run typecheck
npm run build
```

Nach jeder Logikänderung: `npm test` und `npm run build`. Bei Oberflächenänderungen zusätzlich im Browser prüfen und mobil (390 px) auf Überlauf achten.

## GitHub und CI

Repo: `donnerkrawall/ladenreich`, Branch `main`. Der Sandbox-Ordner hat keinen Push-Zugang; Dateien werden über die GitHub-Integration committet, oder als Archiv über einen einmaligen Workflow (Runde 3 und 4; der Workflow prüft `npm ci`, `npm test`, `npm run build`, löscht sich danach selbst). Der Stand auf GitHub muss vollständig und baubar sein.

Workflows:
- `lockfile.yml`: erzeugt `package-lock.json` bei Push, falls sie fehlt oder veraltet ist.
- `screenshots.yml`: gleicht das Lockfile ab, baut die App, startet `vite preview` und nimmt mit `scripts/screenshots.mjs` die 8 Screenshots in `docs/screenshots/` auf. Commit mit `[skip ci]`.

## Stand

- Ressourcen: Kasse, Fokus (4/4, +1/30 Min), XP, Werkzeugpunkte.
- Auftragsbrett: 3 rotierende Aufträge pro Tag, sicher oder riskant. Am Event-Tag +6 € und +4 XP.
- Kontaktkarten: 2 erfolgreiche Aufträge je Zweig geben eine Karte; einsetzbar in einem Betrieb, gilt für einen Tagesabschluss (`shop.dayBoost`).
- Umbau: `PROJECTS` je Betriebstyp, `projectPlan()` liefert Status, Kosten, Gewinn vorher/nachher, Payback. Panel zeigt bei fehlendem Zuwachs einen Hinweis statt Payback.
- Werkzeuge: vier Startwerkzeuge (`tools`) plus `EXTRA_TOOLS` (`extraTools.marginEye` = Preisblick, `extraTools.craftKit` = Werkzeugkiste), Freischaltung mit `unlockTool` / `unlockExtraTool`, je 1 Werkzeugpunkt. `marginFor(state, shopId, productId)` liefert die Marge pro Stück. Werkzeugkiste: `EXTRA_CRAFT_DISCOUNT = 0.1` in `data.ts`; `decorUpgradeCost(shop, tools, craftKit)` und `upgradeCostFor(state, shop)` geben den Extra-Rabatt nur zusammen mit `tools.craft`.
- Rösterei (D2): `ROASTERY` in `data.ts`, `GameState.roastery`, `openRoastery`, `setRoastery`, `closeRoastery`, `roasteryUnlockBlock`, `roastCostPerCup`, `roasteryAppealBonus`, `roasteryCupsPerShop`; wirkt in `simulateShopDay`.
- Stadtpuls: `CITY_EVENTS`, `cityPulseForDay()`, `locationMixForDay()`; aktiv an Tag 4, 11, 18, 25 …
- Wochenprojekt: `WEEKLY_PROJECTS`, `weeklyProjectForDay()`, `deliverWeeklyProject(state, 'self' | 'partner')`.
- Export/Import: `exportState` / `importState` in `save.ts`.
- Offen: zweites Werkzeug für Logistik und Finanzen, drittes Werkzeug je Zweig, Meisterwege ab Level 4, D1 Filialleitung, E1 NPC-Konkurrenz, danach Lieferketten.
- Tests: `engine.test.ts`, `balance.test.ts`, `round3.test.ts`, `round4.test.ts`, `round5.test.ts`, `App.test.tsx` (92 Tests).
