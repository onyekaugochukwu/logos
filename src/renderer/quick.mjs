// Instant scripture box (opened with the global shortcut).
import { parseReference, formatReference, BOOKS } from './lib/bible.mjs';
const api = window.logos;
const q = document.getElementById('q');
const hint = document.getElementById('hint');
const fake = { books: BOOKS.map((name) => ({ name })) };
const update = () => {
  const r = parseReference(q.value);
  if (r && r.chapter) { hint.textContent = '→ ' + formatReference(fake, r.book, r.chapter, r.vStart, r.vEnd); hint.className = 'ok'; }
  else { hint.textContent = q.value.trim() ? 'Keep typing — book, chapter and verse.' : 'Type a Bible reference.'; hint.className = ''; }
};
q.addEventListener('input', update);
q.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { api.send('quick:close'); return; }
  if (e.key === 'Enter' && q.value.trim()) {
    api.send('quick:submit', { text: q.value.trim(), live: e.shiftKey });
    q.value = '';
    update();
  }
});
api.on('quick:reset', () => { q.value = ''; update(); q.focus(); });
window.addEventListener('focus', () => q.focus());
q.focus();
