# Ladenreich – Design-Dokument

Stand: Runde 4 (v0.3 mit Rösterei, Preisblick, Werkzeugkiste und Umbau-Hinweis). Alle Zahlen stehen in `src/game/data.ts`.

## 1. Leitlinien

- Kein PvP, kein Pay-to-Win, kein Warte-Simulator, kein Discord-Zwang.
- Drei Säulen (Aufträge, Betrieb, Charakter) greifen ineinander: Aufträge geben Geld und XP, Betriebe geben Geld und XP, Werkzeuge ändern Regeln oder Anzeigen.
- Jede neue Funktion muss eine Entscheidung sichtbar verändern. Keine versteckten Formeln.
- Ruhige, sachliche Oberfläche: wenige Farben, klare Schrift, einfache Flächen, viel Weißraum.

## 2. Ressourcen und Tagesziel

| Ressource | Start | Regel |
|---|---|---|
| Kasse | 300 € | Geld für Betriebe, Aufmachung, Personal, Umzüge, Rösterei |
| Fokus | 4 / 4 | +1 alle 30 Minuten (auch offline), nicht kaufbar. 1 Auftrag oder 1 eigene Schicht kostet 1 Fokus |
| XP | 0 | nur für abgeschlossene Aktionen, kein Offline-XP |
| Werkzeugpunkte | 0 | 1 pro Levelaufstieg |

Tagesziel im Feierabendbericht: Umsatz ca. 5 % über dem Vortag (mind. 60 €) oder 2 erledigte Aufträge. Erreicht: +15 XP.

## 3. Level und Werkzeuge

Levelschwellen (kumulierte XP): 0, 25, 60, 110, 200, 290, 400, 530, 680, 850, 1040, … danach etwa +40 XP pro Stufe. Level 3 = 60 XP (Umbau zum Laden ab Level 3), Level 4 = 110 XP (Rösterei), Level 5 (200 XP) = zweiter Betrieb, Level 8 (680 XP) = dritter Betrieb.

| Zweig | Werkzeug | Kosten | Wirkung |
|---|---|---|---|
| Verkauf | Kundenblick | 1 Punkt | Kundenmix des Standorts und Hauptbremse sichtbar |
| Verkauf | Preisblick | 1 Punkt | Marge pro Stück in jeder Preiszeile eines Produkts im Regal |
| Handwerk | Sauberer Aufbau | 1 Punkt | Aufmachung und Umbau kosten 15 % weniger |
| Handwerk | Werkzeugkiste | 1 Punkt | Zusammen mit Sauberer Aufbau kosten Projekte und Umbau zum Laden weitere 10 % weniger (Faktor 0,85 × 0,90 = 0,765; ohne Sauberer Aufbau wirkungslos) |
| Logistik | Lieferfenster | 1 Punkt | +1 Regalplatz, +10 % Kapazität |
| Finanzen | Kassenblick | 1 Punkt | Feierabendbericht nennt Verlust in € und bietet einen Ein-Klick-Knopf |

Kein Werkzeug erhöht den Umsatz direkt. `EXTRA_TOOLS` und `EXTRA_CRAFT_DISCOUNT` in `data.ts`; Freischaltung über `unlockExtraTool()`; Marge pro Stück = `marginFor()` = Preis − Einkaufspreis; `decorUpgradeCost(shop, tools, craftKit)` und `upgradeCostFor()` wenden den Extra-Rabatt an. Beispiele: Projekt 35 € → 29,75 € → 26,78 €; Umbau zum Laden 1.150 € → 977,50 € → 879,75 €. Weitere Werkzeuge (Logistik, Finanzen, drittes je Zweig) und Meisterwege ab Level 4 sind offen.

## 4. Fokus-Auftragsbrett (B1) und Kontaktkarten (B2)

Drei von vier Auftragsarten pro Tag (Verkauf, Handwerk, Logistik, Finanzen), rotierend. Jeder Auftrag kostet 1 Fokus.

| Weg | Ergebnis | Geld | XP |
|---|---|---|---|
| Sicher | immer | 10 € | 12 |
| Riskant | 60 % Erfolg | 24 € | 18 |
| Riskant | 40 % Fehlschlag | 3 € | 10 |

