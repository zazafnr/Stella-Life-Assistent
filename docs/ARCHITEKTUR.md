# Stella: Entscheidungen, Grenzen, Fahrplan

## 0. KI seit v3: Claude mit Kosten-Router

Seit v3 (Paket 1) läuft fast alles über **Claude Haiku 5.5** (`light`), schwere Aufgaben über **Claude Sonnet 5.5**
(`heavy`, nur mit Kontingent). Code: `server/src/claude.ts` (Umwandlung ins Anthropic-Format, Prompt-Caching,
Wiederholung), `server/src/router.ts` (`pickTier`, `resolveTier`, Kontingent-Stub für Paket 5),
`server/src/costs.ts` (Kosten je Anfrage/Nutzer/Modell in Mikro-Dollar, Tabelle `llm_cost`).

- **Ausweichkette:** Claude 429/5xx → eine Wiederholung → bei `heavy` Haiku statt Sonnet → OpenRouter nur,
  wenn der Owner „Notfall-Modelle“ eingeschaltet hat. **Mail-Inhalte gehen nie an Gratis-Anbieter** (`private: true`).
- **Haiku ruft `escalate`**, wenn eine Aufgabe zu schwer ist; dann läuft der Zug einmal mit Sonnet.
- **Prompt-Caching:** Werkzeuge und fester Teil des System-Prompts tragen `cache_control`; Datum, Uhrzeit, Lagebild
  und Gedächtnis kommen als zweiter Systemblock danach.
- **Preise** stehen in `config.pricing` (pro Mio. Tokens), Modellnamen in `config.anthropic.models`; beides per Env änderbar.
- **Schlüssel:** `ANTHROPIC_API_KEY` oder Einstellungen → Server → Anthropic (verschlüsselt, mit „Testen“).
- **Gemini (Überbrückung):** `GEMINI_API_KEY` oder Einstellungen → Server → Gemini. Reihenfolge der Bezahl-Anbieter:
  Claude → Gemini (`gemini-3.8-flash`, OpenAI-kompatible Schnittstelle, `completeGemini` in `server/src/llm.ts`) → OpenRouter
  nur als Notfall (Schalter wie oben). Gemini darf Mail-Inhalte bekommen. Nach 402 (Guthaben leer) bzw. 429 macht Gemini kurz Pause.
- **Vertraulicher Bereich:** `privateScope` (`llm.ts`) macht jede KI-Anfrage darin `private` – z. B. die Antwort auf eine Mail an stella@ (`inbound.ts`).
- Ohne Claude- und Gemini-Schlüssel gilt weiter der OpenRouter-Weg unten.

## 0b. Sprachen seit v3 (Paket 2)

Acht Sprachen (`shared/src/i18n/locales.ts`: en, de, es, fr, it, pt-BR, tr, pl), Englisch ist Standard. Texte stehen in
**einer** Quelle: `shared/src/i18n/catalog/<locale>.json` (flache Schlüssel, Platzhalter `{name}`, Mehrzahl `key#one/#other`).

- **Web:** `useT()` aus `web-core/src/i18n.ts`. **iOS:** `L("schlüssel")`; `scripts/gen-i18n.ts` erzeugt daraus `Core/I18nCatalogs.swift`
  (die CI prüft mit `--check`, dass sie aktuell ist). **Server:** `tr(user, key)`, `voiceOf(user)`, `dayFor(user, ymd)` aus `server/src/locale.ts`.
- `voice(tone, locale)` bleibt als typisierter Code (Funktionen mit Varianten): `voice.de.ts` und `voice.en.ts` sind vollständig,
  die übrigen Sprachen überschreiben in `voice.more.ts` nur, was sie haben (Rest: Englisch).
- Einstellungen `user.settings.locale` und `country`; bestehende Konten sind per Migration `de`/`AT`, neue starten mit der
  Browser-/Gerätesprache (sonst Englisch). `STELLA_DEFAULT_LOCALE` gilt für Konten ohne Eintrag.
- Der System-Prompt der KI ist englisch und enthält die Regel „Always reply in {Sprache}“; Whisper bekommt die Sprache als Hinweis.
- **Kurznotizen ohne KI:** Deutsch (`parser.ts`) und Englisch (`parser.en.ts`). Für alle anderen Sprachen geht die Nachricht an Haiku.
- Noch nicht umgestellt: die Dateien in `OPEN` in `shared/src/i18n/jsx.test.ts` (Web) und die meisten iOS-Views.

## 0d. Zwei Editionen (Plan: `docs/plan/stella-students.md`)

Stella gibt es in zwei Apps mit **einem** Server, **einer** Datenbank, **einem** Stripe und **einem** VPS:

| Edition | App | Adresse | Repo |
|---|---|---|---|
| `life` | Stella (Alltag, Beruf, Haushalt) | `stella.evolsior.com` | dieses Repo |
| `students` | Stella for Students (Schule, Lehre, Studium) | `students.stella.evolsior.com` | `zazafnr/Stella-for-Students` |

Begriffe (überall gleich benutzen): **Edition**, **Edition-Plugin** (Code der Students-Edition, den der Server lädt),
**Kern-Spiegel** (`core/` im Students-Repo, eine eingecheckte Kopie dieses Repos).

