// Logos — main process.
// Owns the windows (operator console, projector output, stage display, livestream output,
// quick-scripture box), the data folder, projector/display detection, file imports,
// the built-in web server (phone remote, tablets, OBS) and the update notice.

const { app, BrowserWindow, ipcMain, screen, dialog, shell, clipboard, globalShortcut, net } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const seed = require('./seed');
const pptx = require('./pptx');
const importers = require('./importers');
const { createServer } = require('./server');

// ---------- Data folder ----------
// Portable build: keep data next to the .exe so the whole thing can live on a USB stick.
const DATA_DIR = process.env.PORTABLE_EXECUTABLE_DIR
  ? path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'Logos Data')
  : path.join(app.getPath('userData'), 'data');
const dirs = {
  root: DATA_DIR,
  presentations: path.join(DATA_DIR, 'presentations'),
  branding: path.join(DATA_DIR, 'branding'),
  bibles: path.join(DATA_DIR, 'bibles'),
  backups: path.join(DATA_DIR, 'backups')
};
for (const d of Object.values(dirs)) fs.mkdirSync(d, { recursive: true });

const STORE_KEYS = ['settings', 'songs', 'media', 'themes', 'presentations', 'plans', 'usage', 'favorites', 'recent'];
const BACKUP_KEYS = ['settings', 'songs', 'media', 'themes', 'presentations', 'plans', 'usage', 'favorites'];

function storePath(key) { return path.join(DATA_DIR, key + '.json'); }

function readStore(key) {
  try {
    return JSON.parse(fs.readFileSync(storePath(key), 'utf8'));
  } catch {
    return undefined;
  }
}

function writeStore(key, value) {
  const file = storePath(key);
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 1));
  fs.renameSync(tmp, file);
}

function ensureSeed() {
  const defaults = seed.defaults();
  for (const key of STORE_KEYS) {
    const current = readStore(key);
    if (current === undefined) {
      if (key === 'settings') defaults.settings.remotePin = String(crypto.randomInt(1000, 10000));
      writeStore(key, defaults[key]);
    } else if (key === 'settings') {
      const merged = {
        ...defaults.settings, ...current,
        branding: { ...defaults.settings.branding, ...(current.branding || {}) },
        uiTheme: { ...defaults.settings.uiTheme, ...(current.uiTheme || {}) },
        stream: { ...defaults.settings.stream, ...(current.stream || {}) }
      };
      if (!merged.remotePin) merged.remotePin = String(crypto.randomInt(1000, 10000));
      writeStore(key, merged);
    }
  }
}

// One rolling daily backup of the library, kept for 14 days.
function backupOnce() {
  try {
    const stamp = new Date().toISOString().slice(0, 10);
    const target = path.join(dirs.backups, stamp);
    if (fs.existsSync(target)) return;
    fs.mkdirSync(target, { recursive: true });
    for (const key of BACKUP_KEYS) {
      if (fs.existsSync(storePath(key))) fs.copyFileSync(storePath(key), path.join(target, key + '.json'));
    }
    const all = fs.readdirSync(dirs.backups).sort();
    while (all.length > 14) fs.rmSync(path.join(dirs.backups, all.shift()), { recursive: true, force: true });
  } catch (e) {
    console.warn('backup failed', e);
  }
}

// Slide-deck folders no longer used by any deck (deleted decks are kept until the
// next start so that Undo can bring them back).
function cleanOrphanDecks() {
  try {
    const used = new Set((readStore('presentations') || []).map((p) => p.dir && path.basename(p.dir)));
    for (const name of fs.readdirSync(dirs.presentations)) {
      if (!used.has(name)) fs.rmSync(path.join(dirs.presentations, name), { recursive: true, force: true });
    }
  } catch (e) {
    console.warn('cleanup failed', e);
  }
}

// ---------- Windows ----------
let operatorWin = null;
let outputWin = null;
let stageWin = null;
let streamWin = null;
let quickWin = null;
let outputVisible = true;
let lastOutputState = null;
let lastShowState = {};

function settings() { return readStore('settings') || seed.defaults().settings; }
function saveSettings(patch) { const s = { ...settings(), ...patch }; writeStore('settings', s); return s; }

function findDisplay(id) {
  if (id == null || id === '' || id === 'window') return null;
  return screen.getAllDisplays().find((d) => String(d.id) === String(id)) || null;
}

