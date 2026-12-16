# Ladenreich – Design-Dokument

Stand: 16.12.2026 · Version 0.1 (Prototyp)

## 1. Idee in einem Satz

Ladenreich verbindet die **Ladenoptimierung** eines Capital Rift (Standort, Preis, Sortiment, Aufmachung, Personal) mit der **Spielerwirtschaft** eines Sim Companies und einem **Charaktersystem mit Nebenverdienst** wie in Torn – ohne Krieg, ohne Politik und ohne Pay-to-Win.

Der Kern-Satz für Spieler: **„Ich optimiere meinen Laden, verdiene nebenbei mit Aufträgen und investiere in etwas Größeres.“**

## 2. Was bewusst nicht enthalten ist

| Nicht enthalten | Grund |
|---|---|
| Krieg, Raub, PvP-Überfälle | Erzeugt Frust bei Neuen und Dogpiling; Wirtschaftsdruck über Preise und Standorte reicht. |
| Politik/Allianzen als Pflicht | Ohne Allianz chancenlos zu sein ist die häufigste Kritik an Politics & War. |
| Echtgeld für Fortschritt | Zeit, Skills, Preise, Personal – alles nur durch Spielen. |
| Pflicht zu Discord | Kommunikation und Hilfe sollen im Spiel funktionieren. |
| Echte Weltkarte (noch) | Teuer in Daten und Rechenlast. Erst eine Stadt mit 10 festen Standorten, später erweiterbar. |

## 3. Kern-Loop

```
Aufträge (aktiv, Energie) ──► Startkapital + XP
        │
        ▼
Betrieb eröffnen ──► tägliche Einnahmen (auch offline)
        │
        ▼
Optimieren: Preis · Sortiment · Aufmachung · Personal · eigene Schicht
        │
        ▼
Mehr Gewinn ──► größerer Betrieb / zweiter Betrieb / Skills
```

Alles hängt zusammen:
- **Aufträge** sind Starthilfe und Überbrückung. Sie skalieren mit Skills und sind aktiv.
- **Betriebe** sind das passive Einkommen. Sie laufen weiter, wenn der Spieler weg ist.
- **Skills** verstärken beide Wege leicht (10–25 %), schalten aber nichts hart frei, was ohne sie unspielbar wäre.
- **Investitionen** (Umbau, Deko, Personal, zweiter Betrieb) machen das Geld wieder knapp und geben dem nächsten Tag ein Ziel.

## 4. Zeitsystem

- Ein **Spieltag** entspricht 24 Stunden Echtzeit. Der Spieler kann Tage aber auch manuell abschließen („Tag abschließen“), z. B. für eine schnelle Demo.
- **Energie:** 6 Punkte pro Tag, füllt sich zu Beginn jedes Tages auf. Aufträge kosten 1–2 Punkte, eine eigene Schicht im Betrieb 1 Punkt.
- **Offline:** Beim Zurückkommen werden `floor((jetzt − lastSimAt) / 24 h)` Tage nachsimuliert, höchstens **7**. In dieser Zeit arbeitet der Spieler nicht selbst in den Läden. Ein Betrieb ohne Personal läuft dann mit 75 % Kapazität und ohne Servicebonus.
- Nach 14 Tagen werden nur die letzten Tagesberichte behalten.

## 5. Wirtschaft und Formeln

Alle Zahlen stehen zentral in [`src/game/data.ts`](../src/game/data.ts).

### 5.1 Produkte

| Produkt | Einkauf | Referenzpreis | Beliebtheit | Gewinn am Tipp-Preis |
|---|---|---|---|---|
| ☕ Kaffee | 1,55 € | 3,80 € | 1,2 | 2,65 € |
| 🥐 Gebäck | 1,05 € | 2,80 € | 1,0 | 2,00 € |
| 🥪 Sandwich | 2,55 € | 5,60 € | 0,8 | 3,75 € |
| 🍋 Limonade | 1,25 € | 3,20 € | 0,9 | 2,25 € |

- Jeder Kunde kauft **ein** Stück.
- Der Anteil eines Produkts an der Nachfrage entspricht seiner Beliebtheit geteilt durch die Summe der Beliebtheiten im Sortiment.
- Der **Referenzpreis** am Standort ist `basePrice × priceIndex`.
- **Tipp-Preis** (Gewinnmaximum bei freier Nachfrage): `Referenzpreis + Einkaufspreis / 2`, gerundet auf 5 Cent. Herleitung: Gewinn pro Kunde = `(2 − p/ref) × (p − c)`; Ableitung null setzen ergibt `p = ref + c/2`.

