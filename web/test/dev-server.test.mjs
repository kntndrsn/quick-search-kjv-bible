import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

test('local dev server sends .gz data raw, like GitHub Pages', async (t) => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
    logLevel: 'silent'
  });
  const http = createHttpServer(vite.middlewares);
  t.after(async () => {
    http.close();
    await vite.close();
  });
  await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve));
  const response = await fetch(`http://127.0.0.1:${http.address().port}/data/manifest.json.gz`, {
    headers: { 'Accept-Encoding': 'gzip', 'If-None-Match': '*' }
  });
  assert.equal(response.status, 200, 'cached copies with the wrong encoding are replaced, not revalidated');
  assert.equal(response.headers.get('content-encoding'), null);
  assert.equal(response.headers.get('content-type'), 'application/gzip');
  const expected = readFileSync(new URL('../public/data/manifest.json.gz', import.meta.url));
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected);
});
