// PowerPoint import helpers.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const JSZip = require('jszip');

function run(cmd, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: timeoutMs, windowsHide: true, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(new Error((stderr || err.message || '').toString().trim()));
      else resolve(stdout.toString());
    });
  });
}

// Exports every slide to PNG through PowerPoint itself (needs Microsoft PowerPoint on Windows).
const PS_SCRIPT = String.raw`
param([string]$InPath, [string]$OutDir)
$ErrorActionPreference = 'Stop'
$app = New-Object -ComObject PowerPoint.Application
$pres = $app.Presentations.Open($InPath, -1, 0, 0)
try {
  $w = 1920
  $h = [int](1920 * $pres.PageSetup.SlideHeight / $pres.PageSetup.SlideWidth)
  $i = 1
  foreach ($s in $pres.Slides) {
    $hidden = $false
    try { $hidden = ($s.SlideShowTransition.Hidden -eq -1) } catch {}
    if (-not $hidden) {
      $file = Join-Path $OutDir ('slide-{0:D3}.png' -f $i)
      $s.Export($file, 'PNG', $w, $h)
      $i++
    }
  }
  Write-Output ('OK ' + ($i - 1))
} finally {
  $pres.Close()
  if ($app.Presentations.Count -eq 0) { $app.Quit() }
}
`;

async function exportWithPowerPoint(file, outDir) {
  const script = path.join(os.tmpdir(), 'logos-pptx-export.ps1');
  fs.writeFileSync(script, PS_SCRIPT);
  await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, path.resolve(file), outDir], 180000);
  return fs.readdirSync(outDir).filter((f) => /^slide-\d+\.png$/.test(f)).sort().map((f) => path.join(outDir, f));
}

function findSoffice() {
  const candidates = [];
  if (process.platform === 'win32') {
    for (const base of [process.env['ProgramFiles'], process.env['ProgramFiles(x86)'], 'C:\\Program Files', 'C:\\Program Files (x86)']) {
      if (base) candidates.push(path.join(base, 'LibreOffice', 'program', 'soffice.exe'));
    }
  } else if (process.platform === 'darwin') {
    candidates.push('/Applications/LibreOffice.app/Contents/MacOS/soffice');
  } else {
    candidates.push('/usr/bin/soffice', '/usr/bin/libreoffice', '/snap/bin/libreoffice');
  }
  return candidates.find((c) => fs.existsSync(c)) || null;
}

async function convertWithLibreOffice(file, outDir) {
  const soffice = findSoffice();
  if (!soffice) return null;
  await run(soffice, ['--headless', '--norestore', '--convert-to', 'pdf', '--outdir', outDir, path.resolve(file)], 180000);
  const pdf = fs.readdirSync(outDir).find((f) => f.toLowerCase().endsWith('.pdf'));
  return pdf ? path.join(outDir, pdf) : null;
}

function decodeXml(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
}

// Pulls the text of each slide (in slide order) out of a .pptx file.
async function extractText(file) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  // Slide order comes from presentation.xml + its relationships.
  const presXml = await zip.file('ppt/presentation.xml').async('string');
  const relsXml = await zip.file('ppt/_rels/presentation.xml.rels').async('string');
  const rels = {};
  for (const m of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = (m[0].match(/Id="([^"]+)"/) || [])[1];
    const target = (m[0].match(/Target="([^"]+)"/) || [])[1];
    if (id && target) rels[id] = target;
  }
  const order = [...presXml.matchAll(/<p:sldId\b[^>]*r:id="([^"]+)"/g)].map((m) => rels[m[1]]).filter(Boolean);
  const out = [];
  for (const target of order) {
    const p = 'ppt/' + target.replace(/^\/?ppt\//, '').replace(/^\.\.\//, '');
    const f = zip.file(p);
    if (!f) continue;
    const xml = await f.async('string');
    const paragraphs = [];
    for (const para of xml.matchAll(/<a:p\b[\s\S]*?<\/a:p>/g)) {
      const runs = [...para[0].matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((r) => decodeXml(r[1]));
      const line = runs.join('').trim();
      if (line) paragraphs.push(line);
    }
    out.push(paragraphs.join('\n'));
  }
  return out;
}

module.exports = { exportWithPowerPoint, convertWithLibreOffice, extractText, findSoffice };

// Mac: Keynote (free on every Mac) opens .key, .pptx and .ppt files and exports a PDF.
async function exportWithKeynote(file, outDir) {
  if (process.platform !== 'darwin') return null;
  if (!fs.existsSync('/Applications/Keynote.app')) return null;
  const out = path.join(outDir, 'slides.pdf');
  const script = `
    set inFile to POSIX file ${JSON.stringify(path.resolve(file))}
    set outFile to POSIX file ${JSON.stringify(out)}
    tell application "Keynote"
      set theDoc to open inFile
      export theDoc to file outFile as PDF
      close theDoc saving no
    end tell`;
  await run('osascript', ['-e', script], 180000);
  return fs.existsSync(out) ? out : null;
}
module.exports.exportWithKeynote = exportWithKeynote;