### 5.2 Standorte

| Standort | Laufkundschaft | Miete/Tag | Preisniveau | NPC-Konkurrenz |
|---|---|---|---|---|
| Wochenmarkt | 72 | 25 € | 90 % | 0,2 |
| Gewerbehof | 60 | 30 € | 85 % | 0,2 |
| Wohnviertel Süd | 96 | 45 € | 100 % | 0,4 |
| Parkwiese | 110 | 55 € | 90 % | 0,3 |
| Uni-Campus | 150 | 85 € | 95 % | 0,8 |
| Altstadtgasse | 130 | 95 € | 115 % | 0,9 |
| Büroviertel | 160 | 125 € | 125 % | 0,9 |
| Hafenpromenade | 195 | 160 € | 105 % | 1,0 |
| Bahnhofsvorplatz | 180 | 150 € | 110 % | 1,2 |
| Einkaufsmeile | 240 | 225 € | 110 % | 1,5 |

- **Wirksame Besucher:** `footTraffic × (1 − 0,1 × Konkurrenz) ÷ (1 + 0,5 × weitere eigene Betriebe am Standort)`. In der Einzelspieler-Demo gibt es keine weiteren Spieler; die Formel ist für den späteren Spielermarkt vorbereitet.
- Pro Standort darf der Spieler nur einen Betrieb haben.
- Beobachtung: Ein Kramstand lohnt sich nur an günstigen Lagen (Wochenmarkt, Gewerbehof, Wohnviertel, Parkwiese). Ein Laden braucht Laufkundschaft, damit sich seine Kapazität füllt. Die Standortwahl ist damit eine echte Entscheidung mit unterschiedlichen Antworten je Betriebsgröße.

### 5.3 Betriebstypen

| | 🛒 Kramstand | 🏪 Laden |
|---|---|---|
| Einrichtung | 320 € | 1.400 € |
| Umbau Kramstand → Laden | 1.150 € | – |
| Nötiges Level | 1 | 3 |
| Basis-Kapazität | 55 | 110 |
| Regalplätze | 2 | 4 |
| Max. Deko-Stufe | 3 | 5 |
| Max. Personal | 1 | 3 |
| Deko-Kosten je Stufe | 35 / 60 / 90 € | 80 / 130 / 190 / 260 / 340 € |
| Deko-Unterhalt je Stufe | 3 €/Tag | 6 €/Tag |
| Start-Sortiment | Kaffee, Gebäck | alle vier Produkte |

Erlaubte Betriebe: 1 (Level 1–4), 2 (Level 5–7), 3 (ab Level 8).

### 5.4 Nachfrage und Kapazität

```
Appeal   = 1 + 0,07 × Deko + 0,06 × Verkauf
           + Σ Servicebonus Personal
           + 0,06 (wenn der Spieler selbst arbeitet)
           − 0,05 (wenn weder Personal noch Spieler da sind)

Nachfrage Produkt i = Besucher × (Beliebtheit_i / Σ Beliebtheiten)
                      × Appeal × Preisfaktor_i

Preisfaktor_i = clamp(2 − Preis_i / Referenzpreis_i, 0,2 .. 1,6)

Kapazität = round( Basis × (1 + 0,10 × Logistik)
            + Σ Kapazitätsbonus Personal
            ) ; × 0,75 ohne Personal und ohne Spieler ; × 1,10 bei eigener Schicht

Verkaufte Stück = Nachfrage × min(1, Kapazität / Gesamt-Nachfrage)
Umsatz = Σ verkaufte Stück × Preis
Wareneinsatz = Σ verkaufte Stück × Einkauf × (1 − 0,08 × Handwerk)
Fixkosten = (Miete + Löhne + Deko-Unterhalt) × (1 − 0,06 × Finanzen)
Gewinn = Umsatz − Wareneinsatz − Fixkosten
```

- Bei Bedarf über Kapazität erscheinen **verlorene Verkäufe**. Sie sind der Hinweis, in Personal, Logistik oder Ausbau zu investieren – oder den Preis zu erhöhen.
- Zu hohe Preise senken die Nachfrage überproportional: Bei doppeltem Referenzpreis ist der Preisfaktor 0.
- Ist die Nachfrage deutlich kleiner als die Kapazität, zeigt die App einen Hinweis (z. B. zu schwacher Standort für einen Laden).

