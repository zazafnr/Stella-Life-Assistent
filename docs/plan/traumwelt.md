# Traumwelt „Haven, 2126“ (Dream Portal)

Auf `evolsior.com/stella` und `/stella-students` gibt es die Sektion **Dream** (`#dream`) mit einem Portal. Ein Klick:

1. Die Seite wird unscharf und weiß („drifting off…“); im Hintergrund lädt die Welt.
2. Aufwachen: Augenlider öffnen sich, blinzeln, das Bild ist noch verschwommen und wird klar.
3. First Person in einer schönen Stadt im Jahr 2126. Man trägt einen Schlafanzug und sieht beim Blick nach unten Körper, Beine und Hausschuhe.
4. 47 Szenarien zeigen, was Stella kann. Sie laufen, sobald man eine Person ansieht.
5. Das eigene Handy (Taste **P**) enthält die echte Stella als Gast. **Get Stella** weckt einen auf und führt zurück zur Website, zu `#plans`.

Nur Desktop (WebGL2 + Maus). Auf dem Handy zeigt die Sektion einen Hinweis. Alles ist englisch, keine Gamification.

## Bedienung

| Taste | Wirkung |
|---|---|
| Klick | Maus fangen (Pointer Lock) |
| W A S D / Pfeile | gehen |
| Shift | laufen |
| P oder Tab | Handy auf/zu |
| Esc | Maus loslassen bzw. Handy schließen |
| Browser zurück | aufwachen |

Der Hinweis unten links ist immer sichtbar.

## Szenarien

Die Daten liegen in `dream/scenarios/`:

| Datei | Inhalt |
|---|---|
| `scenarios.ts` | 47 Szenarien: 35 Stella, 12 Students (Dez. 2026 bewertet, schwache gestrichen, 57–74 neu), je Zeile Rede/Gedanke/Tippen/Stella/Handlung |
| `cast.ts` | Besetzung: Aussehen, OpenAI-Stimme, Regieanweisung. Stella hat immer dieselbe Stimme (`marin`) |
| `people.json` | Rolle → Rocketbox-Grundfigur, Ziel-Hautton, Größe, Statur |

- **Orte:** Szenarien am selben Ort mit derselben Besetzung bilden eine Folge, z. B. Rosa: Kurznotiz → Korrektur, oder die Schülergruppe am Schulhof.
- **Auslösen:** Man sieht eine Person aus höchstens ca. 9 m an.
- **Pause:** Nach dem Ende einer Folge ruht die Gruppe 45 s.
- **Ablauf je Zeile** (`src/scenes/director.ts`):
  - Ton räumlich am Kopf, Wörter einzeln synchron zu den Wort-Zeitstempeln
  - Handy-Bildschirm der Figur als Canvas-Textur (Stella-App, Telegram oder Kalender), aus der Nähe lesbar
  - bei jeder Stella-Zeile eine Sternschnuppe hinter der Person
- **Ohne Tonspur** laufen die Szenarien stumm mit geschätztem Lesetempo.

## Aufbau (`dream/`)

Eigenes npm-Paket, getrennt von den Workspaces. Es wird nicht vom Server oder der CI gebaut.

| Pfad | Was |
|---|---|
| `src/main.ts` | Einstieg `enter({ district })`: Einschlafen, Laden, Aufwachen, Zurück |
| `src/engine/` | Renderer + Nachbearbeitung (N8AO, Bloom, AgX, SMAA, Vignette), Spieler, Körper, Ton (WebAudio-Synthese + räumliche Stimmen) |
| `src/world/` | Grundriss (`layout.ts`, Verdichtung, Luftspuren `AIR_LANES`, äußerer Ring `OUTER`), Gelände/Gras/See/Himmel, Bäume (ez-tree), Architektur-Baukasten (`arch.ts`: Glas-Shader, Terrassen, Türme), Gebäude (`buildings.ts`), ferne Skyline (`skyline.ts`), Verkehr, Vögel, Kleinkram |
| `src/people/` | Laden der Figuren, prozedurale Animation fürs Bip01-Skelett (`rig.ts`), Handy-Bildschirme |
| `src/scenes/director.ts` | Regie der Szenarien |
| `src/ui/` | Overlay, Übergänge, Blasen, eigenes Handy |
| `blender/models.py` | eigene Modelle (Flugautos, Sky-Bus, Müllauto, Lieferwagen, Bank, Rollstuhl, Laterne, Pflanzkübel …) → `vehicles-v3.glb`, `props-v3.glb` (gltfpack `-cc -kn -km`) |
| `blender/people_mpfb.py` | moderne Menschen mit MPFB (MakeHuman-Plugin, Assets CC0): Statisten `h-…`, Hauptfiguren `m-…` automatisch aus `scenarios/cast.ts` |
| `tools/` | `build.mjs` (esbuild), `assets.mjs` (Texturen/Figuren holen), `people.py` (Hautton, Texturen verkleinern), `voices.mjs` (Stimmen) |