**Kontaktkarten:** Jeder erfolgreiche Auftrag erhöht den Kontaktstand seiner Art um 1 (sicher immer, riskant nur bei Erfolg). Bei 2 gibt es eine Karte, der Stand beginnt neu bei 0. Eine Karte gilt für genau einen Tagesabschluss in einem Betrieb und ist dann verbraucht; pro Betrieb ist nur eine Karte aktiv.

| Karte | Zweig | Wirkung für einen Tag |
|---|---|---|
| Stammkunden-Tipp | Verkauf | +25 % Kundenstrom |
| Bauhilfe | Handwerk | +10 % Anziehung |
| Extra-Lieferung | Logistik | +20 % Kapazität |
| Mietnachlass | Finanzen | −20 % Miete |

## 5. Betrieb, Kundenarten und Stadtpuls (A1, A2, D3)

```
Besucher = footTraffic * (1 - 0.1 * competition) / (1 + 0.5 * weitere eigene Betriebe) * Eventfaktor
Anziehung = 1 + 0.07 * Aufmachung + Service der Belegschaft - 0.05 (unbesetzt) + 0.06 (eigene Schicht) + Rösterei-Bonus
Kapazität = (Basis + Personal * Bonus) * 1.1 (Logistik) * 0.75 (unbesetzt, ohne Schicht) * 1.1 (eigene Schicht)
Nachfrage Produkt = Besucher * Anziehung * Produktanteil * Preisfaktor
Verkäufe = Nachfrage * min(1, Kapazität / Summe Nachfrage)
Wareneinsatz = Σ Verkäufe * Einkaufspreis − Rösterei-Ersparnis
Gewinn = Umsatz - Wareneinsatz - Miete - Löhne - Aufmachungskosten (3 €/Stufe Kramstand, 6 €/Stufe Laden)
```

Standortmix (Summe je Standort = 1):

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

Produkte: Kaffee (Einkauf 1,55 €, Basis 3,80 €, Beliebtheit 1,2), Gebäck (1,05 / 2,80 / 1,0), Sandwich (2,55 / 5,60 / 0,8), Limonade (1,25 / 3,20 / 0,9). Affinitäten: Kaffee 0,9/1,0/0,6; Gebäck 0,6/1,0/0,9; Sandwich 1,0/0,5/0,7; Limonade 0,7/0,8/0,8.

Preisfaktor je Kundenart: `clamp(2.1 - (Preis / Referenzpreis) * Sensitivität, 0.2, 1.6)`, Sensitivität Eilig 1.0, Genießer 0.9, Schnäppchenjäger 1.3, gewichtet mit `mix * affinität`.

Zufriedenheit = `clamp(68 + (Anziehung - 1) * 100 - Anteil verlorener Verkäufe * 45 - max(0, Preisverhältnis - 1.15) * 100 - 8 (unbesetzt), 0, 100)`. Sprechblasen: „Alles weg!“/„Zu langsam!“ bei verlorenen Verkäufen oder unbesetzt, „Zu teuer!“ bei Preisverhältnis > 1.25, „Kein Platz!“ bei Aufmachung 0 und Genießeranteil ≥ 30 %, sonst positive Stimmen.

Tipp-Preis = `Referenzpreis + Einkaufspreis / 2`, gerundet auf 5 Cent. Referenzpreis = `basePrice * priceIndex`.

**Stadtpuls (D3):** Ein Event pro Woche, aktiv an Tag 4 der Woche (Tag 4, 11, 18, 25 …), wechselt wöchentlich.

| Woche | Event | Standorte | Mix-Verschiebung |
|---|---|---|---|
| 1 | Wochenmarkt-Fest | Wochenmarkt, Parkwiese | Eilig +0.10, Schnäppchen +0.10, Genießer −0.20 |
| 2 | Bürofrühstück | Büroviertel, Bahnhofsvorplatz | Eilig +0.20, Genießer −0.10, Schnäppchen −0.10 |
| 3 | Campusfest | Uni-Campus, Altstadtgasse | Eilig +0.05, Schnäppchen +0.15, Genießer −0.20 |
| 4 | Hafenfest | Hafenpromenade, Altstadtgasse | Genießer +0.20, Eilig −0.10, Schnäppchen −0.10 |

