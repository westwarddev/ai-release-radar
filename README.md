# AI Release Radar

Eine Android-App, die die wichtigsten KI-Unternehmen beobachtet und automatisch über bedeutende neue Veröffentlichungen informiert (neue Sprach-, Bild-, Video- und Audiomodelle, wichtige Updates und Produkte).

## So funktioniert es (vereinfacht)

```
 Offizielle Blogs & RSS-Feeds
            │
            ▼
 ┌──────────────────────────── Supabase (Cloud, läuft rund um die Uhr) ─┐
 │  Zeitplan (Cron) ──► Scanner ──► Duplikat-Filter ──► Claude Haiku     │
 │   08:00 + 20:00       liest       (bekannte Links     bewertet &       │
 │   + Schnellcheck      Quellen      werden übersprungen) kategorisiert   │
 │                                                          │             │
 │                                           Datenbank ◄────┘             │
 │                                (Titel, Firma, Kategorie, Quelle, Datum) │
 └──────────────────────────────────────────────┬────────────────────────┘
                                                ▼
                                   Push-Nachricht aufs Handy
```

Das Handy und der PC müssen dafür **nicht** eingeschaltet sein.

## Benötigte Konten

| Konto | Wofür | Kosten |
|---|---|---|
| Supabase | Server, Datenbank, Zeitplan | kostenlos (Free Plan) |
| Anthropic Console | KI-Bewertung mit Claude Haiku | über die monatlichen API-Credits des Claude-Ultra-Abos (200 $/Monat), Verbrauch voraussichtlich unter 1 $ pro Monat |
| Expo (erst Phase 3) | Push-Benachrichtigungen | kostenlos |

## Fortschritt

### Phase 1 – Backend

- [x] Schritt 1: Supabase-Konto und Projekt erstellen (Projekt `ai-release-radar`, ID `zcrcoonjjvboxksamham`, Region EU/Irland)
- [x] Schritt 2: Supabase-Werkzeug (CLI) anmelden (`npx.cmd supabase login`) und Projekt verknüpfen
- [x] Datenbank-Tabellen anlegen und Zugriffsschutz testen
- [x] Schritt 3: API-Credits des Claude-Abos mit einer Console-Organisation verknüpfen (claude.ai → Settings → Billing → API credits). Kein Guthaben kaufen, Auto-Reload aus: Wenn die Credits verbraucht sind, stoppt die API, statt etwas zu berechnen.
- [x] Schritt 4: Arbeitsbereich `ai-release-radar` mit Ausgabenlimit, API-Schlüssel als Supabase Secret `ANTHROPIC_API_KEY`
- [x] Quellen konfigurieren (9 offizielle Quellen, 6 von 7 Firmen – siehe „Quellen“)
- [x] Scanner mit Claude-Haiku-Bewertung (Edge Function `scan`)
- [x] Zeitplan 08:00 / 20:00 Uhr (deutsche Zeit) + Schnellcheck alle 15 Minuten
- [x] Push-Benachrichtigungen vorbereitet (Expo Push Service; Handy-Anmeldung folgt in Phase 3)
- [x] Tests mit Beispieldaten und echten Quellen
- [x] Freigabe von Phase 1 (11.12.2026) – Midjourney bleibt vorerst ohne Quelle und wird ergänzt, sobald es eine offizielle gibt

### Phase 2 – UI-Konzept (PNG)

- [x] UI-Konzept v1 (`design/ui-konzept-v1.png`, Quelle: `design/ui-konzept-v1.html`) – 5 Screens + Designsystem, Inhalte sind echte Releases aus dem Backend
- [x] 4 weitere Designrichtungen zur Auswahl (`design/varianten/`): A Editorial, B Console, C Soft Layers, D Radar – plus Vergleich der Startscreens (`design/varianten/vergleich-startscreens.png`)
- [x] Richtung ausgewählt: **C · Soft Layers** (`design/varianten/C-soft-layers.png`, Quelle `C-soft-layers.html`) – geschichtete Flächen, große Radien, schwebende Pill-Navigation, Schrift Plus Jakarta Sans, Grün #3DDC97
- [x] Design ausdrücklich freigegeben (12.12.2026)

