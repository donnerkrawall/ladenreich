---
name: Ladenreich
description: Kontoblatt – ein Wirtschaftsspiel auf Papier, Tinte und einem grünen Akzent.
colors:
  ground: "#e6eae3"
  sheet: "#fbfcf8"
  sheet-tint: "#f1f4ee"
  ink: "#17211a"
  ink-soft: "#3c4a3f"
  muted: "#58655a"
  rule: "#c8d0c4"
  rule-control: "#809083"
  rule-strong: "#26332a"
  accent: "#1f5c3f"
  accent-hover: "#174a32"
  accent-tint: "#dde8df"
  on-accent: "#ffffff"
  loss: "#9c3324"
  loss-tint: "#f3e3df"
  warn: "#7a5200"
typography:
  display:
    fontFamily: "Familjen Grotesk, Segoe UI, system-ui, sans-serif"
    fontSize: "48px"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "-0.045em"
  headline:
    fontFamily: "Familjen Grotesk, Segoe UI, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  figure:
    fontFamily: "Familjen Grotesk, Segoe UI, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  body:
    fontFamily: "Familjen Grotesk, Segoe UI, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "Familjen Grotesk, Segoe UI, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0em"
rounded:
  flat: "0px"
  control: "2px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "14px"
  lg: "18px"
  gutter: "28px"
  gutter-mobile: "14px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.control}"
    padding: "7px 14px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
    textColor: "{colors.on-accent}"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "7px 14px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.control}"
    padding: "7px 14px"
  input:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "7px 9px"
  site-tile:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.flat}"
    padding: "14px 16px 12px"
  panel:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.flat}"
    padding: "16px 0 18px"
---

# Design System: Ladenreich

## Overview

**Creative North Star: "Das Kontoblatt"**

Ladenreich sieht aus wie das Kassenbuch eines kleinen Ladenimperiums: ein Blatt Papier auf einem graugrünen Tisch, dünne Zeilen, starke Trennlinien, Zahlen rechtsbündig in gleicher Breite. Grün steht nur dort, wo der Spieler handelt oder etwas gut läuft.

Die Oberfläche hat keine Kartenstapel, keine schwebenden Kacheln, keine Schatten und keine Verläufe. Abschnitte sind Zeilen auf demselben Blatt, getrennt durch Linien. Das wirkt wie eine echte kaufmännische Anwendung und nicht wie eine Vorlage.

**Key Characteristics:**
- Ein Blatt (`#fbfcf8`) auf graugrünem Grund (`#e6eae3`), oben und unten feste Registerleisten.
- Familjen Grotesk für alles, selbst gehostet; Ziffern überall mit gleicher Breite (`tabular-nums`).
- Eckig: 0 px Radius für Flächen, 2 px für Bedienelemente.
- Eine Akzentfarbe `#1f5c3f`; Verlust in Ziegelrot `#9c3324`, Warnung in Ocker `#7a5200`.

## Colors

Ruhige Papier- und Tintentöne; die einzige laute Farbe ist das Grün der Handlungen.

### Primary
- **Ledger Green** (`#1f5c3f`): Primärknöpfe, aktive Reiter, positive Geldbeträge, Links und Fokusrahmen.
- **Ledger Green Deep** (`#174a32`): Hover für Primärknöpfe und Text auf grüner Tönung.
- **Ledger Green Tint** (`#dde8df`): „Nächster Schritt“, aktive Registerzelle, gewählte Ziele, Erfolgsmeldungen.

### Neutral
- **Desk** (`#e6eae3`): Seitenhintergrund außerhalb des Blattes.
- **Sheet** (`#fbfcf8`): Das Blatt, auf dem alles steht; auch Fläche für Eingaben und Knöpfe.
- **Sheet Tint** (`#f1f4ee`): Masthead-Zellen, ruhige Zettel (Kundenstimmen, Arbeitsblock).
- **Ink** (`#17211a`): Haupttext und starke Linien.
- **Ink Soft** (`#3c4a3f`): Fließtext auf dunklem Grund, Geisterknöpfe.
- **Muted** (`#58655a`): Zweitzeilen, Labels, Hinweise (Kontrast ≥ 4,8:1 auf allen Flächen).
- **Rule** (`#c8d0c4`): Dünne Trennlinien zwischen Zeilen und Abschnitten.
- **Rule Strong** (`#26332a`): Kopf- und Fußlinien von Bereichen und Leisten.
- **Rule Control** (`#809083`): Rahmen von Eingaben und sekundären Knöpfen (Kontrast ≥ 3:1).

### Status
- **Loss** (`#9c3324`): Negative Beträge, Fehlschläge, Löschen-Knopf; Fläche `#f3e3df`.
- **Warn** (`#7a5200`): Bremsen, fehlendes Geld, Hinweise.

## Typography

**Display / Body / Label Fonts:** Familjen Grotesk (400–700), selbst gehostet unter `public/fonts/`, Fallback „Segoe UI“, system-ui. Eine Familie für alles; Schwedisch-grotesk mit leicht eigenwilligem a und g, klaren Ziffern und guter Lesbarkeit in kleinen Größen.

### Hierarchy
- **Display** (700, 48 px, 0,95, −0,045 em): Wortmarke auf der Anmeldeseite.
- **Headline** (700, 19 px, 1,2, −0,02 em): Abschnittstitel wie „Übersicht“ oder „Fokus-Auftragsbrett“.
- **Title** (700, 14,5–16 px): Untertitel und Kartenköpfe (Auftrag, Werkzeug, Betrieb).
- **Figure** (700, 26 px, 1,05, −0,03 em, `tnum`): Tag, Kasse, Prognose und andere Leitnumbers.
- **Body** (400, 15 px, 1,5): Fließtext, Zeilen, Tabellen; `font-variant-numeric: tabular-nums` global.
- **Label** (600, 12 px): Feldnamen, Zweitzeilen, Reiter-Zähler. Keine Großschreibung, keine Laufweite.