Entscheidungen:
1. Konten sind getrennt und gehören zu genau einer Edition (`users.edition`). Anmeldung auf der falschen Oberfläche wird abgelehnt.
2. Der Server ist ein Prozess. Die Students-Funktionen kommen als **Edition-Plugin** über feste Einhängepunkte
   (`server/src/plugin-api.ts`, `server/src/editions/registry.ts`). Fehlt das Plugin, läuft das normale Stella vollständig.
3. Der Schul-Code zieht in das Students-Repo (`server-plugin/`). Dieses Repo bleibt der Kern und das normale Stella.
4. Änderungen am Kern passieren nur hier; das Students-Repo spiegelt sie mit `npm run sync:core`.
5. Normales Stella: Kalender statt Stundenplan; Prüfungen und Lernpläne bleiben mit erwachsenem Vokabular.
6. Keine Gamification, auch nicht bei Lernkarten.

### Edition-Schnittstelle (Paket 1)

- **`server/src/plugin-api.ts`** bündelt, was ein Plugin benutzen darf (`db`, `getUser`, `perform`, `record`, `notify`, `complete`, `getSecret`/`setSecret`, `tr`, `enqueueJob`, `config`, Typen).
  Ein Plugin importiert vom Kern **nur Typen**; die Laufzeit-Teile reicht der Server beim Laden herein: `export default (api: PluginApi) => EditionPlugin`.
  So gibt es genau eine Datenbank und einen Scheduler, auch wenn das Plugin als Submodul aus einem anderen Ordner kommt.
- **`server/src/editions/registry.ts`** definiert die Einhängepunkte und die Sammel-Funktionen, über die der Kern sie aufruft (`pluginLessons`, `pluginHints`, `pluginTools` …):
  `migrations` (eigener Zähler in `edition_migrations`, `PRAGMA user_version` bleibt dem Kern) · `routes` · `tools` · `prompt` · `parser` ·
  `context` (Stunden, geschätzte Belegung, nächste Stunde) · `hints` · `briefing` · `stellaPlan` · `quickActions` · `scheduler` (Jobs, periodische Abgleiche) ·
  `catalog` (eigene i18n-Schlüssel) · `settings` · `onboarding` · `ical` · `integrations` · `onItemCreated`.
- **Laden** (`editions/load.ts`): `STELLA_EDITION_STUDENTS=off` → kein Plugin; Pfad → dieses Plugin; nicht gesetzt → `editions/students/server-plugin`, wenn vorhanden,
  sonst das **eingebaute Schul-Plugin** (`editions/school.ts`, bis Paket 3 – die Module liegen noch in diesem Repo). Ohne Plugin läuft das normale Stella vollständig (Test in `editions.test.ts`).
- **Konten**: `users.edition` (`life` | `students`, bestehende Konten bleiben `life`). Die Oberfläche einer Anfrage kommt aus dem Host (`students.…`), dem Feld `edition` oder dem Header `x-stella-edition`.
  Anmeldung auf der falschen Oberfläche → `409` mit `code: 'wrong_edition'`, `edition` und `url` (nie eine Sitzung); Anmelde-Links für Konten der anderen App werden nicht verschickt (ohne zu verraten, dass es das Konto gibt).
  `GET /api/me` liefert `edition` und `editionUrl`; `GET /api/edition` beschreibt, was die Plugins an Einstellungen und Einführung beisteuern.
- **Mails**: Absendername, Betreff, Kopf und Fuß nennen das Produkt der Edition (`Stella` / `Stella for Students`); die Kataloge sagen weiter nur „Stella“, `brandText()` ersetzt es.
### Stand der Students-Pakete (Endstand dieser Runde)

- **Kalender** (Paket 7, Kern): `shared/src/calendar.ts` (reine Logik), `GET /api/calendar`, Oberfläche in `web-core/src/calendar/` (Monat, Woche, Tag; Ziehen, Dehnen, Rückgängig). Ersetzt im normalen Stella den Stundenplan.
- **Abos je Edition** (Paket 14): `PLANS_BY_EDITION`, Überschreibungen je Edition gespeichert, Mengen `flashcards` und `notes` neben `ai_message` und `pro_task` (`quotaFor`, `consumeQuota`). Stripe-Preise je Edition und Plan.
- **Nutzungsbudget** (12.2026, ersetzt Nachrichten-Limits): je Abo ein KI-Budget pro Woche in echten Kosten (`weeklyBudgetMicroUsd`
  in `shared/src/plans.ts` = 50 % vom Netto nach USt. und Stripe, vom Jahresabo, ÷ 4,43). `budgetStatus` (`billing.ts`) summiert
  `llm_cost` seit Montag 00:00 (Zeitzone der Nutzerin; Gemini zum Haiku-Preis), Tagesbremse 1/3, Sonnet nur mit 10 % Rest.
  `quotaFor` antwortet in Prozent (`limit` 100) mit `reason` limit/day/homework_only/unavailable. Kund:innen sehen nur Prozent
  und „ca. N× so viel wie …“ (`usageComparison`: Plus gegen Free, Pro/Max gegen Plus); Hinweise bei 75/90 % (`budgetWarningDue`).
