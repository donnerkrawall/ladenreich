# Roadmap

## Erledigt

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

1. **Echte Spieler-Anmeldung** (Passwort oder Supabase Auth), damit der Token nicht mehr die einzige Anmeldung ist; Admin-Schlüssel in gehosteter Umgebung über einen sicheren Secret-Wert.
2. **Bot-Feinschliff:** Kassenreserve (nicht unter 0), Rösterei und Kontaktkarten für Bots, Verhaltensprofile über die Admin-UI testen und Standardwerte nachziehen.
3. **Markt tiefer:** Handelsware soll in die Betriebe einfließen (Einkaufspreis = Marktpreis, eigene Ware aus dem Handelslager), damit Markt und Ladengeschäft wirklich zusammenhängen.
4. **Werkzeuge und Meisterwege fertigstellen:** zweites Werkzeug für Logistik und Finanzen, drittes Werkzeug je Zweig, Meisterwege ab Level 4 mit konkreten Regeln statt Prozentboni.
5. **D1 Filialleitung:** zweiter Standort läuft mit Leitplanken und Ausnahme-Karten statt Mikromanagement.
6. **E1 NPC-Konkurrenz** mit sichtbaren Preisen und kleinen Überlauf-Aufträgen; Bots übernehmen später diese Rolle mit.
7. **Danach:** Lieferketten und tieferes Wirtschaftssystem.

## Bewusst nicht

Kampf/PvP im Sinne von Kämpfen, Premiumwährung, Pay-to-Win, Echtgeldhandel, Bau-Timer, freier Spielerhandel mit Betrugsrisiko vor einer echten Anmeldung.
