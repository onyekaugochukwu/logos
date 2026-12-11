// Projector output window: shows whatever the operator sends, scaled to fill the screen.
import { renderStage, STAGE_W, STAGE_H } from './lib/render.mjs';

const api = window.logos;
const stage = document.getElementById('stage');
let cleanup = () => {};
let media = null;
let lastKey = null;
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

function show(state) {
  if (!state) return;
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
