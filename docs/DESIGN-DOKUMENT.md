# Ladenreich – Design-Dokument

Stand: Runde 4 (v0.3 mit Rösterei und Umbau-Hinweis). Alle Zahlen stehen in `src/game/data.ts`. Dieses Dokument beschreibt die Regeln und Messwerte.

## 1. Leitlinien

- Kein PvP, kein Pay-to-Win, kein Warte-Simulator, kein Discord-Zwang.
- Drei Säulen (Aufträge, Betrieb, Charakter) greifen ineinander: Aufträge geben Geld und XP, Betriebe geben Geld und XP, Werkzeuge ändern Regeln in beiden.
- Jede neue Funktion muss eine Entscheidung sichtbar verändern. Keine versteckten Formeln.
- Ruhige, sachliche Oberfläche: wenige Farben, klare Schrift, einfache Flächen, viel Weißraum.

## 2. Ressourcen

| Ressource | Start | Regel |
|---|---|---|
| Kasse | 300 € | Geld für Betriebe, Aufmachung, Personal, Umzüge, Rösterei |
| Fokus | 4 / 4 | +1 alle 30 Minuten (auch offline), nicht kaufbar. 1 Auftrag oder 1 eigene Schicht kostet 1 Fokus |
| XP | 0 | nur für abgeschlossene Aktionen, kein Offline-XP |
| Werkzeugpunkte | 0 | 1 pro Levelaufstieg |

Tagesziel: Im Feierabendbericht wählst du eins von zwei Zielen für den nächsten Tag: Umsatz um ca. 5 % über dem Vortag (mind. 60 €) oder 2 erledigte Aufträge. Erreicht: +15 XP.

## 3. Level und Werkzeuge

Levelschwellen (kumulierte XP): 0, 25, 60, 110, 200, 290, 400, 530, 680, 850, 1040, … Danach etwa +40 XP pro Stufe.
- Level 3 (110 XP): Umbau Kramstand → Laden; Level 4 (110 XP)? Nein: Level 4 beginnt bei 110 XP, Level 3 bei 60 XP. Der Umbau zum Laden braucht Level 3 (damit 60 XP), die Rösterei Level 4 (110 XP).
- Level 5 (200 XP): zweiter Betrieb. Level 8 (680 XP): dritter Betrieb.

Vier Startwerkzeuge, je 1 Punkt:

| Zweig | Werkzeug | Wirkung |
|---|---|---|
| Verkauf | Kundenblick | Kundenmix des Standorts und Hauptbremse sichtbar |
| Handwerk | Sauberer Aufbau | Aufmachung und Umbau kosten 15 % weniger |
| Logistik | Lieferfenster | +1 Regalplatz, +10 % Kapazität |
| Finanzen | Kassenblick | Feierabendbericht nennt Verlust in € und bietet einen Ein-Klick-Knopf |

Kein Werkzeug erhöht den Umsatz direkt. Mehr Werkzeuge und Meisterwege sind für Runde 4 geplant.

## 4. Fokus-Auftragsbrett (B1) und Kontaktkarten (B2)

Jeden Tag stehen drei von vier Auftragsarten auf dem Brett (Verkauf, Handwerk, Logistik, Finanzen), rotierend nach Tag. Jeder Auftrag kostet 1 Fokus.

| Weg | Ergebnis | Geld | XP |
|---|---|---|---|
| Sicher | immer | 10 € | 12 |
| Riskant | 60 % Erfolg | 24 € | 18 |
| Riskant | 40 % Fehlschlag | 3 € | 10 |

**Kontaktkarten (B2):** Jeder erfolgreiche Auftrag erhöht den Kontaktstand seiner Art um 1 (sicher zählt immer, riskant nur bei Erfolg). Bei 2 setzt der Stand auf 0 zurück und es gibt eine Karte. Eine Karte wird in einem Betrieb eingesetzt, gilt für genau einen Tagesabschluss und ist danach verbraucht. Pro Betrieb kann nur eine Karte gleichzeitig aktiv sein.

