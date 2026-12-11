// Search used everywhere in Logos.
// Rules:
//  - Case- and accent-insensitive.
//  - Partial words match: "elo" finds Elohim, Eloi, belong, fellow…
//  - Several words: every word must appear (in any order).
//  - "Quoted words" must appear together exactly as typed.
//  - A word starting with - excludes results containing it: love -world

export function normalize(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .toLowerCase();
}

export function parseQuery(q) {
  const include = [];
  const exclude = [];
  const text = normalize(q).trim();
  const re = /(-?)"([^"]+)"|(-?)(\S+)/g;
  let m;
  while ((m = re.exec(text))) {
    const neg = m[1] === '-' || m[3] === '-';
    let term = (m[2] ?? m[4] ?? '').trim();
    if (m[4] !== undefined) term = term.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (!term) continue;
    (neg ? exclude : include).push(term);
  }
  return { include, exclude, empty: include.length === 0 && exclude.length === 0 };
}

// haystackNorm must already be normalize()d.
export function matchesNorm(haystackNorm, query) {
  for (const t of query.include) if (!haystackNorm.includes(t)) return false;
  for (const t of query.exclude) if (haystackNorm.includes(t)) return false;
  return true;
}

export function matches(text, q) {
  const query = typeof q === 'string' ? parseQuery(q) : q;
  if (query.empty) return true;
  return matchesNorm(normalize(text), query);
}

// Scores a record so better matches come first: title hits beat body hits,
// whole-word and word-start hits beat mid-word hits.
export function score(fields, query) {
  let total = 0;
  for (const { text, weight } of fields) {
    const n = normalize(text);
    for (const t of query.include) {
      const i = n.indexOf(t);
      if (i < 0) continue;
      let s = 1;
      const before = i === 0 ? ' ' : n[i - 1];
      const after = n[i + t.length] ?? ' ';
      const wordStart = !/[\p{L}\p{N}]/u.test(before);
      const wordEnd = !/[\p{L}\p{N}]/u.test(after);
      if (wordStart) s += 1;
      if (wordStart && wordEnd) s += 1;
      if (i === 0) s += 1;
      total += s * weight;
    }
  }
  return total;
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Returns HTML with every matched term wrapped in <mark>. Works on the original
// text (keeps capitals and accents) by mapping normalized positions back.
export function highlight(text, q) {
  const query = typeof q === 'string' ? parseQuery(q) : q;
  const src = String(text ?? '');
  if (!query.include.length) return escapeHtml(src);
  // Build a normalized string with a position map back to the source.
  let norm = '';
  const map = [];
  for (let i = 0; i < src.length; i++) {
    const n = normalize(src[i]);
    for (let k = 0; k < n.length; k++) {
      norm += n[k];
      map.push(i);
    }
  }
  const marks = new Array(src.length).fill(false);
  for (const t of query.include) {
    let from = 0;
    let idx;
    while ((idx = norm.indexOf(t, from)) >= 0) {
      for (let k = idx; k < idx + t.length; k++) marks[map[k]] = true;
      from = idx + Math.max(1, t.length);
    }
  }
  let out = '';
  let open = false;
  for (let i = 0; i < src.length; i++) {
    if (marks[i] && !open) { out += '<mark>'; open = true; }
    if (!marks[i] && open) { out += '</mark>'; open = false; }
    out += escapeHtml(src[i]);
  }
  if (open) out += '</mark>';
  return out;
}

// A short piece of a long text around the first match, for result lists.
export function snippet(text, q, radius = 60) {
  const query = typeof q === 'string' ? parseQuery(q) : q;
  const src = String(text ?? '').replace(/\s*\n\s*/g, ' / ');
  if (!query.include.length) return escapeHtml(src.slice(0, radius * 2));
  const n = normalize(src);
  let first = -1;
  for (const t of query.include) {
    const i = n.indexOf(t);
    if (i >= 0 && (first < 0 || i < first)) first = i;
  }
  if (first < 0) return escapeHtml(src.slice(0, radius * 2));
  const start = Math.max(0, first - radius);
  const end = Math.min(src.length, first + radius * 2);
  return (start > 0 ? '…' : '') + highlight(src.slice(start, end), query) + (end < src.length ? '…' : '');
}

// Generic list search: records + a function returning [{text, weight}] fields.
export function searchList(records, q, fieldsOf, limit = 500) {
  const query = typeof q === 'string' ? parseQuery(q) : q;
  if (query.empty) return records.slice(0, limit).map((r) => ({ item: r, score: 0 }));
  const out = [];
  for (const r of records) {
    const fields = fieldsOf(r);
    const all = normalize(fields.map((f) => f.text).join('\n'));
    if (!matchesNorm(all, query)) continue;
    out.push({ item: r, score: score(fields, query) });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, limit);
}