Ausgabe in `site/public/assets/dream/`. Sie wird eingecheckt, so wie der Film, insgesamt ca. 60 MB:

- `dream-<hash>.js`
- `manifest.json` (Dateiname für `scripts/build-site.py`)
- `tex/`
- `people/` (mit `LICENSE.md`)
- `models/`
- `voices/`
- `CREDITS.txt`

Die Website lädt die Welt erst beim Klick über `site-src/dream.js` → `import()`.

## Befehle

```bash
cd dream && npm ci
node tools/assets.mjs textures            # Poly-Haven-Texturen (CC0) → tex/*.webp
node tools/assets.mjs people              # Rocketbox-Figuren (MIT) → .cache/people
python3 tools/people.py                   # Hautton, Texturen → assets/dream/people (dauert ~10 min)
blender -b -P blender/models.py -- <ordner>  # danach: npx gltfpack -i <ordner>/x.glb -o ../site/public/assets/dream/models/x.glb -cc -kn -km
# Menschen (MPFB-Extension installiert, makehuman_system_assets_cc0.zip per mpfb.load_pack geladen):
#   Besetzung als JSON: esbuild-Bündel von scenarios/cast.ts (CAST) → cast.json
blender -b -P blender/people_mpfb.py -- <ordner>                    # Statisten h-…
blender -b -P blender/people_mpfb.py -- <ordner> --cast cast.json   # Hauptfiguren m-…
#   danach gltfpack -cc -kn -km nach ../site/public/assets/dream/people/<id>-vN.glb
OPENAI_API_KEY=… node --experimental-strip-types tools/voices.mjs   # Stimmen + Wort-Zeitstempel (nur neue/geänderte Zeilen)
npm run typecheck && npm run build        # → dream-<hash>.js + manifest.json
cd .. && python3 scripts/build-site.py    # setzt den Dateinamen in site.js ein
```

Testen ohne Maus/GPU geht mit `/stella/?dream=force`; Playwright läuft mit SwiftShader, ist aber langsam.

**Offline starten** (ohne Internet, ohne Cloudflare): `python scripts/traumwelt-offline.py` liefert `site/public/` auf `http://127.0.0.1:8787` aus
und öffnet `/stella/?fps#dream`. Auf dem Entwickler-PC liegt dafür `Documents/Stella/Traumwelt starten.bat`. Ohne Internet fehlen nur die
Google-Schrift (Ersatzschrift) und die echte Stella-App im Handy.

## Stimmen

- **Erzeugung:** `gpt-4o-mini-tts` je Figur mit fester Stimme und Regieanweisung.
  - Gedanken klingen leise und nah.
  - Kinder werden per ffmpeg etwas höher gesetzt.
  - Alle Zeilen werden auf −18 LUFS angeglichen, ausgeliefert als mp3 mono 48 kbit/s.
- **Wort-Zeitstempel:** kommen aus `whisper-1` (`timestamp_granularities=word`) und werden auf unsere Wörter ausgerichtet.
- **Umfang:** 150 Zeilen, ca. 7.400 Zeichen, Kosten unter 1 $.
- **Neue Fassungen:** Dateinamen tragen einen Hash, eine neue Fassung bekommt also automatisch einen neuen Namen.