Das PNG wird aus der HTML-Datei mit Microsoft Edge (headless) erzeugt:

```bash
"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --hide-scrollbars --force-device-scale-factor=1.5 --window-size=2600,2288 --virtual-time-budget=15000 --screenshot="design\ui-konzept-v1.png" "design\ui-konzept-v1.html"
```
### Phase 3 – Mobile App

Die App liegt im Ordner `mobile/` (React Native, Expo SDK 58, TypeScript, Expo Router).

- [x] Expo-Projekt angelegt, Design C als Bausteine umgesetzt (Farben, Schrift Plus Jakarta Sans, Icons, schwebende Navigation)
- [x] Supabase angebunden (nur Lesezugriff mit öffentlichem Schlüssel; Daten laden, Pull-to-Refresh, Aktualisierung beim Öffnen)
- [x] 5 Screens: Start, Releases (Suche, Kategorie-Filter, „nur wichtige“), Detail, Kategorien, Einstellungen
- [x] Lade-, Leer- und Fehlerzustände
- [x] Push-Anmeldung vorbereitet (Einstellungen werden ans Backend übertragen; Antippen einer Push-Nachricht öffnet das Release)
- [x] App-Symbol und Startbildschirm (Radar-Logo)
- [x] Code auf GitHub: https://github.com/westwarddev/ai-release-radar (öffentlich – ohne Geheimnisse)
- [x] In-App-Updates über GitHub Releases (Einstellungen → App → „Prüfen“, Hinweis auf dem Startscreen)
- [x] Schritt 1: „Expo Go“ auf dem Handy installieren und App per QR-Code testen
- [x] Schritt 2: Expo-Konto angelegt (Projekt `@lucasx77/ai-release-radar`)
- [x] APK 1.0.0 gebaut und veröffentlicht: https://github.com/westwarddev/ai-release-radar/releases/tag/v1.0.0
- [ ] Schritt 3: Firebase-Projekt für Android-Push (kostenlos)
- [ ] Schritt 4: App als APK bauen und installieren

#### App starten (Entwicklung)

```bash
npx.cmd expo start
```

Im Ordner `mobile/` ausführen, dann den QR-Code mit der App „Expo Go“ scannen (Handy und PC im selben WLAN).

Wichtige Dateien:

| Datei | Inhalt |
|---|---|
| `mobile/app.json` | App-Name, Symbol, Backend-Adresse und öffentlicher Schlüssel |
| `mobile/src/app/` | Screens (Expo Router): `(tabs)/index`, `releases`, `kategorien`, `einstellungen`, `release/[id]` |
| `mobile/src/theme/tokens.ts` | Farben, Schatten, Schriften aus Design C |
| `mobile/src/data/radar.tsx` | Laden der Daten aus Supabase |
| `mobile/src/data/settings.tsx` | Einstellungen + Push-Anmeldung |

#### Updates in der App

Die App fragt beim Start und auf Knopfdruck (Einstellungen → App → „Prüfen“) das neueste **GitHub Release** von `westwarddev/ai-release-radar` ab. Ist dessen Version (Tag `v1.0.1` usw.) höher als die installierte, lädt sie die angehängte APK herunter und öffnet die Android-Installation. Beim ersten Mal fragt Android, ob „Release Radar“ Apps installieren darf (Berechtigung `REQUEST_INSTALL_PACKAGES`).

Ein Update veröffentlichen: Version in `mobile/app.json` erhöhen, APK bauen und als Release mit angehängter `.apk` veröffentlichen (Skript folgt mit dem APK-Bau).

Der öffentliche Supabase-Schlüssel in `app.json` ist bewusst in der App: Er erlaubt nur das Lesen der freigegebenen Tabellen und die Push-Anmeldung. Der Anthropic-Schlüssel und der Server-Schlüssel liegen ausschließlich in Supabase.

### Phase 4 – Testen und Fertigstellen

## Der Scanner im Detail

Die Edge Function `supabase/functions/scan` erledigt bei jedem Lauf vier Dinge:

