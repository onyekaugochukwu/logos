import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { parseBibleText, parseBibleEntries, parseUSFM, detectFormat } from '../src/renderer/lib/bible-formats.mjs';
import { parseReference, clampReference, chapterSlides } from '../src/renderer/lib/bible.mjs';
import { songSlides } from '../src/renderer/lib/lyrics.mjs';

const require = createRequire(import.meta.url);
const importers = require('../src/main/importers.js');

const jn = (b) => b.books[42].chapters[2][15];

test('USFX (eBible.org) with notes and words of Jesus', () => {
  const xml = `<?xml version="1.0"?><usfx><book id="JHN"><h>Johanu</h><c id="3"/><p><v id="16"/>Nitori <wj>Ọlọrun</wj> fẹ́ aráyé<f caller="+">note</f> tó bẹ́ẹ̀.<ve/><v id="17"/>Next &amp; more.<ve/></p></book></usfx>`;
  const { format, bible } = parseBibleText(xml, { id: 'YOR' });
  assert.equal(format, 'usfx');
  assert.equal(jn(bible), 'Nitori Ọlọrun fẹ́ aráyé tó bẹ́ẹ̀.');
  assert.equal(bible.books[42].chapters[2][16], 'Next & more.');
  assert.equal(bible.books[42].name, 'Johanu');
});

test('USFM files with footnotes and \\w markers', () => {
  const usfm = '\\id JHN\n\\h John\n\\c 3\n\\p\n\\v 16 For \\w God|strong="G2316"\\w* so loved\\f + \\fr 3:16 \\ft note\\f* the world.\n\\v 17 For God sent.';
  const b = parseUSFM([usfm]);
  assert.equal(jn(b), 'For God so loved the world.');
  assert.equal(b.books[42].chapters[2][16], 'For God sent.');
});

test('VPL, OSIS, Zefania, OpenSong, CSV and JSON', () => {
  assert.equal(jn(parseBibleText('JHN 3:16 For God so loved the world.\nJHN 3:17 Next.').bible), 'For God so loved the world.');
  const osis = '<osis><osisText><div type="book" osisID="John"><chapter osisID="John.3"><verse osisID="John.3.16" sID="x1"/>For God <note>n</note>so loved.<verse eID="x1"/></chapter></div></osisText></osis>';
  assert.equal(jn(parseBibleText(osis).bible), 'For God so loved.');
  const osis2 = '<osis><verse osisID="John.3.16">Container form.</verse></osis>';
  assert.equal(jn(parseBibleText(osis2).bible), 'Container form.');
  const zef = '<XMLBIBLE biblename="Test"><BIBLEBOOK bnumber="43" bname="Johannes"><CHAPTER cnumber="3"><VERS vnumber="16">Also hat Gott</VERS></CHAPTER></BIBLEBOOK></XMLBIBLE>';
  const z = parseBibleText(zef).bible;
  assert.equal(jn(z), 'Also hat Gott');
  assert.equal(z.name, 'Test');
  const os = '<bible><b n="John"><c n="3"><v n="16">OpenSong verse</v></c></b></bible>';
  assert.equal(jn(parseBibleText(os).bible), 'OpenSong verse');
  assert.equal(jn(parseBibleText('book,chapter,verse,text\n43,3,16,"CSV, with comma"').bible), 'CSV, with comma');
  const sm = JSON.stringify({ translation: 'XYZ: Some Bible', books: [{ name: 'John', chapters: [{ chapter: 3, verses: [{ verse: 16, text: 'JSON verse' }] }] }] });
  const j = parseBibleText(sm).bible;
  assert.equal(jn(j), 'JSON verse');
  assert.equal(j.id, 'XYZ');
  assert.equal(detectFormat('random text'), null);
});

test('zip entries: picks the USFX file', () => {
  const { format } = parseBibleEntries([{ name: 'copr.htm', text: '<html>' }, { name: 'yor_usfx.xml', text: '<usfx><book id="GEN"><c id="1"/><v id="1"/>Li atetekọṣe<ve/></book></usfx>' }]);
  assert.equal(format, 'usfx');
});

