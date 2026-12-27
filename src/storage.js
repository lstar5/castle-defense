// Persistent settings (best wave, mute, tutorial seen). Safe if storage is blocked.
const KEY = 'castleKeep.v1';
const DEFAULTS = { best: 0, muted: false, seenHelp: false };

export function loadSave() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function writeSave(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* private mode or storage full: ignore */
  }
}
