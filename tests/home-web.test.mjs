import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('index.html');
const js = read('home-web.js');
const css = read('home-web.css');
const sw = read('sw.js');

test('sem painel web nem acesso ao DOM da Home abaixo de 768 px', () => {
  const events = [];
  const matchMedia = query => ({
    matches: false,
    addEventListener(name) { events.push([name, query]); }
  });
  runInNewContext(js, {document:{readyState:'complete'}, matchMedia});
  assert.deepEqual(events, [['change', '(min-width: 768px)']]);
  assert.match(html, /href="\/home-web\.css\?[^"]+" media="\(min-width: 768px\)"/);
});

test('as faixas da grade web vão de três a seis colunas', () => {
  const ranges = [...css.matchAll(/@media [^{]*?\(min-width:\s*(\d+)px\)\s*\{[^@]*?--hw-cols:\s*(\d+)/g)]
    .map(([,min,cols]) => [+min,+cols]);
  assert.deepEqual(ranges, [[768,3],[1024,4],[1440,5],[1920,6]]);
  assert.match(css,/grid-template-columns:repeat\(var\(--hw-cols\),minmax\(0,1fr\)\)/);
});

test('CSS e JS da Home têm a mesma versão no HTML, sem cache offline', () => {
  const versions=[];
  for (const file of ['home-web.js', 'home-web.css']) {
    const asset = html.split('/' + file + '?v=')[1]?.split('"')[0];
    assert.ok(asset);
    versions.push(asset);
  }
  assert.equal(versions[0],versions[1]);
  assert.doesNotMatch(sw,/caches\.open|cache\.put|addAll\s*\(/);
  assert.ok(html.indexOf('/home-web.js?') > html.indexOf('/formulas-infantis.js?'));
});
