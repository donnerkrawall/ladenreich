# Fortschritt

## Runde 3 (16.12.2026, Nacht) – v0.3

### Was fertig ist

**A3 Sichtbarer Umbau**
- Statt anonymer Aufmachungsstufen gibt es konkrete Projekte: Kramstand mit Kreidetafel, Sitzbank, Sonnenschirm; Laden mit Kreidetafel, Sitzbank, Pflanzenkübel, Glasaufsatz an der Theke, warmer Beleuchtung.
- Jedes Projekt zeigt Beschreibung, Kosten (mit Handwerk 15 % weniger), Gewinn pro Tag vorher → nachher und Payback in Tagen. Gebaute Projekte stehen oben, das nächste mit Knopf „Bauen“, spätere als Ausblick. Das letzte Projekt lässt sich zurückbauen.

**B2 Kontaktkarten**
- Erfolgreiche Aufträge bauen je Zweig einen Kontaktstand auf. Bei 2 erfolgreichen Aufträgen gibt es eine Karte.
- Karten werden im Betrieb eingesetzt und gelten für genau einen Tagesabschluss: Stammkunden-Tipp (+25 % Kundenstrom), Bauhilfe (+10 % Anziehung), Extra-Lieferung (+20 % Kapazität), Mietnachlass (−20 % Miete). Danach wird die Karte verbraucht.
- Auftragsbrett zeigt den Kontaktstand und einsatzbereite Karten; das Betriebspanel zeigt den aktiven Effekt.

**D3 Stadtpuls**
- Ein Event pro Woche (Tag 4, 11, 18, 25 …), Motto wechselt wöchentlich: Wochenmarkt-Fest, Bürofrühstück, Campusfest, Hafenfest.
- An ein bis zwei Standorten: 30 % mehr Kundenstrom und verschobener Kundenmix (z. B. mehr Eilige und Schnäppchenjäger beim Marktfest).
- Am Event-Tag: jeder Auftrag +6 € und +4 XP extra. Die Übersicht kündigt das Event mit Tagen Vorlauf an; der Betrieb zeigt einen Hinweis, wenn er am Event-Standort liegt.

**D4 Wochenprojekt**
- Ein Stadtauftrag pro Woche, rotierend: Stadtfest am Markt (Gebäck), Bürowoche (Kaffee), Schulfest (Limonade), Stadtlauf (Sandwich).
- Zwei Wege: selbst liefern (Einkauf wird abgezogen, mehr Gewinn und 25 XP, Ware muss in einem Betrieb im Sortiment sein) oder Partner beauftragen (Gebühr, weniger Gewinn, 10 XP). Die Übersicht zeigt Bedarf, Frist und beide Beträge.

**Export/Import**
- In der Fußzeile: „Exportieren“ zeigt den Spielstand als Text zum Kopieren, „Importieren“ liest ihn wieder ein. Ungültiger Text wird mit klarer Meldung abgelehnt. Alte Spielstände werden beim Laden um die neuen Felder ergänzt.
- Version auf 0.3.0 gesetzt (Oberfläche zeigt „Prototyp 0.3“).

### Was getestet wurde

- `npx tsc --noEmit`: bestanden.
- `npm test`: **81 Tests bestanden** (4 Dateien). Neu in `src/game/round3.test.ts`: Umbau-Projekte (Status, Kosten, Payback, Handwerk-Rabatt), Kontaktkarten (Entstehung, Wirkung, Verbrauch nach einem Tag, nur einmal), Stadtpuls (Ankündigung, Aktivierung Tag 4, Mix-Summe 1, mehr Kunden, Auftragszuschlag), Wochenprojekt (selbst vs. Partner, Sortimentspflicht, einmal pro Woche), Export/Import (Rundreise, kaputter Text, alte Spielstände).
- `npm run build`: bestanden (JS ca. 292 kB, gzip ca. 89 kB; CSS unverändert ca. 12 kB).
- **Browser-Durchlauf** auf der Vorschau (Port 3000), Midgame-Stand Tag 4 (Event-Tag): Übersicht zeigt Stadtpuls „Wochenmarkt-Fest“ und Wochenprojekt; „Selbst liefern“ bringt 694 € Kasse und markiert das Projekt als erledigt. Betriebe: Umbau-Projekte, Kontaktkarte „Stammkunden-Tipp“ einsetzen → „Aktiv: Stammkunden-Tipp“; Sitzbank bauen → „Sitzbank (gebaut)“; Event-Hinweis sichtbar. Aufträge: Eventzuschlag und Kontaktstand sichtbar. Export ergab 757 Zeichen; kaputter Import → „Der Text ist kein gültiger Spielstand.“; guter Import → „Spielstand geladen.“. Mobil bei 390 px: kein horizontaler Überlauf (Inhaltsbreite 375 px).
- Hinweis: Beim Kramstand am Markt bringt die Sitzbank bei voller Kapazität keinen höheren Gewinn; das Panel zeigt dann ehrlich „Gewinn pro Tag: X → X“ ohne Payback.

### Was gepusht wurde

- Alle Quell-, Test- und Doku-Dateien (Stand v0.3) auf `main` in `donnerkrawall/ladenreich`, dazu `package.json` 0.3.0. `package-lock.json` und die Screenshots werden von den Workflows nachgezogen.

### Was als Nächstes kommt

1. Mehr Werkzeuge pro Zweig (max. 3) und Meisterwege ab Level 4.
2. D2 Nebenbetrieb Rösterei.
3. D1 Filialleitung (zweiter Standort mit Leitplanken).
4. E1 NPC-Konkurrenz.
5. Lieferketten und tieferes Wirtschaftssystem (erst nach der Demo).

