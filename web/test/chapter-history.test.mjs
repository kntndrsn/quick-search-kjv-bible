import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeChapterHistory, MAX_RECENT_CHAPTERS, recordChapterVisit, visitAgeLabel } from '../src/chapter-history.js';

test('a revisit promotes only the matching book and chapter and updates its timestamp', () => {
  let visits = recordChapterVisit(null, 43, 3, 10);
  visits = recordChapterVisit(visits, 41, 3, 20);
  visits = recordChapterVisit(visits, 43, 4, 20);
  visits = recordChapterVisit(visits, 43, 3, 30);
  assert.deepEqual(visits, [
    { bookId: 43, chapter: 3, visitedAtMillis: 30 },
    { bookId: 43, chapter: 4, visitedAtMillis: 20 },
    { bookId: 41, chapter: 3, visitedAtMillis: 20 }
  ]);
  assert.deepEqual(decodeChapterHistory(JSON.stringify(visits)), visits);
});

test('recording and restoring both keep only the newest 10 distinct valid chapters', () => {
  assert.equal(MAX_RECENT_CHAPTERS, 10);
  const all = Array.from({ length: 12 }, (_, i) => ({ bookId: 1, chapter: i + 1, visitedAtMillis: i }));
  const recorded = all.reduce((visits, v) => recordChapterVisit(visits, v.bookId, v.chapter, v.visitedAtMillis), []);
  const newestFirst = all.toReversed();
  const expected = newestFirst.slice(0, 10);
  assert.deepEqual(recorded, expected);
  const stored = [null, { ...all[0], bookId: 99 }, { ...all[0], chapter: 51 },
    { ...all[0], visitedAtMillis: '0' }, newestFirst[0], ...newestFirst];
  assert.deepEqual(decodeChapterHistory(JSON.stringify(stored)), expected);
});

test('a deliberate clear is distinguishable from a first launch or unusable history', () => {
  assert.equal(decodeChapterHistory(null), null);
  assert.equal(decodeChapterHistory('[{}]'), null);
  assert.deepEqual(decodeChapterHistory('[]'), []);
  assert.throws(() => decodeChapterHistory('{'), SyntaxError);
  assert.throws(() => decodeChapterHistory('null'), TypeError);
});

test('ages use local calendar days and completed weeks, months, and years', () => {
  const today = new Date(2026, 2, 9, 0, 1);
  for (const [year, month, day, expected] of [
    [2026, 3, 10, 'Today'], [2026, 3, 9, 'Today'], [2026, 3, 8, '1d ago'],
    [2026, 3, 3, '6d ago'], [2026, 3, 2, '1w ago'], [2026, 2, 23, '2w ago'],
    [2026, 2, 10, '3w ago'], [2026, 2, 9, '1m ago'], [2025, 3, 10, '11m ago'],
    [2025, 3, 9, '1y ago'], [2024, 3, 10, '1y ago'], [2023, 3, 9, '3y ago']
  ]) {
    assert.equal(visitAgeLabel(new Date(year, month - 1, day, 23, 59).getTime(), today), expected);
  }
  assert.equal(visitAgeLabel(new Date(2026, 0, 31).getTime(), new Date(2026, 1, 28)), '4w ago');
});
