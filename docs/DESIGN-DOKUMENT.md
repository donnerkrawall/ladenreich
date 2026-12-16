# Ladenreich – Design-Dokument

Stand: Runde 2 (v0.2). Alle Zahlen stehen in `src/game/data.ts`. Dieses Dokument beschreibt die Regeln und Messwerte.

## 1. Leitlinien

- Kein PvP, kein Pay-to-Win, kein Warte-Simulator, kein Discord-Zwang.
- Drei Säulen (Aufträge, Betrieb, Charakter) greifen ineinander: Aufträge geben Geld und XP, Betriebe geben Geld und XP, Werkzeuge ändern Regeln in beiden.
- Jede neue Funktion muss eine Entscheidung sichtbar verändern. Keine versteckten Formeln.
- Ruhige, sachliche Oberfläche: wenige Farben, klare Schrift, einfache Flächen, viel Weißraum.

## 2. Ressourcen

| Ressource | Start | Regel |
|---|---|---|
| Kasse | 300 € | Geld für Betriebe, Aufmachung, Personal, Umzüge |
| Fokus | 4 / 4 | +1 alle 30 Minuten (auch offline), nicht kaufbar. 1 Auftrag oder 1 eigene Schicht kostet 1 Fokus |
| XP | 0 | nur für abgeschlossene Aktionen, kein Offline-XP |
| Werkzeugpunkte | 0 | 1 pro Levelaufstieg |

Tagesziel: Im Feierabendbericht wählst du eins von zwei Zielen für den nächsten Tag: Umsatz um ca. 5 % über dem Vortag (mind. 60 €) oder 2 erledigte Aufträge. Erreicht: +15 XP.

## 3. Level und Werkzeuge

Levelschwellen (kumulierte XP): 0, 25, 60, 110, 200, 290, 400, 530, 680, 850, 1040, … Danach etwa +40 XP pro Stufe.
- Level 3 (110 XP): Umbau Kramstand → Laden. Mit 4 riskanten Erfolgen, Betriebseröffnung und Tagesabschluss an Tag 1 erreichbar.
- Level 5 (200 XP): zweiter Betrieb. Level 8 (680 XP): dritter Betrieb.

Vier Startwerkzeuge, je 1 Punkt:

| Zweig | Werkzeug | Wirkung |
|---|---|---|
| Verkauf | Kundenblick | Kundenmix des Standorts und Hauptbremse sichtbar |
| Handwerk | Sauberer Aufbau | Aufmachung und Umbau kosten 15 % weniger |
| Logistik | Lieferfenster | +1 Regalplatz, +10 % Kapazität |
| Finanzen | Kassenblick | Feierabendbericht nennt Verlust in € und bietet einen Ein-Klick-Knopf |

Kein Werkzeug erhöht den Umsatz direkt.

## 4. Fokus-Auftragsbrett (B1)

Jeden Tag stehen drei von vier Auftragsarten auf dem Brett (Verkauf, Handwerk, Logistik, Finanzen), rotierend nach Tag. Jeder Auftrag kostet 1 Fokus.

| Weg | Ergebnis | Geld | XP |
|---|---|---|---|
| Sicher | immer | 10 € | 12 |
| Riskant | 60 % Erfolg | 24 € | 18 |
| Riskant | 40 % Fehlschlag | 3 € | 10 |

Erwartungswert riskant: 15,60 €. Pro Stunde sind höchstens 2 Aufträge möglich (Fokusregeneration): 20 €/h sicher, 31,20 €/h riskant im Erwartungswert. Vier Aufträge am Tag bringen 40 € sicher bzw. 62,40 € riskant im Erwartungswert. Ein Kramstand am Wochenmarkt bringt mit Tipp-Preisen 111,64 € am Tag. Freelancing bleibt damit Nebenverdienst.

Konflikt Fokus: 4 Aufträge verbrauchen den ganzen Fokus, dann kann niemand mehr selbst im Betrieb arbeiten (75 % Kapazität). 3 Aufträge + eigene Schicht bringt am Markt 141,64 €, 4 Aufträge + unbesetzter Betrieb 133,73 €. Die eigene Schicht ist also mehr wert als der vierte Auftrag.

## 5. Betrieb und Kundenarten (A1, A2)

### 5.1 Nachfrage

