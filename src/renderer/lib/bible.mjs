// Bible helpers: book names, reference parsing ("jn 3 16", "1 cor 13:4-7", "ps 23")
// and fast keyword search over every verse.
import { normalize, parseQuery, matchesNorm } from './search.mjs';

export const BOOKS = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel',
  '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalms', 'Proverbs',
  'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
  'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi',
  'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians',
  'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon',
  'Hebrews', 'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation'
];

// Common short forms. Keys are lower case with spaces and dots removed.
const ALIASES = {
  gen: 0, ge: 0, gn: 0, ex: 1, exo: 1, exod: 1, lev: 2, lv: 2, le: 2, num: 3, nm: 3, nb: 3, nu: 3,
  deut: 4, dt: 4, de: 4, josh: 5, jos: 5, jsh: 5, judg: 6, jdg: 6, jg: 6, jdgs: 6, ru: 7, rth: 7,
  '1sam': 8, '1sa': 8, '1sm': 8, '1s': 8, '2sam': 9, '2sa': 9, '2sm': 9, '2s': 9,
  '1kgs': 10, '1ki': 10, '1kg': 10, '1k': 10, '2kgs': 11, '2ki': 11, '2kg': 11, '2k': 11,
  '1chr': 12, '1ch': 12, '1chron': 12, '2chr': 13, '2ch': 13, '2chron': 13,
  ezr: 14, neh: 15, ne: 15, est: 16, es: 16, esth: 16, jb: 17,
  ps: 18, psa: 18, psm: 18, pss: 18, psalm: 18, pslm: 18, prov: 19, pr: 19, prv: 19, pro: 19,
  eccl: 20, ecc: 20, ec: 20, eccles: 20, qoh: 20, song: 21, sos: 21, so: 21, ss: 21, songofsongs: 21, sng: 21, canticles: 21,
  isa: 22, is: 22, jer: 23, je: 23, jr: 23, lam: 24, la: 24, ezek: 25, eze: 25, ezk: 25,
  dan: 26, da: 26, dn: 26, hos: 27, ho: 27, joe: 28, jl: 28, am: 29, amo: 29, obad: 30, ob: 30, oba: 30,
  jon: 31, jnh: 31, mic: 32, mc: 32, nah: 33, na: 33, hab: 34, hb: 34, zeph: 35, zep: 35, zp: 35,
  hag: 36, hg: 36, zech: 37, zec: 37, zc: 37, mal: 38, ml: 38,
  mt: 39, matt: 39, mat: 39, mk: 40, mrk: 40, mar: 40, mr: 40, lk: 41, luk: 41, lu: 41,
  jn: 42, jhn: 42, joh: 42, ac: 43, act: 43, rom: 44, ro: 44, rm: 44,
  '1cor': 45, '1co': 45, '2cor': 46, '2co': 46, gal: 47, ga: 47, eph: 48, ephes: 48,
  phil: 49, php: 49, pp: 49, col: 50, '1thess': 51, '1th': 51, '1thes': 51, '2thess': 52, '2th': 52, '2thes': 52,
  '1tim': 53, '1ti': 53, '1tm': 53, '2tim': 54, '2ti': 54, '2tm': 54, tit: 55, ti: 55,
  phlm: 56, phm: 56, philem: 56, heb: 57, he: 57, jas: 58, jm: 58, jam: 58,
  '1pet': 59, '1pe': 59, '1pt': 59, '1p': 59, '2pet': 60, '2pe': 60, '2pt': 60, '2p': 60,
  '1jn': 61, '1jo': 61, '1jhn': 61, '1joh': 61, '2jn': 62, '2jo': 62, '2jhn': 62, '3jn': 63, '3jo': 63, '3jhn': 63,
  jud: 64, jd: 64, rev: 65, re: 65, rv: 65, revelations: 65, apocalypse: 65
};

const BOOK_KEYS = BOOKS.map((b) => normalize(b).replace(/[\s.]/g, ''));

function numberPrefix(s) {
  return s
    .replace(/^(first|1st|i)(?=\s)/, '1')
    .replace(/^(second|2nd|ii)(?=\s)/, '2')
    .replace(/^(third|3rd|iii)(?=\s)/, '3');
}

// extraNames: book names of the loaded translation (e.g. Yoruba "Johanu"), tried after English.
export function resolveBook(raw, extraNames = null) {
  let s = numberPrefix(normalize(raw).trim().replace(/\./g, ' ').replace(/\s+/g, ' '));
  const key = s.replace(/\s/g, '');
  if (!key) return -1;
  if (key in ALIASES) return ALIASES[key];
  const exact = BOOK_KEYS.indexOf(key);
  if (exact >= 0) return exact;
  const starts = BOOK_KEYS.map((k, i) => (k.startsWith(key) ? i : -1)).filter((i) => i >= 0);
  if (starts.length === 1) return starts[0];
  if (extraNames && extraNames.length) {
    const keys = extraNames.map((n) => numberPrefix(normalize(n || '')).replace(/[\s.]/g, ''));
    const ex = keys.indexOf(key);
    if (ex >= 0) return ex;
    const st = keys.map((k, i) => (k && k.startsWith(key) ? i : -1)).filter((i) => i >= 0);
    if (st.length === 1) return st[0];
  }
  return -1;
}

