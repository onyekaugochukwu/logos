// Logos operator console.
import { parseQuery, searchList, highlight, snippet, escapeHtml as esc, normalize } from './lib/search.mjs';
import { BOOKS, parseReference, buildIndex, searchVerses, chapterSlides, formatReference, clampReference } from './lib/bible.mjs';
import { cleanPasted, parseSections, sectionsToSlides, sectionsToText, songSlides, labelCode } from './lib/lyrics.mjs';
import { mountMonitor, fileUrl, FALLBACK_THEME, formatClock } from './lib/render.mjs';
import { applyUiTheme, UI_CHOICES } from './lib/ui-themes.mjs';

const api = window.logos;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const baseName = (p) => String(p).split(/[\\/]/).pop();
const stripExt = (n) => n.replace(/\.[^.]+$/, '');
const extOf = (p) => (String(p).match(/\.([^.\\/]+)$/) || [])[1]?.toLowerCase() || '';

const IMG_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'];
const VID_EXT = ['mp4', 'webm', 'mov', 'm4v', 'mkv', 'ogv'];
const AUD_EXT = ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus'];
const PRES_EXT = ['pptx', 'ppt', 'ppsx', 'pps', 'odp', 'pdf', 'key'];
const FONTS = ['Georgia', 'Segoe UI', 'Arial', 'Arial Black', 'Calibri', 'Cambria', 'Times New Roman', 'Verdana', 'Trebuchet MS', 'Tahoma', 'Impact', 'Palatino Linotype', 'Book Antiqua', 'Garamond', 'Century Gothic', 'Franklin Gothic Medium', 'Bahnschrift', 'Candara', 'Constantia', 'Corbel'];

const ICON = {
  search: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  book: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5c3-1.5 6.5-1.5 10 1 3.5-2.5 7-2.5 10-1v14c-3-1.5-6.5-1.5-10 1-3.5-2.5-7-2.5-10-1z"/><path d="M12 6v14"/></svg>',
  gear: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>'
};

// ---------------------------------------------------------------------------
// State
const S = { settings: {}, songs: [], media: [], themes: [], presentations: [], plans: [], bibles: [], displays: null, info: {} };
const UI = {
  tab: 'songs',
  q: { songs: '', bible: '', media: '', presentations: '', themes: '' },
  sel: { songs: null, media: null, presentations: null, themes: null },
  cursor: -1,
  listIds: [],
  bible: null,
  bibleIndex: null,
  bibleScope: 'all',
  bibleBook: null,
  mediaFilter: 'all',
  missing: new Set(),
  open: null,
  previewIdx: 0,
  live: null,
  mode: 'normal',
  planSel: null,
  mediaStatus: null,
  digits: '',
  digitTimer: null
};

// ---------------------------------------------------------------------------
// Storage
const saveTimers = {};
function save(key) {
  clearTimeout(saveTimers[key]);
  saveTimers[key] = setTimeout(() => api.invoke('store:set', key, S[key]).catch((e) => toast('Could not save ' + key + ': ' + e.message, true)), 150);
}

// ---------------------------------------------------------------------------
// Small UI helpers
function toast(msg, err = false, ms = 3800) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), ms);
}

let busyEl = null;
function busy(msg) {
  if (!msg) { busyEl?.remove(); busyEl = null; return; }
  if (!busyEl) { busyEl = document.createElement('div'); busyEl.className = 'busy'; busyEl.innerHTML = '<div></div>'; document.body.appendChild(busyEl); }
  busyEl.firstChild.textContent = msg;
}

function modal(html, { onClose, cls = '' } = {}) {
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  $('#modal-root').appendChild(ov);
  const close = () => { ov.remove(); onClose && onClose(); };
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
  ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  $$('[data-close]', ov).forEach((b) => b.addEventListener('click', close));
  return { el: ov.firstChild, close };
}
const modalOpen = () => !!$('#modal-root').children.length;

function confirmBox(text, okLabel = 'Delete') {
  return new Promise((resolve) => {
    const m = modal(`<header><h2>Are you sure?</h2></header><div class="body"><p style="margin:0">${esc(text)}</p></div>
      <footer><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">${esc(okLabel)}</button></footer>`, { onClose: () => resolve(false), cls: 'small' });
    m.el.style.width = 'min(460px, 100%)';
    $('#ok', m.el).addEventListener('click', () => { resolve(true); m.close(); });
    $('#ok', m.el).focus();
  });
}

function promptBox(title, value = '', label = 'Name') {
  return new Promise((resolve) => {
    let done = false;
    const m = modal(`<header><h2>${esc(title)}</h2></header><div class="body"><label class="field"><span>${esc(label)}</span><input class="input" id="pv" value="${esc(value)}"></label></div>
      <footer><span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">OK</button></footer>`, { onClose: () => { if (!done) resolve(null); } });
    m.el.style.width = 'min(460px, 100%)';
    const inp = $('#pv', m.el);
    const ok = () => { done = true; resolve(inp.value.trim()); m.close(); };
    $('#ok', m.el).addEventListener('click', ok);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    inp.focus();
    inp.select();
  });
}

function menu(anchor, items) {
  $('.popmenu')?.remove();
  const m = document.createElement('div');
  m.className = 'popmenu modal';
  Object.assign(m.style, { position: 'fixed', width: '230px', padding: '6px', zIndex: 60, display: 'flex', flexDirection: 'column', gap: '2px' });
  m.innerHTML = items.map((it, i) => `<button class="row" data-i="${i}" style="flex-direction:row;justify-content:space-between"><span class="t" style="font-weight:600">${esc(it.label)}</span>${it.hint ? `<span class="muted small">${esc(it.hint)}</span>` : ''}</button>`).join('');
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect();
  m.style.left = Math.min(r.left, window.innerWidth - 240) + 'px';
  m.style.top = (r.bottom + 4) + 'px';
  const off = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', off, true); } };
  setTimeout(() => document.addEventListener('mousedown', off, true));
  m.addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    m.remove();
    items[+b.dataset.i].run();
  });
}

// ---------------------------------------------------------------------------
// Lookups
const songById = (id) => S.songs.find((s) => s.id === id);
const mediaById = (id) => S.media.find((m) => m.id === id);
const presById = (id) => S.presentations.find((p) => p.id === id);
const themeById = (id) => S.themes.find((t) => t.id === id);
const currentPlan = () => S.plans.find((p) => p.id === S.settings.currentPlanId) || S.plans[0];

function brandingForRender() {
  return S.settings.branding;
}

function itemTheme(item) {
  if (!item) return FALLBACK_THEME;
  const fallback = item.type === 'bible' ? S.settings.defaultBibleTheme : S.settings.defaultSongTheme;
  return themeById(item.themeId) || themeById(fallback) || S.themes[0] || FALLBACK_THEME;
}

// ---------------------------------------------------------------------------
// Items: anything that can be shown — a song, Bible passage, picture, video, slides…
function buildItem(src, planIndex = null) {
  const base = { ref: src, planIndex, themeId: src.themeId || null };
  switch (src.type) {
    case 'song': {
      const song = songById(src.songId);
      if (!song) return { ...base, key: 'missing:' + src.id, type: 'missing', title: 'Missing song', slides: [{ type: 'blank', label: 'Song was deleted' }] };
      return { ...base, key: 'song:' + song.id, type: 'song', title: song.title, sub: song.author || '', slides: songSlides(song, S.settings.linesPerSlide), themeId: src.themeId || song.themeId || null };
    }
    case 'bible': {
      if (!UI.bible) return { ...base, key: 'nobible', type: 'missing', title: 'No Bible loaded', slides: [] };
      const r = clampReference(UI.bible, src);
      if (!r) return { ...base, key: 'nobible', type: 'missing', title: 'Not in this Bible', slides: [] };
      let slides = chapterSlides(UI.bible, r.book, r.chapter, S.settings.versesPerSlide || 1, UI.bible.id, S.settings.showReference !== false);
      let focus = 0;
      if (r.vStart != null && !src.wholeChapter) slides = slides.filter((s) => s.verseEnd >= r.vStart && s.verse <= r.vEnd);
      else if (r.vStart != null) focus = Math.max(0, slides.findIndex((s) => s.verseEnd >= r.vStart));
      const showRange = !src.wholeChapter;
      const title = formatReference(UI.bible, r.book, r.chapter, showRange ? r.vStart : null, showRange ? r.vEnd : null);
      return { ...base, key: `bible:${UI.bible.id}:${r.book}:${r.chapter}:${src.wholeChapter ? 'all' : r.vStart + '-' + r.vEnd}`, type: 'bible', title, sub: UI.bible.name, slides, focus, bref: r };
    }
    case 'media': {
      const m = mediaById(src.mediaId);
      if (!m) return { ...base, key: 'missing:' + src.id, type: 'missing', title: 'Missing file', slides: [] };
      return { ...base, key: 'media:' + m.id, type: 'media', title: m.name, sub: m.type, slides: [{ type: m.type, path: m.path, name: m.name, label: m.name, loop: m.type === 'video' && !!m.loop }] };
    }
    case 'presentation': {
      const p = presById(src.presentationId);
      if (!p) return { ...base, key: 'missing:' + src.id, type: 'missing', title: 'Missing slides', slides: [] };
      const slides = p.slides.map((s, i) => (s.image ? { type: 'image', path: s.image, label: 'Slide ' + (i + 1), text: s.text || '' } : { type: 'text', kind: 'song', text: s.text || '', label: 'Slide ' + (i + 1) }));
      return { ...base, key: 'pres:' + p.id, type: 'presentation', title: p.name, sub: methodName(p.method), slides };
    }
    case 'countdown':
      return { ...base, key: 'countdown:' + (src.id || 'x'), type: 'countdown', title: src.title || 'Countdown', slides: [{ type: 'countdown', minutes: src.minutes || S.settings.defaultCountdownMinutes || 5, label: 'Service begins in' }] };
    case 'logo':
      return { ...base, key: 'logo:' + (src.id || 'x'), type: 'logo', title: src.title || 'Logo screen', slides: [{ type: 'logo', label: 'Logo screen' }] };
    case 'blank':
    default:
      return { ...base, key: 'blank:' + (src.id || 'x'), type: 'blank', title: src.title || 'Blank screen', slides: [{ type: 'blank', label: 'Blank' }] };
  }
}

function planItemInfo(pi) {
  switch (pi.type) {
    case 'song': return { code: 'S', cls: 'song', title: songById(pi.songId)?.title || 'Missing song' };
    case 'bible': {
      const r = UI.bible ? clampReference(UI.bible, pi) : null;
      return { code: 'B', cls: 'bible', title: r ? formatReference(UI.bible, r.book, r.chapter, pi.wholeChapter ? null : r.vStart, pi.wholeChapter ? null : r.vEnd) : BOOKS[pi.book] + ' ' + pi.chapter };
    }
    case 'media': { const m = mediaById(pi.mediaId); return { code: m ? m.type[0].toUpperCase() : '?', cls: 'media', title: m?.name || 'Missing file' }; }
    case 'presentation': return { code: 'P', cls: 'pres', title: presById(pi.presentationId)?.name || 'Missing slides' };
    case 'countdown': return { code: '⏱', cls: 'countdown', title: (pi.title || 'Countdown') + ` · ${pi.minutes || 5} min` };
    case 'logo': return { code: 'L', cls: 'logo', title: pi.title || 'Logo screen' };
    default: return { code: '—', cls: 'blank', title: pi.title || 'Blank screen' };
  }
}

// ---------------------------------------------------------------------------
// Preview & live
let monPreview = null;
let monLive = null;
let outKey = 0;

function openItem(item, previewIdx = null) {
  UI.open = item;
  UI.previewIdx = clamp(previewIdx ?? item.focus ?? 0, 0, Math.max(0, item.slides.length - 1));
  if (UI.tab !== 'themes') renderDetail();
  updatePreview();
  $(`#strip .thumb[data-i="${UI.previewIdx}"]`)?.scrollIntoView({ block: 'nearest' });
}

function setPreview(i) {
  if (!UI.open) return;
  UI.previewIdx = clamp(i, 0, UI.open.slides.length - 1);
  updatePreview();
  markStrip();
  const t = $(`.thumb[data-i="${UI.previewIdx}"]`);
  t?.scrollIntoView({ block: 'nearest' });
}

function setLive(item, index) {
  if (!item || !item.slides.length) return;
  index = clamp(index, 0, item.slides.length - 1);
  const sameItem = UI.live && UI.live.item.key === item.key;
  const liveItem = sameItem ? UI.live.item : { ...item, slides: item.slides.map((s) => ({ ...s })) };
  const slide = liveItem.slides[index];
  if (slide.type === 'countdown' && (!slide.target || !sameItem || UI.live.index !== index)) slide.target = Date.now() + (slide.minutes || 5) * 60000;
  UI.live = { item: liveItem, index };
  UI.mode = 'normal';
  UI.mediaStatus = null;
  outKey++;
  if (UI.open && UI.open.key === item.key) {
    UI.previewIdx = Math.min(index + 1, item.slides.length - 1);
    updatePreview();
  }
  pushOutput();
  updateLive();
  markStrip();
  renderPlan();
  renderModes();
}

