# Ladenreich

Browser-Wirtschaftssimulation als MMO: Ein Server mit PostgreSQL-Datenbank hält die Welt, der Browser ist nur die Anzeige und schickt Aktionen an den Server. Mehrere Spieler teilen sich eine Wirtschaft – aktuell fünf Bots, später echte Spieler. Handel zwischen Spielern ist das „PvP“ (wirtschaftlicher Wettbewerb, kein Kampf).

**Stand:** v0.7 – MMO-Grundlage mit Server, Datenbank, 5 Bots, Spielermarkt, Admin-Steuerung, Zentrale mit HQ, Ladenstraße, Lager und Appartement sowie Navigation mit fünf Haupt-Tabs unten. Neu in Runde 12: **Filialleitung** für den zweiten und dritten Betrieb (Geschäfte → Filialen), **NPC-Läden als Stadtleben** mit Admin-Vorlage (Markt → Admin) und **Spieler-Auftragsbörse** (Markt → Auftragsbörse). Die Einzelspieler-Spielregeln (Betriebe, Aufträge, Umbau, Rösterei, Werkzeuge) bleiben vollständig erhalten.

## Schnellstart lokal (Windows, macOS, Linux)

Voraussetzungen: Node.js 22 oder neuer und npm. Eine Datenbank-Installation ist **nicht** nötig: lokal läuft PostgreSQL eingebettet über PGlite (WASM) im Ordner `.data/pglite`.

```bash
npm install          # Abhängigkeiten installieren
npm run db:migrate   # Datenbank anlegen und Migrationen anwenden (passiert beim Serverstart auch automatisch)

# Admin-Zugang setzen (Pflicht, bevor der Server startet). Beispielwerte durch eigene ersetzen:
export ADMIN_USER=admin
export ADMIN_PASSWORD="ein-langes-eigenes-passwort"

npm run dev          # startet Server (Port 8787) und App (Port 3000) zusammen
```

Unter Windows (PowerShell) stattdessen:

```powershell
$env:ADMIN_USER="admin"
$env:ADMIN_PASSWORD="ein-langes-eigenes-passwort"
npm run dev
```

Der Server startet nur, wenn `ADMIN_USER` und `ADMIN_PASSWORD` gesetzt sind. Fehlen sie, bricht er mit der Meldung „ADMIN_USER und ADMIN_PASSWORD müssen gesetzt sein, bevor der Server startet.“ ab. Es gibt kein fest eingebautes Standardpasswort; für jeden Start dieselben Werte in der Umgebung setzen (z. B. in der Shell, in einer `.env`-Datei deines Startskripts oder in den Umgebungsvariablen des Hosters).

Dann im Browser öffnen: **http://localhost:3000**. Beim ersten Start legst du mit Name und Passwort ein Konto auf dem Server an. Mit „Anmelden“ kommst du von jedem Browser aus wieder an dein Konto. Fünf Bots spielen von Anfang an mit.

Getrennt starten geht auch:

```bash
ADMIN_USER=admin ADMIN_PASSWORD="ein-langes-eigenes-passwort" npm run server       # nur API + Bots (http://localhost:8787)
npm run dev:web      # nur Vite-Oberfläche (http://localhost:3000, /api wird an 8787 weitergeleitet)
# oder Produktionsmodus in einem Prozess:
npm run build && ADMIN_USER=admin ADMIN_PASSWORD="ein-langes-eigenes-passwort" npm start   # Server liefert die gebaute App auf http://localhost:8787 aus
```

Der Spielstand liegt in der Datenbank (`.data/pglite`) und bleibt nach einem Server-Neustart erhalten. `.data/` ist in `.gitignore` und gehört nicht ins Repo.

### Testen

```bash
npm test             # 140 Tests, u. a. echte Datenbank, echte HTTP-Aufrufe, Bots über mehrere Tage, Neustart-Test
npm run typecheck    # Typprüfung (Oberfläche + Server)
npm run build        # Typprüfung und Produktions-Build
```

