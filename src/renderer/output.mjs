// Projector output window: shows whatever the operator sends, scaled to fill the screen.
import { renderStage, STAGE_W, STAGE_H, fileUrl } from './lib/render.mjs';

const api = window.logos;
const stage = document.getElementById('stage');
let cleanup = () => {};
let media = null;
let lastKey = null;
let lastSig = null;
let statusTimer = null;

function fit() {
  const s = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  const x = (window.innerWidth - STAGE_W * s) / 2;
  const y = (window.innerHeight - STAGE_H * s) / 2;
  stage.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
}
window.addEventListener('resize', fit);
fit();

function sendStatus() {
  if (!media) return api.send('output:mediaStatus', null);
  api.send('output:mediaStatus', {
    currentTime: media.currentTime || 0,
    duration: isFinite(media.duration) ? media.duration : 0,
    paused: media.paused,
    ended: media.ended,
    volume: media.volume
  });
}

// Scrolling message ("ticker") over whatever is showing.
const tickerEl = document.getElementById('ticker');
const tickerText = document.getElementById('ticker-text');
let tickerId = null;
let tickerAnim = null;
function updateTicker(t) {
  if (!t || !t.on || !t.text) {
    tickerId = null;
    tickerAnim?.cancel();
    tickerEl.classList.remove('on');
    return;
  }
  if (t.id === tickerId) return;
  tickerId = t.id;
  tickerText.textContent = t.text;
  tickerEl.classList.add('on');
  tickerAnim?.cancel();
  const W = window.innerWidth;
  const tw = tickerText.offsetWidth;
  const pxPerSec = { slow: 0.08, normal: 0.12, fast: 0.18 }[t.speed || 'normal'] * W;
  tickerAnim = tickerText.animate([{ transform: `translateX(${W}px)` }, { transform: `translateX(${-tw - 40}px)` }], {
    duration: ((W + tw + 40) / pxPerSec) * 1000, iterations: Math.max(1, t.repeat || 3), easing: 'linear'
  });
  tickerAnim.onfinish = () => { tickerEl.classList.remove('on'); tickerId = null; api.send('output:tickerDone'); };
}

// Background music for announcement loops; keeps playing while the slides change.
const bgm = document.getElementById('bgm');
let bgmPath = null;
let fadeTimer = null;
function updateMusic(path) {
  if (path === bgmPath) return;
  bgmPath = path;
  clearInterval(fadeTimer);
  if (!path) {
    // Fade out over a second.
    fadeTimer = setInterval(() => {
      bgm.volume = Math.max(0, bgm.volume - 0.1);
      if (bgm.volume <= 0.01) { clearInterval(fadeTimer); bgm.pause(); }
    }, 100);
    return;
  }
  bgm.src = fileUrl(path);
  bgm.volume = 1;
  bgm.play().catch(() => {});
}

function show(state) {
  if (!state) return;
  updateTicker(state.ticker);
  updateMusic(state.mode === 'black' ? null : state.bgAudio || null);
  // Nothing on the slide changed (e.g. only the ticker did): leave the slide alone.
  const sig = JSON.stringify([state.key, state.mode, state.theme, state.branding, state.adjust, state.slide]);
  if (sig === lastSig) return;
  lastSig = sig;
  // Same slide sent again (e.g. theme tweak) without restarting media.
  const key = state.key;
  const restartMedia = key !== lastKey;
  if (!restartMedia && media && state.mode === 'normal') {
    return;
  }
  lastKey = key;
  cleanup();
  media = null;
  cleanup = renderStage(stage, {
    ...state,
    live: true,
    muted: false,
    onMedia: (m) => {
      media = m;
      m.volume = state.volume ?? 1;
      m.addEventListener('ended', sendStatus);
      m.addEventListener('play', sendStatus);
      m.addEventListener('pause', sendStatus);
    }
  });
  stage.classList.remove('fade');
  void stage.offsetWidth;
  stage.classList.add('fade');
  clearInterval(statusTimer);
  statusTimer = setInterval(sendStatus, 500);
  sendStatus();
}

api.on('output:state', show);
api.on('output:command', (cmd) => {
  if (!media || !cmd) return;
  switch (cmd.action) {
    case 'toggle': media.paused ? media.play() : media.pause(); break;
    case 'play': media.play(); break;
    case 'pause': media.pause(); break;
    case 'seek': media.currentTime = Math.max(0, Math.min((media.duration || 0), media.currentTime + cmd.by)); break;
    case 'seekTo': media.currentTime = cmd.to; break;
    case 'restart': media.currentTime = 0; media.play(); break;
    case 'volume': media.volume = Math.max(0, Math.min(1, cmd.value)); break;
  }
  sendStatus();
});

// If someone clicks the projector screen, keys still control the show.
window.addEventListener('keydown', (e) => {
  api.send('output:key', { key: e.key, code: e.code, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey });
  e.preventDefault();
});

api.invoke('output:getState').then(show);