```
Besucher = footTraffic * (1 - 0.1 * competition) / (1 + 0.5 * weitere eigene Betriebe)
Anziehung (appeal) = 1 + 0.07 * Aufmachung + Service der Belegschaft - 0.05 (unbesetzt) + 0.06 (eigene Schicht)
Kapazität = (Basis + Personal * Bonus) * 1.1 (Logistik) * 0.75 (unbesetzt, ohne Schicht) * 1.1 (eigene Schicht)
```

Kundenmix je Standort (Summe = 1):

| Standort | Eilig | Genießer | Schnäppchenjäger |
|---|---|---|---|
| Wochenmarkt | 25 % | 30 % | 45 % |
| Gewerbehof | 35 % | 20 % | 45 % |
| Wohnviertel Süd | 25 % | 45 % | 30 % |
| Parkwiese | 20 % | 55 % | 25 % |
| Uni-Campus | 35 % | 20 % | 45 % |
| Altstadtgasse | 30 % | 50 % | 20 % |
| Büroviertel | 60 % | 25 % | 15 % |
| Hafenpromenade | 35 % | 40 % | 25 % |
| Bahnhofsvorplatz | 60 % | 15 % | 25 % |
| Einkaufsmeile | 35 % | 35 % | 30 % |

Produkt-Affinität (0 bis 1):

| Produkt | Eilig | Genießer | Schnäppchenjäger | Beliebtheit |
|---|---|---|---|---|
| Kaffee | 0.9 | 1.0 | 0.6 | 1.2 |
| Gebäck | 0.6 | 1.0 | 0.9 | 1.0 |
| Sandwich | 1.0 | 0.5 | 0.7 | 0.8 |
| Limonade | 0.7 | 0.8 | 0.8 | 0.9 |

Anteil eines Produkts: `popularity * Σ(mix * affinität)`, normalisiert auf Summe 1.

Preisfaktor je Kundenart: `clamp(2.1 - (Preis / Referenzpreis) * Sensitivität, 0.2, 1.6)` mit Sensitivität Eilig 1.0, Genießer 0.9, Schnäppchenjäger 1.3. Der wirksame Preisfaktor ist mit `mix * affinität` gewichtet.

```
Nachfrage Produkt = Besucher * Anziehung * Produktanteil * Preisfaktor
Verkäufe = Nachfrage * min(1, Kapazität / Summe Nachfrage)
Gewinn = Umsatz - Wareneinsatz - Miete - Löhne - Aufmachungskosten (Aufmachung: 3 €/Stufe Kramstand, 6 €/Stufe Laden)
```

### 5.2 Zufriedenheit und Kundenstimmen

```
Zufriedenheit = clamp(68 + (Anziehung - 1) * 100
  - Anteil verlorener Verkäufe * 45
  - max(0, gewichtetes Preisverhältnis - 1.15) * 100
  - 8 (unbesetzt), 0, 100)
```

Sprechblasen (höchstens 3):
- verlorene Verkäufe > 0.5: Eilig „Alles weg!“ (wenn > 25 % verloren) oder „Zu langsam!“
- Preisverhältnis > 1.25 bei einem Produkt: Schnäppchenjäger „Zu teuer!“
- Aufmachung 0 und Genießeranteil ≥ 30 %: Genießer „Kein Platz!“
- unbesetzt: Eilig „Zu langsam!“
- sonst: Genießer „Genau richtig!“, Eilig „Schnell bedient.“

Hauptbremse (Kundenblick): zu wenig Kapazität, unbesetzt, zu wenig Nachfrage (< 80 % der Kapazität) oder rund.

### 5.3 Live-Vorschau (A1)

Drei Regler: Preisniveau 70–130 % (5-%-Schritte, Preise auf 5 Cent gerundet), Aufmachung 0 bis Maximalstufe, eigene Schicht an/aus. Vor dem Übernehmen siehst du Kundenstrom, Zufriedenheit und Gewinn pro Tag inklusive Differenz zum Ist-Zustand. Aufmachung kostet beim Erhöhen Geld (mit Handwerk 15 % weniger), Zurückbauen bringt nichts zurück. Preise, Aufmachung und Schicht sind ohne Strafe umkehrbar.

### 5.4 Startpreise

Tipp-Preis = `Referenzpreis + Einkaufspreis / 2`, gerundet auf 5 Cent. Referenzpreis = `basePrice * priceIndex` des Standorts. Neue Betriebe starten mit Tipp-Preisen.

## 6. Betriebstypen, Personal, Umbau, Umzug

