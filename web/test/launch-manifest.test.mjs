import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('system splash variants install the same web app with the matching launch colors', () => {
  const load = (name) => JSON.parse(readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8'));
  const { theme_color, background_color, ...app } = load('manifest.webmanifest');
  assert.equal(theme_color, '#FAF8F5');
  assert.equal(background_color, theme_color);
  assert.deepEqual(load('manifest-dark.webmanifest'), {
    ...app, theme_color: '#121316', background_color: '#121316'
  });
});