Die Server- und Oberflächentests starten jeweils eine frische PGlite-Datenbank im Speicher, wenden die Migrationen an, starten einen echten HTTP-Server und spielen über `fetch` mehrere Tage mit Bots und Markthandel durch. Der Neustart-Test nutzt eine Datei-Datenbank in einem Temp-Ordner, schließt Server und Datenbank und öffnet sie neu.

### Auf eine gehostete Datenbank wechseln (z. B. Supabase/Postgres)

```bash
ADMIN_USER=admin ADMIN_PASSWORD="ein-langes-eigenes-passwort" DATABASE_URL="postgresql://user:pass@host:5432/dbname" npm run db:migrate
ADMIN_USER=admin ADMIN_PASSWORD="ein-langes-eigenes-passwort" DATABASE_URL="postgresql://user:pass@host:5432/dbname" npm run server
```

Der Code ist identisch: `server/db/db.ts` wählt anhand von `DATABASE_URL` den Treiber `pg` (Postgres) statt PGlite. Alle Abfragen sind Standard-SQL, die Migrationen in `server/db/migrations/*.sql` laufen auf beiden gleich. Umgebungsvariablen:

| Variable | Pflicht | Standard | Zweck |
|---|---|---|---|
| `ADMIN_USER` | ja | – | Admin-Name für die Anmeldung im Markt-Bereich (Unter-Tab Admin) und `POST /api/admin/login` |
| `ADMIN_PASSWORD` | ja | – | Admin-Passwort; der Server startet nicht ohne diese beiden Werte |
| `ADMIN_KEY` | nein | `ladenreich-admin` | technischer Schlüssel für die Admin-API (Header `x-admin-key`); im eigenen Betrieb setzen |
| `DATABASE_URL` | nein | – | Postgres-Verbindung; ohne Angabe lokale PGlite |
| `PGDATA` | nein | `.data/pglite` | Ordner der lokalen PGlite-Datenbank |
| `PORT` | nein | `8787` | Server-Port |
| `BOT_TICK_MS` | nein | `5000` | Abstand der Bot-Ticks in Millisekunden |
| `HOST` | nein | `0.0.0.0` | Adresse, auf der der Server lauscht |

## Wie das MMO aufgebaut ist

```
Browser (React, src/)
   │  fetch /api/...  (nur Anzeige + benannte Aktionen, keine Spiellogik)
   ▼
Server (Node, server/)
   ├─ app.ts            HTTP-Routen für Spieler, Markt, Admin, Welt
   ├─ bots.ts           Bot-KI und Admin-Aktionen auf Bots
   ├─ marketService.ts  atomarer Markthandel (Transaktionen)
   ├─ world.ts          Welt-Snapshot für die Anzeige
   └─ db/
        ├─ db.ts        Db-Schnittstelle + Treiber PGlite / pg
        ├─ migrate.ts   Migrationen aus migrations/*.sql
        ├─ repos.ts     Datenzugriff (nur SQL, keine Spiellogik)
        └─ migrations/001_init.sql, 002_player_password.sql, 003_orders_npcs.sql
   ▼
PostgreSQL (lokal PGlite, gehostet z. B. Supabase)
```

Die Spiellogik bleibt in `src/game/` (reine Funktionen, von Server und Tests genutzt). Der Browser rechnet nichts mehr am Spielstand: Er schickt Aktionen wie `doJob`, `setPrice`, `openShop`, `endDay` an `POST /api/player/action`, der Server führt sie mit der Engine aus und speichert das Ergebnis.

### Datenbankschema (Migrationen `001_init.sql`, `002_player_password.sql`, `003_orders_npcs.sql`)

