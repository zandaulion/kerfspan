import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { versionedWeb } from '../server/serve-sw.js';

const webDirectory = () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'kerfspan-web-'));
  fs.writeFileSync(path.join(directory, 'index.html'),
    '<head><link rel="canonical" href="/"><title>Kerfspan</title></head>');
  return directory;
};

const shellOf = (middleware) => {
  let body = null;
  middleware.sendShell({ type() {}, setHeader() {}, send(value) { body = value; } });
  return body;
};

test('the shell names the public base as its canonical address', () => {
  const shell = shellOf(versionedWeb(webDirectory(), { canonicalBase: 'https://kerfspan.example' }));
  assert.match(shell, /<link rel="canonical" href="https:\/\/kerfspan\.example\/">/);
  assert.doesNotMatch(shell, /href="\/"/);
});

test('without a public base the canonical stays relative to the serving host', () => {
  const shell = shellOf(versionedWeb(webDirectory()));
  assert.match(shell, /<link rel="canonical" href="\/">/);
});

test('the canonical address is escaped as an attribute value', () => {
  const shell = shellOf(versionedWeb(webDirectory(), { canonicalBase: 'https://a.example/?x="y"&z' }));
  assert.match(shell, /href="https:\/\/a\.example\/\?x=&quot;y&quot;&amp;z\/"/);
});

test('the shipped shell carries the relative canonical link the server rewrites', () => {
  const shipped = fs.readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  assert.ok(shipped.includes('<link rel="canonical" href="/">'));
});