test('references in the translation\'s own book names', () => {
  const names = ['Gẹ́nẹ́sísì', ...Array(41).fill('x'), 'Johanu'];
  assert.deepEqual(parseReference('Johanu 3:16', names), { book: 42, chapter: 3, vStart: 16, vEnd: 16 });
  assert.deepEqual(parseReference('john 3 16', names), { book: 42, chapter: 3, vStart: 16, vEnd: 16 });
});

test('song importers: OpenLyrics, OpenSong, SongSelect USR, RTF', () => {
  const ol = `<song xmlns="http://openlyrics.info/namespace/2009/song"><properties><titles><title>Test Hymn</title></titles><authors><author>A. Writer</author></authors><ccliNo>123</ccliNo></properties><lyrics><verse name="v1"><lines>Line one<br/>Line two</lines></verse><verse name="c1"><lines>Chorus line</lines></verse></lyrics></song>`;
  const a = importers.parseOpenLyrics(ol);
  assert.equal(a.title, 'Test Hymn');
  assert.equal(a.lyrics, 'Verse 1\nLine one\nLine two\n\nChorus 1\nChorus line');
  const os = '<song><title>OS Song</title><author>B</author><lyrics>[V1]\n.G   D\n Line a\n Line b\n[C]\n Chorus a</lyrics></song>';
  const b = importers.parseOpenSong(os);
  assert.equal(b.lyrics, 'Verse 1\nLine a\nLine b\n\nChorus\nChorus a');
  const usr = '[File]\nType=SongSelect Import File\n[S A7654321]\nTitle=USR Song\nAuthor=X | Y\nFields=Verse 1/tChorus\nWords=one/ntwo/tthree';
  const c = importers.parseUSR(usr);
  assert.equal(c.ccli, '7654321');
  assert.equal(c.author, 'X, Y');
  assert.equal(c.lyrics, 'Verse 1\none\ntwo\n\nChorus\nthree');
  const rtf = "{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}\\f0 Verse 1\\par Amazing grace\\par how sweet\\'92s the sound\\par}";
  assert.equal(importers.rtfToText(rtf), 'Verse 1\nAmazing grace\nhow sweet’s the sound');
});

test('dual-language song slides', () => {
  const s = songSlides({ lyrics: 'Verse 1\na\nb\n\nChorus\nc', lyrics2: 'Verse 1\nA\nB\n\nChorus\nC' }, 4);
  assert.deepEqual(s.map((x) => x.text2), ['A\nB', 'C']);
});

test('partial Bibles: a missing book is reported, not a crash', () => {
  const { bible } = parseBibleText('<XMLBIBLE><BIBLEBOOK bnumber="43"><CHAPTER cnumber="3"><VERS vnumber="16">Only John</VERS></CHAPTER></BIBLEBOOK></XMLBIBLE>');
  assert.equal(clampReference(bible, { book: 1, chapter: 3, vStart: 1, vEnd: 1 }), null);
  assert.deepEqual(clampReference(bible, { book: 42, chapter: 3, vStart: 16, vEnd: 16 }), { book: 42, chapter: 3, vStart: 16, vEnd: 16 });
});

test('combined verses (The Message style) become one slide with a range', () => {
  const { bible } = parseBibleText('<XMLBIBLE><BIBLEBOOK bnumber="1"><CHAPTER cnumber="1"><VERS vnumber="1">One and two</VERS><VERS vnumber="3">Three</VERS><VERS vnumber="6">Six to eight</VERS><VERS vnumber="8"></VERS></CHAPTER></BIBLEBOOK></XMLBIBLE>');
  const s = chapterSlides(bible, 0, 1, 1, 'MSG');
  assert.deepEqual(s.map((x) => [x.label, x.text]), [['Genesis 1:1–2', 'One and two'], ['Genesis 1:3–5', 'Three'], ['Genesis 1:6–8', 'Six to eight']]);
  assert.equal(s[0].caption, 'Genesis 1:1–2 (MSG)');
});
