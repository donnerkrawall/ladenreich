# Fortschritt

## Runde 4 (16./17.12.2026, Nacht) – v0.3 mit Rösterei

### Was fertig ist

**D2 Nebenbetrieb Rösterei**
- Eigener Nebenbetrieb im Betriebe-Tab, ab Charakterlevel 4, einmalig 750 €. Er liefert Kaffee an die eigenen Betriebe mit Kaffee im Sortiment.
- Drei Regler: Menge (20 / 40 / 60 Tassen pro Tag, geteilt auf alle Betriebe mit Kaffee), Qualität (Einfach 0,65 €, Fein 0,80 €, Premium 1,15 € pro Tasse) und Röstung (Hell ×0,95, Mittel ×1,00, Dunkel ×1,10).
- Wirkung: Jede verkaufte Tasse Kaffee kostet statt 1,55 € nur den Röstpreis (0,62 € bis 1,27 €), höchstens bis zur Tagesmenge des Betriebs. Qualität und Röstung heben zusätzlich die Anziehung (+0 bis +6 %), kosten aber mehr pro Tasse. Jeder Regler wirkt sofort in der Prognose.
- Panel zeigt Röstpreis, Anziehung, Tassen pro Betrieb, welche Betriebe sie nutzen und einen Hinweis, wenn kein Betrieb Kaffee im Sortiment hat. Schließen möglich (keine Rückerstattung), Einstellungen ohne Strafe änderbar.
- Alte Spielstände bekommen `roastery = null`; ungültige Werte werden beim Laden ersetzt.

**Hinweis bei unrentablem Umbau-Projekt**
- Steht beim nächsten Projekt, dass der Gewinn pro Tag nicht steigt (z. B. Sitzbank am vollen Kramstand), zeigt das Panel zusätzlich: „Lohnt sich am aktuellen Stand gerade nicht: Der Betrieb ist schon ausgelastet, mehr Aufmachung bringt kaum zusätzliche Verkäufe, kostet aber Unterhalt jeden Tag.“ Der Vorher/Nachher-Vergleich bleibt stehen.
- Im Browser geprüft: Kramstand Wochenmarkt zeigt „Gewinn pro Tag: 115,33 € → 112,33 €“, darunter den Hinweis und „Bauen (60,00 €)“.

### Was getestet wurde

- `npx tsc --noEmit`, `npm test` (**86 Tests bestanden**, 5 Dateien, neu `src/game/round4.test.ts` mit 5 Tests) und `npm run build` bestanden – lokal und im CI-Workflow vor dem Commit.
- Runde-4-Tests: Freischaltung (Level 4, Geld, schon offen), Rösterei senkt Wareneinsatz und steigert Gewinn, Aufteilung der Menge auf mehrere Betriebe, Wirkung nur mit Kaffee im Sortiment, Qualität/Röstung (Preis, Anziehung, ungültige Werte), alte Spielstände ohne `roastery`.
- Hinweis im Browser geprüft (siehe oben). Das Rösterei-Panel wurde nicht im Browser durchgeklickt; Engine-Tests und CI-Build decken die Logik ab.
- Mobil 390 px: keine Layout-Änderung, Rösterei-Panel nutzt die vorhandenen Zeilen- und Knopfklassen.
- Screenshots von der CI neu erzeugt (Betriebe-Seite zeigt jetzt das Rösterei-Panel mit „Rösterei eröffnen“).

### Was gepusht wurde

- `src/game/types.ts`, `src/game/data.ts`, `src/game/engine.ts`, `src/game/save.ts`, `src/game/round4.test.ts`, `src/components/ShopsPanel.tsx` (Rösterei + Hinweis), Doku, Screenshots. `package-lock.json` 0.3.0 unverändert, keine temporären Workflows mehr im Repo.

### Was als Nächstes kommt (in dieser Reihenfolge)

1. **Mehr Werkzeuge pro Zweig und Meisterwege:** zweite und dritte Werkzeugstufe je Zweig (max. 3), Meisterwege ab Level 4 mit konkreten Regeln statt Prozentboni.
2. **D1 Filialleitung:** zweiter Standort läuft mit Leitplanken (Preisband, Schichtregel, Mindestqualität) und Ausnahme-Karten statt Mikromanagement.
3. **E1 NPC-Konkurrenz:** sichtbare Preise der Nachbarn, kleine Überlauf-Aufträge, Reaktion auf eigene Preise.
4. **Danach:** Lieferketten und tieferes Wirtschaftssystem.

---

## Runde 3 (16.12.2026, Nacht) – v0.3

### Was fertig ist

**A3 Sichtbarer Umbau**
- Konkrete Projekte statt anonymer Stufen: Kramstand mit Kreidetafel, Sitzbank, Sonnenschirm; Laden mit Kreidetafel, Sitzbank, Pflanzenkübel, Glasaufsatz an der Theke, warmer Beleuchtung.
- Jedes Projekt zeigt Beschreibung, Kosten (mit Handwerk 15 % weniger), Gewinn pro Tag vorher → nachher und Payback in Tagen; seit Runde 4 mit Hinweis, wenn es sich nicht lohnt.

**B2 Kontaktkarten**
- Erfolgreiche Aufträge bauen je Zweig einen Kontaktstand auf. Bei 2 erfolgreichen Aufträgen gibt es eine Karte.
- Karten wirken einen Tagesabschluss in einem Betrieb: Stammkunden-Tipp (+25 % Kundenstrom), Bauhilfe (+10 % Anziehung), Extra-Lieferung (+20 % Kapazität), Mietnachlass (−20 % Miete).

**D3 Stadtpuls**
- Ein Event pro Woche (Tag 4, 11, 18, 25 …), Motti wechseln: Wochenmarkt-Fest, Bürofrühstück, Campusfest, Hafenfest. An zwei Standorten 30 % mehr Kundenstrom und verschobener Kundenmix, am Event-Tag Aufträge +6 € und +4 XP.

**D4 Wochenprojekt**
- Ein Stadtauftrag pro Woche: selbst liefern (mehr Gewinn, 25 XP, Ware im Sortiment) oder Partner (Gebühr, 10 XP).

**Export/Import**
- Spielstand als Text exportieren und importieren; ungültiger Text wird abgelehnt, alte Spielstände werden ergänzt. Version 0.3.0.

### Was getestet wurde

- Typprüfung, 81 Tests (4 Dateien), Build, Browser-Durchlauf an Tag 4 (Event-Tag), Mobil 390 px ohne Überlauf, Export/Import mit Fehler- und Erfolgsmeldung.

---

## Runde 2 (16.12.2026, Abend) – v0.2

- Schlichtes Design (eine Akzentfarbe, keine Verläufe, keine Emojis, einfache Flächen).
- A1 Live-Vorschau, B1 Fokus-Auftragsbrett, C1/C2 Werkzeuge und XP, A4 Feierabendbericht, A2 Kundenarten und Kundenstimmen, Standortwechsel, Onboarding.
- 68 Tests, Browser-Durchlauf, Mobil 390 px ohne Überlauf, Lockfile und Screenshots per CI ins Repo.

---

## Runde 1 (16.12.2026) – v0.1

- Spielbarer Prototyp mit Engine, React-Oberfläche, 10 Standorten, 4 Produkten, Personal, Aufmachung, Umbau, Offline-Fortschritt, Speichern.
- 61 Tests, Build, Browser-Durchlauf, Design-Dokument, README, Roadmap, agent.md, GitHub-Repo.
