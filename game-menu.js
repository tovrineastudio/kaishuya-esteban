/* Common player menu. Kept independent from story and exploration markup. */
(() => {
  'use strict';
  const game = () => window.storyGame;
  const t = (ja, en, es, pt, zh, ko) => (window.gameI18n?.t ? window.gameI18n.t(ja, en, es, pt, zh, ko) : ja);
  const lang = () => window.gameI18n?.getLang?.() || 'ja';
  const chapters = () => Object.keys(window.chapterDisplay.entries).map(id => [id, window.chapterDisplay.name(id)]);
  const style = document.createElement('style');
  style.textContent = `
    #gameMenuOpen{position:fixed;z-index:20010;top:max(12px,env(safe-area-inset-top));right:calc(max(12px,env(safe-area-inset-right)) + var(--fs-menu-offset,0px));padding:10px 17px;background:rgba(11,29,42,.9);color:#e7f5ff;border:1px solid #658da5;border-radius:8px;font:600 13px/1.4 system-ui,sans-serif;cursor:pointer;box-shadow:0 3px 16px #0008}
    body.title-screen-active #gameMenuOpen{display:none!important}
    .flow-head,.top{padding-inline-end:clamp(94px,11vw,124px)!important}
    #gameMenuShade{position:fixed;inset:0;z-index:20011;background:rgba(3,10,19,.86);display:grid;place-items:center;padding:18px;color:#e8f5ff;font:15px/1.65 system-ui,sans-serif}
    #gameMenuShade[hidden]{display:none}
    .gm-panel{position:relative;width:min(100%,530px);max-height:min(90vh,850px);overflow:auto;overscroll-behavior:contain;background:linear-gradient(145deg,#162e41,#0b1828);border:1px solid #6790a7;border-radius:13px;padding:24px;box-shadow:0 20px 80px #000b}
    .gm-panel h2{font-size:22px;margin:0 40px 10px 0;color:#f2fbff}.gm-panel p{margin:8px 0 17px;color:#b7d1e1}.gm-close{position:absolute;top:15px;right:16px}
    .gm-actions{display:grid;gap:9px}.gm-lang-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.gm-lang-row button{text-align:center!important;padding:8px 4px!important;font-size:12px!important;white-space:nowrap!important}.gm-panel button,.gm-panel select{min-height:42px;border:1px solid #6f91a6;border-radius:7px;background:#1b364c;color:#effaff;padding:8px 14px;font:inherit;cursor:pointer;text-align:left}
    .gm-panel button:hover,.gm-panel button:focus-visible{background:#315873;outline:2px solid #8fd3f2;outline-offset:1px}.gm-panel button:disabled{opacity:.38;cursor:not-allowed}.gm-panel .gm-primary{background:#28627b;border-color:#8bcee5}.gm-panel .gm-danger{background:#583137;border-color:#c98b8b}.gm-panel .gm-back{margin:0 0 12px}
    .gm-panel .gm-meta{color:#92bacb;font-size:13px}.gm-line{border-bottom:1px solid #365569;padding:8px 0}.gm-row{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:8px 0}.gm-row input[type=range]{width:47%}.gm-row select{max-width:56%;min-width:115px}.gm-row input[type=checkbox]{width:20px;height:20px}
    .gm-warning{border:1px solid #a57872;background:#422831;padding:12px;border-radius:6px;color:#ffdddd!important}.gm-note{font-size:12px;color:#9bb9cc!important}.gm-toast{position:fixed;z-index:20020;bottom:20px;left:50%;transform:translateX(-50%);background:#502e35;color:#fff;padding:12px 20px;border:1px solid #cc9ba1;border-radius:7px}
    body.gm-scan-disabled #nanaScanner,body.gm-scan-disabled #flowScanToggle{display:none!important}
    body.gm-help-disabled .explore-note,body.gm-help-disabled .flow-camera-toolbar>span{display:none!important}
    body.gm-reduce-motion *,body.gm-reduce-motion *::before,body.gm-reduce-motion *::after{animation-duration:.01ms!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
    @media(min-width:700px), (pointer:fine){
      #gameMenuOpen{font-size:1.05vw;padding:.7vw 1.2vw;min-width:7.4vw;min-height:3vw;top:max(.7vw,env(safe-area-inset-top));right:max(.7vw,env(safe-area-inset-right))}
      .flow-head,.top{padding-inline-end:10vw!important}
      #gameMenuShade{font-size:1vw;padding:1vw}
      .gm-panel{width:min(92vw,47vw);max-height:90dvh;padding:1.6vw;border-radius:.8vw}
      .gm-panel h2{font-size:1.55vw;margin-right:3vw}.gm-panel .gm-meta{font-size:.9vw}
      .gm-panel button,.gm-panel select{min-height:2.8vw;padding:.55vw .9vw}
      .gm-actions{gap:.6vw}.gm-row{gap:.8vw;padding:.5vw 0}
    }
    @media(max-width:650px) and (pointer:coarse){#gameMenuOpen{top:max(6px,env(safe-area-inset-top));right:max(6px,env(safe-area-inset-right));padding:8px 12px;min-width:44px;min-height:44px}.gm-open-label{display:none}.flow-head,.top{padding-inline-end:58px!important}.gm-panel{padding:clamp(12px,3vw,18px)}.gm-panel h2{font-size:19px}}
    @media(max-width:480px){.gm-lang-row{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media(max-height:520px){#gameMenuShade{padding:8px}.gm-panel{max-height:calc(100dvh - 16px)}}
  `;
  document.head.append(style);
  const open = document.createElement('button');
  open.id = 'gameMenuOpen'; open.type = 'button'; open.innerHTML = `<span aria-hidden="true">☰</span> <span class="gm-open-label">${t('メニュー','Menu','Menú','Menu','選單','메뉴')}</span>`; open.setAttribute('aria-label',t('メニュー','Menu','Menú','Menu','選單','메뉴'));
  open.setAttribute('aria-haspopup','dialog');
  const shade = document.createElement('div');
  shade.id='gameMenuShade'; shade.hidden=true;
  shade.innerHTML=`<section class="gm-panel" role="dialog" aria-modal="true" aria-label="${t('ゲームメニュー','Game Menu','Menú del juego','Menu do jogo','遊戲選單','게임 메뉴')}"><button class="gm-close" type="button" aria-label="${t('閉じる','Close','Cerrar','Fechar','關閉','닫기')}">×</button><div id="gameMenuBody"></div></section>`;
  document.body.append(open,shade);
  const body = shade.querySelector('#gameMenuBody');
  const close = () => { shade.hidden=true; open.focus(); };
  const escape = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const button = (label,action,disabled=false,klass='') => `<button type="button" data-action="${action}" ${disabled?'disabled':''} class="${klass}">${escape(label)}</button>`;
  const data = () => game().menuSaveData();
  function show(html){body.innerHTML=html;shade.hidden=false;shade.querySelector('.gm-close').onclick=close;body.querySelector('button:not(:disabled)')?.focus();}
  let fsState = { isFullscreen: false, supported: true, standalone: false, hideFullscreenUi: false };
  let pwaState = { isPwa: false, updateReady: false, offlineReady: false, isOnline: true };
  function syncFsOffset(offset) {
    document.documentElement.style.setProperty('--fs-menu-offset', Math.max(0, Number(offset) || 0) + 'px');
  }
  function requestToggleFullscreen() {
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'orbital-toggle-fullscreen' }, location.origin);
      return;
    }
    const doc = document;
    const active = doc.fullscreenElement || doc.webkitFullscreenElement;
    if (active) {
      (doc.exitFullscreen || doc.webkitExitFullscreen)?.call(doc)?.catch?.(() => {});
    } else {
      const el = doc.documentElement;
      (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)?.catch?.(() => {});
    }
  }
  function requestApplyUpdate() {
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'orbital-apply-update' }, location.origin);
    }
  }
  function switchLanguage(nextLang) {
    if (!window.gameI18n) return;
    if (window.gameI18n.getLang() === nextLang) return;
    try {
      // Preserve current scene/stage state cleanly before reloading in the new language
      if (!document.body.classList.contains('title-screen-active')) {
        game().saveProgress?.();
      }
    } catch (_) {}
    game().updateSettings?.({ lang: nextLang });
    window.gameI18n.setLang(nextLang, { reload: true });
  }
  window.addEventListener('message', e => {
    if (e.source !== window.parent || e.origin !== location.origin) return;
    if (e.data?.type === 'orbital-fs-state') {
      fsState = {
        isFullscreen: !!e.data.isFullscreen,
        supported: e.data.supported !== false,
        standalone: !!e.data.standalone,
        hideFullscreenUi: !!e.data.hideFullscreenUi,
      };
      syncFsOffset(e.data.menuOffset);
      if (!shade.hidden && body.querySelector('button[data-action="toggleFullscreen"]')) {
        const fsMenuBtn = body.querySelector('button[data-action="toggleFullscreen"]');
        if (fsMenuBtn) {
          if (fsState.hideFullscreenUi) fsMenuBtn.remove();
          else fsMenuBtn.textContent = fsState.isFullscreen
            ? t('全画面を解除（EXIT FULLSCREEN）', 'Exit Fullscreen', 'Salir de pantalla completa', 'Sair da tela cheia', '結束全螢幕（EXIT FULLSCREEN）', '전체 화면 해제 (EXIT FULLSCREEN)')
            : t('全画面表示（FULLSCREEN）', 'Fullscreen', 'Pantalla completa', 'Tela cheia', '全螢幕顯示（FULLSCREEN）', '전체 화면 (FULLSCREEN)');
        }
      }
    }
    if (e.data?.type === 'orbital-pwa-state') {
      pwaState = {
        isPwa: !!e.data.isPwa,
        updateReady: !!e.data.updateReady,
        offlineReady: !!e.data.offlineReady,
        isOnline: e.data.isOnline !== false,
      };
    }
  });
  if (window.parent !== window) {
    try {
      window.parent.postMessage({ type: 'orbital-request-fs-sync' }, location.origin);
      window.parent.postMessage({ type: 'orbital-request-pwa-sync' }, location.origin);
    } catch (_) {}
  }
  function main(){
    const d=data();
    const cur=lang();
    const fsLabel=fsState.isFullscreen
      ? t('全画面を解除（EXIT FULLSCREEN）','Exit Fullscreen','Salir de pantalla completa','Sair da tela cheia','結束全螢幕（EXIT FULLSCREEN）','전체 화면 해제 (EXIT FULLSCREEN)')
      : t('全画面表示（FULLSCREEN）','Fullscreen','Pantalla completa','Tela cheia','全螢幕顯示（FULLSCREEN）','전체 화면 (FULLSCREEN)');
    const langButtons = `<div class="gm-lang-row" role="group" aria-label="Language / Idioma / 語言 / 언어">
      ${button('日本語','lang:ja',false,cur==='ja'?'gm-primary':'')}
      ${button('English','lang:en',false,cur==='en'?'gm-primary':'')}
      ${button('Español','lang:es',false,cur==='es'?'gm-primary':'')}
      ${button('PT-BR','lang:pt-BR',false,cur==='pt-BR'?'gm-primary':'')}
      ${button('繁體中文','lang:zh-TW',false,cur==='zh-TW'?'gm-primary':'')}
      ${button('한국어','lang:ko-KR',false,cur==='ko-KR'?'gm-primary':'')}
    </div>`;
    show(`<h2>${t('回収屋エステバン','Salvager Esteban','Esteban el Recuperador','Esteban, o Recuperador','回收屋艾斯特班','회수꾼 에스테반')}</h2><p class="gm-meta" style="margin:-6px 0 12px">© 2026 Tovrinea Studio</p>${d.replay?`<p class="gm-note">${t('章の再プレイ中です。本編の記録は保護されています。','Chapter Replay active. Main progress is safely preserved.','Rejugando capítulo. Tu partida principal está a salvo.','Rejogando capítulo. Seu progresso principal está protegido.','正在重玩章節，本篇進度已妥善保護。','장 다시 플레이 중입니다. 본편 기록은 안전하게 보호됩니다.')}</p>`:''}${pwaState.updateReady?`<p class="gm-note">${t('新しいバージョンが利用可能です（セーブデータは保持されます）。','A new version is ready (save data will be preserved).','Hay una nueva versión disponible (se conserva tu partida).','Nova versão disponível (seu progresso será mantido).','有新版本可供更新（將保留存檔資料）。','새 버전을 사용할 수 있습니다 (저장 데이터는 유지됩니다).')}</p>`:''}<div class="gm-actions">
      ${button(t('ゲームに戻る','Resume','Reanudar','Retomar','回到遊戲','게임으로 돌아가기'),'close')}${!fsState.hideFullscreenUi?button(fsLabel,'toggleFullscreen'):''}${pwaState.updateReady?button(t('新しいバージョンを適用（更新）','Apply Update','Aplicar actualización','Aplicar atualização','套用新版本（更新）','새 버전 적용 (업데이트)'),'confirmUpdate',false,'gm-primary'):''}${langButtons}${button(t('続きから','Continue','Continuar','Continuar','繼續遊戲','이어하기'),'continue',!d.hasSave || d.replay)}${button(t('最初から','New Game','Nueva partida','Novo jogo','從頭開始','처음부터'),'new')}
      ${button(t('章を選ぶ','Chapters','Capítulos','Capítulos','選擇章節','장 선택'),'chapters',!d.hasSave || d.replay)}${button(t('セーブデータの確認','Save Data','Datos guardados','Dados salvos','確認存檔資料','저장 데이터 확인'),'save')}${button(t('設定','Settings','Ajustes','Configurações','設定','설정'),'settings')}
      ${d.replay?button(t('再プレイを終了して本編へ','Exit Replay & Return','Salir y volver a la partida','Sair e voltar ao jogo','結束重玩並返回本篇','다시 플레이 종료 후 본편으로'),'exitReplay',false,'gm-primary'):''}
    </div>`);
  }
  function confirmUpdate(){show(`<h2>${t('最新版へ更新','Apply Update','Actualizar','Atualizar','更新至最新版本','최신 버전으로 업데이트')}</h2><p>${t('新しいバージョンのゲームデータを適用して再読み込みします。現在のセーブデータと設定はそのまま保持されます。','Reload to apply the latest version. Your save data and settings will remain intact.','Se recargará para aplicar la última versión. Tu partida y ajustes se conservarán.','O jogo será recarregado para aplicar a nova versão. Seus dados salvos e configurações serão mantidos.','將重新載入以套用最新版本的遊戲資料。目前的存檔資料與設定都會完整保留。','새 버전의 게임 데이터를 적용하고 다시 불러옵니다. 현재 저장 데이터와 설정은 그대로 유지됩니다.')}</p><div class="gm-actions">${button(t('キャンセル','Cancel','Cancelar','Cancelar','取消','취소'),'main')}${button(t('今すぐ更新する','Update Now','Actualizar ahora','Atualizar agora','立即更新','지금 업데이트'),'doApplyUpdate',false,'gm-primary')}</div>`);}
  function confirmNew(){show(`<h2>${t('最初から','New Game','Nueva partida','Novo jogo','從頭開始','처음부터')}</h2><p>${t('ゲームを最初からやり直しますか？','Start over from the beginning?','¿Empezar desde el principio?','Começar o jogo do início?','確定要從頭開始遊戲嗎？','게임을 처음부터 다시 시작할까요?')}</p><p class="gm-warning">${t('現在の進行状況は失われます。この操作は取り消せません。','Current progress will be erased. This cannot be undone.','Se perderá el progreso actual. Esta acción no se puede deshacer.','O progresso atual será apagado. Esta ação não pode ser desfeita.','目前的遊戲進度將會遺失，此操作無法復原。','현재 진행 상황은 사라집니다. 이 작업은 되돌릴 수 없습니다.')}</p><div class="gm-actions">${button(t('キャンセル','Cancel','Cancelar','Cancelar','取消','취소'),'main')}${button(t('最初からやり直す','Erase & Start Over','Borrar y empezar','Apagar e recomeçar','清除進度並從頭開始','진행 초기화 후 처음부터'),'doNew',false,'gm-danger')}</div>`);}
  function confirmReplayExit(){show(`<h2>${t('再プレイを終了','Exit Replay','Salir de repetición','Sair da repetição','結束章節重玩','다시 플레이 종료')}</h2><p>${t('再プレイ中の進行状況は破棄され、本編の保存地点に戻ります。','Replay progress will be discarded and you will return to your main save.','Se descartará el progreso de la repetición y volverás a tu partida principal.','O progresso da repetição será descartado e você voltará ao seu jogo principal.','重玩中的進度將會捨棄，並返回本篇的存檔進度。','다시 플레이 중인 진행 상황은 폐기되고 본편의 저장 위치로 돌아갑니다.')}</p><div class="gm-actions">${button(t('キャンセル','Cancel','Cancelar','Cancelar','取消','취소'),'main')}${button(t('本編に戻る','Return to Main Save','Volver a la partida','Voltar ao jogo principal','返回本篇','본편으로 돌아가기'),'doExitReplay',false,'gm-primary')}</div>`);}
  function buildSaveBackupJson(){
    let save=null,settings=null;
    try{save=JSON.parse(localStorage.getItem('orbital-salvage-save-v1')||'null');}catch(_){}
    try{settings=JSON.parse(localStorage.getItem('orbital-salvage-settings-v1')||'null');}catch(_){}
    return JSON.stringify({app:'回収屋エステバン',formatVersion:1,exportedAt:new Date().toISOString(),save,settings},null,2);
  }
  function restoreSaveBackupJson(rawText){
    let parsed;
    try{parsed=JSON.parse(String(rawText||'').trim());}catch(_){return {ok:false,error:t('JSON形式が正しくありません。','Invalid JSON format.','Formato JSON no válido.','Formato JSON inválido.','JSON 格式不正確。','올바른 JSON 형식이 아닙니다.')};}
    if(!parsed||typeof parsed!=='object')return {ok:false,error:t('セーブデータの形式が不正です。','Invalid save data format.','Formato de partida no válido.','Formato de dados salvos inválido.','存檔資料格式不正確。','저장 데이터 형식이 올바르지 않습니다.')};
    const isWrapped=parsed.app==='回収屋エステバン'||parsed.app==='ORBITAL SALVAGE'||parsed.app==='Salvager Esteban'||parsed.app==='Esteban el Recuperador'||parsed.app==='Esteban, o Recuperador'||parsed.app==='回收屋艾斯特班'||parsed.app==='회수꾼 에스테반';
    const saveObj=isWrapped?parsed.save:parsed;
    const settingsObj=isWrapped?parsed.settings:null;
    if(saveObj!==null&&saveObj!==undefined){
      if(typeof saveObj!=='object'||saveObj.version!==1)return {ok:false,error:t('対応していないセーブデータ形式です。','Unsupported save data version.','Versión de partida no compatible.','Versão de dados salvos não compatível.','不支援此存檔資料版本。','지원하지 않는 저장 데이터 형식입니다.')};
    }
    try{
      if(saveObj)localStorage.setItem('orbital-salvage-save-v1',JSON.stringify(saveObj));
      if(settingsObj&&typeof settingsObj==='object')localStorage.setItem('orbital-salvage-settings-v1',JSON.stringify(settingsObj));
      sessionStorage.removeItem('orbital-salvage-replay-active');
      localStorage.removeItem('orbital-salvage-replay-v1');
      return {ok:true};
    }catch(_){return {ok:false,error:t('保存領域への書き込みに失敗しました。','Could not write to browser storage.','No se pudo escribir en el almacenamiento.','Não foi possível gravar no armazenamento do navegador.','無法寫入瀏覽器儲存空間。','브라우저 저장 공간에 기록하지 못했습니다.')};}
  }
  function saveBackupView(){
    const jsonText=buildSaveBackupJson();
    show(`<h2>${t('セーブの引き継ぎ・バックアップ','Save Transfer & Backup','Respaldo y transferencia','Backup e transferência','存檔轉移與備份','저장 데이터 이전 · 백업')}</h2><p class="gm-note">${t('ブラウザ版とホーム画面アプリ版（iOS Safari 等）の間で進行状況を引き継ぐ場合や、端末移行時のバックアップに使えます。','Use this to transfer progress between Browser and Home Screen App (e.g., iOS Safari), or to back up across devices.','Úsalo para pasar tu progreso entre navegador y app instalada, o como copia de seguridad.','Use isto para transferir seu progresso entre o navegador e o app instalado, ou como backup entre aparelhos.','可用於在瀏覽器版與主畫面應用程式版（如 iOS Safari）之間轉移進度，或跨裝置備份存檔。','브라우저 버전과 홈 화면 앱 버전(iOS Safari 등) 간에 진행 상황을 옮기거나 기기 변경 시 백업하는 데 사용할 수 있습니다.')}</p><textarea id="gmSaveCode" rows="5" style="width:100%;background:#091722;color:#dceef5;border:1px solid #598299;border-radius:6px;padding:8px;font:12px/1.5 ui-monospace,Consolas,monospace;resize:vertical">${escape(jsonText)}</textarea><div class="gm-actions" style="margin-top:10px">${button(t('バックアップをコピー','Copy Backup','Copiar respaldo','Copiar backup','複製備份資料','백업 데이터 복사'),'copyBackup',false,'gm-primary')}${button(t('JSONファイルとして保存','Download JSON','Descargar JSON','Baixar JSON','下載為 JSON 檔案','JSON 파일로 저장'),'downloadBackup')}${button(t('貼り付けたデータを読み込む','Import Pasted Data','Importar datos pegados','Importar dados colados','匯入貼上的資料','붙여넣은 데이터 불러오기'),'importBackup')}${button(t('戻る','Back','Volver','Voltar','返回','돌아가기'),'save')}</div>`);
  }
  function saveInfo(){
    const d=data();
    const cur=lang();
    const locale = cur === 'ko-KR' ? 'ko-KR' : cur === 'zh-TW' ? 'zh-TW' : cur === 'pt-BR' ? 'pt-BR' : cur === 'es' ? 'es-ES' : cur === 'en' ? 'en-US' : 'ja-JP';
    const fmt=d.savedAt?new Date(d.savedAt).toLocaleString(locale):t('旧形式のため記録なし','No timestamp (legacy save)','Sin fecha (formato antiguo)','Sem data (formato antigo)','舊格式無時間紀錄','구버전 형식으로 기록 없음');
    const sep = (cur === 'ja' || cur === 'zh-TW') ? '、' : ', ';
    const names=keys=>chapters().filter(([id])=>keys.includes(id)).map(([,label])=>label).join(sep)||t('なし','None','Ninguno','Nenhum','無','없음');
    show(`<h2>${t('セーブデータ','Save Data','Datos guardados','Dados salvos','存檔資料','저장 데이터')}</h2><div class="gm-line">${t('現在の章：','Current Chapter: ','Capítulo actual: ','Capítulo atual: ','目前章節：','현재 장: ')}${escape(d.chapterName)}</div><div class="gm-line">${t('最終保存：','Last Saved: ','Último guardado: ','Último salvamento: ','最後存檔：','마지막 저장: ')}${escape(fmt)}</div><div class="gm-line">${t('到達済み：','Reached: ','Alcanzados: ','Alcançados: ','已抵達：','도달함: ')}${escape(names(d.reached))}</div><div class="gm-line">${t('クリア済み：','Completed: ','Completados: ','Concluídos: ','已通關：','완료함: ')}${escape(names(d.completed))}</div><div class="gm-line">${t('自動セーブ：','Autosave: ','Autoguardado: ','Salvamento automático: ','自動存檔：','자동 저장: ')}${d.healthy?t('有効','Active','Activo','Ativo','啟用','활성'):t('保存に失敗しました','Write failed','Error al guardar','Erro ao salvar','儲存失敗','저장에 실패했습니다')}</div>${d.replay?`<p class="gm-note">${t('再プレイ中。上記は保護された本編の記録です。','Replay active. Main save above is untouched.','Repetición activa. La partida principal no cambia.','Repetição ativa. O jogo principal acima permanece intacto.','目前為章節重玩模式，上方為已受保護的本篇紀錄。','다시 플레이 중입니다. 위 내용은 보호된 본편 기록입니다.')}</p>`:''}<div class="gm-actions">${button(t('戻る','Back','Volver','Voltar','返回','돌아가기'),'main')}${button(t('セーブの引き継ぎ・バックアップ','Backup / Transfer Save','Respaldo / Transferencia','Backup / Transferência','存檔轉移與備份','저장 데이터 이전 · 백업'),'saveBackup')}${button(t('進行データを削除して最初から','Erase Progress & Start Over','Borrar progreso y reiniciar','Apagar progresso e recomeçar','刪除進度並從頭開始','진행 데이터 삭제 후 처음부터'),'new',!d.hasSave,'gm-danger')}</div>`);
  }
  function chaptersView(){
    const d=data();
    show(`<h2>${t('章を選ぶ','Chapters','Capítulos','Capítulos','選擇章節','장 선택')}</h2><p>${t('到達済みの章を選んで、もう一度遊べます。遊び終えたら本編の保存地点へ戻れます。','Replay any chapter you have reached. You can return to your main save afterward.','Rejuega cualquier capítulo alcanzado. Al terminar volverás a tu partida principal.','Jogue novamente qualquer capítulo alcançado. Depois você pode voltar ao seu jogo principal.','可選擇已抵達的章節再次遊玩。結束後會回到本篇的存檔地點。','도달한 장을 선택해 다시 플레이할 수 있습니다. 끝나면 본편의 저장 위치로 돌아갑니다.')}</p><div class="gm-actions">${chapters().map(([id,name])=>button(`${name}${d.reached.includes(id)?t('　↻ 選んで遊ぶ','  ↻ Replay','  ↻ Rejugar','  ↻ Rejogar','　↻ 選擇重玩','  ↻ 다시 플레이'):t('　🔒 未到達','  🔒 Locked','  🔒 Bloqueado','  🔒 Bloqueado','　🔒 尚未抵達','  🔒 미도달')}`,`replay:${id}`,!d.reached.includes(id))).join('')}${button(t('戻る','Back','Volver','Voltar','返回','돌아가기'),'main')}</div><p class="gm-note">${t('選んだ章は独立した状態で始まります。本編の所持品・進行状況・セーブデータは変更されません。','Replayed chapters run independently. Main inventory, progress, and saves remain untouched.','Los capítulos rejugados son independientes y no alteran tu partida principal.','Os capítulos rejogados são independentes e não alteram seu inventário nem seu jogo principal.','所選章節將以獨立狀態開始，不會影響本篇的持有物品、進度與存檔資料。','선택한 장은 독립된 상태로 시작됩니다. 본편의 소지품, 진행 상황, 저장 데이터는 변경되지 않습니다.')}</p>`);
  }
  function confirmReplay(id){
    if(!data().reached.includes(id))return;
    const name=chapters().find(([k])=>k===id)?.[1];
    show(`<h2>${escape(name)}</h2><p>${t('この章を最初から再プレイしますか？　本編のセーブデータは変更されません。','Replay this chapter from the start? Your main save will not be modified.','¿Rejugar este capítulo desde el inicio? Tu partida principal no cambiará.','Rejogar este capítulo do início? Seu jogo principal não será alterado.','確定要從頭重玩這個章節嗎？本篇的存檔資料不會被更改。','이 장을 처음부터 다시 플레이할까요? 본편의 저장 데이터는 변경되지 않습니다.')}</p><div class="gm-actions">${button(t('キャンセル','Cancel','Cancelar','Cancelar','取消','취소'),'chapters')}${button(t('この章を最初から再プレイ','Start Chapter Replay','Iniciar capítulo','Iniciar capítulo','從頭重玩本章節','이 장 처음부터 다시 플레이'),`doReplay:${id}`,false,'gm-primary')}</div>`);
  }
  function settingRow(label,key,type,values){
    const s=game().readSettings(),v=key==='lang'?(window.gameI18n?.getLang?.()||'ja'):s[key];
    if(type==='check')return `<label class="gm-row"><span>${escape(label)}</span><input type="checkbox" data-setting="${key}" ${v?'checked':''}></label>`;
    if(type==='range')return `<label class="gm-row"><span>${escape(label)} <output>${v}%</output></span><input type="range" min="0" max="100" step="5" data-setting="${key}" value="${Number(v)}"></label>`;
    return `<label class="gm-row"><span>${escape(label)}</span><select data-setting="${key}">${values.map(([k,text])=>`<option value="${k}" ${String(v)===String(k)?'selected':''}>${escape(text)}</option>`).join('')}</select></label>`;
  }
  function settingsView(){
    show(`<h2>${t('設定','Settings','Ajustes','Configurações','設定','설정')}</h2><div class="gm-meta">${t('言語 / LANGUAGE','LANGUAGE','IDIOMA','IDIOMA','語言 / LANGUAGE','언어 / LANGUAGE')}</div>${settingRow(t('表示言語','Language','Idioma','Idioma','顯示語言','표시 언어'),'lang','select',[['ja','日本語'],['en','English'],['es','Español'],['pt-BR','Português (PT-BR)'],['zh-TW','繁體中文'],['ko-KR','한국어']])}<div class="gm-meta">${t('サウンド','Audio','Sonido','Áudio','音效','사운드')}</div>${settingRow(t('マスター音量','Master Volume','Volumen general','Volume geral','主音量','마스터 볼륨'),'master','range')}${settingRow(t('BGM音量','BGM Volume','Música (BGM)','Música (BGM)','背景音樂音量','BGM 볼륨'),'bgm','range')}${settingRow(t('効果音','Sound Effects','Efectos','Efeitos sonoros','音效音量','효과음'),'effects','range')}${settingRow(t('環境音','Ambient','Ambiente','Ambiente','環境音音量','환경음'),'ambient','range')}${settingRow(t('BGMミュート','Mute BGM','Silenciar música','Silenciar música','靜音背景音樂','BGM 음소거'),'bgmMute','check')}${settingRow(t('すべてミュート','Mute All','Silenciar todo','Silenciar tudo','全部靜音','전체 음소거'),'mute','check')}<p class="gm-note">${t('各章の専用BGMと控えめな船内環境音を再生します。','Plays chapter BGM and subtle shipboard ambient audio.','Reproduce la música de cada capítulo y el ambiente de la nave.','Reproduz a música de cada capítulo e o som ambiente da nave.','播放各章節專屬背景音樂與柔和的船艙環境音。','각 장의 전용 BGM과 잔잔한 선내 환경음을 재생합니다.')}</p><div class="gm-meta">${t('文字表示','Text','Texto','Texto','文字顯示','텍스트 표시')}</div>${settingRow(t('文字送り速度','Text Speed','Velocidad de texto','Velocidade do texto','文字顯示速度','텍스트 표시 속도'),'textSpeed','select',[[18,t('速い','Fast','Rápida','Rápida','快','빠르게')],[34,t('標準','Normal','Normal','Normal','標準','보통')],[65,t('ゆっくり','Slow','Lenta','Lenta','慢','느리게')]])}${settingRow(t('文字をすぐ表示','Instant Text','Texto instantáneo','Texto instantâneo','立即顯示全文','텍스트 즉시 표시'),'instantText','check')}${settingRow(t('会話送り','Advance Dialogue','Avance de diálogo','Avançar diálogo','對話推進方式','대화 넘기기'),'advance','select',[['click',t('クリック・タップ＋キーボード','Click / Tap + Keyboard','Clic / Toque + Teclado','Clique / Toque + Teclado','點擊／觸控＋鍵盤','클릭·탭 + 키보드')],['tap',t('クリック・タップ','Click / Tap Only','Solo clic / toque','Apenas clique / toque','僅限點擊／觸控','클릭·탭만')]])}<div class="gm-meta">${t('演出','Visual Effects','Efectos visuales','Efeitos visuais','視覺演出','연출')}</div>${settingRow(t('短縮演出','Short Transitions','Transiciones breves','Transições rápidas','縮短轉場演出','전환 연출 단축'),'shortEffects','check')}${settingRow(t('動きを減らす','Reduce Motion','Reducir movimiento','Reduzir movimento','減少動態效果','움직임 줄이기'),'reduceMotion','check')}<div class="gm-meta">${t('探索','Exploration','Exploración','Exploração','探索','탐색')}</div>${settingRow(t('スキャン表示','Scanner Button','Botón de escáner','Botão de scanner','顯示掃描按鈕','스캔 버튼 표시'),'scan','check')}${settingRow(t('操作説明の表示','Show Controls Help','Mostrar controles','Mostrar controles','顯示操作說明','조작 안내 표시'),'help','check')}<p class="gm-note">${t('ズーム：ホイール／ピンチで拡大、ドラッグで移動。「表示リセット」で元に戻せます。','Zoom with scroll wheel or pinch; drag to pan. Use "Reset View" to restore.','Zoom: rueda o pellizco; arrastra para moverte. Pulsa «Reiniciar» para volver.','Zoom: roda do mouse ou pinça; arraste para mover. Use "Redefinir" para voltar.','縮放：滾輪／雙指捏合放大，拖曳可移動畫面。點擊「重設畫面」即可復原。','확대: 휠/핀치로 확대, 드래그로 이동. "화면 초기화"로 원래대로 되돌릴 수 있습니다.')}</p><div class="gm-actions">${button(t('戻る','Back','Volver','Voltar','返回','돌아가기'),'main')}</div>`);
    body.querySelectorAll('[data-setting]').forEach(el=>el.addEventListener('change',()=>{
      const key=el.dataset.setting;
      if(key==='lang'){switchLanguage(el.value);return;}
      const value=el.type==='checkbox'?el.checked:el.type==='range'||key==='textSpeed'?Number(el.value):el.value;
      if(!game().updateSettings({[key]:value}))return toast(t('設定を保存できませんでした。','Could not save settings.','No se pudieron guardar los ajustes.','Não foi possível salvar as configurações.','無法儲存設定。','설정을 저장할 수 없습니다.'));
      applySettings();
      if(el.type==='range')el.closest('label').querySelector('output').textContent=el.value+'%';
    }));
  }
  function applySettings(){const s=game().readSettings();document.body.classList.toggle('gm-scan-disabled',!s.scan);document.body.classList.toggle('gm-help-disabled',!s.help);document.body.classList.toggle('gm-reduce-motion',!!s.reduceMotion);window.gameBgm?.sync();window.gameSfx?.sync();}
  let toastTimer;
  function toast(message){let el=document.querySelector('.gm-toast');if(!el){el=document.createElement('div');el.className='gm-toast';el.setAttribute('role','alert');document.body.append(el);}el.textContent=message;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.remove(),4800);}
  body.addEventListener('click',e=>{
    const name=e.target.closest('button[data-action]')?.dataset.action;
    if(!name)return;
    if(name.startsWith('lang:'))return switchLanguage(name.split(':')[1]);
    if(name.startsWith('replay:'))return confirmReplay(name.split(':')[1]);
    if(name.startsWith('doReplay:')){if(!game().beginReplay(name.split(':')[1]))toast(t('再プレイを開始できませんでした。','Could not start chapter replay.','No se pudo iniciar la repetición.','Não foi possível iniciar a repetição.','無法開始章節重玩。','다시 플레이를 시작할 수 없습니다.'));return;}
    switch(name){case 'main':main();break;case 'close':close();break;case 'toggleFullscreen':requestToggleFullscreen();break;case 'confirmUpdate':confirmUpdate();break;case 'doApplyUpdate':requestApplyUpdate();break;case 'continue':location.reload();break;case 'new':confirmNew();break;
      case 'doNew':if(!game().beginFromStart())toast(t('初期化できませんでした。保存領域をご確認ください。','Could not reset save data. Check browser storage.','No se pudo reiniciar la partida. Revisa el almacenamiento.','Não foi possível reiniciar o jogo. Verifique o armazenamento.','無法初始化存檔，請確認瀏覽器儲存空間設定。','초기화할 수 없습니다. 브라우저 저장 공간 설정을 확인해 주세요.'));break;
      case 'chapters':chaptersView();break;case 'save':saveInfo();break;case 'saveBackup':saveBackupView();break;case 'settings':settingsView();break;
      case 'copyBackup':{
        const box=body.querySelector('#gmSaveCode');
        const text=box?box.value:buildSaveBackupJson();
        if(navigator.clipboard?.writeText){navigator.clipboard.writeText(text).then(()=>toast(t('バックアップデータをコピーしました。','Backup copied to clipboard.','Respaldo copiado al portapapeles.','Backup copiado para a área de transferência.','已複製備份資料至剪貼簿。','백업 데이터를 복사했습니다.')),()=>{box?.select();toast(t('テキストを選択しました。手動でコピーしてください。','Text selected. Copy it manually.','Texto seleccionado. Cópialo manualmente.','Texto selecionado. Copie manualmente.','已選取文字，請手動複製。','텍스트를 선택했습니다. 직접 복사해 주세요.'));});}
        else{box?.select();toast(t('テキストを選択しました。手動でコピーしてください。','Text selected. Copy it manually.','Texto seleccionado. Cópialo manualmente.','Texto selecionado. Copie manualmente.','已選取文字，請手動複製。','텍스트를 선택했습니다. 직접 복사해 주세요.'));}
        break;
      }
      case 'downloadBackup':{
        try{
          const blob=new Blob([buildSaveBackupJson()],{type:'application/json'});
          const url=URL.createObjectURL(blob);
          const a=document.createElement('a');a.href=url;a.download='orbital-salvage-save.json';
          document.body.append(a);a.click();a.remove();
          setTimeout(()=>URL.revokeObjectURL(url),1000);
          toast(t('バックアップファイルを保存しました。','Backup file downloaded.','Archivo de respaldo descargado.','Arquivo de backup baixado.','已下載備份檔案。','백업 파일을 저장했습니다.'));
        }catch(_){toast(t('ファイルの保存に失敗しました。コピー機能をお試しください。','Download failed. Try copying the backup text instead.','Error al descargar. Prueba copiar el texto.','Falha ao baixar. Tente copiar o texto de backup.','檔案下載失敗，請改用複製功能。','파일 저장에 실패했습니다. 복사 기능을 이용해 주세요.'));}
        break;
      }
      case 'importBackup':{
        const box=body.querySelector('#gmSaveCode');
        const res=restoreSaveBackupJson(box?.value);
        if(!res.ok){toast(res.error);break;}
        toast(t('セーブデータを復元しました。再読み込みします…','Save data restored. Reloading…','Partida restaurada. Recargando…','Dados restaurados. Recarregando…','已還原存檔資料，正在重新載入……','저장 데이터를 복원했습니다. 다시 불러옵니다…'));
        setTimeout(()=>location.reload(),600);
        break;
      }
      case 'exitReplay':confirmReplayExit();break;case 'doExitReplay':game().exitReplay();break;
    }
  });
  open.onclick=main;
  shade.addEventListener('click',e=>{if(e.target===shade)close();});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!shade.hidden){e.stopImmediatePropagation();e.preventDefault();close();}
    if(e.key==='Escape'&&shade.hidden){e.stopImmediatePropagation();main();}
  },true);
  window.gameMenu={open:main,openStartConfirm:confirmNew,saveError:()=>toast(t('自動セーブに失敗しました。保存領域をご確認ください。','Autosave failed. Please check browser storage.','Error de autoguardado. Revisa el almacenamiento.','Falha no salvamento automático. Verifique o armazenamento.','自動存檔失敗，請確認瀏覽器儲存空間設定。','자동 저장에 실패했습니다. 브라우저 저장 공간 설정을 확인해 주세요.'))};
  applySettings();
})();