| Karte | Zweig | Wirkung für einen Tag |
|---|---|---|
| Stammkunden-Tipp | Verkauf | +25 % Kundenstrom |
| Bauhilfe | Handwerk | +10 % Anziehung |
| Extra-Lieferung | Logistik | +20 % Kapazität |
| Mietnachlass | Finanzen | −20 % Miete |

## 5. Betrieb, Kundenarten und Stadtpuls (A1, A2, D3)

### 5.1 Nachfrage

```
Besucher = footTraffic * (1 - 0.1 * competition) / (1 + 0.5 * weitere eigene Betriebe) * Eventfaktor
Anziehung (appeal) = 1 + 0.07 * Aufmachung + Service der Belegschaft - 0.05 (unbesetzt) + 0.06 (eigene Schicht) + Rösterei-Bonus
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

Preisfaktor je Kundenart: `clamp(2.1 - (Preis / Referenzpreis) * Sensitivität, 0.2, 1.6)` mit Sensitivität Eilig 1.0, Genießer 0.9, Schnäppchenjäger 1.3. Der wirksame Preisfaktor ist mit `mix * affinität` gewichtet. Bei Events gilt der verschobene Mix.

```
Nachfrage Produkt = Besucher * Anziehung * Produktanteil * Preisfaktor
Verkäufe = Nachfrage * min(1, Kapazität / Summe Nachfrage)
Wareneinsatz = Σ Verkäufe * Einkaufspreis − Rösterei-Ersparnis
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

Drei Regler: Preisniveau 70–130 % (5-%-Schritte, Preise auf 5 Cent gerundet), Umbau-Stufe 0 bis Maximalstufe, eigene Schicht an/aus. Vor dem Übernehmen siehst du Kundenstrom, Zufriedenheit und Gewinn pro Tag inklusive Differenz zum Ist-Zustand.

### 5.4 Startpreise

Tipp-Preis = `Referenzpreis + Einkaufspreis / 2`, gerundet auf 5 Cent. Referenzpreis = `basePrice * priceIndex` des Standorts. Neue Betriebe starten mit Tipp-Preisen.

### 5.5 Stadtpuls (D3)

Ein Event pro Woche. Woche = 7 Tage ab Tag 1. Das Event läuft an Tag 4 der Woche (Tag 4, 11, 18, 25 …) und wechselt wöchentlich:

| Woche | Event | Standorte | Mix-Verschiebung |
|---|---|---|---|
| 1 | Wochenmarkt-Fest | Wochenmarkt, Parkwiese | Eilig +0.10, Schnäppchen +0.10, Genießer −0.20 |
| 2 | Bürofrühstück | Büroviertel, Bahnhofsvorplatz | Eilig +0.20, Genießer −0.10, Schnäppchen −0.10 |
| 3 | Campusfest | Uni-Campus, Altstadtgasse | Eilig +0.05, Schnäppchen +0.15, Genießer −0.20 |
| 4 | Hafenfest | Hafenpromenade, Altstadtgasse | Genießer +0.20, Eilig −0.10, Schnäppchen −0.10 |

An den Event-Standorten: Eventfaktor 1.3 auf den Kundenstrom, verschobener Mix, Summe bleibt 1. Am Event-Tag: jeder Auftrag +6 € und +4 XP. Das Event wird ab Tag 1 der Woche in der Übersicht angekündigt.

## 6. Umbau-Projekte (A3), Personal, Umbau zum Laden, Umzug

Jede Aufmachungsstufe ist ein konkretes Projekt. Jedes Projekt gibt +7 % Anziehung; die Kosten entsprechen den bisherigen Stufen. Das Panel zeigt Gewinn pro Tag vorher → nachher und Payback = Kosten / Gewinnzuwachs (nur wenn der Zuwachs > 0 ist). Ist der Zuwachs ≤ 0 (z. B. Sitzbank am kapazitätsgebremsten Kramstand), steht dort: „Lohnt sich am aktuellen Stand gerade nicht“ mit dem Grund (Betrieb ausgelastet, Unterhalt kostet jeden Tag).

