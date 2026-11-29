export const PREFS_KEY = 'kjv-web-prefs';
// Applying an update reloads every open tab at once, so each tab restores its own place from
// sessionStorage, which is per tab and survives reloads. The shared copy only seeds new tabs.
export const TAB_POSITION_KEY = 'kjv-web-tab-position';

const local = () => localStorage;
const session = () => sessionStorage;

function read(storage, key) {
  try {
    const value = JSON.parse(storage().getItem(key));
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

export function loadPrefs(shared = local, tab = session) {
  return { ...read(shared, PREFS_KEY), ...read(tab, TAB_POSITION_KEY) };
}

export function rememberTabPosition({ bookId, chapter, scrollVerse, highlightedVerse }, tab = session) {
  try {
    tab().setItem(TAB_POSITION_KEY, JSON.stringify({ bookId, chapter, scrollVerse, highlightedVerse }));
  } catch (error) {
    console.warn("Could not keep this tab's reading position", error);
  }
}

export function savePrefs(prefs, shared = local, tab = session) {
  rememberTabPosition(prefs, tab);
  shared().setItem(PREFS_KEY, JSON.stringify(prefs));
}
