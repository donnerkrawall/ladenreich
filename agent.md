# agent.md – Leitfaden für AI-Agenten und Mitwirkende

Dieses Repository enthält **Ladenreich**, einen Browser-Wirtschaftssimulator mit React, TypeScript und Vite. Diese Datei hilft Agenten, schnell und im Stil des Projekts zu arbeiten.

## Grundregeln

1. **Sprache:** Oberfläche, Fehlermeldungen, Kommentare und Dokumentation sind auf **Deutsch**. Variablen und Funktionen im Code sind englisch.
2. **Keine Echtgeld-Vorteile, kein Krieg, kein PvP.** Das sind feste Design-Regeln, keine offenen Fragen.
3. **Zahlen gehören in `src/game/data.ts`.** Keine Balancing-Zahlen in Komponenten oder versteckten Konstanten.
4. **Regeln gehören in `src/game/engine.ts`** als reine Funktionen. Komponenten rechnen nicht selbst, sie rufen Engine-Funktionen auf.
5. **Jede Regeländerung braucht Tests.** Geänderte Zahlen müssen in `engine.test.ts` und `balance.test.ts` geprüft werden. Die Balance-Ziele im Design-Dokument dürfen nicht stillschweigend gebrochen werden.
6. **Fortschritt.md nach jedem Arbeitsschritt aktualisieren:** was fertig ist, was getestet wurde, was als Nächstes kommt.
7. **Fehlermeldungen sind für Spieler verständlich** und deutsch. `act()` in `App.tsx` fängt Fehler und zeigt sie als Toast.

## Befehle

```bash
npm install                       # Abhängigkeiten installieren
npm run dev                       # Dev-Server auf 0.0.0.0:3000
npm test                          # alle Tests (vitest run)
npm run test -- src/game/balance.test.ts   # nur eine Testdatei
npm run typecheck                 # tsc --noEmit
npm run build                     # Typprüfung + Produktions-Build
```

Es gibt kein Backend. Der Dev-Server reicht für die Demo.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/game/data.ts` | Alle Konstanten: Produkte, Standorte, Betriebstypen, Personal, Skills, Aufträge, Level-Schwellen, Formel-Konstanten |
| `src/game/types.ts` | Typen für Spielstand, Betrieb, Tagesergebnis usw. |
| `src/game/engine.ts` | Reine Spiellogik: Aktionen (Auftrag, Betrieb eröffnen, Preis, Personal, Skills), `simulateShopDay`, `previewShopToday`, `endDay`, `advanceOffline`, `nextStepHint` |
| `src/game/save.ts` | localStorage-Speicherung, Normalisierung, Offline-Nachholen beim Laden |
| `src/App.tsx` | Zustand, Tabs, Tag abschließen, Modale, Speichern per `useEffect` |
| `src/components/` | `Dashboard`, `ShopsPanel` (inkl. Preiszeile und Standortwahl), `JobsPanel`, `SkillsPanel`, `Modals` |
| `src/styles.css` | Gestaltungssystem (CSS-Variablen, Karten, Buttons, responsiv) |
| `src/**/*.test.ts(x)` | Engine-, Balance- und Oberflächen-Tests |
| `docs/DESIGN-DOKUMENT.md` | Konzept, Formeln, Zahlen, Balance-Berichte |
| `Roadmap.md` | Geplante Ausbaustufen |
| `Fortschritt.md` | Arbeitsprotokoll |

## Wichtige Regeln im Code

- Aktionen in `engine.ts` geben einen **neuen** `GameState` zurück und werfen bei ungültigen Eingaben einen `Error` mit deutscher Meldung. Sie verändern den Zustand nicht.
- `previewShopToday(state, shop)` und `simulateShopDay(state, shop, { ownerWorked })` nutzen dieselbe Formel. Die Anzeige zeigt immer die Prognose für heute, inklusive Schicht, wenn noch Energie da ist.
- `endDay` verbraucht 1 Energie pro Betrieb, in dem der Spieler arbeitet (`ownerWorks`), und setzt danach Energie auf 6 zurück.
- `advanceOffline` nutzt `endDayWithReport(..., { ignoreOwnerWorks: true })` und deckelt auf 7 Tage.
- `openShop` prüft derzeit in dieser Reihenfolge: Level → belegter Standort → maximale Betriebszahl → Geld. Tests verlassen sich auf die Meldungen.
- Levelaufstiege geben genau einen Skillpunkt pro Level; `addXp` erledigt das zentral.
- Speicherformat: `version: 1`. Bei neuen Pflichtfeldern `normalizeState` in `save.ts` erweitern und die Version beibehalten oder eine Migration schreiben.

## Arbeitsweise

1. Kleine, in sich geschlossene Änderungen. Bestehende Dateien zuerst bearbeiten, neue nur wenn nötig.
2. Nach Änderungen: `npm test` und `npm run build` laufen lassen. Bei UI-Änderungen die App im Browser öffnen und den Durchlauf prüfen (Auftrag → Betrieb → Tag abschließen).
3. `Fortschritt.md` ergänzen: Datum, was gebaut, was getestet, was als Nächstes.
4. Dokumentation mitziehen, wenn sich Zahlen oder Regeln ändern (`docs/DESIGN-DOKUMENT.md`, `README.md`).
5. Keine Commits mit `node_modules`, `dist` oder Logs (siehe `.gitignore`).

## Testaufbau

- `engine.test.ts`: Level/XP, Aufträge, Betrieb eröffnen/verwalten, Preisregeln, Simulation, Tagesabschluss, Offline, Speichern/Laden, Hinweise.
- `balance.test.ts`: Einkommensvergleich Freelancing vs. Betrieb, Preisoptimierung, Standortvergleich, Personal, Deko, Umbau-Payback, 30-Tage-Simulation mit festem Spieler-Modell.
- `App.test.tsx` (jsdom): Startbildschirm, kompletter Klick-Durchlauf, Preisänderung aktualisiert Prognose.

Tests dürfen nicht abgeschwächt werden, um Fehler zu verstecken. Wenn sich absichtlich etwas am Balancing ändert, wird der Test zusammen mit dem Design-Dokument angepasst.