1. **Quellen lesen** – RSS-Feeds bzw. News-Seiten von Firmen ohne Feed (`feeds.ts`).
2. **Neue Artikel speichern** – jeder Artikel bekommt einen normalisierten Link-Schlüssel (`url_key`). Bekannte Artikel lehnt die Datenbank ab, sie werden nie zweimal bewertet.
3. **Bewerten mit Claude Haiku 5.5** (`classify.ts`) – Claude liest die Artikelseite und entscheidet: bedeutende Veröffentlichung? Art (neues Modell, Update, Produkt), Kategorie (Language, Image, Video, Audio, Agents, Other), Wichtigkeit 1–5, kurze deutsche Zusammenfassung. Gespeichert wird nur, was bedeutend ist und mindestens Wichtigkeit 3 hat. Claude fasst nur zusammen, was in der Originalmeldung steht; Quelle und Datum stammen immer aus der Originalquelle.
4. **Push verschicken** (`push.ts`) – neue Veröffentlichungen gehen über den kostenlosen Expo Push Service an angemeldete Handys (je nach Kategorie- und Wichtigkeitseinstellung).

### Zeitplan

| Job | Wann | Was |
|---|---|---|
| `radar-hauptscan` | 08:00 und 20:00 Uhr deutscher Zeit | alle Quellen |
| `radar-schnellcheck` | alle 15 Minuten (:05, :20, :35, :50) | die wichtigsten Quellen – für zeitnahe Erkennung großer Releases |
| `radar-aufraeumen` | sonntags 03:30 UTC | alte Zeitplan-Protokolle löschen |

pg_cron rechnet in UTC. Der Hauptscan startet deshalb zu allen vier möglichen UTC-Stunden, und die Datenbankfunktion `private.trigger_scan()` lässt nur 08 und 20 Uhr Berliner Zeit durch. So stimmt es im Sommer und im Winter.

### Duplikatschutz (drei Ebenen)

1. **Gleicher Link** – `url_key` ist eindeutig (ohne `www`, Schrägstrich am Ende, `?utm=…`, `#…`).
2. **Gleichzeitige Scans** – `claim_pending_items()` sperrt Artikel beim Abarbeiten (`for update skip locked`), damit nie zwei Scans denselben Artikel bewerten.
3. **Gleiche Veröffentlichung aus verschiedenen Quellen** – Claude bekommt die Releases derselben Firma der letzten 30 Tage und erkennt, wenn eine zweite Meldung denselben Launch beschreibt. Der Artikel wird dann als Duplikat mit dem vorhandenen Release verknüpft.

### Kostenkontrolle

- Die KI bewertet nur neue Artikel aus den letzten 10 Tagen. Allgemeine Feeds (Google Blog, Meta Newsroom) laufen vorher durch einen kostenlosen Stichwortfilter.
- Höchstens 25 Bewertungen pro Hauptscan bzw. 10 pro Schnellcheck; der Rest folgt im nächsten Lauf.
- **Monatsbudget:** Ab 3 $ Verbrauch im Monat pausiert die KI-Bewertung bis zum Monatswechsel. Einstellbar über das Secret `MONTHLY_AI_BUDGET_USD`.
- Jeder Lauf protokolliert Tokens und Kosten in `scan_runs`.
- Gemessen: etwa 0,0003–0,0005 $ pro bewertetem Artikel. Der erste Komplettlauf über alle Quellen (53 Bewertungen) kostete rund 3 Cent.
- Zusätzlich gilt das Ausgabenlimit des Anthropic-Arbeitsbereichs `ai-release-radar`.

### Quellen

| Firma | Quelle | Art | Schnellcheck |
|---|---|---|---|
| OpenAI | openai.com/news/rss.xml | RSS | ja |
| Anthropic | anthropic.com/news | News-Seite | ja |
| Google DeepMind | deepmind.google/blog/rss.xml | RSS | ja |
| Google DeepMind | blog.google – KI | RSS + Stichwortfilter | ja |
| Google DeepMind | developers.googleblog.com | RSS + Stichwortfilter | nein |
| Meta AI | ai.meta.com/blog | News-Seite | ja |
| Meta AI | about.fb.com/news | RSS + Stichwortfilter | nein |
| Runway | runway.com/news | News-Seite | ja |
| Black Forest Labs | bfl.ai/blog | News-Seite | ja |
| Midjourney | – | – | – |

