// Copies browser builds of third-party libraries into src/renderer/vendor
// so the renderer can load them as plain ES modules (no bundler needed).
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const dest = path.join(root, 'src', 'renderer', 'vendor');
fs.mkdirSync(dest, { recursive: true });
const files = [
  ['pdfjs-dist/build/pdf.min.mjs', 'pdf.min.mjs'],
  ['pdfjs-dist/build/pdf.worker.min.mjs', 'pdf.worker.min.mjs']
];
for (const [from, to] of files) {
  try {
    fs.copyFileSync(require.resolve(from, { paths: [root] }), path.join(dest, to));
  } catch (e) {
    console.warn('copy-vendor: could not copy', from, '-', e.message);
  }
}