### 5.5 Personal

| Stufe | Einstellung | Lohn/Tag | Kapazität | Service |
|---|---|---|---|---|
| Aushilfe | 45 € | 22 € | +16 | +5 % |
| Verkäufer:in | 100 € | 32 € | +24 | +8 % |
| Profi | 200 € | 46 € | +34 | +12 % |

Personal läuft jeden Tag automatisch und ohne Energie. Entlassen ist kostenlos, die Einstellung wird nicht erstattet.

### 5.6 Deine Schicht

- Kostet **1 Energie** pro Tag und Betrieb.
- Wirkung: **+6 % Appeal** und **+10 % Kapazität**.
- Ohne Schicht und ohne Personal: 75 % Kapazität und −6 % Appeal (in der Formel −0,05 zusätzlich zum fehlenden Schichtbonus).
- Vergleich bei einem gut laufenden Laden (Altstadtgasse, 4 Produkte, Tipp-Preise): Der Chef selbst erwirtschaftet **271,58 €** Gewinn. Mit einer Aushilfe für 22 €/Tag und ohne Chef sind es **246,12 €**, mit zusätzlich einer Deko-Stufe **264,33 €**. Die Schicht ist also stark, aber die Energie lässt sich ebenso in Aufträge stecken – es bleibt eine Abwägung.

### 5.7 Skills

| Skill | Wirkung pro Stufe | Stufe 3 gesamt |
|---|---|---|
| 🗣️ Verkauf | +6 % Appeal (Nachfrage) | +18 % Nachfrage |
| 🥣 Handwerk | −8 % Einkaufskosten | −24 % Wareneinsatz |
| 📦 Logistik | +10 % Kapazität | +30 % Kapazität, ab Stufe 2 ein Extra-Regalplatz |
| 🧾 Finanzen | −6 % Fixkosten | −18 % Miete, Löhne, Deko |

- Maximal Stufe 3 pro Skill, maximal 12 Skillpunkte insgesamt.
- 1 Skillpunkt pro Levelaufstieg. **Keine Skillpunkte gegen Geld.**
- Skills sind Vorteile, keine Pflicht: Ohne sie läuft jeder Betrieb genauso, nur mit etwas weniger Gewinn.

### 5.8 Level

Kumulierte XP-Schwellen: 0 (L1), 90 (L2), 230 (L3), 420 (L4), 660 (L5), 950 (L6), 1.300 (L7), 1.700 (L8), 2.200 (L9), 2.800 (L10), 3.500 (L11), 4.300 (L12), 5.200 (L13), 6.200 (L14), 7.300 (L15) … danach +2.000 XP plus 250 XP je weiteres Level.

XP-Quellen:
- Auftrag: 10–24 XP (siehe 5.9)
- Betrieb mit mindestens einem Verkauf pro Tag: **+10 XP**
- Eigene Schicht: **+8 XP**

### 5.9 Aufträge (Freelancing)

| Auftrag | Energie | Bezahlung | XP | Voraussetzung | Skill-Bonus |
|---|---|---|---|---|---|
| 🧹 Aushilfe im Café | 1 | 11 € | 10 | – | – |
| 🚲 Kurierfahrt | 2 | 24 € | 22 | Level 2 | +10 %/Stufe Logistik |
| 🥖 Bäckerei-Auftrag | 2 | 24 € | 22 | Handwerk 1 | +10 %/Stufe Handwerk |
| 📣 Verkaufsaktion | 2 | 24 € | 22 | Verkauf 1 | +10 %/Stufe Verkauf |
| 🧮 Buchhaltung | 2 | 24 € | 24 | Finanzen 1 | +10 %/Stufe Finanzen |

- Maximales Einkommen ohne Betrieb: 6 × 11 € = **66 €/Tag** (6 Energie).
- Mit allen Skills auf Stufe 3: höchstens **93 €/Tag** (3 × 31 € bzw. Kombinationen).
- Jeder Auftrag zahlt ungefähr gleich viel pro Energie (11–15,50 €), damit kein Auftrag allein dominiert.

### 5.10 Speichern