| | Kramstand | Laden |
|---|---|---|
| Eröffnung | 320 € | 1.400 € (ab Level 3) |
| Umbau zum Laden | 1.150 € (mit Handwerk 977,50 €) | – |
| Kapazität | 55 | 110 |
| Regalplätze | 2 (mit Logistik 3) | 4 (mit Logistik 5) |
| Projekte | Kreidetafel 35 €, Sitzbank 60 €, Sonnenschirm 90 € | Kreidetafel 80 €, Sitzbank 130 €, Pflanzenkübel 190 €, Glasaufsatz 260 €, warme Beleuchtung 340 € |
| Personal | max. 1 | max. 3 |
| Umzug | 80 € | 250 € |

Personal: Aushilfe 45 € Einstellung, 22 €/Tag, +16 Kapazität, +5 % Service. Verkäufer:in 100 €, 32 €/Tag, +24, +8 %. Profi 200 €, 46 €/Tag, +34, +12 %.

Aufmachungskosten pro Tag: 3 €/Stufe Kramstand, 6 €/Stufe Laden. 5 XP pro Projekt, 10 XP pro Eröffnung, 20 XP pro Umbau zum Laden.

Umzug: Kosten laut Tabelle, Preise werden am neuen Standort auf den Tipp gesetzt, Standardname wird mit umbenannt. Belegte Standorte und derselbe Standort sind gesperrt.

## 7. Feierabendbericht (A4)

Beim Abschluss: „Gelaufen“ (Gewinn, Umsatz, Aufträge, bediente Kunden, meistverkauftes Produkt, XP, Tagesziel-Ergebnis), „Bremse“ (größter Engpass, mit Kassenblick in Euro und mit Knopf: Aushilfe einstellen, selbst arbeiten, Preise auf Tipp, Umbau) und „Morgen“ (Tagesziel wählen). Genau eine Entscheidung: das Tagesziel. Die Schicht kostet 1 Fokus am Tagesende, erst danach wird abgerechnet. Aktive Kontaktkarten werden nach dem Tagesabschluss entfernt.

XP: 10 pro Betrieb mit Umsatz, 8 pro eigener Schicht, 15 für das Tagesziel, 5 pro Projekt, 10 pro Eröffnung, 20 pro Umbau. Aufträge 10–18 XP (am Event-Tag +4 XP).

Offline: max. 7 Tage, kein XP, niemand arbeitet selbst, Fokus füllt sich auf, Tagesziel wird nicht gewertet, Events laufen normal mit.

## 8. Onboarding

Fünf Schritte: Auftrag erledigen → Kramstand eröffnen → Preis/Aufmachung mit der Live-Vorschau einstellen → ersten Tag abschließen → erstes Werkzeug freischalten. Die Liste lässt sich ausblenden.

## 9. Wochenprojekt (D4)

Ein Stadtauftrag pro Woche, Frist ist Tag 7 der Woche (Tag 7, 14, 21 …). Rotation nach Woche:

| Woche | Projekt | Ware | Bedarf | Auftragswert | Partner kostet | XP selbst / Partner |
|---|---|---|---|---|---|---|
| 1 | Stadtfest am Markt | Gebäck | 40 | 96 € | 52 € | 25 / 10 |
| 2 | Bürowoche | Kaffee | 30 | 130 € | 76 € | 25 / 10 |
| 3 | Schulfest | Limonade | 45 | 140 € | 82 € | 25 / 10 |
| 4 | Stadtlauf | Sandwich | 25 | 150 € | 88 € | 25 / 10 |

Selbst liefern: Einkauf = Menge × Einkaufspreis (Gebäck 42 €, Kaffee 46,50 €, Limonade 56,25 €, Sandwich 63,75 €), Gewinn = Auftragswert − Einkauf (54 €, 83,50 €, 83,75 €, 86,25 €), braucht die Ware in einem Betrieb im Sortiment. Partner: Gewinn = Auftragswert − Partnerkosten (44 €, 54 €, 58 €, 62 €), keine Bedingung. Einmal pro Woche erledigbar.

