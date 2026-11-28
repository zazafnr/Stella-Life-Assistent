# Traumwelt „Haven, 2126“ + Gast-Modus

- 2026-11-28 · Life · Traumwelt (Portal „Dream“ auf `/stella` und `/stella-students`): begehbare 3D-Welt mit 50 Szenarien, echter Stella im Handy (Gast-Modus) · Branch `claude/keen-heisenberg-esncvn`

## Was
- Sektion `#dream` (Quellen `site-src/dream.css`, `site-src/dream.js`); Welt in `dream/` (eigenes npm-Paket, esbuild), Ausgabe `site/public/assets/dream/` (~60 MB, eingecheckt wie der Film).
- Einschlafen (weiß) → Aufwachen (Augenlider, Unschärfe) → First Person im Schlafanzug; Handy (P) mit Stella/Stella for Students als Gast und „Get Stella“ (zurück zur Seite, `#plans`).
- 50 Szenarien: `dream/scenarios/scenarios.ts` (36 Life, 14 Students), Besetzung `cast.ts`, Figuren `people.json` (Microsoft Rocketbox, MIT, Hautton per `dream/tools/people.py`).
- Eigene Modelle per headless Blender: `dream/blender/models.py` (Flugautos, Sky-Bus, Müllauto, Lieferwagen, Bank, Rollstuhl, Laterne …).
- Stimmen: `dream/tools/voices.mjs` (OpenAI `gpt-4o-mini-tts` + `whisper-1` Wort-Zeitstempel) – **noch nicht gelaufen: OpenAI-Konto ohne Guthaben**. Bis dahin Blasen ohne Ton.

## Gast-Modus (Server)
- `server/src/guest.ts`: `POST /api/guest/start` (gleiche Herkunft), Konto mit `users.guest_until` (Migration angehängt), Tabelle `guest_starts`.
- Env: `STELLA_GUEST` (on/off), `STELLA_GUEST_HOURS` 24, `STELLA_GUEST_MESSAGES` 10, `STELLA_GUEST_PER_IP` 3, `STELLA_GUEST_DAILY_LIMIT` 300, `STELLA_FRAME_ANCESTORS`.
- Gesperrt für Gäste: Mail, Telegram, Push, Abo, Passwort, Konto löschen, Admin, Integrationen; keine Hintergrund-Jobs (`allUserIds` ohne Gäste); Aufräumen alle 30 min (`purgeGuests`).
- Web-App: `?guest=1` startet automatisch (`web-core` Login/store), Hinweis im Chat mit Restnachrichten; Texte `guest.*` in 8 Sprachen.
- Web-App sendet `frame-ancestors 'self' https://evolsior.com https://www.evolsior.com`.

## Entscheidungen
- Stimmen vorab vertont statt live (keine Kosten je Besuch, gleiche Stella-Stimme). Grund: Qualität + Kosten.
- Figuren: Rocketbox (realistisch, MIT) statt stilisierter CC0-Modelle; Animation prozedural (Aim auf Körperrichtungen), weil die Bibliothek keine Clips mitbringt.
- Gast-Modus statt Demo-Antworten: echte Stella, aber streng begrenzt und nach 24 h gelöscht.

## Offen
- OpenAI-Guthaben aufladen → `NODE_USE_ENV_PROXY=1 OPENAI_API_KEY=… node --experimental-strip-types dream/tools/voices.mjs`, dann `cd dream && npm run build && cd .. && python3 scripts/build-site.py`.
- Leistung auf echter Hardware prüfen; Feinschliff Grafik.
- Doku: `docs/plan/traumwelt.md`, Abschnitt in `docs/WEBSITE.md`.
