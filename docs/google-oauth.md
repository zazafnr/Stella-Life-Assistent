# „Mit Google verbinden“ einrichten (Gmail + Google Kalender)

Kund:innen verbinden Gmail mit **einem Klick**: „Mit Google verbinden“ → Google-Konto wählen → „Zulassen“.
Dieselbe Freigabe deckt Mails (lesen, sortieren, in den Papierkorb, Antworten senden) und den Kalender (Termine lesen) ab.
Kund:innen tragen nirgends etwas ein. Dafür braucht der Server **einmalig** einen OAuth-Zugang bei Google.
Das erledigt nur der Betreiber, solange er fehlt, zeigt die App den Knopf einfach nicht an.
Stand der Einrichtung: Web → Einstellungen → Server → „Postfach per Klick“.

## 1. Projekt anlegen

1. [console.cloud.google.com](https://console.cloud.google.com/) öffnen und mit dem Betreiber-Konto anmelden.
2. Projektauswahl → **Neues Projekt** → Name `Stella` → **Erstellen**.

## 2. APIs einschalten

* [Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com) → **Aktivieren** (Stella liest per IMAP, Google verlangt die Freischaltung trotzdem).
* [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com) → **Aktivieren**.

## 3. Zustimmungsbildschirm (Google Auth Platform)

* App-Name `Stella`, Logo, Support-Adresse, Links zu Datenschutzerklärung und Nutzungsbedingungen, autorisierte Domain (z. B. `evolsior.com`).
* Zielgruppe: **Extern**.
* **Datenzugriff → Bereiche hinzufügen:**
  * `openid`, `email`
  * `https://mail.google.com/` (eingeschränkt)
  * `https://www.googleapis.com/auth/calendar.events.readonly` (vertraulich)
* **Zielgruppe → App veröffentlichen** („In Produktion“).

### Verifizierung durch Google (Pflicht für Kund:innen)

`https://mail.google.com/` ist ein **eingeschränkter Bereich**. Solange Google die App nicht geprüft hat:

* zeigt Google beim Verbinden „Diese App wurde nicht überprüft“ (weiter nur über „Erweitert → Weiter zu Stella“),
* können höchstens **100 Konten** die App nutzen.

Für einen sauberen Ablauf deshalb unter **Google Auth Platform → Verifizierungscenter** die Prüfung beantragen:
Begründung je Bereich (Stella sortiert Mails, verschiebt Werbung in den Papierkorb, sendet Antworten nur nach Bestätigung,
liest Termine für die Tagesplanung), ein kurzes Video des Ablaufs und die **CASA-Sicherheitsprüfung** (jährlich, über einen
von Google zugelassenen Prüfer). Das dauert einige Wochen; bis dahin funktioniert alles für bis zu 100 Konten.

> Im Status „Testen“ verfallen Googles Freigaben nach 7 Tagen. Deshalb auch vor der Verifizierung schon „In Produktion“ stellen.

## 4. OAuth-Client erstellen

**Clients → Client erstellen**:

* Anwendungstyp: **Webanwendung**, Name `Stella-Server`.
* **Autorisierte Weiterleitungs-URI:** `https://<deine-domain>/api/oauth/google/callback`
  (die genaue Adresse steht in Einstellungen → Server → „Postfach per Klick“).
* **Erstellen** → Client-ID und Clientschlüssel kopieren.

## 5. Auf dem Server eintragen

In `/etc/stella/stella.env`:

```
GOOGLE_CLIENT_ID=…apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=…
```

Dann `systemctl restart stella`. In der App erscheint jetzt **„Mit Google verbinden“** (Web, PC-App, iOS).
Alte Gmail-Postfächer mit App-Passwort lassen sich dort mit **„Auf Anmeldung per Klick umstellen“** übernehmen.

## Was Stella damit darf

| Bereich | wofür |
|---|---|
| `https://mail.google.com/` | IMAP: neue Mails lesen, einsortieren, Werbung in den Papierkorb, wiederherstellen; SMTP: Antworten senden (nur nach Bestätigung) |
| `calendar.events.readonly` | Termine des Hauptkalenders lesen (7 Tage zurück, 60 voraus), damit Stella sie im Kalender zeigt und bei der Planung freihält |
| `openid email` | die Adresse des Kontos |

Google zeigt beim Zustimmen einzelne Häkchen. Lässt jemand das Mail-Häkchen weg, legt Stella kein Postfach an und bittet um
erneutes Verbinden; ohne Kalender-Häkchen läuft nur die Mail. Stella speichert nur das Refresh-Token, verschlüsselt mit
`STELLA_SECRET`. Entziehen jederzeit unter [myaccount.google.com/permissions](https://myaccount.google.com/permissions).

## Was nicht per Klick geht

* **iCloud** bietet fremden Apps keine Anmeldung an – dort bleibt es beim App-spezifischen Passwort; Stella führt Schritt für Schritt hin.
* **Outlook, Hotmail, Microsoft 365 (auch Schulkonten)**: per Klick über Microsoft, siehe [microsoft-oauth.md](microsoft-oauth.md).
* **Andere Anbieter**: Adresse eingeben – Stella erkennt Google-/Microsoft-Domains am MX-Eintrag und lenkt auf den Klick um;
  sonst holt sie den Server aus der Thunderbird-Datenbank, es bleibt nur das Passwort (`server/src/mail-detect.ts`).
* **digi4school und scook** haben keine offizielle Schnittstelle. In der PC-App und der iOS-App meldet man sich auf der
  **echten Anbieter-Seite** an; Stella übernimmt nur die Sitzung, das Passwort sieht sie nie.
* **WebUntis**: QR-Code aus der Untis-App scannen (iOS-App) – kein Passwort nötig.
