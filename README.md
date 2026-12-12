# Novum

Eine Android-App, die die wichtigsten KI-Unternehmen beobachtet und automatisch über bedeutende neue Veröffentlichungen informiert (neue Sprach-, Bild-, Video- und Audiomodelle, wichtige Updates und Produkte). Bis Version 1.0 hieß die App „AI Release Radar“.

## So funktioniert es (vereinfacht)

```
 Offizielle Blogs & RSS-Feeds
            │
            ▼
 ┌──────────────────────────── Supabase (Cloud, läuft rund um die Uhr) ─┐
 │  Takt (alle 5 Min.) ──► Scanner ──► Duplikat-Filter ──► Claude Haiku  │
 │  „Ist ein Handy dran?“   liest       (bekannte Links     bewertet,     │
 │                          Quellen      werden übersprungen) liest       │
 │                                                    Benchmarks aus     │
 │                                           Datenbank ◄────┘             │
 │                       (Titel, Firma, Kategorie, Benchmarks, Quelle, Datum) │
 └──────────────────────────────────────────────┬────────────────────────┘
                                                ▼
                         Push-Nachricht zu den Prüfzeiten des Handys
```

Das Handy und der PC müssen dafür **nicht** eingeschaltet sein.

## Benötigte Konten

| Konto | Wofür | Kosten |
|---|---|---|
| Supabase | Server, Datenbank, Zeitplan | kostenlos (Free Plan) |
| Anthropic Console | KI-Bewertung und Benchmark-Auslesen mit Claude Haiku | über die monatlichen API-Credits des Claude-Ultra-Abos (200 $/Monat), Verbrauch voraussichtlich wenige Dollar pro Monat |
| Expo | App bauen, Push-Benachrichtigungen | kostenlos |
| Firebase (Google) | Zustellung der Push-Nachrichten auf Android (Firebase Cloud Messaging) | kostenlos (Spark-Tarif, keine Kreditkarte) |
| GitHub | Code und App-Updates (Releases) | kostenlos |

## Fortschritt

### Phase 1 – Backend

- [x] Schritt 1: Supabase-Konto und Projekt erstellen (Projekt `ai-release-radar`, ID `zcrcoonjjvboxksamham`, Region EU/Irland)
- [x] Schritt 2: Supabase-Werkzeug (CLI) anmelden (`npx.cmd supabase login`) und Projekt verknüpfen
- [x] Datenbank-Tabellen anlegen und Zugriffsschutz testen
- [x] Schritt 3: API-Credits des Claude-Abos mit einer Console-Organisation verknüpfen (claude.ai → Settings → Billing → API credits). Kein Guthaben kaufen, Auto-Reload aus: Wenn die Credits verbraucht sind, stoppt die API, statt etwas zu berechnen.
- [x] Schritt 4: Arbeitsbereich `ai-release-radar` mit Ausgabenlimit, API-Schlüssel als Supabase Secret `ANTHROPIC_API_KEY`
- [x] Quellen konfigurieren (9 offizielle Quellen, 6 von 7 Firmen – siehe „Quellen“)
- [x] Scanner mit Claude-Haiku-Bewertung (Edge Function `scan`)
- [x] Zeitplan (seit 1.1: Prüfplan pro Gerät, siehe „Prüfplan“)
- [x] Push-Benachrichtigungen vorbereitet (Expo Push Service)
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
- [x] Code auf GitHub: https://github.com/westwarddev/ai-release-radar (öffentlich – ohne Geheimnisse)
- [x] In-App-Updates über GitHub Releases (Einstellungen → App → „Prüfen“, Hinweis auf dem Startscreen)
- [x] Schritt 1: „Expo Go“ auf dem Handy installieren und App per QR-Code testen
- [x] Schritt 2: Expo-Konto angelegt (Projekt `@lucasx77/ai-release-radar`)
- [x] APK 1.0.0 gebaut und veröffentlicht: https://github.com/westwarddev/ai-release-radar/releases/tag/v1.0.0
- [x] **Version 1.1.0** (12.12.2026), veröffentlicht: https://github.com/westwarddev/ai-release-radar/releases/tag/v1.1.0
  - Neuer Name **Novum** und neues App-Symbol „Funken-N“ (`design/app-icon.html`, Varianten in `design/icon-varianten.png`)
  - **Prüfplan** pro Handy: wie oft (5 Min. bis täglich) und in welchem Zeitfenster geprüft wird – eigener Bildschirm mit 24-Stunden-Ring
  - **Benchmark-Tabelle** in der Detailansicht (Werte aus der Originalmeldung, ausgelesen von Claude Haiku)
  - Fehler behoben: Auf dem Startscreen war die letzte Karte unten halb von der Navigation verdeckt