## Gast-Modus (echte Stella im Handy)

- **Einstieg:** Das Handy öffnet `https://stella.evolsior.com/?guest=1&embed=dream` bzw. `students.…` im iframe.
- **Ablauf:**
  - `web-core` (`Login.tsx`, `store.ts: startGuest`) ruft bei `?guest=1` `POST /api/guest/start` auf. Das ist dieselbe Herkunft, CORS ist also nicht nötig.
  - Der Server (`server/src/guest.ts`) legt ein Kurzzeit-Konto an: `users.guest_until`, Migration angehängt.
- **Grenzen (Env):**

| Variable | Standard | Bedeutung |
|---|---|---|
| `STELLA_GUEST` | `on` | `off` schaltet ab |
| `STELLA_GUEST_HOURS` | 24 | Lebensdauer |
| `STELLA_GUEST_MESSAGES` | 10 | KI-Nachrichten je Gast, keine Profi-Aufgaben |
| `STELLA_GUEST_PER_IP` | 3 | neue Gäste je IP und Tag (IP nur gehasht) |
| `STELLA_GUEST_DAILY_LIMIT` | 300 | neue Gäste je Tag insgesamt |

- **Gesperrt** (`guestGuard`): Mail, Telegram, Push, Abo/Zahlung, Passwort, Konto löschen, Admin, Schlüssel, Adressen, WebUntis, Bücher, Handschrift, Bildschirmzeit, Ausgaben.
- **Keine Hintergrund-Aufgaben:** `allUserIds()` lässt Gäste aus.
- **Aufräumen:** Der Scheduler löscht abgelaufene Gäste alle 30 min samt Daten (`purgeGuests` → `wipeUser`).
- **Einbetten:** Die Web-App sendet `Content-Security-Policy: frame-ancestors 'self' https://evolsior.com https://www.evolsior.com` (`server/src/webapps.ts`, änderbar mit `STELLA_FRAME_ANCESTORS`).
- **Im Chat:** Ein Hinweis zeigt die verbleibenden Nachrichten und einen Link „Get Stella“. Die Texte sind in allen 8 Sprachen.

## Lizenzen

- **Figuren und Tiere:** Microsoft Rocketbox (MIT). Die GLB-Fassung stammt von `codepawl/rocketbox-avatars-glb`, die Lizenz liegt bei.
- **Moderne Menschen (`h-…`, `m-…`):** erzeugt mit MPFB (Code GPL, nicht ausgeliefert), Körper/Haut/Haare/Kleidung aus `makehuman_system_assets` (CC0).
- **Texturen:** Poly Haven (CC0).
- **Bäume:** ez-tree (MIT).
- **Code:** three.js (MIT), postprocessing (Zlib), n8ao (ISC).
- **Eigene Modelle:** aus `blender/models.py`.

Alles ist in `CREDITS.txt` aufgeführt.

## Offen

- **Stimmen:** Die Vertonung lief noch nicht, weil das OpenAI-Konto kein Guthaben hatte. Nach dem Aufladen `tools/voices.mjs` starten, dann `npm run build` und den Site-Build ausführen.
- **Feinschliff:** Leistung auf echten Rechnern messen (Ziel 60 fps auf Mittelklasse-GPU; Kostentreiber Bäume, Gras, Figuren, AO). Zum Nachbessern: Wetterwechsel, Stimmen für Szenarien 51–56. Innenräume: begehbare Läden seit 03.12.2026 (`interiors.ts`, `shoppers.ts`). Straßen mit Schwebeautos, Scootern und Stadtmöbeln sowie abwechslungsreiche Natur (Wiesen, Wildblumen, Beete, 15 Baum-/Buscharten) seit 04.12.2026 (`streets.ts`, `flowers.ts`).
- **Figuren:** Kinder, Berufskleidung, Helm und Kopftuch sind noch Rocketbox (im CC0-Paket fehlen passende Teile); MPFB-Figuren haben keine Gesichts-Morphs (kein Lippen-/Blinzel-Spiel).
- **Animation:** Animation der Figuren aus echten Bewegungsdaten statt prozedural.