- **Uni** (Paket 11, Plugin): Semester, Kurse, Stundenplan per ICS (Zeitzone der Quelle, wiederkehrende Serien über Sommerzeit), Noten mit gewichtetem Schnitt.
- **Lernkarten** (Paket 12, Plugin): Stapel und Karten, Wiederholung in Stufen 1/3/7/16/35 Tage (falsch → Stufe 1), Erzeugen mit KI (höchstens 40 Karten je Aufruf, privat, Quote erst nach Erfolg), Abfrage im Chat, Anstoß in der Lernzeit, Zeile im Briefing.
- **Mitschriften aus Fotos** (Paket 13, Plugin): Tabelle `notes_summaries`, Seiten nacheinander lesen, eine Zusammenfassung, eine Profi-Aufgabe je Mitschrift, Abbrechen räumt auf; weiter als Karten, Prüfungsstoff (Aktion `study_plan.create`) oder über die FreeNotes-Abholung ins Heft.
- **Website** (Paket 15): zwei Karten auf der Startseite, `/stella`, `/stella-students` (siehe `docs/WEBSITE.md`).

### Zwei Repos, ein Server (Paket 2)

- **Kein Git-Submodul.** `git archive` (in `scripts/deploy-vps.sh`) nimmt Submodule nicht mit, und ein gepinnter Stand hinkt der Arbeit am Plugin hinterher.
  Stattdessen klont `scripts/fetch-edition.sh` das Repo `Stella-for-Students` nach `editions/students` (ignoriert in `.gitignore`).
  `STELLA_STUDENTS_REF` wählt Branch, Tag oder Commit (Standard `main`). Das Dockerfile (`--build-arg STUDENTS_REF=…`, `off` = ohne), `deploy/install-vps.sh`
  (holt es, wenn es fehlt) und `scripts/deploy-vps.sh` (packt es in das Archiv) rufen es auf.
- **Kern-Spiegel**: Im Students-Repo liegt unter `core/` eine eingecheckte, schreibgeschützte Kopie von `shared/`, `server/`, (`web-core/` ab Paket 4) und iOS `Core/` + `Design/`.
  `npm run sync:core` (im Students-Repo) erzeugt sie und schreibt `core/CORE_COMMIT`; `--check` schlägt fehl, wenn jemand im Spiegel gearbeitet hat.
  **Änderungen am Kern passieren nur hier.** Danach: hier committen und pushen, im Students-Repo `npm run sync:core`, committen.
- **CI**: `.github/workflows/ci.yml` prüft den Kern (Typen, Tests, iOS-Kataloge) und in einem zweiten Job das Zusammenspiel
  (`STELLA_EDITION_STUDENTS=editions/students/server-plugin npm test` mit dem geholten Plugin).
- Das Plugin darf `null` liefern („noch nichts beizutragen“): dann gilt das eingebaute Schul-Plugin. So bleibt der Server in den Paketen 2 und 3 mit jedem Stand des Plugins lauffähig.
- Laufzeit-Abhängigkeiten des Plugins (z. B. `webuntis`, `otplib`, `playwright`) bleiben in `server/package.json` dieses Repos, bis das Plugin sie selbst mitbringt.

- **Grenze**: eine E-Mail-Adresse gehört zu einem Konto (`users.email` ist eindeutig). Wer beide Apps nutzen will, braucht zwei Adressen; der Hinweis „gehört zu Stella for Students“ kommt dann bei Anmeldung und Registrierung.

## 1. KI-Modell: OpenRouter, automatisch das beste kostenlose (Notfall bzw. ohne Claude-Schlüssel)

