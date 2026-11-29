import assert from 'node:assert/strict';
import test from 'node:test';
import { loadPrefs, PREFS_KEY, rememberTabPosition, savePrefs, TAB_POSITION_KEY } from '../src/prefs.js';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value))
  };
}

const prefs = (bookId, chapter, scrollVerse, extra = {}) => ({
  bookId, chapter, scrollVerse, highlightedVerse: null, textScale: 1, theme: 'system', ...extra
});

test('tabs reloaded together each restore their own place, not the last saved one', () => {
  const shared = memoryStorage();
  const tabA = memoryStorage();
  const tabB = memoryStorage();
  savePrefs(prefs(1, 5, 7), () => shared, () => tabA);
  savePrefs(prefs(43, 3, 16, { highlightedVerse: 16 }), () => shared, () => tabB);
  // Both tabs save on pagehide during the update reload; tab A writes the shared copy last.
  savePrefs(prefs(1, 5, 7), () => shared, () => tabA);

  assert.deepEqual(loadPrefs(() => shared, () => tabA), prefs(1, 5, 7));
  assert.deepEqual(loadPrefs(() => shared, () => tabB), prefs(43, 3, 16, { highlightedVerse: 16 }));
});

test('a new tab starts at the last saved place and settings are shared', () => {
  const shared = memoryStorage();
  savePrefs(prefs(19, 23, 1), () => shared, () => memoryStorage());
  savePrefs(prefs(1, 1, 1, { textScale: 1.5, theme: 'dark' }), () => shared, () => memoryStorage());
  const tab = memoryStorage();
  rememberTabPosition(prefs(19, 23, 4), () => tab);

  assert.deepEqual(loadPrefs(() => shared, () => memoryStorage()), prefs(1, 1, 1, { textScale: 1.5, theme: 'dark' }));
  assert.deepEqual(loadPrefs(() => shared, () => tab), prefs(19, 23, 4, { textScale: 1.5, theme: 'dark' }));
  assert.deepEqual(Object.keys(JSON.parse(tab.getItem(TAB_POSITION_KEY))), ['bookId', 'chapter', 'scrollVerse', 'highlightedVerse']);
});

test('unreadable or blocked storage falls back to defaults', (t) => {
  t.mock.method(console, 'warn', () => {});
  const shared = memoryStorage();
  shared.setItem(PREFS_KEY, '{broken');
  const blocked = () => { throw new DOMException('denied', 'SecurityError'); };

  assert.deepEqual(loadPrefs(() => shared, blocked), {});
  assert.deepEqual(loadPrefs(blocked, blocked), {});
  savePrefs(prefs(2, 3, 4), () => shared, blocked);
  assert.deepEqual(loadPrefs(() => shared, blocked), prefs(2, 3, 4));
});
