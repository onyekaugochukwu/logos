// Converts public-domain Bible source files into data/bibles/*.json.
// Sources: github.com/seven1m/open-bibles and github.com/scrollmapper/bible_databases.
// Usage: node scripts/build-bibles.mjs <folder with the downloaded source files>
import fs from 'node:fs';
import path from 'node:path';
import { parseBibleText } from '../src/renderer/lib/bible-formats.mjs';
import { BOOKS } from '../src/renderer/lib/bible.mjs';

const SRC = process.argv[2] || '/tmp/bibles';
const OUT = new URL('../data/bibles/', import.meta.url);

// Note: DRA follows the Latin Vulgate numbering for Psalms (e.g. its Psalm 22 is Psalm 23 elsewhere).
const LIST = [
  // KJV (data/bibles/kjv.json) comes from github.com/thiagobodruk/bible and is kept as is.
  ['eng-asv.zefania.xml', 'ASV', 'American Standard Version (1901)'],
  ['eng-bbe.usfx.xml', 'BBE', 'Bible in Basic English'],
  ['eng-bsb.usfx.xml', 'BSB', 'Berean Standard Bible'],
  ['eng-darby.zefania.xml', 'DARBY', 'Darby Bible'],
  ['eng-dra.usfx.xml', 'DRA', 'Douay-Rheims 1899 American Edition'],
  ['eng-web.usfx.xml', 'WEB', 'World English Bible'],
  ['eng-gb-webbe.usfx.xml', 'WEBBE', 'World English Bible (British Edition)'],
  ['YLT.json', 'YLT', "Young's Literal Translation (1898)"]
];

for (const [file, id, name] of LIST) {
  const p = path.join(SRC, file);
  if (!fs.existsSync(p)) { console.warn('missing', file); continue; }
  const { format, bible } = parseBibleText(fs.readFileSync(p, 'utf8'), { id, name });
  // English book names everywhere so captions are consistent.
  const out = { id, name, language: 'en', publicDomain: true, copyright: 'Public domain', books: bible.books.map((b, i) => ({ name: BOOKS[i], chapters: b.chapters })) };
  fs.writeFileSync(new URL(id.toLowerCase() + '.json', OUT), JSON.stringify(out));
  const missing = out.books.filter((b) => !b.chapters.length).map((b) => b.name);
  console.log(id.padEnd(6), format.padEnd(8), String(bible.verseCount).padStart(6), 'verses', missing.length ? 'missing: ' + missing.join(', ') : '', '| Jn 3:16 =', out.books[42].chapters[2][15].slice(0, 70));
}