---

## Runde 2 (16.12.2026, Abend) – v0.2

### Was fertig ist

**Design aufgeräumt**
- Neue Oberfläche nach den Regeln „schlicht und aufgeräumt“: eine Akzentfarbe (dunkles Grün), neutrale Flächen, keine Verläufe, keine Glows, keine Emojis in Überschriften, Buttons oder Marke, keine Pill-Badges, keine Karten-Überladung.
- Klare Typografie (System-Sans), linksbündig, viel Weißraum, Abschnitte mit feinen Trennlinien.
- Mobil: Statistikleiste 2-spaltig, Regler und Preiszeilen einspaltig, Tabs scrollbar, kein horizontaler Überlauf bei 390 px.

**Demo-Ideen aus IDEEN.md eingebaut**
- **A1 Live-Vorschau:** Preisniveau (70–130 %), Aufmachung und eigene Schicht als Regler am Betrieb. Zeigt vor dem Übernehmen Kundenstrom, Zufriedenheit und Gewinn pro Tag mit Differenz. „Übernehmen“ wendet alles an, „Zurücksetzen“ verwirft.
- **B1 Fokus-Auftragsbrett:** 3 Aufträge pro Tag (rotierend aus Verkauf, Handwerk, Logistik, Finanzen), je 1 Fokus. Sicher: 10 € und 12 XP. Riskant: 60 % für 24 € und 18 XP, 40 % für 3 € und 10 XP. Fokus 4/4, +1 alle 30 Minuten, nicht kaufbar. Ergebniszeile direkt auf dem Brett.
- **C1 + C2 Werkzeuge und XP:** vier Startwerkzeuge statt Prozentbaum (Kundenblick, Sauberer Aufbau, Lieferfenster, Kassenblick), je 1 Punkt pro Levelaufstieg. Levelschwellen 25 / 60 / 110 / 200 / 290 XP, Level 3 an Tag 1 erreichbar. XP für Aufträge, Verkaufstage, eigene Schicht, Tagesziel, Aufmachung, Eröffnung, Umbau. XP-Leiste und +XP überall sichtbar.
- **A4 Feierabendbericht:** „Gelaufen“, „Bremse“ und „Morgen“ mit genau einer Entscheidung (Tagesziel: Umsatz oder 2 Aufträge, +15 XP). Mit Kassenblick: Verlust in Euro und Ein-Klick-Knopf (Aushilfe, eigene Schicht, Tipp-Preise, Umbau).
- **A2 Kundenarten und Kundenstimmen:** drei Kundenarten (Eilig, Genießer, Schnäppchenjäger) mit Standortmix, Produkt-Affinität und eigener Preissensitivität. Sprechblasen („Zu teuer!“, „Alles weg!“, „Zu langsam!“, „Kein Platz!“, positive Stimmen) reagieren live auf die Vorschau-Regler. Kundenblick zeigt Mix-Balken und Hauptbremse.
- **Standortwechsel:** bestehende Betriebe umziehen (Kramstand 80 €, Laden 250 €), mit Prognose am neuen Standort, automatischen Tipp-Preisen und Umbenennung des Standardnamens.
- **Onboarding:** fünf Schritte (Auftrag, Kramstand, Vorschau einstellen, Tag abschließen, Werkzeug freischalten), ausblendbar.
- **Offline:** weiterhin max. 7 Tage, jetzt ohne XP; Fokus füllt sich auf. Alte v1-Spielstände werden auf v2 übernommen.

### Was getestet wurde

- `npm run typecheck`: bestanden.
- `npm test`: **68 Tests bestanden** (3 Dateien).
- `npm run build`: bestanden (JS ca. 278 kB, gzip ca. 85 kB; CSS ca. 12 kB, gzip ca. 3 kB).
- **Browser-Durchlauf** auf der Vorschau (Port 3000): Start, zwei sichere Aufträge, Kramstand am Wochenmarkt, Sprechblase „Kein Platz!“, Preisregler 115 % (Kundenstrom −15, Zufriedenheit −18 %, Gewinn −11 €), Übernehmen (Preise 4,85 € / 3,50 €), Tag abschließen, Bericht mit Bremse, Tagesziel wählen. Danach Midgame-Stand geladen: Kundenmix, Standortwechsel zur Parkwiese (80 €, Prognose, Umbenennung), Kassenblick-Knopf „Aushilfe einstellen (45 €)“ im Bericht. Mobil bei 390 px ohne Überlauf geprüft.
- Screenshots per CI erzeugt: `docs/screenshots/uebersicht-desktop.png`, `auftraege-desktop.png`, `betriebe-desktop.png`, `feierabend-desktop.png`, `charakter-desktop.png`, `uebersicht-mobil.png`, `betriebe-mobil.png`, `auftraege-mobil.png`.

### Was gepusht wurde

- Alle Quell-, Test- und Dokumentationsdateien, `package-lock.json` und die Screenshots auf `main` in `donnerkrawall/ladenreich` (Stand v0.2).

---

## Runde 1 (16.12.2026) – v0.1

- Spielbarer Prototyp mit Engine, React-Oberfläche, 10 Standorten, 4 Produkten, Personal, Aufmachung, Umbau, Offline-Fortschritt, Speichern.
- 61 Tests, Build erfolgreich, Browser-Durchlauf mit Offline-Test.
- Design-Dokument, README, Roadmap, agent.md angelegt, GitHub-Repo `donnerkrawall/ladenreich` angelegt.