- [x] Schritt 3: Firebase-Projekt `Novum` angelegt (ID `novum-b9bc3`, Spark-Tarif), Android-App `de.novum.releaseradar` registriert
- [x] Schritt 4: Firebase-Dienstkonto-Schlüssel bei Expo hinterlegt (FCM V1)
- [x] Eigenes Statusleisten-Symbol für Push-Nachrichten (`mobile/assets/notification-icon.png`, weißes Funken-N)
- [x] **Version 1.2.0** (12.12.2026), veröffentlicht: https://github.com/westwarddev/ai-release-radar/releases/tag/v1.2.0
  - **Push-Nachrichten auf Android** (Firebase eingebunden), Einschalten unter Einstellungen → Push-Benachrichtigungen
  - Weißes Funken-N als Symbol in der Statusleiste
- [x] Test-Nachricht auf dem Handy angekommen (12.12.2026) – Push läuft
- [x] **Version 1.2.1** (12.12.2026), veröffentlicht: https://github.com/westwarddev/ai-release-radar/releases/tag/v1.2.1
  - **5 weitere Firmen:** Mistral AI, xAI (heißt jetzt SpaceX Super Intelligence), DeepSeek, Qwen (Alibaba), ElevenLabs – siehe „Quellen“
  - **Benchmarks verständlich:** Antippen eines Tests öffnet eine Karte mit einem Satz, was der Test misst, und allen Werten als Balken (blättern, nach unten wegziehen)
  - Scanner liest jetzt auch Datumsangaben wie „2026/11/13“, Artikel-Links mit `?id=` und nimmt bei rein chinesischen Artikelseiten den englischen Feed-Text

Die technischen Namen bleiben absichtlich gleich (Paket `de.novum.releaseradar`, Expo-Projekt `ai-release-radar`, GitHub-Repo `westwarddev/ai-release-radar`). Sonst würde die installierte App ihre Updates nicht mehr finden.

#### App starten (Entwicklung)

```bash
npx.cmd expo start
```

Im Ordner `mobile/` ausführen, dann den QR-Code mit der App „Expo Go“ scannen (Handy und PC im selben WLAN).

Wichtige Dateien:

| Datei | Inhalt |
|---|---|
| `mobile/app.json` | App-Name, Symbol, Backend-Adresse und öffentlicher Schlüssel |
| `mobile/app.config.js` | bindet die Firebase-Datei `google-services.json` ein (siehe „Push auf Android“) |
| `mobile/src/app/` | Screens (Expo Router): `(tabs)/index`, `releases`, `kategorien`, `einstellungen`, `release/[id]`, `pruefplan` |
| `mobile/src/theme/tokens.ts` | Farben, Schatten, Schriften aus Design C |
| `mobile/src/data/radar.tsx` | Laden der Daten aus Supabase |
| `mobile/src/data/settings.tsx` | Einstellungen, Prüfplan und Anmeldung des Geräts beim Backend |
| `mobile/src/lib/schedule.ts` | Rechenlogik des Prüfplans (gleiche Logik wie im Backend) |
| `mobile/src/components/BenchmarkTable.tsx` | Benchmark-Tabelle der Detailansicht |

#### Updates in der App

Die App fragt beim Start und auf Knopfdruck (Einstellungen → App → „Prüfen“) das neueste **GitHub Release** von `westwarddev/ai-release-radar` ab. Ist dessen Version (Tag `v1.1.0` usw.) höher als die installierte, lädt sie die angehängte APK herunter und öffnet die Android-Installation. Beim ersten Mal fragt Android, ob die App andere Apps installieren darf (Berechtigung `REQUEST_INSTALL_PACKAGES`).