function goLiveFromPreview() {
  if (UI.open && UI.open.slides.length) setLive(UI.open, UI.previewIdx);
}

function next() {
  const L = UI.live;
  if (!L) return goLiveFromPreview();
  if (UI.mode !== 'normal') { UI.mode = 'normal'; pushOutput(); updateLive(); renderModes(); return; }
  if (L.index < L.item.slides.length - 1) return setLive(L.item, L.index + 1);
  if (S.settings.advanceToNextItem && L.item.planIndex != null) {
    const plan = currentPlan();
    const ni = L.item.planIndex + 1;
    if (plan && ni < plan.items.length) {
      const item = buildItem(plan.items[ni], ni);
      UI.planSel = plan.items[ni].id;
      openItem(item, 0);
      setLive(item, 0);
      return;
    }
  }
  toast('End of ' + L.item.title, false, 1500);
}

function prev() {
  const L = UI.live;
  if (!L) return;
  if (L.index > 0) return setLive(L.item, L.index - 1);
  if (S.settings.advanceToNextItem && L.item.planIndex != null && L.item.planIndex > 0) {
    const plan = currentPlan();
    const pi = L.item.planIndex - 1;
    const item = buildItem(plan.items[pi], pi);
    UI.planSel = plan.items[pi].id;
    openItem(item, item.slides.length - 1);
    setLive(item, item.slides.length - 1);
  }
}

function setMode(mode) {
  UI.mode = UI.mode === mode ? 'normal' : mode;
  pushOutput();
  updateLive();
  renderModes();
}

function pushOutput() {
  const L = UI.live;
  const slide = L ? L.item.slides[L.index] : null;
  let mode = UI.mode;
  if (!slide && (mode === 'normal' || mode === 'clear')) mode = 'black';
  api.send('output:state', { key: String(outKey), slide, theme: L ? itemTheme(L.item) : null, branding: brandingForRender(), mode });
}

function mediaCommand(cmd) {
  api.send('output:command', cmd);
}

function liveSlide() {
  return UI.live ? UI.live.item.slides[UI.live.index] : null;
}
function liveIsMedia() {
  const s = liveSlide();
  return !!s && (s.type === 'video' || s.type === 'audio') && UI.mode === 'normal';
}