**Stimmt das mit den 10 $?** Ja. Laut den offiziellen [OpenRouter-Limits](https://openrouter.ai/docs/api-reference/limits) gilt:
- Mit weniger als 10 $ jemals gekauften Credits: **50 Anfragen pro Tag** an `:free`-Modelle.
- Ab **10 $ einmalig gekauft: 1000 Anfragen pro Tag**. Gezählt werden die *jemals gekauften* Credits, das gilt also dauerhaft, auch wenn das Guthaben später aufgebraucht ist.
- Zusätzlich gilt: höchstens 20 Anfragen pro Minute. Das Limit zählt fürs ganze Konto, nicht pro Modell.
- Kein Minus-Guthaben haben, sonst kommen auch bei Gratis-Modellen Fehler (402).

**Reicht das?** Locker. Kurznotizen („Latein HÜ …“, „was steht an?“, „erledigt“) erledigt Stella *ohne* KI, sie kosten also keine einzige Anfrage. Eine freie Frage braucht 1–3 Anfragen (wegen der Werkzeug-Aufrufe). Selbst mit späterer E-Mail-Sortierung bleibst du weit unter 1000 pro Tag.

**Welches Modell?** Gratis-Modelle kommen und gehen bei OpenRouter fast wöchentlich. Ein fest eingetragenes Modell wäre in ein paar Wochen weg. Deshalb macht Stella es so (`server/src/llm.ts`):
1. Alle 6 Stunden die aktuelle Modell-Liste holen.
2. Nur `:free`-Modelle mit **Tool-Unterstützung** nehmen. Ohne Tools kann die KI keine Einträge anlegen.
3. Nach einer Vorliebe-Liste sortieren (Stand Ende Oktober 2026 gelten laut aktuellen Vergleichen u. a. *Thinking Machines Inkling*, *NVIDIA Nemotron 3 Super* und *Google Gemma 4* als die stärksten freien Modelle), danach nach Kontextlänge.
4. Bei Überlastung (429) oder einem entfernten Modell (404) automatisch das nächste probieren. Als letzte Rettung kommt `openrouter/free`, OpenRouters eigener Router für Gratis-Modelle.

Welche Modelle gerade aktiv sind, siehst du in der App unter **Einstellungen → KI**. Mit `STELLA_MODELS=modell-a,modell-b` in der `.env` legst du die Reihenfolge selbst fest.

**⚠️ Datenschutz:** Manche Gratis-Anbieter speichern Eingaben oder trainieren damit. Für Planer-Einträge ist das egal. Bevor Stella aber **E-Mails** liest, solltest du in den [OpenRouter-Einstellungen](https://openrouter.ai/settings/privacy) Anbieter ausschließen, die mit deinen Daten trainieren. Oder du nimmst für E-Mails ein sehr günstiges bezahltes Modell (Cent-Beträge im Monat).

## 2. „Läuft auch ohne Internet“

Wichtig zu verstehen: Hat dein **Handy** kein Netz, kann es auch deinen VPS nicht erreichen. Dafür gibt es zwei Ebenen:

| Situation | Was passiert |
|---|---|
| Handy offline | Die App startet trotzdem (Service Worker). Planer und Chat-Verlauf liegen im Gerät. Kurznotizen versteht die App sofort selbst, gleicher Parser wie am Server. Nachrichten landen im Postausgang und werden gesendet, sobald wieder Netz da ist. Doppelte Einträge gibt es dabei nicht (`clientId`). |
| Handy aus oder in der Schule im Flugmodus | Der **VPS** arbeitet weiter: Erinnerungen werden pünktlich verschickt, digi4school-Seiten geholt. Die Push-Mitteilung kommt an, sobald das Handy wieder online ist. |
| KI (OpenRouter) nicht erreichbar | Kurznotizen, Erinnerungen und Lernpläne funktionieren weiter, weil sie regelbasiert sind. Nur freie Fragen gehen dann nicht. |

Ein komplett lokales KI-Modell auf dem Handy wäre möglich (z. B. ein kleines Modell über die native App), ist aber langsam und deutlich schwächer. Das lohnt sich erst später.

## 3. Plattformen: eine Codebasis für alles

Gewählt: **PWA (Progressive Web App)** + Server auf dem VPS.
- **Kostenlos.** Eine native iOS-App bräuchte ein Apple-Entwicklerkonto (99 $/Jahr). Ohne Konto laufen selbst installierte Apps nur 7 Tage.
- iPhone, iPad, Mac, Windows und Web aus **einem** Code. Push-Mitteilungen funktionieren auf iOS ab 16.4, wenn die App am Home-Bildschirm liegt.
- Updates sofort, ohne App Store.

Später, wenn nötig: eine **native iOS-App mit Expo (React Native)**. Die Logik in `shared/` lässt sich direkt wiederverwenden. Vorteile: HealthKit direkt, Widgets, Siri, Share-Sheet („Foto der Tafel an Stella“).

## 4. Was iOS und die Social-Media-Apps erlauben (ehrlich)

| Wunsch | Machbar? | Weg |
|---|---|---|
| Kalender | ✅ | Kalender-Abo (eingebaut). Später auch zweiseitig über CalDAV/Google Calendar API |
| Notizen | ✅ | eigene Notes-App über deren API (siehe Fahrplan). Apple Notizen hat keine Schnittstelle |
| E-Mails (2 Konten) | ✅ | IMAP (Gmail, Outlook, GMX …) mit App-Passwort. Stella verschiebt Unwichtiges in den **Papierkorb** statt endgültig zu löschen, damit nichts unwiederbringlich weg ist |
| SMS/iMessage | 🟡 | nur über die Kurzbefehle-Automation „Nachricht empfangen“ (eingebaut). Keine App darf SMS direkt lesen |
| Anrufliste | ❌ auf iOS | Apple erlaubt keiner App Zugriff, und es gibt auch keinen Kurzbefehl-Auslöser für Anrufe. Auf Android ginge es |
| Schritte, Schlaf | ✅ | Kurzbefehl schickt die Health-Daten täglich (eingebaut). Mit nativer App direkt über HealthKit |
| Instagram | 🟡 | keine Schnittstelle für private Konten. Möglich: **Benachrichtigungs-E-Mails** von Instagram auswerten (wer hat geliked, kommentiert, geschrieben). Das klappt, sobald die E-Mail-Anbindung steht. Mit Creator-/Business-Konto gibt es außerdem die offizielle Graph API für Kommentare und Erwähnungen |
| TikTok | 🟡 | wie Instagram über Benachrichtigungs-E-Mails. Eine offizielle API für DMs oder Likes gibt es nicht |
| Snapchat | ❌ | keine Schnittstelle, keine E-Mails. Login-Automatisierung würde Snapchat sofort sperren |

Von Bots, die sich mit deinem Passwort in Instagram, TikTok oder Snapchat einloggen, rate ich klar ab: Das verstößt gegen deren Regeln, und dein Konto wird sehr wahrscheinlich gesperrt.

## 5. Schulbücher (scook, digi4school) einrichten

Keiner der Anbieter hat eine offizielle Schnittstelle. Stella steuert deshalb einen unsichtbaren Browser: Sie öffnet das Buch, tippt die Seitenzahl ins Seitenfeld („45 / 236“) und schneidet nur die Buchseite aus.
1. Einstellungen → Schulbücher → bei **scook** bzw. **digi4school** einloggen. Klappt der Login nicht (z. B. Microsoft-/Schul-Login): am PC einloggen, mit der Chrome-Erweiterung „Cookie-Editor“ die Cookies als JSON exportieren und bei Stella einfügen.
2. Unter **Fach → Buch** den Link des Buchs eintragen, z. B. `https://scook.at/produkt/d85c6530-…` für *Nouvelles Perspectives A2+* → Fach „Französisch“, Anbieter „scook“.
3. **Testen**: Fach wählen, Seite 45 → „Seite holen“. Zeigt das Bild eine andere Seite, den Seitenversatz anpassen. In deinem scook-Buch stimmt die Viewer-Seite mit der gedruckten überein (45 = „quarante-cinq“), Versatz also 0.

## 6. HÜ-Autopilot & FreeNotes

Ablauf: Kurznotiz oder Foto → Stella holt die Buchseite → ein **Bildmodell** (automatisch das beste kostenlose bei OpenRouter) löst die Aufgabe → Ergebnis im **Heft-Format von FreeNotes** (`__S. 45 Nr. 16__`, Ergebnisse `==x = 4==`, kurze Zeilen) → **FreeNotes** holt es ab und schreibt es mit deiner Handschrift-Engine als echte, radierbare Pencil-Striche ins Fach-Heft. Danach ist die HÜ erledigt, und am Vorabend schreibt Stella nur noch „✅ Französisch HÜ erledigt“.

Gut zu wissen:
- **Wann es im Heft steht:** FreeNotes kann auf dem iPad nicht im Hintergrund laufen. Es schreibt beim nächsten Öffnen der App, solange gerade kein Heft offen ist, und danach alle 5 Minuten.
- **Qualität:** Gratis-Bildmodelle lesen Buchseiten gut, sind aber nicht fehlerfrei. Wenn eine Lösung nicht passt, im Chat „Französisch HÜ nochmal lösen“ schreiben oder mit `STELLA_VISION_MODELS` ein stärkeres Modell festlegen.
- Ausschalten: Einstellungen → Schulbücher → HÜ-Autopilot.

## 7. Stella als Assistentin: Lagebild, Aktionen, Gedächtnis

Stella soll sich nicht wie ein Chatbot anfühlen, sondern Zusammenhänge sehen und Arbeit abnehmen.
Drei Bausteine tragen das – alles Weitere (Briefing, Hinweise, Wochenplan) baut darauf auf.

**Lagebild** (`server/src/context.ts`) – eine Sicht auf die nächsten Tage: Stunden mit Entfall,
Einträge, Tests mit Lernstand, überfällige Dinge, wichtige Nachrichten, Gedächtnis und die **freien
Zeitfenster** (Schule, Routinen und Termine sind belegt). Kommt ohne KI aus. Der Chat-Agent bekommt es
komplett in den Prompt; Briefing, Hinweise und Wochenplanung lesen dieselbe Quelle.

**Aktionen mit Rechte-Stufen** (`server/src/actions.ts`) – alles, was Stella *tut*, ist eine benannte
Aktion (Eintrag anlegen/verschieben/löschen, Lernplan, HÜ lösen, sich etwas merken) mit Protokoll und
7 Tage „Rückgängig“. Je Bereich gilt eine Stufe: *selbst · melden · fragen · nie*.
- Was der Nutzer im Chat verlangt, ist Zustimmung → wird ausgeführt (außer „nie“).
- Was Stella von sich aus tut (Autopilot, Gelerntes, später Hinweise), folgt der Stufe; „fragen“
  erzeugt eine Karte mit Ja/Nein im Chat. „mach das rückgängig“ nimmt die letzte Aktion zurück.

**Gedächtnis** (`server/src/memory.ts`, `learning.ts`) – Fakten pro Nutzer (Personen, Routinen mit
Wochentag und Uhrzeit, Vorlieben, Schule, Ziele). Stella lernt selbst: im Chat über das Werkzeug
`remember`, und einmal pro Nacht (2–5 Uhr) aus allen Nachrichten des Tages – auch denen, die ohne KI
verarbeitet wurden. Routinen mit Zeiten gelten im Lagebild als belegt. Der Nutzer sieht und ändert
alles unter „Was Stella über dich weiß“.

**Modelle pro Aufgabe** – Gratis-Modelle für die Masse; mit `STELLA_HEAVY_MODELS` /
`STELLA_HEAVY_VISION_MODELS` bekommen schwere Aufgaben (HÜ lösen, mehrstufige Ketten) zuerst ein
stärkeres Modell. Bezahlmodelle zählen nicht zum Gratis-Tageslimit.

**Hinweise – „Was hast du vergessen?“** (`server/src/hints.ts`) – Regeln über das Lagebild, ohne KI:
Test ohne Stoff, Test ohne Lernplan, verpasste Lerneinheit (mit freiem Ersatztermin), überfällige
HÜ, Stunde entfällt aber die HÜ dafür steht noch drin, HÜ ohne Foto/Buch, zu viel auf einmal.
Jeder Hinweis hat einen stabilen Schlüssel (kommt nie doppelt) und meist einen fertigen
Vorschlag, der über die Rechte-Stufen läuft. Wichtige kommen sofort (nicht nachts, max. 3 Pushes
am Tag), der Rest im Briefing. „Passt schon“ blendet einen Hinweis dauerhaft aus.

**Morning Briefing** (`server/src/briefing.ts`) – Schule mit Entfall, heute fällig, Eingeplantes
und Routinen, morgen fällig (mit Stand), was Stella über Nacht erledigt hat, wichtige Nachrichten,
dann die Hinweise als eigene Karten. Zeit: automatisch 45 min vor der ersten Stunde, fest oder aus.
Im Chat jederzeit mit „Briefing“, die Hinweise allein mit „Hab ich was vergessen?“.

**Natürliche Sprache** (`shared/src/parser.ts`, `server/src/assistant.ts`) – ohne KI erkannt:
verschieben („verschieb die Mathe HÜ auf Montag“), absagen/löschen, Erinnerungen („erinnere mich
in 2 Stunden an …“, eigene Art `reminder`), „merk dir, dass …“, „vergiss …“, Korrekturen („nein,
Donnerstag“) und Alltagstermine. Jede Bestätigung hat „Rückgängig“. Alles andere geht an die KI.

**Intelligente Inbox** (`server/src/mail.ts`) – die Mail-Analyse liefert Kategorie, Grund
(„Klassenvorstand“), Frist und ob eine Antwort nötig ist. Fristen werden je nach Planer-Recht
eingetragen oder vorgeschlagen. Antworten entwirft die KI (Sie-Form bei Schule und Ämtern),
gesendet wird über SMTP – immer erst nach ausdrücklichem „Senden“ (Bereich `mail_send`, heikel:
nur „fragen“ oder „nie“). Oben in der Inbox: „Wichtig für dich“.

**Plan my week** (`server/src/weekplan.ts`) – verteilt Lernen für Tests, HÜs und Abgaben auf die
freien Zeitfenster aus dem Lagebild. Regeln statt KI: Test 3 Einheiten à 45 min (Schularbeit 4),
HÜ 30 min am Vortag, Abgabe 2×60 min; Start zur Viertelstunde, 10 min Puffer, höchstens 2 h pro
Schultag (2,5 h am Wochenende), nichts am Testtag, am Vortag „Alles wiederholen“, Dringendes
zuerst. Die Lernzeit kommt aus dem Gedächtnis („lernt lieber abends“) oder den Einstellungen; nur
langen Stoff teilt die KI in Lerneinheiten. Übernehmen ist die Aktion `week_plan.apply` (mit
Rückgängig), im Chat („Plan meine Woche“) immer als Karte. Sonntag 18–20:30 bietet Stella den Plan
für die neue Woche von selbst an. Verpasste Blöcke plant sie neu ein, wenn sie den Planer ändern
darf – sonst bleibt es beim Hinweis.

**Ziele** (`server/src/goals.ts`, Tabellen `goals` und `goal_logs`) – „Ich will 3x pro Woche laufen
gehen“ liest Groq als JSON heraus (Rückfall ohne KI: Muster im Satz), `goal.create` legt es mit
Karte und Rückgängig an. „War heute 5 km laufen“ ordnet Stella über den Namen, dann über die
Einheit und zuletzt per Groq dem Ziel zu (`goal.log`; bei zwei Zielen mit gleicher Einheit fragt
sie nach, statt zu raten). Gezählt wird immer Montag bis Sonntag gegen das Wochenziel, dazu der
Verlauf der letzten 8 Wochen – bewusst ohne Punkte, Serien oder Abzeichen. Stella unterstützt
mit einer Erinnerung zur gewählten Zeit (einmal am Tag), dem Wochenrückblick im Sonntags-Briefing,
Zeitblöcken im Wochenplan (`PlanBlock.why = 'goal'`, nur bei Zielen mit „Minuten pro Einheit“;
übernommen werden sie als To-dos), einem Hinweis nach 14 Tagen ohne Eintrag und dem einmaligen
Angebot, Gedächtnis-Einträge der Kategorie „Ziel“ in echte Ziele umzuwandeln.

**Ausgaben** (`server/src/finance.ts`, Tabellen `transactions`, `merchant_categories`, `budgets`) – ein
Apple-Kurzbefehl („Transaktion“ aus Wallet → Inhalte von URL abrufen) schickt jede Kartenzahlung an
`POST /api/ingest/<token>/payment`. Gespeichert werden nur Betrag, Händler und Kartenname, nie
Kartennummern. Die Kategorie kommt zuerst aus der eigenen Zuordnung des Händlers (auch das, was Groq
früher gelernt hat), dann aus festen Regeln für bekannte Händler, erst danach fragt Groq – einmal pro
neuem Händler, das Ergebnis wird gemerkt. Wer eine Kategorie ändert, ändert sie für den ganzen Händler.
Dieselbe Zahlung innerhalb von 2 Minuten zählt einmal. Dazu: Monatsbudget je Kategorie (Hinweis ab 80 %
und bei 100 %), Abo-Erkennung (gleicher Händler und Betrag im Monatsabstand), im Chat „Wie viel hab ich
diese Woche ausgegeben?“ als Karte und das KI-Werkzeug `spending_summary`. Die Funktion gehört zum Profil
(„Finanzen“) und ist ohne Profil aus.

**Was Stella vorhat** (`server/src/stellaplan.ts`) – eine Liste aus den vorhandenen Quellen statt einer
neuen Datenhaltung: Morning Briefing, Sonntags-Wochenplan, Erinnerungen und Lerneinheiten der nächsten
7 Tage, Daueraufträge, Ziele mit Check-in, die drei Automatiken (Werbung löschen, HÜ-Autopilot,
nächtliches Lernen) und offene Vorschläge. Jeder Eintrag bringt seine Steuerung mit (Ein/Aus, Uhrzeit,
Löschen, Ja/Nein, Link zu „Was Stella selbst darf“); `POST /api/stella/plan/:id` setzt sie um und
schreibt eine Aktion ins Protokoll – deshalb geht „Rückgängig“. **Daueraufträge** („erinnere mich jeden
Montag an den Müll“) sind normale Erinnerungen mit `items.recurrence` (`daily`, `weekly:1,3`,
`monthly:15`): nach dem Erinnern – oder wenn man sie abhakt – rückt der Eintrag zum nächsten Termin vor
und plant die nächste Erinnerung (`advanceRecurring`); pausiert sind sie ohne Erinnerung.

## 8. Fahrplan

> **Stella v2** (Registrierung für alle Lebenslagen, Groq, Chats nach Tagen, Sprache, Listen, Ziele,
> Ausgaben, „Was Stella vorhat“) steht Paket für Paket in [`docs/plan/stella-v2.md`](plan/stella-v2.md).
> Ausgeliefert wird mit `scripts/deploy-vps.sh`.
>
> **Stella v3** (Claude-Modelle mit Kosten-Router, acht Sprachen, neue E-Mails, Anmelde-Link, Abos mit Limits,
> Wetter-Animationen, Telegram, News, Alltagsaufgaben, Bildschirmzeit) steht Paket für Paket in
> [`docs/plan/stella-v3.md`](plan/stella-v3.md). **Finanzen** sind dort vorerst ausgeblendet
> (`STELLA_FEATURE_FINANCE=true` schaltet sie wieder ein; Code, Tabellen und Tests bleiben).

### Kanäle: Telegram heute, WhatsApp später (v3, Paket 10)

- `server/src/channels/channel.ts` beschreibt einen Kanal (`send`), `deliver.ts` entscheidet mit `notify()`, wohin Stella von sich aus schreibt
  (`settings.notifyVia`: `push` und/oder `telegram`). Briefing, Hinweise, Erinnerungen, Ziele, Hausübungen, WebUntis und Wochenplan gehen darüber.
  Ist Telegram gewählt, aber nicht verknüpft oder fehlgeschlagen, kommt die Nachricht trotzdem als Push an. Die Mail-Pipeline (`inbound.ts`) bleibt, wie sie ist.
- **Telegram:** Bot-Token unter Einstellungen → Server (verschlüsselt, Bereich `__system__`). Beim Speichern setzt der Server den Webhook
  `/api/channels/telegram/webhook` mit zufälligem `secret_token`; der Header `X-Telegram-Bot-Api-Secret-Token` wird bei jeder Anfrage geprüft (sonst 401).
- Verknüpfen: Einmal-Token (10 Minuten, nur der Hash liegt in `channel_tokens`) → `https://t.me/<Bot>?start=<token>` → `/start <token>` legt `channel_links` an.
  `/stop` oder „Trennen“ in der App entfernt sie.
- Eingehend: Text → `handleChat`, Sprachnachricht (OGG) → `handleAudio` (inkl. Aufräumen aus Paket 9), Foto → Anhang → `handleChat`. Die Nachrichten
  stehen in derselben Tages-Konversation wie in der App, markiert mit `via = 'telegram'` (in der App ein kleines Symbol). Limits der Abos gelten gleich.
  Telegram-Wiederholungen werden über die `update_id` erkannt, Aktualisierungen je Chat nacheinander verarbeitet.
- Ausgehend: Markdown → Telegram-HTML (alles wird escaped), Aktionskarten als Inline-Knöpfe (Ja / Nein / Rückgängig → `approve` / `reject` / `undo`),
  höchstens eine Nachricht pro Sekunde und Chat. Unbekannte Chats bekommen höchstens drei Erklärungen pro Stunde.

**WhatsApp (nur vorbereitet, `channels/whatsapp.ts`):**
- Meta erlaubt allgemeine KI-Assistenten in der EU nur vorläufig (seit 2026, 12 Monate) und gegen eine Gebühr pro Nachricht.
- Proaktive Nachrichten brauchen von Meta freigegebene Vorlagen (etwa 2–5 Cent pro Stück).
- Nötig wären die Meta-Unternehmensverifizierung und eine eigene Nummer.
- Wenn es kommt, dann nur ab Pro.

### Alltagsaufgaben (v3, Paket 12)

- Stella **kann nicht selbst buchen, kaufen oder bezahlen** und sagt das offen (Prompt und Karte). Sie findet, vergleicht und bereitet vor.
- `server/src/errands/`: `restaurants.ts` (Overpass, gleicher Zwischenspeicher und gleiche Bremse wie `places.ts`; Entfernung, „zur Wunschzeit offen“), `booking.ts`
  (erkennt TheFork, OpenTable, Quandoo, resmio, Bookatable, Tablein und Google „Reservieren“ auf der Webseite des Lokals; Abruf mit Schutz vor internen Adressen),
  `place.ts` (zuletzt bekannter gerundeter Ort, sonst Nachfrage mit der Standort-Karte), `routes.ts` („In den Planer“ legt einen Termin über die Rechte-Stufen an, mit „Rückgängig“).
- Agent-Werkzeuge `find_restaurants`, `booking_options`, `report_availability` plus die Server-Werkzeuge `web_search` und `web_fetch` von Claude (je höchstens 3 Nutzungen)
  gibt es nur in der Profi-Stufe (Sonnet), nur bei einer Alltagsaufgabe (`ERRAND_RE` im Router) und nur ab Plus (`webTasks`). Free bekommt einen Hinweis, ohne dass ein Modell läuft.
- Karten `restaurants`, `availability` und `location_ask` erscheinen in Web, iOS und (als Text mit Knöpfen) in Telegram. „Lagernd“ oder „bestellbar“ nur mit Quelle, sonst „unklar“.
- Händler-Adapter (`server/src/stores/`) sind bewusst nicht gebaut: erst, wenn die Websuche bei einer großen Kette nachweislich versagt.

### News im Briefing (v3, Paket 11)

- `server/src/news/`: `sources.ts` (Katalog), `feed.ts` (RSS/Atom/RDF lesen, Themen, Feed-Suche), `cluster.ts` (Gruppen), `store.ts` (Abruf alle 30 Minuten, ETag, Löschen nach 3 Tagen),
  `digest.ts` (Auswahl und Kurzfassung durch Haiku), `ask.ts` (Frage am ersten Tag), `routes.ts` (Einstellungen, Lieblingszeitung).
- Gespeichert werden nur Titel, Teaser und Link (`news_items`). Eigene Feed-Adressen der Nutzer werden gegen interne Adressen geschützt (`net.ts`, SSRF).
- Quellen, Prüfung der Feeds und Nutzungsbedingungen: `docs/news/quellen.md`.

### Abos und Limits (v3, Paket 5)

- Abos: Free, Plus (8 €), Pro (15 €), Max (35 €) – Definition und Startwerte in `shared/src/plans.ts`, Überschreibungen
  (Einstellungen → Server → „Abos und Limits“) liegen verschlüsselt im System-Bereich und gelten sofort.
- Zähler: `usage_counters` pro Nutzer und Tag bzw. Monat in der Zeitzone der Person. KI-Nachrichten und Profi-Aufgaben
  werden in `assistant.ts` vor dem Modellaufruf geprüft; Hausaufgaben laufen auch im Free-Abo weiter (`homework_only`).
- Bezahlung: Stripe Checkout mit `price_data` direkt im Aufruf (keine Produkte vorab anlegen), Stripe Tax für die Steuer.
  Der Webhook `/api/billing/webhook` prüft die Signatur, ist idempotent (`stripe_events`) und liegt bewusst außerhalb des
  Anmelde-Plugins. Ohne Stripe-Schlüssel bleibt alles andere nutzbar; „Upgrade“ zeigt dann einen freundlichen Hinweis.
- Geschenkte Abos (`provider = 'gift'`, optional mit Ablauf) setzt das Admin-Dashboard oder Einstellungen → Server.
- Fehlende Nutzer-Aufgaben (Stripe-Konto, Webhook-URL, Schlüssel) stehen im Bericht zum Plan.

**Phase 1: dieser Stand** ✅
Chat, Kurznotizen (auch offline), Planer, Erinnerungen, Lernpläne, Push, Kalender-Abo, Gesundheit und SMS über Kurzbefehle, digi4school (Kalibrierung offen), automatische KI-Modellwahl.

**Phase 2: Postfach, Schule+** ✅
E-Mail (Gmail, iCloud), Inbox mit Social-Media-Benachrichtigungen, scook, HÜ-Autopilot mit FreeNotes, Fotos im Chat, WebUntis.

**Phase 3: Assistentin** ✅
Lagebild, Aktionen mit Rechte-Stufen und Rückgängig, selbstlernendes Gedächtnis, Hinweise,
Morning Briefing, natürliche Sprache, intelligente Inbox, Plan my week (siehe Abschnitt 7).

**Als Nächstes**
- Arbeitsblätter direkt ausfüllen: Foto → FreeNotes legt den Scan als Seite an und schreibt die Antworten in die Lücken (FreeNotes kann das schon lokal).
- Lernplan-Abfrage: Stella fragt dich in der Lernzeit kurz Vokabeln oder Fragen zum Stoff ab.
- Chat-Befehl „nochmal lösen“ / „Lösung zeigen“.

**Phase 4: Leben**
- Gesundheit: Wasser, Schlaf, Bildschirmzeit. Sanfter Schubs bei zu wenig Bewegung.
- Geburtstage, Abos und Fristen, Einkaufsliste.
- Native iOS-App (Expo) mit Widgets, Siri, HealthKit, Share-Sheet.

## 0c. E-Mails seit v3 (Paket 4)

Alle Mails, die Stella verschickt, kommen aus **Vorlagen** (`server/src/email/`): `layout.ts` (Tabellen-Layout, 600 px, Inline-CSS,
Outlook-Knopf per VML, helle und dunkle Variante, Vorschautext, immer eine Textversion), `templates.ts` (verify-signup,
verify-address, login-link, welcome, stella-reply, unknown-sender, subscription), `markdown.ts` (Stellas Antworten als sicheres HTML),
`undo.ts` und `pages.ts` (signierter „Rückgängig“-Link, 7 Tage; GET zeigt nur eine Bestätigungsseite, erst der Knopf macht es rückgängig).
Texte stehen im Katalog (`email.*`, acht Sprachen). Bilder: `scripts/mail-art.ts` erzeugt PNGs unter `web/public/mail/`
(öffentlich `https://stella.evolsior.com/mail/…`, SVG zeigt Gmail nicht). `sendTemplateMail()` in `mailer.ts` verschickt HTML + Text.
Vorschau: `GET /api/admin/mail-preview/:template?locale=` (Owner) und die Seite „Emails“ im Firmen-Dashboard.
Der Fuß nutzt `STELLA_COMPANY_ADDRESS` (Firmenadresse), `STELLA_IMPRINT_URL`, `STELLA_PRIVACY_URL`.