Ein Update veröffentlichen (baut die APK in der Expo-Cloud, dauert 10–20 Minuten):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\release-app.ps1 -Version 1.1.1 -Notes "Was ist neu"
```

Der öffentliche Supabase-Schlüssel in `app.json` ist bewusst in der App: Er erlaubt nur das Lesen der freigegebenen Tabellen und die Anmeldung des eigenen Geräts. Der Anthropic-Schlüssel und der Server-Schlüssel liegen ausschließlich in Supabase.

#### Push auf Android (Firebase)

Android stellt Push-Nachrichten immer über Googles **Firebase Cloud Messaging** zu – auch wenn sie, wie bei Novum, über den Expo Push Service verschickt werden. Dafür gibt es zwei Dinge:

| Was | Wo es liegt | Wofür |
|---|---|---|
| `google-services.json` (Firebase → Projekteinstellungen → Android-App) | lokal in `mobile/` (nicht im Git) und als geheime Datei-Variable `GOOGLE_SERVICES_JSON` bei Expo (Umgebung `preview`) | wird beim Bauen fest in die App eingebaut – deshalb braucht eine Änderung daran einen neuen Build |
| Dienstkonto-Schlüssel (Firebase → Projekteinstellungen → Dienstkonten → „Neuen privaten Schlüssel generieren“) | nur bei Expo: expo.dev → Projekt → Credentials → Android → `de.novum.releaseradar` → FCM V1 service account key | damit darf Expo im Namen des Firebase-Projekts Nachrichten zustellen; kein Build nötig, die Datei wurde danach gelöscht |

Die Expo-Variable neu setzen (z. B. nach einem neuen Firebase-Projekt), im Ordner `mobile/`:

```powershell
npx.cmd eas-cli env:set --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret --environment preview --non-interactive
```

### Phase 4 – Testen und Fertigstellen

## Prüfplan (seit 1.1)

Jedes Handy legt selbst fest, **wie oft** und **wann** Novum prüft (Einstellungen → Prüfplan):

- **Abstand:** alle 5, 15 oder 30 Minuten, stündlich, alle 3, 6 oder 12 Stunden oder einmal täglich
- **Zeitfenster:** z. B. 07:00–23:00 (darf über Mitternacht gehen) oder „rund um die Uhr“; bei „täglich“ nur die Uhrzeit
- Prüfzeiten = Beginn + Vielfache des Abstands, bis zum Ende des Fensters (beide Enden inklusive). Beispiel „alle 30 Min., 07:00–23:00“ = 33 Prüfungen am Tag.
- Die Zeiten gelten in der Zeitzone des Handys (Sommer-/Winterzeit wird berücksichtigt).

So läuft es im Backend:

1. Die App meldet ihren Plan über `register_device` an (beim Start und bei jeder Änderung). Das Gerät bekommt dabei nur eine zufällige ID, keine persönlichen Daten.
2. pg_cron ruft alle 5 Minuten (`radar-takt`) die Funktion `scan` mit `trigger: 'tick'` auf.
3. Die Funktion prüft, ob für irgendein aktives Gerät (App in den letzten 30 Tagen geöffnet) eine Prüfzeit fällig ist. Wenn nicht, endet der Aufruf sofort, ohne Kosten.
4. Ist ein Gerät dran, läuft ein vollständiger Scan. Danach bekommen genau die fälligen Geräte ihre Push-Nachrichten (nur Neues seit ihrer letzten Benachrichtigung, passend zu Kategorien und Mindest-Wichtigkeit, höchstens 5 auf einmal).
5. Ist kein Gerät angemeldet, prüft das Backend trotzdem stündlich, damit die Liste aktuell bleibt.

Die Rechenlogik steht zweimal im Code, in `supabase/functions/scan/schedule.ts` (Backend) und in `mobile/src/lib/schedule.ts` (App). `tests/schedule.test.ts` prüft, dass beide gleich rechnen.

## Benchmarks (seit 1.1)

Für jedes neue Release liest Claude Haiku die Benchmark-Ergebnisse aus der Originalmeldung (`benchmarks.ts`):

- Gelesen werden die Tabellen und der Text der Originalseite(n) und bis zu 6 Diagramm-Bilder (nur Bilder, deren Beschreibung oder Dateiname nach Benchmark/Diagramm aussieht).
- Spalten: zuerst das neue Modell, dann bis zu 4 Vergleichsmodelle aus der Meldung. Höchstens 12 Zeilen.
- **Keine erfundenen Werte:** Ohne Diagramm-Bilder muss jede Zahl wörtlich im Text der Quelle stehen, sonst wird sie verworfen. Aus Diagrammen werden nur aufgedruckte Zahlen übernommen, nie aus Balkenlängen geschätzt. Preise sind keine Benchmarks und werden entfernt.
- Gibt eine Meldung keine Benchmarks her, zeigt die App wie bisher die Zusammenfassung.
- Höchstens 2 Releases pro Scan. Klappt das Auslesen nicht, versucht es das Backend bis zu 3 Tage lang stündlich erneut.

**Erklärungen (seit 1.2.1):** Direkt nach dem Auslesen schreibt Claude Haiku zu jedem Test einen Satz für Laien, was er misst (Feld `about` je Zeile). Haiku erklärt nur Tests, die es sicher kennt oder die die Quelle beschreibt – sonst bleibt das Feld leer und die App sagt das offen. Die Erklärung enthält nie Ergebnisse. Kosten: etwa 0,001 $ pro Tabelle. Für ältere Tabellen nachtragen: `{"mode":"explain","wait":true}` (optional mit `release_ids`).

In der App öffnet ein Tipp auf einen Test die Erklärungs-Karte: Erklärung, alle Werte als Balken (länger = besser, auch bei „kleiner ist besser“), bester Wert grün.

## Der Scanner im Detail

Die Edge Function `supabase/functions/scan` erledigt bei jedem Lauf diese Dinge:

1. **Quellen lesen** – RSS-Feeds bzw. News-Seiten von Firmen ohne Feed (`feeds.ts`).
2. **Neue Artikel speichern** – jeder Artikel bekommt einen normalisierten Link-Schlüssel (`url_key`). Bekannte Artikel lehnt die Datenbank ab, sie werden nie zweimal bewertet.
3. **Bewerten mit Claude Haiku 5.5** (`classify.ts`) – Claude liest die Artikelseite und entscheidet: bedeutende Veröffentlichung? Art (neues Modell, Update, Produkt), Kategorie (Language, Image, Video, Audio, Agents, Other), Wichtigkeit 1–5, kurze deutsche Zusammenfassung. Gespeichert wird nur, was bedeutend ist und mindestens Wichtigkeit 3 hat. Claude fasst nur zusammen, was in der Originalmeldung steht; Quelle und Datum stammen immer aus der Originalquelle.
4. **Benchmarks auslesen** (`benchmarks.ts`) – siehe oben.
5. **Push verschicken** (`push.ts`) – an die Geräte, deren Prüfzeit gerade fällig ist, über den kostenlosen Expo Push Service.

### Zeitplan (pg_cron)

| Job | Wann | Was |
|---|---|---|
| `radar-takt` | alle 5 Minuten | fragt `scan`, ob ein Gerät eine Prüfung braucht (siehe „Prüfplan“) |
| `radar-aufraeumen` | sonntags 03:30 UTC | Zeitplan-Protokolle älter als 7 Tage und Scan-Protokolle älter als 90 Tage löschen |

### Duplikatschutz (drei Ebenen)

1. **Gleicher Link** – `url_key` ist eindeutig (ohne `www`, Schrägstrich am Ende, `?utm=…`, `#…`).
2. **Gleichzeitige Scans** – `claim_pending_items()` sperrt Artikel beim Abarbeiten (`for update skip locked`), damit nie zwei Scans denselben Artikel bewerten.
3. **Gleiche Veröffentlichung aus verschiedenen Quellen** – Claude bekommt die Releases derselben Firma der letzten 30 Tage und erkennt, wenn eine zweite Meldung denselben Launch beschreibt. Der Artikel wird dann als Duplikat mit dem vorhandenen Release verknüpft.

