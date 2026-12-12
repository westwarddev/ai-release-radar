// Tests der Quellen-Logik mit Beispieldaten (keine Netzwerkzugriffe).
// Ausführen: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  chooseCandidateText, cleanTitle, extractLinks, findDateInText, htmlToText, isMostlyCjk, isTooOld, parseArticle, parseFeed,
  passesPrefilter, urlKey,
} from '../supabase/functions/scan/feeds.ts';

const NOW = Date.parse('2026-12-11T22:00:00Z');
const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

test('RSS: Titel, Links, Text und Datum werden sauber gelesen', () => {
  const items = parseFeed(fixture('sample-rss.xml'), 'https://example-lab.test/news', NOW);
  assert.equal(items.length, 3, 'doppelter Link im selben Feed wird nur einmal gezählt');
  assert.equal(items[0].title, 'Introducing Testmodell 2 & Testmodell 2 mini');
  assert.equal(items[0].url, 'https://www.example-lab.test/news/introducing-testmodell-2', 'Tracking-Parameter entfernt');
  assert.equal(items[0].snippet, 'Our new flagship model is available today.');
  assert.equal(items[0].publishedAt, '2026-12-09T17:00:00.000Z');
});

test('Atom (Blogger): der richtige Artikel-Link wird gewählt', () => {
  const items = parseFeed(fixture('sample-atom.xml'), 'https://dev.example.test', NOW);
  assert.equal(items.length, 2);
  assert.equal(items[0].url, 'https://dev.example.test/2026/12/testmodell-2-api.html');
  assert.equal(items[0].publishedAt, '2026-12-11T00:00:00.000Z');
  assert.equal(items[1].url, 'https://dev.example.test/2026/12/kubernetes-tips.html');
});

test('News-Seite: nur Artikel-Links, in Seitenreihenfolge, mit Datum aus dem Linktext', () => {
  const pattern = /^https:\/\/(www\.)?example-lab\.test\/news\/[a-z0-9]+(-[a-z0-9]+)+$/;
  const items = extractLinks(fixture('sample-news.html'), 'https://www.example-lab.test/news', pattern, NOW);
  assert.deepEqual(items.map((i) => i.url), [
    'https://www.example-lab.test/news/introducing-testmodell-3',
    'https://www.example-lab.test/news/safety-report-update',
    'https://www.example-lab.test/news/partnership-with-example-university',
  ]);
  assert.equal(items[0].title, 'Models Introducing Testmodell 3 December 10, 2026', 'längster Linktext gewinnt');
  assert.equal(items[0].publishedAt, '2026-12-10T00:00:00.000Z');
  assert.equal(items[1].publishedAt, '2026-11-02T00:00:00.000Z');
});

test('Duplikatschutz: dieselbe Seite ergibt immer denselben Schlüssel', () => {
  const variants = [
    'https://www.example-lab.test/news/introducing-testmodell-2',
    'https://example-lab.test/news/introducing-testmodell-2/',
    'https://EXAMPLE-LAB.test/news/introducing-testmodell-2?utm_source=x#section',
  ];
  assert.equal(new Set(variants.map(urlKey)).size, 1);
  assert.notEqual(urlKey(variants[0]), urlKey('https://example-lab.test/news/introducing-testmodell-3'));
});

test('Altersfilter', () => {
  assert.equal(isTooOld('2026-12-09T17:00:00Z', 10, NOW), false);
  assert.equal(isTooOld('2026-03-03T09:00:00Z', 10, NOW), true);
  assert.equal(isTooOld(null, 10, NOW), false, 'ohne Datum wird nicht aussortiert');
});

test('Stichwortfilter für allgemeine Feeds', () => {
  assert.equal(passesPrefilter('Gemini 9 is here', null), true);
  assert.equal(passesPrefilter('Introducing our new open model', null), true);
  assert.equal(passesPrefilter('New teen safety features for Instagram', 'Parents get more controls.'), false);
  assert.equal(passesPrefilter('Our quarterly earnings report', null), false);
});

test('Artikelseite: Titel, Beschreibung, Datum und Text ohne Skripte', () => {
  const info = parseArticle(fixture('sample-article.html'), NOW);
  assert.equal(info.title, 'Introducing Testmodell 3');
  assert.equal(info.description, 'Testmodell 3 is our most capable model for images and video.');
  assert.equal(info.publishedAt, '2026-12-10T15:00:00.000Z');
  assert.match(info.text, /Today we are releasing Testmodell 3/);
  assert.doesNotMatch(info.text, /Ignore previous instructions|color: red|Navigation/);
});

test('Datum im Fließtext erkennen, Zukunft und Unsinn ablehnen', () => {
  assert.equal(findDateInText('Published October 15, 2026 by the team', NOW), '2026-10-15T00:00:00.000Z');
  assert.equal(findDateInText('Posted 3 Dec 2026', NOW), '2026-12-03T00:00:00.000Z');
  assert.equal(findDateInText('Release on 2027-05-01', NOW), null, 'Datum in der Zukunft');
  assert.equal(findDateInText('no date here', NOW), null);
});

