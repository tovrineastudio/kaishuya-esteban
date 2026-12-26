/* Shared JA/EN language controller for Salvager Esteban (回収屋エステバン).
 * Stores `lang: 'ja' | 'en'` inside existing `orbital-salvage-settings-v1`
 * without altering save keys, progress data, or internal identifiers.
 */
(() => {
  'use strict';

  const SETTINGS_KEY = 'orbital-salvage-settings-v1';
  const VALID = new Set(['ja', 'en']);

  function readStoredLang() {
    try {
      const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      if (raw && VALID.has(raw.lang)) return raw.lang;
    } catch (_) {}
    return 'ja';
  }

  function writeStoredLang(lang) {
    try {
      let current = {};
      try {
        const parsed = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
        if (parsed && typeof parsed === 'object') current = parsed;
      } catch (_) {}
      current.lang = lang;
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(current));
      return true;
    } catch (_) {
      return false;
    }
  }

  let currentLang = readStoredLang();

  function applyDocumentLang(lang) {
    currentLang = VALID.has(lang) ? lang : 'ja';
    try {
      document.documentElement.lang = currentLang;
      document.documentElement.dataset.lang = currentLang;
    } catch (_) {}
    try {
      document.title = currentLang === 'en' ? 'Salvager Esteban' : '回収屋エステバン';
    } catch (_) {}
  }

  const SPEAKER_EN = {
    'エステバン': 'Esteban',
    'ナナ': 'Nana',
    '依頼人': 'Client',
    '男の子': 'Boy',
    '老婦人': 'Old Woman',
    '効果音': 'SFX',
    'スキャン': 'Scan',
    '調査': 'Inspect',
    'ヒーロー': 'Hero',
  };

  function getLang() {
    return currentLang;
  }

  function isEn() {
    return currentLang === 'en';
  }

  function t(ja, en) {
    return currentLang === 'en' ? en : ja;
  }

  function speaker(who) {
    if (!who) return '';
    return currentLang === 'en' ? (SPEAKER_EN[who] || who) : who;
  }

  function speakerRole(who) {
    if (who === 'ナナ' || who === 'Nana') return 'nana';
    if (who === 'エステバン' || who === 'Esteban') return 'esteban';
    return 'scan';
  }

  function notifyCounterpart(lang) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'orbital-lang-state', lang }, location.origin);
      }
      const frame = document.getElementById('game-frame');
      if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({ type: 'orbital-lang-state', lang }, location.origin);
      }
    } catch (_) {}
  }

  function emitChange(lang) {
    try {
      window.dispatchEvent(new CustomEvent('orbital-lang-change', { detail: { lang } }));
    } catch (_) {}
  }

  function setLang(nextLang, options = {}) {
    const normalized = VALID.has(nextLang) ? nextLang : 'ja';
    writeStoredLang(normalized);
    applyDocumentLang(normalized);
    notifyCounterpart(normalized);
    emitChange(normalized);
    if (options.reload) {
      window.location.reload();
    }
    return normalized;
  }

  window.addEventListener('message', e => {
    if (e.origin !== location.origin) return;
    if (e.data?.type === 'orbital-lang-state' && VALID.has(e.data.lang)) {
      if (e.data.lang !== currentLang) {
        writeStoredLang(e.data.lang);
        applyDocumentLang(e.data.lang);
        emitChange(e.data.lang);
      }
    }
  });

  window.addEventListener('storage', e => {
    if (e.key !== SETTINGS_KEY) return;
    const next = readStoredLang();
    if (next !== currentLang) {
      applyDocumentLang(next);
      emitChange(next);
    }
  });

  applyDocumentLang(currentLang);
  notifyCounterpart(currentLang);

  window.gameI18n = Object.freeze({
    getLang,
    isEn,
    t,
    speaker,
    speakerRole,
    setLang,
    applyDocumentLang,
  });
})();
