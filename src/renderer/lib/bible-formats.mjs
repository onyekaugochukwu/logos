// Reads Bibles in the common free formats and turns them into Logos's own shape:
//   { id, name, books: [ { name, chapters: [ [verse1, verse2, …], … ] } × 66 ] }
// Supported: USFX, USFM, VPL (eBible.org downloads), OSIS, Zefania, OpenSong,
// CSV/TSV, scrollmapper JSON, Logos JSON and simple JSON arrays.
// Deuterocanonical books are skipped (Logos uses the 66-book Protestant canon).
import { BOOKS, resolveBook } from './bible.mjs';

export const USFM_CODES = ['GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA', '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH', 'EST', 'JOB', 'PSA', 'PRO', 'ECC', 'SNG', 'ISA', 'JER', 'LAM', 'EZK', 'DAN', 'HOS', 'JOL', 'AMO', 'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL', 'MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV'];
export const OSIS_CODES = ['Gen', 'Exod', 'Lev', 'Num', 'Deut', 'Josh', 'Judg', 'Ruth', '1Sam', '2Sam', '1Kgs', '2Kgs', '1Chr', '2Chr', 'Ezra', 'Neh', 'Esth', 'Job', 'Ps', 'Prov', 'Eccl', 'Song', 'Isa', 'Jer', 'Lam', 'Ezek', 'Dan', 'Hos', 'Joel', 'Amos', 'Obad', 'Jonah', 'Mic', 'Nah', 'Hab', 'Zeph', 'Hag', 'Zech', 'Mal', 'Matt', 'Mark', 'Luke', 'John', 'Acts', 'Rom', '1Cor', '2Cor', 'Gal', 'Eph', 'Phil', 'Col', '1Thess', '2Thess', '1Tim', '2Tim', 'Titus', 'Phlm', 'Heb', 'Jas', '1Pet', '2Pet', '1John', '2John', '3John', 'Jude', 'Rev'];
// A few alternative codes seen in the wild.
const CODE_ALIASES = { EZE: 25, JOE: 28, NAH: 33, MAR: 40, JOH: 42, PHI: 49, JAM: 58, SON: 21, SOS: 21, PS: 18, PSS: 18 };

export function bookFromCode(code) {
  const c = String(code || '').trim();
  let i = USFM_CODES.indexOf(c.toUpperCase());
  if (i >= 0) return i;
  i = OSIS_CODES.findIndex((x) => x.toLowerCase() === c.toLowerCase());
  if (i >= 0) return i;
  if (CODE_ALIASES[c.toUpperCase()] != null) return CODE_ALIASES[c.toUpperCase()];
  return -1;
}

export function decodeEntities(s) {
  return String(s)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
}

