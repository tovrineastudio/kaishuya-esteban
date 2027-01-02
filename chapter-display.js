/* Player-facing chapter labels. Internal stage/save identifiers are deliberately unchanged. */
(() => {
  const entries = Object.freeze({
    prologue: Object.freeze({ number: 1, title: '小さな形見', titleEn: 'Small Keepsakes', titleEs: 'Pequeños recuerdos', titlePtBr: 'Pequenas Lembranças', titleZhTw: '小小的遺物', titleKoKr: '작은 유품' }),
    chapter4: Object.freeze({ number: 2, title: '忘れられた居住区', titleEn: 'Forgotten Quarters', titleEs: 'Barrio olvidado', titlePtBr: 'Setor Esquecido', titleZhTw: '被遺忘的居住區', titleKoKr: '잊힌 거주 구역' }),
    arcade: Object.freeze({ number: 3, title: '忘れられたヒーロー', titleEn: 'Forgotten Hero', titleEs: 'Héroe olvidado', titlePtBr: 'Herói Esquecido', titleZhTw: '被遺忘的英雄', titleKoKr: '잊힌 히어로' }),
    freighter: Object.freeze({ number: 4, title: '届けられなかった手紙', titleEn: 'The Undelivered Letter', titleEs: 'La carta sin entregar', titlePtBr: 'A Carta Não Entregue', titleZhTw: '未能送達的信', titleKoKr: '전해지지 못한 편지' }),
  });
  const lang = () => window.gameI18n?.getLang?.() || 'ja';
  const number = id => entries[id]?.number;
  const japanese = id => {
    const l = lang();
    if (l === 'ko-KR') return number(id) ? `제${number(id)}장` : id === 'epilogue' ? '에필로그' : '';
    if (l === 'zh-TW') return number(id) ? `第${number(id)}章` : id === 'epilogue' ? '終章' : '';
    if (l === 'pt-BR' || l === 'es') return number(id) ? `Capítulo ${number(id)}` : id === 'epilogue' ? 'Epílogo' : '';
    if (l === 'en') return number(id) ? `Chapter ${number(id)}` : id === 'epilogue' ? 'Epilogue' : '';
    return number(id) ? `第${number(id)}章` : id === 'epilogue' ? 'エピローグ' : '';
  };
  const english = id => {
    const l = lang();
    if (l === 'pt-BR' || l === 'es') return number(id) ? `CAPÍTULO ${String(number(id)).padStart(2, '0')}` : id === 'epilogue' ? 'EPÍLOGO' : '';
    return number(id) ? `CHAPTER ${String(number(id)).padStart(2, '0')}` : id === 'epilogue' ? 'EPILOGUE' : '';
  };
  const title = id => {
    const l = lang();
    if (l === 'ko-KR') return entries[id]?.titleKoKr || entries[id]?.title || '';
    if (l === 'zh-TW') return entries[id]?.titleZhTw || entries[id]?.title || '';
    if (l === 'pt-BR') return entries[id]?.titlePtBr || entries[id]?.titleEn || entries[id]?.title || '';
    if (l === 'es') return entries[id]?.titleEs || entries[id]?.titleEn || entries[id]?.title || '';
    if (l === 'en') return entries[id]?.titleEn || entries[id]?.title || '';
    return entries[id]?.title || '';
  };
  const name = id => {
    const l = lang();
    if (l === 'ko-KR') return number(id) ? `제${number(id)}장 「${title(id)}」` : id === 'epilogue' ? '에필로그' : '';
    if (l === 'zh-TW') return number(id) ? `第${number(id)}章「${title(id)}」` : id === 'epilogue' ? '終章' : '';
    if (l === 'pt-BR' || l === 'es') return number(id) ? `Cap. ${number(id)}: ${title(id)}` : id === 'epilogue' ? 'Epílogo' : '';
    if (l === 'en') return number(id) ? `Chapter ${number(id)}: ${title(id)}` : id === 'epilogue' ? 'Epilogue' : '';
    return `${japanese(id)}「${title(id)}」`;
  };
  // Convert only presentation strings, never internal scene IDs, storage keys, or branching logic.
  const sceneLabel = label => String(label || '')
    .replace(/CHAPTER 04\b/g, english('chapter4'))
    .replace(/CHAPTER 05\b/g, english('arcade'))
    .replace(/CHAPTER 06\b/g, english('freighter'))
    .replace(/\bEPILOGUE\b/g, (lang() === 'es' || lang() === 'pt-BR') ? 'EPÍLOGO' : 'EPILOGUE');
  window.chapterDisplay = Object.freeze({ entries, number, japanese, english, title, name, sceneLabel });
})();
