// Novum – Scan-Funktion
//
// Ablauf eines Scans:
//   1. Quellen abrufen (RSS-Feeds und News-Seiten)
//   2. Neue Artikel speichern – bekannte URLs werden von der Datenbank aussortiert (url_key)
//   3. Neue Artikel von Claude Haiku bewerten lassen (mit Obergrenzen und Monatsbudget)
//   4. Bedeutende Veröffentlichungen speichern, Benchmarks aus der Originalmeldung auslesen
//   5. Geräte, deren Prüfzeit erreicht ist, per Push benachrichtigen
//
// Aufruf:
//   - Takt (pg_cron, alle 5 Min.) mit Header x-radar-secret → {"trigger": "tick"}
//       prüft nur, wenn bei mindestens einem Gerät laut Prüfplan eine Prüfung fällig ist
//   - manuell mit Service-Role-Schlüssel (Bearer)    → {"trigger": "manual", "wait": true}
//   - Benchmarks nachträglich auslesen                → {"mode": "benchmarks", "release_ids": [...], "wait": true}
//   - Testmodus ohne Speichern                        → {"mode": "classify-test", "items": [...], "known": [...]}

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import Anthropic from 'npm:@anthropic-ai/sdk@1.20.0';
import { chooseCandidateText, extractLinks, isTooOld, parseArticle, parseFeed, passesPrefilter, urlKey, type ArticleInfo, type FeedItem } from './feeds.ts';
import { classify, type Candidate, type KnownRelease } from './classify.ts';
import { sendDuePushes, type PushDevice, type PushResult } from './push.ts';
import {
  benchmarkMaterial, downloadImages, explainBenchmarks, extractBenchmarks, needsExplanations,
  type BenchmarkMaterial, type BenchmarkTable, type ExtractResult,
} from './benchmarks.ts';
import { isDue } from './schedule.ts';

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

type Trigger = 'scheduled' | 'quick' | 'manual';

const CONFIG = {
  maxAgeDays: Number(Deno.env.get('MAX_AGE_DAYS') ?? 10),                 // ältere Artikel werden ignoriert
  monthlyBudgetUsd: Number(Deno.env.get('MONTHLY_AI_BUDGET_USD') ?? 10),  // harte Kostenbremse pro Monat
  maxAiItems: { scheduled: 25, manual: 25, quick: 10 } as Record<Trigger, number>,
  baselineHtmlItems: 5,      // erster Abruf einer News-Seite: nur die obersten Links prüfen
  sourceConcurrency: 6,
  companyConcurrency: 4,
  analysisDeadlineMs: 100_000, // danach keine neuen KI-Bewertungen mehr starten (Limit: 150 s)
  benchmarksPerRun: 2,         // Benchmark-Auslesen pro Scan (der Rest folgt beim nächsten Scan)
  benchmarkStartBeforeMs: 95_000, // später im Scan kein neues Auslesen mehr beginnen
  activeDeviceDays: 30,        // Geräte, die die App so lange nicht geöffnet haben, zählen nicht mehr
  fallbackIntervalMin: 60,     // ohne aktive Geräte: stündlich prüfen
};

const USER_AGENT = 'Novum/1.1 (private news monitor)';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// ---------------------------------------------------------------------------
// Hilfsfunktionen
// ---------------------------------------------------------------------------

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body, null, 2), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function isAuthorized(req: Request, db: SupabaseClient): Promise<boolean> {
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (bearer && SERVICE_ROLE_KEY && safeEqual(bearer, SERVICE_ROLE_KEY)) return true;
  const secret = req.headers.get('x-radar-secret');
  if (!secret) return false;
  const { data } = await db.rpc('check_radar_secret', { p_secret: secret });
  return data === true;
}