function cleanText(s) {
  return decodeEntities(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').replace(/\s+([,.;:?!’”)\]])/g, '$1').replace(/([(\[“‘])\s+/g, '$1').trim();
}

function attr(attrs, name) {
  const m = String(attrs).match(new RegExp('\\b' + name + '\\s*=\\s*"([^"]*)"', 'i')) || String(attrs).match(new RegExp('\\b' + name + "\\s*=\\s*'([^']*)'", 'i'));
  return m ? m[1] : null;
}

function emptyBible() {
  return BOOKS.map((name) => ({ name, chapters: [] }));
}

function put(books, b, c, v, text) {
  if (b < 0 || b > 65 || !(c >= 1) || !(v >= 1)) return;
  const book = books[b];
  while (book.chapters.length < c) book.chapters.push([]);
  const ch = book.chapters[c - 1];
  while (ch.length < v) ch.push('');
  ch[v - 1] = ch[v - 1] ? ch[v - 1] + ' ' + text : text;
}

function finish(books, meta) {
  let verses = 0;
  for (const b of books) {
    b.chapters = b.chapters.map((c) => c.map((t) => t || ''));
    for (const c of b.chapters) verses += c.filter(Boolean).length;
  }
  if (!verses) throw new Error('No verses found in this file.');
  return { id: meta.id || 'BIBLE', name: meta.name || meta.id || 'Bible', language: meta.language || '', copyright: meta.copyright || '', books, verseCount: verses };
}

// ---- USFX (eBible.org) ----
export function parseUSFX(xml, meta = {}) {
  const books = emptyBible();
  const bookRe = /<book\b([^>]*)>([\s\S]*?)<\/book>/g;
  let m;
  while ((m = bookRe.exec(xml))) {
    const b = bookFromCode(attr(m[1], 'id'));
    if (b < 0) continue;
    let body = m[2];
    const h = body.match(/<h>([\s\S]*?)<\/h>/) || body.match(/<toc\b[^>]*level="2"[^>]*>([\s\S]*?)<\/toc>/);
    if (h && cleanText(h[1])) books[b].name = cleanText(h[1]);
    body = body
      .replace(/<(f|fe|x|ef|ex|rem|h|toc|s|d|ms|mt|mr|r|sr|id|ide|cl|cp|ca|va|vp|fig|periph)\b[^>]*\/>/g, ' ')
      .replace(/<(f|fe|x|ef|ex|rem|h|toc|s|d|ms|mt|mr|r|sr|id|ide|cl|cp|ca|va|vp|fig|periph)\b[^>]*>[\s\S]*?<\/\1>/g, ' ');
    const tokRe = /<c\b([^>]*)\/>|<v\b([^>]*)\/>|<ve\s*\/>/g;
    let chapter = 0;
    let verse = 0;
    let last = 0;
    let open = false;
    let t;
    const flush = (end) => {
      if (open && chapter && verse) {
        const txt = cleanText(body.slice(last, end));
        if (txt) put(books, b, chapter, verse, txt);
      }
    };
    while ((t = tokRe.exec(body))) {
      flush(t.index);
      if (t[1] !== undefined) { chapter = parseInt(attr(t[1], 'id'), 10); open = false; }
      else if (t[2] !== undefined) { verse = parseInt(attr(t[2], 'id'), 10); open = true; }
      else open = false;
      last = tokRe.lastIndex;
    }
    flush(body.length);
  }
  return finish(books, meta);
}

// ---- USFM (one or more book files) ----
export function parseUSFM(texts, meta = {}) {
  const books = emptyBible();
  for (const raw of [].concat(texts)) {
    const idm = raw.match(/\\id\s+([A-Z0-9]{3})/);
    if (!idm) continue;
    const b = bookFromCode(idm[1]);
    if (b < 0) continue;
    const h = raw.match(/^\\h\s+(.+)$/m) || raw.match(/^\\toc2\s+(.+)$/m);
    if (h) books[b].name = h[1].trim();
    let s = raw
      .replace(/\\(f|fe|x|ef|ex)\s[\s\S]*?\\\1\*/g, ' ')
      .replace(/\\\+?w\s+([^|\\]*?)(\|[^\\]*)?\\\+?w\*/g, '$1')
      .replace(/^\\(id|ide|h|toc\d|mt\d?|ms\d?|mr|s\d?|sr|r|rem|d|cl|sts|restore|is\d?|ip|imt\d?|io\d?|iot|ie)\b.*$/gm, ' ');
    const tokRe = /\\c\s+(\d+)|\\v\s+(\d+)[\w-]*/g;
    let chapter = 0;
    let verse = 0;
    let last = 0;
    let t;
    const flush = (end) => {
      if (chapter && verse) {
        const txt = cleanText(s.slice(last, end).replace(/\\\+?[a-z0-9]+\*?/gi, ' '));
        if (txt) put(books, b, chapter, verse, txt);
      }
    };
    while ((t = tokRe.exec(s))) {
      flush(t.index);
      if (t[1]) { chapter = +t[1]; verse = 0; } else verse = +t[2];
      last = tokRe.lastIndex;
    }
    flush(s.length);
  }
  return finish(books, meta);
}

// ---- VPL: "GEN 1:1 In the beginning…" or <v b="GEN" c="1" v="1">…</v> ----
export function parseVPL(text, meta = {}) {
  const books = emptyBible();
  const lineRe = /^\s*([1-4]?[A-Za-z]{2,5})\s+(\d+):(\d+)\s+(.*)$/gm;
  let m;
  let n = 0;
  while ((m = lineRe.exec(text))) {
    const b = bookFromCode(m[1]);
    if (b >= 0) { put(books, b, +m[2], +m[3], cleanText(m[4])); n++; }
  }
  if (!n) {
    const xmlRe = /<v\b([^>]*)>([\s\S]*?)<\/v>/g;
    while ((m = xmlRe.exec(text))) {
      const b = bookFromCode(attr(m[1], 'b'));
      if (b >= 0) put(books, b, +attr(m[1], 'c'), +attr(m[1], 'v'), cleanText(m[2]));
    }
  }
  return finish(books, meta);
}

// ---- OSIS (milestone or container verses) ----
export function parseOSIS(xml, meta = {}) {
  const books = emptyBible();
  const body = xml.replace(/<note\b[\s\S]*?<\/note>/g, ' ').replace(/<title\b[\s\S]*?<\/title>/g, ' ');
  const ref = (osisID) => {
    const first = String(osisID).split(/\s+/)[0];
    const [code, c, v] = first.split('.');
    return { b: bookFromCode(code), c: +c, v: +v };
  };
  if (/<verse\b[^>]*\bsID=/.test(body)) {
    const startRe = /<verse\b([^>]*)\/>/g;
    let m;
    while ((m = startRe.exec(body))) {
      const sid = attr(m[1], 'sID');
      const osisID = attr(m[1], 'osisID');
      if (!sid || !osisID) continue;
      const endTag = body.indexOf(`eID="${sid}"`, startRe.lastIndex);
      if (endTag < 0) continue;
      const endStart = body.lastIndexOf('<', endTag);
      const r = ref(osisID);
      put(books, r.b, r.c, r.v, cleanText(body.slice(startRe.lastIndex, endStart)));
    }
  } else {
    const re = /<verse\b([^>]*)>([\s\S]*?)<\/verse>/g;
    let m;
    while ((m = re.exec(body))) {
      const r = ref(attr(m[1], 'osisID'));
      put(books, r.b, r.c, r.v, cleanText(m[2]));
    }
  }
  return finish(books, meta);
}

// ---- Zefania XML ----
export function parseZefania(xml, meta = {}) {
  const books = emptyBible();
  const body = xml.replace(/<NOTE\b[\s\S]*?<\/NOTE>/gi, ' ').replace(/<BR\s*\/?>/gi, ' ');
  const bookRe = /<BIBLEBOOK\b([^>]*)>([\s\S]*?)<\/BIBLEBOOK>/gi;
  let m;
  while ((m = bookRe.exec(body))) {
    const n = parseInt(attr(m[1], 'bnumber'), 10);
    if (!(n >= 1 && n <= 66)) continue;
    const bname = attr(m[1], 'bname');
    if (bname) books[n - 1].name = decodeEntities(bname);
    const chRe = /<CHAPTER\b([^>]*)>([\s\S]*?)<\/CHAPTER>/gi;
    let c;
    while ((c = chRe.exec(m[2]))) {
      const cn = parseInt(attr(c[1], 'cnumber'), 10);
      const vRe = /<VERS\b([^>]*)>([\s\S]*?)<\/VERS>/gi;
      let v;
      while ((v = vRe.exec(c[2]))) put(books, n - 1, cn, parseInt(attr(v[1], 'vnumber'), 10), cleanText(v[2]));
    }
  }
  const title = (xml.match(/<XMLBIBLE\b[^>]*biblename="([^"]*)"/i) || xml.match(/<title>([^<]*)<\/title>/i) || [])[1];
  return finish(books, { ...meta, name: meta.name || (title && decodeEntities(title)) });
}

// ---- OpenSong XML Bible: <bible><b n="Genesis"><c n="1"><v n="1">… ----
export function parseOpenSong(xml, meta = {}) {
  const books = emptyBible();
  const bookRe = /<b\b([^>]*)>([\s\S]*?)<\/b>/g;
  let m;
  let order = 0;
  while ((m = bookRe.exec(xml))) {
    const name = decodeEntities(attr(m[1], 'n') || '');
    let b = resolveBook(name);
    if (b < 0) b = order;
    order = b + 1;
    if (b > 65) continue;
    if (name) books[b].name = name;
    const chRe = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
    let c;
    while ((c = chRe.exec(m[2]))) {
      const cn = parseInt(attr(c[1], 'n'), 10);
      const vRe = /<v\b([^>]*)>([\s\S]*?)<\/v>/g;
      let v;
      while ((v = vRe.exec(c[2]))) put(books, b, cn, parseInt(attr(v[1], 'n'), 10), cleanText(v[2]));
    }
  }
  return finish(books, meta);
}

// ---- CSV / TSV: book,chapter,verse,text ----
function splitCsvLine(line, delim) {
  if (delim === '\t') return line.split('\t');
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
}

export function parseCSV(text, meta = {}) {
  const books = emptyBible();
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  const delim = (lines[0].match(/\t/g) || []).length >= 3 ? '\t' : lines[0].includes('|') && !lines[0].includes(',') ? '|' : ',';
  for (const line of lines) {
    const cols = splitCsvLine(line, delim);
    if (cols.length < 4) continue;
    // Some files start with an id column: id,book,chapter,verse,text
    const off = cols.length >= 5 && /^\d{5,}$/.test(cols[0]) ? 1 : 0;
    const [bk, ch, vs] = cols.slice(off, off + 3);
    const text = cols.slice(off + 3).join(delim === ',' ? ',' : ' ');
    if (!/^\d+$/.test(ch) || !/^\d+$/.test(vs)) continue; // header
    let b = /^\d+$/.test(bk) ? parseInt(bk, 10) - 1 : bookFromCode(bk);
    if (b < 0) b = resolveBook(bk);
    put(books, b, +ch, +vs, cleanText(text));
  }
  return finish(books, meta);
}

// ---- JSON (Logos, scrollmapper, simple arrays) ----
export function parseJSON(text, meta = {}) {
  const j = JSON.parse(text.replace(/^﻿/, ''));
  const books = emptyBible();
  const src = Array.isArray(j) ? j : j.books;
  if (!Array.isArray(src)) throw new Error('Unknown JSON Bible layout.');
  src.forEach((bk, i) => {
    let b = bk.name ? resolveBook(bk.name) : -1;
    if (b < 0) b = i;
    if (b > 65) return;
    if (bk.name) books[b].name = bk.name;
    (bk.chapters || []).forEach((c, ci) => {
      if (Array.isArray(c)) c.forEach((t, vi) => put(books, b, ci + 1, vi + 1, cleanText(t)));
      else (c.verses || []).forEach((v) => put(books, b, c.chapter || ci + 1, v.verse, cleanText(v.text)));
    });
  });
  const name = j.name || (typeof j.translation === 'string' ? j.translation.replace(/^[^:]+:\s*/, '') : '');
  const id = j.id || (typeof j.translation === 'string' && j.translation.includes(':') ? j.translation.split(':')[0] : '');
  return finish(books, { ...meta, id: meta.id || id, name: meta.name || name });
}

export function detectFormat(text) {
  const head = text.slice(0, 4000);
  if (/<usfx\b/i.test(head) || /<book\b[^>]*\bid="[A-Z0-9]{3}"/.test(head)) return 'usfx';
  if (/<osis\b/i.test(head)) return 'osis';
  if (/<XMLBIBLE\b/i.test(head)) return 'zefania';
  if (/<bible\b/i.test(head) && /<b\s+n=/.test(text.slice(0, 20000))) return 'opensong';
  if (/^\s*[[{]/.test(head)) return 'json';
  if (/\\id\s+[A-Z0-9]{3}/.test(head)) return 'usfm';
  if (/^\s*[1-4]?[A-Z]{2,3}\s+\d+:\d+\s/m.test(head) || /<v\s+b="/.test(head)) return 'vpl';
  if (/^[^\n]*[,\t|][^\n]*\d+[,\t|]\s*\d+[,\t|]/m.test(head)) return 'csv';
  return null;
}

const PARSERS = { usfx: parseUSFX, osis: parseOSIS, zefania: parseZefania, opensong: parseOpenSong, json: parseJSON, usfm: (t, m) => parseUSFM([t], m), vpl: parseVPL, csv: parseCSV };

export function parseBibleText(text, meta = {}) {
  const fmt = detectFormat(text);
  if (!fmt) throw new Error('This file is not a Bible format Logos understands.');
  return { format: fmt, bible: PARSERS[fmt](text, meta) };
}

// entries: [{name, text}] from a .zip (eBible downloads) — picks the best file inside.
export function parseBibleEntries(entries, meta = {}) {
  const by = (re) => entries.filter((e) => re.test(e.name));
  const pick = by(/usfx\.xml$/i)[0] || by(/\.osis\.xml$|osis/i).find((e) => /\.xml$/i.test(e.name)) || by(/zefania|\.zef/i)[0] || by(/vpl\.txt$/i)[0] || by(/vpl\.xml$/i)[0];
  if (pick) return parseBibleText(pick.text, meta);
  const usfm = by(/\.(usfm|sfm|ptx)$/i);
  if (usfm.length) return { format: 'usfm', bible: parseUSFM(usfm.map((e) => e.text), meta) };
  for (const e of entries) {
    if (!/\.(xml|json|txt|csv|tsv)$/i.test(e.name)) continue;
    try { return parseBibleText(e.text, meta); } catch {}
  }
  throw new Error('No Bible text found inside this .zip file.');
}