// Returns {book, chapter, vStart, vEnd} (vStart/vEnd may be null for a whole chapter),
// {book} alone when only a book name was typed, or null.
export function parseReference(input, extraNames = null) {
  const s = normalize(input).trim().replace(/\s+/g, ' ');
  const m = s.match(/^((?:[1-3]|i{1,3}|first|second|third|1st|2nd|3rd)?\s*\p{L}[\p{L}\p{M} .']*?)\s*(\d+)?(?:\s*[:.,\s]\s*(\d+)(?:\s*-\s*(\d+))?)?\s*$/u);
  if (!m) return null;
  const book = resolveBook(m[1], extraNames);
  if (book < 0) return null;
  if (!m[2]) return { book };
  const chapter = parseInt(m[2], 10);
  const vStart = m[3] ? parseInt(m[3], 10) : null;
  let vEnd = m[4] ? parseInt(m[4], 10) : vStart;
  if (vEnd != null && vStart != null && vEnd < vStart) vEnd = vStart;
  return { book, chapter, vStart, vEnd };
}

export function bookName(bible, index) {
  return (bible && bible.books[index] && bible.books[index].name) || BOOKS[index] || '?';
}

export function formatReference(bible, book, chapter, vStart, vEnd) {
  const name = bookName(bible, book);
  if (vStart == null) return `${name} ${chapter}`;
  if (vEnd == null || vEnd === vStart) return `${name} ${chapter}:${vStart}`;
  return `${name} ${chapter}:${vStart}–${vEnd}`;
}

// Clamp a parsed reference to what exists in this Bible.
export function clampReference(bible, ref) {
  const b = bible.books[ref.book];
  if (!b || !b.chapters.length) return null; // book not in this translation (e.g. a New Testament only Bible)
  const chapter = Math.min(Math.max(1, ref.chapter || 1), b.chapters.length);
  const count = (b.chapters[chapter - 1] || []).length;
  if (!count) return null;
  let vStart = ref.vStart == null ? null : Math.min(Math.max(1, ref.vStart), count);
  let vEnd = ref.vEnd == null ? vStart : Math.min(Math.max(vStart || 1, ref.vEnd), count);
  return { book: ref.book, chapter, vStart, vEnd };
}

// Pre-normalizes every verse once so each search is a quick scan.
export function buildIndex(bible) {
  const verses = [];
  bible.books.forEach((b, bi) =>
    b.chapters.forEach((c, ci) =>
      c.forEach((text, vi) => verses.push({ b: bi, c: ci + 1, v: vi + 1, text, norm: normalize(text) }))
    )
  );
  return verses;
}

// scope: 'all' | 'ot' | 'nt' | book index (number)
export function searchVerses(index, q, { scope = 'all', limit = 1000 } = {}) {
  const query = typeof q === 'string' ? parseQuery(q) : q;
  if (query.empty) return { total: 0, results: [] };
  const results = [];
  let total = 0;
  for (const v of index) {
    if (scope === 'ot' && v.b > 38) continue;
    if (scope === 'nt' && v.b < 39) continue;
    if (typeof scope === 'number' && v.b !== scope) continue;
    if (!matchesNorm(v.norm, query)) continue;
    total++;
    if (results.length < limit) results.push(v);
  }
  return { total, results };
}

// Turns a chapter into slides, `perSlide` verses each.
// Paraphrases such as The Message combine verses: the text sits on the first verse and the
// next verse numbers are empty. Those become one slide labelled with the range (e.g. 1:1–2).
// second: optional second translation shown under the first (same verse numbers).
export function chapterSlides(bible, book, chapter, perSlide, translationLabel, showReference = true, second = null) {
  const verses = bible.books[book].chapters[chapter - 1];
  const verses2 = second?.books[book]?.chapters[chapter - 1] || null;
  const units = [];
  verses.forEach((t, i) => {
    if (!t && units.length) units[units.length - 1].last = i + 1;
    else units.push({ first: i + 1, last: i + 1 });
  });
  const join = (arr, g) => (arr ? arr.slice(g.first - 1, g.last).filter(Boolean).join(' ') : '');
  const slides = [];
  for (let u = 0; u < units.length; u += perSlide) {
    const group = units.slice(u, u + perSlide);
    const first = group[0].first;
    const last = group[group.length - 1].last;
    const textOf = (arr) => {
      const parts = group.map((g) => ({ n: g.first, t: join(arr, g) })).filter((x) => x.t);
      return group.length === 1 ? parts[0]?.t || '' : parts.map((x) => `${x.n} ${x.t}`).join(' ');
    };
    const label2 = verses2 ? ` / ${second.id}` : '';
    const label = formatReference(bible, book, chapter, first, last);
    const ref = label + (translationLabel ? ` (${translationLabel}${label2})` : '');
    const slide = { type: 'text', kind: 'bible', text: textOf(verses), caption: showReference ? ref : '', label, verse: first, verseEnd: last };
    if (verses2) slide.text2 = textOf(verses2);
    slides.push(slide);
  }
  return slides;
}