async function fetchText(url: string, timeoutMs = 15_000): Promise<{ text: string; finalUrl: string }> {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/rss+xml, application/atom+xml, application/xml, text/html;q=0.9, */*;q=0.5' },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  return { text: text.length > 2_000_000 ? text.slice(0, 2_000_000) : text, finalUrl: res.url || url };
}

async function mapLimit<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) await fn(items[next++]);
  });
  await Promise.all(workers);
}

// ---------------------------------------------------------------------------
// Scan
// ---------------------------------------------------------------------------

interface SourceRow {
  id: number;
  company_id: string;
  name: string;
  url: string;
  kind: 'rss' | 'html';
  prefilter: boolean;
  link_pattern: string | null;
  last_success_at: string | null;
  consecutive_failures: number;
  companies: { name: string };
}

interface ItemRow {
  id: number;
  source_id: number;
  company_id: string;
  url: string;
  title: string;
  snippet: string | null;
  published_at: string | null;
  needs_date_check: boolean;
  ai_attempts: number;
}

interface Stats {
  sources_checked: number;
  sources_failed: number;
  items_found: number;
  items_new: number;
  items_analyzed: number;
  releases_created: number;
  duplicates_found: number;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  ai_errors: number;
  notes: string[];
  new_releases: { company: string; title: string; category: string; importance: number }[];
  benchmarks_checked: number;
  push?: PushResult;
}

async function collectSource(db: SupabaseClient, source: SourceRow, runId: number, stats: Stats): Promise<void> {
  const checkedAt = new Date().toISOString();
  try {
    const { text, finalUrl } = await fetchText(source.url);
    const items: FeedItem[] = source.kind === 'rss'
      ? parseFeed(text, finalUrl)
      : extractLinks(text, finalUrl, new RegExp(source.link_pattern ?? '^$'));
    if (items.length === 0) throw new Error('Keine Artikel gefunden – hat sich die Seite geändert?');
    stats.items_found += items.length;

    const isBaseline = source.last_success_at === null;
    const rows = new Map<string, Record<string, unknown>>();
    items.forEach((item, index) => {
      if (source.kind === 'rss' && isTooOld(item.publishedAt, CONFIG.maxAgeDays)) return;
      let status = 'pending';
      let needsDateCheck = false;
      if (source.kind === 'rss' && source.prefilter && !passesPrefilter(item.title, item.snippet)) {
        status = 'filtered';
      } else if (source.kind === 'rss') {
        // Feeds ohne Datumsangaben: beim allerersten Abruf nur Artikel mit belegbarem, aktuellem Datum
        needsDateCheck = isBaseline && !item.publishedAt;
      } else {
        if (isTooOld(item.publishedAt, CONFIG.maxAgeDays)) status = 'filtered';
        else if (isBaseline) {
          if (index < CONFIG.baselineHtmlItems) needsDateCheck = true;
          else status = 'filtered';
        }
      }
      const key = urlKey(item.url);
      if (rows.has(key)) return;
      rows.set(key, {
        source_id: source.id,
        company_id: source.company_id,
        url: item.url,
        url_key: key,
        title: item.title.slice(0, 500),
        snippet: item.snippet,
        published_at: item.publishedAt,
        status,
        needs_date_check: needsDateCheck,
        scan_run_id: runId,
      });
    });

    if (rows.size > 0) {
      const { data, error } = await db
        .from('source_items')
        .upsert([...rows.values()], { onConflict: 'url_key', ignoreDuplicates: true })
        .select('id');
      if (error) throw new Error(`Speichern fehlgeschlagen: ${error.message}`);
      stats.items_new += data?.length ?? 0;
    }

    stats.sources_checked++;
    await db.from('sources').update({
      last_checked_at: checkedAt, last_success_at: checkedAt, last_error: null, consecutive_failures: 0,
    }).eq('id', source.id);
  } catch (e) {
    stats.sources_checked++;
    stats.sources_failed++;
    const message = e instanceof Error ? e.message : String(e);
    stats.notes.push(`${source.name}: ${message}`);
    await db.from('sources').update({
      last_checked_at: checkedAt, last_error: message.slice(0, 500), consecutive_failures: source.consecutive_failures + 1,
    }).eq('id', source.id);
  }
}

async function monthCostUsd(db: SupabaseClient): Promise<number> {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const { data } = await db.from('scan_runs').select('cost_usd').gte('started_at', monthStart.toISOString());
  return (data ?? []).reduce((sum, row) => sum + Number(row.cost_usd), 0);
}

async function knownReleases(db: SupabaseClient, companyId: string): Promise<KnownRelease[]> {
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data } = await db
    .from('releases')
    .select('id, title, product_name, published_at, detected_at')
    .eq('company_id', companyId)
    .gte('detected_at', since)
    .order('detected_at', { ascending: false })
    .limit(25);
  return (data ?? []).map((r, i) => ({
    ref: `R${i + 1}`,
    id: r.id,
    label: r.product_name ? `${r.product_name} – ${r.title}` : r.title,
    date: String(r.published_at ?? r.detected_at).slice(0, 10),
  }));
}

async function analyzePending(
  db: SupabaseClient, anthropic: Anthropic, runId: number, trigger: Trigger, stats: Stats,
  companyNames: Map<string, string>, sourceNames: Map<number, string>,
): Promise<void> {
  const budget = CONFIG.monthlyBudgetUsd;
  const spentBefore = await monthCostUsd(db);
  if (spentBefore >= budget) {
    stats.notes.push(`Monatsbudget von ${budget} $ erreicht – KI-Bewertung pausiert bis zum Monatswechsel.`);
    return;
  }

  const { data: claimed, error } = await db.rpc('claim_pending_items', { p_run_id: runId, p_limit: CONFIG.maxAiItems[trigger] });
  if (error) throw new Error(`Artikel konnten nicht übernommen werden: ${error.message}`);
  const items = (claimed ?? []) as ItemRow[];
  if (items.length === 0) return;

  // Pro Unternehmen nacheinander (damit die Duplikatprüfung frische Daten sieht), Unternehmen parallel.
  const byCompany = new Map<string, ItemRow[]>();
  for (const item of items) byCompany.set(item.company_id, [...(byCompany.get(item.company_id) ?? []), item]);
  const deadline = Date.now() + CONFIG.analysisDeadlineMs;

  // Nicht mehr geschafft (Zeit/Budget): zurück in die Warteschlange, Versuch zählt nicht.
  const releaseBack = (item: ItemRow) =>
    db.from('source_items')
      .update({ status: 'pending', claimed_at: null, ai_attempts: Math.max(0, item.ai_attempts - 1) })
      .eq('id', item.id);

  await mapLimit([...byCompany.values()], CONFIG.companyConcurrency, async (companyItems) => {
    for (const item of companyItems) {
      if (Date.now() > deadline || spentBefore + stats.cost_usd >= budget) {
        await releaseBack(item);
        continue;
      }
      await analyzeItem(db, anthropic, item, stats, companyNames, sourceNames, runId);
    }
  });
}

/** Lädt die Artikelseite (sauberer Titel, Datum, Text) und baut daraus die Eingabe für Claude. */
async function prepareCandidate(
  item: ItemRow, companyNames: Map<string, string>, sourceNames: Map<number, string>,
): Promise<{ candidate: Candidate; title: string; publishedAt: string | null }> {
  let article: ArticleInfo | null = null;
  try {
    article = parseArticle((await fetchText(item.url, 12_000)).text);
  } catch {
    article = null; // z. B. Bot-Schutz – dann reichen Titel und Feed-Auszug
  }

  const { title, text } = chooseCandidateText(article, item.title, item.snippet);
  const publishedAt = item.published_at ?? article?.publishedAt ?? null;
  const candidate: Candidate = {
    companyName: companyNames.get(item.company_id) ?? item.company_id,
    sourceName: sourceNames.get(item.source_id) ?? '',
    url: item.url,
    title,
    publishedAt,
    text,
  };
  return { candidate, title, publishedAt };
}

async function loadNames(db: SupabaseClient) {
  const [{ data: companies }, { data: sources }] = await Promise.all([
    db.from('companies').select('id, name'),
    db.from('sources').select('id, name'),
  ]);
  return {
    companyNames: new Map((companies ?? []).map((c) => [c.id as string, c.name as string])),
    sourceNames: new Map((sources ?? []).map((s) => [s.id as number, s.name as string])),
  };
}

async function analyzeItem(
  db: SupabaseClient, anthropic: Anthropic, item: ItemRow, stats: Stats,
  companyNames: Map<string, string>, sourceNames: Map<number, string>, runId: number,
): Promise<void> {
  const finish = (fields: Record<string, unknown>) =>
    db.from('source_items').update({ analyzed_at: new Date().toISOString(), claimed_at: null, ...fields }).eq('id', item.id);

  const { candidate, title, publishedAt } = await prepareCandidate(item, companyNames, sourceNames);
  const companyName = candidate.companyName;

  if (isTooOld(publishedAt, CONFIG.maxAgeDays)) {
    await finish({ status: 'filtered', title, published_at: publishedAt, ai_reason: `Älter als ${CONFIG.maxAgeDays} Tage` });
    return;
  }
  if (item.needs_date_check && !publishedAt) {
    await finish({ status: 'filtered', title, ai_reason: 'Startbestand der Seite ohne belegbares Datum' });
    return;
  }

  const known = await knownReleases(db, item.company_id);
  let result;
  try {
    result = await classify(anthropic, candidate, known);
  } catch (e) {
    stats.ai_errors++;
    await finish({ status: 'error', title, published_at: publishedAt, ai_reason: `KI-Fehler: ${e instanceof Error ? e.message : e}`.slice(0, 400) });
    return;
  }

  stats.items_analyzed++;
  stats.input_tokens += result.inputTokens;
  stats.output_tokens += result.outputTokens;
  stats.cost_usd += result.costUsd;

  const verdict = result.verdict;
  if (!verdict) {
    stats.ai_errors++;
    await finish({ status: 'error', title, published_at: publishedAt, ai_reason: result.error ?? 'Unbekannter Fehler' });
    return;
  }

  const duplicate = verdict.duplicate_of ? known.find((k) => k.ref === verdict.duplicate_of) : undefined;
  if (duplicate) {
    stats.duplicates_found++;
    await finish({ status: 'duplicate', title, published_at: publishedAt, release_id: duplicate.id, ai_reason: verdict.reason });
    return;
  }

  if (verdict.is_significant && verdict.release_type !== 'none' && verdict.importance >= 3) {
    const { data: release, error } = await db.from('releases').insert({
      company_id: item.company_id,
      title,
      product_name: verdict.product_name || null,
      summary: verdict.summary_de || title,
      category: verdict.category,
      release_type: verdict.release_type,
      importance: verdict.importance,
      source_url: item.url,
      published_at: publishedAt,
      scan_run_id: runId,
    }).select('id').single();
    if (error || !release) {
      stats.ai_errors++;
      await finish({ status: 'error', title, published_at: publishedAt, ai_reason: `Speichern fehlgeschlagen: ${error?.message}` });
      return;
    }
    stats.releases_created++;
    stats.new_releases.push({ company: companyName, title, category: verdict.category, importance: verdict.importance });
    await finish({ status: 'relevant', title, published_at: publishedAt, release_id: release.id, ai_reason: verdict.reason });
    return;
  }

  await finish({ status: 'irrelevant', title, published_at: publishedAt, ai_reason: verdict.reason });
}

interface ScanOptions {
  dueDevices?: DeviceRow[];
  checkedAt?: Date;
}

async function runScan(db: SupabaseClient, trigger: Trigger, options: ScanOptions = {}) {
  const startedAt = Date.now();
  // Läufe, die beim Zeitlimit abgebrochen wurden, sauber als Fehler abschließen (sonst „läuft“ ewig).
  await db.from('scan_runs')
    .update({ status: 'error', finished_at: new Date().toISOString(), error: 'Abgebrochen (Zeitlimit der Funktion überschritten)' })
    .eq('status', 'running')
    .lt('started_at', new Date(startedAt - 10 * 60_000).toISOString());

  const { data: run, error: runError } = await db.from('scan_runs').insert({ trigger }).select('id').single();
  if (runError || !run) throw new Error(`Scan konnte nicht protokolliert werden: ${runError?.message}`);

  const stats: Stats = {
    sources_checked: 0, sources_failed: 0, items_found: 0, items_new: 0, items_analyzed: 0,
    releases_created: 0, duplicates_found: 0, input_tokens: 0, output_tokens: 0, cost_usd: 0,
    ai_errors: 0, notes: [], new_releases: [], benchmarks_checked: 0,
  };
  let status = 'success';
  let fatal: string | null = null;

  try {
    let query = db
      .from('sources')
      .select('id, company_id, name, url, kind, prefilter, link_pattern, last_success_at, consecutive_failures, companies!inner(name, is_active)')
      .eq('is_active', true)
      .eq('companies.is_active', true);
    if (trigger === 'quick') query = query.eq('fast_check', true);
    const { data: sources, error } = await query.returns<SourceRow[]>();
    if (error) throw new Error(`Quellen nicht lesbar: ${error.message}`);

    await mapLimit(sources ?? [], CONFIG.sourceConcurrency, (s) => collectSource(db, s, run.id, stats));

    const { companyNames, sourceNames } = await loadNames(db);
    const anthropic = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY'), timeout: 60_000, maxRetries: 2 });
    await analyzePending(db, anthropic, run.id, trigger, stats, companyNames, sourceNames);
    await processBenchmarks(db, anthropic, stats, startedAt);

    if (options.dueDevices?.length) {
      const checkedAt = options.checkedAt ?? new Date(startedAt);
      stats.push = await sendDuePushes(db, options.dueDevices, checkedAt);
      await db.from('devices').update({ last_check_at: checkedAt.toISOString() }).in('id', options.dueDevices.map((d) => d.id));
    }
    if (stats.sources_failed > 0 || stats.ai_errors > 0) status = 'partial';
  } catch (e) {
    status = 'error';
    fatal = e instanceof Error ? e.message : String(e);
  }

  const errorText = [fatal, ...stats.notes].filter(Boolean).join(' | ') || null;
  await db.from('scan_runs').update({
    status,
    finished_at: new Date().toISOString(),
    sources_checked: stats.sources_checked,
    sources_failed: stats.sources_failed,
    items_found: stats.items_found,
    items_new: stats.items_new,
    items_analyzed: stats.items_analyzed,
    releases_created: stats.releases_created,
    duplicates_found: stats.duplicates_found,
    input_tokens: stats.input_tokens,
    output_tokens: stats.output_tokens,
    cost_usd: Number(stats.cost_usd.toFixed(6)),
    error: errorText?.slice(0, 2000) ?? null,
  }).eq('id', run.id);

  return { run_id: run.id, trigger, status, duration_s: Math.round((Date.now() - startedAt) / 100) / 10, ...stats, cost_usd: Number(stats.cost_usd.toFixed(6)) };
}

// ---------------------------------------------------------------------------
// Prüfplan: Welche Geräte sind jetzt dran?
// ---------------------------------------------------------------------------

interface DeviceRow extends PushDevice {
  time_zone: string;
  interval_minutes: number;
  window_start: number;
  window_end: number;
  last_check_at: string | null;
  created_at: string;
}

async function planTick(db: SupabaseClient, now: Date): Promise<{ scan: boolean; due: DeviceRow[]; reason: string }> {
  const activeSince = new Date(now.getTime() - CONFIG.activeDeviceDays * 86_400_000).toISOString();
  const { data, error } = await db
    .from('devices')
    .select('id, push_token, push_enabled, categories, min_importance, notified_until, time_zone, interval_minutes, window_start, window_end, last_check_at, created_at')
    .gte('last_seen_at', activeSince)
    .returns<DeviceRow[]>();
  if (error) throw new Error(`Geräte nicht lesbar: ${error.message}`);
  const devices = data ?? [];

  const due = devices.filter((d) => {
    try {
      const schedule = { intervalMinutes: d.interval_minutes, windowStart: d.window_start, windowEnd: d.window_end };
      return isDue(schedule, now, new Date(d.last_check_at ?? d.created_at), d.time_zone);
    } catch {
      return false; // z. B. unbekannte Zeitzone
    }
  });
  if (due.length > 0) return { scan: true, due, reason: `${due.length} Gerät(e) fällig` };

  if (devices.length === 0) {
    // Noch niemand hat einen Prüfplan: stündlicher Grundtakt, damit die Daten aktuell bleiben.
    const { data: last } = await db.from('scan_runs').select('started_at').order('started_at', { ascending: false }).limit(1);
    const lastAt = last?.[0] ? Date.parse(last[0].started_at) : 0;
    if (now.getTime() - lastAt >= (CONFIG.fallbackIntervalMin - 3) * 60_000) {
      return { scan: true, due: [], reason: 'Grundtakt (keine aktiven Geräte)' };
    }
  }
  return { scan: false, due: [], reason: 'Keine Prüfung fällig' };
}

// ---------------------------------------------------------------------------
// Benchmarks aus der Originalmeldung
// ---------------------------------------------------------------------------

interface BenchmarkReleaseRow {
  id: string;
  title: string;
  product_name: string | null;
  source_url: string;
  benchmarks: unknown;
  benchmarks_checked_at: string | null;
  detected_at: string;
  companies: { name: string } | null;
}

const BENCHMARK_SELECT = 'id, title, product_name, source_url, benchmarks, benchmarks_checked_at, detected_at, companies(name)';

/** Noch nicht geprüft – oder fehlgeschlagen, dann stündlich neu versuchen (höchstens 3 Tage lang). */
async function pendingBenchmarkReleases(db: SupabaseClient): Promise<BenchmarkReleaseRow[]> {
  const { data } = await db
    .from('releases')
    .select(BENCHMARK_SELECT)
    .or('benchmarks_checked_at.is.null,benchmarks.is.null')
    .order('detected_at', { ascending: false })
    .limit(20)
    .returns<BenchmarkReleaseRow[]>();
  const hourAgo = Date.now() - 3_600_000;
  const threeDaysAgo = Date.now() - 3 * 86_400_000;
  return (data ?? []).filter((r) =>
    !r.benchmarks_checked_at ||
    (Date.parse(r.benchmarks_checked_at) < hourAgo && Date.parse(r.detected_at) > threeDaysAgo));
}

function sourceTextOf(materials: BenchmarkMaterial[]): string {
  return materials.map((m) => `${m.tables.join('\n')}\n${m.text}`).join('\n\n');
}

async function benchmarkRelease(db: SupabaseClient, anthropic: Anthropic, release: BenchmarkReleaseRow): Promise<ExtractResult> {
  // Originalquelle plus weitere offizielle Meldungen zum selben Release
  const { data: items } = await db
    .from('source_items')
    .select('url')
    .eq('release_id', release.id)
    .in('status', ['relevant', 'duplicate'])
    .limit(5);
  const urls = [...new Set([release.source_url, ...(items ?? []).map((i) => i.url as string)])].slice(0, 3);

  const materials: BenchmarkMaterial[] = [];
  for (const url of urls) {
    try {
      const { text, finalUrl } = await fetchText(url, 12_000);
      materials.push(benchmarkMaterial(text, finalUrl));
    } catch {
      // z. B. Bot-Schutz – dann bleiben die anderen Quellen
    }
  }
  if (materials.length === 0) throw new Error('Originalquelle nicht erreichbar');

  const name = release.product_name || release.title;
  const company = release.companies?.name ?? '';
  const images = await downloadImages(materials.flatMap((m) => m.images), USER_AGENT);
  let result: ExtractResult;
  try {
    result = await extractBenchmarks(anthropic, name, company, materials, images);
  } catch (e) {
    // Ein Bild, das die API nicht annimmt, soll das Auslesen der Tabellen nicht verhindern.
    if (images.length === 0 || !(e instanceof Anthropic.BadRequestError)) throw e;
    result = await extractBenchmarks(anthropic, name, company, materials, []);
  }

  // Erklärungen zum Antippen in der App – schlägt das fehl, bleibt die Tabelle trotzdem.
  if (result.table.rows.length > 0) {
    try {
      const explained = await explainBenchmarks(anthropic, result.table, name, company, sourceTextOf(materials));
      result = {
        ...result,
        table: explained.table,
        inputTokens: result.inputTokens + explained.inputTokens,
        outputTokens: result.outputTokens + explained.outputTokens,
        costUsd: result.costUsd + explained.costUsd,
      };
    } catch (e) {
      console.error('Benchmark-Erklärungen fehlgeschlagen:', e);
    }
  }

  await db.from('releases')
    .update({ benchmarks: result.table, benchmarks_checked_at: new Date().toISOString() })
    .eq('id', release.id);
  return result;
}

async function processBenchmarks(db: SupabaseClient, anthropic: Anthropic, stats: Stats, startedAt: number): Promise<void> {
  const pending = await pendingBenchmarkReleases(db);
  for (const release of pending.slice(0, CONFIG.benchmarksPerRun)) {
    if (Date.now() - startedAt > CONFIG.benchmarkStartBeforeMs) break;
    if ((await monthCostUsd(db)) + stats.cost_usd >= CONFIG.monthlyBudgetUsd) break;
    try {
      const r = await benchmarkRelease(db, anthropic, release);
      stats.benchmarks_checked++;
      stats.input_tokens += r.inputTokens;
      stats.output_tokens += r.outputTokens;
      stats.cost_usd += r.costUsd;
    } catch (e) {
      stats.notes.push(`Benchmarks ${release.product_name || release.title}: ${e instanceof Error ? e.message : e}`.slice(0, 300));
      await db.from('releases').update({ benchmarks_checked_at: new Date().toISOString() }).eq('id', release.id);
    }
  }
}

/** Benchmarks für bestimmte (oder alle offenen) Releases auslesen; Kosten werden als Scan protokolliert. */
async function benchmarkBackfill(db: SupabaseClient, releaseIds?: string[]) {
  const anthropic = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY'), timeout: 60_000, maxRetries: 2 });
  let releases: BenchmarkReleaseRow[];
  if (releaseIds?.length) {
    const { data } = await db.from('releases').select(BENCHMARK_SELECT).in('id', releaseIds.slice(0, 10)).returns<BenchmarkReleaseRow[]>();
    releases = data ?? [];
  } else {
    releases = (await pendingBenchmarkReleases(db)).slice(0, 10);
  }

  const { data: run } = await db.from('scan_runs').insert({ trigger: 'manual' }).select('id').single();
  const startedAt = Date.now();
  const results = [];
  let input = 0, output = 0, cost = 0;
  for (const release of releases) {
    if (Date.now() - startedAt > 120_000) {
      results.push({ id: release.id, skipped: 'Zeitlimit' });
      continue;
    }
    try {
      const r = await benchmarkRelease(db, anthropic, release);
      input += r.inputTokens; output += r.outputTokens; cost += r.costUsd;
      results.push({ id: release.id, name: release.product_name || release.title, images: r.imagesUsed, cost_usd: Number(r.costUsd.toFixed(6)), table: r.table });
    } catch (e) {
      results.push({ id: release.id, name: release.product_name || release.title, error: e instanceof Error ? e.message : String(e) });
    }
  }
  if (run) {
    await db.from('scan_runs').update({
      status: results.some((r) => 'error' in r) ? 'partial' : 'success',
      finished_at: new Date().toISOString(),
      input_tokens: input, output_tokens: output, cost_usd: Number(cost.toFixed(6)),
      error: 'Benchmarks nachträglich ausgelesen',
    }).eq('id', run.id);
  }
  return { model: 'claude-haiku-5-5', releases: results.length, cost_usd: Number(cost.toFixed(6)), results };
}

/** Erklärungen für vorhandene Tabellen nachtragen (Werte bleiben unverändert). */
async function explainBackfill(db: SupabaseClient, releaseIds?: string[]) {
  const anthropic = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY'), timeout: 60_000, maxRetries: 2 });
  let query = db.from('releases').select(BENCHMARK_SELECT).not('benchmarks', 'is', null).order('detected_at', { ascending: false }).limit(40);
  if (releaseIds?.length) query = query.in('id', releaseIds.slice(0, 20));
  const { data } = await query.returns<BenchmarkReleaseRow[]>();
  const releases = (data ?? []).filter((r) => releaseIds?.length ? (r.benchmarks as BenchmarkTable)?.rows?.length : needsExplanations(r.benchmarks));

  const { data: run } = await db.from('scan_runs').insert({ trigger: 'manual' }).select('id').single();
  const startedAt = Date.now();
  const results = [];
  let input = 0, output = 0, cost = 0;
  for (const release of releases) {
    const name = release.product_name || release.title;
    if (Date.now() - startedAt > 120_000) {
      results.push({ id: release.id, name, skipped: 'Zeitlimit' });
      continue;
    }
    try {
      const table = release.benchmarks as BenchmarkTable;
      let sourceText = '';
      try {
        const { text, finalUrl } = await fetchText(table.source_url || release.source_url, 12_000);
        sourceText = sourceTextOf([benchmarkMaterial(text, finalUrl)]);
      } catch {
        // Quelle nicht erreichbar – Haiku erklärt dann nur bekannte Tests
      }
      const r = await explainBenchmarks(anthropic, table, name, release.companies?.name ?? '', sourceText);
      await db.from('releases').update({ benchmarks: r.table }).eq('id', release.id);
      input += r.inputTokens; output += r.outputTokens; cost += r.costUsd;
      results.push({ id: release.id, name, explained: r.table.rows.map((row) => ({ name: row.name, about: row.about })) });
    } catch (e) {
      results.push({ id: release.id, name, error: e instanceof Error ? e.message : String(e) });
    }
  }
  if (run) {
    await db.from('scan_runs').update({
      status: results.some((r) => 'error' in r) ? 'partial' : 'success',
      finished_at: new Date().toISOString(),
      input_tokens: input, output_tokens: output, cost_usd: Number(cost.toFixed(6)),
      error: 'Benchmark-Erklärungen nachgetragen',
    }).eq('id', run.id);
  }
  return { model: 'claude-haiku-5-5', releases: results.length, cost_usd: Number(cost.toFixed(6)), results };
}

// ---------------------------------------------------------------------------
// Testmodus – speichert nichts:
//   items:    Beispielmeldungen bewerten lassen
//   item_ids: bereits gefundene echte Artikel mit den aktuellen Regeln neu bewerten
// ---------------------------------------------------------------------------

async function classifyTest(
  db: SupabaseClient,
  body: { items?: Candidate[]; known?: { label: string; date: string }[]; item_ids?: number[] },
) {
  const anthropic = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY'), timeout: 60_000, maxRetries: 2 });

  if (Array.isArray(body.item_ids)) {
    const { companyNames, sourceNames } = await loadNames(db);
    const { data: rows } = await db
      .from('source_items')
      .select('id, source_id, company_id, url, title, snippet, published_at, needs_date_check, ai_attempts, status, release_id')
      .in('id', body.item_ids.slice(0, 15));
    const results = [];
    for (const row of rows ?? []) {
      const { candidate } = await prepareCandidate(row as ItemRow, companyNames, sourceNames);
      const known = (await knownReleases(db, row.company_id)).filter((k) => k.id !== row.release_id);
      const r = await classify(anthropic, candidate, known);
      results.push({ id: row.id, title: candidate.title, previous_status: row.status, ...r });
    }
    return { model: 'claude-haiku-5-5', results };
  }

  const known: KnownRelease[] = (body.known ?? []).map((k, i) => ({ ref: `R${i + 1}`, id: `test-${i + 1}`, label: k.label, date: k.date }));
  const results = [];
  for (const item of (body.items ?? []).slice(0, 10)) {
    const r = await classify(anthropic, item, known);
    results.push({ title: item.title, ...r });
  }
  return { model: 'claude-haiku-5-5', known, results };
}

// ---------------------------------------------------------------------------
// Einstieg
// ---------------------------------------------------------------------------

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Nur POST erlaubt' }, 405);
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) return json({ error: 'Server-Konfiguration fehlt' }, 500);
  if (!Deno.env.get('ANTHROPIC_API_KEY')) return json({ error: 'ANTHROPIC_API_KEY fehlt in den Supabase Secrets' }, 500);

  const db = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  if (!(await isAuthorized(req, db))) return json({ error: 'Nicht berechtigt' }, 401);

  const body = await req.json().catch(() => ({}));

  if (body.mode === 'classify-test') return json(await classifyTest(db, body));

  if (body.mode === 'benchmarks') {
    const task = benchmarkBackfill(db, Array.isArray(body.release_ids) ? body.release_ids.map(String) : undefined);
    if (body.wait === true) return json(await task.catch((e) => ({ error: e instanceof Error ? e.message : String(e) })));
    EdgeRuntime.waitUntil(task.catch((e) => console.error('Benchmarks fehlgeschlagen:', e)));
    return json({ started: true, mode: 'benchmarks' }, 202);
  }

  if (body.mode === 'explain') {
    const task = explainBackfill(db, Array.isArray(body.release_ids) ? body.release_ids.map(String) : undefined);
    if (body.wait === true) return json(await task.catch((e) => ({ error: e instanceof Error ? e.message : String(e) })));
    EdgeRuntime.waitUntil(task.catch((e) => console.error('Erklärungen fehlgeschlagen:', e)));
    return json({ started: true, mode: 'explain' }, 202);
  }

  let trigger: Trigger = ['scheduled', 'quick', 'manual'].includes(body.trigger) ? body.trigger : 'manual';
  const options: ScanOptions = {};
  if (body.trigger === 'tick') {
    const now = new Date();
    const plan = await planTick(db, now);
    if (!plan.scan) return json({ skipped: true, reason: plan.reason });
    trigger = 'scheduled';
    options.dueDevices = plan.due;
    options.checkedAt = now;
  }
  const task = runScan(db, trigger, options);
  if (body.wait === true) {
    try {
      return json(await task);
    } catch (e) {
      return json({ error: e instanceof Error ? e.message : String(e) }, 500);
    }
  }
  EdgeRuntime.waitUntil(task.catch((e) => console.error('Scan fehlgeschlagen:', e)));
  return json({ started: true, trigger }, 202);
});
