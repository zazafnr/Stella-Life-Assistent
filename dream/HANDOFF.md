# Übergabe: Traumwelt „Haven, 2126“ – weiterarbeiten in einer lokalen Sitzung

Du arbeitest lokal auf dem PC des Nutzers (Windows, NVIDIA RTX 5070) im Repo `Documents/Stella/Stella-Life-Assistent`.
Bisher lief die Arbeit in einer Cloud-Sitzung ohne Grafikkarte, dort war jedes Testbild extrem langsam. Hier kannst du die Welt in Echtzeit im echten Browser testen.
**Antworte und dokumentiere auf Deutsch.** Alles, was in der Welt zu sehen oder zu hören ist, bleibt **Englisch**.

## 0. Stand 03.12.2026 (lokale Sitzung mit RTX 5070)

- **Stadt neu nach Zielbild:** Architektur-Baukasten `src/world/arch.ts` (Glas-Shader, Terrassen mit Lichtbändern und Ranken, Türme in 4 Stilen, Silberglas), dichte Stadt + äußerer Ring + Skyline, Allee mit Pflanzringen und Wasserbecken, Brunnen, Flugautos aus Blender (`vehicles-v3.glb`), warmes Licht, Wolken.
- **Rahmen:** Welt ~80 % hoch, EVOLSIOR-Leisten oben/unten (`ui/overlay.ts`). Einschlafen mit Nachthimmel-Ladebildschirm (`ui/sleep.ts`).
- **Menschen:** moderne MPFB-Figuren (CC0) über `blender/people_mpfb.py` – Statisten `h-…`, Hauptfiguren `m-…` aus `cast.ts`; Gesichtsformen; Rocketbox nur noch für Kinder/Berufskleidung/Helm/Kopftuch.
- **Ansprechbare Figuren** tragen ein weißes Dreieck über dem Kopf (`director.ts` `updateMarks`).
- **Begehbare Läden (03.12.2026):** `src/world/interiors.ts` baut echte Innenräume für FreshDay (Supermarkt), Bloom & Co., Crumb (Bäckerei), Toolhouse, Sunday Café, Trattoria Sole und Bean Lab: Glasfront mit Schiebetür, Fliesen/Dielen, Einrichtung je Art, Kollision (`Player.obstacles`), ebener Boden (`floorHook` in `people.ts`). Welche Gebäude: `ROOMS` in `layout.ts` (`Building.open`). `src/world/shoppers.ts` belebt sie: Personal mit Abläufen (`Person.chores`, Haltungen `work`/`reach` in `rig.ts`), Kundschaft, Gäste (Handys zeigen Stella). Szenarien 51–56 spielen in den Läden (Orte per `inRoom()` in `layout.ts`; Sitz-Szenarien bekommen Tisch und Stühle über `SEAT_SPOTS`). Neue Besetzung nutzt MPFB-Statistenmodelle; Stimmen für 51–56 fehlen noch (`tools/voices.mjs --only <id>`).
- **Straßen und Natur (04.12.2026):** Hauptachse außerhalb der Fußgängerzonen ist jetzt eine echte Allee (`src/world/streets.ts`, Grundriss `STREETS`/`PROFILE` in `layout.ts`): Fahrbahn mit Spurlinien und LED-Nägeln, Bordsteine, rote Scooter-Spur, Pflanzstreifen mit Bäumen/Büschen/Blumen, Gehsteig, Zebrastreifen, Einmündung; Garden Homes hat eine schmale Wohnstraße. Schwebeautos landen am Straßenanfang, schweben 55 cm über der Fahrbahn, heben am Ende ab und fliegen in ~40 m zurück; sie halten vor dem Spieler (`traffic.ts`, `roadLoop`). E-Scooter-Fahrer (Haltung `ride`), Lieferroboter, Bänke, Mülleimer, Info-Stelen, Scooter-Stationen. Natur: Naturkarte im Gelände (`Fields.eco`: Wiese/Blumen/Klee/Trockenheit), Rasen vs. hohe Wiese im Gras-Shader, Wildblumen und Beete (`src/world/flowers.ts`), 15 Baum-/Buscharten mit eigener Laubfarbe (`trees.ts`, Farbe aus Blatthelligkeit statt Giftgrün), Vorgärten statt Pflaster. Danach (Rückmeldung): Straßen quer waagrecht (`heightAt` nimmt die Höhe der Mittellinie, niemand versinkt), Zebrastreifen nur über die Fahrbahn, Kollision mit geparkten Fahrzeugen und Stoß durch fahrende Autos (`Traffic.parkedColliders`/`collide`), neue Fahrzeuge (Lieferwagen, Müllauto) im Stadtstil, Plätze belebt (`src/world/plazas.ts`: Baum-Inseln, Cafés, Pflanzkübel, Marktstände, Liegestühle, Gäste), Gras als Büschel aus drei dünnen gebogenen Halmen, Handy-Bildschirm mit Startseite und Sprachnachricht, Sprechblasen bleiben im Bild.
- **Leistung:** CPU-/Draw-Call-begrenzt; Details und Messwerte im Vault `Abläufe/Traumwelt.md`.
- Offline starten: `python scripts/traumwelt-offline.py` (bzw. `Documents/Stella/Traumwelt starten.bat`), statt `wrangler dev`.
- Testen ohne Ton: `?mute`. Schnellstart: `(await import((await (await fetch('/assets/dream/manifest.json')).json()).js)).enter({district:'park', fast:true})`.

