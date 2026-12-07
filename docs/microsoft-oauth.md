# „Mit Microsoft verbinden“ einrichten (Outlook + Outlook-Kalender)

Damit verbinden Kund:innen **Outlook.com, Hotmail, Live** und **Microsoft-365-Konten** (auch Schul- und Firmenkonten) mit
einem Klick: „Mit Microsoft verbinden“ → Konto wählen → „Akzeptieren“. Dieselbe Freigabe deckt Mail (IMAP lesen/sortieren,
SMTP senden) und den Kalender (Termine lesen, über Microsoft Graph) ab. Einmalig nötig: eine App-Registrierung des Betreibers.

## 1. App registrieren

1. [entra.microsoft.com](https://entra.microsoft.com/) → **Anwendungen → App-Registrierungen → Neue Registrierung**.
2. Name `Stella`.
3. Unterstützte Kontotypen: **Konten in einem beliebigen Organisationsverzeichnis und persönliche Microsoft-Konten**.
4. Umleitungs-URI: Plattform **Web**, `https://<deine-domain>/api/oauth/microsoft/callback`
   (die genaue Adresse steht in Einstellungen → Server → „Postfach per Klick“).
5. **Registrieren** → die **Anwendungs-ID (Client)** kopieren.

## 2. Geheimnis erstellen

**Zertifikate & Geheimnisse → Neuer geheimer Clientschlüssel** → Laufzeit 24 Monate → den **Wert** sofort kopieren.
Vor Ablauf ein neues erstellen und auf dem Server tauschen (Kalender-Erinnerung setzen).

## 3. Berechtigungen

**API-Berechtigungen → Berechtigung hinzufügen** (alle *Delegiert*, keine Administratorzustimmung nötig):

| API | Berechtigung | wofür |
|---|---|---|
| Microsoft Graph | `openid`, `email`, `offline_access` | Adresse, dauerhafter Zugang |
| Office 365 Exchange Online („APIs, die meine Organisation verwendet“ → *Office 365 Exchange Online*) | `IMAP.AccessAsUser.All`, `SMTP.Send` | Mails lesen/sortieren, Antworten senden |
| Microsoft Graph | `Calendars.Read` | Termine lesen |

## 4. Herausgeber verifizieren

**Branding & Eigenschaften → Herausgeberdomäne** setzen und mit einem Microsoft-Partner-Konto (MPN, kostenlos) **verifizieren**.
Ohne Verifizierung zeigt Microsoft „nicht überprüft“, und viele Schulen/Firmen blockieren die Zustimmung durch Nutzer:innen.

## 5. Auf dem Server eintragen

In `/etc/stella/stella.env`:

```
MICROSOFT_CLIENT_ID=…
MICROSOFT_CLIENT_SECRET=…
```

Dann `systemctl restart stella`. In der App erscheint **„Mit Microsoft verbinden“**.

## Gut zu wissen

* **Schul- und Firmenkonten**: Manche Organisationen erlauben Nutzer:innen keine Zustimmung für fremde Apps oder haben IMAP/SMTP
  abgeschaltet. Dann meldet Microsoft das beim Verbinden; abhelfen kann nur die IT der Organisation (Zustimmung für „Stella“ erteilen).
* Microsoft tauscht das Refresh-Token bei jeder Erneuerung aus; Stella speichert das neue automatisch (`server/src/oauth.ts`).
* Entziehen: [account.live.com/consent/Manage](https://account.live.com/consent/Manage) (privat) bzw. [myapps.microsoft.com](https://myapps.microsoft.com) (Organisation).