Event-Standorte: Kundenstrom × 1.3, verschobener Mix (Summe 1). Am Event-Tag: jeder Auftrag +6 € und +4 XP. Ankündigung ab Tag 1 der Woche in der Übersicht.

## 6. Umbau-Projekte (A3), Personal, Umbau zum Laden, Umzug

Jede Aufmachungsstufe ist ein konkretes Projekt mit +7 % Anziehung. Das Panel zeigt Gewinn pro Tag vorher → nachher und Payback = Kosten / Gewinnzuwachs (nur bei Zuwachs > 0). Bei Zuwachs ≤ 0 (z. B. Sitzbank am kapazitätsgebremsten Kramstand) steht: „Lohnt sich am aktuellen Stand gerade nicht“ mit Grund.

| | Kramstand | Laden |
|---|---|---|
| Eröffnung | 320 € | 1.400 € (ab Level 3) |
| Umbau zum Laden | 1.150 € (mit Handwerk 977,50 €, mit Werkzeugkiste 879,75 €) | – |
| Kapazität | 55 | 110 |
| Regalplätze | 2 (mit Logistik 3) | 4 (mit Logistik 5) |
| Projekte | Kreidetafel 35 €, Sitzbank 60 €, Sonnenschirm 90 € | Kreidetafel 80 €, Sitzbank 130 €, Pflanzenkübel 190 €, Glasaufsatz 260 €, warme Beleuchtung 340 € |
| Personal | max. 1 | max. 3 |
| Umzug | 80 € | 250 € |

Personal: Aushilfe 45 € / 22 € pro Tag / +16 Kapazität / +5 % Service; Verkäufer:in 100 € / 32 € / +24 / +8 %; Profi 200 € / 46 € / +34 / +12 %. XP: 5 pro Projekt, 10 pro Eröffnung, 20 pro Umbau, 10 pro Betrieb mit Umsatz, 8 pro eigener Schicht, 15 fürs Tagesziel, 10–18 pro Auftrag (+4 am Event-Tag).

## 7. Feierabendbericht (A4) und Onboarding

Bericht: „Gelaufen“ (Gewinn, Umsatz, Aufträge, Kunden, meistverkauftes Produkt, XP, Tagesziel), „Bremse“ (größter Engpass, mit Kassenblick in Euro und Knopf: Aushilfe, eigene Schicht, Tipp-Preise, Umbau), „Morgen“ (Tagesziel wählen). Genau eine Entscheidung: das Tagesziel. Schicht kostet 1 Fokus am Tagesende, danach wird abgerechnet; aktive Kontaktkarten werden entfernt. Offline: max. 7 Tage, kein XP, keine eigene Schicht, Fokus füllt sich, Events laufen mit.

Onboarding in fünf Schritten: Auftrag → Kramstand eröffnen → Preis/Aufmachung mit Live-Vorschau einstellen → ersten Tag abschließen → erstes Werkzeug freischalten. Ausblendbar.

## 8. Wochenprojekt (D4)

Ein Stadtauftrag pro Woche, Frist Tag 7 der Woche (Tag 7, 14, 21 …).

| Woche | Projekt | Ware | Bedarf | Auftragswert | Partner kostet | XP selbst / Partner |
|---|---|---|---|---|---|---|
| 1 | Stadtfest am Markt | Gebäck | 40 | 96 € | 52 € | 25 / 10 |
| 2 | Bürowoche | Kaffee | 30 | 130 € | 76 € | 25 / 10 |
| 3 | Schulfest | Limonade | 45 | 140 € | 82 € | 25 / 10 |
| 4 | Stadtlauf | Sandwich | 25 | 150 € | 88 € | 25 / 10 |

Selbst liefern: Einkauf = Menge × Einkaufspreis (42 / 46,50 / 56,25 / 63,75 €), Gewinn = Auftragswert − Einkauf (54 / 83,50 / 83,75 / 86,25 €), braucht die Ware im Sortiment. Partner: Gewinn = Auftragswert − Partnerkosten (44 / 54 / 58 / 62 €). Einmal pro Woche.