## 1. Worum es geht

Auf `evolsior.com/stella` und `/stella-students` gibt es die Sektion **Dream** (`#dream`) mit einem Portal (Ring mit Sandmann-Schlafmütze, Knopf „Start dreaming“). Ein Klick:

1. Die Seite wird unscharf und weiß („drifting off…“), im Hintergrund lädt die Welt.
2. Aufwachen: Augenlider öffnen sich, das Bild ist verschwommen. Dann erscheinen Schriftzüge Buchstabe für Buchstabe: „Welcome to 2126“ → „Walk up to people to find out what Stella can do“ → „Enjoy your dream / by EVOLSIOR“, dazu eine riesige Sternschnuppe. Danach wird das Bild klar.
3. First Person im Schlafanzug durch eine Solarpunk-Stadt im Jahr 2126: Park mit See, Market Street, Skyport, Garden Homes, Parkside School, Campus.
4. **47 Szenarien** (35 Stella, 12 Stella for Students; Nummern mit Lücken, schwache Szenen im Dez. 2026 gestrichen, neue 57–74) zeigen, was Stella kann. Man sieht eine Person an, dann spricht und denkt sie in Blasen, Wort für Wort. Sie tippt am Handy (aus der Nähe lesbar), Stella antwortet mit Sternschnuppe hinter der Person.
5. **Eigenes Handy (Taste P):** Zwischen anderen Apps findet man Stella und Stella for Students. Darin läuft die **echte Web-App als Gast** (`?guest=1`). **„Get Stella“** weckt einen auf und führt zurück zur Website (`#plans`).
6. **Nur Desktop.** Keine Gamification (keine Punkte, Quests oder Zähler).

## 2. Branches und Stand (nichts davon ist live)

| Repo | Branch | Inhalt |
|---|---|---|
| `zazafnr/Stella-Life-Assistent` | `claude/keen-heisenberg-esncvn` | Traumwelt, Portal, Gast-Modus im Server, Doku |
| `zazafnr/Stella-for-Students` | `claude/keen-heisenberg-esncvn` | Kern-Spiegel (`npm run sync:core`) mit Gast-Modus |
| `zazafnr/Stella-Brain` | `claude/keen-heisenberg-esncvn` | Vault-Notizen (Änderungslog, `Abläufe/Traumwelt`, Entscheidungen, Offene Punkte) |

- **Nie auf `main` pushen.** Ein Merge auf `main` veröffentlicht Website (Cloudflare) **und** Server (Autodeploy) gleichzeitig. Das entscheidet der Nutzer.
- Commits auf Deutsch, klein und thematisch. Danach `git push` auf den Branch.

