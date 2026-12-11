// Draws one slide onto a 1920×1080 "stage". Used by the projector output and by the
// Preview/Live monitors in the operator console (which scale the stage down).

export const STAGE_W = 1920;
export const STAGE_H = 1080;

export function fileUrl(p) {
  if (!p) return '';
  if (/^(file|https?|data|blob):/i.test(p)) return p;
  const parts = String(p).replace(/\\/g, '/').replace(/^\/+/, '').split('/');
  return 'file:///' + parts.map((s, i) => (i === 0 && /^[A-Za-z]:$/.test(s) ? s : encodeURIComponent(s))).join('/');
}

function el(tag, style = {}, props = {}) {
  const e = document.createElement(tag);
  Object.assign(e.style, style);
  Object.assign(e, props);
  return e;
}

export const FALLBACK_THEME = {
  id: 'fallback', name: 'Default', bg: { type: 'color', color: '#1A2238', dim: 0.35 },
  font: 'Georgia', color: '#FFFFFF', captionColor: '#F0B44C', size: 76, align: 'center', shadow: true, uppercase: false
};

function fontStack(font) {
  return `"${String(font || 'Georgia').replace(/"/g, '')}", Georgia, "Segoe UI", Arial, sans-serif`;
}

function background(stage, theme, { live, muted }) {
  const bg = theme.bg || {};
  stage.style.background = bg.color || '#000';
  if ((bg.type === 'image' || bg.type === 'video') && bg.path) {
    const media = bg.type === 'image'
      ? el('img', { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover' }, { src: fileUrl(bg.path), draggable: false })
      : el('video', { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover' }, { src: fileUrl(bg.path), muted: true, loop: true, autoplay: true, playsInline: true });
    stage.appendChild(media);
    const dim = Number(bg.dim ?? 0.35);
    if (dim > 0) stage.appendChild(el('div', { position: 'absolute', inset: '0', background: `rgba(0,0,0,${dim})` }));
  }
}

function logoCorner(stage, branding) {
  if (!branding || !branding.showLogoOnSlides || !branding.logoPath) return;
  const corner = branding.logoCorner || 'top-right';
  const pos = { position: 'absolute', width: '220px', height: '110px', objectFit: 'contain', opacity: '0.95' };
  if (corner.includes('top')) pos.top = '48px'; else pos.bottom = '48px';
  if (corner.includes('right')) pos.right = '60px'; else pos.left = '60px';
  stage.appendChild(el('img', pos, { src: fileUrl(branding.logoPath), draggable: false }));
}

function fitText(box, textEl, maxSize) {
  if (!box.clientHeight) return;
  let size = maxSize;
  textEl.style.fontSize = size + 'px';
  let guard = 0;
  while ((textEl.scrollHeight > box.clientHeight || textEl.scrollWidth > box.clientWidth) && size > 22 && guard++ < 60) {
    size = Math.floor(size * 0.94);
    textEl.style.fontSize = size + 'px';
  }
}

function textSlide(stage, slide, theme, branding, adjust) {
  const hasCaption = !!slide.caption;
  const offset = Number(adjust?.offset) || 0;
  const box = el('div', {
    position: 'absolute', left: '130px', right: '130px', top: '90px', bottom: hasCaption ? '170px' : '90px',
    display: 'flex', alignItems: 'center', justifyContent: theme.align === 'left' ? 'flex-start' : 'center',
    transform: offset ? `translateY(${offset}px)` : ''
  });
  const text = el('div', {
    fontFamily: fontStack(theme.font), color: theme.color || '#fff', lineHeight: '1.32',
    textAlign: theme.align || 'center', whiteSpace: 'pre-line', width: '100%', overflowWrap: 'break-word',
    textTransform: theme.uppercase ? 'uppercase' : 'none',
    textShadow: theme.shadow ? '0 3px 14px rgba(0,0,0,0.55), 0 1px 2px rgba(0,0,0,0.6)' : 'none'
  });
  if (slide.text2) {
    // Two languages / translations: the second one sits under the first, a little smaller.
    const a = el('div');
    a.textContent = slide.text || '';
    const rule = el('div', { width: '18%', height: '3px', margin: '0.35em auto', background: theme.captionColor || theme.color, opacity: '0.6', borderRadius: '2px' });
    if (theme.align === 'left') rule.style.margin = '0.35em 0';
    const b = el('div', { fontSize: '0.82em', opacity: '0.9', fontStyle: 'italic', color: theme.color2 || theme.color || '#fff' });
    b.textContent = slide.text2;
    text.append(a, rule, b);
  } else {
    text.textContent = slide.text || '';
  }
  box.appendChild(text);
  stage.appendChild(box);
  if (hasCaption) {
    const cap = el('div', {
      position: 'absolute', left: '130px', right: '130px', bottom: '70px', textAlign: theme.align || 'center',
      fontFamily: '"Segoe UI", Arial, sans-serif', fontWeight: '600', fontSize: '36px', letterSpacing: '0.08em',
      color: theme.captionColor || theme.color || '#fff', textShadow: theme.shadow ? '0 2px 8px rgba(0,0,0,0.6)' : 'none'
    });
    cap.textContent = slide.caption;
    stage.appendChild(cap);
  }
  logoCorner(stage, branding);
  const scale = Number(adjust?.scale) || 1;
  return () => {
    fitText(box, text, Number(theme.size) || 76);
    // Operator's live size tweak (Ctrl+= / Ctrl+−) applies on top of the fitted size.
    if (scale !== 1 && text.style.fontSize) text.style.fontSize = Math.round(parseFloat(text.style.fontSize) * scale) + 'px';
  };
}

function logoScreen(stage, branding, extra) {
  stage.style.background = '#10131C';
  const wrap = el('div', {
    position: 'absolute', inset: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    gap: '36px', padding: '100px', boxSizing: 'border-box', color: '#fff', fontFamily: '"Segoe UI", Arial, sans-serif', textAlign: 'center'
  });
  if (branding && branding.logoPath) {
    wrap.appendChild(el('img', { maxWidth: '62%', maxHeight: extra ? '40%' : '52%', objectFit: 'contain' }, { src: fileUrl(branding.logoPath), draggable: false }));
  }
  const name = el('div', { fontFamily: 'Georgia, serif', fontSize: '84px', fontWeight: '600', lineHeight: '1.15' });
  name.textContent = (branding && branding.churchName) || '';
  wrap.appendChild(name);
  if (branding && branding.welcomeLine && !extra) {
    const line = el('div', { fontSize: '38px', color: '#C4CAD6' });
    line.textContent = branding.welcomeLine;
    wrap.appendChild(line);
  }
  if (extra) wrap.appendChild(extra);
  stage.appendChild(wrap);
}

function pad(n) { return String(n).padStart(2, '0'); }

export function formatClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return (h ? h + ':' + pad(m) : pad(m)) + ':' + pad(s % 60);
}

// Renders and returns a cleanup function.
// opts: { slide, theme, branding, mode: 'normal'|'black'|'clear'|'logo', live, muted, onMedia }
export function renderStage(stage, opts) {
  stage.innerHTML = '';
  stage.style.background = '#000';
  const { slide, branding, mode = 'normal' } = opts;
  const theme = opts.theme || FALLBACK_THEME;
  const cleanups = [];
  let fit = null;

  if (mode === 'black') return () => {};
  if (mode === 'logo') {
    logoScreen(stage, branding);
    return () => {};
  }
  if (!slide) {
    background(stage, theme, opts);
    return () => {};
  }
  switch (slide.type) {
    case 'text':
      background(stage, theme, opts);
      if (mode !== 'clear') fit = textSlide(stage, slide, theme, branding, opts.adjust);
      break;
    case 'image':
      stage.style.background = '#000';
      stage.appendChild(el('img', { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'contain' }, { src: fileUrl(slide.path), draggable: false }));
      break;
    case 'video': {
      stage.style.background = '#000';
      const v = el('video', { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'contain' }, {
        src: fileUrl(slide.path), playsInline: true, preload: 'metadata'
      });
      v.muted = !!opts.muted;
      v.loop = !!slide.loop;
      if (opts.live) v.autoplay = true;
      else v.addEventListener('loadedmetadata', () => { try { v.currentTime = Math.min(1, v.duration / 10); } catch {} });
      stage.appendChild(v);
      if (opts.onMedia) opts.onMedia(v);
      break;
    }
    case 'audio': {
      background(stage, theme, opts);
      const a = el('audio', {}, { src: fileUrl(slide.path), preload: 'auto' });
      a.muted = !!opts.muted;
      if (opts.live) a.autoplay = true;
      stage.appendChild(a);
      if (opts.onMedia) opts.onMedia(a);
      if (opts.showAudioLabel) {
        const lab = el('div', { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '60px', fontFamily: '"Segoe UI", Arial, sans-serif' });
        lab.textContent = '♪ ' + (slide.name || 'Audio');
        stage.appendChild(lab);
      }
      break;
    }
    case 'logo':
      logoScreen(stage, branding);
      break;
    case 'countdown': {
      const box = el('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', padding: '24px 56px', borderRadius: '24px', background: 'rgba(255,255,255,0.08)' });
      const label = el('div', { fontSize: '36px', color: '#D8D6E8' });
      label.textContent = slide.label || 'Service begins in';
      const clock = el('div', { fontSize: '120px', fontWeight: '800', fontVariantNumeric: 'tabular-nums', letterSpacing: '0.02em' });
      box.append(label, clock);
      logoScreen(stage, branding, box);
      const target = slide.target || Date.now() + (slide.minutes || 5) * 60000;
      const tick = () => {
        const left = target - Date.now();
        clock.textContent = formatClock(left);
        if (left <= 0) label.textContent = slide.doneLabel || 'Welcome';
      };
      tick();
      const t = setInterval(tick, 250);
      cleanups.push(() => clearInterval(t));
      break;
    }
    case 'blank':
    default:
      background(stage, theme, opts);
  }
  if (fit) {
    // Fit once fonts and layout are ready.
    requestAnimationFrame(fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fit());
  }
  return () => cleanups.forEach((f) => f());
}

// A scaled-down live copy of the stage inside any box (monitors, thumbnails).
export function mountMonitor(container) {
  container.innerHTML = '';
  container.style.position = 'relative';
  container.style.overflow = 'hidden';
  const stage = document.createElement('div');
  Object.assign(stage.style, { position: 'absolute', left: '0', top: '0', width: STAGE_W + 'px', height: STAGE_H + 'px', transformOrigin: '0 0' });
  container.appendChild(stage);
  const resize = () => {
    const s = container.clientWidth / STAGE_W;
    stage.style.transform = `scale(${s})`;
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  let cleanup = () => {};
  return {
    stage,
    render(opts) {
      cleanup();
      cleanup = renderStage(stage, opts);
    },
    destroy() { cleanup(); ro.disconnect(); }
  };
}
