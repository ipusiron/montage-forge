const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.resolve(__dirname, '..', name), 'utf8');
const site = 'https://ipusiron.github.io/montage-forge/';
const repo = 'https://github.com/ipusiron/montage-forge';
const html = read('index.html');

test('Day142 has bilingual instructions, working relative links and attribution', () => {
  const ja = read('README.md');
  assert.match(ja, /^<!--\n---\nid: day142\nslug: montage-forge\n/);
  for (const [lang, doc] of [['ja', ja], ['en', read('README.en.md')]]) {
    assert.ok(doc.includes(site + '?lang=' + lang));
    assert.ok(doc.includes(repo));
    assert.ok(doc.includes('(SOURCES.md)') && doc.includes('(LICENSE)'));
    const title = doc.match(/^# Montage Forge - (.+)$/m)[1];
    assert.ok(ja.includes('subtitle_' + lang + ': "' + title + '"'));
    assert.ok(read('studio.js').includes(title));
    for (const [, link] of doc.matchAll(/\]\((?!https?:|#)([^)\s]+)\)/g)) {
      assert.ok(fs.statSync(path.resolve(__dirname, '..', link.split('#')[0])).isFile());
    }
  }
});

test('Pages loads local assets and provides safe footer links', () => {
  assert.ok(html.includes('property="og:image" content="' + site + 'assets/screenshot.png"'));
  for (const [, file] of html.matchAll(/<(?:link|script) [^>]*?(?:href|src)="([^"]+)"/g)) {
    assert.ok(fs.statSync(path.resolve(__dirname, '..', file)).isFile());
  }
  for (const source of [html, read('studio.js')]) {
    assert.ok(source.includes(repo + '" target="_blank" rel="noopener noreferrer"'));
    assert.match(source, /https:\/\/hackinglab\.online\/[^"]*" target="_blank" rel="noopener noreferrer"/);
  }
});