**Fertig:**
- **Welt:** Gelände mit gebackenem Höhenfeld, Gras mit Wind, Himmel mit Wolken, Nebel und PMREM-Licht, Sonne mit Schatten.
- **See:** neu gestaltet mit Sandufer, Schaumring, Schilf, Seerosen, begehbarem Steg und Steinen.
- **Bäume:** ez-tree, auf echte Höhen von 11–23 m normiert, nah/fern-LOD.
- **Gebäude und Fahrzeuge:**
  - Gebäude prozedural im Solarpunk-Stil, mit Schildern.
  - Flugautos, Sky-Bus, Müllauto und Lieferwagen aus Blender (`dream/blender/models.py`).
  - Kleinkram (Bänke, Rollstuhl, Laternen) ebenfalls aus Blender.
  - Vögel, Enten, Hunde.
- **Figuren:**
  - Herkunft: 60+ Figuren aus Microsoft Rocketbox (MIT), Hautton per Skript angepasst (`dream/tools/people.py`).
  - Animation: prozedural (`dream/src/people/rig.ts`): Gehen, Joggen, Sitzen, Rollstuhl, Handy, Blickrichtung, Blinzeln, Lippen.
  - Gesichts-Morphs: auf 7 gekürzt.
- **Szenario-Regie:** `dream/src/scenes/director.ts` mit Blasen, Handy-Bildschirmen (Canvas), Sternschnuppe, Geräuschen und Ducking.
- **Ton:** synthetisch per WebAudio (Wind, Blätter, Vögel, Wasser, Stadt, Gemurmel, Effekte), Stimmen räumlich.
- **Portal und Übergänge:** Einschlafen und Aufwachen, Intro-Schriftzüge, Hinweisleiste, Handy-UI.
- **Wassergrenze:** man gleitet am Ufer entlang. Läuft man ins Wasser, plätschert es und kurz erscheint „You don’t want to get wet in your dream.“
- **Gast-Modus im Server** (`server/src/guest.ts`):
  - `POST /api/guest/start`, `users.guest_until`
  - 24 h, 10 KI-Nachrichten, Grenzen je IP und Tag
  - Sperren für Mail, Push, Telegram, Abo und Integrationen; Aufräumen alle 30 min
  - `frame-ancestors` für evolsior.com
  - In `web-core`: `?guest=1` startet automatisch, Gast-Hinweis im Chat, Texte in 8 Sprachen. Tests in `server/src/guest.test.ts`.
- **Leistung:**
  - LOD für die Bäume, Seespiegelung nur in der Nähe und ohne Gras
  - Qualitätsstufen high/medium/low automatisch nach fps
  - Auflösung auf ~2,2 Mio. Pixel begrenzt
  - Hinweis bei Software-Rendering

## 3. Dateikarte

| Pfad | Was |
|---|---|
| `dream/` | eigenes npm-Paket (nicht Teil der Workspaces): three 0.170, postprocessing, n8ao, ez-tree, esbuild |
| `dream/src/main.ts` | Einstieg `enter({ district, fast? })`: Einschlafen, Laden, Aufwachen + Intro, Zurück |
| `dream/src/world/` | `layout.ts` (Grundriss, Wege, Straßen `STREETS`, Gebäude, Szenario-Orte `SPOTS`, `heightAt`), `streets.ts` (Straßenband, Möbel, Roboter), `flowers.ts`, `terrain.ts`, `grass.ts`, `water.ts`, `lake.ts`, `trees.ts`, `buildings.ts`, `traffic.ts`, `birds.ts`, `props.ts`, `sky.ts`, `world.ts` (Hauptschleife, Statisten, Ton-Zonen, Qualität, Aufwachen) |
| `dream/src/engine/` | `renderer.ts` (Composer, N8AO, Bloom, AgX, SMAA, Qualitätsstufen), `player.ts` (Steuerung, Kollision, Wassergrenze, Steg), `body.ts` (Schlafanzug-Körper), `audio.ts` |
| `dream/src/people/` | `people.ts` (Laden, Klonen, Morph-Kürzung, Routen), `rig.ts` (prozedurale Animation), `screen.ts` (Handy-Bildschirme) |
| `dream/src/scenes/director.ts` | Szenario-Regie |
| `dream/src/ui/` | `overlay.ts`, `transitions.ts` (Lider, Unschärfe), `titles.ts` (Intro-Schriftzüge), `bubbles.ts`, `phone.ts` |
| `dream/src/fx/star.ts` | Sternschnuppen (`spawn`, `spawnSky`) |
| `dream/scenarios/` | `scenarios.ts` (50 Szenarien), `cast.ts` (Figuren + OpenAI-Stimmen), `people.json` (Rolle → Rocketbox-Grundfigur, Hautton, Statur) |
| `dream/tools/` | `build.mjs` (→ `site/public/assets/dream/dream-<hash>.js` + `manifest.json`), `assets.mjs`, `people.py`, `voices.mjs` |
| `site-src/dream.css`, `site-src/dream.js` | Portal-Sektion + Lader (`import()`) – Abschnitt `#dream` in `stella.body.html` / `students.body.html` |
| `scripts/build-site.py` | baut `site/public/` und setzt den Dateinamen aus `assets/dream/manifest.json` ein |
| `site/public/assets/dream/` | gebaute Welt + Assets (~60 MB, eingecheckt), `CREDITS.txt`, `people/LICENSE.md` |
| `docs/plan/traumwelt.md` | ausführliche Doku (deutsch) |

