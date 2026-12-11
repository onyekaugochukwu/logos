// Shared by the stage, livestream and remote pages: live show state over Server-Sent Events.
window.LogosLive = {
  connect(onState) {
    let offset = 0;
    const open = () => {
      const es = new EventSource('/events');
      es.onmessage = (e) => {
        const s = JSON.parse(e.data || '{}');
        if (s.serverTime) offset = s.serverTime - Date.now();
        onState(s);
      };
      es.onerror = () => { es.close(); setTimeout(open, 2000); document.body.classList.add('offline'); };
      es.onopen = () => document.body.classList.remove('offline');
    };
    open();
    return { now: () => Date.now() + offset };
  },
  timerMs(t, now) {
    if (!t) return null;
    const elapsed = (t.base || 0) + (t.running ? now - t.startedAt : 0);
    return t.countdown ? t.countdown * 60000 - elapsed : elapsed;
  },
  fmt(ms) {
    const neg = ms < 0;
    const s = Math.floor(Math.abs(ms) / 1000);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const pad = (n) => String(n).padStart(2, '0');
    return (neg ? '−' : '') + (h ? h + ':' + pad(m) : pad(m)) + ':' + pad(s % 60);
  },
  // Shrink text until it fits its box.
  fit(el, max, min = 18) {
    let size = max;
    el.style.fontSize = size + 'px';
    let guard = 0;
    while ((el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth) && size > min && guard++ < 80) {
      size = Math.floor(size * 0.93);
      el.style.fontSize = size + 'px';
    }
  }
};