| Tabelle | Inhalt |
|---|---|
| `players` | ein Spieler oder Bot: Name, `is_bot`, Sitzungstoken, `password_hash` (scrypt mit Salt, nur für Menschen), gespiegelte Spalten `cash`, `day`, `level`, kompletter `state` (JSONB), `stock` (JSONB-Handelslager) |
| `bot_configs` | Bot-Steuerung: `enabled`, `behavior` (JSONB: Preisverhalten, Handelsfreude, Arbeitsfleiß), `last_produced_day` |
| `market_listings` | Angebote auf dem Spielermarkt (Verkäufer, Produkt, Menge, Stückpreis) |
| `market_trades` | jeder Marktkauf mit Käufer, Verkäufer, Menge, Preis, Summe, Welt-Tag |
| `order_board` | E2: feste Aufträge der Spieler (Einsteller, Produkt, Menge, Lohn, Frist in Welt-Tagen, Status `open`/`delivered`/`expired`) |
| `order_deliveries` | E2: jede Lieferung mit Lieferant, Lohn und Welt-Tag |
| `action_log` | Protokoll aller Spieler-, Bot- und Admin-Aktionen |
| `world_state` | Weltuhr (`clock_offset_ms` für Simulations-Tage), Tick-Zähler und `npc_config` (JSONB, E1-Vorlage der NPC-Läden) |
| `schema_migrations` | angewendete Migrationen |

### Navigation und Zentrale (Homepage)

Unten stehen fünf feste Haupt-Tabs: **Zentrale**, **Geschäfte**, **Personal**, **Freelancer** und **Markt**. Darüber stehen die Unter-Tabs des gewählten Bereichs:

| Haupt-Tab | Unter-Tabs |
|---|---|
| Zentrale | Start, HQ, Ladenstraße, Lager |
| Geschäfte | Verkauf, Produktion, Filialen |
| Personal | Personal & Stats, Appartements, Werkzeuge |
| Freelancer | Aufträge, Firmenarbeit |
| Markt | Weltmarkt, Auftragsbörse, Spieler, Admin |

Über den Knopf **„Menü“** im Header klappt eine Liste aller Kategorien aus; ein Klick auf eine Kategorie zeigt ihre Unterkategorien. Die **Zentrale** ist die erste Ansicht nach dem Anmelden und zeigt klickbare Kacheln:

- **Figur (du selbst):** öffnet die Freelancer-Seite mit Aufträgen und Firmenarbeit.
- **Appartement:** öffnet **Personal & Stats** mit Fähigkeiten, Training und Personal; im Unter-Tab **Appartements** kaufst du größere Appartements (Stufen 1–3).
- **HQ:** öffnet die **Übersicht** mit Stadtpuls, Wochenprojekt, letzter Abrechnung, Fortschritt und der Aktion **„Im Unternehmen arbeiten“** (1 Fokus, +4 XP, Training Verkauf/Logistik; braucht einen eigenen Betrieb).
- **Geschäfte:** öffnet **Verkauf** (eigene Betriebe, Preise, neuer Betrieb) und **Produktion** (Rösterei).
- **Lager:** öffnet das Handelslager mit Menge und Einkaufswert.
- **Weltmarkt:** öffnet den **Markt** mit Weltmarkt, Spielerliste und Admin-Steuerung.

**Fähigkeiten** (Verkauf, Handwerk, Logistik, Finanzen; je 1 bis 10), Trainingsfortschritt, Appartement-Personal und Ausbau wirken wie in Runde 9 beschrieben.

**Fähigkeiten** verbessern die Regeln im Betrieb (je Punkt über 1 um 2 %):

| Fähigkeit | Wirkung |
|---|---|
| Verkauf | +2 % Nachfrage und Zufriedenheit in deinen Betrieben |
| Handwerk | Aufmachung und Umbauten kosten 2 % weniger |
| Logistik | +2 % Kapazität in deinen Betrieben |
| Finanzen | Miete, Löhne und Unterhalt kosten 2 % weniger |

**Training:** 6 Trainingspunkte ergeben den nächsten Fähigkeitspunkt. Eigene Firmenarbeit gibt Verkauf und Logistik je +2. **Personal im Appartement** trainiert jeden Tag nach dem Tagesabschluss: Aushilfe (+1/Tag, 50 € Einstellung, 12 € Lohn), Trainer:in (+2/Tag, 140 €, 26 €), Profi-Coach (+3/Tag, 320 €, 44 €). Der Lohn wird beim Tagesabschluss von der Kasse abgezogen. Das Appartement hat auf Stufe 1 zwei Plätze und lässt sich für 400 € und 900 € auf drei Stufen mit bis zu vier Plätzen ausbauen. Fähigkeiten, Training, Appartement und Schichten liegen im Spielstand auf dem Server (JSONB in `players.state`) und überstehen Neustarts und alte Spielstände.

