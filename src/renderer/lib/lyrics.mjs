// Turns lyrics pasted from anywhere (websites, Word, WhatsApp) into tidy song sections and slides.

const LABEL_RE = /^\s*[\[(]?\s*((?:verse|v|chorus|ch|c|refrain|pre[\s-]?chorus|pc|bridge|b|tag|intro|outro|ending|interlude|vamp|hook|coda)\s*\d*[a-z]?)\s*[\])]?\s*[:.\-]?\s*(?:\(?\s*x\s*\d+\s*\)?)?\s*$/i;

const CANONICAL = [
  [/^(v|verse)\s*(\d+)?$/i, (m) => 'Verse' + (m[2] ? ' ' + m[2] : '')],
  [/^(c|ch|chorus)\s*(\d+)?$/i, (m) => 'Chorus' + (m[2] ? ' ' + m[2] : '')],
  [/^refrain\s*(\d+)?$/i, (m) => 'Chorus' + (m[1] ? ' ' + m[1] : '')],
  [/^(pc|pre[\s-]?chorus)\s*(\d+)?$/i, (m) => 'Pre-Chorus' + (m[2] ? ' ' + m[2] : '')],
  [/^(b|bridge)\s*(\d+)?$/i, (m) => 'Bridge' + (m[2] ? ' ' + m[2] : '')],
  [/^(tag|intro|outro|ending|interlude|vamp|hook|coda)\s*(\d+)?$/i, (m) => m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() + (m[2] ? ' ' + m[2] : '')]
];

export function canonicalLabel(raw) {
  const s = raw.trim().replace(/\s+/g, ' ');
  for (const [re, fn] of CANONICAL) {
    const m = s.match(re);
    if (m) return fn(m);
  }
  return s;
}

