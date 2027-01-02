/* A deliberately image-independent chapter-flow prototype.
   Replace stage artwork and story slides here as production assets arrive. */
(() => {
  'use strict';
  const root = () => document.getElementById('storyRoot');
  // Legacy scene IDs contain .png and are persisted in saves. Convert only the displayed URL.
  const publicImagePath = path => typeof path === 'string' ? path.replace(/\.png$/, '.webp') : path;
  const chapterFour = () => document.getElementById('gameApp');
  const openingStill = './opening-transport.png'; // 1672 x 941, supplied opening still.
  const deliveryStill = './prologue-keepsakes.png';
  const memoryStill = './prologue-memory.png';
  const capsuleStill = './interlude-capsule.png';
  const nanaMeetingStill = './interlude-nana.png';
  const ch4ArrivalStill = './ch4-arrival.png'; // スチル①「捨てられた街」
  const ch4ReturnStill = './ch4-teddy-return.png'; // スチル②「大切なもの」
  const ch4AfterStill = './ch4-aftermath.png'; // スチル③「小さな疑問」
  // 第5章の素材は後日差し替え。画像未登録時は共通ノベル背景を使用。
  const ch5OpeningStill = './ch5-opening.png';
  const ch5HeroStill = './ch5-hero.png';
  const ch5AccidentStill = './ch5-accident.png';
  const ch6ArrivalStill = './ch6-arrival.png'; // スチル①「眠れる輸送船」
  const ch6CargoArt = './ch6-cargo.png'; // 探索背景A「忘れられた貨物区画」
  const ch6CaseClosedArt = './ch6-case-locked.png'; // 探索背景B「閉じた貨物ケース」
  const ch6CaseOpenArt = './ch6-case-open.png'; // 探索背景C「開いた貨物ケース」
  const ch6LetterStill = './ch6-letter-discovery.png'; // スチル②「届かなかった手紙」
  const ch6DeliveryStill = './ch6-letter-delivery.png'; // スチル③「届いた想い」
  const epilogueStill = './epilogue-route.png'; // スチル④「二人の航路」
  const stageState = Object.create(null);
  let sequence = null;
  let typingTimer = null;
  let flowLocked = false;
  let activeStage = null;
  let signalAudio = null;
  const saveKey = 'orbital-salvage-save-v1';
  const replayKey = 'orbital-salvage-replay-v1';
  const replaySessionKey = 'orbital-salvage-replay-active';
  const settingsKey = 'orbital-salvage-settings-v1';
  const chapterOrder = ['prologue','chapter4','arcade','freighter'];
  const isEn = () => !!window.gameI18n?.isEn?.();
  const isEs = () => !!window.gameI18n?.isEs?.();
  const isPtBr = () => !!window.gameI18n?.isPtBr?.();
  const isZhTw = () => !!window.gameI18n?.isZhTw?.();
  const isKoKr = () => !!window.gameI18n?.isKoKr?.();
  const isLatin = () => !!window.gameI18n?.isLatin?.();
  const t = (ja, en, es, pt, zh, ko) => (window.gameI18n?.t ? window.gameI18n.t(ja, en, es, pt, zh, ko) : ja);
  const storyPack = () => (isKoKr() ? window.storyKoKr : isZhTw() ? window.storyZhTw : isPtBr() ? window.storyPtBr : isEs() ? window.storyEs : isEn() ? window.storyEn : null);
  const stageLoc = id => (isKoKr() ? window.storyKoKr?.STAGES_KO_KR?.[id] : isZhTw() ? window.storyZhTw?.STAGES_ZH_TW?.[id] : isPtBr() ? window.storyPtBr?.STAGES_PT_BR?.[id] : isEs() ? window.storyEs?.STAGES_ES?.[id] : isEn() ? window.storyEn?.STAGES_EN?.[id] : null);
  const hsTitle = (id, item) => stageLoc(id)?.hotspots?.[item.id]?.title || item.title;
  const hsCargo = (id, item) => stageLoc(id)?.hotspots?.[item.id]?.cargo || item.cargo;
  const hsText = (id, item) => stageLoc(id)?.hotspots?.[item.id]?.text || item.text;
  const itemLabel = (stageId, key, fallback) => stageLoc(stageId)?.items?.[key]?.name || fallback;
  const toolLabel = (stageId, key, fallback) => stageLoc(stageId)?.tools?.[key]?.name || fallback;
  const defaults = {lang:'ja',master:70,effects:70,bgm:40,bgmMute:false,ambient:35,mute:false,textSpeed:34,instantText:false,advance:'click',shortEffects:false,reduceMotion:false,scan:true,help:true};
  let settings = readSettings();
  const effectVolume = value => settings.mute ? 0.0001 : Math.max(0.0001,value * (Number(settings.master)||0)/100 * (Number(settings.effects)||0)/100);
  function readSettings(){try{return {...defaults,...JSON.parse(localStorage.getItem(settingsKey)||'{}')};}catch(_){return {...defaults};}}
  function updateSettings(next){settings={...settings,...next};try{localStorage.setItem(settingsKey,JSON.stringify(settings));return true;}catch(_){return false;}}
  let replayMode = false;
  try { replayMode = !!sessionStorage.getItem(replaySessionKey); } catch (_) {}
  let replayChapter = null;
  try { replayChapter = sessionStorage.getItem(replaySessionKey); } catch (_) {}
  const saveTarget = () => replayMode ? replayKey : saveKey;
  let reachedChapters = new Set(['prologue']);
  let completedChapters = new Set();
  let saveHealthy = true;
  let latestStage = 'prologue';
  let restoringScene = null;
  let restoreActive = false;
  let missionNoticeTimer = null;
  let missionNoticeShown = new Set();
  let stageCamera = null;
  let cargoMotionFinish = null;
  function disposeStageCamera() { stageCamera?.destroy?.(); stageCamera = null; }

  function readSave(key = saveTarget()) {
    try {
      const data = JSON.parse(localStorage.getItem(key) || 'null');
      return data?.version === 1 ? data : null;
    } catch (_) { return null; }
  }
  function saveProgress(mode) {
    if (restoreActive) return;
    try {
      const stageData = Object.fromEntries(Object.entries(stageState).map(([id, state]) => [id, {
        ...state, found: [...state.found], seen: [...state.seen], tools: [...state.tools],
      }]));
      const saveData = JSON.stringify({
        version: 1,
        mode: mode || (sequence ? 'story' : activeStage ? 'stage' : 'chapter4'),
        scene: sequence?.saveId || null,
        line: sequence?.index || 0,
        stage: activeStage || latestStage,
        stageData,
        missionNotice: [...missionNoticeShown],
        chapter4: window.chapterFourSave?.snapshot?.() || null,
        savedAt:new Date().toISOString(),
        reached:[...reachedChapters],completed:[...completedChapters],
      });
      localStorage.setItem(saveTarget(),saveData);
      saveHealthy = true;
    } catch (_) { saveHealthy = false; window.gameMenu?.saveError?.(); }
  }
  function restoreGame() {
    const saved = readSave();
    if (!saved) return opening();
    restoreActive = true;
    try {
      Object.entries(saved.stageData || {}).forEach(([id, data]) => {
        if (!stages[id]) return;
        stageState[id] = { ...data, found: new Set(data.found || []), seen: new Set(data.seen || []), tools: new Set(data.tools || []) };
      });
      missionNoticeShown = new Set(saved.missionNotice || []);
      latestStage = stages[saved.stage] ? saved.stage : 'prologue';
      const inferred = saved.mode==='chapter4'?'chapter4':saved.mode==='end'?'freighter':saved.stage || 'prologue';
      const rank = chapterOrder.indexOf(inferred);
      reachedChapters = new Set(saved.reached || chapterOrder.slice(0,Math.max(0,rank)+1));
      reachedChapters.add('prologue');
      completedChapters = new Set(saved.completed || []);
      if (saved.chapter4?.finished) completedChapters.add('chapter4');
      window.chapterFourSave?.restore?.(saved.chapter4);
    } finally { restoreActive = false; }
    if (saved.mode === 'end') return showEnd();
    if (saved.mode === 'chapter4') return saved.chapter4?.finished ? chapterFourReturn() : showChapterFourExploration();
    if (saved.mode === 'story') {
      const handler = storyResumers[saved.scene];
      if (handler) {
        restoringScene = saved;
        return handler();
      }
    }
    return renderStage(latestStage);
  }

  const storyResumers = {
    './opening-transport.png': opening,
    './prologue-keepsakes.png': prologueDelivery,
    './prologue-memory.png': prologueEnding,
    './interlude-capsule.png': capsuleDiscovery,
    './interlude-nana.png': nanaMeeting,
    './ch4-arrival.png': enterChapterFour,
    './ch4-teddy-return.png': chapterFourReturn,
    './ch4-aftermath.png': chapterFourAfter,
    './ch5-opening.png': chapterFiveOpening,
    'アーケード筐体': chapterFiveArcadeTalk,
    '映像端末の復旧': chapterFiveRepairLeadIn,
    './ch5-hero.png': chapterFiveHero,
    '帰還': chapterFiveReturnNarration,
    './ch5-accident.png': chapterFiveAccident,
    '壊れたもの': chapterFiveRepair,
    '次の仕事': chapterFiveNextJob,
    './ch6-arrival.png': chapterSixOpening,
    './ch6-letter-discovery.png': chapterSixLetterFound,
    '配達先への航路': chapterSixTravel,
    './ch6-letter-delivery.png': chapterSixDelivery,
    './epilogue-route.png': chapterSixEpilogue,
  };

  const stages = {
    prologue: {
      number: window.chapterDisplay.english('prologue'), title: '小さな形見',
      location: '破損した輸送船・船内',
      art: './transport-cabin.webp',
      objective: '個人ロッカーを調べ、子供の靴とノートを回収する。',
      required: ['shoe', 'notebook'],
      hotspots: [
        { id: 'locker', title: '左側の個人ロッカー', detail: true, x: 27, y: 40, w: 9, h: 60 },
        { id: 'locker-key', title: '宙に浮かぶ古い鍵', tool: 'lockerKey', x: 37, y: 59, w: 9, h: 11 },
        { id: 'notebook', title: '机の上のノート', collect: true, cargo: 'ノート', x: 51, y: 64, w: 13, h: 19 },
        { id: 'photo', title: '宙に浮く写真立て', text: '無重力の船内を漂う家族写真。並んだ人々の笑顔が、かつての船内の暮らしを伝えている。', x: 38, y: 27, w: 7, h: 12 },
        { id: 'papers', title: '漂う書類', text: '宙を漂う乗員の勤務記録らしい。書き込みや折り目が、ここで働いた人の手を感じさせる。', x: 55, y: 31, w: 6, h: 9 },
        { id: 'tools', title: '開いた工具ケース', text: '整備用の工具が入っている。古い鍵を見つければ、ロッカーを開けられそうだ。', x: 24, y: 81, w: 14, h: 13 },
        { id: 'jacket', title: '黄色い作業服', text: '左端のロッカーに掛かった作業服。袖口が擦り切れ、胸には古い識別タグが残っている。', x: 7, y: 50, w: 11, h: 39 },
        { id: 'bunks', title: '二段ベッド', text: '寝具がベルトで固定された二段ベッド。ここで交代しながら仮眠を取っていたのだろう。', x: 45, y: 29, w: 13, h: 26 },
        { id: 'mug', title: '漂う金属カップ', text: '宙に浮いた小さなカップ。持ち主が飲み物を口にした直後に、船が破損したのかもしれない。', x: 49, y: 17, w: 5, h: 9 },
        { id: 'extinguisher', title: '非常用消火器', text: '緊急設備は壁に固定されたままだ。赤い塗装に長年の傷がついている。', x: 68, y: 23, w: 5, h: 13 },
        { id: 'recorder', title: '宙に浮く作業ライト', text: '作業用のライトが無重力の室内をゆっくり漂っている。修理の途中で手を離したのだろうか。', x: 60, y: 58, w: 7, h: 13 },
        { id: 'luggage', title: '固定された貨物ケース', text: '金属ケースには輸送時の固定ベルトが残っている。中身よりも、ここで暮らした人の痕跡が目につく。', x: 90, y: 61, w: 15, h: 31 },
        { id: 'breach', title: '破損した船体の外壁', text: '右側の外壁が大きく破れ、船外にデブリが漂っている。これ以上近づくのは危険だ。', x: 83, y: 26, w: 18, h: 42 },
      ],
    },
    arcade: {
      number: window.chapterDisplay.english('arcade'), title: '忘れられたヒーロー',
      location: '廃娯楽施設・ゲームコーナー',
      art: './ch5-exploration.webp',
      objective: '電子基板・銅線・制御モジュールを回収し、古い映像端末を調べる。',
      required: ['board', 'copper', 'control'],
      hotspots: [
        { id: 'power-cell', title: '予備の電源セル', tool: 'powerCell', x: 70, y: 80, w: 8, h: 12 },
        { id: 'board', title: '電子基板', collect: true, cargo: '電子基板', x: 29, y: 73, w: 13, h: 23 },
        { id: 'copper', title: '露出した配線', collect: true, cargo: '銅線', x: 86, y: 44, w: 12, h: 23 },
        { id: 'control', title: '右手前の操作パネル', collect: true, cargo: '制御モジュール', text: '操作パネルの内部に、まだ使える制御ユニットが残っている。', x: 87, y: 78, w: 20, h: 26 },
        { id: 'hero', title: '古い映像端末', event: 'hero', x: 81, y: 25, w: 20, h: 25 },
        { id: 'arcade-machine', title: 'アーケード筐体', event: 'arcade-machine', x: 17, y: 35, w: 20, h: 25 },
        { id: 'claw', title: 'クレーンゲーム', speaker: 'ナナ', text: '「中の玩具を取るために、機械を操作するの？」', x: 54, y: 47, w: 21, h: 41 },
        { id: 'toy', title: '浮遊するぬいぐるみ', text: '玩具がいくつも浮かんでいる。ナナは人間が遊んでいた痕跡をじっと眺めている。', x: 35, y: 64, w: 9, h: 15 },
      ],
    },
    freighter: {
      number: window.chapterDisplay.english('freighter'), title: '届けられなかった手紙',
      location: '漂流輸送船・貨物区画',
      art: ch6CargoArt,
      objective: '高性能電子基板・バッテリーモジュール・補機部品を回収する。',
      required: ['board6', 'battery', 'aux'],
      hotspots: [
        { id: 'access-card', title: '破損した認証カード', tool: 'brokenCard', x: 53, y: 37, w: 10, h: 14 },
        { id: 'circuit-part', title: '修理用回路部品', tool: 'circuitPart', x: 19, y: 16, w: 9, h: 16 },
        { id: 'board6', title: '高性能電子基板', collect: true, cargo: '高性能電子基板', x: 10, y: 35, w: 16, h: 28 },
        { id: 'battery', title: 'バッテリーモジュール', collect: true, cargo: 'バッテリーモジュール', x: 29, y: 29, w: 15, h: 19 },
        { id: 'aux', title: '補機部品', collect: true, cargo: '補機部品', x: 22, y: 82, w: 26, h: 28 },
        { id: 'case', title: '古い貨物ケース', detail: true, x: 78, y: 26, w: 16, h: 19 },
        { id: 'log', title: '漂う貨物伝票', text: '積荷のリストが残っている。到着しなかった荷物の記録もある。', x: 56, y: 14, w: 8, h: 13 },
        { id: 'straps', title: '貨物固定ベルト', text: '金具は長年の振動に耐えていた。輸送船は無重力の貨物をこうして固定していたようだ。', x: 63, y: 51, w: 8, h: 15 },
        { id: 'safety-panel', title: '貨物安全制御盤', text: '中央の積荷に取り付けられた旧式の固定制御盤。', x: 46, y: 49, w: 13, h: 18 },
        { id: 'door', title: '貨物区画の隔壁', text: '古い隔壁。表面の傷から、この船が長い航路を走ってきたことが分かる。', x: 66, y: 28, w: 8, h: 22 },
      ],
    },
  };

  function st(id) {
    return stageState[id] ||= { found: new Set(), seen: new Set(), tools: new Set(), selectedTool: null, unlocked: false };
  }
  function journalSeenLabels(id, state) {
    const labels = {
      'locker-unlocked': t('個人ロッカーを開錠','Unlocked personal locker','Casillero personal abierto','Armário pessoal aberto','已解鎖個人置物櫃','개인 사물함 잠금 해제'),
      'hero-event': t('古いヒーロー映像を再生','Played old hero broadcast','Viejo programa del héroe reproducido','Vídeo antigo do herói reproduzido','已播放老舊英雄影像','낡은 히어로 영상 재생'),
      'letter-event': t('古い手紙を発見','Found old letter','Carta antigua encontrada','Carta antiga encontrada','已發現老舊信件','낡은 편지 발견'),
      'letter-story': t('手紙の配達を決意','Decided to deliver the letter','Decidido entregar la carta','Decisão de entregar a carta','決定送達這封信','편지 배달 결심'),
      'doll': t('木彫りの人形を調査','Inspected wooden figurine','Figura de madera inspeccionada','Boneco de madeira inspecionado','已調查木雕人偶','나무 인형 조사'),
      'cargo-safety-complete': t('貨物区画の安全制御：完了','Cargo safety restraint: Cleared','Control de carga: Completado','Controle de carga: Concluído','貨艙安全控制：完成','화물 구역 안전 제어: 완료'),
      'cargo-storage': t('旧保管表示を解析','Analyzed old storage display','Panel de almacén analizado','Painel de depósito analisado','已解析舊式保管顯示','구형 보관 표시 분석'),
    };
    const hotspots = stages[id].hotspots;
    return [...state.seen].map(key => {
      const found = hotspots.find(item => item.id === key);
      return found ? hsTitle(id, found) : labels[key];
    }).filter(Boolean);
  }
  function syncPrologueObservation(state) {
    // 旧セーブで解放済みの状態だけを継承する。両方調査済みでも自動正解にはしない。
    return !!state.observationUnlocked;
  }
  function showPrologueObservationHint() {
    const state = st('prologue');
    const hints = isKoKr() ? [
      '작업복과 떠다니는 서류는 같은 구역에서 쓰였던 것 같다. 두 정보를 모두 조사해 보자.',
      '작업복의 식별 태그와 서류 관리 기록의 번호를 비교해 보자.',
      '작업복 스캔으로 복원된 끝자리 숫자와 일치하는 관리 번호를 서류의 3건 중에서 고르자.',
    ] : isZhTw() ? [
      '工作服和漂浮的文件似乎屬於同一個作業區域。把這兩項資訊都調查一遍吧。',
      '試著比對工作服上的識別標籤，以及文件管理紀錄裡的編號。',
      '從文件的 3 筆管理編號中，選出末尾數字與工作服掃描結果相符的那一筆。',
    ] : isPtBr() ? [
      'A jaqueta de trabalho e os documentos soltos são da mesma baia. Inspecione os dois.',
      'Compare a etiqueta de identificação da jaqueta com os números de registro nos documentos.',
      'Combine os últimos dígitos recuperados da etiqueta com uma das 3 entradas do registro.',
    ] : isEs() ? [
      'La chaqueta de trabajo y los papeles flotantes son de la misma bahía. Revisa ambos.',
      'Compara la etiqueta de ID de la chaqueta con los números de registro en los papeles.',
      'Empareja los últimos dígitos de la etiqueta con una de las 3 entradas del registro.',
    ] : isEn() ? [
      'The work jacket and drifting papers belong to the same bay. Inspect both.',
      'Compare the ID tag on the jacket against the maintenance log numbers on the papers.',
      'Match the trailing digits recovered from the jacket tag to one of the 3 log entries.',
    ] : [
      '作業服と漂う書類は、同じ場所で使われていたようだ。二つの情報を調べよう。',
      '作業服の識別タグと、書類の管理記録にある番号を比べてみよう。',
      '作業服のスキャンで復元された末尾の番号と同じ管理番号を、書類の3件から選ぼう。',
    ];
    if (state.observationUnlocked) {
      return detail(t('観察のヒント','Observation Hint','Pista de observación','Pista de observação','觀察提示','관찰 힌트'), t('ロッカーに関わる補足記録は復元済み。調査記録で確認できる。','The locker’s extra log is already restored. Check your Scan Log.','El registro extra del casillero ya fue restaurado. Consúltalo en Registro.','O registro extra do armário já foi restaurado. Confira no Registro.','與置物櫃相關的補充紀錄已復原，可在調查紀錄中查看。','사물함과 관련된 보충 기록은 이미 복원되었다. 조사 기록에서 확인할 수 있다.'), [{label:t('探索に戻る','Back','Volver','Voltar','返回探索','탐색으로 돌아가기'),run:closeDetail}]);
    }
    state.observationHintLevel = Math.min(3,(state.observationHintLevel || 0)+1);
    saveProgress('stage');
    detail(t('観察のヒント','Observation Hint','Pista de observación','Pista de observação','觀察提示','관찰 힌트'), hints[state.observationHintLevel-1], [
      {label:t('探索に戻る','Back','Volver','Voltar','返回探索','탐색으로 돌아가기'),run:closeDetail},
      ...(state.observationHintLevel < 3 ? [{label:t('もう少しヒントを見る','Next Hint','Siguiente pista','Próxima pista','查看更多提示','힌트 더 보기'),run:showPrologueObservationHint}] : []),
    ]);
  }
  function toolMarkerVisible(id, state, item) {
    // 背景に描かれていない道具は別画像で重ねる。拾うと非表示になる。
    if (id === 'arcade') return !!item.tool && !state.tools.has(item.tool) && !state.terminalPower && !state.seen.has('hero-event');
    if (id === 'freighter' && item.tool === 'brokenCard') return !state.tools.has('brokenCard') && !state.tools.has('repairedCard');
    return false;
  }

  // 謎解き道具は回収依頼品と区別し、画像到着後に src を追加できる。
  const puzzleTools = {
    prologue: {
      lockerKey: { name: '古いロッカーの鍵', symbol: '⚿', src: './prologue-locker-key.webp' },
    },
    arcade: {
      powerCell: { name: '予備の電源セル', symbol: '▣', src: './ch5-power-cell.webp' },
    },
    freighter: {
      brokenCard: { name: '破損した認証カード', symbol: '▤', src: './ch6-card-damaged.webp' },
      circuitPart: { name: '修理用回路部品', symbol: '▦', src: './ch6-circuit-module.webp' },
      repairedCard: { name: '修復した認証カード', symbol: '▤', src: './ch6-card-repaired.webp' },
    },
  };
  function haltTyping() {
    if (typingTimer !== null) clearInterval(typingTimer);
    typingTimer = null;
  }
  function stageJumpButton() {
    return '';
  }

  function play(slides, onFinish, options = {}) {
    const sceneChapter = {'./opening-transport.png':'prologue','./ch4-arrival.png':'chapter4','./ch5-opening.png':'arcade','./ch6-arrival.png':'freighter'}[options.image];
    if (replayMode && sceneChapter && sceneChapter !== replayChapter) return showReplayEnd();
    if (sceneChapter && !replayMode) reachedChapters.add(sceneChapter);
    disposeStageCamera();
    haltTyping();
    chapterFour().hidden = true;
    const imageChapter={'./ch4-arrival.png':'chapter4','./ch4-teddy-return.png':'chapter4','./ch4-aftermath.png':'chapter4','./ch5-opening.png':'arcade','./ch5-hero.png':'arcade','./ch5-accident.png':'arcade','./ch6-arrival.png':'freighter','./ch6-letter-discovery.png':'freighter','./ch6-letter-delivery.png':'freighter','./epilogue-route.png':'epilogue'}[options.image];
    const labelChapter=/EPILOGUE/.test(options.label||'')?'epilogue':/CHAPTER 06/.test(options.label||'')?'freighter':/CHAPTER 05/.test(options.label||'')?'arcade':/CHAPTER 04/.test(options.label||'')?'chapter4':null;
    const storyChapter=options.image==='./opening-transport.png'?null:(imageChapter||labelChapter||latestStage);
    // Story routing above intentionally uses original scene identifiers and labels.
    const displayLabel = window.chapterDisplay.sceneLabel(options.label);
    window.gameBgm?.setScene(storyChapter,options.image==='./ch5-hero.png'?'hero':'story');
    root().hidden = false;
    activeStage = null;
    flowLocked = false;
    // Keep saveId anchored to the original Japanese/image key for 100% save & mid-scene switch compatibility.
    const saveId = options.saveId || options.image || options.title || './opening-transport.png';
    const pack = storyPack();
    const activeSlides = pack?.getSlides ? pack.getSlides(options.enKey || saveId, slides) : slides;
    const displayTitle = pack?.sceneTitle ? pack.sceneTitle(options.title || '') : (options.title || '');
    const resumeIndex = restoringScene?.scene === saveId ? Math.min(Math.max(0, restoringScene.line || 0), activeSlides.length - 1) : 0;
    if (restoringScene?.scene === saveId) restoringScene = null;
    sequence = { slides: activeSlides, onFinish, options, index: resumeIndex, typed: false, saveId };
    saveProgress('story');
    root().innerHTML = `<div class="story-cinema" id="storyCinema" role="button" tabindex="0" aria-label="${t('クリックまたはタップで物語を進める','Click or tap to advance','Haz clic o toca para avanzar','Clique ou toque para avançar','點擊或輕觸以推進劇情','클릭하거나 탭하여 이야기 진행')}"><div class="story-still${options.image ? ' with-art' : ''}" id="storyStill" style="--story-fade-ms:${settings.reduceMotion?0:settings.shortEffects?200:options.fadeInMs||2000}ms;${options.image ? `background-image:url('${options.image.replace(/\.png$/, '.webp')}')` : ''}">${options.image ? '' : `<div class="story-intertitle"><small>${displayLabel || t('回収屋エステバン','Salvager Esteban','Esteban el Recuperador','Esteban, o Recuperador','回收屋艾斯特班','회수꾼 에스테반')}</small><span>${displayTitle || 'STORY'}</span>${!isLatin() && !isZhTw() && !isKoKr() && options.note ? `<em>${options.note}</em>` : ''}</div>`}</div><div class="story-vignette"></div><div class="story-caption" id="storyCaption"><span class="speaker" id="storySpeaker"></span><span id="storyWords"></span><button class="advance" id="storyAdvance" type="button" aria-label="${t('次へ。文字送り中は全文を表示','Next. Shows full line while typing','Siguiente. Muestra la línea completa','Avançar. Mostra o texto completo durante a digitação','下一句。文字顯示中可一次顯示全文','다음으로. 글자가 표시되는 중에는 전체 문장 표시')}">${t('次へ ▶','Next ▶','Sig. ▶','Avançar ▶','下一步 ▶','다음 ▶')}</button><button class="story-skip" id="storySkip" type="button" aria-label="${t('現在のシーンをスキップ','Skip current scene','Saltar escena actual','Pular a cena atual','略過目前場景','현재 장면 건너뛰기')}">${t('スキップ ≫','Skip ≫','Saltar ≫','Pular ≫','略過 ≫','건너뛰기 ≫')}</button></div></div>`;
    if (options.monitor) {
      document.getElementById('storyStill').innerHTML = `<div class="story-arcade-bezel" aria-label="${t('古いゲーム筐体のモニター','Old arcade cabinet monitor','Monitor de máquina recreativa antigua','Monitor de máquina de fliperama antiga','老舊大型電玩機台螢幕','낡은 아케이드 게임기 모니터')}"><div class="story-arcade-screen"><div class="story-arcade-top">AC-07 <span>ARCADE / OFFLINE</span></div><div class="story-arcade-emblem"><span>★</span><strong>ASTRO<br>ARCADE</strong></div><div class="story-arcade-status">DEMO SYSTEM / NO SIGNAL</div><div class="story-arcade-scanlines"></div></div><div class="story-arcade-controls"><span>●</span><span>●</span><span>◉</span><small>1 PLAYER / STANDBY</small></div></div>`;
    }
    document.getElementById('storyCinema').addEventListener('click', nextLine);
    document.getElementById('storyCinema').addEventListener('keydown', e => { if (settings.advance !== 'tap' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); nextLine(); } });
    document.getElementById('storyAdvance').addEventListener('click', e => { e.stopPropagation(); nextLine(); });
    document.getElementById('storyAdvance').addEventListener('keydown', e => e.stopPropagation());
    document.getElementById('storySkip').addEventListener('click', e => { e.stopPropagation(); finishSequence(true); });
    if (options.delayTextMs && resumeIndex === 0 && !settings.reduceMotion && !settings.shortEffects) {
      flowLocked = true;
      document.getElementById('storyCaption').hidden = true;
      const current = sequence;
      setTimeout(() => {
        if (sequence !== current) return;
        document.getElementById('storyCaption').hidden = false;
        flowLocked = false;
        displayLine();
      }, options.delayTextMs);
    } else displayLine();
  }

  function displayLine() {
    if (!sequence) return;
    const entry = sequence.slides[sequence.index];
    if (entry.pauseForSignal) return pauseForSignal();
    if (entry.holdStill) {
      const current = sequence;
      document.getElementById('storyCaption').hidden = true;
      sequence.typed = false;
      flowLocked = true;
      setTimeout(() => {
        if (sequence !== current) return;
        current.typed = true;
        flowLocked = false;
      }, entry.holdStill);
      return;
    }
    const words = document.getElementById('storyWords');
    const speaker = document.getElementById('storySpeaker');
    speaker.textContent = entry.speaker || '';
    words.textContent = '';
    sequence.typed = false;
    syncStoryControls();
    if (entry.zoom) document.getElementById('storyStill').classList.add('is-zooming');
    const letters = [...entry.text];
    let index = 0;
    haltTyping();
    const baseSpeed = Number(settings.textSpeed) || 34;
    const stepMs = settings.instantText ? 0 : (isLatin() ? Math.max(8, Math.round(baseSpeed * 0.48)) : Math.max(8, baseSpeed));
    typingTimer = setInterval(() => {
      if (!sequence) return haltTyping();
      index = Math.min(index + 1, letters.length);
      words.textContent = letters.slice(0, index).join('');
      if (index === letters.length) { sequence.typed = true; haltTyping(); syncStoryControls(); }
    }, stepMs);
    if (settings.instantText) revealLine();
  }

  function warningBeep() {
    try {
      const AudioType = window.AudioContext || window.webkitAudioContext;
      if (!AudioType) return;
      signalAudio ||= new AudioType();
      signalAudio.resume();
      const t = signalAudio.currentTime + 0.03;
      [t, t + 0.33].forEach(time => {
        const tone = signalAudio.createOscillator();
        const gain = signalAudio.createGain();
        tone.type = 'sine'; tone.frequency.value = 950;
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(effectVolume(0.10), time + 0.016);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
        tone.connect(gain); gain.connect(signalAudio.destination);
        tone.start(time); tone.stop(time + 0.18);
      });
    } catch (_) { /* 音声再生不可でも文章は進行する */ }
  }

  function pauseForSignal() {
    const current = sequence;
    flowLocked = true;
    document.getElementById('storyCaption').hidden = true;
    setTimeout(() => {
      if (sequence !== current) return;
      warningBeep();
      setTimeout(() => {
        if (sequence !== current) return;
        current.index++;
        document.getElementById('storyCaption').hidden = false;
        flowLocked = false;
        displayLine();
      }, 570);
    }, 2000);
  }

  function nextLine() {
    if (!sequence || flowLocked) return;
    if (sequence.slides[sequence.index].holdStill) return finishSequence();
    if (!sequence.typed) return revealLine();
    if (sequence.index + 1 < sequence.slides.length) {
      sequence.index++;
      saveProgress('story');
      displayLine();
    } else finishSequence();
  }

  function revealLine() {
    if (!sequence || flowLocked || sequence.typed || !sequence.slides[sequence.index].text) return;
    haltTyping();
    document.getElementById('storyWords').textContent = sequence.slides[sequence.index].text;
    sequence.typed = true;
    syncStoryControls();
  }
  function syncStoryControls() {
    const next = document.getElementById('storyAdvance');
    if (next) next.setAttribute('aria-label', sequence?.typed ? t('次の文章へ','Next line','Siguiente línea','Próxima fala','下一句對話','다음 대사로') : t('文字送りを完了して全文表示','Show full line','Mostrar línea completa','Mostrar fala completa','一次顯示完整台詞','전체 대사 한 번에 표시'));
  }

  function finishSequence(force = false) {
    if (!sequence || (flowLocked && !force)) return;
    haltTyping();
    flowLocked = true;
    const next = sequence.onFinish;
    const withFade = sequence.options.fadeOut;
    const fadeDuration = settings.reduceMotion ? 0 : settings.shortEffects ? 200 : sequence.options.fadeOutMs || 1000;
    sequence = null;
    if (withFade) {
      const cinema = document.getElementById('storyCinema');
      cinema.style.setProperty('--story-exit-ms', `${fadeDuration}ms`);
      cinema.classList.add('exiting');
    }
    setTimeout(() => {
      flowLocked = false;
      next();
    }, withFade ? fadeDuration : 120);
  }

  function opening() {
    play([
      { text: '宇宙には音がない。' },
      { text: 'その静けさの中に、エステバン・モラレスはひとり浮かんでいた。' },
      { text: '今回の仕事は、ただのガラクタ漁りではない。', zoom: true },
      { text: '誰かの「形見」を拾いに来ている。' },
      { speaker: 'エステバン', text: '「……Vamos」' },
    ], () => {
      root().style.opacity = '0';
      setTimeout(() => { renderStage('prologue'); root().style.transition = 'opacity 1s'; root().style.opacity = '1'; }, 70);
    }, { image: openingStill, fadeOut: true });
  }

  function stageDialogue(who, text) {
    const el = document.getElementById('flowDialogue');
    if (!el) return;
    const role = window.gameI18n?.speakerRole ? window.gameI18n.speakerRole(who) : (who === 'ナナ' ? 'nana' : who === 'エステバン' ? 'esteban' : 'scan');
    const label = window.gameI18n?.speaker ? window.gameI18n.speaker(who) : who;
    el.innerHTML = `<div class="flow-face ${role}" aria-label="${label}"></div><div class="flow-dialogue-copy"><p>${text}</p></div>`;
  }

  // 単品画像が届くまでは、提供された探索絵の該当部分を拡大して表示する。
  // 回収品のカードと調査ポップアップで同じ画像定義を使用する。
  const prologueItemArt = {
    shoe: { name: '子供の靴', src: './prologue-locker-open.webp', x: 48, y: 75 },
    notebook: { name: 'ノート', src: './transport-cabin.webp', x: 54, y: 61 },
  };
  const arcadeItemArt = {
    board: { name: '電子基板', src: './ch5-exploration.webp', x: 29, y: 73 },
    copper: { name: '銅線', src: './ch5-exploration.webp', x: 86, y: 44 },
    control: { name: '制御モジュール', src: './ch5-exploration.webp', x: 87, y: 78 },
  };
  const freighterItemArt = {
    board6: { name: '高性能電子基板', src: ch6CargoArt, x: 10, y: 35 },
    battery: { name: 'バッテリーモジュール', src: ch6CargoArt, x: 29, y: 29 },
    aux: { name: '補機部品', src: ch6CargoArt, x: 22, y: 82 },
  };
  function itemPicture(key, stageId = 'prologue') {
    const entry = (stageId === 'arcade' ? arcadeItemArt : stageId === 'freighter' ? freighterItemArt : prologueItemArt)[key];
    const label = entry ? itemLabel(stageId, key, entry.name) : '';
    return entry ? `<span class="flow-item-picture" role="img" aria-label="${label}" style="background-image:url('${publicImagePath(entry.src)}');background-position:${entry.x}% ${entry.y}%"></span>` : '';
  }

  function mountExplorationCamera(id, stage, state) {
    const viewport = root().querySelector('.flow-art');
    const toolbar = document.createElement('div');
    toolbar.className = 'flow-camera-toolbar';
    const scanMode = id==='prologue'?t('IDENTIFICATION / 識別','IDENTIFICATION','IDENTIFICACIÓN','IDENTIFICAÇÃO','IDENTIFICATION / 識別','IDENTIFICATION / 식별'):id==='arcade'?t('SYSTEM DIAGNOSTIC / 診断','SYSTEM DIAGNOSTIC','DIAGNÓSTICO','DIAGNÓSTICO','SYSTEM DIAGNOSTIC / 診斷','SYSTEM DIAGNOSTIC / 진단'):t('ENVIRONMENT / 状態確認','ENVIRONMENT','ENTORNO','AMBIENTE','ENVIRONMENT / 狀態確認','ENVIRONMENT / 상태 확인');
    toolbar.innerHTML = `<span>${t('拡大：ホイール・ピンチ / 移動：ドラッグ','Zoom: Wheel or Pinch / Pan: Drag','Zoom: rueda o pellizco · Mover: arrastrar','Zoom: roda ou pinça · Mover: arrastar','縮放：滾輪・雙指捏合／移動：拖曳','확대: 휠·핀치 / 이동: 드래그')}</span><small class="flow-scan-mode" aria-label="${t('この区画の解析対象','Sector scan mode','Modo de escaneo','Modo de escaneamento','本區域解析模式','이 구역의 분석 대상')}">${scanMode}</small><button type="button" id="flowZoomReset" title="${t('拡大・移動した表示を初期状態に戻す（等倍では無効）','Reset zoom and pan','Restablecer zoom y encuadre','Redefinir zoom e posição','將縮放與移動後的畫面重設回初始狀態（原尺寸時停用）','확대·이동한 화면을 초기 상태로 복원(기본 배율에서는 비활성)')}">${t('表示を戻す','Reset View','Reiniciar','Redefinir','重設畫面','화면 초기화')}</button><button type="button" id="flowScanToggle" aria-pressed="false">${t('スキャン','Scan','Escanear','Escanear','掃描','스캔')}</button>${id==='prologue'?`<button type="button" id="flowRecordMatch">${t('番号を照合','Match ID','Cotejar ID','Conferir ID','比對編號','번호 대조')}</button>`:''}`;
    viewport.before(toolbar);
    const scene = document.createElement('div');
    scene.className = `flow-camera-scene scan-${id}`;
    scene.style.backgroundImage = `url('${publicImagePath(stage.art)}')`;
    viewport.querySelectorAll('.flow-hotspot').forEach(hotspot => scene.appendChild(hotspot));
    if (id === 'freighter') {
      const motion = document.createElement('div');
      motion.className = 'cargo-motion-readout';
      motion.setAttribute('aria-hidden','true');
      motion.innerHTML = '<span>GUIDE / TRANSPORT</span><i></i><small>POSITION / LOCKED</small>';
      scene.appendChild(motion);
      const storage = document.createElement('button');
      storage.type = 'button';
      storage.className = 'flow-storage-marker flow-hotspot';
      storage.setAttribute('aria-label',t('旧保管表示を調査','Inspect old storage display','Inspeccionar panel de almacén','Inspecionar painel de depósito','調查舊式保管顯示','구형 보관 표시 조사'));
      storage.textContent = t('STORAGE / 旧保管表示','STORAGE DISPLAY','PANEL DE ALMACÉN','PAINEL DE DEPÓSITO','STORAGE / 舊式保管顯示','STORAGE / 구형 보관 표시');
      storage.hidden = !state.cargoShifted;
      storage.onclick = inspectCargoStorage;
      scene.appendChild(storage);
    }
    viewport.classList.add('camera-enabled');
    viewport.appendChild(scene);
    if (id === 'freighter') {
      const skip = document.createElement('button');
      skip.type = 'button';
      skip.className = 'cargo-motion-skip';
      skip.textContent = t('移動演出を完了','Skip Motion','Saltar','Pular','略過移動演出','이동 연출 건너뛰기');
      skip.hidden = true;
      skip.onclick = () => cargoMotionFinish?.();
      viewport.appendChild(skip);
    }
    if (id === 'prologue') {
      toolbar.querySelector('#flowRecordMatch').onclick = showPrologueRecordEntry;
    }
    stageCamera = window.ExplorationEnhancements.mount({
      viewport,scene,
      resetButton:toolbar.querySelector('#flowZoomReset'),
      scanButton:toolbar.querySelector('#flowScanToggle'),
      onScan:() => {
        if (id === 'arcade') {
          stageDialogue('ナナ', state.seen.has('hero-event')
            ? t('「……端末の反応は安定しているよ。ほかの場所も調べてみよう。」','"...Terminal reading’s steady. Let’s check the rest of the floor."','"...La señal del terminal es estable. Revisemos el resto."','"...O sinal do terminal está estável. Vamos olhar o resto do lugar."','「……終端機的訊號很穩定。我們再去看看其他地方吧。」','"……단말기 반응이 안정됐어. 다른 곳도 살펴보자."')
            : state.terminalPower
              ? t('「……電源は届いてる。でも映像信号の経路に異常があるみたい。」','"...Power’s online, but something’s wrong with the video signal path."','"...Llega energía, pero falla la ruta de señal de video."','"...A energia está chegando, mas parece haver um problema no sinal de vídeo."','「……電源已經通了，但影像訊號的路徑好像有異常。」','"……전원은 들어오고 있어. 하지만 영상 신호 경로에 이상이 있는 것 같아."')
              : t('「……古い映像端末から微弱な反応がある。電源系統を確認してみよう。」','"...Faint reading from that old video terminal. Better check its power."','"...Hay una señal débil en el terminal de video. Revisemos la energía."','"...Tem um sinal fraco vindo daquele terminal de vídeo antigo. Vamos checar a energia."','「……那台老舊影像終端機傳來微弱的反應，我們確認一下供電系統吧。」','"……낡은 영상 단말기에서 미약한 반응이 나와. 전원 계통을 확인해 보자."'));
        } else if (id === 'freighter') {
          stageDialogue('ナナ', state.cargoShifted
            ? state.cargoStorageRead
              ? t('「……旧い保管記録の解析は完了しているよ。」','"...We already analyzed the old storage log."','"...Ya analizamos el registro antiguo de almacén."','"...Já analisamos o registro antigo do depósito."','「……舊式保管紀錄已經解析完成了。」','"……오래된 보관 기록 분석은 이미 끝났어."')
              : t('「……動いた積荷の奥に、まだ調べていない表示があるみたい。」','"...There’s an unchecked display behind the shifted cargo."','"...Hay un panel sin revisar detrás de la carga movida."','"...Tem um painel sem revisar atrás da carga que a gente moveu."','「……移開的貨物後方，好像還有沒調查過的顯示面板。」','"……움직인 화물 안쪽에 아직 조사하지 않은 표시가 있는 것 같아."')
            : state.seen.has('log') && state.seen.has('straps')
              ? t('「……伝票と固定ベルトに、関係があるみたい。中央の制御盤を調べよう。」','"...The manifest and straps are connected. Check the center control panel."','"...El manifiesto y las correas coinciden. Revisa el panel central."','"...O manifesto e as cintas têm relação. Vamos olhar o painel central."','「……貨物清單和固定帶之間好像有關聯，我們去調查中央的控制面板吧。」','"……전표랑 고정 벨트가 서로 관련이 있는 것 같아. 중앙 제어반을 조사해 보자."')
              : t('「……中央の積荷に固定機構の反応があるよ。周囲に記録が残っているかも。」','"...Picking up a restraint mechanism on the center crate. Look around for records."','"...Detecto un sistema de sujeción en la caja central. Busca registros cerca."','"...Detectei um mecanismo de trava na caixa central. Pode haver registros por perto."','「……中央的貨物偵測到固定機構的反應，周圍說不定留著相關紀錄。」','"……중앙 화물에서 고정 장치 반응이 잡혀. 주변에 기록이 남아 있을지도 몰라."'));
        } else {
          const already = state.observationUnlocked;
          const one = state.seen.has('jacket') || state.seen.has('papers');
          stageDialogue('スキャン', already
            ? t('作業記録の照合結果を保存済み。ほかにも小さな痕跡が残っている可能性があります。','Log match saved. Other small traces may still remain.','Cotejo guardado. Aún pueden quedar rastros en la cabina.','Conferência salva. Ainda podem existir pequenos vestígios na cabine.','已儲存作業紀錄的比對結果。船艙內可能還留有其他細微痕跡。','작업 기록 대조 결과를 저장했습니다. 다른 작은 흔적이 남아 있을 가능성이 있습니다.')
            : one
              ? t('類似した管理表示を別の場所でも検出しています。','Matching maintenance label detected elsewhere in the cabin.','Se detecta una etiqueta similar en otro punto de la cabina.','Etiqueta de controle semelhante detectada em outro ponto da cabine.','在船艙另一處也偵測到相似的管理標示。','선내 다른 위치에서도 유사한 관리 표시가 감지되었습니다.')
              : t('未調査の反応を検出。回収品以外にも調査可能な対象があります。','Unchecked signals detected. Inspect beyond the salvage list too.','Señales sin revisar. Inspecciona más allá de la lista.','Sinais não verificados detectados. Inspecione além da lista também.','偵測到尚未調查的反應。除了回收品之外，還有其他可調查的物件。','미조사 반응 감지. 회수품 외에도 조사 가능한 대상이 있습니다.'));
        }
      },
    });
  }

  function renderStage(id) {
    cargoMotionFinish?.(false);
    if (replayMode && id !== replayChapter) return showReplayEnd();
    if (!replayMode) reachedChapters.add(id);
    disposeStageCamera();
    activeStage = id;
    latestStage = id;
    sequence = null;
    chapterFour().hidden = true;
    window.gameBgm?.setScene(id,'explore');
    root().hidden = false;
    const stage = stages[id];
    const locStage = stageLoc(id);
    const stageTitle = locStage?.title || stage.title;
    const stageLocation = locStage?.location || stage.location;
    const stageObjective = locStage?.objective || stage.objective;
    const state = st(id);
    if (id === 'prologue') syncPrologueObservation(state); // 旧セーブの解放フラグを維持
    const openingLine = locStage?.openingLine || (id === 'prologue' ? '「……磁気ブーツ、固定よし。小物は勝手に漂ってやがるな」' : '「回収対象を確認しろ。仕事を始めるぞ」');
    root().innerHTML = `<div class="flow-wrap"><header class="flow-head"><div><div class="flow-brand">${t('回収屋エステバン','SALVAGER ESTEBAN','ESTEBAN EL RECUPERADOR','ESTEBAN, O RECUPERADOR','回收屋艾斯特班','회수꾼 에스테반')}</div><span class="flow-kicker">${stage.number} / ${stageTitle}</span></div><div class="flow-controls"><button class="flow-subaction" id="flowHint">${t('ヒント','Hints','Pistas','Pistas','提示','힌트')}</button><button class="flow-subaction" id="flowJournal">${t('調査記録','Scan Log','Registro','Registro','調查紀錄','조사 기록')}</button>${stageJumpButton()}</div></header><div class="flow-body"><div><div class="flow-location"><span>${t('LOCATION','LOCATION','SECTOR','SETOR','LOCATION','LOCATION')} / ${stageLocation}</span><span>${stage.number}</span></div><div class="flow-art${stage.art ? ' has-art' : ''}" ${stage.art ? `style="background-image:url('${publicImagePath(stage.art)}')"` : ''} aria-label="${stage.art ? t(`${stageLocation}の探索画像`,`Exploration scene: ${stageLocation}`,`Escena de exploración: ${stageLocation}`,`Cena de exploração: ${stageLocation}`,`${stageLocation}的探索畫面`,`${stageLocation} 탐색 화면`) : 'Exploration view'}"><div class="flow-objective-banner">${t('OBJECTIVE','OBJECTIVE','OBJETIVO','OBJETIVO','OBJECTIVE','OBJECTIVE')} / ${id === 'prologue' ? t('輸送船内部を調査する','Search the transport cabin','Explora la cabina del transporte','Explore a cabine do transporte','調查運輸船船艙內部','수송선 내부를 조사한다') : stageObjective}</div>${stage.hotspots.map(it => {
      const label = hsTitle(id, it);
      return `<button class="flow-hotspot${toolMarkerVisible(id, state, it) ? ' tool-pickup' : ''}${id === 'prologue' && it.id === 'locker-key' && !state.tools.has('lockerKey') && !state.unlocked ? ' floating-key-target' : ''}" data-target="${it.id}" aria-label="${label}" style="left:${it.x}%;top:${it.y}%;${it.w ? `width:${it.w}%;height:${it.h}%;` : ''}">${id === 'prologue' && it.id === 'locker-key' && !state.tools.has('lockerKey') && !state.unlocked ? '<img class="flow-floating-key" src="./prologue-locker-key.webp" alt="">' : ''}<span>${label}</span><small>${t('クリックして調査','Inspect','Inspeccionar','Inspecionar','點擊調查','클릭하여 조사')}</small></button>`;
    }).join('')}</div><div class="flow-dialogue" id="flowDialogue"><div class="flow-face esteban" aria-label="${t('エステバン','Esteban','Esteban','Esteban','艾斯特班','에스테반')}"></div><div class="flow-dialogue-copy"><p>${openingLine}</p></div></div></div><aside class="flow-side"><section class="flow-pane"><h2>${t('RECOVERY ORDER / 回収依頼','RECOVERY ORDER','ORDEN DE RECUPERACIÓN','ORDEM DE RECUPERAÇÃO','RECOVERY ORDER / 回收委託','RECOVERY ORDER / 회수 의뢰')}</h2><p>${stageObjective}</p><p id="flowProgress"></p><button class="flow-action" id="flowReturn" disabled>${t('帰還する','Return','Volver','Retornar','歸艦','귀환하기')}</button></section><section class="flow-pane"><h2>${t('CARGO / 回収袋','CARGO','CARGA','CARGA','CARGO / 回收袋','CARGO / 회수 가방')}</h2><div id="flowCargo">${t('未回収','Empty','Vacío','Vazio','尚未回收','미회수')}</div><div id="flowTools"></div></section><section class="flow-pane"><h2>${t('SCAN LOG / 調査状況','SCAN LOG','REGISTRO','REGISTRO','SCAN LOG / 調查進度','SCAN LOG / 조사 현황')}</h2><p id="flowScan">${t('調査した箇所：0','Scanned: 0','Inspeccionados: 0','Inspecionados: 0','已調查處：0','조사한 곳: 0')}</p><p style="font-size:10px;color:#91a8b0">${t('画像内の物品を直接クリックして調査できます。','Click or tap objects in the scene to inspect them.','Haz clic o toca objetos en la escena para inspeccionarlos.','Clique ou toque nos objetos da cena para inspecioná-los.','可直接點擊畫面中的物品進行調查。','화면 속 물건을 직접 클릭해 조사할 수 있습니다.')}</p></section></aside></div></div><div class="flow-detail" id="flowDetail" hidden></div>`;
    if (id === 'prologue' || id === 'arcade' || id === 'freighter') mountExplorationCamera(id, stage, state);
    root().querySelectorAll('[data-target]').forEach(btn => btn.onclick = () => inspect(id, btn.dataset.target));
    document.getElementById('flowReturn').onclick = () => completeStage(id);
    document.getElementById('flowHint').onclick = () => showStageHint(id);
    document.getElementById('flowJournal').onclick = () => {
      const category = id==='prologue'?t('IDENTIFICATION / 識別情報','IDENTIFICATION','IDENTIFICACIÓN','IDENTIFICAÇÃO','IDENTIFICATION / 識別資訊','IDENTIFICATION / 식별 정보'):id==='arcade'?t('SYSTEM REPAIR / 機械診断と復旧','SYSTEM REPAIR','REPARACIÓN DE SISTEMAS','REPARO DE SISTEMAS','SYSTEM REPAIR / 機械診斷與修復','SYSTEM REPAIR / 기계 진단 및 복구'):t('ENVIRONMENT / 環境と安全制御','ENVIRONMENT & SAFETY','ENTORNO Y SEGURIDAD','AMBIENTE E SEGURANÇA','ENVIRONMENT / 環境與安全控制','ENVIRONMENT / 환경 및 안전 제어');
      const sep = isLatin() || isKoKr() ? ', ' : '、';
      const foundList = [...state.found].map(key => {
        if (id==='prologue') return itemLabel('prologue', key, prologueItemArt[key]?.name || key);
        const hs = stage.hotspots.find(item => item.id === key);
        return hs ? hsCargo(id, hs) : key;
      }).join(sep) || t('なし','None','Ninguno','Nenhum','無','없음');
      const seenList = journalSeenLabels(id,state).join(sep) || t('なし','None','Ninguno','Nenhum','無','없음');
      const journal = isKoKr()
        ? `<div class="flow-journal-category">${category}</div>조사 완료: ${seenList}<br>회수품: ${foundList}${id==='prologue' ? `<br>보충 기록 「남겨진 작업 기록」: ${state.observationUnlocked?'복원 완료. 작업복의 식별 표시와 떠다니는 근무 서류를 대조하자 같은 보관 구역에 관한 기록이 확인되었다. 소유주의 신원은 불명.':'미발견'}` : ''}${id==='arcade' ? `<br>영상 단말기: ${state.seen.has('hero-event')?'복구 및 재생 완료':state.terminalReady?'수리 완료 · 재생 대기':state.terminalSignalFixed?'신호 연결부 복구 완료':state.terminalDiagnosed?'전원 정상 · 영상 신호 이상':state.terminalPower?'전원 셀 장착 완료':'미작동'}` : ''}${id==='freighter' ? `<br>보충 조사 「화물 구역 안전 제어」: ${state.cargoShifted?'완료. 고정된 화물 일부를 안전하게 이동시켰다.':`미완료 (전표: ${state.seen.has('log')?'확인':'미확인'} / 고정 벨트: ${state.seen.has('straps')?'확인':'미확인'}). 선택 조사.`}<br>구형 보관 표시: ${state.cargoStorageRead?'분석 완료. 구형 화물 관리 시스템은 보관 위치와 고정 상태를 따로 기록했다.':state.cargoShifted?'조사 가능(미분석)':'화물 안쪽에 숨겨져 있음'}${state.seen.has('letter-event')?'<div class="flow-journal-letter">편지: 의뢰품 외의 봉투를 발견. 기록과는 별개로 나나가 마음에 걸려 하고 있다.</div>':''}` : ''}`
        : isZhTw()
        ? `<div class="flow-journal-category">${category}</div>已調查：${seenList}<br>已回收：${foundList}${id==='prologue' ? `<br>補充紀錄「遺留的作業紀錄」：${state.observationUnlocked?'已復原。比對工作服識別標示與漂浮勤務文件後，發現兩者指向同一保管區域。物主身分不明。':'尚未發現'}` : ''}${id==='arcade' ? `<br>影像終端機：${state.seen.has('hero-event')?'已修復並播放':state.terminalReady?'修理完成・等待播放':state.terminalSignalFixed?'已修復訊號接點':state.terminalDiagnosed?'電源正常・影像訊號異常':state.terminalPower?'已安裝電源電池':'尚未啟動'}` : ''}${id==='freighter' ? `<br>補充調查「貨艙區安全控制」：${state.cargoShifted?'已完成。已安全移開部分固定的貨物。':`未完成（貨物清單：${state.seen.has('log')?'已確認':'未確認'}／固定帶：${state.seen.has('straps')?'已確認':'未確認'}）。此為自由調查。`}<br>舊式保管顯示：${state.cargoStorageRead?'已解析。舊式貨物管理系統將保管位置與固定狀態分開記錄。':state.cargoShifted?'可調查（尚未解析）':'藏於貨物後方'}${state.seen.has('letter-event')?'<div class="flow-journal-letter">信件：發現委託品以外的信封。娜娜似乎相當在意。</div>':''}` : ''}`
        : isPtBr()
          ? `<div class="flow-journal-category">${category}</div>Inspecionado: ${seenList}<br>Coletado: ${foundList}${id==='prologue' ? `<br>Registro extra "Registro de serviço": ${state.observationUnlocked?'Restaurado. A etiqueta da jaqueta e os registros correspondem à mesma baia. Dono desconhecido.':'Não encontrado'}` : ''}${id==='arcade' ? `<br>Terminal de vídeo: ${state.seen.has('hero-event')?'Reparado e reproduzido':state.terminalReady?'Reparado — pronto para reproduzir':state.terminalSignalFixed?'Sinal reparado':state.terminalDiagnosed?'Energia OK — falha no sinal':state.terminalPower?'Célula instalada':'Sem energia'}` : ''}${id==='freighter' ? `<br>Opcional "Controle de carga": ${state.cargoShifted?'Concluído. Caixa central deslocada com segurança.':`Pendente (Manifesto: ${state.seen.has('log')?'Visto':'Não visto'} / Cintas: ${state.seen.has('straps')?'Vistas':'Não vistas'}). Opcional.`}<br>Painel de depósito: ${state.cargoStorageRead?'Analisado. O registro antigo separava posição e travamento.':state.cargoShifted?'Disponível para inspeção':'Oculto atrás da caixa'}${state.seen.has('letter-event')?'<div class="flow-journal-letter">Carta: Envelope fora da lista encontrado. Nana não para de pensar nele.</div>':''}` : ''}`
          : isEs()
            ? `<div class="flow-journal-category">${category}</div>Inspeccionado: ${seenList}<br>Recogido: ${foundList}${id==='prologue' ? `<br>Registro extra «Registro de servicio»: ${state.observationUnlocked?'Restaurado. La etiqueta de la chaqueta y los registros coinciden en la misma bahía. Dueño desconocido.':'Sin hallar'}` : ''}${id==='arcade' ? `<br>Terminal de video: ${state.seen.has('hero-event')?'Reparado y reproducido':state.terminalReady?'Reparado — listo para reproducir':state.terminalSignalFixed?'Señal reparada':state.terminalDiagnosed?'Energía OK — fallo de señal':state.terminalPower?'Celda instalada':'Sin energía'}` : ''}${id==='freighter' ? `<br>Opcional «Control de carga»: ${state.cargoShifted?'Completo. Caja central desplazada sin daño.':`Incompleto (Manifiesto: ${state.seen.has('log')?'Visto':'Sin ver'} / Correas: ${state.seen.has('straps')?'Vistas':'Sin ver'}). Opcional.`}<br>Panel de almacén: ${state.cargoStorageRead?'Analizado. El registro antiguo separaba ubicación y sujeción.':state.cargoShifted?'Disponible para revisar':'Oculto tras la caja'}${state.seen.has('letter-event')?'<div class="flow-journal-letter">Carta: Sobre fuera de lista hallado. Nana no deja de pensar en él.</div>':''}` : ''}`
            : isEn()
              ? `<div class="flow-journal-category">${category}</div>Inspected: ${seenList}<br>Recovered: ${foundList}${id==='prologue' ? `<br>Extra Log “Leftover Duty Log”: ${state.observationUnlocked?'Restored. Matching the jacket ID tag with the drifting duty logs linked them to the same bay. Owner unknown.':'Not yet found'}` : ''}${id==='arcade' ? `<br>Video Terminal: ${state.seen.has('hero-event')?'Restored & played':state.terminalReady?'Repaired — ready to play':state.terminalSignalFixed?'Signal link repaired':state.terminalDiagnosed?'Power OK — video signal fault':state.terminalPower?'Power cell installed':'Offline'}` : ''}${id==='freighter' ? `<br>Optional “Cargo Safety Control”: ${state.cargoShifted?'Complete. Safely shifted the center crate.':`Incomplete (Manifest: ${state.seen.has('log')?'Checked':'Unchecked'} / Straps: ${state.seen.has('straps')?'Checked':'Unchecked'}). Optional.`}<br>Old Storage Display: ${state.cargoStorageRead?'Analyzed. Legacy cargo logs tracked storage slots and restraints separately.':state.cargoShifted?'Available to inspect':'Hidden behind the crate'}${state.seen.has('letter-event')?'<div class="flow-journal-letter">Letter: Unlisted envelope discovered. Nana can’t stop thinking about it.</div>':''}` : ''}`
              : `<div class="flow-journal-category">${category}</div>調査済み：${seenList}<br>回収品：${foundList}${id==='prologue' ? `<br>補足記録「残された作業記録」：${state.observationUnlocked?'復元済み。作業服の識別表示と漂う勤務書類を照合すると、同じ保管区画に関係する記録が見つかった。持ち主の身元は未確定。':'未発見'}` : ''}${id==='arcade' ? `<br>映像端末：${state.seen.has('hero-event')?'復旧・再生済み':state.terminalReady?'修理完了・再生待ち':state.terminalSignalFixed?'信号接続を修復済み':state.terminalDiagnosed?'電源は正常・映像信号に異常':state.terminalPower?'電源セルを接続済み':'未起動'}` : ''}${id==='freighter' ? `<br>補足調査「貨物区画の安全制御」：${state.cargoShifted?'完了。固定された積荷の一部を安全にずらした。':`未完了（伝票：${state.seen.has('log')?'確認済み':'未確認'}／固定ベルト：${state.seen.has('straps')?'確認済み':'未確認'}）。任意調査。`}<br>旧保管表示：${state.cargoStorageRead?'解析済み。旧式の貨物管理では保管位置と固定状態を別々に記録していた。':state.cargoShifted?'調査可能（未解析）':'積荷の奥に隠れている'}${state.seen.has('letter-event')?'<div class="flow-journal-letter">手紙：依頼品外の封筒を発見。記録とは別に、ナナが気にかけている。</div>':''}` : ''}`;
      detail(t('調査記録','Scan Log','Registro','Registro','調查紀錄','조사 기록'), journal, [{ label: t('探索に戻る','Back','Volver','Voltar','返回探索','탐색으로 돌아가기'), run: closeDetail }]);
    };
    updateStage(id);
    saveProgress('stage');
  }

  function updateStage(id) {
    const stage = stages[id], state = st(id);
    // 手紙の発見後は技術的な解析表示を控えめにし、既存の会話を中心にする。
    root()?.classList.toggle('letter-discovered', id === 'freighter' && state.seen.has('letter-event'));
    const done = stage.required.filter(key => state.found.has(key)).length;
    document.getElementById('flowProgress').textContent = isKoKr()
      ? `회수품 ${done} / ${stage.required.length}${id === 'arcade' ? ` · 영상 단말기 ${state.seen.has('hero-event') ? '조사 완료' : '미조사'}` : ''}${id === 'freighter' ? ` · 편지 ${state.seen.has('letter-event') ? '발견' : '미발견'}` : ''}`
      : isZhTw()
      ? `回收品 ${done} / ${stage.required.length}${id === 'arcade' ? ` ・ 影像終端機 ${state.seen.has('hero-event') ? '已調查' : '未調查'}` : ''}${id === 'freighter' ? ` ・ 信件 ${state.seen.has('letter-event') ? '已發現' : '未發現'}` : ''}`
      : isPtBr()
        ? `Itens ${done} / ${stage.required.length}${id === 'arcade' ? ` · Terminal ${state.seen.has('hero-event') ? 'Pronto' : 'Pendente'}` : ''}${id === 'freighter' ? ` · Carta ${state.seen.has('letter-event') ? 'Encontrada' : 'Pendente'}` : ''}`
        : isEs()
          ? `Objetos ${done} / ${stage.required.length}${id === 'arcade' ? ` · Terminal ${state.seen.has('hero-event') ? 'Listo' : 'Pendiente'}` : ''}${id === 'freighter' ? ` · Carta ${state.seen.has('letter-event') ? 'Hallada' : 'Sin hallar'}` : ''}`
          : isEn()
            ? `Salvage ${done} / ${stage.required.length}${id === 'arcade' ? ` · Terminal ${state.seen.has('hero-event') ? 'Done' : 'Pending'}` : ''}${id === 'freighter' ? ` · Letter ${state.seen.has('letter-event') ? 'Found' : 'Unfound'}` : ''}`
            : `回収品 ${done} / ${stage.required.length}${id === 'arcade' ? ` ・ 映像端末 ${state.seen.has('hero-event') ? '調査済み' : '未調査'}` : ''}${id === 'freighter' ? ` ・ 手紙 ${state.seen.has('letter-event') ? '発見済み' : '未発見'}` : ''}`;
    if (id === 'prologue' || id === 'arcade') {
      const artwork = id === 'arcade' ? arcadeItemArt : prologueItemArt;
      document.getElementById('flowCargo').innerHTML = `<div class="flow-inventory">${stage.required.map(key => {
        const label = itemLabel(id, key, artwork[key].name);
        return state.found.has(key) ? `<div class="flow-cargo-slot" title="${label}">${itemPicture(key, id)}<small>${label}</small></div>` : `<div class="flow-cargo-slot empty" aria-label="${t('空きスロット','Empty slot','Ranura vacía','Espaço vazio','空格','빈 슬롯')}">＋</div>`;
      }).join('')}</div>`;
    } else if (id === 'freighter') {
      document.getElementById('flowCargo').innerHTML = `<div class="flow-inventory">${stage.required.map(key => {
        const label = itemLabel('freighter', key, freighterItemArt[key].name);
        return state.found.has(key) ? `<div class="flow-cargo-slot" title="${label}">${itemPicture(key, id)}<small>${label}</small></div>` : `<div class="flow-cargo-slot empty" aria-label="${t('空きスロット','Empty slot','Ranura vacía','Espaço vazio','空格','빈 슬롯')}">＋</div>`;
      }).join('')}</div>${state.seen.has('letter-event') ? `<p class="flow-story-cargo">${t('重要品：未配達の手紙（依頼品外）','Key Item: Undelivered Letter (off-manifest)','Objeto clave: Carta sin entregar (fuera de lista)','Item-chave: Carta não entregue (fora da lista)','重要物品：尚未送達的信（非委託品）','중요품: 전해지지 못한 편지(의뢰품 외)')}</p>` : ''}`;
    } else document.getElementById('flowCargo').textContent = [...state.found].join(isLatin() || isKoKr() ? ', ' : '、') || t('未回収','Empty','Vacío','Vazio','尚未回收','미회수');
    const discoveredStorage = id === 'freighter' && !!state.cargoShifted;
    const scannedCount = stage.hotspots.filter(h => state.seen.has(h.id)).length + (discoveredStorage && state.cargoStorageRead ? 1 : 0);
    document.getElementById('flowScan').textContent = t(`調査した箇所：${scannedCount} / ${stage.hotspots.length + (discoveredStorage ? 1 : 0)}`,`Scanned: ${scannedCount} / ${stage.hotspots.length + (discoveredStorage ? 1 : 0)}`,`Inspeccionados: ${scannedCount} / ${stage.hotspots.length + (discoveredStorage ? 1 : 0)}`,`Inspecionados: ${scannedCount} / ${stage.hotspots.length + (discoveredStorage ? 1 : 0)}`,`已調查處：${scannedCount} / ${stage.hotspots.length + (discoveredStorage ? 1 : 0)}`,`조사한 곳: ${scannedCount} / ${stage.hotspots.length + (discoveredStorage ? 1 : 0)}`);
    if (id === 'freighter') {
      const scene = root().querySelector('.flow-camera-scene');
      scene?.classList.toggle('cargo-shifted', !!state.cargoShifted);
      const marker = scene?.querySelector('.flow-storage-marker');
      if (marker) {
        marker.hidden = !state.cargoShifted;
        marker.classList.toggle('is-seen', !!state.cargoStorageRead);
      }
    }
    document.getElementById('flowReturn').disabled = done < stage.required.length || (id === 'arcade' && !state.seen.has('hero-event')) || (id === 'freighter' && !state.seen.has('letter-story'));
    root().querySelectorAll('[data-target]').forEach(btn => {
      const seen = state.seen.has(btn.dataset.target);
      btn.classList.toggle('is-seen', seen);
      btn.classList.toggle('is-collected', state.found.has(btn.dataset.target));
      if (!stage.art && seen) btn.style.borderColor = '#e1c29e';
    });
    if (id === 'prologue') root().querySelector('.flow-camera-scene')?.classList.toggle('record-solved',!!state.observationUnlocked);
    updatePuzzleInventory(id);
    if (isStageReady(id) && !missionNoticeShown.has(id)) {
      missionNoticeShown.add(id);
      showMissionNotice();
    }
    saveProgress('stage');
  }

  function isStageReady(id) {
    const state = st(id);
    return stages[id].required.every(key => state.found.has(key))
      && (id !== 'arcade' || state.seen.has('hero-event'))
      && (id !== 'freighter' || state.seen.has('letter-story'));
  }

  function getStageHint(id) {
    const state = st(id);
    if (isStageReady(id)) return t('回収と必要な調査はすべて完了した。右の「帰還する」から次へ進もう。','All required salvage and checks are done. Hit “Return” on the right to move on.','Todo está listo. Pulsa «Volver» a la derecha para seguir.','Tudo concluído. Clique em "Retornar" à direita para prosseguir.','回收與必要調查都已完成，點擊右側的「歸艦」前往下一段吧。','회수와 필요한 조사를 모두 마쳤다. 오른쪽 「귀환하기」를 눌러 다음으로 넘어가자.');
    if (id === 'prologue') {
      if (!state.found.has('shoe') && !state.unlocked && !state.tools.has('lockerKey')) return t('ロッカーは施錠されている。近くの宙を漂う鍵を探そう。','The locker’s locked. Look for a key floating nearby.','El casillero tiene llave. Busca una llave flotando cerca.','O armário está trancado. Procure uma chave flutuando por perto.','置物櫃上鎖了，找找附近漂浮在空中的鑰匙吧。','사물함이 잠겨 있다. 근처 허공에 떠다니는 열쇠를 찾아보자.');
      if (!state.found.has('shoe') && !state.unlocked) return t('古い鍵を手に入れた。ロッカーを調べて使ってみよう。','You have the old key. Check the locker to use it.','Tienes la llave antigua. Revisa el casillero para usarla.','Você pegou a chave antiga. Verifique o armário para usá-la.','拿到舊鑰匙了，去調查置物櫃試著開鎖吧。','낡은 열쇠를 손에 넣었다. 사물함을 조사해서 사용해 보자.');
      if (!state.found.has('shoe')) return t('開いたロッカーの奥に残されたものを調べよう。','Look inside the open locker.','Revisa el fondo del casillero abierto.','Olhe o que ficou no fundo do armário aberto.','看看打開的置物櫃深處留著什麼東西。','열린 사물함 안쪽에 남겨진 물건을 조사해 보자.');
      return t('机の上のオレンジ色のノートを調べて、回収しよう。','Check the orange notebook on the desk and take it.','Revisa el cuaderno naranja del escritorio y recógelo.','Inspecione o caderno laranja na mesa e colete-o.','調查桌上的橘色筆記本並回收吧。','책상 위의 주황색 노트를 조사하고 회수하자.');
    }
    if (id === 'arcade') {
      if (!state.seen.has('hero-event') && !state.terminalPower && !state.tools.has('powerCell')) return t('映像端末は動かない。空中に浮かぶ予備電源セルを探そう。','The video terminal’s dead. Find the spare power cell floating in the room.','El terminal de video no enciende. Busca la celda de energía flotando.','O terminal de vídeo não liga. Procure a célula de energia flutuando.','影像終端機沒有動靜，先找找漂浮在空中的備用電源電池吧。','영상 단말기가 작동하지 않는다. 공중에 떠 있는 예비 전원 셀을 찾아보자.');
      if (!state.seen.has('hero-event') && !state.terminalPower) return t('道具欄で予備電源セルを選び、壁の古い映像端末を調べよう。','Select the Spare Power Cell in Tools, then click the old video terminal on the wall.','Elige la celda de energía en Herramientas y toca el terminal de video.','Selecione a célula de energia em Ferramentas e toque no terminal de vídeo.','在道具欄選擇備用電源電池後，再調查牆上的老舊影像終端機吧。','도구란에서 예비 전원 셀을 선택한 뒤, 벽의 낡은 영상 단말기를 조사하자.');
      if (!state.seen.has('hero-event') && state.terminalReady) return t('端末の復旧が完了した。映像端末から古い映像を再生しよう。','Terminal’s back online. Play the old video from the terminal.','El terminal volvió en línea. Reproduce el video antiguo.','O terminal voltou ao ar. Reproduza o vídeo antigo.','終端機已經修復完成，透過影像終端機播放老舊影像吧。','단말기 복구가 완료되었다. 영상 단말기에서 낡은 영상을 재생해 보자.');
      if (!state.seen.has('hero-event') && !state.terminalDiagnosed) return t('電源が戻った端末を調べ、診断情報から原因を確かめよう。','Inspect the powered terminal and run diagnostics to find the fault.','Revisa el terminal con energía y ejecuta un diagnóstico.','Inspecione o terminal energizado e faça o diagnóstico para achar a falha.','調查已恢復供電的終端機，透過診斷資訊找出故障原因。','전원이 돌아온 단말기를 조사하고 진단 정보로 원인을 확인하자.');
      if (!state.seen.has('hero-event') && !state.terminalStandby && !state.terminalSignalFixed) return t('通電中は接続部を修理できない。端末を待機状態に切り替えよう。','Can’t repair a live link. Switch the terminal to Standby first.','No se puede reparar con corriente. Cambia el terminal a modo espera.','Não dá para reparar com corrente ativa. Coloque o terminal em Espera primeiro.','通電中無法修理接點，請先將終端機切換為待機狀態。','전원이 켜진 상태에서는 연결부를 수리할 수 없다. 단말기를 대기 상태로 전환하자.');
      if (!state.seen.has('hero-event') && !state.terminalSignalFixed) return t('待機状態で異常のある映像信号の接続を復旧しよう。','While in Standby, repair the faulty video signal link.','En modo espera, repara la conexión de señal de video.','Em modo de espera, repare a conexão do sinal de vídeo.','在待機狀態下，修復異常的影像訊號接點吧。','대기 상태에서 이상이 있는 영상 신호 연결부를 복구하자.');
      if (!state.seen.has('hero-event')) return t('信号が回復した。通電テストで画面を起動しよう。','Signal’s restored. Run the Power Test to bring the screen up.','Señal restaurada. Ejecuta la prueba de energía para encenderla.','Sinal restaurado. Faça o teste de energia para ligar a tela.','訊號已恢復，執行通電測試啟動畫面吧。','신호가 복구되었다. 통전 테스트로 화면을 켜 보자.');
      const missing = stages.arcade.hotspots.filter(h => h.collect && !state.found.has(h.id)).map(h => hsCargo('arcade', h));
      return isKoKr() ? `영상은 확인했다. 남은 회수품은 「${missing.join(', ')}」이다.` : isZhTw() ? `影像已看完，剩下的回收品是「${missing.join('、')}」。` : isPtBr() ? `Vídeo assistido. Falta coletar: ${missing.join(', ')}.` : isEs() ? `Video visto. Falta recoger: ${missing.join(', ')}.` : isEn() ? `Video’s done. Still need to recover: ${missing.join(', ')}.` : `映像は見つかった。残る回収品は「${missing.join('・')}」だ。`;
    }
    const missing = stages.freighter.hotspots.filter(h => h.collect && !state.found.has(h.id)).map(h => hsCargo('freighter', h));
    if (!state.seen.has('letter-story')) {
      if (!state.tools.has('brokenCard') && !state.tools.has('repairedCard')) return t('貨物室に漂う古い認証カードを探そう。','Look for the old access card floating in the cargo bay.','Busca la tarjeta de acceso flotando en la bodega.','Procure o cartão de acesso antigo flutuando no porão de carga.','找找漂浮在貨艙中的老舊認證卡吧。','화물실에 떠다니는 낡은 인증 카드를 찾아보자.');
      if (!state.tools.has('circuitPart') && !state.tools.has('repairedCard')) return t('認証カードが壊れている。別の場所で修理用回路部品を探そう。','The access card’s damaged. Look elsewhere for a repair circuit part.','La tarjeta está dañada. Busca una pieza de circuito en otro lugar.','O cartão está danificado. Procure uma peça de circuito em outro lugar.','認證卡損壞了，到別處找找維修用電路零件吧。','인증 카드가 망가져 있다. 다른 곳에서 수리용 회로 부품을 찾아보자.');
      if (state.tools.has('brokenCard') && state.tools.has('circuitPart')) return t('道具欄の「組み合わせる」でカードを修復しよう。','Use “Combine” in Tools to repair the access card.','Usa «Combinar» en Herramientas para reparar la tarjeta.','Use "Combinar" em Ferramentas para consertar o cartão.','點選道具欄的「組合」來修復認證卡吧。','도구란의 「조합하기」로 카드를 수리하자.');
      if (!state.unlocked) return t('修復したカードを道具欄で選び、貨物ケースを調べよう。','Select the repaired card in Tools, then click the cargo case.','Elige la tarjeta reparada en Herramientas y toca la caja de carga.','Selecione o cartão reparado em Ferramentas e toque na caixa de carga.','在道具欄選擇修復好的認證卡，再去調查貨物箱吧。','수리한 카드를 도구란에서 선택하고 화물 케이스를 조사하자.');
      if (!state.seen.has('letter-event')) return t('開いた貨物ケースに古い封筒が残されている。','An old envelope is tucked inside the open cargo case.','Hay un sobre antiguo dentro de la caja de carga abierta.','Há um envelope antigo dentro da caixa de carga aberta.','打開的貨物箱裡留著一個老舊信封。','열린 화물 케이스 안에 낡은 봉투가 남아 있다.');
      if (missing.length) return isKoKr() ? `편지는 발견했다. 의뢰품 「${missing.join(', ')}」 회수를 계속하자.` : isZhTw() ? `已經找到信件。繼續回收委託品「${missing.join('、')}」吧。` : isPtBr() ? `Carta encontrada. Falta coletar: ${missing.join(', ')}.` : isEs() ? `Carta hallada. Falta recoger: ${missing.join(', ')}.` : isEn() ? `Letter found. Still need to salvage: ${missing.join(', ')}.` : `手紙は発見した。依頼品「${missing.join('・')}」の回収を続けよう。`;
      return t('依頼品は揃った。ナナと手紙について確認しよう。','All manifest items secured. Talk with Nana about the letter.','Todo listo. Habla con Nana sobre la carta.','Todos os itens da lista foram coletados. Converse com a Nana sobre a carta.','委託品都收齊了，跟娜娜確認那封信的事吧。','의뢰품은 모두 모았다. 나나와 편지에 대해 확인해 보자.');
    }
    return isKoKr() ? `남은 회수품은 「${missing.join(', ')}」이다. 화물 구역을 찾아보자.` : isZhTw() ? `剩下的回收品是「${missing.join('、')}」，在貨艙區裡找找看吧。` : isPtBr() ? `Falta coletar: ${missing.join(', ')}. Vasculhe o porão de carga.` : isEs() ? `Falta recoger: ${missing.join(', ')}. Revisa la bodega.` : isEn() ? `Still need to salvage: ${missing.join(', ')}. Search the cargo bay.` : `残る回収品は「${missing.join('・')}」。貨物区画を探そう。`;
  }

  function showStageHint(id) {
    const state = st(id);
    const signature = [id,[...state.found].sort().join(','),[...state.tools].sort().join(','),!!state.unlocked,!!state.terminalPower,!!state.terminalDiagnosed,!!state.terminalStandby,!!state.terminalSignalFixed,!!state.terminalReady,!!state.seen.has('hero-event'),!!state.seen.has('letter-event'),!!state.seen.has('letter-story')].join('|');
    if (state.stageHintSignature !== signature) {state.stageHintSignature=signature;state.stageHintLevel=0;}
    state.stageHintLevel=Math.min(3,(state.stageHintLevel||0)+1);
    const level=state.stageHintLevel;
    const early = isKoKr() ? {
      prologue:['회수품 주변에도 조사할 수 있는 물건들이 남아 있다.','사물함과 책상 주변을 유심히 살펴보며 단서를 확인하자.'],
      arcade:['단말기가 어떤 상태인지 주변 장치와 함께 확인해 보자.','단말기 표시와 도구란을 대조하며 어느 계통을 다뤄야 할지 생각해 보자.'],
      freighter:['화물의 상태와 남겨진 기록을 둘 다 확인해 보자.','보관물과 인증 장치의 상태를 조사하고 무엇이 부족한지 비교해 보자.'],
    } : isZhTw() ? {
      prologue:['回收品周圍也留有其他可以調查的東西。','仔細觀察置物櫃與書桌附近，尋找線索吧。'],
      arcade:['確認一下終端機的狀態，以及周圍漂浮的設備。','對照終端機顯示與道具欄，想想該操作哪一條線路。'],
      freighter:['同時確認一下貨物的狀態與遺留的紀錄吧。','調查保管物與認證裝置的狀態，看看還缺什麼。'],
    } : isPtBr() ? {
      prologue:['Há outros objetos inspecionáveis flutuando perto dos alvos.','Observe bem ao redor do armário e da mesa.'],
      arcade:['Verifique o estado do terminal e o equipamento flutuando por perto.','Compare o visor do terminal com suas ferramentas para saber qual linha mexer.'],
      freighter:['Verifique tanto o estado da carga quanto os registros que sobraram.','Compare os itens guardados e o leitor para ver o que falta.'],
    } : isEs() ? {
      prologue:['Hay más objetos revisables flotando cerca de los objetivos.','Observa bien alrededor del casillero y el escritorio.'],
      arcade:['Revisa el estado del terminal y el equipo que flota cerca.','Compara el estado del terminal con tus herramientas para ver qué línea tocar.'],
      freighter:['Revisa tanto el estado de la carga como los registros que quedaron.','Compara los objetos guardados y el lector para ver qué falta.'],
    } : isEn() ? {
      prologue:['Other inspectable things drift near the salvage targets.','Look closely around the locker and desk for clues.'],
      arcade:['Check the terminal’s condition—and the hardware floating nearby.','Compare the terminal readout with your Tools to figure out which line to work on.'],
      freighter:['Check both the cargo state and the leftover records.','Look over the stored gear and access unit to see what’s missing.'],
    } : {
      prologue:['回収品の周囲にも、調べられるものが残っている。','ロッカーや机の近くを観察して、手がかりを確かめよう。'],
      arcade:['端末がどんな状態なのか、周囲の装置も含めて確認しよう。','端末の表示と道具欄を照らし合わせ、どの系統を操作すべきか考えよう。'],
      freighter:['貨物の状態と、残された記録の両方を確認しよう。','保管物や認証装置の状態を調べ、何が足りないか比べてみよう。'],
    };
    const message=isStageReady(id)?getStageHint(id):level<3?early[id][level-1]:getStageHint(id);
    updateStage(id);
    detail(t(`探索ヒント ${level}/3`,`Hint ${level}/3`,`Pista ${level}/3`,`Pista ${level}/3`,`探索提示 ${level}/3`,`탐색 힌트 ${level}/3`),message,[
      ...(id==='prologue'?[{label:t('作業服・書類の照合ヒント','ID Match Hint','Pista de cotejo ID','Pista de conferência ID','工作服與文件比對提示','작업복·서류 대조 힌트'),run:showPrologueObservationHint}]:[]),
      ...(level<3&&!isStageReady(id)?[{label:t('次の段階を見る','Next Hint','Siguiente pista','Próxima pista','查看下一段提示','다음 힌트 보기'),run:()=>showStageHint(id)}]:[]),
      {label:t('探索に戻る','Back','Volver','Voltar','返回探索','탐색으로 돌아가기'),run:closeDetail},
    ]);
  }

  function showMissionNotice() {
    const wrap = root().querySelector('.flow-wrap');
    if (!wrap) return;
    if (missionNoticeTimer) clearTimeout(missionNoticeTimer);
    wrap.querySelector('.flow-mission-notice')?.remove();
    const notice = document.createElement('div');
    notice.className = 'flow-mission-notice';
    notice.setAttribute('role', 'status');
    notice.innerHTML = `<strong>RECOVERY COMPLETE</strong><span>${t('回収確認完了 — 帰還できます','All items secured — Ready to return','Objetos asegurados — Listo para volver','Itens garantidos — Pronto para retornar','回收確認完成 — 可以歸艦了','회수 확인 완료 — 귀환할 수 있습니다')}</span>`;
    wrap.append(notice);
    document.getElementById('flowProgress')?.classList.add('recovery-flash');
    try {
      const AudioType = window.AudioContext || window.webkitAudioContext;
      if (AudioType) {
        signalAudio ||= new AudioType();
        signalAudio.resume();
        const now = signalAudio.currentTime;
        [523, 784].forEach((frequency, index) => {
          const osc = signalAudio.createOscillator(), gain = signalAudio.createGain();
          const start = now + index * .13;
          osc.type = 'sine'; osc.frequency.value = frequency;
          gain.gain.setValueAtTime(.0001, start);
          gain.gain.exponentialRampToValueAtTime(effectVolume(.05), start + .015);
          gain.gain.exponentialRampToValueAtTime(.0001, start + .16);
          osc.connect(gain); gain.connect(signalAudio.destination);
          osc.start(start); osc.stop(start + .18);
        });
      }
    } catch (_) { /* 無音環境でも進行する */ }
    missionNoticeTimer = setTimeout(() => { notice.remove(); document.getElementById('flowProgress')?.classList.remove('recovery-flash'); }, 1700);
  }

  function updatePuzzleInventory(id) {
    const el = document.getElementById('flowTools');
    if (!el) return;
    const state = st(id), definitions = puzzleTools[id];
    if (!definitions) { el.innerHTML = ''; return; }
    const owned = [...state.tools].filter(key => definitions[key]);
    const help = id === 'arcade'
      ? state.seen.has('hero-event') ? t('映像端末は起動済み。探索を続けよう。','Video terminal is online. Keep exploring.','Terminal en línea. Sigue explorando.','Terminal no ar. Continue explorando.','影像終端機已啟動，繼續探索吧。','영상 단말기는 이미 작동했다. 탐색을 계속하자.')
      : state.terminalPower ? t('映像端末に電源が届いた。右上の端末を調べ、診断と修理を進めよう。','Power reached the terminal. Inspect the top-right unit to diagnose and repair it.','El terminal tiene energía. Revísalo arriba a la derecha para diagnosticar.','O terminal recebeu energia. Inspecione-o no alto à direita para diagnosticar.','影像終端機已通電。調查右上方的終端機，進行診斷與修理吧。','영상 단말기에 전원이 들어왔다. 오른쪽 위 단말기를 조사해 진단과 수리를 진행하자.')
      : state.tools.has('powerCell') ? t('① 下の「予備の電源セル」をタップして選択 → ② 探索画像の右上にある映像端末をタップ。','1. Tap “Spare Power Cell” below → 2. Tap the Video Terminal at top-right.','1. Elige «Celda de energía» abajo → 2. Toca el terminal arriba a la derecha.','1. Selecione "Célula de energia" abaixo → 2. Toque no terminal no alto à direita.','① 點選下方的「備用電源電池」 → ② 再點擊畫面右上方的影像終端機。','① 아래 「예비 전원 셀」을 탭해 선택 → ② 탐색 화면 오른쪽 위의 영상 단말기를 탭.')
      : t('探索画像に浮かぶ予備の電源セルを見つけて回収しよう。','Find the spare power cell floating in the scene.','Busca la celda de energía flotando en la escena.','Encontre a célula de energia flutuando na cena.','找找漂浮在探索畫面中的備用電源電池並回收吧。','탐색 화면에 떠 있는 예비 전원 셀을 찾아 회수하자.')
      : id === 'freighter' ? state.unlocked ? t('貨物ケースの認証が完了しました。','Cargo case unlocked.','Caja de carga desbloqueada.','Caixa de carga destravada.','貨物箱認證已完成。','화물 케이스 인증이 완료되었습니다.')
      : state.tools.has('repairedCard') ? t('修復した認証カードをタップして選択 → 右側の貨物ケースをタップ。','Select the Repaired Access Card → Tap the cargo case on the right.','Elige la tarjeta reparada → Toca la caja de carga a la derecha.','Selecione o cartão reparado → Toque na caixa de carga à direita.','點選修復好的認證卡 → 再點擊右側的貨物箱。','수리한 인증 카드를 탭해 선택 → 오른쪽 화물 케이스를 탭.')
      : t('破損した認証カードと修理用回路部品を回収すると、ここに「組み合わせる」ボタンが出る。','Collect both the damaged card and circuit part to unlock the Combine button here.','Recoge la tarjeta dañada y el circuito para habilitar Combinar aquí.','Pegue o cartão danificado e a peça de circuito para liberar Combinar aqui.','回收破損的認證卡與維修用電路零件後，這裡會出現「組合」按鈕。','손상된 인증 카드와 수리용 회로 부품을 모두 회수하면 이곳에 「조합하기」 버튼이 나타납니다.')
      : t('見つけた道具はここに入る。ロッカーの鍵は持っているだけで使える。','Found tools appear here. Carrying the locker key is enough to use it.','Aquí aparecen las herramientas. Llevar la llave basta para usarla.','As ferramentas aparecem aqui. Basta carregar a chave para usá-la.','找到的道具會收在這裡。置物櫃鑰匙只要帶在身上就能直接使用。','찾은 도구는 이곳에 보관됩니다. 사물함 열쇠는 소지하기만 해도 사용할 수 있습니다.');
    const canCombine = id === 'freighter' && state.tools.has('brokenCard') && state.tools.has('circuitPart');
    el.innerHTML = `<div class="flow-tools-heading">${t('TOOLS / 道具・重要品','TOOLS','HERRAMIENTAS','FERRAMENTAS','TOOLS / 道具・重要物品','TOOLS / 도구·중요품')}</div><p class="flow-tool-help">${help}</p><div class="flow-tools-list">${owned.length ? owned.map(key => {
      const tool = definitions[key];
      const name = toolLabel(id, key, tool.name);
      return `<button class="flow-tool${state.selectedTool === key ? ' selected' : ''}" type="button" data-tool="${key}" aria-pressed="${state.selectedTool === key}" title="${name}">${tool.src ? `<img src="${tool.src}" alt="">` : `<span aria-hidden="true">${tool.symbol}</span>`}<small>${name}</small><em>${state.selectedTool === key ? t('選択中 ✓','Selected ✓','Elegido ✓','Ativo ✓','已選取 ✓','선택됨 ✓') : t('タップして選択','Tap to select','Tocar','Selecionar','點擊選取','탭하여 선택')}</em></button>`;
    }).join('') : `<span class="flow-tool-empty">${t('まだ道具はありません','No tools yet','Sin herramientas','Sem ferramentas','目前還沒有道具','아직 도구가 없습니다')}</span>`}</div>${canCombine ? `<button class="flow-combine" id="flowCombine" type="button">${t('認証カード ＋ 回路部品を組み合わせる','Combine Card + Circuit Part','Combinar tarjeta + circuito','Combinar cartão + circuito','組合認證卡 ＋ 電路零件','인증 카드 ＋ 회로 부품 조합하기')}</button>` : ''}${state.selectedTool ? `<p class="flow-selection-status">${t('選択中：','Selected: ','Elegido: ','Selecionado: ','已選取：','선택 중: ')}${toolLabel(id, state.selectedTool, definitions[state.selectedTool].name)}</p>` : ''}`;
    el.querySelectorAll('[data-tool]').forEach(btn => btn.onclick = () => selectPuzzleTool(id, btn.dataset.tool));
    if (canCombine) document.getElementById('flowCombine').onclick = () => combineFreighterTools();
    saveProgress('stage');
  }

  function combineFreighterTools() {
    const state = st('freighter');
    if (!state.tools.has('brokenCard') || !state.tools.has('circuitPart')) return;
    state.tools.delete('brokenCard');
    state.tools.delete('circuitPart');
    state.tools.add('repairedCard');
    state.selectedTool = null;
    stageDialogue('エステバン', t('「……よし。回路をつなぎ直した。これで認証くらいは通るだろ。カードを選んでケースに使え。」','"...There. Patched the lead. Ought to pass the reader now. Select the card and try the case."','"...Listo. Circuito puenteado. Debería pasar el lector. Elige la tarjeta y prueba la caja."','"...Pronto. Refiz a trilha do circuito. Deve passar no leitor agora. Selecione o cartão e teste na caixa."','「……好，電路重新接上了，這樣應該過得了認證。選取卡片拿去刷貨物箱吧。」','"……좋아. 회로를 다시 이었다. 이 정도면 인증쯤은 통과하겠지. 카드를 골라서 케이스에 써 봐."'));
    updatePuzzleInventory('freighter');
  }

  function selectPuzzleTool(id, key) {
    const state = st(id);
    if (!state.tools.has(key)) return;
    if (state.selectedTool === key) {
      state.selectedTool = null;
      stageDialogue('調査', t('道具の選択を解除した。','Tool deselected.','Herramienta deseleccionada.','Ferramenta desmarcada.','已取消選取道具。','도구 선택을 해제했습니다.'));
    } else if (id === 'freighter' && ((state.selectedTool === 'brokenCard' && key === 'circuitPart') || (state.selectedTool === 'circuitPart' && key === 'brokenCard'))) {
      return combineFreighterTools();
    } else {
      state.selectedTool = key;
      const name = toolLabel(id, key, puzzleTools[id][key].name);
      stageDialogue('調査', t(`「${name}」を選択中。対象をクリックして使用する。`,`Selected “${name}”. Click a target to use it.`,`«${name}» seleccionada. Toca un objetivo para usarla.`,`"${name}" selecionado. Toque em um alvo para usar.`,`已選取「${name}」，點擊目標即可使用。`,`「${name}」 선택 중. 대상을 클릭하여 사용합니다.`));
    }
    updatePuzzleInventory(id);
  }

  function pickupPuzzleTool(id, key) {
    const state = st(id);
    if (state.tools.has(key) || (id === 'arcade' && state.terminalPower) || (id === 'freighter' && state.tools.has('repairedCard'))) {
      stageDialogue('調査', t('この道具はすでに回収した。','Already picked this up.','Ya recogiste esto.','Você já pegou isso.','這個道具已經回收過了。','이 도구는 이미 회수했습니다.'));
      return;
    }
    state.tools.add(key);
    window.gameSfx?.play('collect');
    renderStage(id);
    stageDialogue('エステバン', id === 'prologue'
      ? t('「……ロッカーの鍵か。どこからか漂ってきたんだな。試してみるか。」','"...Locker key. Drifted loose from somewhere. Worth a shot."','"...Llave de casillero. Se soltó por ahí. Habrá que probarla."','"...Chave de armário. Deve ter se soltado por aí. Vamos testar."','「……置物櫃的鑰匙啊？不知從哪裡漂過來的，去試試看吧。」','"……사물함 열쇠인가. 어딘가에서 떠밀려 왔군. 한 번 써 볼까."')
      : id === 'arcade'
        ? t('「……予備の電源セルか。映像端末に使えるかもしれねえな。」','"...Spare power cell. Might wake up that video terminal."','"...Celda de energía de repuesto. Quizá reviva ese terminal."','"...Célula de energia reserva. Talvez dê vida àquele terminal de vídeo."','「……備用電源電池嗎？說不定能用在影像終端機上。」','"……예비 전원 셀인가. 영상 단말기에 쓸 수 있을지도 모르겠군."')
        : key === 'brokenCard'
          ? t('「……古い認証カードか。端子が傷んでやがる。」','"...Old access card. Contacts are chewed up."','"...Vieja tarjeta de acceso. Tiene los contactos destrozados."','"...Cartão de acesso antigo. Os contatos estão todos detonados."','「……老舊認證卡啊，接點都受損了。」','"……낡은 인증 카드군. 단자가 다 망가졌어."')
          : t('「……小さな回路部品だ。認証カードの補修に使えるかもしれねえ。」','"...Small circuit part. Might patch up that access card."','"...Un circuito pequeño. Quizá sirva para arreglar la tarjeta."','"...Uma peça pequena de circuito. Talvez dê para consertar o cartão."','「……小小的電路零件，說不定可以用來修補認證卡。」','"……작은 회로 부품이다. 인증 카드 보수에 쓸 수 있을지도 모르겠군."'));
  }

  function detail(title, body, actions, image) {
    const el = document.getElementById('flowDetail');
    el.hidden = false;
    const explicitPrimary = actions.some(action => action.primary);
    el.innerHTML = `<div class="flow-detail-inner${image ? ' with-scene' : ''}"><h2>${title}</h2>${image ? `<img class="flow-detail-scene" src="${publicImagePath(image)}" alt="${t(`${title}の拡大探索画面`,`Close-up: ${title}`,`Detalle: ${title}`,`Detalhe: ${title}`,`${title}的放大探索畫面`,`${title} 확대 탐색 화면`)}">` : ''}<p>${body}</p><div class="flow-detail-actions">${actions.map((x, i) => `<button class="${explicitPrimary ? (x.primary ? 'flow-action' : 'flow-subaction') : (i === actions.length - 1 ? 'flow-action' : 'flow-subaction')}" data-detail="${i}">${x.label}</button>`).join('')}</div></div>`;
    el.querySelectorAll('[data-detail]').forEach(btn => btn.onclick = () => actions[Number(btn.dataset.detail)].run());
  }
  function closeDetail() { const el = document.getElementById('flowDetail'); if (el) el.hidden = true; }
  function collect(stageId, key, name) {
    window.gameSfx?.play('collect');
    st(stageId).found.add(key);
    st(stageId).seen.add(key);
    closeDetail();
    stageDialogue('エステバン', t(`「${name}、確保した」`,`"${name} secured."`,`"${name}, asegurado."`,`"${name}, garantido."`,`「${name}，到手了。」`,`"${name}, 확보했다."`));
    updateStage(stageId);
    if (stageId === 'freighter') {
      if (st('freighter').letterPending && stages.freighter.required.every(item => st('freighter').found.has(item))) {
        st('freighter').letterPending = false;
        chapterSixItemTalk(key, chapterSixLetterFound);
      } else chapterSixItemTalk(key);
    }
  }

  function inspectPrologueItem(key, back) {
    const entry = prologueItemArt[key];
    const name = itemLabel('prologue', key, entry.name);
    const recovered = st('prologue').found.has(key);
    const context = stageLoc('prologue')?.items?.[key]?.context || (key === 'shoe'
      ? '幼い子供が履いていた小さな靴だ。ここまで持ち主を待っていたのかもしれない。'
      : '机に残されたノート。表紙には子供が描いたような家の絵がある。');
    detail(name, `${itemPicture(key)}<span class="flow-item-description">${recovered ? t('すでに回収袋へ収めた。','Already stowed in the salvage bag.','Ya guardado en la bolsa.','Já guardado na bolsa.','已經收進回收袋裡了。','이미 회수 가방에 넣었다.') : context}</span>`, [
      { label: t('戻る','Back','Volver','Voltar','返回','돌아가기'), run: back },
      ...(recovered ? [] : [{ label: t('丁寧に回収する','Collect Carefully','Recoger con cuidado','Coletar com cuidado','小心地回收','조심스럽게 회수하기'), run: () => collect('prologue', key, name) }]),
    ]);
    document.getElementById('flowDetail').querySelector('.flow-detail-inner').classList.add('with-item');
  }

  function showArcadeRepair(message='') {
    const state = st('arcade');
    if (state.seen.has('hero-event')) return;
    const ready = !!state.terminalReady;
    const powered = !state.terminalStandby;
    const signal = state.terminalSignalFixed ? t('正常 / LINK OK','LINK OK','ENLACE OK','SINAL OK','正常 / LINK OK','정상 / LINK OK') : state.terminalDiagnosed ? t('異常 / OPEN','FAULT / OPEN','FALLO / ABIERTO','FALHA / ABERTO','異常 / OPEN','이상 / OPEN') : t('未診断 / UNKNOWN','UNKNOWN','SIN DIAGNOSTICAR','NÃO VERIFICADO','未診斷 / UNKNOWN','미진단 / UNKNOWN');
    const actions = ready
      ? [{label:t('古い映像を再生する','Play Old Video','Reproducir video','Reproduzir vídeo','播放老舊影像','낡은 영상 재생하기'),primary:true,run:startArcadeVideo},{label:t('探索に戻る','Back','Volver','Voltar','返回探索','탐색으로 돌아가기'),run:closeDetail}]
      : [
        ...(!state.terminalDiagnosed ? [{label:t('機械の状態を診断する','Run Diagnostics','Diagnosticar','Diagnosticar','診斷機器狀態','기계 상태 진단하기'),primary:true,run:()=>operateArcadeRepair('diagnose')}] : []),
        ...(state.terminalDiagnosed && !state.terminalSignalFixed ? [
          {label:powered?t('待機状態に切り替える','Switch to Standby','Modo espera','Modo espera','切換為待機狀態','대기 상태로 전환'):t('電源を戻す','Restore Power','Restaurar energía','Religar energia','恢復電源','전원 복구하기'),run:()=>operateArcadeRepair('standby')},
          {label:t('信号接続部を修理する','Repair Video Signal','Reparar señal','Reparar sinal','修理訊號接點','신호 연결부 수리하기'),primary:true,run:()=>operateArcadeRepair('repair')},
        ] : []),
        ...(state.terminalSignalFixed ? [{label:t('通電テストを行う','Run Power Test','Prueba de energía','Teste de energia','執行通電測試','통전 테스트 실행'),primary:true,run:()=>operateArcadeRepair('test')}] : []),
        {label:t(`診断ヒント（${Math.min(3,(state.terminalHintLevel||0)+1)}/3）`,`Hint (${Math.min(3,(state.terminalHintLevel||0)+1)}/3)`,`Pista (${Math.min(3,(state.terminalHintLevel||0)+1)}/3)`,`Pista (${Math.min(3,(state.terminalHintLevel||0)+1)}/3)`,`診斷提示（${Math.min(3,(state.terminalHintLevel||0)+1)}/3）`,`진단 힌트 (${Math.min(3,(state.terminalHintLevel||0)+1)}/3)`),run:showArcadeRepairHint},
        {label:t('探索に戻る','Back','Volver','Voltar','返回探索','탐색으로 돌아가기'),run:closeDetail},
      ];
    const justDiag = message.startsWith('電源供給と表示回路は正常') || message.startsWith('Power and display circuits') || message.startsWith('Energía y pantalla') || message.startsWith('Energia e circuito') || message.startsWith('電源供應與顯示電路正常') || message.startsWith('전원 공급과 표시 회로는 정상');
    const body = `<span class="arcade-service ${ready?'is-ready':powered?'is-powered':'is-standby'} ${state.terminalDiagnosed?'is-diagnosed':''} ${state.terminalSignalFixed?'is-linked':''} ${justDiag?'just-diagnosed':''}" role="group" aria-label="${t('映像端末の診断情報','Video terminal diagnostics','Diagnóstico del terminal de video','Diagnóstico do terminal de vídeo','影像終端機診斷資訊','영상 단말기 진단 정보')}">
      <span class="arcade-service-display"><span class="arcade-noise" aria-hidden="true"></span><span class="arcade-service-lamp" aria-hidden="true"></span><strong>${ready?'VIDEO SYSTEM / ONLINE':'VIDEO SYSTEM / DIAGNOSTIC'}</strong><span>${ready?t('起動完了：信号復旧','ONLINE — SIGNAL RESTORED','EN LÍNEA — SEÑAL RESTAURADA','NO AR — SINAL RESTAURADO','啟動完成：訊號已恢復','가동 완료: 신호 복구'):powered?t('電源投入中 / LIVE','POWER LIVE','CON CORRIENTE','ENERGIZADO','供電中 / LIVE','전원 공급 중 / LIVE'):t('待機モード / SAFE','STANDBY / SAFE','MODO ESPERA / SEGURO','EM ESPERA / SEGURO','待機模式 / SAFE','대기 모드 / SAFE')}</span></span>
      <span class="arcade-circuit" aria-hidden="true"><span class="arcade-node power-node">PWR<i></i></span><span class="arcade-circuit-link"></span><span class="arcade-node signal-node">SIG<i></i></span><span class="arcade-circuit-link"></span><span class="arcade-node display-node">DISP<i></i></span></span>
      <span class="arcade-service-rows"><span><strong>${t('POWER / 電源供給','POWER','ENERGÍA','ENERGIA','POWER / 電源供應','POWER / 전원 공급')}</strong><em>${powered?t('正常 / ON','OK / ON','OK / ON','OK / ON','正常 / ON','정상 / ON'):t('待機 / OFF','STANDBY / OFF','ESPERA / OFF','ESPERA / OFF','待機 / OFF','대기 / OFF')}</em></span><span><strong>${t('SIGNAL / 映像信号','VIDEO SIGNAL','SEÑAL VIDEO','SINAL VÍDEO','SIGNAL / 影像訊號','SIGNAL / 영상 신호')}</strong><em class="${state.terminalSignalFixed?'healthy':'warning'}">${signal}</em></span><span><strong>${t('DISPLAY / 表示回路','DISPLAY','PANTALLA','TELA','DISPLAY / 顯示電路','DISPLAY / 표시 회로')}</strong><em>${state.terminalDiagnosed||ready?t('正常 / OK','OK','OK','OK','正常 / OK','정상 / OK'):t('未診断','UNKNOWN','SIN VER','SEM VER','未診斷','미진단')}</em></span></span>
      <span class="arcade-service-note">${message|| (ready?t('ノイズが消え、画面が安定している。','Static cleared. Picture is steady.','Se fue la estática. Imagen estable.','A estática sumiu. A imagem está estável.','雜訊已經消失，畫面恢復穩定。','노이즈가 사라지고 화면이 안정되었다.'):state.terminalSignalFixed?t('信号経路が復旧した。通電テストで確認しよう。','Signal link restored. Run a Power Test to boot.','Señal restaurada. Ejecuta la prueba de energía.','Sinal restaurado. Faça o teste de energia para ligar.','訊號路徑已修復，執行通電測試確認看看吧。','신호 경로가 복구되었다. 통전 테스트로 확인해 보자.'):state.terminalDiagnosed?t('信号接続部に異常がある。通電状態を確認して、安全に修理しよう。','Video signal line is open. Check power state before touching the contacts.','Línea de video abierta. Revisa la corriente antes de tocar los contactos.','Linha de vídeo aberta. Confira o estado da energia antes de mexer nos contatos.','訊號接點出現異常。請確認供電狀態後再安全進行修理。','신호 연결부에 이상이 있다. 전원 상태를 확인하고 안전하게 수리하자.'):t('電源セルの接続後も映像は映らない。どの系統に異常があるか診断できそうだ。','Power cell installed, still no picture. Run diagnostics to isolate the fault.','Celda instalada, pero sigue sin imagen. Ejecuta un diagnóstico.','Célula instalada, mas ainda sem imagem. Faça um diagnóstico para achar a falha.','裝上電源電池後畫面依然沒有顯示，似乎可以先診斷是哪條線路異常。','전원 셀을 연결했는데도 화면이 나오지 않는다. 어느 계통에 이상이 있는지 진단할 수 있을 것 같다.'))}</span>
    </span>`;
    detail(t('古い映像端末 / 故障診断','Old Video Terminal — Diagnostics','Terminal de video — Diagnóstico','Terminal de vídeo — Diagnóstico','老舊影像終端機 / 故障診斷','낡은 영상 단말기 / 고장 진단'), body, actions);
    document.getElementById('flowDetail')?.querySelector('.flow-detail-inner')?.classList.add('with-arcade-service');
  }
  function showArcadeRepairHint() {
    const state = st('arcade');
    state.terminalHintLevel = Math.min(3,(state.terminalHintLevel||0)+1);
    const hints = isKoKr() ? [
      '단말기에는 여러 계통이 있다. 먼저 진단 표시로 어느 부분이 정상인지 확인해 보자.',
      '전원과 표시 회로가 정상이라면 이상이 있는 곳은 영상 신호다. 연결부를 만지기 전에 전원 상태를 확인하자.',
      '수리할 때는 대기 상태로 전환해야 한다. 신호 연결부를 고친 뒤 통전 테스트로 화면이 안정되는지 확인하자.',
    ] : isZhTw() ? [
      '終端機分成多個系統。先執行診斷，確認哪些部分正常吧。',
      '既然電源和顯示電路都正常，出問題的就是影像訊號。動手碰觸接點前，請先確認電源狀態。',
      '修理時必須切到待機狀態。修好訊號接點後，再執行通電測試確認畫面是否穩定。',
    ] : isPtBr() ? [
      'O terminal tem três subsistemas. Faça o diagnóstico para ver quais estão funcionando.',
      'Se Energia e Tela estão normais, a falha é no Sinal. Confira a corrente antes de tocar nos contatos.',
      'Coloque em Modo espera antes de reparar. Depois de consertar o sinal, faça o Teste de energia.',
    ] : isEs() ? [
      'El terminal tiene tres subsistemas. Ejecuta Diagnóstico para ver cuáles responden.',
      'Si Energía y Pantalla están bien, falla la Señal. Revisa la corriente antes de tocar nada.',
      'Pasa a Modo espera antes de reparar. Tras reparar la señal, haz la Prueba de energía.',
    ] : isEn() ? [
      'The terminal has three subsystems. Run Diagnostics first to see which lines are healthy.',
      'If Power and Display are OK, the fault is Video Signal. Check power state before touching live contacts.',
      'Switch to Standby before repairing. Once the signal link is fixed, run Power Test to boot the screen.',
    ] : [
      '端末には複数の系統がある。まず診断表示で、どの部分が正常なのか確かめよう。',
      '電源と表示回路が正常なら、異常があるのは映像信号だ。接続部を触る前に電源状態を確認しよう。',
      '修理中は待機状態にする。信号接続部を直したら、通電テストで映像が安定するか確認しよう。',
    ];
    updateStage('arcade');
    showArcadeRepair(hints[state.terminalHintLevel-1]);
  }
  function operateArcadeRepair(action) {
    const state = st('arcade');
    if (!state.terminalPower || state.seen.has('hero-event')) return;
    let message = '';
    if (action === 'diagnose') {
      window.gameSfx?.play('diagnose');
      state.terminalDiagnosed = true;
      message = t('電源供給と表示回路は正常。映像信号だけが途切れている。','Power and display circuits check out. Only the video signal line is broken.','Energía y pantalla están bien. Solo la señal de video está cortada.','Energia e circuito de vídeo estão normais. Só o sinal de vídeo está interrompido.','電源供應與顯示電路正常，只有影像訊號中斷了。','전원 공급과 표시 회로는 정상. 영상 신호만 끊어져 있다.');
      stageDialogue('ナナ',t('「……電源は届いてる。でも映像の信号が途中で切れてるみたい。」','"...Power’s getting through, but the video signal’s cut off halfway."','"...Llega energía, pero la señal de video se corta a medias."','"...A energia está passando, mas o sinal de vídeo parece cortado no meio."','「……電源已經送到了，可是影像訊號好像在半路中斷了。」','"……전원은 들어오고 있어. 근데 영상 신호가 중간에 끊어진 것 같아."'));
    } else if (action === 'standby' && state.terminalDiagnosed && !state.terminalSignalFixed) {
      window.gameSfx?.play('standby');
      state.terminalStandby = !state.terminalStandby;
      message = state.terminalStandby
        ? t('待機状態へ移行。接続部を安全に操作できる。','Switched to Standby. Safe to repair contacts.','En modo espera. Es seguro reparar los contactos.','Em modo de espera. Agora é seguro reparar os contatos.','已切換至待機狀態，現在可以安全修理接點。','대기 상태로 전환됨. 연결부를 안전하게 다룰 수 있다.')
        : t('電源を再投入。信号接続部はまだ復旧していない。','Power restored. Video signal link is still broken.','Energía restaurada. La señal de video sigue cortada.','Energia religada. O sinal de vídeo continua interrompido.','已重新送電，但訊號接點尚未修復。','전원 재투입. 신호 연결부는 아직 복구되지 않았다.');
    } else if (action === 'repair') {
      if (!state.terminalDiagnosed) message = t('原因の診断が必要だ。','Run diagnostics first.','Ejecuta el diagnóstico primero.','Execute o diagnóstico primeiro.','需要先診斷故障原因。','먼저 원인 진단이 필요하다.');
      else if (!state.terminalStandby) { message = t('安全保護が作動。通電中の接続部には触れられない。診断画面で電源状態を確認しよう。','Safety lockout active. Cannot touch live contacts—switch to Standby first.','Bloqueo de seguridad. No toques contactos con corriente: pasa a Modo espera.','Proteção ativada. Não mexa nos contatos energizados: coloque em Modo espera.','安全保護已啟動。無法觸碰通電中的接點，請在診斷畫面確認電源狀態。','안전 보호 작동. 통전 중인 연결부는 만질 수 없다. 진단 화면에서 전원 상태를 확인하자.'); window.gameSfx?.play('error'); }
      else {
        window.gameSfx?.play('repair');
        state.terminalSignalFixed = true;
        message = t('SIGNAL LINK RESTORED / 接続部の復旧を確認。','SIGNAL LINK RESTORED — Contacts reconnected.','SEÑAL RESTAURADA — Contactos reconectados.','SINAL RESTAURADO — Contatos reconectados.','SIGNAL LINK RESTORED / 已確認接點修復。','SIGNAL LINK RESTORED / 연결부 복구 확인.');
        stageDialogue('エステバン',t('「……よし、信号の経路はつながった。あとは起動するかどうかだ。」','"...All right, signal path’s bridged. Let’s see if she boots."','"...Bien, señal puenteada. A ver si arranca."','"...Beleza, reconectei o sinal. Agora vamos ver se liga."','「……好，訊號路徑接通了，接下來就看它能不能開機了。」','"……좋아, 신호 경로는 이어졌다. 이제 켜지는지 볼 차례군."'));
      }
    } else if (action === 'test') {
      if (!state.terminalSignalFixed) message = t('まだ信号に異常がある。','Signal fault still active.','El fallo de señal sigue activo.','A falha no sinal ainda persiste.','訊號仍有異常。','아직 신호에 이상이 있다.');
      else {
        window.gameSfx?.play('startup');
        state.terminalStandby = false;
        state.terminalReady = true;
        message = t('BOOT SEQUENCE COMPLETE / 映像信号が安定した。','BOOT SEQUENCE COMPLETE — Video signal steady.','ARRANQUE COMPLETO — Señal de video estable.','INICIALIZAÇÃO CONCLUÍDA — Sinal de vídeo estável.','BOOT SEQUENCE COMPLETE / 影像訊號已趨於穩定。','BOOT SEQUENCE COMPLETE / 영상 신호가 안정되었다.');
      }
    }
    updateStage('arcade');
    showArcadeRepair(message);
  }
  function startArcadeVideo() {
    const state = st('arcade');
    if (!state.terminalReady || state.seen.has('hero-event')) return;
    state.seen.add('hero-event');
    closeDetail();
    updateStage('arcade');
    chapterFiveRepairLeadIn();
  }
  function chapterFiveRepairLeadIn() {
    play([
      { speaker: 'エステバン', text: '「……よし、信号もつながった。今度こそ映像が出るはずだ。再生してみるぞ。」' },
      { speaker: 'ナナ', text: '「……あっ！ エステバン、画面が光った！」' },
    ], () => setTimeout(chapterFiveHero, 500), { label: 'CHAPTER 05 / REPAIR', title: '映像端末の復旧', fadeOut: true });
  }

  // 第6章の任意調査。元の回収品・手紙・認証カードの進行条件には関与しない。
  function inspectCargoStorage() {
    const state = st('freighter');
    if (!state.cargoShifted || root()?.querySelector('.cargo-animating')) return;
    const first = !state.cargoStorageRead;
    if(first)window.gameSfx?.play('storage');
    state.cargoStorageRead = true;
    state.seen.add('cargo-storage');
    updateStage('freighter');
    if (first) stageDialogue('スキャン',t('旧い貨物管理表示を解析。保管位置と固定状態の記録が分かれていることを確認しました。','Old storage display analyzed. Confirmed bay position and restraint status were logged separately.','Panel de almacén analizado. Posición de bahía y sujeción se registraban por separado.','Painel de depósito analisado. Posição da baia e estado de travamento eram registrados separadamente.','已解析舊式貨物管理顯示，確認保管位置與固定狀態是分開記錄的。','오래된 화물 관리 표시를 분석했습니다. 보관 위치와 고정 상태 기록이 분리되어 있음을 확인했습니다.'));
    detail(t('旧保管表示','Old Storage Display','Panel de almacén antiguo','Painel de depósito antigo','舊式保管顯示面板','구형 보관 표시'),`<div class="cargo-storage-detail"><strong>STORAGE / ARCHIVE</strong><span>${t('旧式の貨物管理表示','Legacy Cargo Management Display','Panel de gestión de carga antiguo','Painel antigo de controle de carga','舊式貨物管理顯示面板','구형 화물 관리 표시')}</span><p>${t('この輸送船では、積荷の保管位置と固定機構の状態を別々の欄で管理していたらしい。移動後も照合できるよう、保管表示の記録が残されている。','This freighter tracked each crate’s storage bay and restraint state in separate fields so shifted loads could still be verified.','Este carguero registraba ubicación y sujeción en campos separados para verificar cargas tras moverlas.','Este cargueiro registrava posição e travamento em campos separados para conferir a carga mesmo após movê-la.','這艘運輸船似乎是將貨物的保管位置與固定機構狀態分欄管理的。為了在移動後仍能核對，上頭留下了保管顯示的紀錄。','이 수송선에서는 화물의 보관 위치와 고정 장치 상태를 서로 다른 항목으로 관리했던 듯하다. 이동 후에도 대조할 수 있도록 보관 표시 기록이 남아 있다.')}</p><small>${first?t('新しい補足調査記録を保存しました。','Saved to optional Scan Log.','Guardado en el registro opcional.','Salvo no registro opcional.','已儲存新的補充調查紀錄。','새로운 보충 조사 기록을 저장했습니다.'):t('この表示は解析済みです。','Already analyzed.','Ya analizado.','Já analisado.','這項顯示已經解析過了。','이 표시는 이미 분석되었습니다.')}</small></div>`,[{label:t('探索に戻る','Back','Volver','Voltar','返回探索','탐색으로 돌아가기'),run:closeDetail}]);
  }
  function showCargoSafety(message = '') {
    const state = st('freighter');
    const support = !!state.cargoSupport;
    const released = !!state.cargoLatch;
    const moved = !!state.cargoShifted;
    const clues = state.seen.has('log') && state.seen.has('straps');
    const warning = /安全装置|張力|インターロック|安全裝置|安全聯鎖|聯鎖|안전장치|장력|인터록|Safety|tension|interlock|seguridad|tensión|bloqueo|segurança|tensão|intertravamento/i.test(message);
    const body = `<div class="cargo-safety ${moved?'cargo-complete':''} ${warning?'cargo-warning':''} ${support?'cargo-supported':''} ${released?'cargo-released':''}" role="group" aria-label="${t('貨物固定装置の状態','Cargo restraint status','Estado de sujeción de carga','Estado de travamento da carga','貨物固定裝置狀態','화물 고정 장치 상태')}">
      <div class="cargo-safety-screen"><strong>${moved?'CARGO SHIFT / COMPLETE':'CARGO RESTRAINT / CONTROL'}</strong><span>${moved?t('奥の保管表示を確認できた','Rear storage display exposed','Panel de almacén descubierto','Painel de depósito revelado','已露出後方的保管顯示','안쪽 보관 표시를 확인할 수 있게 됨'):t('移動距離制限：短距離／安全保護：有効','Short-range shift / Safety interlock: ON','Desplazamiento corto / Seguro: ON','Deslocamento curto / Proteção: ON','移動距離限制：短距離／安全保護：啟用','이동 거리 제한: 단거리 / 안전 보호: 활성')}</span></div>
      <div class="cargo-safety-state"><span class="cargo-state-support">${t('補助支持 A','Load Support A','Soporte A','Suporte A','輔助支撐 A','보조 지지 A')} <b>${support?t('荷重保持 / HOLD','HOLD','FIJO','TRAVADO','承重保持 / HOLD','하중 유지 / HOLD'):t('待機 / FREE','FREE','LIBRE','LIVRE','待機 / FREE','대기 / FREE')}</b></span><span class="cargo-state-latch">${t('主固定 B','Release Latch B','Seguro B','Trava B','主固定鎖 B','주 고정 B')} <b>${released?t('解除 / RELEASE','RELEASED','SUELTO','SOLTA','解除 / RELEASE','해제 / RELEASE'):t('固定 / LOCK','LOCKED','TRABADO','TRAVADA','鎖定 / LOCK','고정 / LOCK')}</b></span><span class="cargo-state-guide">${t('搬送ガイド','Shift Guide','Guía','Guia','搬運導軌','이송 가이드')} <b>${moved?t('位置変更完了','SHIFTED','MOVIDA','MOVIDA','位移完成','위치 변경 완료'):t('停止 / PARK','PARKED','DETENIDA','PARADA','停止 / PARK','정지 / PARK')}</b></span></div>
      <p role="status">${message || (moved?t('中央のケースがわずかにスライドし、奥の保管表示が見えた。探索画面に戻って表示を調べられる。','The center crate shifted clear, revealing a storage display behind it. Return to the bay to inspect it.','La caja central se deslizó, revelando un panel detrás. Vuelve a la bodega para revisarlo.','A caixa central deslizou e revelou um painel atrás dela. Volte ao porão para inspecioná-lo.','中央貨箱微微滑移，露出了後方的保管顯示。回到探索畫面就能進一步調查。','중앙 케이스가 살짝 밀려나며 안쪽의 보관 표시가 드러났다. 탐색 화면으로 돌아가 표시를 조사할 수 있다.'):clues?t('伝票とベルトの調査記録が揃った。荷重を受け持つ機構と、解除すべき機構を見極めよう。','You have both the manifest and strap notes. Decide which holds the load and which unlocks travel.','Tienes los datos del manifiesto y correas. Decide cuál sostiene el peso y cuál libera el avance.','Você já tem os dados do manifesto e das cintas. Veja qual sustenta o peso e qual libera o movimento.','貨物清單與固定帶的調查紀錄都收齊了。判斷哪一個負責承重、哪一個該解除鎖定吧。','전표와 벨트 조사 기록이 모였다. 하중을 지지하는 장치와 해제해야 할 장치를 구분해 보자.'):t('安全制御盤は動作可能。操作前に、貨物伝票と実際の固定状態を調べるとよさそうだ。','Safety panel is live. Check the cargo manifest and straps before touching the controls.','Panel activo. Revisa el manifiesto y las correas antes de tocar los controles.','Painel ativo. Verifique o manifesto e as cintas antes de mexer nos controles.','安全控制面板可正常運作。操作前，先調查一下貨物清單和實際固定狀態會比較保險。','안전 제어반은 작동 가능하다. 조작하기 전에 화물 전표와 실제 고정 상태를 먼저 조사하는 편이 좋겠다.'))}</p>
    </div>`;
    const actions = [{label:t('探索に戻る','Back','Volver','Voltar','返回探索','탐색으로 돌아가기'),run:closeDetail}];
    if (!moved) {
      actions.push({label:support?t('補助支持 A を待機に戻す','Set Support A Free','Liberar Soporte A','Liberar Suporte A','將輔助支撐 A 切回待機','보조 지지 A 대기 상태로 전환'):t('補助支持 A を固定する','Engage Support A','Fijar Soporte A','Travar Suporte A','固定輔助支撐 A','보조 지지 A 고정'),run:()=>operateCargoSafety('support')});
      actions.push({label:released?t('主固定 B をかけ直す','Re-lock Latch B','Fijar Seguro B','Travar Trava B','重新鎖上主固定鎖 B','주 고정 B 다시 잠그기'):t('主固定 B を解除する','Release Latch B','Soltar Seguro B','Soltar Trava B','解除主固定鎖 B','주 고정 B 해제'),run:()=>operateCargoSafety('latch')});
      actions.push({label:t('搬送ガイドを短距離スライド','Slide Cargo Guide','Deslizar guía','Deslizar guia','短距離滑動搬運導軌','이송 가이드 단거리 이동'),primary:true,run:()=>operateCargoSafety('slide')});
      actions.push({label:t(`段階ヒントを見る（${Math.min(3,(state.cargoHintLevel||0)+1)}/3）`,`Hint (${Math.min(3,(state.cargoHintLevel||0)+1)}/3)`,`Pista (${Math.min(3,(state.cargoHintLevel||0)+1)}/3)`,`Pista (${Math.min(3,(state.cargoHintLevel||0)+1)}/3)`,`查看分段提示（${Math.min(3,(state.cargoHintLevel||0)+1)}/3）`,`단계별 힌트 보기 (${Math.min(3,(state.cargoHintLevel||0)+1)}/3)`),run:showCargoSafetyHint});
    }
    detail(t('貨物区画の安全制御','Cargo Safety Control','Control de carga','Controle de carga','貨艙區安全控制','화물 구역 안전 제어'),body,actions);
    document.getElementById('flowDetail')?.querySelector('.flow-detail-inner')?.classList.add('with-cargo-safety');
  }
  function showCargoSafetyHint() {
    const state = st('freighter');
    state.cargoHintLevel = Math.min(3,(state.cargoHintLevel||0)+1);
    const hints = isKoKr() ? [
      '중앙 화물에는 두 종류의 고정 장치가 있다. 전표와 벨트 상태를 각각 조사해 보자.',
      '화물 전표에 기록된 「보조 지지 A」와 「주 고정 B」의 역할을 비교해 보자. 하중을 어느 쪽이 받는지 중요하다.',
      '먼저 보조 지지 A에 하중을 맡긴 뒤, 주 고정 B를 해제한다. 마지막으로 이송 가이드를 조작한다.',
    ] : isZhTw() ? [
      '中央貨物裝有兩種固定機構。請分別調查貨物清單與固定帶的狀態。',
      '比對貨物清單上記載的「輔助支撐 A」與「主固定鎖 B」各自的功能，關鍵在於哪一個承受重量。',
      '先讓輔助支撐 A 承接重量，再解除主固定鎖 B，最後操作搬運導軌。',
    ] : isPtBr() ? [
      'A caixa central usa duas travas. Inspecione o manifesto de carga e as cintas.',
      'Compare "Suporte A" e "Trava B" no manifesto: observe qual dos dois sustenta o peso.',
      'Trave o Suporte A primeiro, depois solte a Trava B e por último deslize a guia.',
    ] : isEs() ? [
      'La caja central usa dos sujeciones. Revisa tanto el manifiesto como las correas.',
      'Compara «Soporte A» y «Seguro B» en el manifiesto: fíjate en cuál carga el peso.',
      'Fija primero Soporte A, luego suelta Seguro B y por último desliza la guía.',
    ] : isEn() ? [
      'The center crate uses two restraints. Inspect both the Cargo Manifest and the Cargo Straps.',
      'Compare “Load Support A” and “Release Latch B” on the manifest—pay attention to which one takes the weight.',
      'Engage Load Support A first, then release Latch B, then slide the Shift Guide.',
    ] : [
      '中央の積荷には二種類の固定機構がある。伝票とベルトの状態をそれぞれ調べよう。',
      '貨物伝票に記録された「補助支持 A」と「主固定 B」の役割を比べよう。荷重をどちらが受けているかが重要だ。',
      '先に補助支持 A に荷重を預け、それから主固定 B を解除する。最後に搬送ガイドを操作する。',
    ];
    updateStage('freighter');
    showCargoSafety(hints[state.cargoHintLevel-1]);
  }
  function cargoShiftSound(kind = 'slide') {
    try {
      const AudioType = window.AudioContext || window.webkitAudioContext;
      if (!AudioType) return;
      signalAudio ||= new AudioType();
      signalAudio.resume();
      const start = signalAudio.currentTime + .02;
      const tone = signalAudio.createOscillator();
      const gain = signalAudio.createGain();
      tone.type = kind === 'warning' ? 'square' : 'triangle';
      const pitches = {slide:[75,112],support:[310,390],latch:[360,260],warning:[210,145]};
      const [initial,final] = pitches[kind] || pitches.slide;
      const duration = kind === 'slide' ? .78 : .17;
      tone.frequency.setValueAtTime(initial,start);
      tone.frequency.linearRampToValueAtTime(final,start+duration*.78);
      gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(effectVolume(kind==='warning'?.012:.024),start+.05);
      gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
      tone.connect(gain);gain.connect(signalAudio.destination);
      tone.start(start);tone.stop(start+duration);
    } catch (_) { /* 無音環境でも探索は進行する */ }
  }
  function operateCargoSafety(action) {
    const state = st('freighter');
    if (state.cargoShifted) return showCargoSafety();
    let message = '';
    if (action === 'support') {
      if (state.cargoLatch) message = t('主固定 B が解除中。補助支持 A の解除は安全装置により阻止された。','Latch B is open. Safety interlock blocks releasing Load Support A.','Seguro B está suelto. El bloqueo de seguridad impide liberar Soporte A.','A Trava B está solta. O bloqueio de segurança impede liberar o Suporte A.','主固定鎖 B 正處於解除狀態，安全裝置已阻止解除輔助支撐 A。','주 고정 B가 해제 중입니다. 안전장치에 의해 보조 지지 A 해제가 차단되었습니다.');
      else { state.cargoSupport = !state.cargoSupport; message = state.cargoSupport?t('補助支持 A が荷重を受け持った。','Load Support A engaged—taking the weight.','Soporte A fijado: sostiene el peso.','Suporte A travado: sustentando o peso.','輔助支撐 A 已承接貨物重量。','보조 지지 A가 하중을 지지했습니다.'):t('補助支持 A を待機状態に戻した。','Load Support A set back to Free.','Soporte A vuelto a estado libre.','Suporte A voltou ao estado livre.','已將輔助支撐 A 切回待機狀態。','보조 지지 A를 대기 상태로 되돌렸습니다.'); }
    } else if (action === 'latch') {
      if (!state.cargoSupport && !state.cargoLatch) message = t('固定ベルトに張力がかかっている。荷重の受け先がないため、解除を保留した。','Cargo straps are under tension. Release blocked without Load Support engaged.','Las correas están en tensión. Bloqueo activo sin Soporte A fijado.','As cintas estão sob tensão. Liberação bloqueada sem o Suporte A travado.','固定帶仍承受張力。因尚無承重支撐，已暫緩解除。','고정 벨트에 장력이 걸려 있습니다. 하중을 받을 지지대가 없어 해제를 보류했습니다.');
      else { state.cargoLatch = !state.cargoLatch; message = state.cargoLatch?t('主固定 B を解除。積荷は補助支持 A に保持されている。','Latch B released. Load is held safely on Support A.','Seguro B suelto. La carga descansa en Soporte A.','Trava B solta. A carga está segura no Suporte A.','已解除主固定鎖 B，貨物目前由輔助支撐 A 穩固支撐。','주 고정 B 해제. 화물은 보조 지지 A가 안정적으로 지지하고 있습니다.'):t('主固定 B を再固定した。','Latch B re-locked.','Seguro B fijado de nuevo.','Trava B travada novamente.','已重新鎖上主固定鎖 B。','주 고정 B를 다시 잠갔습니다.'); }
    } else if (action === 'slide') {
      if (!state.cargoSupport || !state.cargoLatch) message = t('安全インターロック：荷重保持と主固定の状態が一致していない。搬送を中断した。','Safety interlock: Support and Latch states don’t allow travel. Slide aborted.','Bloqueo de seguridad: el estado de Soporte y Seguro impide mover la guía.','Intertravamento de segurança: o estado do Suporte e da Trava impede o deslocamento.','安全聯鎖裝置：承重保持與主固定鎖狀態不符，已中斷搬運。','안전 인터록: 하중 유지와 주 고정 상태가 일치하지 않습니다. 이송을 중단했습니다.');
      else {
        state.cargoShifted = true;
        state.seen.add('cargo-safety-complete');
        message = t('GUIDE SHIFT COMPLETE / 中央の積荷がわずかに移動した。奥に現れた旧保管表示を調べられる。','GUIDE SHIFT COMPLETE — Center crate shifted clear. Inspect the storage display behind it.','DESPLAZAMIENTO COMPLETO — La caja central se movió. Revisa el panel detrás.','DESLOCAMENTO CONCLUÍDO — A caixa central se moveu. Inspecione o painel atrás dela.','GUIDE SHIFT COMPLETE / 中央貨物已微微移開，可以調查後方露出的舊式保管顯示。','GUIDE SHIFT COMPLETE / 중앙 화물이 살짝 이동했다. 안쪽에 드러난 구형 보관 표시를 조사할 수 있다.');
        stageDialogue('ナナ',t('「……動いた！ ほんの少しだけど、隠れていた保管表示が見えるよ。」','"...It moved! Just a little, but you can see the hidden storage display now."','"...¡Se movió! Solo un poco, pero ya se ve el panel oculto."','"...Se moveu! Só um pouquinho, mas já dá para ver o painel escondido."','「……動了！雖然只移開一點點，但看得到藏在後面的保管顯示了！」','"……움직였어! 아주 조금이지만, 숨겨져 있던 보관 표시가 보여."'));
        updateStage('freighter'); // 成功状態を演出より先に保存し、再読み込みでも失わない。
        closeDetail();
        const scene = root().querySelector('.flow-camera-scene');
        const reduced = settings.reduceMotion || settings.shortEffects || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        window.gameSfx?.play('cargoMove');
        if (scene && !reduced) {
          const viewport = scene.parentElement;
          const skip = viewport?.querySelector('.cargo-motion-skip');
          const position = scene.querySelector?.('.cargo-motion-readout small');
          if (position) position.textContent = 'POSITION / MOVING';
          let completed = false;
          let timer;
          cargoMotionFinish = () => {
            if (completed) return;
            completed = true;
            clearTimeout(timer);
            scene.classList.remove('cargo-animating');
            if (position) position.textContent = 'POSITION / LOCKED';
            if (skip) skip.hidden = true;
            cargoMotionFinish = null;
          };
          scene.classList.add('cargo-animating');
          if (skip) skip.hidden = false;
          timer = setTimeout(() => cargoMotionFinish?.(), 1650);
        } // 成功後は探索画面を見せ続け、制御盤を自動で再表示しない。
        return;
      }
    }
    cargoShiftSound(/安全装置|張力|インターロック|安全裝置|安全聯鎖|聯鎖|안전장치|장력|인터록|Safety|tension|interlock|seguridad|tensión|bloqueo|segurança|tensão|intertravamento/i.test(message)?'warning':action==='support'?'support':action==='latch'?'latch':'warning');
    updateStage('freighter');
    showCargoSafety(message);
  }

  function inspect(id, key) {
    const stage = stages[id], state = st(id), item = stage.hotspots.find(x => x.id === key);
    const title = hsTitle(id, item);
    const text = hsText(id, item);
    const cargo = hsCargo(id, item);
    const firstDiscovery = !state.seen.has(key);
    window.gameSfx?.play(key==='straps'?'metal':key==='papers'?'paper':key==='jacket'?'scanDone':key==='hero'&&!state.terminalPower?'bootFail':'touch');
    state.seen.add(key);
    updateStage(id);
    if (firstDiscovery && ({prologue:['jacket','papers'],arcade:['hero'],freighter:['log','straps']}[id]||[]).includes(key)) {
      const target = root().querySelector(`[data-target="${key}"]`);
      target?.classList.add('trace-discovery');
      const notice = document.createElement('div');
      notice.className = 'flow-trace-notice';
      notice.setAttribute('role','status');
      notice.textContent = t('TRACE DETECTED / 調査情報を記録','TRACE DETECTED / LOG UPDATED','RASTRO DETECTADO / REGISTRO ACTUALIZADO','VESTÍGIO DETECTADO / REGISTRO ATUALIZADO','TRACE DETECTED / 已記錄調查資訊','TRACE DETECTED / 조사 정보 기록');
      root().appendChild(notice);
      window.setTimeout(() => target?.classList.remove('trace-discovery'), settings.reduceMotion || settings.shortEffects ? 120 : 850);
      window.setTimeout(() => notice.remove(), settings.reduceMotion || settings.shortEffects ? 260 : 1050);
    }
    if (id === 'freighter' && key === 'safety-panel') return showCargoSafety();
    if (id === 'freighter' && (key === 'log' || key === 'straps')) {
      const clue = key === 'log'
        ? t('貨物伝票の安全欄：中央の積荷は「補助支持 A」で荷重を受け、「主固定 B」で移動を止める。安全に位置を変えるには、荷重の受け先を確保する必要がある。','Manifest Safety Note: On the center crate, “Load Support A” bears the weight and “Release Latch B” locks travel. Secure the load before shifting.','Nota del manifiesto: En la caja central, «Soporte A» carga el peso y «Seguro B» traba el movimiento. Asegura el peso antes de moverla.','Nota do manifesto: Na caixa central, o "Suporte A" sustenta o peso e a "Trava B" impede o movimento. Garanta a sustentação antes de mover.','貨物清單安全欄：中央貨物由「輔助支撐 A」承接重量，並由「主固定鎖 B」防止滑動。若要安全移動位置，必須先確保承重支撐。','화물 전표 안전란: 중앙 화물은 「보조 지지 A」가 하중을 받고 「주 고정 B」가 이동을 막는다. 안전하게 위치를 바꾸려면 먼저 하중을 받을 지지대를 확보해야 한다.')
        : t('固定状態の解析：主固定 B のベルトには張力が残っている。一方、補助支持 A は待機中。二つの機構では荷重のかかり方が違う。','Restraint Scan: Straps on Latch B are still under tension, while Load Support A sits Free. Each handles the load differently.','Escaneo de sujeción: Las correas de Seguro B siguen tensas, mientras Soporte A está libre. Cada uno trabaja distinto.','Análise das travas: As cintas da Trava B ainda estão sob tensão, enquanto o Suporte A está livre. Cada mecanismo atua de um jeito.','固定狀態解析：主固定鎖 B 的固定帶仍承受著張力，而輔助支撐 A 處於待機狀態。這兩組機構的受力方式並不相同。','고정 상태 분석: 주 고정 B의 벨트에는 장력이 남아 있다. 반면 보조 지지 A는 대기 중이다. 두 장치는 하중이 걸리는 방식이 다르다.');
      stageDialogue('ナナ',key==='log'
        ? t('「……固定する仕組みが二つあるんだね。役割が違うみたい。」','"...There are two restraints. Looks like they do different jobs."','"...Hay dos sujeciones. Parecen cumplir funciones distintas."','"...Tem dois mecanismos de trava. Parece que cada um faz uma coisa."','「……原來有兩種固定機構呢，它們的功能好像不一樣。」','"……고정하는 장치가 두 개네. 역할이 서로 다른 것 같아."')
        : t('「……このベルト、まだ張ってる。二つの固定機構の状態が違うみたい。」','"...These straps are still pulled tight. The two restraints aren’t in the same state."','"...Estas correas siguen tensas. Las dos sujeciones están en estados distintos."','"...Essas cintas ainda estão esticadas. Os dois mecanismos estão em estados diferentes."','「……這條固定帶還是緊繃的，兩組固定機構的狀態好像不太一樣。」','"……이 벨트, 아직 팽팽해. 두 고정 장치의 상태가 다른 것 같아."'));
      return detail(title,`${text}<br><br><strong>${t('追加調査：','Scan Note: ','Nota de escaneo: ','Nota do scanner: ','補充調查：','추가 조사: ')}${clue}</strong>`,[{label:t('探索に戻る','Back','Volver','Voltar','返回探索','탐색으로 돌아가기'),run:closeDetail}]);
    }
    if (item.tool) {
      const tool = puzzleTools[id][item.tool];
      const name = toolLabel(id, item.tool, tool.name);
      const acquired = state.tools.has(item.tool) || (id === 'freighter' && state.tools.has('repairedCard')) || (id === 'arcade' && (state.terminalPower || state.seen.has('hero-event'))) || (id === 'prologue' && state.unlocked);
      const description = stageLoc(id)?.tools?.[item.tool]?.desc || (id === 'prologue' ? '無重力の船内を漂っていた金属製の古い鍵。左側の個人ロッカーに合いそうだ。' : id === 'arcade' ? '古い娯楽施設の予備電源セル。映像端末を復旧できそうだ。' : item.tool === 'brokenCard' ? '認証用の回路が破損している。修理部品があれば復旧できるかもしれない。' : '小型の交換用回路モジュール。古い認証カードを修理できそうだ。');
      return detail(name, `<img class="flow-tool-preview" src="${tool.src}" alt="${name}"><span class="flow-item-description">${acquired ? t('すでに入手した。','Already collected.','Ya recogido.','Já coletado.','已經取得。','이미 입수했다.') : description}</span>`, [
        { label: t('戻る','Back','Volver','Voltar','返回','돌아가기'), run: closeDetail },
        ...(!acquired ? [{ label: t('道具として回収する','Take Tool','Recoger','Pegar','收進道具欄','도구로 회수하기'), run: () => pickupPuzzleTool(id, item.tool) }] : []),
      ]);
    }
    if (state.selectedTool && !((id === 'prologue' && key === 'locker') || (id === 'arcade' && key === 'hero' && state.selectedTool === 'powerCell') || (id === 'freighter' && key === 'case' && state.selectedTool === 'repairedCard'))) {
      stageDialogue('エステバン', t('「……そいつに使っても仕方ねえだろ。別の場所を探せ。」','"...Won’t do any good there. Try somewhere else."','"...Ahí no sirve de nada. Prueba en otro sitio."','"...Não vai adiantar nada usar aí. Tenta em outro lugar."','「……用在那裡也沒用吧，換個地方試試。」','"……거기 써 봐야 소용없을 텐데. 다른 곳을 찾아봐."'));
      return;
    }
    if (id === 'prologue' && key === 'locker') {
      if (state.tools.has('lockerKey') && !state.unlocked) {
        return detail(t('個人ロッカー','Personal Locker','Casillero personal','Armário pessoal','個人置物櫃','개인 사물함'), t('古い鍵が鍵穴に合いそうだ。鍵を使って開けますか？','The old key looks like a match. Use it to open the locker?','La llave antigua parece encajar. ¿Usarla para abrir el casillero?','A chave antiga parece servir. Usar para abrir o armário?','這把舊鑰匙看起來能對上鎖孔。要用鑰匙打開嗎？','낡은 열쇠가 열쇠 구멍에 맞을 것 같다. 열쇠를 사용해 열어 볼까?'), [
          { label: t('鍵を使う','Use Key','Usar llave','Usar chave','使用鑰匙','열쇠 사용하기'), primary: true, run: () => {
            window.gameSfx?.play('unlock');
            state.unlocked = true;
            state.selectedTool = null;
            state.tools.delete('lockerKey');
            state.seen.add('locker-unlocked');
            updatePuzzleInventory(id);
            stageDialogue('エステバン', t('「……カチッ。よし、開いた。中を調べるぞ。」','"...Click. Open. Let’s see what’s inside."','"...Clic. Abierto. A ver qué hay dentro."','"...Cliq. Abriu. Vamos ver o que tem dentro."','「……喀嚓。很好，開了，來看看裡面吧。」','"……찰칵. 좋아, 열렸다. 안을 살펴보지."'));
            lockerDetail();
          } },
          { label: t('使わない','Not Now','Ahora no','Agora não','暫不使用','사용하지 않기'), run: lockerDetail },
        ], './prologue-locker-closed.webp');
      }
      return lockerDetail();
    }
    if (id === 'prologue' && key === 'notebook') return inspectPrologueItem('notebook', closeDetail);
    if (id === 'freighter' && key === 'case') {
      if (state.selectedTool === 'repairedCard') {
        window.gameSfx?.play('unlock');
        state.unlocked = true;
        state.selectedTool = null;
        updatePuzzleInventory(id);
        stageDialogue('エステバン', t('「……認証が通った。これでケースを開けられるぞ。」','"...Card cleared. Case is open."','"...Tarjeta aceptada. La caja está abierta."','"...Cartão liberado. A caixa abriu."','「……認證通過了，這下能打開貨物箱了。」','"……인증이 통과됐어. 이제 케이스를 열 수 있군."'));
      }
      return letterDetail();
    }
    if (id === 'arcade' && key === 'arcade-machine') return chapterFiveArcadeTalk();
    if (item.event === 'hero') {
      if (!state.seen.has('hero-event') && state.selectedTool === 'powerCell') {
        state.selectedTool = null;
        state.tools.delete('powerCell');
        state.terminalPower = true;
        window.gameSfx?.play('power');
        state.terminalStandby = false;
        state.terminalDiagnosed = false;
        state.terminalSignalFixed = false;
        state.terminalReady = false;
        updateStage('arcade');
        return showArcadeRepair(t('予備電源セルを取り付けた。電源表示は点灯したが、画面はまだノイズだけだ。','Spare Power Cell installed. Power light’s on, but the screen is just static.','Celda de energía instalada. La luz encendió, pero solo hay estática.','Célula de energia instalada. A luz acendeu, mas a tela ainda só mostra estática.','已裝上備用電源電池。電源燈號亮起了，但螢幕上依然只有雜訊。','예비 전원 셀을 장착했다. 전원등은 켜졌지만 화면은 아직 노이즈뿐이다.'));
      }
      if (!state.seen.has('hero-event') && state.terminalPower) return showArcadeRepair();
      return detail(t('古い映像端末','Old Video Terminal','Terminal de video antiguo','Terminal de vídeo antigo','老舊影像終端機','낡은 영상 단말기'), state.seen.has('hero-event')
        ? t('ヒーローアニメを再生した端末。ナナはまだその物語を忘れられない。','The terminal that played the hero cartoon. Nana still can’t get it out of his head.','El terminal que mostró la serie del héroe. Nana no deja de pensar en ella.','O terminal que passou o desenho do herói. A Nana não tira essa história da cabeça.','播放過英雄動畫的終端機。娜娜似乎仍對那個故事念念不忘。','히어로 애니메이션을 재생했던 단말기. 나나는 아직 그 이야기를 잊지 못하고 있다.')
        : t('電源が入らない。予備の電源セルを探して、道具欄で選択してからこの端末をクリックしよう。','No power. Find the Spare Power Cell, select it in Tools, then click this terminal.','Sin energía. Busca la celda de energía, elígela en Herramientas y toca este terminal.','Sem energia. Encontre a célula de energia, selecione-a em Ferramentas e toque neste terminal.','無法開機。請找出備用電源電池，在道具欄選取後再點擊這台終端機。','전원이 들어오지 않는다. 예비 전원 셀을 찾아 도구란에서 선택한 뒤 이 단말기를 클릭하자.'), [{ label: t('戻る','Back','Volver','Voltar','返回','돌아가기'), run: closeDetail }]);
    }
    if (item.collect) {
      const alreadyCollected = state.found.has(item.id);
      detail(title, `${id === 'arcade' || id === 'freighter' ? itemPicture(item.id, id) : ''}<span class="flow-item-description">${alreadyCollected ? t('すでに回収袋へ収めた。','Already stowed in the salvage bag.','Ya guardado en la bolsa.','Já guardado na bolsa.','已經收進回收袋裡了。','이미 회수 가방에 넣었다.') : text || t(`${cargo}を回収できそうだ。`,`Looks intact—ready to salvage ${cargo}.`,`Parece intacto. Listo para recoger: ${cargo}.`,`Parece intacto. Pronto para coletar: ${cargo}.`,`看來可以回收${cargo}。`,`${cargo}을(를) 회수할 수 있을 것 같다.`)}</span>`, [
        { label: t('戻る','Back','Volver','Voltar','返回','돌아가기'), run: closeDetail },
        ...(!alreadyCollected ? [{ label: t('回収する','Salvage','Recoger','Coletar','回收','회수하기'), run: () => collect(id, item.id, cargo) }] : []),
      ]);
      if (id === 'arcade' || id === 'freighter') document.getElementById('flowDetail').querySelector('.flow-detail-inner').classList.add('with-item');
      return;
    }
    stageDialogue(item.speaker || '調査', text || t('ここにはかつて誰かが暮らしていた痕跡がある。','Traces of someone’s life linger here.','Quedan huellas de quien vivió aquí.','Restam vestígios de quem viveu aqui.','這裡留有某個人曾經生活過的痕跡。','이곳에는 한때 누군가 살아가던 흔적이 남아 있다.'));
    if (id === 'prologue' && (key === 'jacket' || key === 'papers') && !state.observationUnlocked) {
      const scanNote = key === 'jacket'
        ? t('スキャン復元：識別タグの一部「整備区画 / 末尾 27」。ほかの文字は読み取れない。','Scan Restored: Partial ID tag — “Maintenance Bay / Ends in 27”. Rest is illegible.','Escaneo restaurado: etiqueta parcial «Bahía de mantenimiento / Termina en 27». El resto es ilegible.','Scanner restaurado: etiqueta parcial "Baia de manutenção / Final 27". O resto está ilegível.','掃描復原：識別標籤局部「維修區 / 末尾 27」，其餘字跡無法辨識。','스캔 복원: 식별 태그 일부 「정비 구역 / 끝자리 27」. 나머지 글자는 읽을 수 없다.')
        : t('スキャン復元：勤務書類の管理記録は「R-14」「R-27」「R-42」の3件。どれが作業服の記録かは未確認。','Scan Restored: Three maintenance log entries — “R-14”, “R-27”, “R-42”. Unclear which matches the jacket.','Escaneo restaurado: tres registros «R-14», «R-27» y «R-42». Falta confirmar cuál coincide.','Scanner restaurado: três registros "R-14", "R-27" e "R-42". Falta confirmar qual corresponde.','掃描復原：勤務文件的管理紀錄共有「R-14」、「R-27」、「R-42」三筆，尚未確認哪一筆對應工作服。','스캔 복원: 근무 서류의 관리 기록은 「R-14」, 「R-27」, 「R-42」 3건. 어느 것이 작업복의 기록인지는 미확인.');
      detail(title, `${text}<br><br>${scanNote}`, [
        {label:t('探索を続ける','Keep Looking','Seguir','Continuar','繼續探索','계속 탐색하기'),run:closeDetail},
        ...(state.seen.has('jacket') && state.seen.has('papers')
          ? [{label:t('管理記録を照合する','Match Log Entry','Cotejar registro','Conferir registro','比對管理紀錄','관리 기록 대조하기'),primary:true,run:showPrologueRecordChoices}]
          : [{label:key==='jacket'?t('書類の管理番号も調べる','Check Drifting Papers','Ver papeles','Ver documentos','順便調查文件的管理編號','서류 관리 번호도 조사하기'):t('作業服の識別タグも調べる','Check Jacket ID Tag','Ver etiqueta','Ver etiqueta','順便調查工作服的識別標籤','작업복 식별 태그도 조사하기'),run:()=>inspect('prologue',key==='jacket'?'papers':'jacket')}]),
      ]);
    }
  }
  function showPrologueRecordEntry() {
    const progress = st('prologue');
    if (progress.observationUnlocked) return detail(t('残された作業記録','Leftover Duty Log','Registro de servicio','Registro de serviço','遺留的作業紀錄','남겨진 작업 기록'),t('照合は完了しています。結果は調査記録から確認できます。','Match complete. Check your Scan Log for the restored record.','Cotejo completado. Consulta el resultado en Registro.','Conferência concluída. Confira o resultado no Registro.','比對已經完成，可從調查紀錄中查看結果。','대조가 완료되었습니다. 결과는 조사 기록에서 확인할 수 있습니다.'),[{label:t('探索に戻る','Back','Volver','Voltar','返回探索','탐색으로 돌아가기'),run:closeDetail}]);
    if (progress.seen.has('jacket') && progress.seen.has('papers')) return showPrologueRecordChoices();
    return detail(t('番号照合の手がかり','ID Match Clues','Pistas de cotejo ID','Pistas de conferência ID','編號比對線索','번호 대조 단서'),t('これは回収とは別の、任意の補足調査です。黄色い作業服の識別タグと、漂う書類の管理番号を比べます。番号は下の対象を調べると表示されます。','Optional side check separate from salvage. Compare the yellow work jacket’s ID tag with the drifting duty logs. Inspect both items below first.','Revisión opcional aparte del encargo. Compara la etiqueta de la chaqueta amarilla con los registros flotantes. Revisa ambos primero.','Inspeção opcional à parte da coleta. Compare a etiqueta da jaqueta amarela com os registros soltos. Inspecione os dois itens primeiro.','這是回收委託之外的自由補充調查。比對黃色工作服的識別標籤與漂浮文件的管理編號；先調查下方項目即可查看編號。','이것은 회수 의뢰와 별개인 선택 보충 조사입니다. 노란 작업복의 식별 태그와 떠다니는 서류의 관리 번호를 비교합니다. 번호는 아래 대상을 조사하면 표시됩니다.'),[
      {label:t('作業服の識別タグを調べる','Check Work Jacket','Ver chaqueta','Ver jaqueta','調查工作服的識別標籤','작업복 식별 태그 조사하기'),run:()=>inspect('prologue','jacket')},
      {label:t('書類の管理番号を調べる','Check Drifting Papers','Ver papeles','Ver documentos','調查文件的管理編號','서류 관리 번호 조사하기'),run:()=>inspect('prologue','papers')},
      {label:t('探索に戻る','Back','Volver','Voltar','返回探索','탐색으로 돌아가기'),run:closeDetail},
    ]);
  }
  function showPrologueRecordChoices(message = '') {
    const state = st('prologue');
    if (state.observationUnlocked || !state.seen.has('jacket') || !state.seen.has('papers')) return;
    state.observationChoiceOpen = true;
    saveProgress('stage');
    detail(t('残された作業記録の照合','Match Duty Log','Cotejar registro','Conferir registro','比對遺留的作業紀錄','남겨진 작업 기록 대조'), `<span class="flow-match-clues"><span>${t('作業服：識別タグ末尾','Jacket Tag Suffix','Etiqueta termina en','Final da etiqueta','工作服：識別標籤末尾','작업복: 식별 태그 끝자리')} <strong>27</strong></span><span>${t('書類：管理記録 3件','Logs: 3 Entries','Registros: 3','Registros: 3','文件：管理紀錄 3 筆','서류: 관리 기록 3건')}</span></span><br>${t('識別タグに対応する管理記録を選んでください。','Select the maintenance log that matches the jacket’s ID tag.','Elige el registro que coincide con la etiqueta de la chaqueta.','Escolha o registro correspondente à etiqueta da jaqueta.','請選擇與識別標籤相符的管理紀錄。','식별 태그에 해당하는 관리 기록을 선택하세요.')}${message ? `<br><span class="flow-match-error" role="status">${message}</span>` : ''}`, [
      {label:'R-14',run:()=>choosePrologueRecord('R-14')},
      {label:'R-27',run:()=>choosePrologueRecord('R-27')},
      {label:'R-42',run:()=>choosePrologueRecord('R-42')},
      {label:t('後で調べる','Later','Luego','Depois','稍後再查','나중에 조사하기'),run:closeDetail},
    ]);
    document.getElementById('flowDetail')?.querySelector('.flow-detail-inner')?.classList.add('with-record-choices');
  }
  function prologueMatchSound() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      const context = new Audio();
      const oscillator = context.createOscillator(), gain = context.createGain();
      oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(630, context.currentTime);
      oscillator.frequency.linearRampToValueAtTime(900,context.currentTime+.16);
      gain.gain.setValueAtTime(effectVolume(.025),context.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001,context.currentTime+.21);
      oscillator.connect(gain); gain.connect(context.destination);
      oscillator.start(); oscillator.stop(context.currentTime+.22);
      oscillator.onended = () => context.close();
    } catch (_) { /* 音声禁止の環境でも照合を進める */ }
  }
  function choosePrologueRecord(code) {
    const state = st('prologue');
    if (state.observationUnlocked || !state.seen.has('jacket') || !state.seen.has('papers')) return;
    if (code !== 'R-27') {
      window.gameSfx?.play('error');
      state.observationAttempts = (state.observationAttempts || 0) + 1;
      saveProgress('stage');
      stageDialogue('スキャン', t('照合不一致。作業服の識別タグに残った数字をもう一度確かめよう。','Mismatch. Double-check the digits on the jacket’s ID tag.','No coincide. Revisa los dígitos de la etiqueta de la chaqueta.','Sem correspondência. Confira novamente os dígitos na etiqueta da jaqueta.','比對不符。再確認一次工作服識別標籤上留下的數字吧。','대조 불일치. 작업복 식별 태그에 남은 숫자를 다시 확인해 보자.'));
      return showPrologueRecordChoices(t('記録の末尾が一致しない。何度でも確認できます。','Trailing digits don’t match. Try again.','Los últimos dígitos no coinciden. Inténtalo de nuevo.','Os dígitos finais não batem. Tente novamente.','紀錄的末尾數字不相符，可以重複確認。','기록의 끝자리가 일치하지 않습니다. 몇 번이든 다시 확인할 수 있습니다.'));
    }
    state.observationUnlocked = true;
    state.observationChoiceOpen = false;
    state.observationRecord = code;
    updateStage('prologue'); // 演出中に再読み込みしても解放結果を保持
    prologueMatchSound();
    stageDialogue('スキャン', t('作業服の識別情報と勤務記録の一致を確認。補足記録を保存しました。','Jacket ID tag matches duty log R-27. Extra log saved.','La etiqueta coincide con el registro R-27. Registro extra guardado.','A etiqueta corresponde ao registro R-27. Registro extra salvo.','已確認工作服識別資訊與勤務紀錄 R-27 相符，已儲存補充紀錄。','작업복 식별 정보와 근무 기록 R-27의 일치를 확인했습니다. 보충 기록을 저장했습니다.'));
    detail(t('TRACE RESTORED / 残された作業記録','TRACE RESTORED — Leftover Duty Log','RASTRO RESTAURADO — Registro de servicio','VESTÍGIO RESTAURADO — Registro de serviço','TRACE RESTORED / 遺留的作業紀錄','TRACE RESTORED / 남겨진 작업 기록'), `<span class="flow-record-match" role="status" aria-label="${t('作業服と書類の記録が一致した','Jacket and log entries matched','Etiqueta y registro coinciden','Etiqueta e registro coincidem','工作服與文件紀錄相符','작업복과 서류 기록이 일치함')}"><span class="match-source"><span>${t('01 / 識別タグ','01 / ID TAG','01 / ETIQUETA','01 / ETIQUETA','01 / 識別標籤','01 / 식별 태그')}</span><strong>${t('末尾 27','Suffix 27','Final 27','Final 27','末尾 27','끝자리 27')}</strong></span><span class="match-trace"><span></span></span><span class="match-source"><span>${t('02 / 勤務記録','02 / DUTY LOG','02 / REGISTRO','02 / REGISTRO','02 / 勤務紀錄','02 / 근무 기록')}</span><strong>R-27</strong></span><span class="match-result">RECORD MATCHED <small>${t('管理記録の照合に成功','Log match confirmed','Cotejo confirmado','Conferência confirmada','管理紀錄比對成功','관리 기록 대조 성공')}</small></span></span><span class="match-story">${t('識別タグと管理記録が同じ保管区画に関係することを確認した。個人ロッカーに関わる記録らしい。誰が使っていたかまでは分からない。<br>新しい調査記録を保存しました。','Confirmed the ID tag and maintenance log belong to the same bay—tied to this personal locker, though the owner remains unknown.<br>Saved to your Scan Log.','Confirmado: la etiqueta y el registro pertenecen a la misma bahía y a este casillero, aunque su dueño sigue siendo desconocido.<br>Guardado en Registro.','Confirmado: a etiqueta e o registro pertencem à mesma baia e a este armário, mas não dá para saber quem era o dono.<br>Salvo no Registro.','確認識別標籤與管理紀錄指向同一保管區域，似乎與這個個人置物櫃有關，但無法得知原本的使用者是誰。<br>已儲存至調查紀錄。','식별 태그와 관리 기록이 같은 보관 구역에 속함을 확인했다. 개인 사물함과 관련된 기록인 듯하지만, 누가 썼는지는 알 수 없다.<br>새로운 조사 기록을 저장했습니다.')}</span>`, [{label:t('演出を省略','Skip','Saltar','Pular','略過動畫','연출 생략'),run:skipPrologueMatchAnimation},{label:t('探索を続ける','Continue','Continuar','Continuar','繼續探索','계속 탐색하기'),primary:true,run:closeDetail}]);
    const matchPrefs = typeof settings === 'undefined' ? {} : settings;
    if (matchPrefs.shortEffects || matchPrefs.reduceMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) skipPrologueMatchAnimation();
  }
  function skipPrologueMatchAnimation() {
    document.querySelector('.flow-record-match')?.classList.add('skip-animation');
  }

  function lockerDetail() {
    const state = st('prologue');
    const open = state.unlocked;
    const recovered = state.found.has('shoe');
    detail(t('個人ロッカー','Personal Locker','Casillero personal','Armário pessoal','個人置物櫃','개인 사물함'), open ? (recovered ? t('小さな靴はすでに回収した。','Already collected the little shoe.','Ya recogiste el zapato pequeño.','Você já coletou o sapatinho.','小小的鞋子已經回收了。','작은 신발은 이미 회수했다.') : t('鍵が開いた。奥の棚に、持ち主の小さな靴が残されている。','Unlocked. A small child’s shoe sits on the back shelf.','Abierto. Un zapato infantil descansa en el estante del fondo.','Destrancado. Um pequeno sapato infantil está na prateleira do fundo.','鎖開了。內側層架上留著物主的小小鞋子。','자물쇠가 열렸다. 안쪽 선반에 주인의 작은 신발이 남아 있다.')) : t('……鍵がかかっている。扉はびくともしない。どこかに鍵が残っていればいいが。','...Locked tight. Door won’t budge. Key’s gotta be drifting around somewhere.','...Cerrado con llave. No cede. La llave debe flotar por ahí.','...Trancado. A porta não mexe. A chave deve estar flutuando por aí.','……上鎖了，門紋風不動。希望附近還找得到鑰匙。','……잠겨 있다. 문은 꿈쩍도 하지 않는다. 어딘가에 열쇠가 남아 있으면 좋겠는데.'), [
      { label: t('探索画面へ戻る','Back','Volver','Voltar','返回探索畫面','탐색 화면으로 돌아가기'), run: closeDetail },
    ], open ? './prologue-locker-open.webp' : './prologue-locker-closed.webp');
    // 画像上で直接調べる方式は、第4章の熊のぬいぐるみと統一する。
    const image = document.getElementById('flowDetail').querySelector('.flow-detail-scene');
    const wrapper = document.createElement('div');
    wrapper.className = 'flow-locker-scene';
    image.replaceWith(wrapper);
    wrapper.appendChild(image);
    if (!recovered) {
      const button = document.createElement('button');
      button.className = 'flow-locker-target';
      button.type = 'button';
      if (open) {
        button.classList.add('shoe');
        button.setAttribute('aria-label', t('ロッカーの中の子供の靴を調べる','Inspect the child’s shoe inside','Inspeccionar el zapato infantil','Inspecionar o sapato infantil','調查置物櫃裡孩子的鞋子','사물함 속 아이의 신발 조사'));
        button.title = t('子供の靴','Child’s Shoe','Zapato infantil','Sapato infantil','孩子的鞋子','아이의 신발');
        button.onclick = () => inspectPrologueItem('shoe', lockerDetail);
      } else {
        button.classList.add('handle');
        button.setAttribute('aria-label', t('ロッカーの留め具を調べる','Inspect locker latch','Inspeccionar pestillo','Inspecionar fecho','調查置物櫃門鎖','사물함 잠금장치 조사'));
        button.title = t('留め具','Latch','Pestillo','Fecho','門鎖','잠금장치');
        button.onclick = () => detail(t('施錠されたロッカー','Locked Locker','Casillero cerrado','Armário trancado','上鎖的置物櫃','잠긴 사물함'), t('鍵穴がある。どうやら壊れてはいない。鍵さえ見つかれば開きそうだ。','Standard keyhole—doesn’t look jammed. Just needs the key.','Cerradura común, no parece trabada. Solo falta la llave.','Fechadura comum, não parece emperrada. Só falta a chave.','有個鎖孔，看起來並沒有壞掉，只要找到鑰匙應該就能打開。','열쇠 구멍이 있다. 망가진 것 같지는 않다. 열쇠만 찾으면 열릴 듯하다.'), [{ label: t('戻る','Back','Volver','Voltar','返回','돌아가기'), run: lockerDetail }], './prologue-locker-closed.webp');
      }
      wrapper.appendChild(button);
    }
  }

  function letterDetail() {
    const state = st('freighter');
    if (!state.unlocked) {
      detail(t('古い貨物ケース','Old Cargo Case','Caja de carga antigua','Caixa de carga antiga','老舊貨物箱','낡은 화물 케이스'), t('電子ロックがかかっている。認証カードの端子も傷んでいるようだ。修復したカードを道具欄で選び、このケースに使おう。','Electronically locked. Select the repaired access card in Tools, then click this case.','Cerradura electrónica. Elige la tarjeta reparada en Herramientas y toca esta caja.','Trava eletrônica. Selecione o cartão reparado em Ferramentas e toque nesta caixa.','電子鎖處於鎖定狀態，認證卡的接點似乎也受損了。請先在道具欄選取修復好的認證卡，再點擊這個貨物箱。','전자 잠금장치가 걸려 있다. 인증 카드 단자도 손상된 듯하다. 수리한 카드를 도구란에서 선택해 이 케이스에 사용해 보자.'), [
        { label: t('貨物区画に戻る','Back','Volver','Voltar','返回貨艙區','화물 구역으로 돌아가기'), run: closeDetail },
      ], ch6CaseClosedArt);
      return;
    }
    detail(t('開いた貨物ケース','Open Cargo Case','Caja de carga abierta','Caixa de carga aberta','打開的貨物箱','열린 화물 케이스'), t('衣類や緩衝材の間に、古い封筒と小さな木彫りの人形が入っている。','Tucked between old clothes and packing foam lie a yellowed envelope and a small wooden figurine.','Entre ropa vieja y espuma hay un sobre amarillento y una pequeña figura de madera.','Entre roupas velhas e espuma de proteção há um envelope amarelado e um pequeno boneco de madeira.','在衣物與緩衝材之間，放著一個老舊信封和一尊小小的木雕人偶。','옷가지와 완충재 사이에 낡은 봉투와 작은 나무 인형이 들어 있다.'), [
      { label: t('貨物区画に戻る','Back','Volver','Voltar','返回貨艙區','화물 구역으로 돌아가기'), run: closeDetail },
      { label: t('木彫りの人形を調べる','Inspect Figurine','Ver figura','Ver boneco','調查木雕人偶','나무 인형 조사하기'), run: chapterSixDoll },
      ...(!state.seen.has('letter-event') ? [{ label: t('古い封筒を調べる','Inspect Envelope','Ver sobre','Ver envelope','調查老舊信封','낡은 봉투 조사하기'), run: () => {
        state.seen.add('letter-event');
        closeDetail();
        if (stages.freighter.required.every(key => state.found.has(key))) chapterSixLetterFound();
        else {
          state.letterPending = true;
          updateStage('freighter');
          stageDialogue('ナナ', t('「……宛先が書かれた手紙だ。回収作業を終えたら、エステバンに相談したい。」','"...A letter with an address on it. Once we finish the salvage, I want to talk to Esteban about it."','"...Una carta con dirección. Al terminar la recogida, quiero hablarlo con Esteban."','"...Uma carta com endereço. Quando terminarmos a coleta, quero conversar com o Esteban sobre ela."','「……這是一封寫著收件地址的信。等回收工作結束後，我想跟艾斯特班商量一下。」','"……주소가 적힌 편지야. 회수 작업을 끝내면 에스테반에게 이야기해 보고 싶어."'));
        }
      } }] : [{ label: t('手紙は確認済み','Letter Checked','Carta revisada','Carta verificada','已確認信件','편지 확인 완료'), run: closeDetail }]),
    ], ch6CaseOpenArt);
  }

  function chapterSixDoll() {
    st('freighter').seen.add('doll');
    closeDetail();
    play([
      { speaker: 'ナナ', text: '「……小さな人形。木でできてるんだね。少し形がいびつだけど……誰かが、一生懸命作ったみたい。」' },
      { speaker: 'エステバン', text: '「手彫りか。売り物にしちゃ出来が悪いが……まあ、こういうもんを好きな奴もいるんだろうな。」' },
    ], () => { renderStage('freighter'); letterDetail(); }, { label: 'CHAPTER 06 / OPTIONAL', title: '木彫りの人形', fadeOut: true });
  }

  function chapterSixItemTalk(key, onFinish = () => renderStage('freighter')) {
    let slides, enKey;
    if (key === 'board6') {
      enKey = '貨物を回収:board6';
      slides = [
        { speaker: 'エステバン', text: '「……おお、こいつは上物だ。ほとんど酸化してねえ。こんな状態で残ってるとはな。……へへっ、今日は運が向いてるぜ。」' },
        { speaker: 'ナナ', text: '「……きれいな部品だね。エステバンがそんなに嬉しそうにしてると、ぼくまで少し嬉しくなるよ。」' },
        { speaker: 'エステバン', text: '「そりゃ結構。こいつを売れば、船の修理代もしばらく浮く。……お前がまた何か壊さなきゃ、の話だがな。」' },
        { speaker: 'ナナ', text: '「……うん。もう同じ失敗はしないようにする。ちゃんと覚えてるよ。」' },
      ];
    } else if (key === 'battery') {
      enKey = '貨物を回収:battery';
      slides = [
        { speaker: 'ナナ', text: '「……エステバン、この電池、すごく大きいね。こんなものまで、誰かに届ける予定だったんだ。」' },
        { speaker: 'エステバン', text: '「大型機械用のバッテリーだ。状態がよけりゃ高く売れる。……まったく、こんな宝の山を放っておくなんて、もったいねえ話だぜ。」' },
      ];
    } else {
      const doneAll = st('freighter').found.size === 3;
      enKey = doneAll ? '貨物を回収:aux_done' : '貨物を回収:aux_more';
      slides = [
        { speaker: 'エステバン', text: doneAll ? '「……よし。これで依頼品は揃ったな。今日は久しぶりに、まともな稼ぎになりそうだ。」' : '「……よし、補機部品を確保した。残りも探すぞ。」' },
        { speaker: 'ナナ', text: '「……よかったね、エステバン。今日は少し、いつもより楽しそうに見えるよ。」' },
      ];
    }
    play(slides, onFinish, { label: 'CHAPTER 06 / RECOVERY', title: '貨物を回収', enKey, fadeOut: true });
  }

  function completeStage(id) {
    if (!stages[id].required.every(key => st(id).found.has(key))) return;
    if (!replayMode) completedChapters.add(id);
    if (id === 'prologue') return prologueDelivery();
    if (id === 'arcade') {
      if (!st('arcade').seen.has('hero-event')) return;
      if (st('arcade').returning) return;
      st('arcade').returning = true;
      document.getElementById('flowReturn').disabled = true;
      return chapterFiveReturn();
    }
    if (id === 'freighter') {
      if (!st('freighter').seen.has('letter-story') || st('freighter').returning) return;
      st('freighter').returning = true;
      document.getElementById('flowReturn').disabled = true;
      return chapterSixTravel();
    }
  }

  // 第1幕と幕間は別イベント。ナナの登場は第1幕のエンディング後に限定する。
  function prologueDelivery() {
    // 探索 UI を暗転させ、スチル①に切り替える。
    root().style.transition = 'opacity 1s';
    root().style.opacity = '0';
    setTimeout(() => {
      play([
        { text: '回収した品を届けるため、エステバンは宇宙ステーションへ立ち寄った。' },
        { text: '指定された受け渡し場所には、一人の女性が待っていた。' },
        { speaker: 'エステバン', text: '「……依頼の品だ。」' },
        { text: 'エステバンは、小さな靴とノートを差し出した。' },
        { text: '女性はそれを両手で受け取ると、しばらく動かなかった。' },
        { speaker: '依頼人', text: '「……これ……あの子の……」' },
        { text: '女性の指が、小さな靴の表面をそっとなぞる。' },
        { text: 'まるで、そこに残された温もりを確かめるように。' },
        { speaker: '依頼人', text: '「……ありがとう……本当に……ありがとう……」' },
        { text: '声が震えていた。' },
        { text: 'エステバンは返す言葉を見つけられず、視線をそらした。' },
        { speaker: 'エステバン', text: '「……仕事だからな。」' },
        { text: '女性は靴とノートを胸に抱きしめた。' },
        { text: 'エステバンはそれ以上何も言わず、静かにその場を離れた。' },
      ], prologueEnding, { image: deliveryStill, fadeInMs: 1500, delayTextMs: 1500, fadeOut: true });
      root().style.transition = 'none';
      root().style.opacity = '1';
    }, 1000);
  }

  function prologueEnding() {
    play([
      { text: '仕事は終わった。' },
      { text: 'エステバンは操縦席に深く腰を下ろした。' },
      { text: 'いつもの仕事だった。依頼された物を回収し、届ける。それだけだ。' },
      { text: 'だが、あの小さな靴の輪郭が、どうしても頭から離れなかった。' },
      { speaker: 'エステバン', text: '「…………」' },
      { text: 'ポケットから煙草を取り出す。' },
      { text: '口元へ運び、ライターに指をかける。' },
      { text: 'しかし、火をつけることはできなかった。' },
      { text: 'あの靴を見た瞬間、胸の奥で何かが軋んだ。' },
      { text: 'ずっと昔に押し込めたはずの記憶。' },
      { text: '思い出したところで、何も戻りはしない。' },
      { speaker: 'エステバン', text: '「……くそ。」' },
      { text: 'エステバンは煙草を指に挟んだまま、窓の外へ目を向けた。' },
      { text: '宇宙は、いつもと変わらず静かだった。' },
      { pauseForSignal: true },
      { speaker: '効果音', text: 'ピッ……ピッ……。' },
      { text: '不意に、航行端末が短い電子音を鳴らした。' },
      { speaker: 'エステバン', text: '「……あ？」' },
      { text: '表示されたのは、航路付近を漂う物体からの微弱な信号だった。' },
      { text: '古い識別コード。発信源は、近くのデブリ漂着帯。' },
      { speaker: 'エステバン', text: '「……こんなところで、まだ生きてる信号があるのか。」' },
      { text: 'エステバンは端末を操作し、信号の位置を確かめた。' },
      { text: '通常の救難信号とは違う。発信元の情報も判然としない。' },
      { speaker: 'エステバン', text: '「……使える部品でも残ってりゃ、儲けもんだ。」' },
      { text: 'そうつぶやくと、エステバンは操縦桿に手を伸ばした。' },
      { text: '船の向きがゆっくりと変わる。' },
      { text: '星々の間に、無数の残骸が漂う暗い領域が見えてきた。' },
    ], capsuleDiscovery, { image: memoryStill, fadeInMs: 1500, delayTextMs: 1500, fadeOut: true });
  }

  // 幕間「拾われた少年」。原作第2章の出会いをノベルイベントとして接続する。
  function capsuleDiscovery() {
    play([
      { text: '無数の残骸が漂う、暗い宇宙の一角。' },
      { text: 'エステバンは信号の発信源へと近づいていた。' },
      { speaker: 'エステバン', text: '「……この辺りのはずなんだがな。まったく、こんなガラクタの墓場で何が信号を出してやがる。」' },
      { text: '折れ曲がった船体、壊れた機械、打ち捨てられた貨物コンテナ。' },
      { text: 'その中に、ひとつだけ奇妙な物体が浮かんでいた。' },
      { speaker: 'エステバン', text: '「……なんだ、こいつは。見たこともねえ型だな。」' },
      { text: 'それは、人間一人が収まりそうな大きさのカプセルだった。' },
      { text: '外装には傷があるものの、周囲の残骸と比べて保存状態がいい。' },
      { text: '側面には、かすかな青い光が点滅していた。' },
      { speaker: 'エステバン', text: '「まだ電源が生きてやがる……。ずいぶんしぶとい代物だな。」' },
      { text: 'エステバンは携帯スキャナーを向けた。' },
      { text: '内部に反応がある。しかし、何が入っているのかまでは分からない。' },
      { speaker: 'エステバン', text: '「……厄介なもんじゃなきゃいいが。こういう拾い物に限って、ろくなことにならねえ。」' },
      { text: 'しばらくカプセルを見つめた後、エステバンは回収用の固定具を取り出した。' },
      { text: '少なくとも、ただのスクラップではなさそうだった。' },
      { speaker: 'エステバン', text: '「……まあ、見捨てるには惜しいか。持って帰って調べてみるとするかね。」' },
      { text: 'カプセルを回収船へ固定すると、エステバンは漂着帯を後にした。' },
    ], nanaMeeting, { image: capsuleStill, fadeInMs: 1500, delayTextMs: 1500, fadeOut: true });
  }

  function nanaMeeting() {
    play([
      { text: '船内の作業スペース。' },
      { text: 'エステバンは回収したカプセルを作業台に固定し、外装を調べていた。' },
      { speaker: 'エステバン', text: '「……妙な構造だな。貨物用にしちゃ、ずいぶん丁寧に作られてやがる。」' },
      { text: '通常の貨物カプセルとは違う。' },
      { text: '内部には独立した電源と、精密な生命維持装置にも似た機構が組み込まれていた。' },
      { text: 'エステバンが封鎖機構を解除すると、カプセルの蓋がゆっくりと開いた。' },
      { speaker: 'エステバン', text: '「……は？ おいおい……冗談だろ。なんでこんなところにガキが入ってんだ？」' },
      { text: '中にいたのは、小柄な少年だった。' },
      { text: 'いや、人間ではない。' },
      { text: '皮膚の質感、関節の構造、かすかに点滅する虹彩。' },
      { text: '少年の姿をしたアンドロイドだった。' },
      { speaker: 'エステバン', text: '「……ったく、悪い冗談にもほどがあるぜ。」' },
      { text: '少年の瞳に、淡い光が灯る。' },
      { text: '小さな身体がゆっくりと起き上がった。' },
      { speaker: 'ナナ', text: '「…………」' },
      { speaker: 'エステバン', text: '「おい……聞こえてんのか？ 俺の声が分かるなら、何か答えてみろ。」' },
      { speaker: 'ナナ', text: '「……うん。聞こえるよ。あなたの声、ちゃんと届いてる。」' },
      { text: '少年はエステバンを見上げた。' },
      { text: 'その視線には、警戒も恐怖もない。ただ純粋な好奇心だけがあった。' },
      { speaker: 'ナナ', text: '「……ここは、どこ？ さっきまで、とても暗かった気がするんだ。」' },
      { speaker: 'エステバン', text: '「俺の船だ。宇宙のゴミ溜めから、お前ごとそのカプセルを拾ってきたんだよ。」' },
      { speaker: 'ナナ', text: '「……あなたは？ ぼくを、ここへ連れてきてくれた人？」' },
      { speaker: 'エステバン', text: '「エステバン。エステバン・モラレスだ。……別に、助けたつもりはねえぞ。」' },
      { text: '少年はその名前を確かめるように、ゆっくりと繰り返した。' },
      { speaker: 'ナナ', text: '「……エステバン。うん、覚えた。もう忘れないと思う。」' },
      { speaker: 'エステバン', text: '「で、お前はいったい何なんだ？ ただの作業ロボットってわけでもなさそうだが。」' },
      { speaker: 'ナナ', text: '「……ナナ。」' },
      { speaker: 'エステバン', text: '「……ナナ？ そいつは名前か？ ずいぶん変わった名前だな。」' },
      { speaker: 'ナナ', text: '「うん。ぼくの名前。……あなたにも、そう呼んでほしい。」' },
      { text: 'エステバンは深いため息をついた。' },
      { text: '高価な機械を拾ったつもりが、とんでもない厄介事を抱え込んだのかもしれない。' },
      { speaker: 'エステバン', text: '「……ったく。金になるもんでも入ってるかと思えば、おしゃべりなガキの機械かよ。とんだ拾い物だぜ。」' },
      { speaker: 'ナナ', text: '「……ぼくは、面倒？ エステバンは、ぼくを拾って……困ってるの？」' },
      { speaker: 'エステバン', text: '「……今のところはな。まあ、拾っちまったもんは仕方ねえ。少しは大人しくしてろよ。」' },
      { text: 'ナナは少し首をかしげた。' },
      { text: 'その言葉の意味を理解しようとしているようだった。' },
      { text: 'エステバンは結局、ナナを船から追い出すことができなかった。' },
      { text: '次の仕事を探す間も、ナナは船内のあらゆる物に興味を示した。' },
      { speaker: 'ナナ', text: '「エステバン。この道具は何に使うの？ 先が変わった形をしてるね。」' },
      { speaker: 'エステバン', text: '「……工具だよ。船の修理に使うんだ。危ねえから勝手に触るな。」' },
      { speaker: 'ナナ', text: '「じゃあ、これは？ さっきから、ずっと音がしてる。」' },
      { speaker: 'エステバン', text: '「……予備のフィルターだ。そいつが止まったら、俺は息もできなくなる。」' },
      { speaker: 'ナナ', text: '「そっか。じゃあ、これは？ これも大切なもの？」' },
      { speaker: 'エステバン', text: '「……お前、少しは黙ってられねえのか。質問ばっかりしやがって、仕事になりゃしねえ。」' },
      { text: 'そんなやり取りを繰り返すうちに、新しい依頼が届いた。' },
      { text: '廃棄された都市衛星の居住区から、生活用品を回収する仕事だった。' },
      { speaker: 'ナナ', text: '「エステバン。ぼくも一緒に行っていい？ 外には、まだ知らないものがたくさんあるんでしょう？」' },
      { speaker: 'エステバン', text: '「……好きにしろ。ただし仕事の邪魔はするな。勝手なことをしたら、置いてくからな。」' },
      { speaker: 'ナナ', text: '「うん、分かった。……ありがとう、エステバン。」' },
      { text: 'こうして、エステバンとナナの最初の共同探索が始まった。' },
    ], enterChapterFour, { image: nanaMeetingStill, fadeInMs: 1500, delayTextMs: 1500, fadeOut: true });
  }

  function enterChapterFour() {
    play([
      { text: '巨大な都市衛星が、暗い宇宙に浮かんでいた。' },
      { text: 'かつて大勢の人々が暮らしていた居住リングは、今では無残に引き裂かれている。' },
      { text: '破損した外壁の向こうには、住人を失った部屋や通路がむき出しになっていた。' },
      { speaker: 'ナナ', text: '「……すごい。あんなに大きな場所に、人が住んでいたの？」' },
      { speaker: 'エステバン', text: '「ああ。何千人もな。昔はそれなりに賑やかな場所だったらしいぜ。……今じゃ見る影もねえがな。」' },
      { speaker: 'ナナ', text: '「でも……誰もいないね。みんな、どこへ行ったの？」' },
      { speaker: 'エステバン', text: '「さあな。逃げた奴もいりゃ、逃げられなかった奴もいる。……宇宙じゃ珍しくもねえ話だ。」' },
      { text: 'ナナは窓の向こうに広がる廃墟を、じっと見つめていた。' },
      { text: '壊れた居住区には、家具や生活用品が取り残されている。' },
      { text: 'つい昨日まで、誰かがそこに暮らしていたかのように。' },
      { speaker: 'ナナ', text: '「……あの部屋、まだベッドがある。机も、食器も……。どうして、みんな置いていったんだろう。」' },
      { speaker: 'エステバン', text: '「持って逃げる余裕なんざなかったんだろ。命と荷物を天秤にかけりゃ、答えは決まってる。」' },
      { speaker: 'ナナ', text: '「……そうなんだ。でも、あそこに残ったものは、もう誰も使わないの？」' },
      { speaker: 'エステバン', text: '「だから俺たちの仕事になるんだよ。使えるもんを拾って、必要な奴に売る。それがサルベージだ。」' },
      { text: 'エステバンは航行端末に回収依頼のリストを表示した。' },
      { text: '今回の仕事は、廃棄された居住区から生活用品と再利用可能な資材を回収することだった。' },
      { speaker: 'エステバン', text: '「食器、照明モジュール、使えそうな生活用品……。まあ、たいした稼ぎにゃならねえが、手ぶらで帰るよりはマシだ。」' },
      { speaker: 'ナナ', text: '「……ねえ、エステバン。ぼくも、何か見つけられるかな。」' },
      { speaker: 'エステバン', text: '「そりゃお前次第だ。だが、面白そうだからって何でも拾うなよ。俺たちはゴミ収集屋じゃねえんだからな。」' },
      { speaker: 'ナナ', text: '「うん。……でも、何が大切なものなのか、まだよく分からない。」' },
      { speaker: 'エステバン', text: '「値がつくかどうかだ。……ま、仕事してりゃそのうち分かる。」' },
      { text: 'ナナはもう一度、窓の外へ目を向けた。' },
      { text: '捨てられた部屋。壊れた家具。宇宙を漂う無数の小さな物。' },
      { text: 'その一つひとつに、誰かが触れていた時間があることを、ナナはまだ知らなかった。' },
      { speaker: 'エステバン', text: '「……よし、着いたぞ。命綱を忘れるなよ。はぐれたって迎えにゃ行かねえからな。」' },
      { speaker: 'ナナ', text: '「了解。……エステバン、ぼく、ちゃんとついていくよ。」' },
      { text: '二人は装備を確認すると、静まり返った居住区へと足を踏み入れた。' },
    ], showChapterFourExploration, { image: ch4ArrivalStill, label: 'CHAPTER 04 / ARRIVAL', title: '捨てられた街', note: 'オープニングスチル① 制作待ち', fadeInMs: 1500, delayTextMs: 1500, fadeOut: true });
  }

  function showChapterFourExploration() {
    haltTyping(); sequence = null;
    root().hidden = true;
    chapterFour().hidden = false;
    window.gameBgm?.setScene('chapter4','explore');
    latestStage = 'prologue';
    saveProgress('chapter4');
    chapterFour().style.transition = 'none';
    chapterFour().style.opacity = '0';
    activeStage = 'chapter4';
    setTimeout(() => {
      chapterFour().style.transition = 'opacity 1s';
      chapterFour().style.opacity = '1';
    }, 30);
  }

  function afterChapterFour() {
    if (activeStage !== 'chapter4') return;
    if (!replayMode) completedChapters.add('chapter4');
    window.gameBgm?.setScene('chapter4','story');
    chapterFour().style.transition = 'opacity 1s';
    chapterFour().style.opacity = '0';
    setTimeout(chapterFourReturn, 1000);
  }

  function chapterFourReturn() {
    play([
      { text: '回収を終えた二人は、宇宙ステーションの受け渡し区画へ戻っていた。' },
      { text: 'エステバンが回収品を確認していると、一人の小さな男の子が近づいてきた。' },
      { text: '少年の視線は、ナナが持っている回収袋に釘付けになっていた。' },
      { speaker: '男の子', text: '「……あっ……！ それ……そのクマ……！」' },
      { text: 'ナナが袋から片目のない熊のぬいぐるみを取り出す。' },
      { text: '男の子は息をのんだ。' },
      { speaker: '男の子', text: '「……ぼくの……ぼくのクマだ……！」' },
      { text: '震える手が伸びてくる。' },
      { text: 'ナナは少し戸惑いながら、熊を差し出した。' },
      { text: '男の子はぬいぐるみを受け取ると、小さな胸にぎゅっと抱きしめた。' },
      { speaker: '男の子', text: '「……よかった……もう、会えないと思ってた……。ずっと、探してたんだ……。」' },
      { text: '男の子の頬を涙が伝った。' },
      { text: 'けれど、その顔には確かな笑顔が浮かんでいた。' },
      { speaker: 'ナナ', text: '「……泣いてる。でも……笑ってる。エステバン、あの子は悲しいの？ それとも、嬉しいの？」' },
      { speaker: 'エステバン', text: '「……嬉しいんだろ。ずっと探してたもんが、戻ってきたんだからな。」' },
      { speaker: 'ナナ', text: '「嬉しい……。でも、このクマは壊れているよ。片目もないし、布も傷んでる。新しいものの方が、きっときれいなのに。」' },
      { speaker: 'エステバン', text: '「……そういう問題じゃねえんだよ。あのガキにとっちゃ、あれじゃなきゃ駄目なんだ。」' },
      { speaker: 'ナナ', text: '「……あのクマじゃなきゃ、駄目？ 同じ形の新しいクマでも、駄目なの？」' },
      { speaker: 'エステバン', text: '「ああ。どれだけ古くなろうが、ボロボロになろうがな。……代わりの利かねえもんってのは、あるんだよ。」' },
      { text: 'ナナは熊を抱きしめる男の子を見つめた。' },
      { text: '市場では、ほとんど値段のつかない古いぬいぐるみ。' },
      { text: 'それなのに、少年はまるで宝物を取り戻したかのように喜んでいる。' },
      { speaker: '男の子', text: '「……ありがとう。見つけてくれて……本当に、ありがとう。もう、なくさないから……。」' },
      { speaker: 'ナナ', text: '「……うん。見つかって、よかったね。ずっと、大切にしてあげて。」' },
      { text: 'ナナの虹彩が、淡く揺れた。' },
      { text: 'それは計算だけでは説明できない、初めて触れる感情だった。' },
      { holdStill: 2000 },
    ], chapterFourAfter, { image: ch4ReturnStill, label: 'CHAPTER 04 / RETURN', title: '大切なもの', note: 'エンディングスチル② 制作待ち', fadeInMs: 1500, delayTextMs: 1500, fadeOut: true });
  }

  function chapterFourAfter() {
    play([
      { text: '帰りの船内で、ナナはいつになく静かだった。' },
      { text: '助手席に座り、自分の手のひらをじっと見つめている。' },
      { text: 'その手には、もう熊のぬいぐるみはなかった。' },
      { speaker: 'エステバン', text: '「……どうした。さっきから、ずいぶん静かじゃねえか。いつもの質問攻めはどうしたよ。」' },
      { speaker: 'ナナ', text: '「……考えてたんだ。あの子、あんなに嬉しそうだった。クマを抱きしめたとき、まるで……何かが戻ってきたみたいだった。」' },
      { speaker: 'エステバン', text: '「……そりゃ、なくしたもんが戻ってきたんだからな。あのガキにとっちゃ、大事なもんだったんだろ。」' },
      { speaker: 'ナナ', text: '「でも、エステバンは最初、あのクマには価値がないって言ってたよね。」' },
      { speaker: 'エステバン', text: '「売り物としちゃな。……だが、持ち主にとっては話が別だ。値札なんぞ、関係ねえこともある。」' },
      { speaker: 'ナナ', text: '「……不思議だね。同じものなのに、誰が持っているかで、大切さが変わるんだ。」' },
      { text: 'エステバンは答えず、航行端末へ視線を戻した。' },
      { text: '計器の青白い光が、疲れた横顔を静かに照らしている。' },
      { speaker: 'ナナ', text: '「……ねえ、エステバン。ぼくにも、いつか大切なものができるのかな。なくしたら悲しくて、戻ってきたら嬉しくなるようなものが。」' },
      { speaker: 'エステバン', text: '「……さあな。そんなもん、俺に聞くな。欲しいと思って手に入るもんでもねえしな。」' },
      { text: 'ナナはもう一度、自分の手のひらに目を落とした。' },
      { text: 'さっきまで、あの小さな熊を抱えていた手。' },
      { text: '今は何も持っていない。' },
      { speaker: 'ナナ', text: '「……そっか。でも、あの子が嬉しそうで……ぼくも、なんだか嬉しかった。」' },
      { text: 'エステバンは、その言葉にわずかに手を止めた。' },
      { text: 'ナナはまだ、自分の手のひらを見つめていた。' },
      { text: 'その幼い仕草が、一瞬だけ、遠い記憶と重なる。' },
      { text: '小さな手。無邪気な声。' },
      { text: '胸の奥で、古い傷がかすかに疼いた。' },
      { speaker: 'エステバン', text: '「……ったく。変なことばっかり覚えやがって。」' },
      { speaker: 'ナナ', text: '「……変なこと？」' },
      { speaker: 'エステバン', text: '「……いや。なんでもねえ。」' },
      { text: 'エステバンはそれ以上何も言わなかった。' },
      { text: '船は静かに航路へ戻っていく。' },
      { text: 'ナナは窓の外を眺めながら、まだ知らない人間の感情について考えていた。' },
      { text: 'そしてエステバンもまた、遠い昔の記憶を振り払うように、操縦桿を握り直した。' },
    ], chapterFiveOpening, { image: ch4AfterStill, label: 'CHAPTER 04 / AFTER', title: '小さな疑問', fadeInMs: 1500, delayTextMs: 1500, fadeOut: true, fadeOutMs: 1500 });
  }

  // CHAPTER 05: スチルは三つとも制作待ち。共通ノベルエンジンと探索画面を再使用。
  function chapterFiveOpening() {
    play([
      { text: '次の回収先は、廃棄された娯楽施設だった。' },
      { text: 'かつては人々の笑い声と明るい音楽に満ちていた場所。' },
      { text: '今では照明も消え、壊れた設備と色褪せた広告だけが残されている。' },
      { speaker: 'ナナ', text: '「……エステバン、見て。変わった建物だね。あんなにたくさんの色が使われてる。ここは、何をする場所だったの？」' },
      { speaker: 'エステバン', text: '「遊び場だよ。昔はゲームだの玩具だのに金を使う連中で賑わってたらしい。……今じゃ、電気代も払えねえ廃墟だがな。」' },
      { speaker: 'ナナ', text: '「遊び場……。人間は、仕事をしなくてもいい場所をわざわざ作って、そこへ集まっていたの？」' },
      { speaker: 'エステバン', text: '「ああ。生きてくには息抜きも必要ってことだろ。……もっとも、俺みたいな貧乏人にゃ、あんまり縁のねえ場所だが。」' },
      { text: '施設の外壁には、かつての広告や装飾の残骸が残っていた。' },
      { text: '色鮮やかだったであろう看板は剥がれ、壊れた照明が宇宙空間へ突き出している。' },
      { text: 'ナナはその光景を興味深そうに眺めていた。' },
      { speaker: 'ナナ', text: '「……ここに来た人たちは、楽しかったのかな。こんなに大きな場所を作るくらいだから、きっとすごく大切なことだったんだね。」' },
      { speaker: 'エステバン', text: '「さあな。だが、遊んだところで腹は膨れねえ。俺たちが探すのは電子基板と銅線だ。余計なもんに気を取られるなよ。」' },
      { speaker: 'ナナ', text: '「うん、分かった。……でも、少しだけ見てもいい？ ぼく、人間がどうやって遊んでいたのか、知りたいんだ。」' },
      { speaker: 'エステバン', text: '「……仕事の邪魔にならねえ程度にな。ったく、お前を連れてると、どこへ行っても社会見学だぜ。」' },
      { text: 'エステバンは船を施設の破損した接続区画へ近づけた。' },
      { text: '二人の宇宙服に備わった磁気固定ブーツが、金属製の床をしっかり捉える。周囲では古い玩具や小物が無重力のまま漂っていた。' },
      { text: '二人は装備を確認し、長い間誰にも使われていない娯楽施設へと入っていった。' },
    ], () => renderStage('arcade'), { image: ch5OpeningStill, label: 'CHAPTER 05 / OPENING', title: '忘れられた遊び場', note: 'スチル① 準備中', fadeInMs: 1500, delayTextMs: 1500, fadeOut: true });
  }

  function chapterFiveArcadeTalk() {
    closeDetail();
    play([
      { speaker: 'ナナ', text: '「エステバン。この大きな機械、何をするものなの？ 画面もボタンもたくさんあるのに、仕事の道具には見えないよ。」' },
      { speaker: 'エステバン', text: '「ゲーム機だよ。昔の連中は、金払ってこんなもんで遊んでたんだ。……俺には、金を払ってまで機械に負けに行く気が知れねえがな。」' },
      { speaker: 'ナナ', text: '「お金を払って……遊ぶ？ 何か手に入るの？ それとも、遊ぶこと自体が目的なの？」' },
      { speaker: 'エステバン', text: '「さあな。楽しかったんだろ。何の役にも立たねえことに夢中になる奴もいる。……まあ、悪いことばかりじゃねえんだろうが。」' },
      { speaker: 'ナナ', text: '「……楽しいって、どんな感じなんだろう。ぼくにも分かるのかな。」' },
      { speaker: 'エステバン', text: '「……そいつは自分で覚えるしかねえな。誰かに説明されたって、分かるもんでもねえだろ。」' },
    ], () => renderStage('arcade'), { label: 'CHAPTER 05 / INVESTIGATION', title: 'アーケード筐体', monitor: true });
  }

  function chapterFiveHero() {
    warningBeep();
    play([
      { text: 'ナナが古い映像端末に触れた、そのときだった。' },
      { text: '暗かった画面が突然明るくなり、陽気な音楽が流れ始めた。' },
      { text: '画面いっぱいに、鮮やかな色の衣装をまとったヒーローが現れる。' },
      { text: 'ナナが思わず腕を伸ばす。反動で身体がわずかに揺れたが、磁気固定ブーツが金属床を捉えていた。' },
      { speaker: 'ナナ', text: '「……エステバン！ 見て、見て！ この人、すごいよ！ あんなに危ないのに、全然逃げないんだ！」' },
      { speaker: 'エステバン', text: '「……あ？ なんだ、ガキ向けのアニメじゃねえか。こんな古いもんが、まだ動くとはな……。」' },
      { speaker: 'ナナ', text: '「この人、みんなを守ってる。自分が傷つくかもしれないのに……。どうして、あんなに嬉しそうに笑ってるの？」' },
      { speaker: 'エステバン', text: '「……そういう話なんだよ。ヒーローってのはな。どんなに怖くたって、最後には誰かを助けに行く。……現実じゃ、そう簡単にはいかねえが。」' },
      { speaker: 'ナナ', text: '「……ぼくも、こんなふうになれるかな。誰かが困っていたら、怖くても助けに行けるような……そんなヒーローに。」' },
      { speaker: 'エステバン', text: '「……やめとけ。ヒーローなんざ、ろくなもんじゃねえ。誰かを守るなんて、口で言うほど簡単じゃねえんだよ。」' },
      { speaker: 'ナナ', text: '「……でも、誰かを守れるって、すごいことだと思う。ぼく、このヒーローが好きだな。見てると、なんだか胸のあたりが……明るくなるんだ。」' },
      { text: 'エステバンは答えなかった。' },
      { text: '画面の中では、ヒーローが笑っていた。' },
      { text: 'その姿を夢中で見つめていた、小さな背中が脳裏によみがえる。' },
      { text: 'かつて同じように目を輝かせ、テレビの前でヒーローの真似をしていた幼い姿。' },
      { text: '工具を握っていたエステバンの指が、わずかに止まった。' },
      { speaker: 'エステバン', text: '「……くそ。なんで今さら、こんなもんを……。忘れたつもりだったってのによ。」' },
      { text: 'ナナはエステバンの変化に気づかず、画面のヒーローを夢中で見つめていた。' },
      { text: 'その瞳には、先ほどまで知らなかった喜びの光が宿っていた。' },
    ], () => { renderStage('arcade'); stageDialogue('ナナ', t('「……ぼくも、あんなヒーローになれるかな。」','"...Could I become a hero like that?"','"...¿Podré ser un héroe así algún día?"','"...Será que eu também consigo virar um herói assim?"','「……我以後也能成為那樣的英雄嗎？」','"……나도 저런 히어로가 될 수 있을까."')); }, { image: ch5HeroStill, label: 'CHAPTER 05 / DISCOVERY', title: '目覚めたヒーロー', note: 'スチル② 準備中', fadeInMs: 1500, delayTextMs: 500, fadeOut: true });
  }

  function chapterFiveReturn() {
    root().style.transition = 'opacity 1s';
    root().style.opacity = '0';
    setTimeout(() => {
      root().style.transition = 'none';
      root().style.opacity = '1';
      chapterFiveReturnNarration();
    }, 1000);
  }

  function chapterFiveReturnNarration() {
    play([
      { text: '回収作業を終え、二人は船へ戻った。' },
      { text: 'だが、ナナの興奮はまだ収まっていなかった。' },
      { text: '船内に戻ってからも、覚えたばかりのヒーローのポーズを何度も真似している。' },
      { text: 'エステバンは作業台で機器の点検を続けながら、何度目か分からないため息をついた。' },
      { text: 'ナナは近くにあったスクラップを剣に見立て、勢いよく腕を振り上げた。' },
    ], chapterFiveAccident, { label: 'CHAPTER 05 / RETURN', title: '帰還', fadeOut: true });
  }

  function chapterFiveAccident() {
    warningBeep();
    play([
      { text: 'バチッ！' },
      { text: '突然、船内の警告灯が赤く点滅した。' },
      { text: 'ナナが振り回していたスクラップが、作業台の機器にぶつかっていた。' },
      { text: '焦げた配線から、細い煙が立ち上っている。' },
      { speaker: 'エステバン', text: '「……っ！ ミゲル！ 何やってんだ！ 危ねえだろうが！ 何度言えば分かるんだ、お前は！」' },
      { text: '怒鳴った瞬間、エステバンの身体が凍りついた。' },
      { text: 'そこにいたのは、ミゲルではなかった。' },
      { text: '目の前にいるのは、宇宙の残骸から拾った少年型アンドロイド、ナナだった。' },
      { speaker: 'ナナ', text: '「……エステバン？ どうしたの……？ ぼく、何か……すごく悪いことをした？」' },
      { speaker: 'エステバン', text: '「…………」' },
      { speaker: 'ナナ', text: '「……ごめんなさい。ぼく、壊しちゃった。ヒーローみたいに動いてみたかっただけなんだ。……怒らせるつもりは、なかったのに。」' },
      { speaker: 'エステバン', text: '「……分かってる。もういい。そこを動くな。……頼むから、これ以上何も触らないでくれ。」' },
      { speaker: 'ナナ', text: '「……ねえ、エステバン。さっきの……ミゲルって、誰？ ぼくのことを見て、そう呼んだよね。」' },
      { text: 'エステバンの手が止まった。' },
      { text: '長い間、誰にも呼ばせなかった名前だった。' },
      { text: '胸の奥に押し込めていた記憶が、突然こじ開けられたようだった。' },
      { speaker: 'エステバン', text: '「……お前には関係ねえ。知らなくていいことだ。……もう、聞くな。」' },
      { speaker: 'ナナ', text: '「……でも、ぼくを見て、その名前を呼んだよ。エステバン、あのとき……すごく悲しそうな顔をしてた。」' },
      { speaker: 'エステバン', text: '「……もう、その話はするな。俺にも……どう話せばいいのか、分からねえんだよ。」' },
      { text: 'ナナはそれ以上何も聞かなかった。' },
      { text: 'ただ、エステバンがひどく悲しそうな顔をしていることだけは、分かった。' },
      { text: 'ナナは手にしていたスクラップを静かに置き、作業台から一歩離れた。' },
    ], chapterFiveRepair, { image: ch5AccidentStill, label: 'CHAPTER 05 / ACCIDENT', title: '呼んではいけない名前', fadeInMs: 500, delayTextMs: 500, fadeOut: true });
  }

  function chapterFiveRepair() {
    play([
      { text: 'エステバンは壊れた機器の修理を始めた。' },
      { text: '焦げた配線を外し、予備の部品を組み込み、慎重に接続を確かめる。' },
      { text: 'ナナは少し離れた場所に座り、その作業を黙って見つめていた。' },
      { text: 'いつものように質問することも、ヒーローの真似をすることもなかった。' },
      { speaker: 'ナナ', text: '「……エステバン。ぼく、もう勝手に工具を使わないよ。ヒーローみたいになりたかったけど……誰かを困らせるなら、きっと違うんだよね。」' },
      { speaker: 'エステバン', text: '「……そうだな。ヒーローってのは、物をぶっ壊して回る奴のことじゃねえ。……まあ、俺も少し怒鳴りすぎた。」' },
      { text: 'ナナは顔を上げた。' },
      { text: 'エステバンは作業を続けたまま、ナナを見ようとはしない。' },
      { speaker: 'ナナ', text: '「……エステバンも、間違えることがあるの？」' },
      { speaker: 'エステバン', text: '「……あるさ。数えきれねえくらいにな。……取り返しのつかねえ間違いだって、ある。」' },
      { text: 'エステバンの手が一瞬だけ止まった。' },
      { text: 'しかし、すぐに工具を握り直す。' },
      { speaker: 'ナナ', text: '「……そっか。じゃあ、ぼくも……間違えたら、ちゃんと覚えるようにする。もう誰かを悲しませないように。」' },
      { speaker: 'エステバン', text: '「……ああ。それでいい。……それで十分だ。」' },
      { text: '修理が終わる頃には、船内の警告灯はすべて消えていた。' },
      { text: '計器が正常な数値を示し、いつもの低い機械音が戻ってくる。' },
      { text: 'けれど、二人の間にはまだ少しだけ、ぎこちない沈黙が残っていた。' },
      { speaker: 'エステバン', text: '「……よし。これで動く。ったく、余計な仕事を増やしやがって。」' },
      { speaker: 'ナナ', text: '「……ごめんなさい。次は、ちゃんと役に立てるようにするね。」' },
      { speaker: 'エステバン', text: '「……別に、無理して役に立とうとしなくていい。……壊さずにいてくれりゃ、それで十分だ。」' },
      { text: 'ナナはその言葉を静かに受け止めた。' },
      { text: 'エステバンは操縦席へ戻り、次の回収依頼を確認するために端末を開いた。' },
    ], chapterFiveNextJob, { label: 'CHAPTER 05 / REPAIR', title: '壊れたもの', fadeInMs: 1000, delayTextMs: 1000, fadeOut: true });
  }

  function chapterFiveNextJob() {
    play([
      { text: '航行端末には、いくつもの回収案件が並んでいた。' },
      { text: '破損した通信衛星、廃棄された貨物コンテナ、旧式の作業艇。' },
      { text: 'その中に、ひとつだけエステバンの目を引く情報があった。' },
      { text: '長期間漂流している古い輸送船。' },
      { text: '貨物区画には、保存状態のよい補機部品や電子機器が残されている可能性があるという。' },
      { speaker: 'エステバン', text: '「……おいおい、こいつは悪くねえな。まともな部品が残ってりゃ、しばらくは食いっぱぐれずに済むぞ。」' },
      { speaker: 'ナナ', text: '「……次のお仕事？ 今度は、どんなものを探しに行くの？」' },
      { speaker: 'エステバン', text: '「古い輸送船だ。中身が無事なら、ちょっとした宝の山かもしれねえ。……まあ、開けてみなきゃ分からねえがな。」' },
      { speaker: 'ナナ', text: '「……宝の山。そっか。そこにも、誰かが大切にしていたものが残っているのかな。」' },
      { speaker: 'エステバン', text: '「……またその話かよ。俺は金になるもんを探しに行くんだぞ。……まあ、何が出てくるかは分からねえが。」' },
      { text: 'ナナは窓の外へ目を向けた。' },
      { text: 'エステバンは航路を設定し、船の進行方向をゆっくりと変える。' },
      { text: '先ほどまでのぎこちなさは、まだ完全には消えていない。' },
      { text: 'それでも二人は、同じ船に乗って次の仕事へ向かっていた。' },
      { text: '次の目的地は、長い間宇宙を漂い続けている、一隻の古い輸送船。' },
      { text: 'そこに、二人の旅を少しだけ変える一通の手紙が残されていることを、彼らはまだ知らなかった。' },
    ], chapterSixOpening, { label: 'CHAPTER 05 / END', title: '次の仕事', fadeOut: true, fadeOutMs: 1500 });
  }

  // 第6章とエピローグ。完成スチルは定数を差し替えるだけで同じ演出に合流する。
  function chapterSixOpening() {
    play([
      { text: '長い航行の末、二人は目的の輸送船へたどり着いた。' },
      { text: '古びた巨大な船体が、星々の間に静かに浮かんでいる。' },
      { text: '外装には長い年月の傷が刻まれているが、貨物区画は比較的原形を保っているようだった。' },
      { speaker: 'エステバン', text: '「……ほう。思ったより状態がいいじゃねえか。こいつは当たりかもしれねえな。中身が残ってりゃ、しばらくは食い扶持に困らずに済むぞ。」' },
      { speaker: 'ナナ', text: '「……大きな船だね。こんなにたくさんの荷物を積んで、どこへ行こうとしていたんだろう。」' },
      { speaker: 'エステバン', text: '「さあな。目的地に着けなかったってことだけは確かだ。……ま、積み荷まで道連れにすることはねえ。使えるもんは使わせてもらおうぜ。」' },
      { text: 'エステバンは貨物管理情報を確認した。' },
      { text: '記録には、電子基板、バッテリーモジュール、補機部品などの名前が並んでいる。' },
      { text: '保存状態がよければ、どれも高値で取引される品物だった。' },
      { speaker: 'エステバン', text: '「見ろよ、ナナ。この部品だけでも相当な値がつく。……へへっ、久しぶりにまともな飯が食えそうだ。」' },
      { speaker: 'ナナ', text: '「エステバン、嬉しそう。……でも、この荷物を運んでいた人たちは、どうなったのかな。」' },
      { speaker: 'エステバン', text: '「……お前は相変わらずだな。今は仕事だ。昔の持ち主のことまで考えてたら、いつまで経っても終わらねえぞ。」' },
      { speaker: 'ナナ', text: '「……うん。でも、どんな人が使うはずだったものなのか、少しだけ気になるんだ。」' },
      { text: 'エステバンは短くため息をつき、船の接続装置を作動させた。' },
      { text: '第3章の出来事以来、二人の間にはまだ少しだけぎこちなさが残っていた。' },
      { text: 'それでも、ナナは以前と変わらずエステバンの隣にいた。' },
      { speaker: 'エステバン', text: '「……よし、行くぞ。今回は高いもんがゴロゴロしてるはずだ。目を皿にして探せよ。ただし、勝手に機械をいじるな。……この前みたいになるからな。」' },
      { speaker: 'ナナ', text: '「……うん。今度は気をつける。ぼくも、エステバンの役に立てるものを探すよ。」' },
      { text: '二人は輸送船の貨物区画へと入っていった。' },
    ], () => renderStage('freighter'), { image: ch6ArrivalStill, label: 'CHAPTER 06 / OPENING', title: '眠れる輸送船', fadeInMs: 1500, delayTextMs: 1500, fadeOut: true });
  }

  function chapterSixLetterFound() {
    window.gameBgm?.duck(2800);
    st('freighter').seen.add('letter-story');
    play([
      { text: 'ナナは古い箱の中から、一通の手紙を取り出した。' },
      { text: '封筒は黄ばみ、端が少し傷んでいる。' },
      { text: 'だが、そこには確かに誰かの名前と宛先が記されていた。' },
      { speaker: 'ナナ', text: '「……エステバン。これ、手紙だよ。誰かに届けるために書かれたものなのに……まだ、ここに残ってる。」' },
      { speaker: 'エステバン', text: '「……手紙？ そんなもん、今どき珍しいな。だが、ずいぶん古いじゃねえか。届ける相手だって、もういるかどうか分からねえぞ。」' },
      { text: 'ナナは封筒をそっと裏返した。' },
      { text: '宛名の部分を、指先で確かめる。' },
      { speaker: 'ナナ', text: '「……でも、ここに名前が書いてある。きっと、誰かがこの手紙を受け取るはずだったんだよね。……その人は、ずっと待っていたかもしれない。」' },
      { speaker: 'エステバン', text: '「……そうかもしれねえが、そんな昔の手紙に値なんざつかねえ。俺たちの仕事は郵便配達じゃねえんだぞ。」' },
      { speaker: 'ナナ', text: '「……うん。分かってる。これは依頼されたものじゃないし、お金にもならない。……でも、ぼく、どうしても気になるんだ。」' },
      { text: 'ナナは手紙を両手で包み込むように持った。' },
      { text: 'その姿は、以前、古い熊のぬいぐるみを大切に抱えていたときに似ていた。' },
      { speaker: 'エステバン', text: '「……おい。まさか、そいつを持って帰るつもりじゃねえだろうな。」' },
      { speaker: 'ナナ', text: '「……エステバン。ぼく、この手紙を届けたい。」' },
      { speaker: 'エステバン', text: '「……はあ？ お前、簡単に言うなよ。どれだけ時間が経ってると思ってんだ。届けたところで、一銭にもならねえぞ。」' },
      { speaker: 'ナナ', text: '「……うん。お金にならないのは分かってる。でも、あのクマを受け取った子は、すごく嬉しそうだった。……この手紙にも、きっと誰かの大切な気持ちが残ってると思うんだ。」' },
      { speaker: 'エステバン', text: '「……届かねえかもしれねえぞ。相手がもう死んでるかもしれねえ。それでも行くってのか。」' },
      { speaker: 'ナナ', text: '「……うん。それでも、届けたい。もし待っている人がいるなら、その人に渡してあげたい。……ぼくが、そうしたいんだ。」' },
      { text: 'その声は、いつもの質問でも、命令への返答でもなかった。' },
      { text: 'ナナ自身の、はっきりとした願いだった。' },
      { text: 'エステバンはしばらく黙っていた。' },
      { text: '目の前の少年型アンドロイドは、もう単に言われたことを実行するだけの存在ではなくなっていた。' },
      { speaker: 'エステバン', text: '「……ったく。お前って奴は、どうしてそう面倒なことばっかり思いつくんだ。……まあ、次の補給港からそう遠くねえ。ついでに寄るくらいなら、できなくもねえが。」' },
      { speaker: 'ナナ', text: '「……本当？ エステバン、いいの？」' },
      { speaker: 'エステバン', text: '「……勘違いすんなよ。ちょうど航路の近くだからだ。わざわざ遠回りするわけじゃねえ。……それでいいなら、付き合ってやる。」' },
      { speaker: 'ナナ', text: '「……うん。ありがとう、エステバン。ぼく、この手紙をちゃんと届けたい。」' },
      { text: 'エステバンは短く鼻を鳴らし、回収した貨物の確認に戻った。' },
      { text: 'その背中を見ながら、ナナは封筒を大切に抱え直した。' },
      { text: '二人は輸送船を後にし、手紙に記された宛先へ向かった。' },
    ], () => { renderStage('freighter'); stageDialogue('ナナ', t('「……この手紙を、ぼくが届けたいんだ。」','"...I want to deliver this letter."','"...Quiero entregar esta carta."','"...Eu quero entregar esta carta."','「……這封信，我想親手送去。」','"……이 편지를 내가 전해주고 싶어."')); }, { image: ch6LetterStill, label: 'CHAPTER 06 / LETTER', title: '届かなかった手紙', fadeInMs: 1500, delayTextMs: 1500, fadeOut: true });
  }

  function chapterSixTravel() {
    root().style.transition = 'opacity 1s';
    root().style.opacity = '0';
    setTimeout(() => {
      root().style.transition = 'none';
      root().style.opacity = '1';
      play([
        { text: '船は手紙に記された宛先へ向かっていた。' },
        { text: 'ナナは助手席で、古い封筒を膝の上に大切に置いている。' },
        { text: 'エステバンは航行端末を確認しながら、静かに操縦を続けていた。' },
        { speaker: 'ナナ', text: '「……ねえ、エステバン。あの人、手紙を受け取ったら、どんな顔をするんだろう。あのクマの子みたいに、嬉しそうに笑ってくれるかな。」' },
        { speaker: 'エステバン', text: '「……さあな。喜ぶかもしれねえし、悲しむかもしれねえ。……人間ってのは、そんなに単純じゃねえんだ。」' },
        { speaker: 'ナナ', text: '「……そっか。でも、どんな顔をしても……ちゃんと渡せたら、ぼくは嬉しいと思う。」' },
        { speaker: 'エステバン', text: '「……ああ。お前がそう思うなら、それでいいんじゃねえか。……結果まで全部、思いどおりになるわけじゃねえしな。」' },
        { text: 'ナナは静かに頷いた。' },
        { text: '第3章の出来事以来、二人の間に残っていたぎこちなさが、ほんの少しだけ薄れていた。' },
        { text: 'やがて、船は古い居住ステーションへ到着した。' },
      ], chapterSixDelivery, { label: 'CHAPTER 06 / TRANSIT', title: '配達先への航路', fadeInMs: 1000, delayTextMs: 1000, fadeOut: true });
    }, 1000);
  }

  function chapterSixDelivery() {
    play([
      { text: '手紙に記された住所は、古びた居住区の一角にあった。' },
      { text: '色褪せた扉の向こうから、ゆっくりと足音が近づいてくる。' },
      { text: 'やがて扉が開き、一人の年老いた女性が姿を見せた。' },
      { speaker: '老婦人', text: '「……どちらさまかしら。こんなところまで、何かご用？」' },
      { speaker: 'ナナ', text: '「……こんにちは。ぼく、ナナっていいます。あの……これ、あなたに届けたくて来ました。」' },
      { text: 'ナナは両手で大切に持っていた封筒を差し出した。' },
      { text: '老婦人は不思議そうにそれを受け取り、宛名を見つめた。' },
      { text: 'その指が、ぴたりと止まる。' },
      { speaker: '老婦人', text: '「……これは……。まさか……この字……。そんな……そんなはずは……。」' },
      { text: '老婦人の手が小さく震え始めた。' },
      { text: '封筒の表面を何度も撫で、差出人の筆跡を確かめる。' },
      { speaker: '老婦人', text: '「……あの人の字だわ。間違いない……。船に乗る前、いつも手紙を書いてくれた……あの人の……。」' },
      { text: '老婦人は封筒を胸に抱きしめた。' },
      { text: '長い年月が経っても、忘れることのできなかった筆跡。' },
      { text: 'もう二度と届かないと思っていた、大切な人からの便りだった。' },
      { speaker: '老婦人', text: '「……帰ったら、一緒に夕陽を見ようって……。いつも、そう言ってくれたの。……もう、帰ってこないって分かっていたのに……。」' },
      { text: '老婦人の頬を涙が伝った。' },
      { text: 'けれど、その顔には、かすかな笑顔が浮かんでいた。' },
      { speaker: 'ナナ', text: '「……泣いてる。でも……少し、嬉しそう。……あのときのクマの子と、同じだ。」' },
      { speaker: '老婦人', text: '「……ありがとう。こんなに長い時間が経ってから……あの人の言葉が、私のところへ帰ってくるなんて……。本当に、ありがとう。」' },
      { speaker: 'ナナ', text: '「……うん。届けられて、よかった。ぼく、この手紙を見つけたとき、どうしてもあなたに渡したいって思ったんだ。」' },
      { text: '老婦人は封筒をもう一度胸に抱きしめた。' },
      { text: 'ナナはその姿を静かに見つめていた。' },
      { text: '人間の感情をすべて理解できたわけではない。' },
      { text: 'それでも、自分が選んだ行動によって、誰かの心に確かに何かが届いたことを感じていた。' },
      { speaker: 'エステバン', text: '「……よかったな、ナナ。どうやら、無駄足じゃなかったみてえだ。」' },
      { speaker: 'ナナ', text: '「……うん。エステバン、連れてきてくれてありがとう。ぼく一人じゃ、ここまで届けられなかった。」' },
      { speaker: 'エステバン', text: '「……礼なら、その人に言ってもらえ。俺は船を出しただけだ。……届けたいって言い出したのは、お前だろ。」' },
      { text: 'ナナはエステバンを見上げた。' },
      { text: 'エステバンは少し照れくさそうに視線をそらした。' },
      { text: 'その仕草を見て、ナナはほんの少しだけ笑った。' },
      { text: 'かつてエステバンは、誰かの形見を仕事として届けたことがあった。' },
      { text: 'あのときは、依頼された物を渡し、報酬を受け取ることしかできなかった。' },
      { text: 'けれど今回は違う。' },
      { text: '報酬も依頼もない。ただ、ナナが届けたいと願ったから、ここまで来た。' },
      { text: '失ったものが戻るわけではない。' },
      { text: '過去の痛みが消えるわけでもない。' },
      { text: 'それでも、誰かのためにできることが、まだ残っている。' },
      { text: 'エステバンはそんなことを、少しだけ考えていた。' },
      { holdStill: 2000 },
    ], chapterSixEpilogue, { image: ch6DeliveryStill, label: 'CHAPTER 06 / DELIVERY', title: '届いた想い', fadeInMs: 1500, delayTextMs: 1500, fadeOut: true, fadeOutMs: 1500 });
  }

  function chapterSixEpilogue() {
    play([
      { text: '手紙を届け終えた二人は、再び宇宙船へ戻っていた。' },
      { text: '船内には、いつもの機械音が静かに響いている。' },
      { text: 'エステバンは操縦席に腰を下ろし、次の仕事の情報を確認していた。' },
      { text: '隣の助手席では、ナナが窓の外に広がる星々を眺めている。' },
      { speaker: 'ナナ', text: '「……ねえ、エステバン。あのおばあさん、最後は笑ってたね。涙も流してたけど……なんだか、とても大切なものを見つけたみたいだった。」' },
      { speaker: 'エステバン', text: '「……ああ。長いこと待ってたんだろうな。あの手紙を。……届いてよかったじゃねえか。」' },
      { speaker: 'ナナ', text: '「……うん。ぼく、嬉しかった。あの人が笑ってくれて……それが、すごく嬉しかったんだ。」' },
      { speaker: 'エステバン', text: '「……そりゃよかったな。お前も少しは、人間のことが分かってきたってことか。」' },
      { speaker: 'ナナ', text: '「……まだ、分からないことばかりだよ。嬉しいのに泣いたり、悲しいのに笑ったり……。でも、もっと知りたいって思う。」' },
      { speaker: 'エステバン', text: '「……そうかい。ま、急いで分かる必要もねえさ。人間だって、自分の気持ちが分からなくなることがあるんだからな。」' },
      { text: 'ナナは少し考えるように首をかしげた。' },
      { text: 'それから、窓の外へ視線を戻した。' },
      { text: '暗い宇宙には、無数の小さな星が輝いている。' },
      { text: 'その間には、古い船の残骸や、誰にも拾われないまま漂い続ける物がある。' },
      { speaker: 'ナナ', text: '「……ねえ、エステバン。また、誰かの大切なものを見つけられるかな。宇宙には、まだたくさん残っているんでしょう？」' },
      { speaker: 'エステバン', text: '「……そりゃもう、山ほどな。ガラクタも、お宝も、くだらねえもんも……。宇宙は広いからな。まだまだ拾いきれねえよ。」' },
      { speaker: 'ナナ', text: '「……そっか。じゃあ、また一緒に探しに行こうよ。今度は、どんなものが見つかるんだろうね。」' },
      { speaker: 'エステバン', text: '「……ったく、お前は本当に物好きだな。……まあ、次の仕事もあるしな。行くとするか。」' },
      { speaker: 'ナナ', text: '「……うん！ エステバン、次はどこへ行くの？」' },
      { speaker: 'エステバン', text: '「……さあな。行ってみなきゃ分からねえ。……それが、この仕事の面白いところだろ。」' },
      { text: 'エステバンは航行端末に次の目的地を入力した。' },
      { text: '船のエンジンが低く唸り、静かに推進力を増していく。' },
      { text: 'ナナは窓の外を見つめながら、小さく笑った。' },
      { text: 'エステバンはそんなナナを一度だけ横目で見て、再び前方へ視線を戻した。' },
      { text: 'かつて、この操縦室にはエステバン一人しかいなかった。' },
      { text: '今は、隣にナナがいる。' },
      { text: 'それだけのことだった。' },
      { text: 'けれど、その小さな違いが、これまでとは少し違う航路を二人に示していた。' },
      { text: '宇宙には、無数の残骸が漂っている。' },
      { text: '壊れた船。忘れられた道具。誰かが大切にしていた、小さな物。' },
      { text: 'その一つひとつに、かつて誰かが生きていた時間が残されている。' },
      { text: 'そして、まだ誰にも届いていない想いが、どこかに眠っている。' },
      { text: '二人のサルベージは、これからも続いていく。' },
    ], showEnd, { image: epilogueStill, label: 'EPILOGUE', title: '小さな光', fadeInMs: 2000, delayTextMs: 2000, fadeOut: true, fadeOutMs: 3000 });
  }

  function showEnd() {
    if (replayMode) return showReplayEnd();
    sequence = null;
    chapterFour().hidden = true;
    window.gameBgm?.setScene(null);
    root().hidden = false;
    root().innerHTML = `<div class="flow-end"><div><span class="flow-kicker">${t('EPILOGUE / 小さな光','EPILOGUE / A SMALL LIGHT','EPÍLOGO / UNA PEQUEÑA LUZ','EPÍLOGO / PEQUENA LUZ','EPILOGUE / 微小的光芒','EPILOGUE / 작은 빛')}</span><h1>${t('回収屋エステバン','Salvager Esteban','Esteban el Recuperador','Esteban, o Recuperador','回收屋艾斯特班','회수꾼 에스테반')}</h1><p>${t('誰かが大切にしていた、小さな物。<br>二人のサルベージは、これからも続いていく。','Small things someone once held dear.<br>Together, their salvage goes on.','Pequeñas cosas que alguien atesoró.<br>Juntos, su recuperación continúa.','Pequenas coisas que alguém guardou com carinho.<br>Juntos, o trabalho dos dois continua.','曾被某個人深深珍惜的小小物品。<br>兩人的回收之旅，今後也將繼續下去。','누군가 소중히 여기던 작은 물건.<br>두 사람의 회수는 앞으로도 계속된다.')}</p><p class="flow-kicker">© 2026 Tovrinea Studio</p><button class="flow-action" id="flowRestart">${t('最初から','New Game','Nueva partida','Novo jogo','從頭開始','처음부터')}</button></div></div>`;
    saveProgress('end');
    document.getElementById('flowRestart').onclick = () => window.gameMenu?.openStartConfirm?.();
  }
  function showReplayEnd(){
    haltTyping(); sequence=null; chapterFour().hidden=true; root().hidden=false;
    window.gameBgm?.setScene(null);
    root().innerHTML=`<div class="flow-end"><div><span class="flow-kicker">CHAPTER REPLAY / COMPLETE</span><h1>${t('章の再プレイ完了','Chapter Replay Complete','Repetición completada','Repetição concluída','章節重玩完成','챕터 다시 플레이 완료')}</h1><p>${t('本編の進行状況は変更されていません。','Your main save progress has not been modified.','Tu partida principal no ha cambiado.','Seu progresso principal não foi alterado.','主線進度並未受到影響。','본편 진행 상황은 변경되지 않았습니다.')}</p><button class="flow-action" id="replayExit">${t('本編に戻る','Return to Main Save','Volver a la partida','Voltar ao jogo principal','返回主線存檔','본편으로 돌아가기')}</button></div></div>`;
    saveProgress('end');
    document.getElementById('replayExit').onclick=exitReplay;
  }
  function beginReplay(chapter){
    if (replayMode || !chapterOrder.includes(chapter) || !reachedChapters.has(chapter)) return false;
    return beginIsolatedChapter(chapter);
  }
  function beginIsolatedChapter(chapter){
    if(!chapterOrder.includes(chapter))return false;
    const scenes={prologue:'./opening-transport.png',chapter4:'./ch4-arrival.png',arcade:'./ch5-opening.png',freighter:'./ch6-arrival.png'};
    const data={version:1,mode:'story',scene:scenes[chapter],line:0,stage:chapter==='chapter4'?'prologue':chapter,stageData:{},chapter4:{},missionNotice:[],reached:[chapter],completed:[]};
    try { localStorage.setItem(replayKey,JSON.stringify(data));sessionStorage.setItem(replaySessionKey,chapter);location.reload();return true; }
    catch (_) { try {sessionStorage.removeItem(replaySessionKey);} catch (_) {} return false; }
  }
  function exitReplay(){
    if (!replayMode) return;
    try { sessionStorage.removeItem(replaySessionKey);localStorage.removeItem(replayKey); } catch (_) {}
    location.reload();
  }
  function beginFromStart(){
    try {localStorage.removeItem(saveKey);sessionStorage.removeItem(replaySessionKey);localStorage.removeItem(replayKey);location.reload();return true;}
    catch (_) {return false;}
  }
  function menuSaveData(){
    const main=readSave(saveKey);
    const chapter=main?.mode==='chapter4'?'chapter4':main?.stage || 'prologue';
    const rank=Math.max(0,chapterOrder.indexOf(chapter));
    const reached=new Set(main?.reached || chapterOrder.slice(0,rank+1));
    reached.add('prologue');
    const completed=new Set(main?.completed || []);
    if(main?.chapter4?.finished)completed.add('chapter4');
    return {hasSave:!!main,chapter,chapterName:window.chapterDisplay.name(chapter)||window.chapterDisplay.name('prologue'),savedAt:main?.savedAt || null,reached:[...reached],completed:[...completed],healthy:saveHealthy,replay:replayMode,replayChapter};
  }
  function openStageJump() {
    detail('開発用：安全な章別テスト', '本編の保存データには触れず、選んだ章を独立した初期状態から確認します。再プレイ終了後は本編へ戻ります。', [
      { label: '戻る', run: closeDetail },
      { label: `${window.chapterDisplay.japanese('prologue')}：最初から音響テスト`, run: () => confirmIsolatedChapter('prologue') },
      { label: `${window.chapterDisplay.japanese('chapter4')}：最初から音響テスト`, run: () => confirmIsolatedChapter('chapter4') },
      { label: `${window.chapterDisplay.japanese('arcade')}：探索・修理・ヒーロー映像テスト`, run: () => confirmIsolatedChapter('arcade') },
      { label: `${window.chapterDisplay.japanese('freighter')}：探索からエピローグまでテスト`, run: () => confirmIsolatedChapter('freighter') },
      ...(replayMode && replayChapter==='freighter'?[{ label: `${window.chapterDisplay.japanese('freighter')}・安全制御を再テスト（再プレイ限定）`, run: confirmCargoSafetyRetest }]:[]),
    ]);
  }
  function confirmIsolatedChapter(chapter){
    detail('開発用：章別テストを開始', 'この章の新しいテスト記録を開始します。本編のセーブ・回収品・設定は保持されます。現在の再プレイ内容は破棄されます。', [
      {label:'キャンセル',run:openStageJump},
      {label:'本編を保護してテスト開始',primary:true,run:()=>{
        if(!beginIsolatedChapter(chapter))detail('テストを開始できませんでした','保存領域の設定を確認してください。',[{label:'戻る',run:openStageJump}]);
      }},
    ]);
  }
  function confirmCargoSafetyRetest() {
    detail(`開発用：${window.chapterDisplay.japanese('freighter')}の安全制御を再テスト`, '貨物伝票・固定ベルト・安全制御・旧保管表示の調査状態だけを未クリアに戻します。回収品、認証カード、手紙、各章の物語は残ります。続けますか？', [
      {label:'戻る',run:openStageJump},
      {label:'安全制御だけ初期化する',primary:true,run:()=>{
        const state=st('freighter');
        for(const key of ['cargoSupport','cargoLatch','cargoShifted','cargoStorageRead','cargoHintLevel']) delete state[key];
        for(const key of ['log','straps','safety-panel','cargo-safety-complete','cargo-storage']) state.seen.delete(key);
        renderStage('freighter'); // 既存の持ち物・回収品・手紙フラグは保持して自動セーブ
      }},
    ]);
  }
  window.storyGame = { start: restoreGame, enterChapterFour, afterChapterFour, openStageJump, saveProgress,
    menuSaveData, beginReplay, exitReplay, beginFromStart, readSettings, updateSettings,
    reset: () => window.gameMenu?.openStartConfirm?.() };
})();
