// Reine Hilfsfunktionen zum Auslesen von Quellen – ohne Netzwerk und ohne Deno-APIs,
// damit sie sich lokal mit Beispieldaten testen lassen (tests/feeds.test.ts).

export interface FeedItem {
  url: string;
  title: string;
  snippet: string | null;
  publishedAt: string | null; // ISO-Datum oder null, wenn die Quelle keins nennt
}

export interface ArticleInfo {
  title: string | null;
  description: string | null;
  publishedAt: string | null;
  text: string;
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/** Macht aus HTML/XML-Fragmenten lesbaren Text (auch doppelt kodiertes HTML aus Feeds). */
export function htmlToText(input: string): string {
  let text = input.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  for (let pass = 0; pass < 2; pass++) {
    text = text
      .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]*>/g, ' ');
    text = decodeEntities(text);
  }
  return text.replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// Datum
// ---------------------------------------------------------------------------

/** Wandelt Datumsangaben aus Feeds/Seiten in ISO um; unplausible Werte → null. */
export function parseDate(value: string | null | undefined, now = Date.now()): string | null {
  if (!value) return null;
  const time = Date.parse(value.trim());
  if (!Number.isFinite(time)) return null;
  const year = new Date(time).getUTCFullYear();
  if (year < 2000 || time > now + 2 * 86_400_000) return null;
  return new Date(time).toISOString();
}

const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December|' +
  'Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec';

/** Sucht ein ausgeschriebenes Datum („October 15, 2026“, „15 Oct 2026“, „2026-10-15“, „2026/10/15“) im Text. */
export function findDateInText(text: string, now = Date.now()): string | null {
  const patterns = [
    new RegExp(`\\b(${MONTHS})\\.?\\s+(\\d{1,2}),?\\s+(20\\d{2})\\b`, 'i'),
    new RegExp(`\\b(\\d{1,2})\\s+(${MONTHS})\\.?,?\\s+(20\\d{2})\\b`, 'i'),
    /\b(20\d{2})-(\d{2})-(\d{2})\b/,
    /\b(20\d{2})\/(\d{2})\/(\d{2})\b/, // z. B. DeepSeek: „Release 2026/11/13“
  ];
  for (const pattern of patterns) {
    const m = text.match(pattern);
    if (!m) continue;
    const candidate = /^\d{4}$/.test(m[1]) ? `${m[1]}-${m[2]}-${m[3]}T00:00:00Z` : `${m[0].replace(/\./g, '')} 00:00:00 UTC`;
    const iso = parseDate(candidate, now);
    if (iso) return iso;
  }
  return null;
}

export function isTooOld(publishedAt: string | null, maxAgeDays: number, now = Date.now()): boolean {
  if (!publishedAt) return false;
  return now - Date.parse(publishedAt) > maxAgeDays * 86_400_000;
}

// ---------------------------------------------------------------------------
// URLs
// ---------------------------------------------------------------------------

// Parameter, die den Artikel bestimmen (z. B. Qwen: qwen.ai/blog?id=qwen4-max) – alle anderen
// (utm_…, ref, …) sind nur Tracking und werden entfernt.
const ID_PARAMS = new Set(['id', 'p', 'post', 'article', 'slug']);

function idQuery(u: URL): string {
  const kept = [...u.searchParams].filter(([k]) => ID_PARAMS.has(k.toLowerCase())).sort(([a], [b]) => a.localeCompare(b));
  return kept.length ? `?${new URLSearchParams(kept)}` : '';
}

/** Schlüssel für den Duplikatschutz: gleiche Seite = gleicher Schlüssel, egal ob mit www, /, ?utm=… oder #. */
export function urlKey(url: string): string {
  const u = new URL(url);
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const path = u.pathname.replace(/\/+$/, '');
  return `${host}${path}${idQuery(u)}`.toLowerCase();
}

function absoluteUrl(href: string, base: string): string | null {
  try {
    const u = new URL(decodeEntities(href.trim()), base);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    u.hash = '';
    const query = idQuery(u);
    u.search = '';
    return u.href.replace(/\/$/, '') + query;
  } catch {
    return null;
  }
}

