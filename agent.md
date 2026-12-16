# Hinweise für Agenten

## Projekt

Ladenreich ist ein Browser-Wirtschaftsspiel (React 19, TypeScript 7, Vite 8, Vitest 5). Ein Spieltag entspricht 24 Stunden Echtzeit. Der Spielstand liegt im `localStorage` (`ladenreich-save-v2`), alte v1-Spielstände werden übernommen.

## Regeln

- **Engine rein halten:** `src/game/engine.ts` enthält die komplette Spiellogik ohne React. Oberfläche und Tests rufen nur Engine-Funktionen auf.
- **Alle Zahlen in `src/game/data.ts`.** Keine Magic Numbers in Komponenten oder der Engine.
- **Fehler auf Deutsch werfen**, `act()` in `App.tsx` zeigt sie als Toast.
- **Reihenfolge der Prüfungen** in Aktionen beibehalten: Level, Standort/Belegung, Maximum, Geld.
- **Kein Werkzeug als reiner Umsatzmultiplikator.** Vorteile sind 10–25 % oder eine konkrete Aktion/Anzeige.
- **Freelancing bleibt Nebenverdienst:** max. 4 Fokus, 1 Punkt pro 30 Minuten, nicht kaufbar.
- **Offline:** max. 7 Tage, kein XP, Fokus füllt sich, keine eigene Schicht.
- **Design schlicht halten:** eine Akzentfarbe (#1f5c3f), neutrale Flächen, keine Verläufe, keine Glows, keine Emojis in Überschriften oder Buttons, keine Pill-Badges, keine bunten Karten. Schrift: System-Sans. Mobil bedienbar (Breakpoint 680 px).
- **Sprache:** kurze, klare deutsche Sätze. Keine internen Begriffe (z. B. „Skill“, „Feature“) in der Oberfläche, wo es ein einfaches Wort gibt (z. B. Werkzeug, Betrieb).
- **Fortschritt.md nach jedem Arbeitsschritt aktualisieren:** was fertig ist, was getestet wurde, was als Nächstes kommt.

## Befehle

```bash
npm install
npm run dev        # 0.0.0.0:3000
npm test           # Vitest
npm run typecheck
npm run build
```

Nach jeder Logikänderung: `npm test` und `npm run build`. Bei Oberflächenänderungen zusätzlich im Browser prüfen und mobil (390 px) auf Überlauf achten. Screenshots in `docs/screenshots/` aktualisieren.

## GitHub

Repo: `donnerkrawall/ladenreich`, Branch `main`. Der Sandbox-Ordner hat keinen Push-Zugang; Dateien werden über die GitHub-Integration committet. Der Stand auf GitHub muss vollständig und baubar sein (inkl. `package-lock.json` und `docs/screenshots/`).

## Stand v0.2

- Ressourcen: Kasse, Fokus (4/4, +1/30 Min), XP, Werkzeugpunkte.
- Auftragsbrett: 3 rotierende Aufträge pro Tag, sicher (10 €, 12 XP) oder riskant (60 %: 24 €, 18 XP; 40 %: 3 €, 10 XP).
- Werkzeuge: Kundenblick (Verkauf), Sauberer Aufbau (Handwerk), Lieferfenster (Logistik), Kassenblick (Finanzen).
- Betrieb: Live-Vorschau (Preisniveau, Aufmachung, eigene Schicht), Kundenarten und Sprechblasen, Standortwechsel, Umbau, Personal.
- Feierabendbericht mit Bremse und Tagesziel (Umsatz oder 2 Aufträge, +15 XP).
- Onboarding in fünf Schritten.
- Tests: `src/game/engine.test.ts`, `src/game/balance.test.ts`, `src/App.test.tsx`.