- Spielstand unter `localStorage['ladenreich-save-v1']`, Version 1.
- Beim Laden werden fehlende Felder ergänzt und kaputte Spielstände ignoriert (Neustart).
- „Neu starten“ löscht den Spielstand nach Rückfrage.

## 6. Balance-Ziele und Messwerte

Die Balance ist automatisch getestet (`src/game/balance.test.ts`). Die wichtigsten Ziele:

| Regel | Zielwert | Messung (Engine-Tests) |
|---|---|---|
| Freelancing schlägt keinen gut geführten Laden | max. 66 €/Tag ohne Skills, max. 93 €/Tag mit allen Skills | Aushilfe-Serie 66 €; mit allen Skills ≤ 93 €; optimierter Kramstand 112,15 € |
| Preis-Optimierung wirkt deutlich | ≥ 25 € Unterschied pro Tag | Wochenmarkt, Kramstand: naiv 77,98 €, mit Tipp-Preisen 112,15 € (+44 %) |
| Kramstand → Laden lohnt sich | Laden mind. 1,5 × Kramstand | Laden Altstadtgasse 271,58 € vs. Kramstand Wochenmarkt 112,15 € |
| Umbau zahlt sich schnell aus | < 12 Tage | Uni-Campus: Kramstand 69,23 € → Laden 236,52 € (+167,29 €/Tag); Umbau für 1.150 € bezahlt sich in ca. 6,9 Tagen |
| Personal lohnt sich bei Volllast | jede Aushilfe steigert Gewinn | Einkaufsmeile mit 0→3 Aushilfen: Gewinn steigt schrittweise (z. B. 3 Aushilfen: 239,88 € bei 158/158 verkauften Einheiten von 191 Nachfrage) |
| Deko lohnt sich nur bei freier Nachfrage | Gewinn steigt bis zur Sättigung | Gewerbehof-Test: Stufe 1–3 steigern Gewinn; danach begrenzt die Kapazität |
| Jeder Skill wirkt | Nachfrage/Kosten/Kapazität/Fixkosten ändern sich | Einzeltests je Skill |
| Kein Standort ist eine Falle | mit richtiger Betriebsgröße Gewinn > 0 | Test über alle 10 Standorte |
| Verluste sind überbrückbar | Kasse darf leicht negativ werden | Freelancing bringt immer 11 €/Energie |

### 6.1 Vergleichsbeispiele (aus der Engine gerechnet)

**Kramstand am Wochenmarkt, Chef arbeitet (1 Energie):**

| Variante | Preis Kaffee / Gebäck | Verkäufe | Nachfrage | Kapazität | Gewinn/Tag |
|---|---|---|---|---|---|
| Naiv (Referenzpreis) | 3,42 € / 2,52 € | 61 | 74,8 | 61 | **77,98 €** |
| Tipp-Preise | 4,20 € / 3,05 € | 58,3 | 58,3 | 61 | **112,15 €** |

**Laden an der Altstadtgasse, 4 Produkte, Tipp-Preise:**

| Variante | Verkäufe | Nachfrage | Kapazität | Gewinn/Tag |
|---|---|---|---|---|
| Chef arbeitet | 103,3 | 103,3 | 121 | **271,58 €** |
| Aushilfe, Chef arbeitet nicht | 102,3 | 102,3 | 126 | **246,12 €** |
| Aushilfe + 1 Deko-Stufe | 109,2 | 109,2 | 126 | **264,33 €** |

**Laden an der Einkaufsmeile, 4 Produkte, Tipp-Preise, 3 Aushilfen, ohne Chef:** 158 von 158 möglichen Einheiten verkauft (191 Nachfrage) → **239,88 €/Tag**. Hohe Miete (225 €) frisst viel, aber Kapazität kann mit Personal wachsen.

**Umbau am Uni-Campus (Chef arbeitet):** Kramstand mit 2 Produkten verkauft 61 Einheiten (Kapazität voll, Nachfrage 115) → **69,23 €/Tag**. Nach dem Umbau zum Laden mit 4 Produkten sind es 114,8 Verkäufe → **236,52 €/Tag**. Der Umbau kostet 1.150 € und bezahlt sich in rund 7 Tagen.

### 6.2 30-Tage-Simulation

Getestet mit einem einfachen, sinnvollen Spieler (Aufträge mit Reserve für die eigene Schicht, Startpreise = Tipp-Preise, Umbau sobald möglich, Personal und Deko nur wenn die Prognose steigt, zweiter Laden ab Level 5):