### Bots

Fünf Bots starten wie ein Mensch mit 300 €, Level 1 und nutzen dieselben Engine-Funktionen: Aufträge erledigen, Kramstand eröffnen, Preise setzen (Tipp-Preis mal Verhalten, Konkurrenz am Standort knapp unterbieten), Personal/Aufmachung kaufen, zum Laden ausbauen, jeden Spieltag eine Charge Handelsware produzieren und auf den Markt stellen, günstige Angebote anderer Spieler kaufen. Der Server lässt sie alle 5 Sekunden einen Tick laufen; zusätzlich nach Admin-Aktionen und beim Vorspulen.

**Admin-UI** (Markt → Unter-Tab Admin, Abschnitt „Admin: Bots steuern“): Anmeldung mit dem beim Start gesetzten `ADMIN_USER` und `ADMIN_PASSWORD`. Die Anmeldung läuft über `POST /api/admin/login` und liefert für die weitere Steuerung ein Admin-Token. **Admin-API**: Header `x-admin-key` (Env `ADMIN_KEY`, Standard `ladenreich-admin`) oder das Token aus dem Login.

| Aktion | UI | API |
|---|---|---|
| Bots pausieren/aktivieren | Häkchen „Aktiv“ | `PATCH /api/admin/bots/:id` `{enabled}` |
| Kasse setzen | Feld „Kasse“ + Setzen | `PATCH /api/admin/bots/:id` `{cash}` |
| Verhalten ändern | Auswahl Preisverhalten, Handelsfreude, Arbeitsfleiß (niedrig/mittel/hoch = 0,5/1/1,5) | `PATCH /api/admin/bots/:id` `{behavior}` |
| Aktion auslösen | Auftrag, Betrieb, Preise, Markt | `POST /api/admin/bots/:id/action` `{action}` |
| Bots handeln lassen | Knopf | `POST /api/admin/tick` |
| Tage vorspulen | 1 Tag / 3 Tage | `POST /api/admin/advance` `{days: 1..7}` |
| NPC-Vorlage bearbeiten | Abschnitt „Stadtleben: NPC-Vorlage“ (Name, Standort, Spezialität, Preis, Kurztext, Aktiv, max. 3; Standardvorlage) | `PUT /api/admin/npcs` `{npcs: [...]}` |

### Filialleitung, NPC-Läden und Auftragsbörse (Runde 12)