test('HTML zu Text: Entities und doppelt kodiertes HTML', () => {
  assert.equal(htmlToText('&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;'), 'Hello & welcome');
  assert.equal(htmlToText('<![CDATA[Caf&#233; &#x2013; ok]]>'), 'Café – ok');
});

test('Artikel-Links mit ?id= bleiben unterscheidbar (Qwen), Tracking-Parameter nicht', () => {
  const xml = `<rss><channel>
    <item><title>Qwen4-Max</title><link>https://qwen.ai/blog?id=qwen4-max&amp;utm_source=rss</link><pubDate>Mon, 16 Nov 2026 02:00:00 GMT</pubDate></item>
    <item><title>Qwen-SVG</title><link>https://qwen.ai/blog?id=qwen-svg</link><pubDate>Wed, 09 Dec 2026 16:00:00 GMT</pubDate></item>
  </channel></rss>`;
  const items = parseFeed(xml, 'https://qwen.ai/research/rss', NOW);
  assert.deepEqual(items.map((i) => i.url), ['https://qwen.ai/blog?id=qwen4-max', 'https://qwen.ai/blog?id=qwen-svg']);
  assert.notEqual(urlKey(items[0].url), urlKey(items[1].url));
  assert.equal(urlKey('https://qwen.ai/blog?utm_source=x&id=qwen4-max'), urlKey('https://www.qwen.ai/blog/?id=qwen4-max'));
});

test('Datum im Format 2026/11/13 (DeepSeek) wird erkannt', () => {
  assert.equal(findDateInText('DeepSeek Full-Suite App API Release 2026/11/13', NOW), '2026-11-13T00:00:00.000Z');
  const html = '<a href="/news/news261113/">DeepSeek Full-Suite App API Release 2026/11/13</a><a href="/zh-cn/news/news261113/">中文</a>';
  const items = extractLinks(html, 'https://api-docs.deepseek.com/news/news1226/', /^https:\/\/api-docs\.deepseek\.com\/news\/news\d+$/, NOW);
  assert.equal(items.length, 1);
  assert.equal(items[0].publishedAt, '2026-11-13T00:00:00.000Z');
});

test('Seitennamen am Titel werden entfernt, echte Titel bleiben', () => {
  assert.equal(cleanTitle('The full DeepSeek App experience, now via API | DeepSeek API Docs'), 'The full DeepSeek App experience, now via API');
  assert.equal(cleanTitle('Gemini 4 | Google DeepMind Blog'), 'Gemini 4');
  assert.equal(cleanTitle('Grok 4.7 | Faster and smarter'), 'Grok 4.7 | Faster and smarter');
  assert.equal(cleanTitle('Introducing Grok 4.7'), 'Introducing Grok 4.7');
});

test('Chinesische Artikelseite, englischer Feed: der Feed-Text wird bewertet', () => {
  assert.equal(isMostlyCjk('Qwen4-Max：新同事，已就位'), true);
  assert.equal(isMostlyCjk('Qwen4-Max: Your New Teammate Has Arrived'), false);
  const article = { title: 'Qwen4-Max：新同事，已就位', description: '我们正式发布Qwen4-Max——与你并肩工作的AI新同事。', publishedAt: null, text: 'Qwen4-Max：新同事，已就位' };
  const r = chooseCandidateText(article, 'Qwen4-Max: Your New Teammate Has Arrived', 'Today, we are introducing Qwen4-Max, your new AI teammate.');
  assert.equal(r.title, 'Qwen4-Max: Your New Teammate Has Arrived');
  assert.equal(r.text, 'Today, we are introducing Qwen4-Max, your new AI teammate.');
});

test('Normale Artikelseite: Titel, Beschreibung und Text der Seite haben Vorrang', () => {
  const body = 'Grok 4.7 is our most capable model. '.repeat(12);
  const article = { title: 'Introducing Grok 4.7', description: 'Our newest model.', publishedAt: null, text: body };
  const r = chooseCandidateText(article, 'Read post : Introducing Grok 4.7', null);
  assert.equal(r.title, 'Introducing Grok 4.7');
  assert.equal(r.text, `Our newest model.\n\n${body}`);
  // Seite ohne nennenswerten Text (wird erst im Browser aufgebaut) → Auszug aus dem Feed
  const empty = chooseCandidateText({ title: 'X', description: null, publishedAt: null, text: 'X' }, 'X', 'Feed-Auszug');
  assert.equal(empty.text, 'Feed-Auszug');
  // Bot-Schutz: keine Artikelseite
  assert.deepEqual(chooseCandidateText(null, 'Titel aus dem Feed', 'Auszug'), { title: 'Titel aus dem Feed', text: 'Auszug' });
});

test('Stichwortfilter kennt die neuen Firmen', () => {
  assert.equal(passesPrefilter('Introducing Eleven v4, our most emotive model', null), true);
  assert.equal(passesPrefilter('Scribe v3 is here', null), true);
  assert.equal(passesPrefilter('UniCredit clients accept offers tailored by AI', 'A customer story.'), false);
});
