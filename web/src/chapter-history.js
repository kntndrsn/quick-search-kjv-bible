import { bookById } from './books.js';

export const MAX_RECENT_CHAPTERS = 10;

export function recordChapterVisit(visits, bookId, chapter, visitedAtMillis = Date.now()) {
  const others = (visits ?? []).filter((visit) => visit.bookId !== bookId || visit.chapter !== chapter);
  return [{ bookId, chapter, visitedAtMillis }, ...others].slice(0, MAX_RECENT_CHAPTERS);
}

// Only an explicitly saved empty list means "cleared"; missing history seeds the resumed chapter.
export function decodeChapterHistory(stored) {
  if (stored === null) return null;
  const entries = JSON.parse(stored);
  if (!Array.isArray(entries)) throw new TypeError('Expected a list of chapter visits');
  if (!entries.length) return [];
  const visits = [];
  for (const entry of entries) {
    const { bookId, chapter, visitedAtMillis } = entry ?? {};
    const book = bookById(bookId);
    if (book.id !== bookId || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapterCount ||
        !Number.isSafeInteger(visitedAtMillis) || !Number.isFinite(new Date(visitedAtMillis).getTime())) {
      console.warn('Ignoring malformed stored chapter visit');
      continue;
    }
    if (visits.some((visit) => visit.bookId === bookId && visit.chapter === chapter)) continue;
    visits.push({ bookId, chapter, visitedAtMillis });
    if (visits.length === MAX_RECENT_CHAPTERS) break;
  }
  return visits.length ? visits : null;
}

function localDayNumber(date) {
  // Compare calendar dates, not elapsed 24-hour intervals across a DST change.
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000);
}

export function visitAgeLabel(visitedAtMillis, today = new Date()) {
  const visit = new Date(visitedAtMillis);
  const days = localDayNumber(today) - localDayNumber(visit);
  if (days <= 0) return 'Today';
  if (days < 7) return `${days}d ago`;
  const months = (today.getFullYear() - visit.getFullYear()) * 12 + today.getMonth() - visit.getMonth()
    - (today.getDate() < visit.getDate() ? 1 : 0);
  if (months < 1) return `${Math.floor(days / 7)}w ago`;
  if (months < 12) return `${months}m ago`;
  return `${Math.floor(months / 12)}y ago`;
}