function pickOutputDisplay() {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  const wanted = settings().outputDisplayId;
  if (wanted === 'window') return null; // user chose the test window
  const d = findDisplay(wanted);
  if (d) return d;
  // Skip screens already used for the stage or livestream output.
  const taken = new Set([String(settings().stageDisplayId), String(settings().streamDisplayId)]);
  return displays.find((x) => x.id !== primary.id && !taken.has(String(x.id))) || displays.find((x) => x.id !== primary.id) || null;
}

function displayInfo() {
  const primary = screen.getPrimaryDisplay();
  const out = pickOutputDisplay();
  return {
    displays: screen.getAllDisplays().map((d, i) => ({
      id: String(d.id),
      label: (d.label || `Display ${i + 1}`) + ` · ${d.size.width}×${d.size.height}` + (d.id === primary.id ? ' (main)' : ''),
      primary: d.id === primary.id
    })),
    outputDisplayId: out ? String(out.id) : null,
    projectorConnected: !!out,
    outputVisible,
    stageOpen: !!stageWin,
    streamOpen: !!streamWin
  };
}

const SECURE = { contextIsolation: true, nodeIntegration: false, sandbox: true };

function createOperatorWindow() {
  operatorWin = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    title: 'Logos',
    backgroundColor: '#F3F2EE',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), ...SECURE, spellcheck: true }
  });
  operatorWin.removeMenu();
  operatorWin.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  operatorWin.once('ready-to-show', () => {
    operatorWin.maximize();
    operatorWin.show();
  });
  operatorWin.on('closed', () => {
    operatorWin = null;
    for (const w of [outputWin, stageWin, streamWin, quickWin]) if (w && !w.isDestroyed()) w.destroy();
    app.quit();
  });
  // Never navigate away from the app if a link or file is dropped on the window.
  operatorWin.webContents.on('will-navigate', (e) => e.preventDefault());
  operatorWin.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

function createOutputWindow() {
  if (outputWin) {
    outputWin.destroy();
    outputWin = null;
  }
  const display = pickOutputDisplay();
  const testMode = !display;
  const bounds = display ? display.bounds : { x: undefined, y: undefined, width: 960, height: 540 };
  outputWin = new BrowserWindow({
    ...bounds,
    show: false,
    frame: testMode,
    resizable: testMode,
    skipTaskbar: !testMode,
    title: testMode ? 'Logos output (no projector found — test window)' : 'Logos output',
    backgroundColor: '#000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), ...SECURE, backgroundThrottling: false }
  });
  outputWin.removeMenu();
  outputWin.loadFile(path.join(__dirname, '..', 'renderer', 'output.html'));
  outputWin.webContents.on('will-navigate', (e) => e.preventDefault());
  outputWin.once('ready-to-show', () => {
    if (!outputVisible) return;
    if (display) {
      outputWin.setBounds(display.bounds);
      outputWin.setFullScreen(true);
    }
    outputWin.showInactive();
  });
  outputWin.on('closed', () => {
    outputWin = null;
    if (operatorWin) sendDisplays();
  });
  sendDisplays();
}

// Stage display / livestream windows show pages from the built-in server.
function createPageWindow(kind) {
  const isStage = kind === 'stage';
  let win = isStage ? stageWin : streamWin;
  if (win && !win.isDestroyed()) win.destroy();
  if (isStage) stageWin = null; else streamWin = null;
  const id = isStage ? settings().stageDisplayId : settings().streamDisplayId;
  if (id == null || id === '') { sendDisplays(); return; }
  const display = findDisplay(id);
  const asWindow = !display;
  win = new BrowserWindow({
    ...(display ? display.bounds : { width: 960, height: 540 }),
    show: false,
    frame: asWindow,
    title: isStage ? 'Logos stage display' : 'Logos livestream output',
    backgroundColor: isStage ? '#000000' : settings().stream?.background || '#00FF00',
    webPreferences: { ...SECURE, backgroundThrottling: false }
  });
  win.removeMenu();
  const port = server.info().port;
  win.loadURL(`http://127.0.0.1:${port}/${isStage ? 'stage' : 'stream'}?window=1`);
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.once('ready-to-show', () => {
    if (display) { win.setBounds(display.bounds); win.setFullScreen(true); }
    win.showInactive();
  });
  win.on('closed', () => {
    if (isStage && stageWin === win) stageWin = null;
    if (!isStage && streamWin === win) streamWin = null;
    sendDisplays();
  });
  if (isStage) stageWin = win; else streamWin = win;
  sendDisplays();
}