## 9. Rösterei (D2)

Nebenbetrieb ab Level 4, 750 €, kein täglicher Unterhalt, Schließen ohne Rückerstattung, Regler jederzeit ohne Strafe änderbar.

| Regler | Werte |
|---|---|
| Menge | 20, 40 oder 60 Tassen pro Tag |
| Qualität | Einfach 0,65 € (+0), Fein 0,80 € (+2 %), Premium 1,15 € (+4 %) |
| Röstung | Hell ×0,95 (+0), Mittel ×1,00 (+1 %), Dunkel ×1,10 (+2 %) |

Röstpreis pro Tasse = Qualitätspreis × Röstfaktor (0,62–1,27 €). Anziehungsbonus = Qualität + Röstung (0–6 %). Ein Betrieb nutzt eigenen Kaffee, wenn er Kaffee im Sortiment hat; Tassen pro Betrieb = abgerundet Menge / Anzahl der Betriebe mit Kaffee. Ersparnis = min(verkaufte Kaffeetassen, Tassen pro Betrieb) × (1,55 € − Röstpreis), dazu der Anziehungsbonus.

## 10. Export und Import

Spielstand als JSON-Text; fehlende Felder werden ergänzt, v1-Stände übernommen, ungültiger Text abgelehnt („Der Text ist kein gültiger Spielstand.“).

## 11. Balance-Messwerte (v0.2, an Tag 1–3 unverändert)

| Situation | Gewinn/Tag |
|---|---|
| Kramstand Wochenmarkt, Tipp-Preise, eigene Schicht | 111,64 € |
| Kramstand Wochenmarkt, Referenzpreise | 77,79 € |
| Kramstand Wochenmarkt, 4 Aufträge, unbesetzt | 71,33 € |
| Kramstand Parkwiese | 88,61 € |
| Kramstand Uni-Campus | 69,59 € |
| Kramstand Einkaufsmeile | −40,61 € |
| Laden Altstadtgasse, eigene Schicht | 308,27 € |
| Laden Altstadtgasse, eine Aushilfe | 282,47 € |
| Laden Altstadtgasse, unbesetzt | 194,67 € |
| Laden Altstadtgasse, Aufmachung 2 | 315,28 € |

Umbau-Payback: ca. 5,9 Tage. Rösterei: 750 € bezahlen sich bei gut laufendem Kramstand in etwa zwei bis drei Wochen, beim Laden schneller. Die 30-Tage-Simulation und alle Balance-Tests laufen durch.

## 12. Entscheidungen und Abweichungen zu IDEEN.md

- Tag bleibt 24 Stunden Echtzeit; Offline max. 7 Tage statt 8 Stunden, kein Offline-XP, Fokus füllt sich auf.
- Start bleibt 300 €; erster Kramstand mit 2 sicheren Aufträgen oder 1 riskanten Erfolg erreichbar.
- Werkzeugpunkte statt Skillpunkte; Startwerkzeuge statt Prozentbaum, kein direkter Umsatzbonus.
- A3: Projekte auf den Aufmachungsstufen statt paralleler Deko-Leiste; Vorher/Nachher, Payback und Hinweis bei fehlendem Zuwachs.
- B2: Karten gelten einen Tag in einem Betrieb.
- D3: Ein Event pro Woche an festen Tagen, angekündigt ab Tag 1.
- D4: „Selbst liefern“ braucht die Ware im Sortiment, Einkauf wird abgezogen; kein Lager in der Demo.
- D2: Tassen statt Kilogramm, kein Lager; Qualität/Röstung tauschen Ersparnis gegen Anziehung.
- Preisblick ist eine reine Anzeige (Marge pro Stück). Werkzeugkiste ist ein zweiter, kleiner Rabatt (10 %) und wirkt nur mit Sauberer Aufbau.
- Offen: weitere Werkzeuge für Logistik und Finanzen, drittes Werkzeug je Zweig, Meisterwege, D1 Filialleitung, E1 NPC-Konkurrenz, Lieferketten.
