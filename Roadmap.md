# Roadmap

## Erledigt

### Runde 12 (v0.7) – Filialleitung, NPC-Stadtleben, Auftragsbörse
- **D1 Filialleitung:** 2. und 3. Betrieb laufen mit drei Profilen (Sparsame Leitung, Verkaufstalent, Organisationstalent), Leitplanken (Preisniveau 80–120 %, Sortiment bis 3 Produkte, Lagerbudget 20–400 €/Tag) und 1–2 Ausnahme-Karten pro Tag (bezahlen oder Tageswirkung). Neuer Unter-Tab Geschäfte → Filialen.
- **E1 NPC-Konkurrenz:** drei benannte NPC-Läden mit sichtbaren Preisen, Spezialitäten, ±15 % Preistoleranz in festen Läden, wöchentlicher −10 %-Aktion und Überlauf-Aufträgen an geraden Tagen. Vorlage im Admin-UI editierbar (Welt-Tab, `world_state.npc_config`, `PUT /api/admin/npcs`).
- **E2 Spieler-Auftragsbörse:** feste Vorlagen (Kaffee, Gebäck, Sandwich), 5 % Einstellgebühr, Lohn in Treuhand, 1 eigener Auftrag und 2 Annahmen pro Tag, Ablauf mit Rückzahlung, NPC-Ersatzaufträge bei leerer Börse. Neuer Unter-Tab Markt → Auftragsbörse, Migration `003_orders_npcs.sql`.
- 140 Tests, `tsc` und Build grün.

### Runde 11 (v0.6) – Ideen A/B geprüft
- `IDEEN.md` im Repo mit Status je Idee. Alle A/B-Ideen (A1–A4, B1, B2) sind bereits seit Runde 2/3 umgesetzt und als erledigt markiert; Abweichungen stehen in der Datei.
- Offen aus der Sammlung: C3 Meisterweg; C1, D2, D4 nur teilweise bzw. vereinfacht. D1, E1 und E2 folgen in Runde 12.

### Runde 10 (v0.6) – Navigation
- Fünf feste Haupt-Tabs unten (Zentrale, Geschäfte, Personal, Freelancer, Markt) mit wechselnden Unter-Tabs darüber.
- Header-Menü zum Ausklappen: alle Kategorien, Klick zeigt Unterkategorien.
- Zentrale mit Kacheln: Figur → Freelancer, Appartement → Personal & Stats (mit Unter-Tab Appartements kaufen), HQ → Übersicht, Geschäfte → Verkauf und Produktion, Lager → Lager, Weltmarkt → Markt.
- „Läden“ heißt jetzt „Geschäfte“. Keine Änderung an Engine oder Datenbank. 122 Tests.

### Runde 9 (v0.5) – Zentrale, Fähigkeiten, Appartement
- Zentrale als Homepage: HQ, Ladenstraße (Betriebe nach Standort), Lager, Appartement mit Fähigkeiten und Personal.
- Eigene Arbeit im Unternehmen (1 Fokus, +4 XP, Training Verkauf/Logistik) neben Freelancing-Aufträgen.
- Fähigkeiten 1–10 mit konkreter Wirkung auf Nachfrage, Kapazität, Baukosten und laufende Kosten; Appartement-Personal trainiert täglich, Ausbau in drei Stufen.
- Alte Spielstände werden ergänzt; alles bleibt im Server-Spielstand (JSONB) und übersteht Neustarts. 121 Tests.

### Runde 6–8 (v0.4) – Anmeldung und Admin
- Spieler-Anmeldung mit Name und Passwort (scrypt + Salt), bestehende Sitzungen bleiben gültig.
- Admin-Login mit Name und Passwort über Umgebungsvariablen `ADMIN_USER` und `ADMIN_PASSWORD` (Pflicht, kein Standardpasswort im Code).

### Runde 5 (v0.4) – MMO-Grundlage
- Server (Node + HTTP-API) und PostgreSQL-Datenbank: lokal PGlite (eingebettet, ohne Installation), gehostet per `DATABASE_URL` (pg, z. B. Supabase). Migrationen in `server/db/migrations/`.
- Browser nur noch Anzeige: 24 benannte Spieleraktionen an den Server, Sitzung mit Token, Export/Import/Neustart über den Server.
- 5 Bots auf dem Server mit denselben Regeln: Aufträge, Betriebe, Preise inkl. Reaktion auf Konkurrenz, Personal/Aufmachung/Umbau, tägliche Handelsware, Marktkäufe.
- Spielermarkt als wirtschaftliches PvP: Angebote, Käufe in Datenbank-Transaktionen, Handelslager, Geschäftsprotokoll.
- Admin-UI im Welt-Tab + Admin-API: Bots an/aus, Kasse setzen, Verhalten (Preis, Handel, Arbeit), Aktionen auslösen, Bots handeln lassen, 1–7 Tage vorspulen.
- 101 Tests mit echter Datenbank, echtem HTTP-Server, echten Bots, mehreren Spieltagen, Markthandel und Neustart-Persistenz. CI-Screenshots inkl. Welt-Tab.

### Runde 4 (v0.3, Nachtrag)
- D2 Rösterei, Preisblick, Werkzeugkiste, Hinweis bei unrentablem Umbau-Projekt. 92 Tests.

### Runde 3 (v0.3)
- A3 Sichtbarer Umbau, B2 Kontaktkarten, D3 Stadtpuls, D4 Wochenprojekt, Export/Import. 81 Tests.

### Runde 2 (v0.2)
- Schlichtes Design, A1 Live-Vorschau, B1 Auftragsbrett, C1/C2 Werkzeuge und XP, A4 Feierabendbericht, A2 Kundenarten, Standortwechsel, Onboarding, CI. 68 Tests.

### Runde 1 (v0.1)
- Spielbarer Kern: Engine, Oberfläche, 10 Standorte, 4 Produkte, Personal, Deko, Umbau, Offline, Speichern. 61 Tests.

## Als Nächstes (in dieser Reihenfolge)

1. **Bot-Feinschliff:** Kassenreserve (nicht unter 0), Rösterei und Kontaktkarten für Bots, Verhaltensprofile über die Admin-UI testen und Standardwerte nachziehen; Bots können Filialleitung und Auftragsbörse später mitnutzen.
2. **Markt tiefer:** Handelsware soll in die Betriebe einfließen (Einkaufspreis = Marktpreis, eigene Ware aus dem Handelslager), damit Markt und Ladengeschäft wirklich zusammenhängen.
3. **Werkzeuge und Meisterwege fertigstellen:** zweites Werkzeug für Logistik und Finanzen, drittes Werkzeug je Zweig, Meisterwege ab Level 4 mit konkreten Regeln statt Prozentboni.
4. **Danach:** Lieferketten und tieferes Wirtschaftssystem.

## Bewusst nicht

Kampf/PvP im Sinne von Kämpfen, Premiumwährung, Pay-to-Win, Echtgeldhandel, Bau-Timer, freier Spielerhandel mit Betrugsrisiko vor einer echten Anmeldung.