function sendDisplays() {
  if (operatorWin) operatorWin.webContents.send('displays:changed', displayInfo());
}

let displayTimer = null;
function onDisplaysChanged() {
  clearTimeout(displayTimer);
  displayTimer = setTimeout(() => {
    createOutputWindow();
    if (settings().stageDisplayId) createPageWindow('stage');
    if (settings().streamDisplayId) createPageWindow('stream');
  }, 600);
}

// Small always-on-top box for "instant scripture" (global shortcut).
function showQuickWindow() {
  if (!quickWin || quickWin.isDestroyed()) {
    const wa = screen.getPrimaryDisplay().workArea;
    quickWin = new BrowserWindow({
      width: 560, height: 132, x: Math.round(wa.x + (wa.width - 560) / 2), y: Math.round(wa.y + wa.height * 0.22),
      frame: false, resizable: false, alwaysOnTop: true, skipTaskbar: true, show: false,
      backgroundColor: '#1C1F26',
      webPreferences: { preload: path.join(__dirname, 'preload.js'), ...SECURE }
    });
    quickWin.setAlwaysOnTop(true, 'screen-saver');
    quickWin.loadFile(path.join(__dirname, '..', 'renderer', 'quick.html'));
    quickWin.on('blur', () => quickWin && !quickWin.isDestroyed() && quickWin.hide());
    quickWin.once('ready-to-show', () => { quickWin.show(); quickWin.focus(); });
  } else {
    quickWin.show();
    quickWin.focus();
    quickWin.webContents.send('quick:reset');
  }
}

function registerShortcuts() {
  globalShortcut.unregisterAll();
  const acc = settings().quickShortcut || 'CommandOrControl+Alt+B';
  try {
    if (!globalShortcut.register(acc, showQuickWindow)) console.warn('shortcut taken', acc);
  } catch (e) {
    console.warn('bad shortcut', acc, e.message);
  }
}

// ---------- Built-in web server ----------
const server = createServer({
  getState: () => lastShowState,
  getSettings: settings,
  onCommand: (cmd) => operatorWin && operatorWin.webContents.send('remote:command', cmd),
  onSearch: (id, q) => (operatorWin ? operatorWin.webContents.send('remote:search', { id, q }) : server.resolveSearch(id, []))
});

async function serverInfo() {
  const s = settings();
  const info = server.info();
  const addr = info.addresses[0] || '127.0.0.1';
  const remoteUrl = `http://${addr}:${info.port}/?pin=${s.remotePin}`;
  let qr = null;
  try { qr = await require('qrcode').toDataURL(remoteUrl, { margin: 1, width: 360 }); } catch {}
  return {
    enabled: !!s.remoteEnabled, pin: s.remotePin, port: info.port, addresses: info.addresses, clients: info.clients,
    remoteUrl, stageUrl: `http://${addr}:${info.port}/stage`, streamUrl: `http://127.0.0.1:${info.port}/stream`, qr
  };
}

