// Song imports from other worship software. Each returns plain song objects:
// { title, author, copyright, ccli, lyrics }  (lyrics in Logos's "Label\nline\nline\n\nLabel…" text form)
const fs = require('fs');
const path = require('path');

function decode(s) {
  return String(s ?? '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
}
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i')); return m ? decode(m[1].replace(/<[^>]+>/g, '')).trim() : ''; };
const attr = (a, n) => { const m = String(a).match(new RegExp(`\\b${n}="([^"]*)"`, 'i')); return m ? decode(m[1]) : null; };

const LABELS = { v: 'Verse', c: 'Chorus', b: 'Bridge', p: 'Pre-Chorus', t: 'Tag', i: 'Intro', o: 'Outro', e: 'Ending' };
function labelFromCode(code) {
  const m = String(code || '').trim().match(/^([a-z]+)\s*(\d*)([a-z]?)$/i);
  if (!m) return code || 'Verse';
  const word = LABELS[m[1][0].toLowerCase()] || m[1];
  return word + (m[2] ? ' ' + m[2] : '');
}

// ---- OpenLyrics (OpenLP export, many others) ----
function parseOpenLyrics(xml) {
  const title = (xml.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
  const authors = [...xml.matchAll(/<author\b[^>]*>([\s\S]*?)<\/author>/gi)].map((m) => decode(m[1]).trim());
  const sections = [];
  for (const v of xml.matchAll(/<verse\b([^>]*)>([\s\S]*?)<\/verse>/gi)) {
    const name = attr(v[1], 'name');
    const linesXml = [...v[2].matchAll(/<lines\b[^>]*>([\s\S]*?)<\/lines>/gi)].map((m) => m[1]).join('<br/>');
    const lines = decode(linesXml.replace(/<br\s*\/?>/gi, '\n').replace(/<comment>[\s\S]*?<\/comment>/gi, '').replace(/<chord[^>]*\/>/gi, '').replace(/<[^>]+>/g, ''))
      .split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length) sections.push(labelFromCode(name) + '\n' + lines.join('\n'));
  }
  return {
    title: decode(title || '').trim() || 'Untitled', author: authors.join(', '), copyright: tag(xml, 'copyright'), ccli: tag(xml, 'ccliNo'),
    lyrics: sections.join('\n\n')
  };
}

// ---- OpenSong song files ----
function parseOpenSong(xml) {
  const raw = tag(xml.replace(/<lyrics>/i, '<lyrics>'), 'lyrics');
  const lyricsRaw = decode((xml.match(/<lyrics>([\s\S]*?)<\/lyrics>/i) || [])[1] || raw);
  const out = [];
  let cur = null;
  for (const line of lyricsRaw.split(/\r?\n/)) {
    if (line.startsWith('.') || line.startsWith(';')) continue; // chords / comments
    const sec = line.match(/^\[([^\]]+)\]/);
    if (sec) { if (cur) out.push(cur); cur = { label: labelFromCode(sec[1]), lines: [] }; continue; }
    const text = line.replace(/^[ 0-9]/, '').replace(/\|/g, ' ').replace(/_/g, '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    if (!cur) cur = { label: 'Verse 1', lines: [] };
    cur.lines.push(text);
  }
  if (cur) out.push(cur);
  return {
    title: tag(xml, 'title') || 'Untitled', author: tag(xml, 'author'), copyright: tag(xml, 'copyright'), ccli: tag(xml, 'ccli'),
    lyrics: out.filter((s) => s.lines.length).map((s) => s.label + '\n' + s.lines.join('\n')).join('\n\n')
  };
}

// ---- RTF → plain text (EasyWorship, ProPresenter) ----
const CP1252 = { 0x80: '€', 0x85: '…', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x96: '–', 0x97: '—', 0x99: '™' };
const SKIP_GROUPS = /^\\(\*|fonttbl|colortbl|stylesheet|info|pict|header|footer|listtable|listoverridetable|rsidtbl|generator|xmlnstbl|themedata|colorschememapping|latentstyles|datastore|filetbl)\b/;
function rtfToText(rtf) {
  const src = String(rtf);
  let out = '';
  const stack = [false];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const skip = stack[stack.length - 1];
    if (c === '{') { stack.push(skip || SKIP_GROUPS.test(src.slice(i + 1, i + 40))); i++; continue; }
    if (c === '}') { if (stack.length > 1) stack.pop(); i++; continue; }
    if (c === '\\') {
      const nx = src[i + 1];
      if (nx === '\\' || nx === '{' || nx === '}') { if (!skip) out += nx; i += 2; continue; }
      if (nx === "'") {
        const code = parseInt(src.substr(i + 2, 2), 16);
        if (!skip) out += CP1252[code] || String.fromCharCode(code);
        i += 4;
        continue;
      }
      const m = /^\\([a-z]+)(-?\d+)? ?/i.exec(src.slice(i, i + 40));
      if (m) {
        const word = m[1];
        if (!skip) {
          if (word === 'par' || word === 'line') out += '\n';
          else if (word === 'tab') out += ' ';
          else if (word === 'u') { const n = +m[2]; out += String.fromCharCode(n < 0 ? n + 65536 : n); }
        }
        i += m[0].length;
        if (word === 'u' && src[i] === '?') i++;
        continue;
      }
      i += 2;
      continue;
    }
    if (c === '\r' || c === '\n') { i++; continue; }
    if (!skip) out += c;
    i++;
  }
  return out.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ---- ProPresenter 6 (.pro6, XML) ----
function parsePro6(xml) {
  const title = attr((xml.match(/<RVPresentationDocument\b([^>]*)>/) || [])[1] || '', 'CCLISongTitle') || '';
  const author = attr((xml.match(/<RVPresentationDocument\b([^>]*)>/) || [])[1] || '', 'CCLIAuthor') || '';
  const ccli = attr((xml.match(/<RVPresentationDocument\b([^>]*)>/) || [])[1] || '', 'CCLISongNumber') || '';
  const copyright = attr((xml.match(/<RVPresentationDocument\b([^>]*)>/) || [])[1] || '', 'CCLICopyrightYear') || '';
  const sections = [];
  for (const g of xml.matchAll(/<RVSlideGrouping\b([^>]*)>([\s\S]*?)<\/RVSlideGrouping>/g)) {
    const label = attr(g[1], 'name') || 'Verse';
    for (const slide of g[2].matchAll(/<RVDisplaySlide\b[\s\S]*?<\/RVDisplaySlide>/g)) {
      const texts = [];
      for (const el of slide[0].matchAll(/<RVTextElement\b([^>]*)>([\s\S]*?)<\/RVTextElement>/g)) {
        const plain = el[2].match(/<NSString\b[^>]*rvXMLIvarName="PlainText"[^>]*>([^<]*)<\/NSString>/);
        const rtf = el[2].match(/<NSString\b[^>]*rvXMLIvarName="RTFData"[^>]*>([^<]*)<\/NSString>/) || [null, attr(el[1], 'RTFData')];
        let t = '';
        if (plain && plain[1]) t = Buffer.from(plain[1], 'base64').toString('utf8');
        else if (rtf && rtf[1]) t = rtfToText(Buffer.from(rtf[1], 'base64').toString('latin1'));
        if (t.trim()) texts.push(t.trim());
      }
      if (texts.length) sections.push(label + '\n' + texts.join('\n'));
    }
  }
  return { title: decode(title), author: decode(author), ccli, copyright, lyrics: sections.join('\n\n') };
}

// ---- CCLI SongSelect .usr ----
function parseUSR(text) {
  const get = (k) => (text.match(new RegExp('^' + k + '=(.*)$', 'mi')) || [])[1] || '';
  const fields = get('Fields').split('/t');
  const words = get('Words').split('/t');
  const ccli = (text.match(/^\[S\s*[A-Z]?(\d+)\]/mi) || [])[1] || '';
  const sections = words.map((w, i) => (fields[i] || 'Verse ' + (i + 1)) + '\n' + w.split('/n').map((l) => l.trim()).filter(Boolean).join('\n'));
  return { title: get('Title'), author: get('Author').replace(/\s*\|\s*/g, ', '), copyright: get('Copyright'), ccli, lyrics: sections.join('\n\n') };
}

function looksLike(text) {
  if (/<song\b[^>]*xmlns="http:\/\/openlyrics\.info/i.test(text) || /<song\b[\s\S]{0,400}<lyrics>[\s\S]*<verse\b/i.test(text)) return 'openlyrics';
  if (/<song\b[\s\S]*<lyrics>/i.test(text)) return 'opensong';
  if (/<RVPresentationDocument\b/.test(text)) return 'pro6';
  if (/^\[File\][\s\S]*Type=SongSelect/mi.test(text)) return 'usr';
  return null;
}

// Reads one song file; returns null if it isn't a song file we know (plain .txt is handled in the app).
function readSongFile(file) {
  const buf = fs.readFileSync(file);
  let text = buf.toString('utf8');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  if (/\u0000/.test(text.slice(0, 200))) text = buf.toString('utf16le').replace(/^﻿/, '');
  const kind = looksLike(text);
  if (kind === 'openlyrics') return parseOpenLyrics(text);
  if (kind === 'opensong') return parseOpenSong(text);
  if (kind === 'pro6') return parsePro6(text);
  if (kind === 'usr') return parseUSR(text);
  if (/\.txt$/i.test(file)) return { title: path.basename(file).replace(/\.[^.]+$/, ''), plain: text };
  return null;
}

// Every song file in a folder (and one level of subfolders).
function readSongFolder(dir) {
  const out = [];
  const walk = (d, depth) => {
    for (const name of fs.readdirSync(d)) {
      const p = path.join(d, name);
      const st = fs.statSync(p);
      if (st.isDirectory()) { if (depth < 2) walk(p, depth + 1); continue; }
      if (st.size > 2e6) continue;
      try { const s = readSongFile(p); if (s) out.push(s); } catch {}
    }
  };
  walk(dir, 0);
  return out;
}

// ---- EasyWorship 6 / 7 (SQLite databases) ----
async function readEasyWorship(folder) {
  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs({ locateFile: (f) => path.join(path.dirname(require.resolve('sql.js')), f) });
  const find = (name) => {
    const candidates = [path.join(folder, name), path.join(folder, 'Data', name), path.join(folder, 'Databases', 'Data', name), path.join(folder, 'v6.1', 'Databases', 'Data', name)];
    return candidates.find((c) => fs.existsSync(c));
  };
  const songsPath = find('Songs.db');
  const wordsPath = find('SongWords.db');
  if (!songsPath || !wordsPath) throw new Error('Songs.db and SongWords.db were not found. Choose the EasyWorship "Data" folder (usually Documents\\Softouch\\EasyWorship\\Default\\Databases\\Data).');
  const songsDb = new SQL.Database(fs.readFileSync(songsPath));
  const wordsDb = new SQL.Database(fs.readFileSync(wordsPath));
  const cols = (db, table) => db.exec(`PRAGMA table_info(${table})`)[0]?.values.map((v) => v[1]) || [];
  const sTable = songsDb.exec("SELECT name FROM sqlite_master WHERE type='table'")[0].values.map((v) => v[0]).find((t) => cols(songsDb, t).includes('title')) || 'song';
  const wTable = wordsDb.exec("SELECT name FROM sqlite_master WHERE type='table'")[0].values.map((v) => v[0]).find((t) => cols(wordsDb, t).includes('words')) || 'word';
  const sc = cols(songsDb, sTable);
  const pick = (names) => names.find((n) => sc.includes(n));
  const q = `SELECT rowid, ${['title', pick(['author']), pick(['copyright']), pick(['reference_number', 'ccli_number', 'ccli'])].filter(Boolean).join(', ')} FROM ${sTable}`;
  const rows = songsDb.exec(q)[0];
  const words = {};
  const wc = cols(wordsDb, wTable);
  const idCol = ['song_id', 'songid', 'song_rowid'].find((c) => wc.includes(c));
  for (const [id, w] of wordsDb.exec(`SELECT ${idCol}, words FROM ${wTable}`)[0]?.values || []) words[id] = w;
  const out = [];
  for (const r of rows ? rows.values : []) {
    const rec = Object.fromEntries(rows.columns.map((c, i) => [c, r[i]]));
    const raw = words[rec.rowid];
    if (!raw) continue;
    out.push({ title: rec.title || 'Untitled', author: rec.author || '', copyright: rec.copyright || '', ccli: String(rec.reference_number || rec.ccli_number || rec.ccli || ''), plain: rtfToText(raw) });
  }
  songsDb.close();
  wordsDb.close();
  return out;
}

module.exports = { readSongFile, readSongFolder, readEasyWorship, rtfToText, parseOpenLyrics, parseOpenSong, parseUSR, parsePro6 };