### Kostenkontrolle

- Die KI bewertet nur neue Artikel aus den letzten 10 Tagen. Allgemeine Feeds (Google Blog, Meta Newsroom) laufen vorher durch einen kostenlosen Stichwortfilter.
- Bekannte Artikel kosten nichts: Auch ein Prüfplan „alle 5 Minuten“ verursacht nur Kosten, wenn wirklich etwas Neues erscheint.
- Höchstens 25 Bewertungen und 2 Benchmark-Auslesungen pro Scan; der Rest folgt im nächsten Lauf.
- **Monatsbudget:** Ab 10 $ Verbrauch im Monat pausiert die KI bis zum Monatswechsel. Einstellbar über das Secret `MONTHLY_AI_BUDGET_USD`.
- Jeder Lauf protokolliert Tokens und Kosten in `scan_runs`.
- Gemessen: etwa 0,0003–0,0005 $ pro bewertetem Artikel und 0,0005–0,004 $ pro Benchmark-Tabelle (mit Diagramm-Bildern teurer). Das Auslesen aller 6 vorhandenen Releases kostete zusammen rund 1 Cent.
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
| Mistral AI | mistral.ai/news/rss | RSS | ja |
| SpaceXSI (xAI) | spacexsi.com/news | News-Seite | ja |
| DeepSeek | api-docs.deepseek.com/news (Seitenleiste mit allen Meldungen) | News-Seite | ja |
| Qwen (Alibaba) | qwen.ai/research/rss | RSS | ja |
| ElevenLabs | elevenlabs.io/blog/rss.xml | RSS + Stichwortfilter | nein |
| Midjourney | – | – | – |

