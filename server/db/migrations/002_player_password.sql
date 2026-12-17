-- Echte Anmeldung für Menschen: Passwort-Hash (scrypt mit Salt) je Spieler.
-- Bots und alte Konten ohne Passwort behalten null; alte Sitzungstoken bleiben gültig.

alter table players add column if not exists password_hash text;