function titleFromSlug(url: string): string {
  const slug = new URL(url).pathname.split('/').filter(Boolean).pop() ?? url;
  const words = slug.replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// ---------------------------------------------------------------------------
// RSS / Atom
// ---------------------------------------------------------------------------

function tagContent(block: string, name: string): string | null {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? m[1] : null;
}

function atomLink(block: string): string | null {
  const links = [...block.matchAll(/<link\b([^>]*)\/?>/gi)].map((m) => m[1]);
  const pick =
    links.find((a) => /rel\s*=\s*["']alternate["']/i.test(a)) ??
    links.find((a) => !/rel\s*=/i.test(a)) ??
    links[0];
  return pick?.match(/href\s*=\s*["']([^"']+)["']/i)?.[1] ?? null;
}

export function parseFeed(xml: string, baseUrl: string, now = Date.now()): FeedItem[] {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  const items: FeedItem[] = [];
  const seen = new Set<string>();

  for (const block of blocks) {
    let href = tagContent(block, 'link');
    if (!href || !href.trim()) href = atomLink(block);
    if (!href) {
      const guid = tagContent(block, 'guid');
      if (guid && /^https?:\/\//.test(guid.trim())) href = guid;
    }
    const url = href ? absoluteUrl(htmlToText(href), baseUrl) : null;
    if (!url || seen.has(url)) continue;
    seen.add(url);

    const description =
      tagContent(block, 'description') ?? tagContent(block, 'content:encoded') ??
      tagContent(block, 'summary') ?? tagContent(block, 'content');
    const snippet = description ? htmlToText(description).slice(0, 600) : null;
    const date =
      tagContent(block, 'pubDate') ?? tagContent(block, 'dc:date') ??
      tagContent(block, 'published') ?? tagContent(block, 'updated');

    items.push({
      url,
      title: htmlToText(tagContent(block, 'title') ?? '') || titleFromSlug(url),
      snippet: snippet || null,
      publishedAt: parseDate(date ? htmlToText(date) : null, now),
    });
  }
  return items;
}

// ---------------------------------------------------------------------------
// HTML-News-Seiten (für Firmen ohne RSS-Feed)
// ---------------------------------------------------------------------------

/** Sammelt Artikel-Links einer News-Seite in Seitenreihenfolge (neueste stehen meist oben). */
export function extractLinks(html: string, pageUrl: string, pattern: RegExp, now = Date.now()): FeedItem[] {
  const found = new Map<string, FeedItem>();
  for (const m of html.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = absoluteUrl(m[1], pageUrl);
    if (!url || !pattern.test(url)) continue;
    const text = htmlToText(m[2]).slice(0, 300);
    const previous = found.get(url);
    if (previous && previous.title.length >= text.length) continue;
    found.set(url, {
      url,
      title: text || previous?.title || titleFromSlug(url),
      snippet: null,
      publishedAt: findDateInText(text, now) ?? previous?.publishedAt ?? null,
    });
  }
  return [...found.values()];
}

// ---------------------------------------------------------------------------
// Artikelseiten
// ---------------------------------------------------------------------------

function metaContent(html: string, key: string): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m =
    html.match(new RegExp(`<meta[^>]+(?:property|name|itemprop)\\s*=\\s*["']${escaped}["'][^>]*content\\s*=\\s*["']([^"']*)["']`, 'i')) ??
    html.match(new RegExp(`<meta[^>]+content\\s*=\\s*["']([^"']*)["'][^>]*(?:property|name|itemprop)\\s*=\\s*["']${escaped}["']`, 'i'));
  return m ? decodeEntities(m[1]).trim() || null : null;
}

export function parseArticle(html: string, now = Date.now()): ArticleInfo {
  const title =
    metaContent(html, 'og:title') ?? metaContent(html, 'twitter:title') ??
    (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ? htmlToText(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)![1]) : null);
  const description = metaContent(html, 'og:description') ?? metaContent(html, 'description');

  const bodyHtml =
    [/<article\b[\s\S]*?<\/article>/i, /<main\b[\s\S]*?<\/main>/i]
      .map((re) => html.match(re)?.[0])
      .find((part) => part && htmlToText(part).length > 500) ?? html;
  const text = htmlToText(bodyHtml).slice(0, 6000);

  const publishedAt =
    parseDate(metaContent(html, 'article:published_time'), now) ??
    parseDate(html.match(/"datePublished"\s*:\s*"([^"]+)"/)?.[1], now) ??
    parseDate(metaContent(html, 'date') ?? metaContent(html, 'datePublished'), now) ??
    parseDate(html.match(/<time[^>]+datetime\s*=\s*["']([^"']+)["']/i)?.[1], now) ??
    findDateInText(text.slice(0, 1500), now);

  return { title: title ? title.slice(0, 300) : null, description, publishedAt, text };
}

const CJK = /[぀-ヿ㐀-鿿가-힯＀-￯]/g;

/** Überwiegend Chinesisch/Japanisch/Koreanisch? (z. B. Qwen-Artikelseiten, deren Feed aber Englisch ist) */
export function isMostlyCjk(s: string | null | undefined): boolean {
  if (!s) return false;
  const cjk = s.match(CJK)?.length ?? 0;
  return cjk > 0 && cjk >= s.replace(/\s/g, '').length * 0.3;
}

/** Entfernt angehängte Seitennamen: „The full DeepSeek App … | DeepSeek API Docs“ → „The full DeepSeek App …“. */
export function cleanTitle(title: string): string {
  return title.replace(/\s+\|\s+[^|]{2,40}\b(docs|blog|news|newsroom|research)\s*$/i, '').trim();
}

/**
 * Wählt Titel und Text, die Claude bewerten soll: bevorzugt die Artikelseite – außer sie ist
 * praktisch leer (Seite wird erst im Browser aufgebaut) oder nur auf Chinesisch, während der Feed
 * englischen Text liefert. Dann zählen Titel und Auszug aus dem Feed.
 */
export function chooseCandidateText(
  article: ArticleInfo | null, feedTitle: string, feedSnippet: string | null,
): { title: string; text: string } {
  const feedIsLatin = !isMostlyCjk(feedTitle);
  const useArticleTitle = article?.title && !(isMostlyCjk(article.title) && feedIsLatin);
  const title = cleanTitle(useArticleTitle ? article!.title! : feedTitle);
  const description = article?.description && !(isMostlyCjk(article.description) && feedIsLatin) ? article.description : null;
  const articleText = article && article.text.length >= 300 && !(isMostlyCjk(article.text) && feedIsLatin) ? article.text : null;
  const body = articleText ?? feedSnippet ?? article?.text ?? '';
  return { title, text: [description, body].filter(Boolean).join('\n\n').slice(0, 4000) };
}

// ---------------------------------------------------------------------------
// Stichwortfilter für allgemeine Feeds (spart KI-Aufrufe bei offensichtlich Irrelevantem)
// ---------------------------------------------------------------------------

const STRONG_TERMS =
  /\b(gemini|gemma|imagen|veo|lyria|genie|nano banana|notebooklm|alphafold|alphaevolve|llama|muse|meta ai|segment anything|gpt[-‑\s]?\d|sora|chatgpt|codex|claude|flux|gen-\d|midjourney|runway|deep research|agents?|agentic|mistral|magistral|devstral|codestral|voxtral|pixtral|grok|deepseek|qwen\d*|eleven ?(v\d+|music|turbo|flash)|scribe)\b/i;
const LAUNCH_TERMS =
  /\b(introduc\w*|launch\w*|releas\w*|announc\w*|unveil\w*|available|rolling out|now in|preview|open[- ]?source|open weights)\b/i;
const AI_TERMS = /\b(ai|model|models|llm|multimodal)\b/i;

export function passesPrefilter(title: string, snippet: string | null): boolean {
  const text = `${title} ${snippet ?? ''}`;
  return STRONG_TERMS.test(text) || (LAUNCH_TERMS.test(text) && AI_TERMS.test(text));
}