Die Spalte „Schnellcheck“ wird seit 1.1 nicht mehr genutzt: Jeder Scan liest alle Quellen.

**Seit 1.2.1:** xAI heißt inzwischen „SpaceX Super Intelligence“ – x.ai leitet auf spacexsi.com um (x.ai/news selbst blockiert automatische Abrufe). Der alte Qwen-Blog auf github.io wird nicht mehr gepflegt; Qwen-Artikelseiten werden erst im Browser aufgebaut und sind serverseitig chinesisch, daher bewertet Haiku dort Titel und Text aus dem englischen Feed. Der ElevenLabs-Blog enthält viele Kundengeschichten und Ratgeber – der Stichwortfilter und Haiku sortieren sie aus (beim ersten Scan: 33 Artikel, 0 Releases, Kosten unter 1 Cent).

**Midjourney:** Die Website blockiert automatische Abrufe (Bot-Schutz), und die Update-Seite ist nur für Mitglieder sichtbar. Eine öffentliche offizielle Quelle gibt es derzeit nicht.

Beim allerersten Abruf einer Quelle werden nur Artikel mit belegbarem, aktuellem Datum bewertet. So landen keine alten Meldungen als „neu“ in der App.

Neue Quelle hinzufügen: eine Zeile in `public.sources` (für News-Seiten mit `link_pattern`, einem regulären Ausdruck für Artikel-Links).

## Tests

```bash
npm test
```

Testet ohne Internet mit Beispieldaten aus `tests/fixtures/`:

- die Lese-, Datums-, Filter- und Duplikat-Logik des Scanners
- den Prüfplan (Prüfzeiten, Fenster über Mitternacht, Zeitzonen, App und Backend rechnen gleich)
- das Benchmark-Auslesen (Tabellen, Diagramm-Bilder, Werte-Prüfung gegen die Quelle, Preise entfernen)
- die Benchmark-Erklärungen (Zuordnung, Kürzen, kaputte Antworten) und die Balken-Berechnung der App (länger = besser)
- die Quellen der neuen Firmen (Qwen-Links mit `?id=`, DeepSeek-Datum, chinesische Artikelseiten)

