/* Shared JA/EN/ES/PT-BR/ZH-TW/KO-KR language controller for Salvager Esteban (回収屋エステバン).
 * Stores `lang: 'ja' | 'en' | 'es' | 'pt-BR' | 'zh-TW' | 'ko-KR'` inside existing `orbital-salvage-settings-v1`
 * without altering save keys, progress data, or internal identifiers.
 */
(() => {
  'use strict';

  const SETTINGS_KEY = 'orbital-salvage-settings-v1';
  const VALID = new Set(['ja', 'en', 'es', 'pt-BR', 'zh-TW', 'ko-KR']);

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
      document.title = currentLang === 'ko-KR'
        ? '회수꾼 에스테반'
        : currentLang === 'zh-TW'
          ? '回收屋艾斯特班'
          : currentLang === 'pt-BR'
            ? 'Esteban, o Recuperador'
            : currentLang === 'es'
              ? 'Esteban el Recuperador'
              : currentLang === 'en'
                ? 'Salvager Esteban'
                : '回収屋エステバン';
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

  const SPEAKER_ES = {
    'エステバン': 'Esteban',
    'ナナ': 'Nana',
    '依頼人': 'Clienta',
    '男の子': 'Niño',
    '老婦人': 'Anciana',
    '効果音': 'SFX',
    'スキャン': 'Escáner',
    '調査': 'Inspección',
    'ヒーロー': 'Héroe',
  };

  const SPEAKER_PT_BR = {
    'エステバン': 'Esteban',
    'ナナ': 'Nana',
    '依頼人': 'Cliente',
    '男の子': 'Menino',
    '老婦人': 'Senhora',
    '効果音': 'SFX',
    'スキャン': 'Scanner',
    '調査': 'Inspeção',
    'ヒーロー': 'Herói',
  };

  const SPEAKER_ZH_TW = {
    'エステバン': '艾斯特班',
    'ナナ': '娜娜',
    '依頼人': '委託人',
    '男の子': '小男孩',
    '老婦人': '老婦人',
    '効果音': '音效',
    'スキャン': '掃描',
    '調査': '調查',
    'ヒーロー': '英雄',
  };

  const SPEAKER_KO_KR = {
    'エステバン': '에스테반',
    'ナナ': '나나',
    '依頼人': '의뢰인',
    '男の子': '소년',
    '老婦人': '노부인',
    '効果音': '효과음',
    'スキャン': '스캔',
    '調査': '조사',
    'ヒーロー': '히어로',
  };

  function getLang() {
    return currentLang;
  }

  function isEn() {
    return currentLang === 'en';
  }

  function isEs() {
    return currentLang === 'es';
  }

  function isPtBr() {
    return currentLang === 'pt-BR';
  }

  function isZhTw() {
    return currentLang === 'zh-TW';
  }

  function isKoKr() {
    return currentLang === 'ko-KR';
  }

  function isLatin() {
    return currentLang === 'en' || currentLang === 'es' || currentLang === 'pt-BR';
  }

  function t(ja, en, es, ptBr, zhTw, koKr) {
    if (currentLang === 'ko-KR') return koKr !== undefined ? koKr : ja;
    if (currentLang === 'zh-TW') return zhTw !== undefined ? zhTw : ja;
    if (currentLang === 'pt-BR') return ptBr !== undefined ? ptBr : en;
    if (currentLang === 'es') return es !== undefined ? es : en;
    if (currentLang === 'en') return en;
    return ja;
  }

  function speaker(who) {
    if (!who) return '';
    if (currentLang === 'ko-KR') return SPEAKER_KO_KR[who] || who;
    if (currentLang === 'zh-TW') return SPEAKER_ZH_TW[who] || who;
    if (currentLang === 'pt-BR') return SPEAKER_PT_BR[who] || SPEAKER_EN[who] || who;
    if (currentLang === 'es') return SPEAKER_ES[who] || SPEAKER_EN[who] || who;
    if (currentLang === 'en') return SPEAKER_EN[who] || who;
    return who;
  }

  function speakerRole(who) {
    if (who === 'ナナ' || who === 'Nana' || who === '娜娜' || who === '나나') return 'nana';
    if (who === 'エステバン' || who === 'Esteban' || who === '艾斯特班' || who === '에스테반') return 'esteban';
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
    isEs,
    isPtBr,
    isZhTw,
    isKoKr,
    isLatin,
    t,
    speaker,
    speakerRole,
    setLang,
    applyDocumentLang,
  });
})();
