import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/index.js';

test('public crawler policy and sitemap are served as files, not the SPA shell', async () => {
  const app = await createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const robots = await fetch(base + '/robots.txt');
    assert.equal(robots.status, 200);
    assert.match(robots.headers.get('content-type'), /^text\/plain/);
    const rules = await robots.text();
    assert.match(rules, /^User-agent: \*$/m);
    assert.match(rules, /^Allow: \/$/m);
    assert.doesNotMatch(rules, /^Disallow: \/$/m);
    assert.match(rules, /^Disallow: \/admin\/$/m);
    assert.match(rules, /^Disallow: \/api\/$/m);
    assert.match(rules, /^Allow: \/api\/products$/m);
    const sitemap = await fetch(base + '/sitemap.xml');
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.headers.get('content-type'), /xml/);
    assert.match(await sitemap.text(), /<loc>https:\/\/market-hub-demo\.onrender\.com\/<\/loc>/);
    assert.equal((await fetch(base + '/google56fb8e031072b8ec.html')).status, 200);
    assert.equal((await fetch(base + '/api/admin/data')).status, 401);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
