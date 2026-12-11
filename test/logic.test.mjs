import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseQuery, matches, highlight, searchList, snippet } from '../src/renderer/lib/search.mjs';
import { parseReference, buildIndex, searchVerses, chapterSlides, resolveBook } from '../src/renderer/lib/bible.mjs';
import { cleanPasted, parseSections, sectionsToSlides, labelCode } from '../src/renderer/lib/lyrics.mjs';

const kjv = JSON.parse(fs.readFileSync(new URL('../data/bibles/kjv.json', import.meta.url), 'utf8'));
const index = buildIndex(kjv);

test('partial keyword search: "Elo" finds Eloi, belong and more', () => {
  const { total, results } = searchVerses(index, 'Elo');
  assert.ok(total > 50, 'expected many hits, got ' + total);
  const texts = results.map((r) => r.text.toLowerCase());
  assert.ok(texts.some((t) => t.includes('eloi')), 'Eloi missing');
  assert.ok(texts.some((t) => t.includes('belong')), 'belong missing');
});

test('several words must all appear, quotes keep phrases together', () => {
  const both = searchVerses(index, 'loved world').results;
  assert.ok(both.some((v) => v.b === 42 && v.c === 3 && v.v === 16));
  const phrase = searchVerses(index, '"so loved the world"').results;
  assert.equal(phrase.length, 1);
  const excl = searchVerses(index, 'shepherd -lord');
  assert.ok(excl.results.every((v) => !v.norm.includes('lord')));
});

test('search ignores case, accents and curly quotes', () => {
  assert.ok(matches('Jesús saved me', 'jesus'));
  assert.ok(matches('’Twas grace', "'twas"));
  assert.equal(highlight('Elohim and Eloi', 'elo'), '<mark>Elo</mark>him and <mark>Elo</mark>i');
  assert.ok(snippet('a long line with the word belong inside it', 'elo').includes('<mark>elo</mark>'));
});

test('searchList ranks title matches first', () => {
  const songs = [
    { title: 'Abide with Me', lyrics: 'grace' },
    { title: 'Amazing Grace', lyrics: 'sweet sound' }
  ];
  const r = searchList(songs, 'grace', (s) => [{ text: s.title, weight: 3 }, { text: s.lyrics, weight: 1 }]);
  assert.equal(r[0].item.title, 'Amazing Grace');
});

test('reference parsing', () => {
  assert.deepEqual(parseReference('jn 3 16'), { book: 42, chapter: 3, vStart: 16, vEnd: 16 });
  assert.deepEqual(parseReference('John 3:16-18'), { book: 42, chapter: 3, vStart: 16, vEnd: 18 });
  assert.deepEqual(parseReference('1 cor 13:4-7'), { book: 45, chapter: 13, vStart: 4, vEnd: 7 });
  assert.deepEqual(parseReference('1cor13'), { book: 45, chapter: 13, vStart: null, vEnd: null });
  assert.deepEqual(parseReference('ps 23'), { book: 18, chapter: 23, vStart: null, vEnd: null });
  assert.deepEqual(parseReference('Psalm 23.1'), { book: 18, chapter: 23, vStart: 1, vEnd: 1 });
  assert.deepEqual(parseReference('second kings 2:11'), { book: 11, chapter: 2, vStart: 11, vEnd: 11 });
  assert.deepEqual(parseReference('II Tim 3 16'), { book: 54, chapter: 3, vStart: 16, vEnd: 16 });
  assert.deepEqual(parseReference('rev 22:21'), { book: 65, chapter: 22, vStart: 21, vEnd: 21 });
  assert.deepEqual(parseReference('song 2:4'), { book: 21, chapter: 2, vStart: 4, vEnd: 4 });
  assert.deepEqual(parseReference('genesis'), { book: 0 });
  assert.equal(parseReference('elo'), null);
  assert.equal(parseReference('grace'), null);
  assert.equal(resolveBook('phil'), 49);
  assert.equal(resolveBook('philem'), 56);
  assert.equal(resolveBook('jo'), -1); // ambiguous
});

test('chapter slides', () => {
  const s = chapterSlides(kjv, 42, 3, 1, 'KJV');
  assert.equal(s.length, 36);
  assert.equal(s[15].caption, 'John 3:16 (KJV)');
  const two = chapterSlides(kjv, 18, 23, 2, 'KJV');
  assert.equal(two.length, 3);
  assert.ok(two[0].text.startsWith('1 The LORD is my shepherd'));
});

test('pasted lyrics: labels, chords and website junk', () => {
  const pasted = `[Verse 1]\r\nG        D\r\nFirst line here\r\nSecond line here\r\n[Chorus]\r\nChorus line one\r\nChorus line two\r\n\r\n\r\n\r\nThird verse line\r\nAnother line\r\n\r\nChorus line one\r\nChorus line two\r\nCCLI Song # 1234567\r\n© 2020 Someone\r\nYou might also like`;
  const { text, meta } = cleanPasted(pasted);
  assert.equal(meta.ccli, '1234567');
  assert.ok(meta.copyright.startsWith('©'));
  assert.ok(!text.includes('G        D'));
  const sections = parseSections(text);
  assert.deepEqual(sections.map((s) => s.label), ['Verse 1', 'Chorus', 'Verse 2', 'Chorus']);
  assert.equal(labelCode('Verse 2'), 'V2');
  assert.equal(labelCode('Pre-Chorus'), 'PC');
});

test('long sections split evenly into slides', () => {
  const sections = parseSections('Verse 1\na\nb\nc\nd\ne\nf');
  const slides = sectionsToSlides(sections, 4);
  assert.deepEqual(slides.map((s) => s.text.split('\n').length), [3, 3]);
  assert.equal(slides[0].label, 'Verse 1 (1/2)');
});