// ---------------------------------------------------------------------------
// Top bar
function renderTopbar() {
  const b = S.settings.branding || {};
  const d = S.displays || {};
  const on = d.outputVisible !== false;
  const outName = d.projectorConnected ? (d.displays.find((x) => x.id === d.outputDisplayId)?.label || 'Projector') : 'No projector — test window';
  $('#topbar').innerHTML = `
    <div class="brand">${ICON.book}<span>Logos</span></div>
    <button class="church" id="tb-church" title="Church name and logo (Settings)" style="background:none;border:none;padding:0;text-align:left">
      ${b.logoPath ? `<img src="${fileUrl(b.logoPath)}" alt="">` : '<span class="logo-empty">Logo</span>'}
      <span class="name">${esc(b.churchName || 'Your church')}</span>
    </button>
    <button class="global-search" id="tb-search">${ICON.search}<span>Search everything…</span><kbd>Ctrl K</kbd></button>
    <div class="modes" id="tb-modes"></div>
    <button class="projector ${on ? 'on' : 'off'}" id="tb-proj" role="switch" aria-checked="${on}" title="Show or hide the projector output">
      <span><span class="t1">${on ? 'PROJECTOR ON' : 'PROJECTOR OFF'}</span><span class="t2">${esc(outName)}</span></span>
      <span class="switch"></span>
    </button>
    <label class="sr-only" for="tb-theme">Theme</label>
    <select class="input" id="tb-theme" title="Theme">${UI_CHOICES.map(([v, n]) => `<option value="${v}" ${S.settings.uiTheme?.preset === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <button class="btn icon" id="tb-settings" aria-label="Settings" title="Settings (F2)">${ICON.gear}</button>`;
  $('#tb-search').onclick = () => openPalette();
  $('#tb-church').onclick = () => openSettings();
  $('#tb-settings').onclick = () => openSettings();
  $('#tb-proj').onclick = async () => { S.displays = await api.invoke('output:setVisible', !on); renderTopbar(); };
  $('#tb-theme').onchange = (e) => {
    const v = e.target.value;
    if (v === 'custom') return openCustomTheme();
    S.settings.uiTheme = { ...S.settings.uiTheme, preset: v };
    applyUiTheme(S.settings.uiTheme);
    save('settings');
  };
  renderModes();
}

function renderModes() {
  const box = $('#tb-modes');
  if (!box) return;
  const btn = (mode, label, key, sw) => `<button class="btn ${UI.mode === mode ? 'on' : ''}" data-mode="${mode}" title="${label} (${key})">${sw}${label}</button>`;
  box.innerHTML = btn('black', 'Black', 'B', '<span class="swatch" style="background:#000"></span>') +
    btn('clear', 'Clear text', 'C', '<span class="swatch"></span>') +
    btn('logo', 'Logo', 'L', '<span class="swatch" style="border-radius:50%;width:11px"></span>');
  box.onclick = (e) => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); };
}

function openCustomTheme() {
  const t = S.settings.uiTheme || {};
  const m = modal(`<header><h2>Custom theme</h2></header><div class="body">
    <div class="grid2">
      <label class="field"><span>Base</span><select class="input" id="ct-base"><option value="light">Light</option><option value="dark">Dark</option></select></label>
      <label class="field"><span>Accent colour</span><span class="color-row"><input type="color" id="ct-accent" value="${esc(t.customAccent || '#3443B8')}"><span class="muted small">Buttons, selections and highlights</span></span></label>
    </div></div>
    <footer><span class="grow"></span><button class="btn" data-close>Close</button></footer>`, { onClose: renderTopbar });
  m.el.style.width = 'min(520px,100%)';
  $('#ct-base', m.el).value = t.customBase || 'light';
  const applyIt = () => {
    S.settings.uiTheme = { preset: 'custom', customBase: $('#ct-base', m.el).value, customAccent: $('#ct-accent', m.el).value };
    applyUiTheme(S.settings.uiTheme);
    save('settings');
  };
  $('#ct-base', m.el).onchange = applyIt;
  $('#ct-accent', m.el).oninput = applyIt;
  applyIt();
}

// ---------------------------------------------------------------------------
// Service plan
function renderPlan() {
  const plan = currentPlan();
  const liveKeyIdx = UI.live?.item.planIndex;
  const el = $('#plan');
  el.innerHTML = `
    <div class="plan-head">
      <label class="sr-only" for="plan-select">Service plan</label>
      <select class="input" id="plan-select">${S.plans.map((p) => `<option value="${p.id}" ${p.id === plan?.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
      <button class="btn icon sm" id="plan-add" title="Add countdown, logo or blank screen" aria-label="Add to plan">+</button>
      <button class="btn icon sm" id="plan-more" title="New, rename or delete plans" aria-label="Plan options">⋯</button>
    </div>
    <div class="plan-list" id="plan-list">
      ${plan && plan.items.length ? plan.items.map((pi, i) => {
        const inf = planItemInfo(pi);
        const isLive = liveKeyIdx === i && UI.live?.item.ref?.id === pi.id;
        return `<div class="plan-item ${UI.planSel === pi.id ? 'sel' : ''} ${isLive ? 'live' : ''}" draggable="true" data-i="${i}" tabindex="0">
          <span class="chip ${inf.cls}">${esc(inf.code)}</span>
          <span class="title" title="${esc(inf.title)}">${esc(inf.title)}</span>
          ${isLive ? '<span class="badge-live">LIVE</span>' : ''}
          <button class="x" data-remove="${i}" aria-label="Remove from plan" title="Remove">×</button>
        </div>`;
      }).join('') : '<div class="plan-empty">This plan is empty.<br>Find something in the library and press <b>Add to plan</b>, or use <kbd>Ctrl</kbd>+<kbd>Enter</kbd> in search.</div>'}
    </div>`;
  $('#plan-select').onchange = (e) => { S.settings.currentPlanId = e.target.value; save('settings'); UI.planSel = null; renderPlan(); };
  $('#plan-add').onclick = (e) => menu(e.currentTarget, [
    { label: 'Countdown timer', run: async () => { const v = await promptBox('Countdown length', String(S.settings.defaultCountdownMinutes || 5), 'Minutes'); if (v) addToPlan({ type: 'countdown', minutes: clamp(parseInt(v, 10) || 5, 1, 180), title: 'Countdown' }); } },
    { label: 'Logo screen', run: () => addToPlan({ type: 'logo', title: 'Logo screen' }) },
    { label: 'Blank screen', run: () => addToPlan({ type: 'blank', title: 'Blank screen' }) }
  ]);
  $('#plan-more').onclick = (e) => menu(e.currentTarget, [
    { label: 'New plan', run: async () => { const n = await promptBox('New service plan', 'Service ' + new Date().toLocaleDateString()); if (n) { const p = { id: uid('plan-'), name: n, date: new Date().toISOString().slice(0, 10), items: [] }; S.plans.unshift(p); S.settings.currentPlanId = p.id; save('plans'); save('settings'); renderPlan(); } } },
    { label: 'Duplicate this plan', run: () => { const c = currentPlan(); const p = { ...structuredClone(c), id: uid('plan-'), name: c.name + ' (copy)' }; p.items.forEach((it) => (it.id = uid('i'))); S.plans.unshift(p); S.settings.currentPlanId = p.id; save('plans'); save('settings'); renderPlan(); } },
    { label: 'Rename this plan', run: async () => { const c = currentPlan(); const n = await promptBox('Rename plan', c.name); if (n) { c.name = n; save('plans'); renderPlan(); } } },
    { label: 'Delete this plan', run: async () => { const c = currentPlan(); if (S.plans.length < 2) return toast('Keep at least one plan.'); if (await confirmBox(`Delete the plan “${c.name}”? Songs and media stay in the library.`)) { S.plans = S.plans.filter((p) => p !== c); S.settings.currentPlanId = S.plans[0].id; save('plans'); save('settings'); renderPlan(); } } }
  ]);
  const list = $('#plan-list');
  list.onclick = (e) => {
    const rm = e.target.closest('[data-remove]');
    if (rm) { removePlanItem(+rm.dataset.remove); return; }
    const row = e.target.closest('.plan-item');
    if (!row) return;
    const i = +row.dataset.i;
    UI.planSel = plan.items[i].id;
    openItem(buildItem(plan.items[i], i));
    renderPlan();
  };
  list.ondblclick = (e) => {
    const row = e.target.closest('.plan-item');
    if (!row || e.target.closest('[data-remove]')) return;
    const i = +row.dataset.i;
    const item = buildItem(plan.items[i], i);
    openItem(item, 0);
    setLive(item, 0);
  };
  list.onkeydown = (e) => {
    const row = e.target.closest('.plan-item');
    if (!row) return;
    if (e.key === 'Delete') { e.stopPropagation(); removePlanItem(+row.dataset.i); }
  };
  // Drag to reorder
  let dragFrom = null;
  list.ondragstart = (e) => { const r = e.target.closest('.plan-item'); if (r) { dragFrom = +r.dataset.i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-logos-plan', String(dragFrom)); } };
  list.ondragover = (e) => { if (dragFrom == null) return; e.preventDefault(); $$('.plan-item', list).forEach((r) => r.classList.remove('drag-over')); e.target.closest('.plan-item')?.classList.add('drag-over'); };
  list.ondragleave = () => $$('.plan-item', list).forEach((r) => r.classList.remove('drag-over'));
  list.ondrop = (e) => {
    if (dragFrom == null) return;
    e.preventDefault();
    e.stopPropagation();
    const r = e.target.closest('.plan-item');
    const to = r ? +r.dataset.i : plan.items.length - 1;
    const [moved] = plan.items.splice(dragFrom, 1);
    plan.items.splice(to, 0, moved);
    dragFrom = null;
    reindexLive();
    save('plans');
    renderPlan();
  };
  list.ondragend = () => { dragFrom = null; };
}

function reindexLive() {
  const plan = currentPlan();
  if (UI.live?.item.ref?.id) {
    const i = plan.items.findIndex((x) => x.id === UI.live.item.ref.id);
    UI.live.item.planIndex = i >= 0 ? i : null;
  }
  if (UI.open?.ref?.id) {
    const i = plan.items.findIndex((x) => x.id === UI.open.ref.id);
    UI.open.planIndex = i >= 0 ? i : null;
  }
}

function addToPlan(src, quiet = false) {
  const plan = currentPlan();
  const item = { id: uid('i'), ...src };
  const selIdx = plan.items.findIndex((x) => x.id === UI.planSel);
  const at = selIdx >= 0 ? selIdx + 1 : plan.items.length;
  plan.items.splice(at, 0, item);
  UI.planSel = item.id;
  reindexLive();
  save('plans');
  renderPlan();
  $(`.plan-item[data-i="${at}"]`)?.scrollIntoView({ block: 'nearest' });
  if (!quiet) toast('Added to ' + plan.name + ': ' + planItemInfo(item).title, false, 1800);
}

function removePlanItem(i) {
  const plan = currentPlan();
  const [gone] = plan.items.splice(i, 1);
  if (UI.planSel === gone.id) UI.planSel = null;
  reindexLive();
  save('plans');
  renderPlan();
  toast('Removed “' + planItemInfo(gone).title + '”', false, 1500);
}

// Source record for "Add to plan" from the open item.
function planSourceOf(item) {
  if (!item) return null;
  if (item.ref && item.ref.type) {
    const { id, ...rest } = item.ref;
    if (rest.type === 'bible' && rest.picked) {
      // Add the verses that were chosen. If the preview has moved on, add that verse instead.
      const s = item.slides[UI.previewIdx];
      const inPick = s && s.verse <= rest.vEnd && s.verseEnd >= rest.vStart;
      const vStart = inPick || !s ? rest.vStart : s.verse;
      const vEnd = inPick || !s ? rest.vEnd : s.verseEnd;
      return { type: 'bible', book: rest.book, chapter: rest.chapter, vStart, vEnd };
    }
    return rest;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Monitors
function renderMonitorsShell() {
  $('#monitors').innerHTML = `
    <div class="mon-row">
      <div class="mon preview">
        <div class="mon-head"><span class="t">PREVIEW</span><span class="c" id="pv-cap"></span></div>
        <div class="mon-box"><div class="screen" id="mon-preview"></div></div>
      </div>
      <div class="mon live">
        <div class="mon-head"><span class="t">● LIVE</span><span class="c" id="lv-cap"></span></div>
        <div class="mon-box"><div class="screen" id="mon-live"></div></div>
      </div>
    </div>
    <div class="mon-controls">
      <button class="btn" id="mc-prev" title="Previous (←)">← Previous</button>
      <button class="btn" id="mc-next" title="Next (→ or Space)">Next →</button>
      <span class="hint" id="mc-hint">Arrow keys move the live slides. Enter sends the preview live.</span>
      <div class="media-bar" id="media-bar" hidden></div>
      <button class="btn primary" id="mc-live" title="Send preview to the screen (Enter)">Go live ▸</button>
    </div>`;
  monPreview = mountMonitor($('#mon-preview'));
  monLive = mountMonitor($('#mon-live'));
  $('#mc-prev').onclick = prev;
  $('#mc-next').onclick = next;
  $('#mc-live').onclick = goLiveFromPreview;
  updatePreview();
  updateLive();
}

function slideCaption(item, i) {
  if (!item) return '';
  const s = item.slides[i];
  if (!s) return item.title;
  if (item.type === 'bible') return s.label || item.title;
  return item.title + (s.label && s.label !== item.title ? ' · ' + s.label : '');
}

function updatePreview() {
  if (!monPreview) return;
  if (UI.tab === 'themes' && UI.sel.themes) {
    const t = themeById(UI.sel.themes);
    const sample = UI.open?.slides[UI.previewIdx]?.type === 'text' ? UI.open.slides[UI.previewIdx] : { type: 'text', text: 'Amazing grace! how sweet the sound\nThat saved a wretch like me!', caption: 'Theme preview' };
    monPreview.render({ slide: sample, theme: t, branding: brandingForRender(), mode: 'normal', muted: true });
    $('#pv-cap').textContent = 'Theme: ' + (t?.name || '');
    return;
  }
  const it = UI.open;
  monPreview.render({ slide: it?.slides[UI.previewIdx] || null, theme: itemTheme(it), branding: brandingForRender(), mode: it ? 'normal' : 'black', muted: true, showAudioLabel: true });
  $('#pv-cap').textContent = it ? slideCaption(it, UI.previewIdx) : 'Nothing selected';
}

function updateLive() {
  if (!monLive) return;
  const L = UI.live;
  const slide = L ? L.item.slides[L.index] : null;
  let mode = UI.mode;
  if (!slide && (mode === 'normal' || mode === 'clear')) mode = 'black';
  monLive.render({ slide, theme: L ? itemTheme(L.item) : null, branding: brandingForRender(), mode, muted: true, showAudioLabel: true });
  const modeName = { black: 'Black screen', clear: 'Text hidden', logo: 'Logo screen' }[UI.mode];
  $('#lv-cap').textContent = modeName ? modeName + (L ? ' · ' + slideCaption(L.item, L.index) : '') : L ? slideCaption(L.item, L.index) : 'Nothing on screen';
  renderMediaBar();
}

function renderMediaBar() {
  const bar = $('#media-bar');
  const hint = $('#mc-hint');
  if (!bar) return;
  if (!liveIsMedia()) { bar.hidden = true; hint.hidden = false; return; }
  const st = UI.mediaStatus || { currentTime: 0, duration: 0, paused: true };
  bar.hidden = false;
  hint.hidden = true;
  const pct = st.duration ? (st.currentTime / st.duration) * 100 : 0;
  bar.innerHTML = `<button class="btn sm" id="mb-play">${st.paused ? '▶ Play' : '❚❚ Pause'}</button>
    <span>${formatClock(st.currentTime * 1000)}</span><div class="bar" id="mb-bar" title="Click to jump"><i style="width:${pct}%"></i></div><span>${formatClock(st.duration * 1000)}</span>
    <button class="btn sm" id="mb-restart" title="Start again">⟲</button>`;
  bar.style.flex = '1';
  $('#mb-play').onclick = () => mediaCommand({ action: 'toggle' });
  $('#mb-restart').onclick = () => mediaCommand({ action: 'restart' });
  $('#mb-bar').onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (st.duration) mediaCommand({ action: 'seekTo', to: ((e.clientX - r.left) / r.width) * st.duration });
  };
}

// ---------------------------------------------------------------------------
// Library
const TABS = [
  ['songs', 'Songs', '1'], ['bible', 'Bible', '2'], ['media', 'Media', '3'], ['presentations', 'Slides (PPT/PDF)', '4'], ['themes', 'Themes', '5']
];

function renderTabs() {
  $('#lib-tabs').innerHTML = `<div class="head">LIBRARY</div>` + TABS.map(([id, name, k]) => `<button class="tab ${UI.tab === id ? 'on' : ''}" data-tab="${id}" title="Ctrl+${k}"><span>${name}</span><kbd>${k}</kbd></button>`).join('');
  $('#lib-tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) switchTab(b.dataset.tab); };
}

function switchTab(tab, focus = true) {
  UI.tab = tab;
  UI.cursor = -1;
  renderTabs();
  renderList();
  renderDetail();
  updatePreview();
  if (focus) $('#lib-q')?.focus();
}

function searchBox(placeholder) {
  return `<label class="search">${ICON.search}<span class="sr-only">Search</span><input id="lib-q" type="search" placeholder="${esc(placeholder)}" value="${esc(UI.q[UI.tab])}" autocomplete="off" spellcheck="false"></label>`;
}

let listTimer = null;
function renderList() {
  const el = $('#lib-list');
  const tab = UI.tab;
  const tools = {
    songs: `<button class="btn sm primary" id="t-paste-song" title="Paste lyrics copied from a website or document">Paste new song</button><button class="btn sm" id="t-new-song">New song</button>`,
    bible: `<select class="input" id="t-bible" style="height:30px;flex:1;min-width:0" title="Translation">${S.bibles.map((b) => `<option value="${esc(b.id)}" ${UI.bible?.id === b.id ? 'selected' : ''}>${esc(b.id)} — ${esc(b.name)}</option>`).join('')}</select>
      <select class="input" id="t-scope" style="height:30px;width:110px" title="Search in"><option value="all">Whole Bible</option><option value="ot">Old Testament</option><option value="nt">New Testament</option>${BOOKS.map((b, i) => `<option value="${i}">${b}</option>`).join('')}</select>`,
    media: `<button class="btn sm primary" id="t-add-media">Add pictures, videos or music</button>
      <span class="chips" id="t-mfilter">${['all', 'image', 'video', 'audio'].map((f) => `<button class="${UI.mediaFilter === f ? 'on' : ''}" data-f="${f}">${{ all: 'All', image: 'Pictures', video: 'Videos', audio: 'Music' }[f]}</button>`).join('')}</span>`,
    presentations: `<button class="btn sm primary" id="t-add-pres">Import PowerPoint / PDF</button><button class="btn sm" id="t-paste-pres" title="Paste slides or pictures you copied (Ctrl+V)">Paste</button>`,
    themes: `<button class="btn sm primary" id="t-new-theme">New theme</button>`
  }[tab];
  const placeholders = {
    songs: 'Search titles and lyrics (try “grace”)',
    bible: 'Reference (jn 3 16) or any words (Elo)',
    media: 'Search file names',
    presentations: 'Search slide names and slide text',
    themes: 'Search themes'
  };
  el.innerHTML = `<div class="list-tools">${tools}</div>${searchBox(placeholders[tab])}<div class="count" id="lib-count"></div><div class="list" id="lib-items" role="listbox"></div>`;
  const q = $('#lib-q');
  q.oninput = () => {
    UI.q[tab] = q.value;
    UI.cursor = -1;
    clearTimeout(listTimer);
    listTimer = setTimeout(() => { listTimer = null; fillList(); }, tab === 'bible' ? 120 : 40);
  };
  q.onkeydown = (e) => listKeys(e);
  bindListTools();
  fillList();
}

function bindListTools() {
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('t-new-song', () => openSongEditor(null));
  on('t-paste-song', async () => { const c = await api.invoke('clipboard:read'); openSongEditor(null, c.text || ''); });
  on('t-add-media', importMediaDialog);
  on('t-add-pres', importPresentationDialog);
  on('t-paste-pres', pasteFromClipboard);
  on('t-new-theme', () => newTheme());
  const tb = $('#t-bible');
  if (tb) tb.onchange = (e) => selectBible(e.target.value);
  const sc = $('#t-scope');
  if (sc) { sc.value = String(UI.bibleScope); sc.onchange = (e) => { UI.bibleScope = e.target.value; fillList(); }; }
  const mf = $('#t-mfilter');
  if (mf) mf.onclick = (e) => { const b = e.target.closest('[data-f]'); if (b) { UI.mediaFilter = b.dataset.f; renderList(); } };
}

function songFields(s) {
  return [{ text: s.title, weight: 4 }, { text: s.author || '', weight: 1 }, { text: s.lyrics || '', weight: 1 }, { text: s.ccli || '', weight: 1 }];
}
function presFields(p) {
  return [{ text: p.name, weight: 4 }, { text: p.slides.map((s) => s.text || '').join('\n'), weight: 1 }];
}

function fillList() {
  const box = $('#lib-items');
  const count = $('#lib-count');
  if (!box) return;
  const tab = UI.tab;
  const qs = UI.q[tab];
  const query = parseQuery(qs);
  UI.listIds = [];
  let html = '';
  if (tab === 'songs') {
    const res = searchList([...S.songs].sort((a, b) => a.title.localeCompare(b.title)), query, songFields);
    count.textContent = query.empty ? `${S.songs.length} songs` : `${res.length} of ${S.songs.length} songs match`;
    html = res.map(({ item: s }) => {
      UI.listIds.push(s.id);
      const titleHit = parseQuery(qs).include.every((t) => normalize(s.title).includes(t));
      const sub = !query.empty && !titleHit ? snippet(s.lyrics, query, 40) : esc(s.author || firstLine(s.lyrics));
      return `<button class="row ${UI.sel.songs === s.id ? 'sel' : ''}" data-id="${s.id}" role="option"><span class="t">${highlight(s.title, query)}</span><span class="s">${sub}</span></button>`;
    }).join('') || emptyNote(query.empty ? 'No songs yet. Press <b>Paste new song</b> after copying lyrics from anywhere.' : 'No songs match. Words can be partial: “gra” finds grace and great.');
  } else if (tab === 'bible') {
    html = bibleListHtml(qs, query, count);
  } else if (tab === 'media') {
    const pool = S.media.filter((m) => UI.mediaFilter === 'all' || m.type === UI.mediaFilter);
    const res = searchList(pool, query, (m) => [{ text: m.name, weight: 2 }, { text: m.file || '', weight: 1 }]);
    count.textContent = query.empty ? `${pool.length} files` : `${res.length} of ${pool.length} files match`;
    html = res.length ? `<div class="media-grid">${res.map(({ item: m }) => {
      UI.listIds.push(m.id);
      const pic = m.type === 'image' ? `<img src="${fileUrl(m.path)}" loading="lazy" alt="">` : m.type === 'video' ? `<video src="${fileUrl(m.path)}#t=1" preload="metadata" muted></video>` : '♪';
      return `<button class="media-tile ${UI.sel.media === m.id ? 'sel' : ''} ${UI.missing.has(m.id) ? 'missing' : ''}" data-id="${m.id}" title="${esc(m.path)}"><div class="pic">${pic}<span class="kind">${m.type.toUpperCase()}</span></div><div class="nm">${UI.missing.has(m.id) ? '⚠ ' : ''}${highlight(m.name, query)}</div></button>`;
    }).join('')}</div>` : emptyNote(query.empty ? 'Add pictures, videos and music, or drag files onto this window.' : 'No file names match.');
  } else if (tab === 'presentations') {
    const res = searchList(S.presentations, query, presFields);
    count.textContent = query.empty ? `${S.presentations.length} slide decks` : `${res.length} decks match`;
    html = res.map(({ item: p }) => {
      UI.listIds.push(p.id);
      const textHit = !query.empty && !parseQuery(qs).include.every((t) => normalize(p.name).includes(t));
      const sub = textHit ? snippet(p.slides.map((s) => s.text || '').join(' / '), query, 40) : `${p.slides.length} slides · ${methodName(p.method)}`;
      return `<button class="row ${UI.sel.presentations === p.id ? 'sel' : ''}" data-id="${p.id}"><span class="t">${highlight(p.name, query)}</span><span class="s">${sub}</span></button>`;
    }).join('') || emptyNote(query.empty ? 'Import a PowerPoint or PDF, drag one onto this window, or copy slides in PowerPoint and press <b>Ctrl+V</b> here.' : 'No slide decks match.');
  } else if (tab === 'themes') {
    const res = searchList(S.themes, query, (t) => [{ text: t.name, weight: 1 }]);
    count.textContent = `${res.length} themes`;
    html = res.map(({ item: t }) => {
      UI.listIds.push(t.id);
      const tags = [t.id === S.settings.defaultSongTheme ? 'Songs' : '', t.id === S.settings.defaultBibleTheme ? 'Bible' : ''].filter(Boolean).join(' · ');
      return `<button class="row ${UI.sel.themes === t.id ? 'sel' : ''}" data-id="${t.id}" style="flex-direction:row;align-items:center;gap:10px">
        <span style="width:54px;height:30px;border-radius:5px;flex-shrink:0;background:${esc(t.bg?.color || '#000')};display:flex;align-items:center;justify-content:center;color:${esc(t.color)};font-family:'${esc(t.font)}';font-size:11px;border:1px solid var(--border)">Aa</span>
        <span style="display:flex;flex-direction:column;gap:2px;min-width:0"><span class="t">${highlight(t.name, query)}</span><span class="s">${tags ? 'Default for ' + tags : esc(t.font)}</span></span></button>`;
    }).join('') || emptyNote('No themes match.');
  }
  box.innerHTML = html;
  box.onclick = (e) => listClick(e, false);
  box.ondblclick = (e) => listClick(e, true);
  markCursor();
}

function methodName(m) {
  return { powerpoint: 'exact (PowerPoint)', libreoffice: 'exact (LibreOffice)', pdf: 'PDF', text: 'text only', pasted: 'pasted', images: 'pictures' }[m] || m || '';
}
function firstLine(t) {
  return (parseSections(t || '')[0]?.lines[0]) || '';
}
function emptyNote(html) {
  return `<div class="empty">${html}</div>`;
}

function bibleListHtml(qs, query, count) {
  if (!UI.bible) { count.textContent = ''; return emptyNote('No Bible loaded.'); }
  const ref = qs.trim() ? parseReference(qs) : null;
  if (!qs.trim()) {
    count.textContent = 'Type a reference or any words — or pick a book';
    if (UI.bibleBook != null) {
      const b = UI.bible.books[UI.bibleBook];
      return `<div class="count"><button class="btn sm" id="bb-back">← Books</button> <b>${esc(b.name)}</b> — choose a chapter</div><div class="chips">${b.chapters.map((c, i) => `<button data-chap="${i + 1}">${i + 1}</button>`).join('')}</div>`;
    }
    return `<div class="chips">${UI.bible.books.map((b, i) => (b.chapters.length ? `<button data-book="${i}" title="${esc(b.name)}">${esc(shortBook(b.name))}</button>` : '')).join('')}</div>`;
  }
  let html = '';
  if (ref && ref.chapter) {
    const r = clampReference(UI.bible, ref);
    if (r) {
      const verses = UI.bible.books[r.book].chapters[r.chapter - 1];
      count.textContent = `${formatReference(UI.bible, r.book, r.chapter, r.vStart, r.vEnd)} · Enter to show it`;
      UI.listIds = verses.map((_, i) => `v:${r.book}:${r.chapter}:${i + 1}`);
      html = verses.map((t, i) => {
        const inRange = r.vStart != null && i + 1 >= r.vStart && i + 1 <= r.vEnd;
        return `<button class="row verse ${inRange ? 'sel' : ''}" data-id="v:${r.book}:${r.chapter}:${i + 1}"><span class="t">${r.chapter}:${i + 1}</span><span class="s">${esc(t)}</span></button>`;
      }).join('');
      autoOpenReference(r);
      return html;
    }
  }
  if (ref && !ref.chapter) {
    const b = UI.bible.books[ref.book];
    html += `<div class="count">Go to <b>${esc(b.name)}</b>:</div><div class="chips" style="margin-bottom:8px">${b.chapters.map((c, i) => `<button data-gobook="${ref.book}" data-chap="${i + 1}">${i + 1}</button>`).join('')}</div>`;
  }
  const scope = /^\d+$/.test(String(UI.bibleScope)) ? +UI.bibleScope : UI.bibleScope;
  const t0 = performance.now();
  const { total, results } = searchVerses(UI.bibleIndex, query, { scope, limit: 600 });
  const ms = Math.round(performance.now() - t0);
  count.textContent = total ? `${total.toLocaleString()} verses contain ${query.include.map((t) => `“${t}”`).join(' + ')}${total > results.length ? ` · showing first ${results.length}` : ''} · ${ms} ms` : 'No verses match';
  UI.listIds = results.map((v) => `v:${v.b}:${v.c}:${v.v}`);
  html += results.map((v) => `<button class="row verse" data-id="v:${v.b}:${v.c}:${v.v}"><span class="t">${esc(formatReference(UI.bible, v.b, v.c, v.v))}</span><span class="s">${highlight(v.text, query)}</span></button>`).join('');
  return html || emptyNote('No verses contain those letters. Try fewer or shorter words.');
}

function shortBook(name) {
  const m = name.match(/^(\d)\s*(.*)$/);
  return m ? m[1] + ' ' + m[2].slice(0, 3) : name.slice(0, 4).replace(/\s+$/, '');
}

let lastAutoRef = '';
function autoOpenReference(r) {
  const key = `${r.book}:${r.chapter}:${r.vStart}:${r.vEnd}`;
  if (key === lastAutoRef) return;
  lastAutoRef = key;
  openItem(buildItem(bibleSrc(r)));
}

// A Bible item always holds the whole chapter (so → keeps going), remembering the
// verses that were asked for so "Add to plan" adds just those.
function bibleSrc(r) {
  if (r.vStart == null) return { type: 'bible', book: r.book, chapter: r.chapter, vStart: 1, vEnd: null, wholeChapter: true };
  return { type: 'bible', book: r.book, chapter: r.chapter, vStart: r.vStart, vEnd: r.vEnd, wholeChapter: true, picked: true };
}

function bibleOpenVerse(book, chapter, verse) {
  const item = buildItem(bibleSrc({ book, chapter, vStart: verse, vEnd: verse }));
  openItem(item);
  return item;
}

function listClick(e, dbl) {
  const chap = e.target.closest('[data-chap]');
  if (chap) {
    const book = chap.dataset.gobook != null ? +chap.dataset.gobook : UI.bibleBook;
    const item = buildItem({ type: 'bible', book, chapter: +chap.dataset.chap, vStart: 1, vEnd: null, wholeChapter: true });
    openItem(item, 0);
    UI.q.bible = `${BOOKS[book]} ${chap.dataset.chap}`;
    UI.bibleBook = null;
    renderList();
    return;
  }
  const bk = e.target.closest('[data-book]');
  if (bk) { UI.bibleBook = +bk.dataset.book; fillList(); return; }
  if (e.target.closest('#bb-back')) { UI.bibleBook = null; fillList(); return; }
  const row = e.target.closest('[data-id]');
  if (!row) return;
  UI.cursor = UI.listIds.indexOf(row.dataset.id);
  selectListId(row.dataset.id);
  if (dbl) goLiveFromPreview();
}

function selectListId(id) {
  const tab = UI.tab;
  if (tab === 'bible') {
    const [, b, c, v] = id.split(':').map(Number);
    if (UI.open?.type === 'bible' && UI.open.bref?.book === b && UI.open.bref?.chapter === c && UI.open.ref?.wholeChapter) {
      setPreview(UI.open.slides.findIndex((s) => s.verseEnd >= v));
    } else bibleOpenVerse(b, c, v);
  } else if (tab === 'songs') {
    UI.sel.songs = id;
    openItem(buildItem({ type: 'song', songId: id }));
  } else if (tab === 'media') {
    UI.sel.media = id;
    openItem(buildItem({ type: 'media', mediaId: id }));
  } else if (tab === 'presentations') {
    UI.sel.presentations = id;
    openItem(buildItem({ type: 'presentation', presentationId: id }));
  } else if (tab === 'themes') {
    UI.sel.themes = id;
    renderDetail();
    updatePreview();
  }
  $$('#lib-items [data-id]').forEach((r) => r.classList.toggle('sel', r.dataset.id === id || (tab === 'bible' && r.dataset.id === id)));
}

function markCursor() {
  $$('#lib-items [data-id]').forEach((r) => r.classList.remove('cursor'));
  if (UI.cursor < 0) return;
  const id = UI.listIds[UI.cursor];
  const row = $(`#lib-items [data-id="${CSS.escape(id)}"]`);
  if (row) { $$('#lib-items .sel').forEach((r) => r.classList.remove('sel')); row.classList.add('sel'); row.scrollIntoView({ block: 'nearest' }); }
}

// Keys inside a library search box: ↑/↓ choose, Enter shows it live, Ctrl+Enter adds to plan, Esc leaves the box.
function listKeys(e) {
  const n = UI.listIds.length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!n) return;
    e.preventDefault();
    UI.cursor = clamp(UI.cursor + (e.key === 'ArrowDown' ? 1 : -1), 0, n - 1);
    markCursor();
    selectListId(UI.listIds[UI.cursor]);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (listTimer) { clearTimeout(listTimer); listTimer = null; fillList(); }
    if (UI.tab === 'bible' && UI.cursor < 0 && UI.open?.type === 'bible' && parseReference(UI.q.bible)?.chapter) {
      // typed a reference: show it
    } else if (UI.cursor < 0 && n) {
      UI.cursor = 0;
      markCursor();
      selectListId(UI.listIds[0]);
    }
    if (e.ctrlKey) { const src = planSourceOf(UI.open); if (src) addToPlan(src); return; }
    if (UI.tab === 'themes') return;
    goLiveFromPreview();
    e.target.blur(); // arrows now drive the live slides
  } else if (e.key === 'Escape') {
    if (e.target.value) { e.target.value = ''; UI.q[UI.tab] = ''; fillList(); } else e.target.blur();
    e.stopPropagation();
  }
}

// ---------------------------------------------------------------------------
// Detail pane: slides of the open item (or the theme editor)
function renderDetail() {
  const el = $('#lib-detail');
  if (UI.tab === 'themes') return renderThemeEditor(el);
  const it = UI.open;
  if (!it) {
    el.innerHTML = emptyNote('Pick a song, Bible passage, file or slide deck to see its slides here.<br><br><kbd>Ctrl</kbd>+<kbd>K</kbd> search everything · <kbd>/</kbd> search this tab · <kbd>→</kbd> next slide · <kbd>B</kbd> black · <kbd>L</kbd> logo · <kbd>C</kbd> clear');
    return;
  }
  const src = planSourceOf(it);
  const themeSelectable = ['song', 'bible', 'presentation'].includes(it.type) && it.slides.some((s) => s.type === 'text');
  el.innerHTML = `
    <div class="detail-head">
      <h2>${esc(it.title)}</h2><span class="sub">${esc(it.sub || '')}${it.slides.length > 1 ? ' · ' + it.slides.length + ' slides' : ''}</span>
      <span class="grow"></span>
      ${themeSelectable ? `<label class="sr-only" for="d-theme">Slide theme</label><select class="input" id="d-theme" style="height:30px" title="Slide theme for this item">${S.themes.map((t) => `<option value="${t.id}" ${itemTheme(it).id === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>` : ''}
      ${it.type === 'song' ? '<button class="btn sm" id="d-edit">Edit song</button>' : ''}
      ${it.type === 'media' && it.slides[0]?.type === 'video' ? `<label class="check small" style="min-height:30px"><input type="checkbox" id="d-loop" ${it.slides[0].loop ? 'checked' : ''}>Loop</label>` : ''}
      ${['song', 'media', 'presentation'].includes(it.type) ? '<button class="btn sm danger" id="d-del">Delete</button>' : ''}
      ${src && it.planIndex == null ? '<button class="btn sm primary" id="d-add" title="Ctrl+Enter">Add to plan</button>' : ''}
    </div>
    <div class="strip" id="strip">${it.slides.map((s, i) => thumbHtml(it, s, i)).join('') || emptyNote('Nothing to show.')}</div>`;
  $('#strip').onclick = (e) => { const t = e.target.closest('.thumb'); if (t) setPreview(+t.dataset.i); };
  $('#strip').ondblclick = (e) => { const t = e.target.closest('.thumb'); if (t) setLive(UI.open, +t.dataset.i); };
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('d-add', () => addToPlan(src));
  on('d-edit', () => openSongEditor(songById(it.ref.songId)));
  on('d-del', () => deleteOpenItem());
  const loop = $('#d-loop');
  if (loop) loop.onchange = () => { const m = mediaById(it.ref.mediaId); if (m) { m.loop = loop.checked; save('media'); it.slides[0].loop = loop.checked; } };
  const dt = $('#d-theme');
  if (dt) dt.onchange = () => setItemTheme(it, dt.value);
  markStrip();
}

function setItemTheme(it, themeId) {
  const plan = currentPlan();
  if (it.planIndex != null && it.ref?.id) {
    const pi = plan.items.find((x) => x.id === it.ref.id);
    if (pi) pi.themeId = themeId;
    save('plans');
  } else if (it.type === 'song') {
    const s = songById(it.ref.songId);
    if (s) s.themeId = themeId;
    save('songs');
  } else if (it.type === 'bible') {
    S.settings.defaultBibleTheme = themeId;
    save('settings');
  } else {
    S.settings.defaultSongTheme = themeId;
    save('settings');
  }
  it.themeId = themeId;
  if (UI.live && UI.live.item.key === it.key) { UI.live.item.themeId = themeId; pushOutput(); updateLive(); }
  updatePreview();
  renderDetail();
}

function thumbHtml(it, s, i) {
  const t = itemTheme(it);
  let pic = '';
  if (s.type === 'text') pic = `<div class="pic" style="background:${esc(t.bg?.color || '#000')}"><span class="txt" style="color:${esc(t.color)};font-family:'${esc(t.font)}'">${esc(s.text)}</span></div>`;
  else if (s.type === 'image') pic = `<div class="pic"><img src="${fileUrl(s.path)}" loading="lazy" alt=""></div>`;
  else if (s.type === 'video') pic = `<div class="pic"><video src="${fileUrl(s.path)}#t=1" preload="metadata" muted></video></div>`;
  else if (s.type === 'audio') pic = `<div class="pic"><span class="txt" style="font-size:14px">♪ ${esc(s.name)}</span></div>`;
  else if (s.type === 'logo') pic = `<div class="pic" style="background:#10131C">${S.settings.branding?.logoPath ? `<img src="${fileUrl(S.settings.branding.logoPath)}" style="object-fit:contain;padding:14px;background:#10131C" alt="">` : '<span class="txt">Logo screen</span>'}</div>`;
  else if (s.type === 'countdown') pic = `<div class="pic" style="background:#10131C"><span class="txt" style="font-size:18px;font-family:inherit;font-weight:800">${formatClock((s.minutes || 5) * 60000)}</span></div>`;
  else pic = `<div class="pic" style="background:#000"><span class="txt">Blank</span></div>`;
  const code = it.type === 'song' && s.section ? `<span class="chip song">${esc(labelCode(s.section))}</span>` : `<span class="n">${i + 1}</span>`;
  return `<button class="thumb" data-i="${i}" title="Click: preview · Double-click: show live">${pic}<span class="cap">${code}<span class="l">${esc(s.label || '')}</span><span class="lv"></span></span></button>`;
}

function markStrip() {
  const it = UI.open;
  $$('#strip .thumb').forEach((t) => {
    const i = +t.dataset.i;
    const isLive = UI.live && it && UI.live.item.key === it.key && UI.live.index === i;
    t.classList.toggle('preview', i === UI.previewIdx);
    t.classList.toggle('live', !!isLive);
    t.querySelector('.lv').textContent = isLive ? 'LIVE' : '';
  });
}

async function deleteOpenItem() {
  const it = UI.open;
  if (!it) return;
  if (!(await confirmBox(`Delete “${it.title}” from the library? Service plans that use it will show it as missing.`))) return;
  if (it.type === 'song') { S.songs = S.songs.filter((s) => s.id !== it.ref.songId); save('songs'); }
  if (it.type === 'media') { S.media = S.media.filter((m) => m.id !== it.ref.mediaId); save('media'); }
  if (it.type === 'presentation') {
    const p = presById(it.ref.presentationId);
    S.presentations = S.presentations.filter((x) => x !== p);
    save('presentations');
    if (p?.dir) api.invoke('presentation:deleteDir', p.dir);
  }
  UI.open = null;
  renderList();
  renderDetail();
  renderPlan();
  updatePreview();
}

// ---------------------------------------------------------------------------
// Theme editor (slide looks)
function newTheme(from) {
  const base = from || themeById(S.settings.defaultSongTheme) || S.themes[0] || FALLBACK_THEME;
  const t = { ...structuredClone(base), id: uid('t-'), name: from ? base.name + ' (copy)' : 'My theme', builtin: false };
  S.themes.push(t);
  save('themes');
  UI.sel.themes = t.id;
  if (UI.tab !== 'themes') switchTab('themes', false);
  else { fillList(); renderDetail(); updatePreview(); }
}

function renderThemeEditor(el) {
  const t = themeById(UI.sel.themes);
  if (!t) { el.innerHTML = emptyNote('Choose a theme to change how text looks on the screen: background colour, picture or video, font, size and colours.'); return; }
  const bgMedia = S.media.filter((m) => m.type === 'image' || m.type === 'video');
  el.innerHTML = `
    <div class="detail-head"><h2>${esc(t.name)}</h2><span class="sub">Changes show in Preview straight away</span><span class="grow"></span>
      <button class="btn sm" id="th-song">${S.settings.defaultSongTheme === t.id ? '✓ Default for songs' : 'Use for songs'}</button>
      <button class="btn sm" id="th-bible">${S.settings.defaultBibleTheme === t.id ? '✓ Default for Bible' : 'Use for Bible'}</button>
      <button class="btn sm" id="th-dup">Duplicate</button>
      <button class="btn sm danger" id="th-del">Delete</button></div>
    <div class="theme-editor">
      <label class="field"><span>Name</span><input class="input" data-k="name" value="${esc(t.name)}"></label>
      <label class="field"><span>Background</span><select class="input" data-k="bg.type"><option value="color">Colour</option><option value="image">Picture</option><option value="video">Moving video</option></select></label>
      <label class="field"><span>Background colour</span><span class="color-row"><input type="color" data-k="bg.color" value="${esc(t.bg?.color || '#000000')}"></span></label>
      <label class="field wide" ${t.bg?.type === 'color' ? 'hidden' : ''}><span>Background file</span><span style="display:flex;gap:6px">
        <select class="input" data-k="bg.path" style="flex:1;min-width:0"><option value="">Choose from media library…</option>${bgMedia.filter((m) => m.type === t.bg?.type).map((m) => `<option value="${esc(m.path)}" ${t.bg?.path === m.path ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>
        <button class="btn" id="th-file">Browse…</button></span></label>
      <label class="field" ${t.bg?.type === 'color' ? 'hidden' : ''}><span>Darken background (${Math.round((t.bg?.dim ?? 0.35) * 100)}%)</span><input type="range" min="0" max="0.8" step="0.05" data-k="bg.dim" value="${t.bg?.dim ?? 0.35}"></label>
      <label class="field"><span>Font</span><input class="input" list="fontlist" data-k="font" value="${esc(t.font)}"><datalist id="fontlist">${FONTS.map((f) => `<option value="${f}">`).join('')}</datalist></label>
      <label class="field"><span>Largest text size (${t.size}px)</span><input type="range" min="36" max="140" step="2" data-k="size" value="${t.size}"></label>
      <label class="field"><span>Text colour</span><span class="color-row"><input type="color" data-k="color" value="${esc(t.color)}"></span></label>
      <label class="field"><span>Reference / caption colour</span><span class="color-row"><input type="color" data-k="captionColor" value="${esc(t.captionColor || '#ffffff')}"></span></label>
      <label class="field"><span>Alignment</span><select class="input" data-k="align"><option value="center">Centre</option><option value="left">Left</option></select></label>
      <label class="check"><input type="checkbox" data-k="shadow" ${t.shadow ? 'checked' : ''}>Text shadow (easier to read)</label>
      <label class="check"><input type="checkbox" data-k="uppercase" ${t.uppercase ? 'checked' : ''}>ALL CAPITALS</label>
    </div>`;
  $('[data-k="bg.type"]', el).value = t.bg?.type || 'color';
  $('[data-k="align"]', el).value = t.align || 'center';
  el.oninput = el.onchange = (e) => {
    const k = e.target.dataset.k;
    if (!k) return;
    let v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (k === 'size' || k === 'bg.dim') v = Number(v);
    if (k.startsWith('bg.')) { t.bg = { ...(t.bg || {}), [k.slice(3)]: v }; } else t[k] = v;
    save('themes');
    updatePreview();
    if (UI.live && itemTheme(UI.live.item).id === t.id) { pushOutput(); updateLive(); }
    if (e.type === 'change' && (k === 'bg.type' || k === 'name')) { renderThemeEditor(el); fillList(); }
    if (k === 'size' || k === 'bg.dim') e.target.previousElementSibling.textContent = k === 'size' ? `Largest text size (${v}px)` : `Darken background (${Math.round(v * 100)}%)`;
  };
  $('#th-song').onclick = () => { S.settings.defaultSongTheme = t.id; save('settings'); renderThemeEditor(el); fillList(); };
  $('#th-bible').onclick = () => { S.settings.defaultBibleTheme = t.id; save('settings'); renderThemeEditor(el); fillList(); };
  $('#th-dup').onclick = () => newTheme(t);
  $('#th-del').onclick = async () => {
    if (S.themes.length < 2) return toast('Keep at least one theme.');
    if (!(await confirmBox(`Delete the theme “${t.name}”?`))) return;
    S.themes = S.themes.filter((x) => x !== t);
    if (S.settings.defaultSongTheme === t.id) S.settings.defaultSongTheme = S.themes[0].id;
    if (S.settings.defaultBibleTheme === t.id) S.settings.defaultBibleTheme = S.themes[0].id;
    UI.sel.themes = null;
    save('themes'); save('settings');
    fillList(); renderThemeEditor(el); updatePreview();
  };
  const browse = $('#th-file', el);
  if (browse) browse.onclick = async () => {
    const isVid = t.bg?.type === 'video';
    const files = await api.invoke('dialog:open', { properties: ['openFile'], filters: [{ name: isVid ? 'Videos' : 'Pictures', extensions: isVid ? VID_EXT : IMG_EXT }] });
    if (!files.length) return;
    addMediaFiles(files, true);
    t.bg = { ...t.bg, path: files[0] };
    save('themes');
    renderThemeEditor(el);
    updatePreview();
  };
}

// ---------------------------------------------------------------------------
// Songs: editor with paste-and-tidy
function openSongEditor(song, pasted = null) {
  const isNew = !song;
  const draft = song ? { ...song } : { id: uid('s-'), title: '', author: '', copyright: '', ccli: '', lyrics: '', themeId: null };
  let guessedTitle = false;
  if (pasted) {
    const { text, meta } = cleanPasted(pasted);
    // A short first line followed by a blank line is usually the song title.
    const lines = text.split('\n');
    if (!draft.title && lines.length > 2 && lines[0].length < 60 && lines[1] === '' && !/^(verse|chorus|bridge)/i.test(lines[0])) {
      draft.title = lines[0].replace(/\s*lyrics\s*$/i, '');
      lines.splice(0, 2);
      guessedTitle = true;
    }
    draft.lyrics = sectionsToText(parseSections(lines.join('\n')));
    if (meta.ccli) draft.ccli = meta.ccli;
    if (meta.copyright) draft.copyright = meta.copyright;
    if (!draft.title) { draft.title = firstLine(draft.lyrics); guessedTitle = true; }
  }
  const m = modal(`
    <header><h2>${isNew ? 'New song' : 'Edit song'}</h2><span class="muted small">Ctrl+S saves · Esc closes</span></header>
    <div class="body">
      <div class="grid4">
        <label class="field" style="grid-column:span 2"><span>Title</span><input class="input" id="se-title" value="${esc(draft.title)}"></label>
        <label class="field"><span>Author</span><input class="input" id="se-author" value="${esc(draft.author || '')}"></label>
        <label class="field"><span>CCLI song number</span><input class="input" id="se-ccli" value="${esc(draft.ccli || '')}"></label>
        <label class="field" style="grid-column:span 2"><span>Copyright</span><input class="input" id="se-copy" value="${esc(draft.copyright || '')}"></label>
        <label class="field"><span>Slide theme</span><select class="input" id="se-theme"><option value="">Default for songs</option>${S.themes.map((t) => `<option value="${t.id}" ${draft.themeId === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
        <label class="field"><span>Lines per slide</span><select class="input" id="se-lines">${[2, 3, 4, 5, 6, 8, 0].map((n) => `<option value="${n}" ${S.settings.linesPerSlide === n ? 'selected' : ''}>${n || 'No limit'}</option>`).join('')}</select></label>
      </div>
      <div class="song-edit">
        <div style="display:flex;flex-direction:column;gap:8px">
          <div class="label-btns"><span class="muted small">Insert:</span>${['Verse', 'Chorus', 'Pre-Chorus', 'Bridge', 'Tag'].map((l) => `<button class="btn sm" data-ins="${l}">${l}</button>`).join('')}<span class="grow" style="flex:1"></span><button class="btn sm primary" id="se-tidy" title="Remove chords and website clutter, label sections">Tidy up</button></div>
          <label class="sr-only" for="se-lyrics">Lyrics</label>
          <textarea class="input" id="se-lyrics" placeholder="Paste lyrics here. A blank line starts a new slide. Lines like “Verse 2”, “[Chorus]” or “Bridge:” name a section.">${esc(draft.lyrics)}</textarea>
          <span class="muted small">Tip: paste lyrics straight from a website. Chord lines and website clutter are removed when you press Tidy up (it runs by itself when you paste into an empty box).</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;min-height:0"><b class="small muted" id="se-count">Slides</b><div class="song-preview" id="se-preview"></div></div>
      </div>
    </div>
    <footer>${guessedTitle ? '<span class="muted small">Title was guessed from the first line — check it.</span>' : ''}<span class="grow"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="se-save">Save song</button>${isNew ? '<button class="btn primary" id="se-save-add">Save and add to plan</button>' : ''}</footer>`);
  const ta = $('#se-lyrics', m.el);
  const preview = () => {
    const lines = +$('#se-lines', m.el).value;
    const slides = sectionsToSlides(parseSections(ta.value), lines);
    $('#se-count', m.el).textContent = `${slides.length} slides`;
    $('#se-preview', m.el).innerHTML = slides.map((s) => `<div class="sp"><b>${esc(s.label.toUpperCase())}</b><div>${esc(s.text)}</div></div>`).join('') || '<div class="muted">Slides appear here as you type or paste.</div>';
  };
  const tidy = () => {
    const { text, meta } = cleanPasted(ta.value);
    ta.value = sectionsToText(parseSections(text));
    if (meta.ccli && !$('#se-ccli', m.el).value) $('#se-ccli', m.el).value = meta.ccli;
    if (meta.copyright && !$('#se-copy', m.el).value) $('#se-copy', m.el).value = meta.copyright;
    preview();
  };
  ta.addEventListener('input', preview);
  ta.addEventListener('paste', () => { if (!ta.value.trim()) setTimeout(() => { tidy(); if (!$('#se-title', m.el).value) $('#se-title', m.el).value = firstLine(ta.value); }, 0); });
  $('#se-lines', m.el).onchange = preview;
  $('#se-tidy', m.el).onclick = tidy;
  $$('[data-ins]', m.el).forEach((b) => (b.onclick = () => {
    const label = b.dataset.ins === 'Verse' ? 'Verse ' + (parseSections(ta.value).filter((s) => /^Verse/.test(s.label)).length + 1) : b.dataset.ins;
    const pos = ta.selectionStart;
    const before = ta.value.slice(0, pos);
    const insert = (before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '') + label + '\n';
    ta.setRangeText(insert, pos, ta.selectionEnd, 'end');
    ta.focus();
    preview();
  }));
  const doSave = (andAdd) => {
    const title = $('#se-title', m.el).value.trim() || firstLine(ta.value) || 'Untitled song';
    Object.assign(draft, {
      title, author: $('#se-author', m.el).value.trim(), ccli: $('#se-ccli', m.el).value.trim(), copyright: $('#se-copy', m.el).value.trim(),
      themeId: $('#se-theme', m.el).value || null, lyrics: ta.value.trim(), updatedAt: Date.now()
    });
    const lines = +$('#se-lines', m.el).value;
    if (lines !== S.settings.linesPerSlide) { S.settings.linesPerSlide = lines; save('settings'); }
    if (isNew) { draft.createdAt = Date.now(); S.songs.push(draft); } else { const i = S.songs.findIndex((s) => s.id === draft.id); S.songs[i] = draft; }
    save('songs');
    m.close();
    UI.sel.songs = draft.id;
    if (UI.tab !== 'songs') switchTab('songs', false); else fillList();
    const item = buildItem({ type: 'song', songId: draft.id });
    openItem(item);
    if (UI.live?.item.key === item.key) { UI.live.item = { ...item, slides: item.slides.map((s) => ({ ...s })) }; UI.live.index = Math.min(UI.live.index, item.slides.length - 1); pushOutput(); updateLive(); }
    if (andAdd) addToPlan({ type: 'song', songId: draft.id });
    toast('Saved “' + title + '”', false, 1500);
  };
  $('#se-save', m.el).onclick = () => doSave(false);
  const sa = $('#se-save-add', m.el);
  if (sa) sa.onclick = () => doSave(true);
  m.el.addEventListener('keydown', (e) => { if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); doSave(false); } });
  preview();
  (draft.title ? ta : $('#se-title', m.el)).focus();
}

// ---------------------------------------------------------------------------
// Media
async function importMediaDialog() {
  const files = await api.invoke('dialog:open', {
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Pictures, videos and music', extensions: [...IMG_EXT, ...VID_EXT, ...AUD_EXT] }, { name: 'All files', extensions: ['*'] }]
  });
  if (files.length) addMediaFiles(files);
}

function mediaType(p) {
  const e = extOf(p);
  if (IMG_EXT.includes(e)) return 'image';
  if (VID_EXT.includes(e)) return 'video';
  if (AUD_EXT.includes(e)) return 'audio';
  return null;
}

function addMediaFiles(files, quiet = false) {
  let added = 0;
  let firstId = null;
  for (const p of files) {
    const type = mediaType(p);
    if (!type) continue;
    const existing = S.media.find((m) => m.path === p);
    if (existing) { firstId = firstId || existing.id; continue; }
    const m = { id: uid('m-'), name: stripExt(baseName(p)), file: baseName(p), path: p, type, addedAt: Date.now() };
    S.media.unshift(m);
    firstId = firstId || m.id;
    added++;
  }
  save('media');
  if (!quiet) {
    toast(added ? `Added ${added} file${added > 1 ? 's' : ''} to Media` : 'Those files are already in Media', false, 2000);
    UI.sel.media = firstId;
    if (UI.tab !== 'media') switchTab('media', false); else fillList();
    if (firstId) openItem(buildItem({ type: 'media', mediaId: firstId }));
  }
}

async function checkMissingMedia() {
  if (!S.media.length) return;
  const exists = await api.invoke('file:exists', S.media.map((m) => m.path));
  UI.missing = new Set(S.media.filter((m, i) => !exists[i]).map((m) => m.id));
  if (UI.missing.size) toast(`${UI.missing.size} media file(s) could not be found (moved or deleted). They are marked with ⚠ in Media.`, true, 6000);
  if (UI.tab === 'media') fillList();
}

// ---------------------------------------------------------------------------
// Presentations (PowerPoint, PDF, pasted slides)
async function importPresentationDialog() {
  const files = await api.invoke('dialog:open', {
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Slides', extensions: PRES_EXT }, { name: 'Pictures as slides', extensions: IMG_EXT }]
  });
  for (const f of files) await importPresentation(f);
}

let pdfjs = null;
async function rasterizePdf(path, dir, label) {
  if (!pdfjs) {
    pdfjs = await import('./vendor/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;
  }
  const bytes = await api.invoke('file:readBytes', path);
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  const out = [];
  for (let i = 1; i <= doc.numPages; i++) {
    busy(`${label}: slide ${i} of ${doc.numPages}…`);
    const page = await doc.getPage(i);
    const vp0 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: 1920 / vp0.width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, canvas, viewport: vp }).promise;
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let text = '';
    try { text = (await page.getTextContent()).items.map((x) => x.str).join(' ').replace(/\s+/g, ' ').trim(); } catch {}
    out.push({ image: await api.invoke('presentation:saveSlide', dir, i, buf), text });
  }
  return out;
}

async function importPresentation(file) {
  const ext = extOf(file);
  const name = stripExt(baseName(file));
  let rec = null;
  try {
    if (ext === 'pdf') {
      busy(`Importing ${name}…`);
      const { id, dir } = await api.invoke('presentation:newDir');
      const slides = await rasterizePdf(file, dir, name);
      rec = { id, name, dir, source: file, method: 'pdf', slides };
    } else if (IMG_EXT.includes(ext)) {
      return addPicturesAsSlides([file]);
    } else if (PRES_EXT.includes(ext)) {
      busy(`Opening ${name}… (this can take a moment for big files)`);
      const r = await api.invoke('presentation:convert', file);
      const texts = r.texts || [];
      if (r.method === 'powerpoint') {
        rec = { id: r.id, name, dir: r.dir, source: file, method: 'powerpoint', slides: r.slides.map((p, i) => ({ image: p, text: texts[i] || '' })) };
      } else if (r.method === 'libreoffice') {
        const slides = await rasterizePdf(r.pdf, r.dir, name);
        slides.forEach((s, i) => { if (texts[i]) s.text = texts[i]; });
        rec = { id: r.id, name, dir: r.dir, source: file, method: 'libreoffice', slides };
      } else if (r.method === 'text') {
        rec = { id: r.id, name, dir: r.dir, source: file, method: 'text', slides: texts.map((t) => ({ text: t })) };
        toast('Microsoft PowerPoint or LibreOffice was not found, so only the slide text was imported. Install either one for exact-looking slides — or copy slides in PowerPoint and press Ctrl+V here.', true, 9000);
      } else {
        toast(`Could not open ${baseName(file)}. Install Microsoft PowerPoint or LibreOffice (free), or save it as PDF and import that.`, true, 8000);
        return;
      }
    } else {
      toast(`${baseName(file)} is not a slide file Logos understands.`, true);
      return;
    }
  } catch (e) {
    console.error(e);
    toast('Import failed: ' + e.message, true, 7000);
    return;
  } finally {
    busy(null);
  }
  S.presentations.unshift(rec);
  save('presentations');
  UI.sel.presentations = rec.id;
  if (UI.tab !== 'presentations') switchTab('presentations', false); else fillList();
  openItem(buildItem({ type: 'presentation', presentationId: rec.id }));
  toast(`Imported ${rec.slides.length} slides from ${name}`, false, 2500);
}

async function addPicturesAsSlides(files) {
  const { id, dir } = await api.invoke('presentation:newDir');
  const rec = { id, name: 'Pictures ' + new Date().toLocaleString(), dir, method: 'images', slides: files.map((f) => ({ image: f, text: stripExt(baseName(f)) })) };
  S.presentations.unshift(rec);
  save('presentations');
  UI.sel.presentations = rec.id;
  if (UI.tab !== 'presentations') switchTab('presentations', false); else fillList();
  openItem(buildItem({ type: 'presentation', presentationId: rec.id }));
}

// Pasted picture (e.g. a slide copied in PowerPoint) → added to a "Pasted slides" deck.
async function addPastedImage(png) {
  let p = UI.open?.type === 'presentation' ? presById(UI.open.ref.presentationId) : null;
  if (!p || p.method !== 'pasted') {
    const { id, dir } = await api.invoke('presentation:newDir');
    p = { id, name: 'Pasted slides ' + new Date().toLocaleString(), dir, method: 'pasted', slides: [] };
    S.presentations.unshift(p);
  }
  const file = await api.invoke('presentation:saveSlide', p.dir, Date.now(), png);
  p.slides.push({ image: file, text: '' });
  save('presentations');
  UI.sel.presentations = p.id;
  if (UI.tab !== 'presentations') switchTab('presentations', false); else fillList();
  openItem(buildItem({ type: 'presentation', presentationId: p.id }), p.slides.length - 1);
  toast(`Pasted slide ${p.slides.length} into “${p.name}”. Keep copying and pasting to add more.`, false, 2500);
}

async function pasteFromClipboard() {
  const c = await api.invoke('clipboard:read');
  if (c.files && c.files.length) return importFiles(c.files);
  if (c.image) return addPastedImage(c.image);
  if (c.text && c.text.trim().split('\n').length > 1) return openSongEditor(null, c.text);
  if (c.text && parseReference(c.text)?.chapter) { switchTab('bible', false); UI.q.bible = c.text.trim(); renderList(); return; }
  toast('Nothing to paste. Copy slides, a picture, a file, or song lyrics first.');
}

// ---------------------------------------------------------------------------
// Files dropped or pasted
async function importFiles(files) {
  const media = [];
  for (const f of files) {
    const e = extOf(f);
    if (PRES_EXT.includes(e)) await importPresentation(f);
    else if (mediaType(f)) media.push(f);
    else if (e === 'txt') openSongEditor(null, await api.invoke('file:readText', f));
    else if (e === 'xml' || e === 'json') await importBibleFile(f);
    else toast(`${baseName(f)}: this kind of file can't be imported.`, true);
  }
  if (media.length) addMediaFiles(media);
}

// ---------------------------------------------------------------------------
// Bibles
async function loadBibles() {
  S.bibles = await api.invoke('bible:list');
  const want = S.bibles.find((b) => b.id === S.settings.bibleId) || S.bibles[0];
  if (want) await selectBible(want.id, true);
}

async function selectBible(id, silent = false) {
  const meta = S.bibles.find((b) => b.id === id);
  if (!meta) return;
  if (!silent) busy('Loading ' + meta.name + '…');
  try {
    const bible = JSON.parse(await api.invoke('bible:load', meta.file));
    UI.bible = bible;
    UI.bibleIndex = buildIndex(bible);
    S.settings.bibleId = id;
    save('settings');
  } finally {
    busy(null);
  }
  if (!silent) {
    lastAutoRef = '';
    if (UI.tab === 'bible') fillList();
    if (UI.open?.type === 'bible') openItem(buildItem(UI.open.ref), UI.previewIdx);
    renderPlan();
  }
}

async function importBibleFile(file) {
  try {
    busy('Reading Bible…');
    const text = await api.invoke('file:readText', file);
    let bible;
    const fallbackId = stripExt(baseName(file)).toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'BIBLE';
    if (/^\s*</.test(text)) {
      const doc = new DOMParser().parseFromString(text, 'application/xml');
      const root = doc.querySelector('XMLBIBLE');
      if (!root) throw new Error('Only Zefania XML Bibles are supported for XML files.');
      const books = BOOKS.map((name) => ({ name, chapters: [] }));
      for (const b of root.querySelectorAll('BIBLEBOOK')) {
        const n = parseInt(b.getAttribute('bnumber'), 10);
        if (!(n >= 1 && n <= 66)) continue;
        const chapters = [];
        for (const c of b.querySelectorAll('CHAPTER')) {
          const ci = parseInt(c.getAttribute('cnumber'), 10) - 1;
          const verses = [];
          for (const v of c.querySelectorAll('VERS')) verses[parseInt(v.getAttribute('vnumber'), 10) - 1] = v.textContent.replace(/\s+/g, ' ').trim();
          chapters[ci] = Array.from(verses, (x) => x || '');
        }
        books[n - 1] = { name: b.getAttribute('bname') || BOOKS[n - 1], chapters: Array.from(chapters, (x) => x || []) };
      }
      bible = { id: fallbackId, name: root.getAttribute('biblename') || fallbackId, books };
    } else {
      const j = JSON.parse(text.replace(/^﻿/, ''));
      if (Array.isArray(j)) bible = { id: fallbackId, name: fallbackId, books: j.map((b, i) => ({ name: b.name || BOOKS[i], chapters: b.chapters })) };
      else if (j.books) bible = { id: j.id || fallbackId, name: j.name || fallbackId, books: j.books };
      else throw new Error('Unknown Bible format.');
    }
    busy(null);
    const id = await promptBox('Short name for this translation', bible.id, 'Abbreviation (e.g. NIV, YOR, IGBO)');
    if (!id) return;
    const name = await promptBox('Full name of this translation', bible.name, 'Name');
    bible.id = id.toUpperCase();
    bible.name = name || bible.id;
    await api.invoke('bible:saveImported', bible);
    S.bibles = await api.invoke('bible:list');
    await selectBible(bible.id);
    if (UI.tab === 'bible') renderList();
    toast(`Added ${bible.name}. Only add Bibles you are allowed to use.`, false, 4000);
  } catch (e) {
    toast('Could not import Bible: ' + e.message, true, 7000);
  } finally {
    busy(null);
  }
}

// ---------------------------------------------------------------------------
// Search everything (Ctrl+K)
function openPalette(initial = '') {
  if ($('.palette')) { $('.palette input').focus(); return; }
  const m = modal(`
    <label class="search">${ICON.search}<span class="sr-only">Search everything</span><input id="pal-q" type="search" placeholder="Search songs, lyrics, Bible (reference or words), files, slides, themes…" value="${esc(initial)}" autocomplete="off" spellcheck="false"></label>
    <div class="results" id="pal-res"></div>
    <div class="foot"><span><kbd>↑</kbd><kbd>↓</kbd> choose</span><span><kbd>Enter</kbd> preview</span><span><kbd>Shift</kbd>+<kbd>Enter</kbd> show live</span><span><kbd>Ctrl</kbd>+<kbd>Enter</kbd> add to plan</span><span><kbd>Esc</kbd> close</span></div>`, { cls: 'palette' });
  const inp = $('#pal-q', m.el);
  let hits = [];
  let cur = 0;
  const run = () => {
    const qs = inp.value;
    const query = parseQuery(qs);
    hits = [];
    if (!query.empty) {
      const ref = parseReference(qs);
      if (ref && ref.chapter && UI.bible) {
        const r = clampReference(UI.bible, ref);
        if (r) {
          const src = bibleSrc(r);
          const text = UI.bible.books[r.book].chapters[r.chapter - 1][(r.vStart || 1) - 1];
          hits.push({ group: 'Bible reference', title: formatReference(UI.bible, r.book, r.chapter, r.vStart, r.vEnd) + ` (${UI.bible.id})`, sub: esc(text), src, tab: 'bible' });
        }
      }
      for (const { item: s } of searchList(S.songs, query, songFields, 8)) hits.push({ group: 'Songs', title: highlight(s.title, query), sub: snippet(s.lyrics, query, 50), src: { type: 'song', songId: s.id }, tab: 'songs', sel: s.id, html: true });
      if (UI.bibleIndex && query.include.join('').length >= 2) {
        const { total, results } = searchVerses(UI.bibleIndex, query, { limit: 12 });
        for (const v of results) hits.push({ group: `Bible verses (${total.toLocaleString()})`, title: esc(formatReference(UI.bible, v.b, v.c, v.v)), sub: highlight(v.text, query), src: bibleSrc({ book: v.b, chapter: v.c, vStart: v.v, vEnd: v.v }), verse: v, tab: 'bible', html: true });
      }
      for (const { item: x } of searchList(S.media, query, (x) => [{ text: x.name, weight: 1 }], 6)) hits.push({ group: 'Media', title: highlight(x.name, query), sub: esc(x.type + ' · ' + x.file), src: { type: 'media', mediaId: x.id }, tab: 'media', sel: x.id, html: true });
      for (const { item: p } of searchList(S.presentations, query, presFields, 6)) hits.push({ group: 'Slides', title: highlight(p.name, query), sub: snippet(p.slides.map((s) => s.text || '').join(' / '), query, 40) || esc(p.slides.length + ' slides'), src: { type: 'presentation', presentationId: p.id }, tab: 'presentations', sel: p.id, html: true });
      for (const { item: t } of searchList(S.themes, query, (t) => [{ text: t.name, weight: 1 }], 5)) hits.push({ group: 'Themes', title: highlight(t.name, query), sub: esc(t.font), theme: t.id, tab: 'themes', html: true });
      const plan = currentPlan();
      plan.items.forEach((pi, i) => {
        const inf = planItemInfo(pi);
        if (parseQuery(qs).include.every((t) => normalize(inf.title).includes(t))) hits.push({ group: 'In this plan', title: highlight(inf.title, query), sub: esc('Item ' + (i + 1) + ' of ' + plan.name), planIndex: i, html: true });
      });
    }
    cur = 0;
    let lastGroup = '';
    $('#pal-res', m.el).innerHTML = hits.length ? hits.map((h, i) => {
      const g = h.group !== lastGroup ? `<div class="group">${esc(h.group)}</div>` : '';
      lastGroup = h.group;
      return g + `<div class="hit ${i === cur ? 'on' : ''}" data-i="${i}"><div class="main"><div class="t">${h.html ? h.title : esc(h.title)}</div><div class="s">${h.sub || ''}</div></div></div>`;
    }).join('') : `<div class="empty">${query.empty ? 'Start typing. Partial words work: <b>elo</b> finds Elohim, Eloi and belong. Use quotes for exact phrases, and -word to leave words out.' : 'Nothing found.'}</div>`;
  };
  const choose = (i, how) => {
    const h = hits[i];
    if (!h) return;
    m.close();
    if (h.planIndex != null) {
      const plan = currentPlan();
      UI.planSel = plan.items[h.planIndex].id;
      const item = buildItem(plan.items[h.planIndex], h.planIndex);
      openItem(item, 0);
      renderPlan();
      if (how === 'live') setLive(item, 0);
      return;
    }
    if (h.theme) { UI.sel.themes = h.theme; switchTab('themes', false); return; }
    if (how === 'add') {
      const { id, wholeChapter, picked, ...src } = h.src;
      addToPlan(src.type === 'bible' && !picked ? { ...src, wholeChapter: true } : src);
      return;
    }
    if (h.tab && UI.tab !== h.tab) { UI.tab = h.tab; renderTabs(); renderList(); }
    if (h.sel) UI.sel[h.tab] = h.sel;
    let item;
    if (h.verse) item = bibleOpenVerse(h.verse.b, h.verse.c, h.verse.v);
    else { item = buildItem(h.src); openItem(item); }
    fillList();
    if (how === 'live') setLive(UI.open, UI.previewIdx);
  };
  inp.oninput = run;
  inp.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!hits.length) return;
      cur = clamp(cur + (e.key === 'ArrowDown' ? 1 : -1), 0, hits.length - 1);
      $$('.hit', m.el).forEach((x) => x.classList.toggle('on', +x.dataset.i === cur));
      $(`.hit[data-i="${cur}"]`, m.el)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(cur, e.ctrlKey ? 'add' : e.shiftKey ? 'live' : 'open');
    }
  };
  $('#pal-res', m.el).onclick = (e) => { const h = e.target.closest('.hit'); if (h) choose(+h.dataset.i, e.shiftKey ? 'live' : 'open'); };
  $('#pal-res', m.el).ondblclick = (e) => { const h = e.target.closest('.hit'); if (h) choose(+h.dataset.i, 'live'); };
  run();
  inp.focus();
  inp.select();
}

// ---------------------------------------------------------------------------
// Settings
async function openSettings() {
  const st = S.settings;
  const b = st.branding || {};
  const d = S.displays || (await api.invoke('displays:get'));
  const m = modal(`
    <header><h2>Settings</h2><span class="muted small">Logos ${esc(S.info.version || '')}${S.info.portable ? ' · portable' : ''}</span><button class="btn" data-close>Done</button></header>
    <div class="body">
      <div class="settings-section"><h3>Church</h3>
        <div class="grid2">
          <label class="field"><span>Church name</span><input class="input" id="st-name" value="${esc(b.churchName || '')}"></label>
          <label class="field"><span>Welcome line (logo screen)</span><input class="input" id="st-welcome" value="${esc(b.welcomeLine || '')}"></label>
        </div>
        <div class="logo-pick"><div class="box">${b.logoPath ? `<img src="${fileUrl(b.logoPath)}" alt="Church logo">` : 'No logo yet'}</div>
          <div style="display:flex;flex-direction:column;gap:8px"><span style="display:flex;gap:6px"><button class="btn" id="st-logo">Choose logo…</button>${b.logoPath ? '<button class="btn danger" id="st-logo-rm">Remove</button>' : ''}</span>
          <span class="muted small">PNG with a transparent background looks best.</span></div></div>
        <div class="grid2">
          <label class="check"><input type="checkbox" id="st-logo-slides" ${b.showLogoOnSlides ? 'checked' : ''}>Show a small logo on song and Bible slides</label>
          <label class="field"><span>Logo corner</span><select class="input" id="st-corner">${['top-right', 'top-left', 'bottom-right', 'bottom-left'].map((c) => `<option value="${c}" ${b.logoCorner === c ? 'selected' : ''}>${c.replace('-', ' ')}</option>`).join('')}</select></label>
        </div>
      </div>
      <div class="settings-section"><h3>Projector</h3>
        <label class="field"><span>Show the output on</span><select class="input" id="st-display">
          <option value="">Automatic — the second screen</option>
          ${d.displays.map((x) => `<option value="${x.id}" ${String(st.outputDisplayId) === x.id ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}
          <option value="window" ${st.outputDisplayId === 'window' ? 'selected' : ''}>A normal window (for testing without a projector)</option></select></label>
        <span class="muted small">${d.projectorConnected ? 'Projector found. The output fills that screen.' : 'Only one screen found. The output opens in a small test window until a projector is connected — Logos moves it automatically when you plug one in.'}</span>
      </div>
      <div class="settings-section"><h3>Slides</h3>
        <div class="grid4">
          <label class="field"><span>Song lines per slide</span><select class="input" id="st-lines">${[2, 3, 4, 5, 6, 8, 0].map((n) => `<option value="${n}" ${st.linesPerSlide === n ? 'selected' : ''}>${n || 'No limit'}</option>`).join('')}</select></label>
          <label class="field"><span>Bible verses per slide</span><select class="input" id="st-verses">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${st.versesPerSlide === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label class="field"><span>Countdown default (minutes)</span><input class="input" type="number" min="1" max="180" id="st-cd" value="${st.defaultCountdownMinutes || 5}"></label>
          <label class="check"><input type="checkbox" id="st-ref" ${st.showReference !== false ? 'checked' : ''}>Show Bible reference</label>
        </div>
        <label class="check"><input type="checkbox" id="st-adv" ${st.advanceToNextItem ? 'checked' : ''}>At the end of an item, → moves on to the next item in the plan</label>
      </div>
      <div class="settings-section"><h3>Bibles</h3>
        <div style="display:flex;flex-direction:column;gap:6px">${S.bibles.map((x) => `<div style="display:flex;align-items:center;gap:10px"><b style="width:70px">${esc(x.id)}</b><span style="flex:1">${esc(x.name)}${x.builtin ? ' <span class="muted small">(built in, public domain)</span>' : ''}</span>${x.builtin ? '' : `<button class="btn sm danger" data-rmbible="${esc(x.file)}">Remove</button>`}</div>`).join('')}</div>
        <span style="display:flex;gap:8px;align-items:center"><button class="btn" id="st-addbible">Add a Bible…</button><span class="muted small">Zefania XML or Logos JSON files. Only add translations you are licensed to use.</span></span>
      </div>
      <div class="settings-section"><h3>Appearance</h3>
        <label class="field"><span>Theme</span><select class="input" id="st-ui">${UI_CHOICES.map(([v, n]) => `<option value="${v}" ${st.uiTheme?.preset === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      </div>
      <div class="settings-section"><h3>Keyboard</h3>
        <div class="keys">
          <span><kbd>→</kbd> <kbd>↓</kbd> <kbd>Space</kbd> <kbd>PgDn</kbd></span><span>Next slide (then the next plan item). Works with presentation clickers.</span>
          <span><kbd>←</kbd> <kbd>↑</kbd> <kbd>PgUp</kbd></span><span>Previous slide</span>
          <span><kbd>Enter</kbd></span><span>Show the preview slide live</span>
          <span><kbd>1</kbd>…<kbd>9</kbd></span><span>Jump to slide or verse number (type 16 for verse 16)</span>
          <span><kbd>Home</kbd> <kbd>End</kbd></span><span>First / last slide</span>
          <span><kbd>B</kbd> <kbd>C</kbd> <kbd>L</kbd></span><span>Black screen · clear text · logo screen (press again to return)</span>
          <span><kbd>Esc</kbd></span><span>Back to normal from black / clear / logo</span>
          <span><kbd>K</kbd> or <kbd>Space</kbd> on a video</span><span>Play / pause. <kbd>Shift</kbd>+<kbd>←</kbd>/<kbd>→</kbd> jumps 10 seconds</span>
          <span><kbd>Ctrl</kbd>+<kbd>K</kbd> or <kbd>Ctrl</kbd>+<kbd>F</kbd></span><span>Search everything</span>
          <span><kbd>/</kbd></span><span>Search in the current library tab</span>
          <span><kbd>Ctrl</kbd>+<kbd>1</kbd>…<kbd>5</kbd></span><span>Songs · Bible · Media · Slides · Themes</span>
          <span><kbd>Ctrl</kbd>+<kbd>V</kbd></span><span>Paste lyrics (new song), a copied slide/picture, or copied files</span>
          <span><kbd>Ctrl</kbd>+<kbd>N</kbd></span><span>New song</span>
          <span><kbd>Ctrl</kbd>+<kbd>Enter</kbd></span><span>Add the selected thing to the plan</span>
          <span><kbd>F2</kbd></span><span>Settings</span>
        </div>
      </div>
      <div class="settings-section"><h3>Data</h3>
        <span class="muted small">Your songs, plans and settings are saved in: ${esc(S.info.dataDir || '')}. A backup copy is made each day (last 14 days kept).</span>
        <span><button class="btn" id="st-data">Open data folder</button></span>
      </div>
    </div>`, { onClose: () => { renderTopbar(); renderPlan(); updatePreview(); updateLive(); pushOutput(); } });
  const el = m.el;
  const setB = (k, v) => { S.settings.branding = { ...S.settings.branding, [k]: v }; save('settings'); };
  $('#st-name', el).oninput = (e) => setB('churchName', e.target.value);
  $('#st-welcome', el).oninput = (e) => setB('welcomeLine', e.target.value);
  $('#st-logo-slides', el).onchange = (e) => setB('showLogoOnSlides', e.target.checked);
  $('#st-corner', el).onchange = (e) => setB('logoCorner', e.target.value);
  $('#st-logo', el).onclick = async () => {
    const f = await api.invoke('dialog:open', { properties: ['openFile'], filters: [{ name: 'Pictures', extensions: IMG_EXT }] });
    if (!f.length) return;
    setB('logoPath', await api.invoke('branding:setLogo', f[0]));
    m.close();
    openSettings();
  };
  const rm = $('#st-logo-rm', el);
  if (rm) rm.onclick = () => { setB('logoPath', null); m.close(); openSettings(); };
  $('#st-display', el).onchange = async (e) => { S.settings.outputDisplayId = e.target.value || null; S.displays = await api.invoke('displays:setOutput', S.settings.outputDisplayId); pushOutput(); };
  $('#st-lines', el).onchange = (e) => { S.settings.linesPerSlide = +e.target.value; save('settings'); refreshOpen(); };
  $('#st-verses', el).onchange = (e) => { S.settings.versesPerSlide = +e.target.value; save('settings'); refreshOpen(); };
  $('#st-cd', el).onchange = (e) => { S.settings.defaultCountdownMinutes = clamp(+e.target.value || 5, 1, 180); save('settings'); };
  $('#st-ref', el).onchange = (e) => { S.settings.showReference = e.target.checked; save('settings'); refreshOpen(); };
  $('#st-adv', el).onchange = (e) => { S.settings.advanceToNextItem = e.target.checked; save('settings'); };
  $('#st-ui', el).onchange = (e) => { if (e.target.value === 'custom') { m.close(); openCustomTheme(); return; } S.settings.uiTheme = { ...S.settings.uiTheme, preset: e.target.value }; applyUiTheme(S.settings.uiTheme); save('settings'); };
  $('#st-addbible', el).onclick = async () => {
    const f = await api.invoke('dialog:open', { properties: ['openFile'], filters: [{ name: 'Bible files', extensions: ['xml', 'json'] }] });
    if (f.length) { m.close(); await importBibleFile(f[0]); }
  };
  $$('[data-rmbible]', el).forEach((btn) => (btn.onclick = async () => {
    if (!(await confirmBox('Remove this Bible translation?'))) return;
    await api.invoke('bible:delete', btn.dataset.rmbible);
    S.bibles = await api.invoke('bible:list');
    if (!S.bibles.find((x) => x.id === S.settings.bibleId)) await selectBible(S.bibles[0].id);
    m.close();
    openSettings();
  }));
  $('#st-data', el).onclick = () => api.invoke('shell:openPath', S.info.dataDir);
}

function refreshOpen() {
  if (UI.open) openItem(buildItem(UI.open.ref, UI.open.planIndex), UI.previewIdx);
}

// ---------------------------------------------------------------------------
// Keyboard: the whole show can run without a mouse.
function isTyping(e) {
  const t = e.target;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}

function handleKey(e) {
  const k = e.key;
  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && (k.toLowerCase() === 'k' || k.toLowerCase() === 'f')) { e.preventDefault?.(); if (!modalOpen() || $('.palette')) openPalette(); return; }
  if (k === 'F2') { e.preventDefault?.(); if (!modalOpen()) openSettings(); return; }
  if (modalOpen()) return;
  if (ctrl && /^[1-5]$/.test(k)) { e.preventDefault?.(); switchTab(TABS[+k - 1][0]); return; }
  if (ctrl && k.toLowerCase() === 'n') { e.preventDefault?.(); openSongEditor(null); return; }
  if (isTyping(e)) return;
  if (ctrl && k.toLowerCase() === 'v') { e.preventDefault?.(); pasteFromClipboard(); return; }
  if (ctrl && k === 'Enter') { const src = planSourceOf(UI.open); if (src) addToPlan(src); return; }
  if (ctrl || e.altKey) return;
  const media = liveIsMedia();
  switch (k) {
    case 'ArrowRight': case 'ArrowDown': case 'PageDown':
      e.preventDefault?.();
      if (media && e.shiftKey) mediaCommand({ action: 'seek', by: 10 }); else next();
      return;
    case 'ArrowLeft': case 'ArrowUp': case 'PageUp':
      e.preventDefault?.();
      if (media && e.shiftKey) mediaCommand({ action: 'seek', by: -10 }); else prev();
      return;
    case ' ': case 'Spacebar':
      e.preventDefault?.();
      if (media) mediaCommand({ action: 'toggle' }); else next();
      return;
    case 'Enter':
      e.preventDefault?.();
      if (UI.digits) return flushDigits();
      goLiveFromPreview();
      return;
    case 'Home': if (UI.live) setLive(UI.live.item, 0); return;
    case 'End': if (UI.live) setLive(UI.live.item, UI.live.item.slides.length - 1); return;
    case 'Escape': if (UI.mode !== 'normal') setMode(UI.mode); return;
    case '/': e.preventDefault?.(); $('#lib-q')?.focus(); return;
  }
  const lower = k.toLowerCase();
  if (lower === 'b') return setMode('black');
  if (lower === 'c') return setMode('clear');
  if (lower === 'l') return setMode('logo');
  if (lower === 'k' && media) return mediaCommand({ action: 'toggle' });
  if (/^[0-9]$/.test(k)) {
    UI.digits += k;
    clearTimeout(UI.digitTimer);
    UI.digitTimer = setTimeout(flushDigits, 700);
    toast('Go to ' + UI.digits + '…', false, 700);
  }
}

// Typed number: jump to that verse (Bible) or slide number.
function flushDigits() {
  clearTimeout(UI.digitTimer);
  const n = parseInt(UI.digits, 10);
  UI.digits = '';
  const target = UI.live?.item || UI.open;
  if (!target || !n) return;
  let idx = n - 1;
  if (target.type === 'bible') {
    const j = target.slides.findIndex((s) => s.verse <= n && s.verseEnd >= n);
    if (j >= 0) idx = j;
  }
  if (idx >= 0 && idx < target.slides.length) setLive(target, idx);
}

// ---------------------------------------------------------------------------
// Drag & drop and paste
function bindDropAndPaste() {
  let depth = 0;
  const hint = $('#drop-hint');
  window.addEventListener('dragenter', (e) => { if (e.dataTransfer?.types?.includes('Files')) { depth++; hint.hidden = false; } });
  window.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) hint.hidden = true; });
  window.addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); });
  window.addEventListener('drop', (e) => {
    depth = 0;
    hint.hidden = true;
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    const files = [...e.dataTransfer.files].map((f) => api.pathForFile(f)).filter(Boolean);
    importFiles(files);
  });
}

// ---------------------------------------------------------------------------
// Start
function renderAll() {
  renderTopbar();
  renderPlan();
  renderMonitorsShell();
  renderTabs();
  renderList();
  renderDetail();
}

async function init() {
  Object.assign(S, await api.invoke('store:getAll'));
  S.info = await api.invoke('app:info');
  applyUiTheme(S.settings.uiTheme);
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', () => applyUiTheme(S.settings.uiTheme));
  S.displays = await api.invoke('displays:get');
  await loadBibles();
  renderAll();
  // Start with the first plan item ready in Preview.
  const plan = currentPlan();
  if (plan?.items.length) {
    UI.planSel = plan.items[0].id;
    openItem(buildItem(plan.items[0], 0));
    renderPlan();
  }
  pushOutput();
  window.addEventListener('keydown', handleKey);
  api.on('operator:key', (k) => handleKey({ ...k, target: document.body }));
  api.on('displays:changed', (d) => { S.displays = d; renderTopbar(); });
  api.on('output:mediaStatus', (st) => { UI.mediaStatus = st; renderMediaBar(); });
  bindDropAndPaste();
  checkMissingMedia();
}

window.logosDebug = { importFiles, openSongEditor };

init().catch((e) => {
  console.error(e);
  document.body.innerHTML = `<pre style="padding:20px;white-space:pre-wrap">Logos could not start:\n${esc(e.stack || e.message)}</pre>`;
});
