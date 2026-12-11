// Logos — main process.
// Owns the two windows (operator console + projector output), the data folder,
// projector/display detection and file imports (media, PowerPoint, PDF, Bibles).

const { app, BrowserWindow, ipcMain, screen, dialog, shell, clipboard, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');
const crypto = require('crypto');
const seed = require('./seed');
const pptx = require('./pptx');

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

const STORE_KEYS = ['settings', 'songs', 'media', 'themes', 'presentations', 'plans'];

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
    if (current === undefined) writeStore(key, defaults[key]);
    else if (key === 'settings') writeStore(key, { ...defaults.settings, ...current, branding: { ...defaults.settings.branding, ...(current.branding || {}) }, uiTheme: { ...defaults.settings.uiTheme, ...(current.uiTheme || {}) } });
  }
}

// One rolling daily backup of the library, kept for 14 days.
function backupOnce() {
  try {
    const stamp = new Date().toISOString().slice(0, 10);
    const target = path.join(dirs.backups, stamp);
    if (fs.existsSync(target)) return;
    fs.mkdirSync(target, { recursive: true });
    for (const key of STORE_KEYS) {
      if (fs.existsSync(storePath(key))) fs.copyFileSync(storePath(key), path.join(target, key + '.json'));
    }
    const all = fs.readdirSync(dirs.backups).sort();
    while (all.length > 14) fs.rmSync(path.join(dirs.backups, all.shift()), { recursive: true, force: true });
  } catch (e) {
    console.warn('backup failed', e);
  }
}

// ---------- Windows ----------
let operatorWin = null;
let outputWin = null;
let outputVisible = true;
let lastOutputState = null;

function settings() { return readStore('settings') || seed.defaults().settings; }

function pickOutputDisplay() {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  const wanted = settings().outputDisplayId;
  if (wanted === 'window') return null; // user chose the test window
  if (wanted != null) {
    const d = displays.find((x) => String(x.id) === String(wanted));
    if (d) return d;
  }
  return displays.find((d) => d.id !== primary.id) || null;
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
    outputVisible
  };
}

function createOperatorWindow() {
  operatorWin = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    title: 'Logos',
    backgroundColor: '#F3F2EE',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true
    }
  });
  operatorWin.removeMenu();
  operatorWin.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  operatorWin.once('ready-to-show', () => {
    operatorWin.maximize();
    operatorWin.show();
  });
  operatorWin.on('closed', () => {
    operatorWin = null;
    if (outputWin) outputWin.destroy();
    app.quit();
  });
  // Never navigate away from the app if a link or file is dropped on the window.
  operatorWin.webContents.on('will-navigate', (e) => e.preventDefault());
  operatorWin.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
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
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  });
  outputWin.removeMenu();
  outputWin.loadFile(path.join(__dirname, '..', 'renderer', 'output.html'));
  outputWin.webContents.on('will-navigate', (e) => e.preventDefault());
  outputWin.once('ready-to-show', () => {
    if (!outputVisible) return;
    if (display) {
      outputWin.setBounds(display.bounds);
      outputWin.setFullScreen(true);
      outputWin.showInactive();
    } else {
      outputWin.showInactive();
    }
  });
  outputWin.on('closed', () => {
    outputWin = null;
    if (operatorWin) sendDisplays();
  });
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
  }, 600);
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
        const buf = Buffer.alloc(400);
        fs.readSync(fd, buf, 0, 400, 0);
        fs.closeSync(fd);
        const head = buf.toString('utf8');
        const id = (head.match(/"id"\s*:\s*"([^"]+)"/) || [])[1] || f.replace(/\.json$/, '');
        const name = (head.match(/"name"\s*:\s*"([^"]+)"/) || [])[1] || id;
        list.push({ id, name, file: path.join(dir, f), builtin });
      } catch (e) {
        console.warn('bad bible file', f, e);
      }
    }
  }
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

handle('dialog:open', async (opts) => {
  const res = await dialog.showOpenDialog(operatorWin, opts);
  return res.canceled ? [] : res.filePaths;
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

handle('branding:setLogo', (src) => {
  const ext = path.extname(src).toLowerCase() || '.png';
  const dest = path.join(dirs.branding, 'logo-' + Date.now() + ext);
  fs.copyFileSync(src, dest);
  return dest;
});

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

handle('presentation:deleteDir', (dir) => {
  if (dir && path.resolve(dir).startsWith(path.resolve(dirs.presentations) + path.sep)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return true;
});

// Convert a PowerPoint/Keynote-ish file. Order of attempts:
//   1. Microsoft PowerPoint (Windows) — exact look, each slide exported as a PNG.
//   2. LibreOffice — converted to PDF; the renderer turns the PDF pages into images.
//   3. Text only — slide text pulled straight out of the .pptx file.
handle('presentation:convert', async (file) => {
  const ext = path.extname(file).toLowerCase();
  const { id, dir } = newPresentationDir();
  let texts = [];
  if (ext === '.pptx') {
    try {
      texts = await pptx.extractText(file);
    } catch (e) {
      console.warn('text extraction failed', e);
    }
  }
  if (process.platform === 'win32') {
    try {
      const slides = await pptx.exportWithPowerPoint(file, dir);
      if (slides.length) return { id, dir, method: 'powerpoint', slides, texts };
    } catch (e) {
      console.warn('PowerPoint export failed:', e.message);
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
// Keys pressed while the output window has focus still drive the show.
ipcMain.on('output:key', (event, key) => {
  if (operatorWin) operatorWin.webContents.send('operator:key', key);
});

handle('displays:get', () => displayInfo());
handle('displays:setOutput', (id) => {
  const s = settings();
  s.outputDisplayId = id;
  writeStore('settings', s);
  createOutputWindow();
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

// ---------- Startup ----------
app.whenReady().then(() => {
  ensureSeed();
  backupOnce();
  createOperatorWindow();
  createOutputWindow();
  screen.on('display-added', onDisplaysChanged);
  screen.on('display-removed', onDisplaysChanged);
  screen.on('display-metrics-changed', onDisplaysChanged);
  // Developer self-test hook (used for automated screenshots); inactive in normal use.
  if (process.env.LOGOS_SELFTEST) {
    setTimeout(() => require(process.env.LOGOS_SELFTEST)({ app, wins: () => ({ operatorWin, outputWin }) }), 3500);
  }
});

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