## Layout

Ein zentriertes Blatt, maximal 1000 px breit, mit 28 px Innenabstand (14 px auf dem Handy) und je einer dünnen Linie links und rechts. Oben klebt die Kopfzeile, unten die feste Registerleiste mit fünf Zellen. Darunter folgen das Masthead (nur auf Zentrale → Start) oder die schmale Standzeile, die Unter-Reiter und die Abschnitte.

Abschnitte (`.panel`) haben keinen Rahmen und keinen Abstand nach außen, nur eine obere Trennlinie und 16 px Innenabstand oben/unten. Zweispaltige Bereiche (`.two-col`) teilen sich mit einer senkrechten Linie; unter 860 px stapeln sie. Kacheln der Zentrale sind ein flaches Register mit 1-px-Rasterlinien (3 Spalten, 2 auf dem Handy, 1 unter 359 px).

## Elevation & Depth

Keine Schatten, keine Unschärfe, keine Überlagerung durch Höhe. Tiefe entsteht nur durch Linien, Flächentönung und den dunklen Schleier hinter Dialogen (`rgba(15, 23, 17, 0.55)`).

## Shapes

Alles eckig. Flächen, Dialoge, Kacheln, Auftragszettel und Zettel haben 0 px Radius; Eingaben, Knöpfe und Schrittzähler 2 px. Starke Kanten nur als obere Linie eines Bogens (Dialog, Anmeldeseite) oder als aktive Registerkante – nie als farbiger Balken an einer Seite. Keine Pillen, keine Sprechblasen.

## Components

**Buttons.** Flach und rechteckig, 36 px hoch (30 px als Mini), 14 px Schrift, 600. Primär: voll grün mit weißer Schrift. Sekundär: Blattfläche mit 1-px-Rahmen in `#809083`, Hover mit dunklerem Rahmen und Tönung. Geist: nur Text, Hover mit Blatt-Tönung. Löschen: Rahmen und Text in Ziegelrot. Deaktiviert: 42 % Deckkraft.

**Registerleisten.** Die untere Leiste hat fünf gleich breite Zellen mit Trennlinien; die aktive Zelle ist grün getönt und hat eine 2-px-grüne Oberkante. Die Unter-Reiter sind Textregister mit grüner Unterkante; waagerechtes Scrollen ohne sichtbare Scrollleiste.

**Masthead (`.stats-strip`).** Fünf Zellen mit 1-px-Rasterlinien auf `#f1f4ee`, oben 2-px-Tintenlinie. Große Zahlen für Tag und Kasse, XP als Balken, Fokus als vier Quadrate. Auf dem Handy zwei Spalten, die XP-Zelle über die volle Breite.

**Kacheln (`.site-tiles`).** Sechs Einträge als flaches Register: Label (12 px, muted), Titel (18 px, 700), Zweitzeile, grüner Link mit Unterstreichung. Hover tönt die ganze Zelle grün.

**Kartenersatz (`.shop-card`, `.job-card`).** Betriebe, Aufträge und Filialen sind Abschnitte mit oberer Linie bzw. Zettel mit 1-px-Rahmen in `#809083`. Kopf links Name und Art, rechts die Prognose als große grüne (oder rote) Zahl. Zeilen und Kennzahlen sind mit dünnen Linien gerastert, Aktionen stehen rechts.

**Formulare.** Eingaben, Auswahlen und Textflächen haben Blattfläche, 1-px-Rahmen `#809083` und 2 px Radius; Fokus mit 2-px-grünem Rahmen. Stepper sind 30 px große quadratische Knöpfe. Schieberegler nutzen `accent-color: #1f5c3f`.

**Dialoge.** Blattfläche, 1-px-Rahmen `#26332a`, 2-px-grüne Oberkante, 0 px Radius, maximal 580 px (Enzyklopädie 740 px). Abschnitte mit oberer Linie. Die Enzyklopädie nutzt Registerkarten wie Aktenreiter.

**Anmeldung (`.auth-sheet`).** Ein Bogen mit zwei Spalten: links die große Wortmarke mit grünem Quadrat, Leitsatz und drei kurzen Fakten; rechts der Kontowechsel und das Formular. Unter 680 px stapeln die Spalten.

## Do's and Don'ts

### Do:
- **Do** Zahlen mit `font-variant-numeric: tabular-nums` und rechtsbündig in Spalten setzen.
- **Do** Grün (`#1f5c3f`) für Handlungen, aktive Reiter und positive Beträge verwenden.
- **Do** Abschnitte mit einer oberen Linie (`#c8d0c4`) trennen und Überschriften 700 setzen.
- **Do** Familjen Grotesk aus `public/fonts/` laden und bei 2 px Radius für Bedienelemente bleiben.
- **Do** auf 390 px ohne waagerechten Überlauf bleiben; zweispaltige Raster unter 860 px stapeln.

### Don't:
- **Do** nicht: Verläufe, Glows, weiche Schatten oder schwebende Karten verwenden.
- **Don't** abgerundete Kartenstapel, Pillen-Badges oder farbige Seitenbalken einbauen.
- **Don't** Emojis oder Unicode-Zeichen als Symbole in Überschriften oder Knöpfen nutzen; Plus/Minus im Menü sind CSS-Striche.
- **Don't** eine zweite Schriftfamilie oder Inter einführen.
- **Don't** Grün flächig als Hintergrund ganzer Bereiche einsetzen; Tönung `#dde8df` genügt.
