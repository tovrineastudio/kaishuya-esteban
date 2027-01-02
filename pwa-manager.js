/* ORBITAL SALVAGE PWA Manager
 * - Registers ./sw.js strictly within ./ scope with updateViaCache: 'none'
 * - Handles install prompt (beforeinstallprompt) + iOS / fallback install guidance modal
 * - Detects updates automatically and applies them ONLY at safe states (Title / End / user confirmation)
 * - Never clears localStorage save data or interrupts active gameplay
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.orbitalPwa = api.mount(root);
})(typeof window !== 'undefined' ? window : this, () => {
  'use strict';

  function detectPwaMode(win) {
    return !!(
      win.navigator?.standalone === true ||
      win.matchMedia?.('(display-mode: standalone)')?.matches ||
      win.matchMedia?.('(display-mode: fullscreen)')?.matches
    );
  }

  function detectIos(win) {
    const ua = win.navigator?.userAgent || '';
    const platform = win.navigator?.platform || '';
    const maxTouch = win.navigator?.maxTouchPoints || 0;
    return /iP(hone|od|ad)/.test(ua) || (platform === 'MacIntel' && maxTouch > 1);
  }

  function detectSmartphone(win) {
    const coarse = !!win.matchMedia?.('(pointer:coarse)')?.matches;
    const ua = win.navigator?.userAgent || '';
    const shortEdge = Math.min(
      win.screen?.width || win.innerWidth || 0,
      win.screen?.height || win.innerHeight || 0
    );
    if (/iPhone|iPod|Android.*Mobile|Windows Phone|Mobile Safari/i.test(ua)) return true;
    return coarse && shortEdge > 0 && shortEdge <= 650;
  }

  function mount(win) {
    const doc = win.document;
    const frame = doc.getElementById('game-frame');
    const updateBanner = doc.getElementById('pwa-update-banner');
    const updateTitleEl = doc.getElementById('pwa-update-title');
    const updateDescEl = doc.getElementById('pwa-update-desc');
    const updateApplyBtn = doc.getElementById('pwa-update-apply');
    const updateLaterBtn = doc.getElementById('pwa-update-later');
    const installModal = doc.getElementById('pwa-install-modal');
    const installModalTitle = doc.getElementById('pwa-install-title');
    const installModalBody = doc.getElementById('pwa-install-body');
    const installModalClose = doc.getElementById('pwa-install-close');
    const toast = doc.getElementById('fullscreen-toast');
    const toastText = doc.getElementById('fullscreen-toast-text');
    const t = (ja, en, es, pt, zh, ko) => (win.gameI18n?.t ? win.gameI18n.t(ja, en, es, pt, zh, ko) : ja);

    function applyPwaLang() {
      if (updateTitleEl) updateTitleEl.textContent = t('新しいバージョンが利用可能です', 'Update Available', 'Actualización disponible', 'Nova versão disponível', '有新版本可供更新', '새 버전을 사용할 수 있습니다');
      if (updateDescEl) updateDescEl.textContent = t('セーブデータを保持したまま最新版に更新できます。', 'Update to the latest version while keeping your save data intact.', 'Actualiza a la última versión conservando tu partida.', 'Atualize para a versão mais recente mantendo seu progresso salvo.', '可在保留存檔資料的情況下更新至最新版本。', '저장 데이터를 유지한 채 최신 버전으로 업데이트할 수 있습니다.');
      if (updateApplyBtn) updateApplyBtn.textContent = t('今すぐ更新', 'Update Now', 'Actualizar', 'Atualizar', '立即更新', '지금 업데이트');
      if (updateLaterBtn) updateLaterBtn.textContent = t('あとで', 'Later', 'Luego', 'Depois', '稍後再說', '나중에');
      if (installModalClose) installModalClose.textContent = t('閉じる', 'Close', 'Cerrar', 'Fechar', '關閉', '닫기');
      if (installModal && !installModal.hidden) openInstallGuide();
    }

    let deferredPrompt = null;
    let registration = null;
    let waitingWorker = null;
    let updateReady = false;
    let updateDismissed = false;
    let notifiedGameplayUpdate = false;
    let offlineReady = false;
    let cacheProgress = null;
    let isTitleScreen = true;
    let isSafeScreen = true;
    let reloading = false;
    let lastUpdateCheck = 0;
    let toastTimer = 0;

    function isPwa() {
      return detectPwaMode(win);
    }

    function showNotice(message, duration = 5500) {
      if (!toast || !toastText) return;
      toastText.textContent = message;
      toast.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = win.setTimeout(() => {
        toast.hidden = true;
      }, duration);
    }

    function getState() {
      const pwa = isPwa();
      const ios = detectIos(win);
      const smartphone = detectSmartphone(win);
      return {
        isPwa: pwa,
        isIos: ios,
        isSmartphone: smartphone,
        isSmartphonePwa: pwa && smartphone,
        canPromptInstall: !!deferredPrompt && !pwa,
        showInstallButton: !pwa,
        updateReady,
        offlineReady,
        cacheProgress,
        isOnline: win.navigator?.onLine !== false,
      };
    }

    function broadcastState() {
      const state = getState();
      doc.documentElement.toggleAttribute('data-pwa-mode', state.isPwa);
      doc.documentElement.toggleAttribute('data-smartphone-pwa', state.isSmartphonePwa);
      doc.documentElement.toggleAttribute('data-offline', !state.isOnline);
      try {
        frame?.contentWindow?.postMessage(
          { type: 'orbital-pwa-state', ...state },
          win.location.origin
        );
      } catch (_) {}
    }

    function renderUpdateBanner() {
      if (!updateBanner) return;
      // Show update banner only on safe screens (Title / Ending) unless dismissed
      updateBanner.hidden = !(updateReady && isSafeScreen && !updateDismissed);
    }

    function markUpdateReady(worker) {
      if (!worker) return;
      waitingWorker = worker;
      updateReady = true;
      updateDismissed = false;
      renderUpdateBanner();
      broadcastState();
      if (!isSafeScreen && !notifiedGameplayUpdate) {
        notifiedGameplayUpdate = true;
        showNotice(
          t(
            '新しいバージョンの準備ができました。プレイはそのまま続けられます（メニューまたはタイトル画面から更新できます）。',
            'A new version is ready. Keep playing—you can update anytime from the Menu or Title screen.',
            'Nueva versión lista. Sigue jugando: podrás actualizar desde el Menú o el Título.',
            'Nova versão pronta. Continue jogando — você pode atualizar pelo Menu ou pela tela inicial.',
            '新版本已準備就緒。您可繼續遊玩，並隨時從選單或標題畫面套用更新。',
            '새 버전이 준비되었습니다. 그대로 계속 플레이할 수 있으며 메뉴나 타이틀 화면에서 업데이트할 수 있습니다.'
          ),
          6500
        );
      }
    }

    function applyUpdate() {
      const target = waitingWorker || registration?.waiting;
      if (!target) {
        if (updateBanner) updateBanner.hidden = true;
        return false;
      }
      updateDismissed = true;
      if (updateBanner) updateBanner.hidden = true;
      showNotice(t('新しいバージョンを適用しています…', 'Applying update…', 'Aplicando actualización…', 'Aplicando atualização…', '正在套用新版本……', '새 버전을 적용하는 중입니다…'), 4000);
      try {
        target.postMessage({ type: 'SKIP_WAITING' });
        return true;
      } catch (_) {
        return false;
      }
    }

    async function checkForUpdate(force = false) {
      if (!registration || win.navigator?.onLine === false) return;
      const now = Date.now();
      if (!force && now - lastUpdateCheck < 60000) return;
      lastUpdateCheck = now;
      try {
        await registration.update();
        if (registration.waiting) {
          markUpdateReady(registration.waiting);
        }
      } catch (_) {
        // Offline or transient failure: continue safely on cached version
      }
    }

    function watchRegistration(reg) {
      registration = reg;
      if (reg.waiting) {
        markUpdateReady(reg.waiting);
      }
      if (reg.active) {
        offlineReady = true;
        broadcastState();
      }
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed') {
            if (win.navigator.serviceWorker.controller) {
              // New version finished precaching cleanly while an older version is active
              markUpdateReady(installing);
            } else {
              // First-ever installation completed
              offlineReady = true;
              cacheProgress = null;
              broadcastState();
              if (isTitleScreen) {
                showNotice(t('オフラインプレイの準備が完了しました。', 'Ready for offline play.', 'Listo para jugar sin conexión.', 'Pronto para jogar offline.', '離線遊玩準備完成。', '오프라인 플레이 준비가 완료되었습니다.'), 4200);
              }
            }
          }
        });
      });
    }

    async function registerServiceWorker() {
      if (!('serviceWorker' in win.navigator)) return;
      // Only register on http(s) secure contexts (skip file://)
      if (!/^https?:$/.test(win.location.protocol)) return;

      win.navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloading) return;
        // Reload cleanly only when an update activation was explicitly requested
        if (updateReady || waitingWorker) {
          reloading = true;
          win.location.reload();
        }
      });

      win.navigator.serviceWorker.addEventListener('message', event => {
        const msg = event.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'orbital-sw-progress') {
          cacheProgress = { done: msg.done, total: msg.total };
          if (msg.done >= msg.total) {
            offlineReady = true;
          }
          broadcastState();
        } else if (msg.type === 'orbital-sw-activated') {
          offlineReady = true;
          cacheProgress = null;
          broadcastState();
        }
      });

      try {
        const reg = await win.navigator.serviceWorker.register('./sw.js', {
          scope: './',
          updateViaCache: 'none',
        });
        watchRegistration(reg);
        lastUpdateCheck = Date.now();
        // Trigger a silent check shortly after startup when online
        if (win.navigator.onLine !== false) {
          win.setTimeout(() => checkForUpdate(true), 2500);
        }
      } catch (_) {
        // Non-fatal: game remains fully playable as a standard browser game
      }
    }

    function openInstallGuide() {
      if (!installModal || !installModalTitle || !installModalBody) return;
      const ios = detectIos(win);
      const smartphone = detectSmartphone(win);
      const lang = win.gameI18n?.getLang?.() || 'ja';

      if (ios) {
        installModalTitle.textContent = t('ホーム画面に追加してアプリとして起動', 'Add to Home Screen', 'Añadir a pantalla de inicio', 'Adicionar à Tela de Início', '加入主畫面以應用程式啟動', '홈 화면에 추가해 앱으로 실행');
        installModalBody.innerHTML = lang === 'ko-KR'
          ? '<p>iPhone / iPad의 Safari에서는 다음 순서로 홈 화면에 앱으로 추가할 수 있습니다:</p>' +
            '<ol class="pwa-install-steps">' +
            '<li>Safari의 <strong>"공유" 버튼</strong>(네모 위로 화살표가 있는 아이콘)을 탭합니다.</li>' +
            '<li>메뉴를 아래로 스크롤하여 <strong>"홈 화면에 추가"</strong>를 선택합니다.</li>' +
            '<li>오른쪽 위의 <strong>"추가"</strong>를 탭하면 홈 화면에서 주소창 없는 앱으로 실행할 수 있습니다.</li>' +
            '</ol>' +
            '<p class="pwa-install-note">※ iOS 정책상 Safari 브라우저 버전과 홈 화면 앱 버전의 저장 공간은 분리되어 있습니다. 저장 데이터를 옮기려면 게임 메뉴의 「저장 데이터 확인」에서 내보내기·불러오기를 이용해 주세요.</p>'
          : lang === 'zh-TW'
            ? '<p>在 iPhone / iPad 的 Safari 中，可依以下步驟將本遊戲加入主畫面：</p>' +
              '<ol class="pwa-install-steps">' +
              '<li>點擊 Safari 的<strong>「分享」按鈕</strong>（方形加上箭頭圖示）。</li>' +
              '<li>向下捲動選單並點擊<strong>「加入主畫面」</strong>。</li>' +
              '<li>點擊右上角的<strong>「加入」</strong>，即可從主畫面以無網址列的應用程式模式啟動。</li>' +
              '</ol>' +
              '<p class="pwa-install-note">※ 由於 iOS 系統規範，Safari 瀏覽器版與主畫面應用程式版的儲存空間各自獨立。如需轉移存檔，請至遊戲選單「確認存檔資料」使用備份匯出與匯入功能。</p>'
            : lang === 'pt-BR'
              ? '<p>No Safari do iPhone / iPad, adicione o jogo à Tela de Início:</p>' +
                '<ol class="pwa-install-steps">' +
                '<li>Toque no botão <strong>Compartilhar</strong> do Safari (quadrado com seta para cima).</li>' +
                '<li>Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.</li>' +
                '<li>Toque em <strong>Adicionar</strong> no canto superior direito para abrir sem barra de endereços.</li>' +
                '</ol>' +
                '<p class="pwa-install-note">Obs.: o iOS separa os dados do navegador e do app. Para transferir o progresso, use Exportar/Importar em Menu → Dados salvos.</p>'
              : lang === 'es'
                ? '<p>En Safari de iPhone / iPad, añade el juego a tu pantalla de inicio:</p>' +
                  '<ol class="pwa-install-steps">' +
                  '<li>Pulsa el botón <strong>Compartir</strong> de Safari (cuadrado con flecha hacia arriba).</li>' +
                  '<li>Desplázate y pulsa <strong>Añadir a pantalla de inicio</strong>.</li>' +
                  '<li>Pulsa <strong>Añadir</strong> arriba a la derecha para abrirlo sin barra de direcciones.</li>' +
                  '</ol>' +
                  '<p class="pwa-install-note">Nota: iOS separa los datos del navegador y de la app. Para transferir tu partida, usa Exportar/Importar en Menú → Datos guardados.</p>'
                : lang === 'en'
                  ? '<p>In Safari on iPhone / iPad, add this game to your Home Screen:</p>' +
                    '<ol class="pwa-install-steps">' +
                    '<li>Tap Safari’s <strong>Share</strong> button (square with an upward arrow).</li>' +
                    '<li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>' +
                    '<li>Tap <strong>Add</strong> in the top right to launch full-screen without an address bar.</li>' +
                    '</ol>' +
                    '<p class="pwa-install-note">Note: iOS keeps browser and Home Screen storage separate. To transfer saves, use Export / Import under Menu → Save Data.</p>'
                  : '<p>iPhone / iPad の Safari では、以下の手順でホーム画面にアプリとして追加できます。</p>' +
                    '<ol class="pwa-install-steps">' +
                    '<li>Safari の<strong>「共有」ボタン</strong>（四角から上矢印のアイコン）をタップします。</li>' +
                    '<li>メニューを下にスクロールし、<strong>「ホーム画面に追加」</strong>を選択します。</li>' +
                    '<li>右上の<strong>「追加」</strong>をタップすると、ホーム画面からアドレスバーなしのアプリとして起動できます。</li>' +
                    '</ol>' +
                    '<p class="pwa-install-note">※ Safari ブラウザ版とホーム画面アプリ版では、iOS の仕様により保存領域が分かれます。セーブを引き継ぐ場合は、ゲーム内メニュー「セーブデータの確認」から書き出し・読み込みをご利用ください。</p>';
      } else if (smartphone) {
        installModalTitle.textContent = t('アプリとしてインストール', 'Install App', 'Instalar app', 'Instalar aplicativo', '安裝為應用程式', '앱으로 설치');
        installModalBody.innerHTML = lang === 'ko-KR'
          ? '<p>현재 브라우저에서는 설치 창을 바로 열 수 없었습니다. 아래 방법을 시도해 보세요:</p>' +
            '<ol class="pwa-install-steps">' +
            '<li>Chrome / Edge 등의 브라우저 메뉴(<strong>⋮</strong>)를 엽니다.</li>' +
            '<li><strong>"앱 설치"</strong> 또는 <strong>"홈 화면에 추가"</strong>를 선택합니다.</li>' +
            '</ol>' +
            '<p class="pwa-install-note">※ 설치를 지원하지 않는 브라우저에서도 일반 웹 게임으로 엔딩까지 그대로 플레이할 수 있습니다.</p>'
          : lang === 'zh-TW'
            ? '<p>目前的瀏覽器無法直接開啟安裝視窗，請嘗試以下步驟：</p>' +
              '<ol class="pwa-install-steps">' +
              '<li>開啟 Chrome / Edge 等瀏覽器的選單（<strong>⋮</strong>）。</li>' +
              '<li>選擇<strong>「安裝應用程式」</strong>或<strong>「加到主畫面」</strong>。</li>' +
              '</ol>' +
              '<p class="pwa-install-note">※ 即使您的瀏覽器不支援安裝功能，仍可直接在瀏覽器中完整遊玩至結局。</p>'
            : lang === 'pt-BR'
              ? '<p>Seu navegador não abriu a instalação diretamente. Tente isto:</p>' +
                '<ol class="pwa-install-steps">' +
                '<li>Abra o menu do navegador (<strong>⋮</strong>) no Chrome ou Edge.</li>' +
                '<li>Selecione <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</li>' +
                '</ol>' +
                '<p class="pwa-install-note">Obs.: mesmo que seu navegador não suporte a instalação, você pode jogar a aventura completa aqui mesmo.</p>'
              : lang === 'es'
                ? '<p>Tu navegador no pudo abrir el instalador directamente. Prueba esto:</p>' +
                  '<ol class="pwa-install-steps">' +
                  '<li>Abre el menú del navegador (<strong>⋮</strong>) en Chrome o Edge.</li>' +
                  '<li>Selecciona <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla de inicio</strong>.</li>' +
                  '</ol>' +
                  '<p class="pwa-install-note">Nota: Aunque tu navegador no permita instalarla, puedes jugar la aventura completa aquí mismo.</p>'
                : lang === 'en'
                  ? '<p>Your browser could not open the install prompt directly. Try these steps:</p>' +
                    '<ol class="pwa-install-steps">' +
                    '<li>Open the browser menu (<strong>⋮</strong>) in Chrome or Edge.</li>' +
                    '<li>Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>' +
                    '</ol>' +
                    '<p class="pwa-install-note">Note: Even if your browser does not support installation, you can play the entire game right here.</p>'
                  : '<p>お使いのブラウザでは直接インストール画面を開けませんでした。以下の方法をお試しください。</p>' +
                    '<ol class="pwa-install-steps">' +
                    '<li>Chrome / Edge などのブラウザメニュー（<strong>⋮</strong>）を開きます。</li>' +
                    '<li><strong>「アプリをインストール」</strong>または<strong>「ホーム画面に追加」</strong>を選択します。</li>' +
                    '</ol>' +
                    '<p class="pwa-install-note">※ 非対応のブラウザやアプリ内ブラウザをご利用の場合でも、このまま通常のブラウザゲームとして最後までプレイできます。</p>';
      } else {
        installModalTitle.textContent = t('アプリとしてインストール', 'Install App', 'Instalar app', 'Instalar aplicativo', '安裝為應用程式', '앱으로 설치');
        installModalBody.innerHTML = lang === 'ko-KR'
          ? '<p>Chrome이나 Microsoft Edge 등 지원 브라우저에서는 데스크톱 앱으로 설치할 수 있습니다:</p>' +
            '<ol class="pwa-install-steps">' +
            '<li>주소창 오른쪽 끝의 <strong>설치 아이콘</strong>을 클릭하거나, 브라우저 메뉴에서 <strong>"회수꾼 에스테반 설치"</strong>를 선택하세요.</li>' +
            '<li>설치 후에는 독립 창으로 실행되며 오프라인에서도 플레이할 수 있습니다.</li>' +
            '</ol>' +
            '<p class="pwa-install-note">※ 삽입된 화면이나 미지원 브라우저에서는 설치 기능을 이용할 수 없지만, 일반 브라우저에서 정상적으로 플레이할 수 있습니다.</p>'
          : lang === 'zh-TW'
            ? '<p>在 Chrome 或 Microsoft Edge 等支援的瀏覽器中，可將本遊戲安裝為桌面應用程式：</p>' +
              '<ol class="pwa-install-steps">' +
              '<li>點擊網址列右側的<strong>安裝圖示</strong>，或開啟瀏覽器選單選擇<strong>「安裝 回收屋艾斯特班」</strong>。</li>' +
              '<li>安裝後將以獨立視窗啟動，並支援離線遊玩。</li>' +
              '</ol>' +
              '<p class="pwa-install-note">※ 若處於內嵌畫面或不支援的瀏覽器中，仍可照常於瀏覽器內完整遊玩。</p>'
            : lang === 'pt-BR'
              ? '<p>Em navegadores compatíveis como Chrome ou Microsoft Edge, você pode instalar o jogo no computador:</p>' +
                '<ol class="pwa-install-steps">' +
                '<li>Clique no <strong>ícone de instalação</strong> na barra de endereços ou abra o menu do navegador e selecione <strong>Instalar Esteban, o Recuperador</strong>.</li>' +
                '<li>Depois de instalado, ele abre em janela própria e funciona offline.</li>' +
                '</ol>' +
                '<p class="pwa-install-note">Obs.: em janelas incorporadas ou navegadores incompatíveis, você pode continuar jogando normalmente pelo navegador.</p>'
              : lang === 'es'
                ? '<p>En navegadores compatibles como Chrome o Microsoft Edge puedes instalarlo como app de escritorio:</p>' +
                  '<ol class="pwa-install-steps">' +
                  '<li>Haz clic en el <strong>icono de instalar</strong> en la barra de direcciones o abre el menú del navegador y elige <strong>Instalar Esteban el Recuperador</strong>.</li>' +
                  '<li>Una vez instalada, se abre en su propia ventana y funciona sin conexión.</li>' +
                  '</ol>' +
                  '<p class="pwa-install-note">Nota: En vistas incrustadas o navegadores no compatibles puedes seguir jugando con normalidad en el navegador.</p>'
                : lang === 'en'
                  ? '<p>In supported browsers like Chrome or Microsoft Edge, you can install this as a desktop app:</p>' +
                    '<ol class="pwa-install-steps">' +
                    '<li>Click the <strong>Install icon</strong> in the address bar, or open the browser menu and select <strong>Install Salvager Esteban</strong>.</li>' +
                    '<li>Once installed, it launches in its own window and works offline.</li>' +
                    '</ol>' +
                    '<p class="pwa-install-note">Note: Embedded frames or unsupported browsers may not allow installation, but the full game works normally in your browser.</p>'
                  : '<p>Chrome や Microsoft Edge などの対応ブラウザでは、デスクトップアプリとしてインストールできます。</p>' +
                    '<ol class="pwa-install-steps">' +
                    '<li>アドレスバー右端の<strong>インストールアイコン</strong>、またはブラウザメニューの<strong>「回収屋エステバン をインストール」</strong>を選択してください。</li>' +
                    '<li>インストール後は独立したウィンドウで起動し、オフラインでもプレイできます。</li>' +
                    '</ol>' +
                    '<p class="pwa-install-note">※ 埋め込み表示や非対応ブラウザではインストール機能が利用できない場合がありますが、通常どおりブラウザ上でプレイできます。</p>';
      }

      installModal.hidden = false;
      installModalClose?.focus();
    }

    function closeInstallGuide() {
      if (installModal) installModal.hidden = true;
    }

    async function triggerInstall() {
      if (isPwa()) return;
      if (deferredPrompt) {
        const promptEvent = deferredPrompt;
        deferredPrompt = null;
        broadcastState();
        try {
          await promptEvent.prompt();
          const choice = await promptEvent.userChoice;
          if (choice?.outcome === 'accepted') {
            showNotice(t('インストールを開始しました。', 'Installation started.', 'Instalación iniciada.', 'Instalação iniciada.', '已開始安裝。', '설치를 시작했습니다.'), 4000);
          }
        } catch (_) {
          openInstallGuide();
        }
        return;
      }
      openInstallGuide();
    }

    win.addEventListener('beforeinstallprompt', event => {
      event.preventDefault();
      deferredPrompt = event;
      broadcastState();
    });

    win.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      broadcastState();
      showNotice(t('回収屋エステバン をアプリとしてインストールしました。', 'Salvager Esteban has been installed.', 'Esteban el Recuperador ha sido instalado.', 'Esteban, o Recuperador foi instalado.', '已將《回收屋艾斯特班》安裝為應用程式。', '회수꾼 에스테반을 앱으로 설치했습니다.'), 5000);
    });

    win.addEventListener('online', () => {
      broadcastState();
      checkForUpdate(true);
    });

    win.addEventListener('offline', () => {
      broadcastState();
      showNotice(t('オフライン状態です。キャッシュ済みのデータで引き続きプレイできます。', 'You are offline. You can continue playing with cached data.', 'Sin conexión. Puedes seguir jugando con los datos en caché.', 'Você está offline. Pode continuar jogando com os dados salvos em cache.', '目前已離線。您仍可使用快取資料繼續遊玩。', '오프라인 상태입니다. 캐시된 데이터로 계속 플레이할 수 있습니다.'), 5000);
    });

    doc.addEventListener('visibilitychange', () => {
      if (!doc.hidden && win.navigator?.onLine !== false) {
        checkForUpdate(false);
      }
    });

    // Periodic gentle background check while online (every 15 minutes)
    win.setInterval(() => {
      if (!doc.hidden && win.navigator?.onLine !== false) {
        checkForUpdate(false);
      }
    }, 15 * 60 * 1000);

    if (updateApplyBtn) {
      updateApplyBtn.addEventListener('click', applyUpdate);
    }
    if (updateLaterBtn) {
      updateLaterBtn.addEventListener('click', () => {
        updateDismissed = true;
        renderUpdateBanner();
      });
    }
    if (installModalClose) {
      installModalClose.addEventListener('click', closeInstallGuide);
    }
    if (installModal) {
      installModal.addEventListener('click', e => {
        if (e.target === installModal) closeInstallGuide();
      });
    }
    doc.addEventListener('keydown', e => {
      if (e.key === 'Escape' && installModal && !installModal.hidden) {
        closeInstallGuide();
      }
    });

    win.addEventListener('message', e => {
      if (e.source !== frame?.contentWindow || e.origin !== win.location.origin) return;
      const d = e.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'orbital-screen-state') {
        isTitleScreen = d.isTitle === true;
        isSafeScreen = d.isTitle === true || d.isSafeForUpdate === true;
        if (isSafeScreen) updateDismissed = false;
        renderUpdateBanner();
        return;
      }
      if (d.type === 'orbital-install-app') {
        triggerInstall();
        return;
      }
      if (d.type === 'orbital-apply-update') {
        applyUpdate();
        return;
      }
      if (d.type === 'orbital-check-update') {
        checkForUpdate(true);
        return;
      }
      if (d.type === 'orbital-request-pwa-sync') {
        broadcastState();
      }
    });

    frame?.addEventListener('load', () => {
      broadcastState();
    });

    // Listen for display-mode changes (e.g. desktop PWA launched or transitioned)
    ['(display-mode: standalone)', '(display-mode: fullscreen)'].forEach(mqStr => {
      try {
        const mq = win.matchMedia(mqStr);
        mq.addEventListener?.('change', broadcastState);
      } catch (_) {}
    });

    win.addEventListener('orbital-lang-change', applyPwaLang);
    applyPwaLang();
    registerServiceWorker();
    broadcastState();

    return {
      getState,
      triggerInstall,
      applyUpdate,
      checkForUpdate,
      openInstallGuide,
    };
  }

  return { detectPwaMode, detectIos, detectSmartphone, mount };
});