## 4. Bauen, starten, testen

```bash
git switch claude/keen-heisenberg-esncvn && git pull
cd dream && npm ci            # einmalig
npx tsc -p . && npm run build # Welt bauen → site/public/assets/dream/
cd .. && python3 scripts/build-site.py   # Website bauen (setzt dream-<hash>.js ein)
cd site && npx wrangler dev --port 8787  # lokal ausliefern, NIE deployen
```

Dann `http://localhost:8787/stella/#dream` (Park-Start) oder `/stella-students/#dream` (Schulhof-Start) in Chrome oder Edge öffnen. Die Hardwarebeschleunigung muss an sein.

**Hilfen:**
- **Taste F:** FPS, Qualitätsstufe und Grafikkarte einblenden.
- **URL-Parameter:**
  - `?fps` blendet die Anzeige von Anfang an ein
  - `?q=low|medium|high` erzwingt die Qualitätsstufe
  - `?dream=force` erzwingt das Portal auch ohne Maus oder WebGL-Prüfung
- **In der Browser-Konsole:**
  - `window.__dreamDebug` = `{ world, player, gfx, THREE }`, z. B. `__dreamDebug.player.pos.set(-140, 0, 15)` zum Teleportieren
  - `__dreamDebug.gfx.renderer.info.render` für Draw-Calls und Dreiecke
  - `window.__dreamProf` für die Frame-Zeiten (pre/people/logic/render)
- **Schneller Einstieg ohne Intro:** `(await import('/assets/dream/dream-<hash>.js')).enter({ district: 'park', fast: true })`
- **Lesbarer Build:** `DREAM_DEBUG=1 npm run build` baut unminifiziert.

**Prüfen vor jedem Commit:**
- `cd dream && npx tsc -p .`
- Bei Änderungen an Server, `shared` oder `web-core`: im Repo-Root `npm run typecheck && npm test`.
- Wenn sich der Kern geändert hat, im Students-Repo `npm run sync:core` ausführen und dort prüfen: `npm run sync:core -- --check && npx tsc -p server-plugin --noEmit && npx tsc -p web --noEmit && npm test`.

## 5. Regeln (aus `CLAUDE.md` und Absprachen)

- **Vault zuerst:**
  - Stella-Brain (`Documents/Stella/Stella-Brain`) kennt Projekt und Code-Karte. Die Notiz zum Thema ist `Abläufe/Traumwelt`.
  - Nach jeder Änderung den Vault pflegen: Änderungslog, betroffene Notizen. Dort auf den Branch `claude/keen-heisenberg-esncvn` committen und pushen.
- **Kern und Students:**
  - Kern-Änderungen nur in `Stella-Life-Assistent`, Students spiegelt mit `npm run sync:core`. Nie in `core/` arbeiten.
  - DB-Migrationen nur anhängen.
  - Neue App-Texte in allen 8 Sprachen über `shared/src/i18n/catalog/`.
