# Fortschritt

## Runde 4 (16./17.12.2026, Nacht) – v0.3 mit Rösterei und Preisblick

### Was fertig ist

**Preisblick (zweites Werkzeug im Zweig Verkauf)**
- Neues Werkzeug im Charakter-Tab unter „Weitere Werkzeuge“, kostet 1 Werkzeugpunkt, einmalig.
- Wirkung: Im Betriebe-Tab zeigt jede Preiszeile eines Produkts im Regal zusätzlich „Marge X € pro Stück“ (Preis minus Einkaufspreis). Kein Umsatzbonus, nur eine bessere Anzeige.
- Engine: `EXTRA_TOOLS` in `data.ts`, `GameState.extraTools` (`{ marginEye: boolean }`), `unlockExtraTool()` und `marginFor()` in `engine.ts`. Alte Spielstände bekommen `extraTools` mit `false`.

**D2 Nebenbetrieb Rösterei**
- Nebenbetrieb im Betriebe-Tab, ab Level 4, einmalig 750 €. Regler: Menge (20/40/60 Tassen pro Tag, geteilt auf alle Betriebe mit Kaffee), Qualität (Einfach/Fein/Premium), Röstung (Hell/Mittel/Dunkel).
- Eigener Kaffee kostet 0,62–1,27 € pro Tasse statt 1,55 €; Qualität und Röstung heben die Anziehung (+0 bis +6 %), kosten aber mehr pro Tasse. Jeder Regler wirkt sofort in der Prognose. Schließen ohne Rückerstattung.

**Hinweis bei unrentablem Umbau-Projekt**
- Steigt der Gewinn mit dem nächsten Projekt nicht (z. B. Sitzbank am vollen Kramstand), steht im Panel: „Lohnt sich am aktuellen Stand gerade nicht: Der Betrieb ist schon ausgelastet, mehr Aufmachung bringt kaum zusätzliche Verkäufe, kostet aber Unterhalt jeden Tag.“ Im Browser geprüft.

### Was getestet wurde

- `npx tsc --noEmit`, `npm test` (**90 Tests bestanden**, 6 Dateien; neu `round4.test.ts` mit 5 und `round5.test.ts` mit 4 Tests) und `npm run build` bestanden – lokal und im CI-Workflow vor jedem Commit.
- Preisblick-Tests: gesperrter Start, Freischaltung kostet 1 Punkt und nur einmal, Marge nur für Produkte im Regal, alte Spielstände.
- Rösterei- und Umbau-Hinweis wie in Runde 4 beschrieben. Das Preisblick-Panel und den Rösterei-Panel-Klick habe ich nicht im Browser durchgeklickt; Engine-Tests, CI-Build und Screenshots decken sie ab. Mobil 390 px: keine Layout-Änderung, nur vorhandene Klassen genutzt.
- CI-Screenshots nach jedem Push neu erzeugt; `betriebe-desktop.png` zeigt das Rösterei-Panel und den Umbau-Hinweis.

### Was gepusht wurde

- Runde 4: `src/game/types.ts`, `src/game/data.ts`, `src/game/engine.ts`, `src/game/save.ts`, `src/game/round4.test.ts`, `src/game/round5.test.ts`, `src/components/ShopsPanel.tsx`, `src/components/SkillsPanel.tsx`, Doku, Screenshots. `package-lock.json` 0.3.0, keine temporären Workflows mehr im Repo. GitHub-Stand = lokal.

### Was als Nächstes kommt (in dieser Reihenfolge)

1. **Rest von „mehr Werkzeuge pro Zweig und Meisterwege“:** zweite und dritte Werkzeugstufe für Handwerk, Logistik und Finanzen (Verkauf hat mit Kundenblick und Preisblick 2 von 3) sowie Meisterwege ab Level 4 mit konkreten Regeln statt Prozentboni.
2. **D1 Filialleitung:** zweiter Standort läuft mit Leitplanken (Preisband, Schichtregel, Mindestqualität) und Ausnahme-Karten statt Mikromanagement.
3. **E1 NPC-Konkurrenz:** sichtbare Preise der Nachbarn, kleine Überlauf-Aufträge, Reaktion auf eigene Preise.
4. **Danach:** Lieferketten und tieferes Wirtschaftssystem.

---

## Runde 3 (16.12.2026, Nacht) – v0.3

- A3 Sichtbarer Umbau (Projekte mit Vorher/Nachher und Payback), B2 Kontaktkarten, D3 Stadtpuls (Event an Tag 4, 11, 18 …), D4 Wochenprojekt (selbst liefern oder Partner), Export/Import als Text.
- 81 Tests, Browser-Durchlauf an Tag 4, Mobil 390 px ohne Überlauf.

## Runde 2 (16.12.2026, Abend) – v0.2

- Schlichtes Design, A1 Live-Vorschau, B1 Fokus-Auftragsbrett, C1/C2 Werkzeuge und XP, A4 Feierabendbericht, A2 Kundenarten und Kundenstimmen, Standortwechsel, Onboarding.
- 68 Tests, Lockfile und Screenshots per CI ins Repo.

## Runde 1 (16.12.2026) – v0.1

- Spielbarer Prototyp mit Engine, React-Oberfläche, 10 Standorten, 4 Produkten, Personal, Aufmachung, Umbau, Offline-Fortschritt, Speichern. 61 Tests.