**Midjourney:** Die Website blockiert automatische Abrufe (Bot-Schutz), und die Update-Seite ist nur für Mitglieder sichtbar. Eine öffentliche offizielle Quelle gibt es derzeit nicht.

Beim allerersten Abruf einer Quelle werden nur Artikel mit belegbarem, aktuellem Datum bewertet. So landen keine alten Meldungen als „neu“ in der App.

Neue Quelle hinzufügen: eine Zeile in `public.sources` (für News-Seiten mit `link_pattern`, einem regulären Ausdruck für Artikel-Links).

## Tests

```bash
npm test
```

Testet die Lese-, Datums-, Filter- und Duplikat-Logik mit Beispieldaten aus `tests/fixtures/` (ohne Internet).

Die KI-Bewertung lässt sich ohne Speichern prüfen: Die Funktion `scan` nimmt im Modus `classify-test` Beispielmeldungen (`tests/classify-samples.json`) oder IDs bereits gefundener Artikel entgegen und gibt nur Claudes Urteil zurück.

## Nützliche Befehle (im Projektordner)

```bash
npx.cmd supabase db push --remote
```

Spielt neue Datenbank-Migrationen ein (`supabase/migrations/`).

```bash
npx.cmd supabase functions deploy scan --no-verify-jwt --use-api
```

Lädt die Scan-Funktion neu hoch. `--no-verify-jwt` ist richtig so: Die Funktion prüft selbst, ob der Aufruf vom Zeitplan (geheimer Auslöser im Vault) oder mit dem Server-Schlüssel kommt.

## Datenbank

Das Schema liegt in `supabase/migrations/`. Es gibt diese Tabellen:

| Tabelle | Inhalt | App darf |
|---|---|---|
| `companies` | beobachtete Unternehmen | lesen |
| `sources` | Quellen (RSS-Feeds, News-Seiten) je Unternehmen, inkl. Zustand des letzten Abrufs | lesen |
| `releases` | bedeutende Veröffentlichungen mit Kategorie, Wichtigkeit (1–5), Originalquelle und Datum | lesen |
| `scan_runs` | Protokoll jedes Scans inkl. KI-Verbrauch und Kosten | lesen |
| `source_items` | jeder je gefundene Artikel mit Status und Begründung der KI | – |
| `push_devices` | Push-Tokens der Handys | – (nur Anmeldung über `register_push_device`) |

Schreiben dürfen ausschließlich die Server-Funktionen. Die Funktion `register_push_device` ist bewusst ohne Login aufrufbar, damit die App ihren Push-Token anmelden kann. Sie prüft das Token-Format und gibt keine Daten zurück.

## Einstellungen (Supabase Secrets)

| Name | Pflicht | Bedeutung |
|---|---|---|
| `ANTHROPIC_API_KEY` | ja | API-Schlüssel aus dem Anthropic-Arbeitsbereich `ai-release-radar` |
| `MONTHLY_AI_BUDGET_USD` | nein (Standard 3) | Monatsbudget für KI-Bewertungen in US-Dollar |
| `MAX_AGE_DAYS` | nein (Standard 10) | ältere Artikel werden ignoriert |

## Sicherheit

- API-Schlüssel liegen ausschließlich als **Supabase Secrets** auf dem Server – nie in der App und nie in dieser Projektmappe.
- Der Auslöser für den Zeitplan wird in der Datenbank erzeugt und liegt verschlüsselt im Supabase Vault.
- Die App bekommt nur Leserechte auf das, was sie anzeigt (Row Level Security).
- Artikeltexte gelten für Claude als reines Datenmaterial; eingeschmuggelte Anweisungen werden ignoriert (getestet).
- Passwörter und Schlüssel werden nicht in den Chat kopiert.

## Hinweise

- **Pausieren im Free Plan:** Supabase pausiert kostenlose Projekte nach einer Woche ohne Aktivität. Die automatischen Scans rufen das Projekt alle 15 Minuten auf; ob das als Aktivität zählt, wird in Phase 4 überprüft.