- **Inhalte:**
  - Welt und Website sind englisch.
  - Keine Gamification.
  - Stella kauft und bucht nie, Szenarien dürfen nichts versprechen, was Stella nicht kann (siehe `docs/plan/traumwelt.md` und die Funktionsliste im Vault).
- **Assets:**
  - Neue Assets müssen eine freie Lizenz haben (CC0, MIT) und in `site/public/assets/dream/CREDITS.txt` stehen.
  - Unter `/assets/*` wird ein Jahr gecacht, darum bekommen neue Fassungen neue Dateinamen. Die Welt-JS bekommt den Hash automatisch.
- **Keine Geheimnisse** in Code, Commits oder Chat. Der OpenAI-Schlüssel kommt nur als Umgebungsvariable beim Aufruf.

## 6. Offene Punkte (Vorschlag für die Reihenfolge – frag den Nutzer, was er zuerst will)

1. **Stimmen:**
   - Lage: `dream/tools/voices.mjs` ist fertig (OpenAI `gpt-4o-mini-tts` + `whisper-1` für Wort-Zeitstempel). Es lief noch nicht, weil das OpenAI-Konto kein Guthaben hatte. Bis dahin laufen die Szenarien stumm mit geschätztem Tempo.
   - Wenn Guthaben da ist, im Ordner `dream/`: `OPENAI_API_KEY=… node --experimental-strip-types tools/voices.mjs` (in PowerShell: `$env:OPENAI_API_KEY="…"; node --experimental-strip-types tools/voices.mjs`). Danach neu bauen.
   - Kosten: unter 1 $. Zum Test zuerst `--only dentist`, um die Stimmen anzuhören.
2. **Mit echter GPU messen und optimieren:**
   - Ziel: 60 fps auf „high“ bei 1440p.
   - Kandidaten: Draw-Calls (~670, viele Einzelteile bei Laternen und Autos → instanzieren oder zusammenführen), Schattenkarte, Gras-Dichte, Rig-Updates.
3. **Grafik-Feinschliff, im echten Browser prüfen:**
   - Licht und Farben (wirkt noch etwas blass), Wolken, Ferne/Horizont (der Randhügel ist sichtbar).
   - Gebäude-Details und Innenräume hinter dem Glas.
   - Schilder, Brunnen auf dem Skyport, Kiosk.
4. **Figuren:**
   - Animation natürlicher machen: Gehen, Hände, Sitzen, Rollstuhl.
   - Gegen Clipping prüfen (Hände durch den Körper, Füße im Boden).
   - Hautton-Umfärbung auf echte Wirkung prüfen.
   - Optional Bewegungsdaten statt prozedural.
5. **Szenarien durchspielen:**
   - Jede Gruppe einmal auslösen.
   - Prüfen: Abstände, Blickrichtungen, Bänke/Sitzhöhe, Blasen-Position, Lesbarkeit der Handy-Bildschirme aus der Nähe.
   - Die Folge-Szenarien (z. B. Rosa, Elias, Schülergruppe) spielen nacheinander am selben Ort.
6. **Gast-Modus End-to-End:** Er läuft erst nach Merge und Server-Deploy. Lokal kann man ihn mit dem eigenen Server prüfen (siehe `docs/plan/traumwelt.md`).
7. **Am Ende:** Doku (`docs/plan/traumwelt.md`, `docs/WEBSITE.md`) und Vault aktualisieren. Den Merge entscheidet der Nutzer.

## 7. Arbeitsweise

- Klein anfangen: eine Sache ändern, neu bauen (`npm run build` + `build-site.py`), im Browser ansehen, mit F die fps prüfen, dann committen.
- Bei visuellen Fragen den Nutzer einen Screenshot schicken lassen oder selbst einen machen (Playwright läuft lokal mit GPU schnell).
- Den Nutzer **nicht** um PowerShell-Befehle bitten. Befehle selbst ausführen und kurz sagen, was passiert.
- Nach größeren Etappen kurz berichten: was geändert, was getestet, was offen ist.