// Returns the label text if the line is a section label, else null.
// Short forms (V, C, B, Ch, PC) only count with a number, brackets or a colon,
// so a lyric line that is just "c" or "b" is not mistaken for a label.
export function labelOf(line) {
  const m = String(line).match(LABEL_RE);
  if (!m) return null;
  const word = m[1].replace(/[\d\s]+[a-z]?$/i, '');
  if (word.length <= 2 && !/\d/.test(m[1]) && !/[\[(:]/.test(line)) return null;
  return m[1];
}

export function isLabel(line) {
  return labelOf(line) != null;
}

const CHORD = /^[A-G](?:#|b)?(?:m|maj|min|dim|aug|sus|add|M)?\d*(?:sus\d*|add\d*|maj\d*)?(?:\/[A-G](?:#|b)?)?$/;

// A line made only of chords (e.g. "G   D/F#   Em   C") is dropped.
export function isChordLine(line) {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return false;
  return tokens.every((t) => CHORD.test(t.replace(/[|()]/g, '')) || /^[|/\-–]+$/.test(t));
}

const JUNK = [
  /^\s*(lyrics|song lyrics)\s*(provided|licensed|powered)\b/i,
  /^\s*(source|embed|share|print|report|submit corrections?|see also)\b/i,
  /^\s*\d+\s*contributors?\b/i,
  /^\s*(you might also like|translations)\s*$/i,
  /^\s*advertisement\s*$/i
];

// Cleans pasted text: line endings, stray spaces, chord lines, website junk,
// and pulls out copyright / CCLI lines so they can go into the song details.
export function cleanPasted(text) {
  const meta = { copyright: '', ccli: '' };
  const lines = String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/ /g, ' ')
    .replace(/[ \t]+$/gm, '')
    .split('\n');
  const out = [];
  for (let line of lines) {
    const trimmed = line.trim();
    const ccli = trimmed.match(/ccli\s*(?:song)?\s*(?:#|no\.?|number)?\s*:?\s*(\d{3,})/i);
    if (ccli) { meta.ccli = ccli[1]; continue; }
    if (/^(©|\(c\)|copyright\b)/i.test(trimmed)) { meta.copyright = trimmed; continue; }
    if (JUNK.some((re) => re.test(trimmed))) continue;
    if (trimmed && isChordLine(trimmed)) continue;
    out.push(trimmed);
  }
  // Collapse 3+ blank lines to one blank line; trim ends.
  const joined = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { text: joined, meta };
}

// Parses lyrics text into sections. Blank lines start a new slide; a label line
// ("Verse 2", "[Chorus]", "C:") names the section that follows it.
export function parseSections(text) {
  const blocks = String(text ?? '').replace(/\r\n?/g, '\n').split(/\n\s*\n/);
  const raw = [];
  let pendingLabel = null;
  for (const block of blocks) {
    let current = null;
    for (const line of block.split('\n').map((l) => l.trim())) {
      if (!line || line === '---') continue;
      const lm = labelOf(line);
      if (lm) {
        if (current) raw.push(current);
        current = null;
        pendingLabel = canonicalLabel(lm);
        continue;
      }
      if (!current) {
        current = { label: pendingLabel, lines: [] };
        pendingLabel = null;
      }
      current.lines.push(line);
    }
    if (current) raw.push(current);
  }
  const sections = [];
  let verseNo = 0;
  for (const r of raw) {
    let label = r.label;
    if (!label) {
      // An unlabelled block that repeats an earlier block is that block again (usually the chorus).
      const same = sections.find((s) => s.lines.join('\n').toLowerCase() === r.lines.join('\n').toLowerCase());
      label = same ? same.label : 'Verse ' + ++verseNo;
    } else {
      const vm = label.match(/^Verse (\d+)$/);
      if (vm) verseNo = Math.max(verseNo, +vm[1]);
      else if (label === 'Verse') label = 'Verse ' + ++verseNo;
    }
    sections.push({ label, lines: r.lines });
  }
  return sections;
}

// Splits sections into slides of at most `maxLines` lines (0 = no limit).
export function sectionsToSlides(sections, maxLines = 4) {
  const slides = [];
  for (const s of sections) {
    const n = maxLines > 0 ? Math.ceil(s.lines.length / maxLines) : 1;
    // Split evenly so we don't end up with a lonely last line.
    const per = Math.ceil(s.lines.length / n);
    for (let i = 0; i < n; i++) {
      const chunk = s.lines.slice(i * per, (i + 1) * per);
      if (!chunk.length) continue;
      slides.push({ type: 'text', kind: 'song', text: chunk.join('\n'), label: n > 1 ? `${s.label} (${i + 1}/${n})` : s.label, section: s.label });
    }
  }
  return slides;
}

// Back to editable text, with labels.
export function sectionsToText(sections) {
  return sections.map((s) => `${s.label}\n${s.lines.join('\n')}`).join('\n\n');
}

// Song slides. If the song has a second language (song.lyrics2) with the same section
// labels, each slide also gets text2: the matching lines in that language.
export function songSlides(song, maxLines) {
  const sections = parseSections(song.lyrics);
  const slides = sectionsToSlides(sections, maxLines);
  if (!song.lyrics2 || !song.lyrics2.trim()) return slides;
  const second = parseSections(song.lyrics2);
  const byLabel = {};
  second.forEach((s) => (byLabel[s.label] = byLabel[s.label] || []).push(s));
  const seen = {};
  let k = 0;
  sections.forEach((sec, si) => {
    const list = byLabel[sec.label];
    const occ = (seen[sec.label] = (seen[sec.label] ?? -1) + 1);
    const other = list ? list[Math.min(occ, list.length - 1)] : second[si];
    const n = maxLines > 0 ? Math.ceil(sec.lines.length / maxLines) : 1;
    const mine = slides.slice(k, k + n);
    if (other) {
      const per = Math.ceil(other.lines.length / mine.length);
      mine.forEach((sl, i) => { sl.text2 = other.lines.slice(i * per, (i + 1) * per).join('\n'); });
    }
    k += n;
  });
  return slides;
}

// Short code for a section label: Verse 2 → V2, Chorus → C, Bridge → B.
export function labelCode(label) {
  const m = String(label).match(/^(Verse|Chorus|Pre-Chorus|Bridge|Tag|Intro|Outro|Ending|Interlude|Vamp|Hook|Coda)\s*(\d+)?/i);
  if (!m) return String(label).slice(0, 2).toUpperCase();
  const code = { verse: 'V', chorus: 'C', 'pre-chorus': 'PC', bridge: 'B', tag: 'T', intro: 'I', outro: 'O', ending: 'E', interlude: 'IN', vamp: 'VA', hook: 'H', coda: 'CO' }[m[1].toLowerCase()];
  return code + (m[2] || '');
}