Die KI-Bewertung lässt sich ohne Speichern prüfen: Die Funktion `scan` nimmt im Modus `classify-test` Beispielmeldungen (`tests/classify-samples.json`) oder IDs bereits gefundener Artikel entgegen und gibt nur Claudes Urteil zurück. Mit `{"mode": "benchmarks", "release_ids": [...]}` liest sie die Benchmarks einzelner Releases neu aus (Aufruf mit dem Server-Schlüssel).

## Nützliche Befehle (im Projektordner)

```bash
npx.cmd supabase db push --remote
```

Spielt neue Datenbank-Migrationen ein (`supabase/migrations/`).

```bash
npx.cmd supabase functions deploy scan --no-verify-jwt --use-api
```

Lädt die Scan-Funktion neu hoch. `--no-verify-jwt` ist richtig so: Die Funktion prüft selbst, ob der Aufruf vom Zeitplan (geheimer Auslöser im Vault) oder mit dem Server-Schlüssel kommt.

```bash
npm --prefix mobile run typecheck
```

Prüft den App-Code auf Typfehler.

## Datenbank

Das Schema liegt in `supabase/migrations/`. Es gibt diese Tabellen:

| Tabelle | Inhalt | App darf |
|---|---|---|
| `companies` | beobachtete Unternehmen | lesen |
| `sources` | Quellen (RSS-Feeds, News-Seiten) je Unternehmen, inkl. Zustand des letzten Abrufs | lesen |
| `releases` | bedeutende Veröffentlichungen mit Kategorie, Wichtigkeit (1–5), Benchmarks, Originalquelle und Datum | lesen |
| `scan_runs` | Protokoll jedes Scans inkl. KI-Verbrauch und Kosten | lesen |
| `source_items` | jeder je gefundene Artikel mit Status und Begründung der KI | – |
| `devices` | Handys mit Prüfplan, Zeitzone, Push-Token und Benachrichtigungs-Einstellungen | – (nur eigenes Gerät anmelden über `register_device`) |

Schreiben dürfen ausschließlich die Server-Funktionen. Die Funktion `register_device` ist bewusst ohne Login aufrufbar, damit die App ihr Gerät anmelden kann. Sie prüft alle Angaben (Abstand, Zeitfenster, Zeitzone, Kategorien, Token-Format) und gibt keine Daten zurück.

## Einstellungen (Supabase Secrets)

| Name | Pflicht | Bedeutung |
|---|---|---|
| `ANTHROPIC_API_KEY` | ja | API-Schlüssel aus dem Anthropic-Arbeitsbereich `ai-release-radar` |
| `MONTHLY_AI_BUDGET_USD` | nein (Standard 10) | Monatsbudget für die KI in US-Dollar |
| `MAX_AGE_DAYS` | nein (Standard 10) | ältere Artikel werden ignoriert |

## Sicherheit

- API-Schlüssel liegen ausschließlich als **Supabase Secrets** auf dem Server – nie in der App und nie in dieser Projektmappe.
- Der Auslöser für den Zeitplan wird in der Datenbank erzeugt und liegt verschlüsselt im Supabase Vault.
- Die App bekommt nur Leserechte auf das, was sie anzeigt (Row Level Security). Geräte kann sie nur anmelden, nicht lesen.
- Artikeltexte gelten für Claude als reines Datenmaterial; eingeschmuggelte Anweisungen werden ignoriert (getestet).
- Passwörter und Schlüssel werden nicht in den Chat kopiert.
- Der Firebase-Dienstkonto-Schlüssel liegt nur bei Expo. `google-services.json` und `*service-account*.json` stehen in `.gitignore`.

## Hinweise

- **Pausieren im Free Plan:** Supabase pausiert kostenlose Projekte nach einer Woche ohne Aktivität. Der Takt ruft das Projekt alle 5 Minuten auf; ob das als Aktivität zählt, wird in Phase 4 überprüft.
- **Push auf Android** funktioniert ab Version 1.2.0 (mit Firebase). Ältere Versionen zeigen neue Releases nur beim Öffnen an.