- **Filialleitung (D1, Geschäfte → Filialen):** Für den zweiten und dritten Betrieb stellst du eine Leitung ein: **Sparsame Leitung** (180 € Einstellung, 34 €/Tag: Miete, Unterhalt und Personallöhne −10 %, Anziehung −0,05), **Verkaufstalent** (220 €, 42 €/Tag: Anziehung +0,08, Kosten +10 %) oder **Organisationstalent** (200 €, 38 €/Tag: Kapazität +12 %, 10 % des Lagerbudgets bleiben als Reserve). Du gibst drei Leitplanken vor: Preisniveau 80–120 % (Tipp-Preis mal Faktor), Sortiment mit höchstens 3 Produkten und Lagerbudget 20–400 €/Tag (begrenzt den Wareneinkauf). Die Filiale kostet keinen Fokus und ist immer besetzt. Pro Tag kommen 1–2 Ausnahme-Karten (Lieferung ausgefallen, Personal krank, Konkurrenzaktion), höchstens 4 offen je Filiale. Bei jeder Karte wählst du: sofort bezahlen oder die Tageswirkung (Anziehung/Kapazität) für den nächsten Tagesabschluss hinnehmen. Aktionen: `hireBranchManager`, `updateBranch`, `fireBranchManager`, `resolveBranchCard`.
- **NPC-Läden (E1, Verkauf → „Stadtleben: NPC-Läden“):** Drei benannte Läden mit Standort, Spezialität und Preis: Bäckerei Krümel (Gebäck, 2,80 €, Wohnviertel), Café am Eck (Kaffee, 3,60 €, Campus), Hafenkiosk (Sandwich, 5,90 €, Hafen). Einmal pro Woche senkt ein Laden seinen Preis drei Tage um 10 %, nie unter die Selbstkosten. In festen Läden (kein Kramstand) reagieren Kunden auf deinen Preis: innerhalb ±15 % um den NPC-Preis ist alles normal, darüber sinkt die Nachfrage (bis Faktor 0,75), darunter steigt sie leicht (bis 1,06). An geraden Spieltagen bietet ein NPC-Laden einen sicheren Überlauf-Auftrag an (1 Fokus, 10 XP, höchstens einer pro Tag; Freelancer → Aufträge). Die Vorlage bearbeitest du im Admin-UI; sie gilt beim nächsten Zug der Spieler und Bots.
- **Auftragsbörse (E2, Markt → Auftragsbörse):** Standardisierte Gesuche statt Freitext. Drei feste Vorlagen: 20 Kaffee für 76 € Lohn, 20 Gebäck für 56 €, 15 Sandwiches für 84 €. Beim Einstellen zahlst du den Lohn in Treuhand plus 5 % Einstellgebühr (z. B. 84 € + 4,20 € = 88,20 €). Andere Spieler liefern aus ihrem Handelslager und erhalten den vollen Lohn; die Ware geht an den Einsteller. Pro Tag stellst du höchstens 1 eigenen Auftrag ein und nimmst höchstens 2 Aufträge an; den eigenen Auftrag kannst du nicht selbst annehmen. Die Frist läuft bis zum Ende des nächsten Welt-Tags. Läuft sie ab, bekommst du den Lohn zurück, die Gebühr bleibt. Ist kein Spieler-Auftrag offen, zeigen zwei NPC-Aufträge pro Welt-Tag (Stadtküche, Bäckerei Krümel, Büroteam), was die Stadt braucht. Routen: `GET /api/orders`, `POST /api/orders {templateId}`, `POST /api/orders/:id/deliver`.

### Spieler- und Markt-API

| Route | Zweck |
|---|---|
| `POST /api/players` `{name, password}` | Konto anlegen (Passwort mind. 4 Zeichen; Antwort enthält `playerId` und `token`) |
| `POST /api/auth/login` `{name, password}` | Anmelden mit Name und Passwort (Antwort wie `/api/players` inkl. `token`) |
| `POST /api/session` `{playerId, token}` | Sitzung fortsetzen, verpasste Tage nachholen |
| `POST /api/player/password` `{currentPassword?, newPassword}` | Passwort ändern (bei alten Konten ohne Passwort ohne `currentPassword`) |
| `POST /api/player/action` `{action}` | Spieleraktion ausführen (Header `x-player-id`, `x-player-token`); u. a. `workInCompany`, `hireApartmentStaff`, `fireApartmentStaff`, `upgradeApartment` |
| `GET /api/player/export`, `POST /api/player/import`, `POST /api/player/reset` | Export/Import/Neustart über den Server |
| `GET /api/world` | Spielerliste, Bots, Angebote, Geschäfte, Protokoll |
| `POST /api/market/listings` `{productId, quantity, pricePerUnit}` | Ware aus dem Handelslager anbieten |
| `POST /api/market/listings/:id/buy` `{quantity?}` | kaufen (ohne Menge: alles) |
| `DELETE /api/market/listings/:id` | Angebot zurückziehen (Ware kommt ins Lager) |
| `GET /api/orders` | Auftragsbörse laden (offene Spieler-Aufträge oder NPC-Ersatzaufträge, eigene Tageszähler, letzte Lieferungen) |
| `POST /api/orders` `{templateId}` | festen Auftrag einstellen (Lohn in Treuhand + 5 % Gebühr) |
| `POST /api/orders/:id/deliver` | Auftrag mit Ware aus dem Handelslager liefern |
| `PUT /api/admin/npcs` `{npcs}` | NPC-Vorlage speichern (Admin-Schlüssel oder Admin-Token) |
| `POST /api/admin/login` `{name, password}` | Admin-Anmeldung mit `ADMIN_USER` / `ADMIN_PASSWORD`, Antwort enthält das Admin-Token |
| `GET /api/health` | Gesundheitsprüfung |