// ---------- Update notice (never installs anything by itself) ----------
const RELEASES_API = 'https://api.github.com/repos/onyekaugochukwu/logos/releases/latest';
function newer(a, b) {
  const pa = String(a).replace(/^v/, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const pb = String(b).replace(/^v/, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
}
async function checkForUpdate(manual = false) {
  if (!manual && settings().checkUpdates === false) return { status: 'off' };
  try {
    const res = await net.fetch(RELEASES_API, { headers: { 'User-Agent': 'Logos/' + app.getVersion(), Accept: 'application/vnd.github+json' } });
    if (res.status === 404) return { status: 'latest', current: app.getVersion() };
    if (!res.ok) return { status: 'error', message: 'GitHub answered ' + res.status };
    const j = await res.json();
    const version = String(j.tag_name || '').replace(/^v/, '');
    if (version && newer(version, app.getVersion())) {
      const info = { status: 'available', version, current: app.getVersion(), name: j.name || 'Logos ' + version, url: j.html_url, notes: String(j.body || '').slice(0, 6000), date: j.published_at };
      if (operatorWin && !manual) operatorWin.webContents.send('update:available', info);
      return info;
    }
    return { status: 'latest', current: app.getVersion() };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

// ---------- IPC ----------
function handle(channel, fn) {
  ipcMain.handle(channel, async (event, ...args) => fn(...args));
}

handle('app:info', () => ({
  version: app.getVersion(),
  platform: process.platform,
  dataDir: DATA_DIR,
  portable: !!process.env.PORTABLE_EXECUTABLE_DIR
}));

handle('store:getAll', () => {
  const out = {};
  for (const key of STORE_KEYS) out[key] = readStore(key);
  return out;
});
handle('store:set', (key, value) => {
  if (!STORE_KEYS.includes(key)) throw new Error('Unknown store ' + key);
  writeStore(key, value);
  if (key === 'settings') registerShortcuts();
  return true;
});

handle('bible:list', () => {
  const list = [];
  const builtIn = path.join(__dirname, '..', '..', 'data', 'bibles');
  for (const [dir, builtin] of [[builtIn, true], [dirs.bibles, false]]) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.json')) continue;
      try {
        // Read only the head to get id and name without parsing megabytes.
        const fd = fs.openSync(path.join(dir, f), 'r');
        const buf = Buffer.alloc(600);
        fs.readSync(fd, buf, 0, 600, 0);
        fs.closeSync(fd);
        const head = buf.toString('utf8');
        const id = (head.match(/"id"\s*:\s*"([^"]+)"/) || [])[1] || f.replace(/\.json$/, '');
        const name = (head.match(/"name"\s*:\s*"((?:[^"\\]|\\.)+)"/) || [])[1] || id;
        list.push({ id, name: name.replace(/\\"/g, '"'), file: path.join(dir, f), builtin });
      } catch (e) {
        console.warn('bad bible file', f, e);
      }
    }
  }
  // KJV first, then the rest alphabetically; imported Bibles after built-in ones.
  list.sort((a, b) => (b.builtin - a.builtin) || (a.id === 'KJV' ? -1 : b.id === 'KJV' ? 1 : a.id.localeCompare(b.id)));
  return list;
});
handle('bible:load', (file) => fs.readFileSync(file, 'utf8'));
handle('bible:saveImported', (bible) => {
  const safe = String(bible.id).replace(/[^A-Za-z0-9_-]/g, '_');
  const file = path.join(dirs.bibles, safe + '.json');
  fs.writeFileSync(file, JSON.stringify(bible));
  return file;
});
handle('bible:delete', (file) => {
  if (path.dirname(file) === dirs.bibles) fs.rmSync(file, { force: true });
  return true;
});
// Reads a Bible file for import; .zip files (eBible.org downloads) are opened and their text files returned.
handle('bible:readImport', async (file) => {
  if (/\.zip$/i.test(file)) {
    const JSZip = require('jszip');
    const zip = await JSZip.loadAsync(fs.readFileSync(file));
    const entries = [];
    for (const name of Object.keys(zip.files)) {
      const f = zip.files[name];
      if (f.dir || !/\.(xml|usfm|sfm|ptx|txt|json|csv|tsv)$/i.test(name)) continue;
      entries.push({ name, text: (await f.async('string')).replace(/^﻿/, '') });
    }
    return { entries };
  }
  return { text: fs.readFileSync(file, 'utf8').replace(/^﻿/, '') };
});

handle('dialog:open', async (opts) => {
  const res = await dialog.showOpenDialog(operatorWin, opts);
  return res.canceled ? [] : res.filePaths;
});
handle('file:saveText', async ({ defaultPath, filters, text }) => {
  const res = await dialog.showSaveDialog(operatorWin, { defaultPath, filters });
  if (res.canceled || !res.filePath) return null;
  fs.writeFileSync(res.filePath, text);
  return res.filePath;
});

handle('file:exists', (paths) => paths.map((p) => fs.existsSync(p)));
handle('file:readBytes', (p) => fs.readFileSync(p));
handle('file:readText', (p) => fs.readFileSync(p, 'utf8'));
handle('file:stat', (p) => {
  try {
    const s = fs.statSync(p);
    return { size: s.size, mtime: s.mtimeMs };
  } catch {
    return null;
  }
});
handle('shell:openPath', (p) => shell.openPath(p || DATA_DIR));
handle('shell:showItem', (p) => shell.showItemInFolder(p));
handle('shell:openExternal', (url) => {
  if (/^https:\/\//.test(url)) shell.openExternal(url);
  return true;
});

handle('branding:setLogo', (src) => {
  const ext = path.extname(src).toLowerCase() || '.png';
  const dest = path.join(dirs.branding, 'logo-' + Date.now() + ext);
  fs.copyFileSync(src, dest);
  return dest;
});

// Song imports ------------------------------------------------------------
handle('songs:readFiles', (files) => {
  const out = [];
  const errors = [];
  for (const f of files) {
    try {
      const s = importers.readSongFile(f);
      if (s) out.push(s); else errors.push(path.basename(f));
    } catch (e) {
      errors.push(path.basename(f));
    }
  }
  return { songs: out, errors };
});
handle('songs:readFolder', (dir) => ({ songs: importers.readSongFolder(dir), errors: [] }));
handle('songs:readEasyWorship', async (dir) => ({ songs: await importers.readEasyWorship(dir), errors: [] }));

// Presentations ---------------------------------------------------------
function newPresentationDir() {
  const id = 'p' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  const dir = path.join(dirs.presentations, id);
  fs.mkdirSync(dir, { recursive: true });
  return { id, dir };
}

handle('presentation:newDir', () => newPresentationDir());

handle('presentation:saveSlide', (dir, index, pngBytes) => {
  if (!path.resolve(dir).startsWith(path.resolve(dirs.presentations))) throw new Error('bad dir');
  const file = path.join(dir, `slide-${String(index).padStart(3, '0')}.png`);
  fs.writeFileSync(file, Buffer.from(pngBytes));
  return file;
});

// Kept for compatibility; deck folders are now removed at the next start (see cleanOrphanDecks).
handle('presentation:deleteDir', () => true);

// Convert a PowerPoint/Keynote-ish file. Order of attempts:
//   1. Microsoft PowerPoint (Windows) — exact look, each slide exported as a PNG.
//   2. Keynote (Mac) — exported to PDF; the renderer turns the pages into images.
//   3. LibreOffice (any system) — converted to PDF, same as above.
//   4. Text only — slide text pulled straight out of the .pptx file.
handle('presentation:convert', async (file) => {
  const ext = path.extname(file).toLowerCase();
  const { id, dir } = newPresentationDir();
  let texts = [];
  if (ext === '.pptx' || ext === '.ppsx') {
    try {
      texts = await pptx.extractText(file);
    } catch (e) {
      console.warn('text extraction failed', e);
    }
  }
  if (process.platform === 'win32' && ext !== '.key') {
    try {
      const slides = await pptx.exportWithPowerPoint(file, dir);
      if (slides.length) return { id, dir, method: 'powerpoint', slides, texts };
    } catch (e) {
      console.warn('PowerPoint export failed:', e.message);
    }
  }
  if (process.platform === 'darwin') {
    try {
      const pdf = await pptx.exportWithKeynote(file, dir);
      if (pdf) return { id, dir, method: 'keynote', pdf, texts };
    } catch (e) {
      console.warn('Keynote export failed:', e.message);
    }
  }
  try {
    const pdf = await pptx.convertWithLibreOffice(file, dir);
    if (pdf) return { id, dir, method: 'libreoffice', pdf, texts };
  } catch (e) {
    console.warn('LibreOffice conversion failed:', e.message);
  }
  if (texts.length) return { id, dir, method: 'text', texts };
  fs.rmSync(dir, { recursive: true, force: true });
  return { method: 'none' };
});

// Clipboard: images (e.g. a slide copied from PowerPoint) and copied files (Explorer).
handle('clipboard:read', () => {
  const result = { files: [], image: null, text: clipboard.readText() };
  try {
    if (process.platform === 'win32') {
      const raw = clipboard.readBuffer('FileNameW');
      if (raw && raw.length) {
        const p = raw.toString('ucs2').replace(/\0+$/g, '');
        if (p) result.files.push(p);
      }
    } else {
      const uri = clipboard.read('public.file-url') || clipboard.read('text/uri-list');
      if (uri) {
        for (const line of uri.split(/\r?\n/)) {
          if (line.startsWith('file://')) result.files.push(decodeURIComponent(line.replace(/^file:\/\//, '')));
        }
      }
    }
  } catch (e) {
    console.warn('clipboard files', e);
  }
  const img = clipboard.readImage();
  if (img && !img.isEmpty()) result.image = img.toPNG();
  return result;
});

// Output window ---------------------------------------------------------
ipcMain.on('output:state', (event, state) => {
  lastOutputState = state;
  if (outputWin) outputWin.webContents.send('output:state', state);
});
ipcMain.on('output:command', (event, cmd) => {
  if (outputWin) outputWin.webContents.send('output:command', cmd);
});
ipcMain.handle('output:getState', () => lastOutputState);
ipcMain.on('output:mediaStatus', (event, status) => {
  if (operatorWin) operatorWin.webContents.send('output:mediaStatus', status);
});
ipcMain.on('output:tickerDone', () => {
  if (operatorWin) operatorWin.webContents.send('output:tickerDone');
});
// Keys pressed while the output window has focus still drive the show.
ipcMain.on('output:key', (event, key) => {
  if (operatorWin) operatorWin.webContents.send('operator:key', key);
});

// Show summary for the phone remote, stage display and livestream page.
ipcMain.on('show:state', (event, state) => {
  lastShowState = state;
  server.broadcast(state);
});
ipcMain.on('remote:searchResult', (event, { id, results }) => server.resolveSearch(id, results));

// Quick scripture box
ipcMain.on('quick:submit', (event, payload) => {
  if (quickWin && !quickWin.isDestroyed()) quickWin.hide();
  if (operatorWin) operatorWin.webContents.send('quick:scripture', payload);
});
ipcMain.on('quick:close', () => { if (quickWin && !quickWin.isDestroyed()) quickWin.hide(); });
handle('quick:show', () => { showQuickWindow(); return true; });

handle('displays:get', () => displayInfo());
handle('displays:setOutput', (id) => {
  saveSettings({ outputDisplayId: id });
  createOutputWindow();
  return displayInfo();
});
handle('stage:setDisplay', async (id) => {
  saveSettings({ stageDisplayId: id || null });
  await server.start();
  createPageWindow('stage');
  return displayInfo();
});
handle('stream:setDisplay', async (id) => {
  saveSettings({ streamDisplayId: id || null });
  await server.start();
  createPageWindow('stream');
  return displayInfo();
});
handle('output:setVisible', (visible) => {
  outputVisible = !!visible;
  if (!outputWin) createOutputWindow();
  if (outputVisible) {
    const display = pickOutputDisplay();
    if (display) {
      outputWin.setBounds(display.bounds);
      outputWin.setFullScreen(true);
    }
    outputWin.showInactive();
  } else {
    outputWin.hide();
  }
  return displayInfo();
});

handle('server:info', () => serverInfo());
handle('server:setEnabled', async (on) => {
  saveSettings({ remoteEnabled: !!on });
  await server.start();
  return serverInfo();
});
handle('server:newPin', async () => {
  saveSettings({ remotePin: String(crypto.randomInt(1000, 10000)) });
  return serverInfo();
});

handle('update:check', () => checkForUpdate(true));

// ---------- Startup ----------
app.whenReady().then(async () => {
  ensureSeed();
  backupOnce();
  cleanOrphanDecks();
  await server.start();
  createOperatorWindow();
  createOutputWindow();
  if (settings().stageDisplayId) createPageWindow('stage');
  if (settings().streamDisplayId) createPageWindow('stream');
  registerShortcuts();
  screen.on('display-added', onDisplaysChanged);
  screen.on('display-removed', onDisplaysChanged);
  screen.on('display-metrics-changed', onDisplaysChanged);
  // Update notice: a few seconds after start, then every 6 hours. Never downloads or installs.
  setTimeout(() => checkForUpdate(false), 8000);
  setInterval(() => checkForUpdate(false), 6 * 3600 * 1000);
  // Developer self-test hook (used for automated screenshots); inactive in normal use.
  if (process.env.LOGOS_SELFTEST) {
    setTimeout(() => require(process.env.LOGOS_SELFTEST)({ app, wins: () => ({ operatorWin, outputWin, stageWin, streamWin, quickWin }), server, showQuickWindow }), 3500);
  }
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());

// Allow a single copy of the app only; focus the running one.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (operatorWin) {
      if (operatorWin.isMinimized()) operatorWin.restore();
      operatorWin.focus();
    }
  });
}

module.exports = { DATA_DIR };