## 10. Rösterei (D2)

Nebenbetrieb im Betriebe-Tab. Kosten 750 €, ab Level 4. Kein täglicher Unterhalt; die Kosten stecken im Röstpreis pro Tasse. Schließen bringt kein Geld zurück. Regler sind jederzeit ohne Strafe änderbar.

| Regler | Werte |
|---|---|
| Menge | 20, 40 oder 60 Tassen pro Tag |
| Qualität | Einfach 0,65 € (Anziehung +0), Fein 0,80 € (+2 %), Premium 1,15 € (+4 %) |
| Röstung | Hell ×0,95 (+0), Mittel ×1,00 (+1 %), Dunkel ×1,10 (+2 %) |

Röstpreis pro Tasse = Qualitätspreis × Röstfaktor (0,62 € bis 1,27 €). Anziehungsbonus = Qualität + Röstung (0 bis +6 %).

Wirkung: Ein Betrieb nutzt den eigenen Kaffee, wenn er Kaffee im Sortiment hat und die Rösterei Tassen liefert. Tassen pro Betrieb = abgerundet Menge / Anzahl der Betriebe mit Kaffee. Ersparnis = min(verkaufte Kaffee-Tassen, Tassen pro Betrieb) × (1,55 € − Röstpreis). Zusätzlich gilt der Anziehungsbonus für diese Betriebe (mehr Kundenstrom, höhere Zufriedenheit).

## 11. Export und Import

Der Spielstand wird als JSON-Text exportiert. Beim Import werden fehlende Felder ergänzt und alte v1-Stände übernommen. Ungültiger Text wird abgelehnt („Der Text ist kein gültiger Spielstand.“).

## 12. Balance-Messwerte (v0.2, an Tag 1–3 unverändert)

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

Umbau-Payback: 1.150 € / (308,27 − 111,64) ≈ 5,9 Tage. Die 30-Tage-Simulation und die Balance-Tests laufen weiter durch. Rösterei-Beispiel: Kramstand Wochenmarkt spart mit Einfach/Hell bis zu ca. 1,00 € pro verkaufter Kaffeetasse; die 750 € bezahlen sich bei einem gut laufenden Kramstand in etwa zwei bis drei Wochen, beim Laden schneller.

## 13. Entscheidungen und Abweichungen zu IDEEN.md

- Tag bleibt 24 Stunden Echtzeit; Offline bleibt bei max. 7 Tagen statt 8 Stunden, weil das Spiel tagesbasiert ist. Dafür gibt es offline kein XP, und der Fokus füllt sich auf.
- Aus „Startgeld 60–65 €“ wurde nichts: Start bleibt 300 €, weil ein Kramstand 320 € kostet. Der erste Stand ist mit 2 sicheren Aufträgen oder 1 riskanten Erfolg erreichbar.
- Skillpunkte heißen Werkzeugpunkte; vier Startwerkzeuge ersetzen den Prozentbaum.
- A3 als Projekte auf den bestehenden Aufmachungsstufen statt neuer paralleler Deko-Leiste; Vorher/Nachher, Payback und der Hinweis bei fehlendem Zuwachs sind neu.
- B2: Karten gelten einen Tag in einem Betrieb statt dauerhaft; so bleibt die Entscheidung „welcher Betrieb, welcher Tag“ sichtbar.
- D3: Ein Event pro Woche an vorher festgelegten Tagen, angekündigt ab Tag 1.
- D4: „Selbst liefern“ braucht die Ware im Sortiment und Einkauf wird abgezogen; kein Lager in der Demo.
- D2: Rösterei arbeitet mit Tassen statt Kilogramm und ohne Lager. Qualität/Röstung tauschen Ersparnis gegen Anziehung; so bleibt jeder Regler eine Entscheidung.
- Mehr Werkzeuge und Meisterwege, D1 Filialleitung, E1 NPC-Konkurrenz und Lieferketten bleiben für die nächsten Runden.