Marktregeln: höchstens 4 Angebote je Spieler, 1–50 Stück pro Angebot, Preis 0,05–999 €. Bots bieten zu `Einkaufspreis × (1 + 0,08 + 0,07 × Preisverhalten)` an, unterbieten aber günstigere Angebote bis zur Untergrenze `Einkaufspreis × 1,04`. Bots kaufen Angebote bis `Einkaufspreis × (1 + 0,05 + 0,10 × Handelsfreude)`, günstigste zuerst, je Produkt höchstens einmal pro Tick, bis 8 Stück im Lager. Jeder Kauf ist eine Datenbank-Transaktion.

## Spielinhalt (unverändert aus v0.3)

- **Aufträge:** Fokus-Auftragsbrett, sicher oder riskant, Kontaktkarten nach zwei erfolgreichen Aufträgen derselben Art.
- **Betriebe:** Kramstand und Laden an 10 Standorten, Kundenarten, Live-Vorschau, Umbau-Projekte mit Vorher/Nachher und Hinweis, wenn sich ein Projekt nicht lohnt, Stadtpuls, Wochenprojekt, Rösterei ab Level 4; Filialleitung für den zweiten und dritten Betrieb (D1) und NPC-Konkurrenz (E1).
- **Auftragsbörse:** feste Gesuche anderer Spieler annehmen und eigene einstellen; Lohn in Treuhand, 5 % Gebühr, NPC-Ersatzaufträge, wenn die Börse leer ist (E2).
- **Charakter:** Werkzeuge (Kundenblick, Sauberer Aufbau, Lieferfenster, Kassenblick) und weitere Werkzeuge (Preisblick, Werkzeugkiste) für je 1 Werkzeugpunkt.
- **Navigation:** fünf Haupt-Tabs unten (Zentrale, Geschäfte, Personal, Freelancer, Markt), wechselnde Unter-Tabs darüber (neu: Filialen unter Geschäfte, Auftragsbörse unter Markt), ausklappbares Header-Menü mit Kategorien und Unterkategorien, Kacheln in der Zentrale. „Läden“ heißt jetzt „Geschäfte“.
- **Zentrale:** Homepage mit Firmenzentrale (HQ), Ladenstraße (Betriebe nach Standort), Lager und Appartement mit Fähigkeiten und Personal. Eigene Arbeit im Unternehmen verbessert Verkauf und Logistik.
- **Welt:** Spielerliste, Marktplatz mit Angeboten, Handelslager, eigene Angebote, letzte Geschäfte, Admin-Steuerung.
- **Design:** „Kontoblatt“ – ein Papierblatt auf graugrünem Grund, Zeilen und Spalten mit dünnen Linien, Zahlen in gleicher Breite, Familjen Grotesk (selbst gehostet), eine Akzentfarbe (#1f5c3f), keine Verläufe, Schatten oder Emojis, Flächen eckig, mobil 390 px. Details in [DESIGN.md](DESIGN.md), Produktwahrheit in [PRODUCT.md](PRODUCT.md).

## Grenzen der Demo

- Noch keine echten Mitspieler außer den Bots. Die Anmeldung ist einfach: Name plus Passwort, gehasht mit scrypt und Salt. Kein E-Mail-Reset, keine Zwei-Faktor-Anmeldung, kein Rate-Limit.
- Bestehende Sitzungen (Token im Browser) bleiben gültig. Alte Konten ohne Passwort können in ihrer laufenden Sitzung über `POST /api/player/password` ein Passwort nachtragen.
- Bots sind Spieler mit Flag `is_bot`; sie laufen nur, solange der Server läuft.
- Kein Kampf, kein PvP außer Markt und Preiswettbewerb. Lieferketten und Meisterwege sind offen.

## Doku

- [Design-Dokument](docs/DESIGN-DOKUMENT.md) – Architektur, Schema, Markt, Bots, Spielformeln
- [Roadmap](Roadmap.md) · [Fortschritt](Fortschritt.md) · [Hinweise für Agenten](agent.md)
