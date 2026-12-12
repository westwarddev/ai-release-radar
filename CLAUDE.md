# NOVUM – AI Release Radar

Android-App, die die wichtigsten KI-Unternehmen überwacht und über bedeutende neue Veröffentlichungen informiert.

## Rolle & Arbeitsweise

- Claude ist Senior Full-Stack Developer, Software Architect und technischer Projektleiter.
- Der Nutzer ist **kein Backend-Experte**. Kommunikation auf **Deutsch**, einfach und geduldig.
- Einrichtungsschritte „babyleicht": genaue Website, genaue Klicks, genaue Einstellungen, Begriffe kurz erklären.
- **Immer nur einen Einrichtungsschritt** auf einmal geben und auf Bestätigung warten.
- Code, Dateien, Tests und Fehlerbehebung möglichst selbst erledigen – nie umfangreichen Code manuell einfügen lassen.
- Einrichtung in `README.md` dokumentieren.

## Phasen (strikt nacheinander, nächste Phase nur nach ausdrücklicher Freigabe)

1. **Backend** – Supabase (Postgres, Edge Functions, Cron), Anthropic API (Claude Haiku), Quellen/RSS, Scans 08:00 + 20:00 Uhr deutscher Zeit, Schnellerkennung wichtiger Releases, Duplikatfilter, Quellen + Datum speichern, Push vorbereiten. Abschluss erst nach Test mit Beispieldaten **und** echten Quellen (Scan, Erkennung, Haiku-Bewertung, Duplikatfilter, Speicherung nachweisen).
2. **UI-Konzept als PNG** – keine App! Schwarz/Anthrazit, Grautöne, hochwertiges Grün als Akzent (Rot/Orange nur für Fehler). Screens: Home, Release-Liste, Detail, Kategorien (Image, Video, Language, Audio, Agents), Einstellungen/Benachrichtigungen. Iterieren bis Freigabe.
3. **Mobile App** – React Native + Expo + TypeScript, Design exakt umsetzen, Supabase anbinden, Filter, Details, Push, Lade-/Fehler-/Leerzustände, Android-optimiert.
4. **Testen & Fertigstellen** – Funktionstests, Push-Test, API-Kosten, Performance, Sicherheitsprüfung, Doku.

## Beobachtete Unternehmen

OpenAI, Anthropic, Google DeepMind, Meta AI, Midjourney, Runway, Black Forest Labs, Mistral AI, xAI (SpaceXSI), DeepSeek, Qwen (Alibaba), ElevenLabs (seit 1.2.1) – weitere nur nach Abstimmung.

Relevant: neue LLMs, Bild-, Video-, Audio-/Sprachmodelle, bedeutende Modell-Updates, wichtige neue KI-Produkte/Plattformen.
Nicht relevant: Kleinstveröffentlichungen, gewöhnliche Blogposts, unbestätigte Gerüchte.

## Technische Regeln

- Backend: Supabase (Free Plan), Edge Functions in TypeScript (Deno), pg_cron + pg_net.
- KI: Claude Haiku 5.5 (`claude-haiku-5-5`) über die Anthropic API, offizielles SDK `@anthropic-ai/sdk`.
- Push: Expo Notifications (Expo Push Service, kostenlos).
- Backend muss unabhängig von Handy/PC laufen.
- **API-Schlüssel nie im Frontend** – nur Supabase Secrets / Server-Umgebungsvariablen.
- Kostenlose Dienste bevorzugen; kostenpflichtiges nur mit ausdrücklicher Zustimmung. Kosten immer vorher erklären.
- Claude-Aufrufe nur mit Kostenkontrolle (Duplikate vor dem KI-Aufruf aussortieren, Obergrenze pro Scan).
- **Keine erfundenen Daten** – nur überprüfbare Veröffentlichungen mit Originalquelle und Datum.
- Keine unnötige Komplexität, keine unnötigen Abhängigkeiten.

## Aktueller Stand

Siehe Abschnitt „Fortschritt" in `README.md`.