| Tag | Kasse | Tagesgewinn | Aufträge | Level | Betriebe |
|---|---|---|---|---|---|
| 1 | 117 € | 71 € | 66 € | 1 | 1 |
| 3 | 429 € | 115 € | 59 € | 2 | 1 |
| 7 | 1.127 € | 115 € | 59 € | 4 | 1 |
| 14 | 429 € | 146 € | 59 € | 6 | 1 (nach Investitionen) |
| 30 | 5.797 € | 815 € | 35 € | 9 | 3 |

Meilensteine: erster Kramstand **Tag 1**, erster Laden **Tag 9**, Level 5 **Tag 10**, zweiter Betrieb **Tag 21**, dritter Betrieb bis Tag 30.

**Lesart:** Am Anfang trägt Freelancing den Großteil des Einkommens. Ab dem Laden dreht sich das Verhältnis. Der Sprung kommt nicht durch einen einzigen Trick, sondern durch mehrere kleine, sichtbare Verbesserungen. Die Sim ist bewusst nicht „optimal gespielt“; ein Spieler, der früher Personal einstellt und den Standort wechselt, kommt schneller voran.

## 7. Entscheidungen und Begründungen

| Entscheidung | Begründung | Verworfene Alternative |
|---|---|---|
| Preise als absoluter Euro-Betrag pro Produkt | Spieler verstehen „4,20 €“ sofort; Tipp-Knopf zeigt die Optimierung | Reiner Preisfaktor (%); zu abstrakt |
| Ein Kunde = ein Stück | Einfach zu erklären und zu balancieren | Warenkörbe mit mehreren Produkten; zu schwer zu verstehen |
| Eigene Schicht kostet Energie | Verbindet Freelancing und Laden zu einer echten Abwägung | Schicht kostenlos; dann wäre Personal nur Nachteil |
| Personal senkt keine Fixkosten, sondern erhöht Kapazität und Service | Einfach messbar; Personal ist eine Investition in Wachstum | Personal als reiner Kostenblock |
| Offline mit 75 % Kapazität ohne Personal | Bestraft Zurückkommen nicht hart, belohnt aber Personal | Offline = 0 %; zu frustrierend |
| Planner-Berechnungen in der Engine (`previewShopToday`) | Anzeige und Test nutzen dieselbe Formel | Formeln in der UI duplizieren |
| Standort ohne echte Karte im MVP | Schneller spielbarer Prototyp; Karte kann später als „Stadtteile“ kommen | OpenStreetMap sofort; zu viel Aufwand, Rechte, Last |

## 8. Offene Punkte (siehe Roadmap)

- **Lieferketten:** eigene Vorproduktion (Rösterei, Bäckerei) und Lagerhaltung mit Einkaufsvorteilen.
- **Spielermarkt:** echte Preise zwischen Spielern (braucht Backend).
- **Events und Nachfrageschwankungen:** Feiertage, Wetter, Uni-Ferien.
- **Personal-Ausbildung:** Mitarbeiter leveln und übernehmen Aufgaben (Einkauf, Preisgestaltung).
- **Filialleiter:** automatisiert Aufgaben gegen Gehalt, damit der Spieler wirklich „nebenbei“ verdient.
- **Lange Reise:** Aufholmechanik für Spieler, die später einsteigen (Vorbild: Saison-Startplätze, keine unendliche Machtspirale).

## 9. Technische Übersicht

- **Stack:** React 19, TypeScript, Vite 8, Vitest 5. Kein Backend, kein Router.
- **Reine Spiellogik:** `src/game/engine.ts` enthält alle Regeln als pure Funktionen. `App.tsx` hält nur den Zustand und ruft Aktionen auf.
- **Fehlerbehandlung:** Aktionen werfen `Error` mit deutscher Meldung; die Oberfläche fängt sie in `act()` und zeigt sie als Hinweis (Toast) an.
- **Tests:** 61 Tests in 3 Dateien (Engine, Balance, Oberflächen-Durchlauf mit jsdom).
- **Voraussetzung für Erweiterungen:** Neue Zahlen kommen in `data.ts`, neue Regeln in `engine.ts`, dazu Tests in `engine.test.ts` und ggf. `balance.test.ts`.
