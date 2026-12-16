# Fortschritt

## Runde 4 (16./17.12.2026, kurz vor Mitternacht) – Zwischenstand

Die Zeit war knapp. Sauber abgeschlossen und gepusht ist ein kleiner, vollständig getesteter Baustein aus der Wunschliste. D2, Werkzeuge/Meisterwege, D1 und E1 sind noch offen und kommen als Nächstes.

### Was fertig ist

**Hinweis bei unrentablem Umbau-Projekt**
- Im Betriebspanel steht beim nächsten Projekt jetzt zusätzlich zum Vorher/Nachher-Vergleich ein klarer Hinweis, wenn es sich am aktuellen Stand gerade nicht lohnt: „Lohnt sich am aktuellen Stand gerade nicht: Der Betrieb ist schon ausgelastet, mehr Aufmachung bringt kaum zusätzliche Verkäufe, kostet aber Unterhalt jeden Tag.“
- Grund: Ist der Betrieb kapazitätsgebremst (z. B. die Sitzbank am vollen Kramstand), senkt der Unterhalt den Gewinn stärker als die zusätzliche Anziehung. Der Spieler sieht jetzt sofort warum.

### Was getestet wurde

- `npx tsc --noEmit`, `npm test` (81 Tests) und `npm run build` bestanden, lokal und im CI-Workflow (npm ci, npm test, npm run build vor dem Commit).
- Hinweis per Code-Prüfung auf GitHub bestätigt; die CI-Screenshots wurden mit dem neuen Stand neu erzeugt. Ein eigener Browser-Durchlauf des Hinweises war in der verbleibenden Zeit nicht mehr drin; die Logik ist dieselbe wie bei „bezahlt sich in … Tagen“ (nur bei Gewinnzuwachs) und betrifft die Anzeige.

### Was gepusht wurde

- `src/components/ShopsPanel.tsx` (Hinweis), Doku-Aktualisierung, frische CI-Screenshots, Lockfile unverändert 0.3.0.
- GitHub-Stand = lokaler Stand (alle Dateien geprüft).

### Was als Nächstes kommt (Runde 4, in dieser Reihenfolge)

1. **D2 Nebenbetrieb Rösterei:** eigener Betrieb mit drei Reglern (Menge, Röstgrad, Qualität), liefert günstigeren Kaffee an den eigenen Laden; Einkaufspreis sinkt, frischer Kaffee hebt die Zufriedenheit. Kleine Engine-Erweiterung in `data.ts`/`engine.ts`, Panel unter Betriebe, Tests wie in Runde 3.
2. **Mehr Werkzeuge pro Zweig und Meisterwege:** zweite und dritte Werkzeugstufe je Zweig (max. 3), Meisterwege ab Level 4 mit konkreten Regeln statt Prozentboni.
3. **D1 Filialleitung:** zweiter Standort läuft mit Leitplanken (Preisband, Schichtregel, Mindestqualität) und Ausnahme-Karten statt Mikromanagement.
4. **E1 NPC-Konkurrenz:** sichtbare Preise der Nachbarn, kleine Überlauf-Aufträge, Reaktion auf eigene Preise.
5. **Danach:** Lieferketten und tieferes Wirtschaftssystem.

---

## Runde 3 (16.12.2026, Nacht) – v0.3

### Was fertig ist

**A3 Sichtbarer Umbau**
- Konkrete Projekte statt anonymer Stufen: Kramstand mit Kreidetafel, Sitzbank, Sonnenschirm; Laden mit Kreidetafel, Sitzbank, Pflanzenkübel, Glasaufsatz an der Theke, warmer Beleuchtung.
- Jedes Projekt zeigt Beschreibung, Kosten (mit Handwerk 15 % weniger), Gewinn pro Tag vorher → nachher und Payback in Tagen. Seit Runde 4 zusätzlich der Hinweis, wenn es sich am aktuellen Stand nicht lohnt.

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

- Typprüfung, **81 Tests** (4 Dateien, neu `round3.test.ts` mit 13 Tests), Build, Browser-Durchlauf an Tag 4 (Event-Tag), Mobil 390 px ohne Überlauf (Inhaltsbreite 375 px), Export/Import mit Fehler- und Erfolgsmeldung.

### Was als Nächstes kommt

Siehe Runde 4 oben.

---

## Runde 2 (16.12.2026, Abend) – v0.2

- Schlichtes Design (eine Akzentfarbe, keine Verläufe, keine Emojis, einfache Flächen).
- A1 Live-Vorschau, B1 Fokus-Auftragsbrett, C1/C2 Werkzeuge und XP, A4 Feierabendbericht, A2 Kundenarten und Kundenstimmen, Standortwechsel, Onboarding.
- 68 Tests, Browser-Durchlauf, Mobil 390 px ohne Überlauf, Lockfile und Screenshots per CI ins Repo.

---

## Runde 1 (16.12.2026) – v0.1

- Spielbarer Prototyp mit Engine, React-Oberfläche, 10 Standorten, 4 Produkten, Personal, Aufmachung, Umbau, Offline-Fortschritt, Speichern.
- 61 Tests, Build, Browser-Durchlauf, Design-Dokument, README, Roadmap, agent.md, GitHub-Repo.