| | Kramstand | Laden |
|---|---|---|
| Eröffnung | 320 € | 1.400 € (ab Level 3) |
| Umbau | 1.150 € (mit Handwerk 977,50 €) | – |
| Kapazität | 55 | 110 |
| Regalplätze | 2 (mit Logistik 3) | 4 (mit Logistik 5) |
| Aufmachung | max. 3, Kosten 35 / 60 / 90 € | max. 5, Kosten 80 / 130 / 190 / 260 / 340 € |
| Personal | max. 1 | max. 3 |
| Umzug | 80 € | 250 € |

Personal: Aushilfe 45 € Einstellung, 22 €/Tag, +16 Kapazität, +5 % Service. Verkäufer:in 100 €, 32 €/Tag, +24, +8 %. Profi 200 €, 46 €/Tag, +34, +12 %.

Aufmachung: +7 % Anziehung pro Stufe, 5 XP für die erste Verbesserung (jede Verbesserung). Betrieb eröffnen: 10 XP. Umbau zum Laden: 20 XP.

Umzug: Kosten laut Tabelle, Preise werden am neuen Standort auf den Tipp gesetzt, Standardname wird mit umbenannt. Belegte Standorte und derselbe Standort sind gesperrt.

## 7. Feierabendbericht (A4)

Beim Abschluss: „Gelaufen“ (Gewinn, Umsatz, Aufträge, bediente Kunden, meistverkauftes Produkt, XP, Tagesziel-Ergebnis), „Bremse“ (größter Engpass, mit Kassenblick in Euro und mit Knopf: Aushilfe einstellen, selbst arbeiten, Preise auf Tipp, Umbau) und „Morgen“ (Tagesziel wählen). Genau eine Entscheidung: das Tagesziel. Die Schicht kostet 1 Fokus am Tagesende, erst danach wird abgerechnet.

XP: 10 pro Betrieb mit Umsatz, 8 pro eigener Schicht, 15 für das Tagesziel, 5 pro Aufmachung, 10 pro Eröffnung, 20 pro Umbau. Aufträge 10–18 XP.

Offline: max. 7 Tage, kein XP, niemand arbeitet selbst, Fokus füllt sich auf, Tagesziel wird nicht gewertet.

## 8. Onboarding

Fünf Schritte: Auftrag erledigen → Kramstand eröffnen → Preis/Aufmachung mit der Live-Vorschau einstellen → ersten Tag abschließen → erstes Werkzeug freischalten. Die Liste lässt sich ausblenden.

## 9. Balance-Messwerte (v0.2)

| Situation | Gewinn/Tag |
|---|---|
| Kramstand Wochenmarkt, Tipp-Preise, eigene Schicht | 111,64 € |
| Kramstand Wochenmarkt, Referenzpreise | 77,79 € |
| Kramstand Wochenmarkt, 4 Aufträge, unbesetzt | 71,33 € |
| Kramstand Parkwiese | 88,61 € |
| Kramstand Uni-Campus | 69,59 € |
| Kramstand Einkaufsmeile | −40,61 € (zu teuer) |
| Laden Altstadtgasse, eigene Schicht | 308,27 € |
| Laden Altstadtgasse, eine Aushilfe | 282,47 € |
| Laden Altstadtgasse, unbesetzt | 194,67 € |
| Laden Altstadtgasse, Aufmachung 2 | 315,28 € |

Umbau-Payback: 1.150 € / (308,27 − 111,64) ≈ 5,9 Tage.

30-Tage-Simulation mit 4 sicheren Aufträgen pro Tag: Kramstand Tag 1, Level 5 Tag 5, Laden Tag 12, zweiter Laden Tag 23, Kasse an Tag 30 ca. 3.021 €, Level 13, 2 Betriebe.

## 10. Entscheidungen und Abweichungen zu IDEEN.md

- Tag bleibt 24 Stunden Echtzeit; Offline bleibt bei max. 7 Tagen statt 8 Stunden, weil das Spiel tagesbasiert ist. Dafür gibt es offline kein XP, und der Fokus füllt sich auf.
- Aus „Startgeld 60–65 €“ wurde nichts: Start bleibt 300 €, weil ein Kramstand 320 € kostet und die erste Sitzung sonst nur aus Sparen besteht. Der erste Stand ist mit 2 sicheren Aufträgen oder 1 riskanten Erfolg erreichbar.
- Skillpunkte heißen jetzt Werkzeugpunkte; vier Startwerkzeuge ersetzen den Prozentbaum. Alte v1-Spielstände werden übernommen.
- A3 (sichtbarer Umbau mit Projekten), D3 Stadtpuls, D4 Wochenprojekt und D2 Rösterei bleiben für die nächsten Runden.
