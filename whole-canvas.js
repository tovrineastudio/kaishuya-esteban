/* Unified 1920x1080 aspect-ratio scaling, safe-area framing, Fullscreen API,
   and portrait orientation guidance. No game/save state is modified. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else api.mount(root);
})(typeof window !== 'undefined' ? window : this, () => {
  'use strict';

  const design = { width: 1280, height: 720 };

  const ICON_ENTER = '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>';
  const ICON_EXIT = '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>';

  const phoneZoomEligible = v =>
    v.coarse &&
    v.width > v.height &&
    Math.min(v.screenWidth, v.screenHeight) <= 600 &&
    Math.max(v.screenWidth, v.screenHeight) <= 1400;

  function geometry(width, height, zoom = 1, safe = { top: 0, right: 0, bottom: 0, left: 0 }) {
    const availW = Math.max(1, width - safe.left - safe.right);
    const availH = Math.max(1, height - safe.top - safe.bottom);
    const fit = Math.min(availW / design.width, availH / design.height);
    const scale = fit * zoom;
    const w = design.width * scale;
    const h = design.height * scale;
    const left = safe.left + Math.max(0, (availW - w) / 2);
    const top = safe.top + Math.max(0, (availH - h) / 2);
    return {
      fit,
      scale,
      width: w,
      height: h,
      left,
      top,
      surfaceWidth: Math.max(width, left + w + safe.right),
      surfaceHeight: Math.max(height, top + h + safe.bottom),
      availW,
      availH,
    };
  }

  function getFullscreenElement(doc) {
    return (
      doc.fullscreenElement ||
      doc.webkitFullscreenElement ||
      doc.mozFullScreenElement ||
      doc.msFullscreenElement ||
      null
    );
  }

  function isFullscreenSupported(doc) {
    const el = doc.documentElement;
    if (!el) return false;
    const canEnter = !!(
      el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.mozRequestFullScreen ||
      el.msRequestFullscreen
    );
    const enabled =
      doc.fullscreenEnabled ??
      doc.webkitFullscreenEnabled ??
      doc.mozFullScreenEnabled ??
      doc.msFullscreenEnabled ??
      true;
    return canEnter && enabled !== false;
  }

  function isStandaloneMode(win) {
    return !!(
      win.navigator?.standalone === true ||
      win.matchMedia?.('(display-mode: standalone)')?.matches ||
      win.matchMedia?.('(display-mode: fullscreen)')?.matches
    );
  }

  function isIosDevice(win) {
    const ua = win.navigator?.userAgent || '';
    const platform = win.navigator?.platform || '';
    const maxTouch = win.navigator?.maxTouchPoints || 0;
    return /iP(hone|od|ad)/.test(ua) || (platform === 'MacIntel' && maxTouch > 1);
  }

  function isSmartphoneDevice(win) {
    const coarse = !!win.matchMedia?.('(pointer:coarse)')?.matches;
    const ua = win.navigator?.userAgent || '';
    const shortEdge = Math.min(
      win.screen?.width || win.innerWidth || 0,
      win.screen?.height || win.innerHeight || 0
    );
    if (/iPhone|iPod|Android.*Mobile|Windows Phone|Mobile Safari/i.test(ua)) return true;
    return coarse && shortEdge > 0 && shortEdge <= 650;
  }

  function shouldHideFullscreenUi({ standalone, smartphone, supported }) {
    // Smartphone PWA: always hide fullscreen toggle (plays fullscreen/standalone by default).
    // PC Browser, PC PWA (when supported), Smartphone Browser: preserve fullscreen toggle.
    if (standalone && smartphone) return true;
    if (standalone && !supported) return true;
    return false;
  }

  function tryLockLandscape(win) {
    try {
      const orient = win.screen?.orientation;
      if (orient && typeof orient.lock === 'function') {
        const res = orient.lock('landscape');
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch (_) {}
  }

  function mount(win) {
    const doc = win.document;
    const frame = doc.getElementById('game-frame');
    const viewport = doc.getElementById('canvas-viewport');
    const surface = doc.getElementById('canvas-surface');
    const holder = doc.getElementById('canvas-holder');
    const tools = doc.getElementById('canvas-tools');
    const probe = doc.getElementById('safe-area-probe');
    const fsBtn = doc.getElementById('fullscreen-btn');
    const fsIcon = doc.getElementById('fullscreen-icon');
    const fsLabel = doc.getElementById('fullscreen-label');
    const toast = doc.getElementById('fullscreen-toast');
    const toastText = doc.getElementById('fullscreen-toast-text');
    const toastClose = doc.getElementById('fullscreen-toast-close');
    const orientPrompt = doc.getElementById('orientation-prompt');
    const orientTitle = doc.getElementById('orientation-title');
    const orientDesc = doc.getElementById('orientation-desc');
    const orientDismiss = doc.getElementById('orientation-dismiss');
    const t = (ja, en, es, pt, zh, ko) => (win.gameI18n?.t ? win.gameI18n.t(ja, en, es, pt, zh, ko) : ja);

    function applyShellLang() {
      const appName = t('回収屋エステバン', 'Salvager Esteban', 'Esteban el Recuperador', 'Esteban, o Recuperador', '回收屋艾斯特班', '회수꾼 에스테반');
      if (viewport) viewport.setAttribute('aria-label', appName);
      if (frame) frame.title = appName;
      if (toastClose) toastClose.setAttribute('aria-label', t('通知を閉じる', 'Dismiss notice', 'Cerrar aviso', 'Fechar aviso', '關閉通知', '알림 닫기'));
      if (orientPrompt) orientPrompt.setAttribute('aria-label', t('横画面でのプレイを推奨', 'Landscape mode recommended', 'Modo horizontal recomendado', 'Modo paisagem recomendado', '建議使用橫向畫面遊玩', '가로 화면 플레이 권장'));
      if (orientTitle) orientTitle.textContent = t('端末を横向きにしてください', 'Rotate to Landscape', 'Gira el dispositivo', 'Gire o aparelho', '請將裝置轉為橫向', '기기를 가로로 돌려 주세요');
      if (orientDesc) {
        orientDesc.textContent = t(
          'このゲームは横画面プレイに最適化されています。端末を横向きにすると、探索画面や文字が大きく見やすく表示されます。',
          'This game is built for landscape view. Rotate your device for a larger, clearer display.',
          'Este juego está diseñado en horizontal. Gira tu dispositivo para ver mejor la escena y los textos.',
          'Este jogo foi feito para o modo paisagem. Gire o aparelho para ver melhor o cenário e os textos.',
          '本遊戲針對橫向畫面最佳化。將裝置轉為橫向，即可更清楚地檢視探索畫面與文字。',
          '이 게임은 가로 화면 플레이에 최적화되어 있습니다. 기기를 가로로 돌리면 탐색 화면과 글자가 더 크고 선명하게 보입니다.'
        );
      }
      if (orientDismiss) orientDismiss.textContent = t('このまま続ける', 'Continue Anyway', 'Seguir así', 'Continuar assim', '維持現狀繼續', '이대로 계속하기');
      if (tools) tools.setAttribute('aria-label', t('画面全体の拡大縮小', 'Screen zoom controls', 'Zoom de pantalla', 'Zoom da tela', '整體畫面縮放', '전체 화면 확대/축소'));
      const minusBtnEl = doc.getElementById('canvas-minus');
      const plusBtnEl = doc.getElementById('canvas-plus');
      const resetBtnEl = doc.getElementById('canvas-reset');
      if (minusBtnEl) minusBtnEl.setAttribute('aria-label', t('画面全体を縮小', 'Zoom out', 'Alejar', 'Reduzir zoom', '縮小整體畫面', '전체 화면 축소'));
      if (plusBtnEl) plusBtnEl.setAttribute('aria-label', t('画面全体を拡大', 'Zoom in', 'Acercar', 'Ampliar zoom', '放大整體畫面', '전체 화면 확대'));
      if (resetBtnEl) resetBtnEl.textContent = t('全体', 'Fit', 'Ajustar', 'Ajustar', '全畫面', '전체');
      updateFullscreenButtonVisual();
    }

    let zoom = 1;
    let g = null;
    let phoneZoom = false;
    let gesture = null;
    let raf = 0;
    let isTitleScreen = true;
    let portraitDismissed = false;
    let toastTimer = 0;
    let lastMenuOffset = 0;

    const query = new URLSearchParams(win.location.search);
    const preview = query.get('canvas-preview');
    const previewSize = /^\d{3,4}x\d{3,4}$/.test(preview || '')
      ? preview.split('x').map(Number)
      : null;
    query.delete('canvas-preview');
    frame.src =
      'desktop-game.html?ui=117' +
      (query.size ? '&' + query.toString() : '') +
      win.location.hash;

    function readSafeArea() {
      if (!probe) return { top: 0, right: 0, bottom: 0, left: 0 };
      const cs = win.getComputedStyle(probe);
      return {
        top: parseFloat(cs.paddingTop) || 0,
        right: parseFloat(cs.paddingRight) || 0,
        bottom: parseFloat(cs.paddingBottom) || 0,
        left: parseFloat(cs.paddingLeft) || 0,
      };
    }

    function showToast(message, duration = 6500) {
      if (!toast || !toastText) return;
      toastText.textContent = message;
      toast.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = win.setTimeout(() => {
        toast.hidden = true;
      }, duration);
    }

    if (toastClose) {
      toastClose.onclick = () => {
        clearTimeout(toastTimer);
        toast.hidden = true;
      };
    }

    function currentDisplayFlags() {
      const standalone = isStandaloneMode(win);
      const smartphone = isSmartphoneDevice(win);
      const supported = isFullscreenSupported(doc);
      const isSmartphonePwa = standalone && smartphone;
      const hideFullscreenUi = shouldHideFullscreenUi({ standalone, smartphone, supported });
      return { standalone, smartphone, supported, isSmartphonePwa, hideFullscreenUi };
    }

    function notifyIframe() {
      const fsActive = !!getFullscreenElement(doc);
      const flags = currentDisplayFlags();
      try {
        frame.contentWindow?.postMessage(
          {
            type: 'whole-canvas-mode',
            active: phoneZoom,
            unified: true,
            scale: g ? g.scale : 1,
          },
          win.location.origin
        );
        frame.contentWindow?.postMessage(
          {
            type: 'orbital-fs-state',
            isFullscreen: fsActive,
            supported: flags.supported,
            standalone: flags.standalone,
            smartphone: flags.smartphone,
            isSmartphonePwa: flags.isSmartphonePwa,
            hideFullscreenUi: flags.hideFullscreenUi,
            ios: isIosDevice(win),
            menuOffset: lastMenuOffset,
          },
          win.location.origin
        );
      } catch (_) {}
    }

    function updateFullscreenButtonVisual() {
      if (!fsBtn) return;
      const fsActive = !!getFullscreenElement(doc);
      const flags = currentDisplayFlags();
      doc.documentElement.toggleAttribute('data-pwa-mode', flags.standalone);
      doc.documentElement.toggleAttribute('data-smartphone-pwa', flags.isSmartphonePwa);
      if (!isTitleScreen || flags.hideFullscreenUi) {
        fsBtn.hidden = true;
        return;
      }
      fsBtn.hidden = false;
      fsBtn.classList.toggle('is-fullscreen', fsActive);
      fsBtn.setAttribute('aria-pressed', String(fsActive));
      fsBtn.setAttribute(
        'aria-label',
        fsActive
          ? t('全画面表示を解除', 'Exit fullscreen', 'Salir de pantalla completa', 'Sair da tela cheia', '結束全螢幕顯示', '전체 화면 해제')
          : t('全画面表示に切り替え', 'Enter fullscreen', 'Pantalla completa', 'Tela cheia', '切換為全螢幕顯示', '전체 화면으로 전환')
      );
      if (fsLabel) fsLabel.textContent = fsActive ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
      if (fsIcon) fsIcon.innerHTML = fsActive ? ICON_EXIT : ICON_ENTER;
    }

    function positionFullscreenButton(vw, vh, safe, geom) {
      if (!fsBtn || fsBtn.hidden) {
        lastMenuOffset = 0;
        return;
      }
      const btnRect = fsBtn.getBoundingClientRect();
      const btnW = btnRect.width || 168;
      const btnH = btnRect.height || 44;
      const pad = isTitleScreen ? 14 : 10;

      const stageRight = geom.left + geom.width;
      const stageTop = geom.top;

      const letterboxAbove = stageTop - safe.top;
      let topPx;
      if (letterboxAbove >= btnH + 16) {
        topPx = safe.top + 12;
      } else {
        topPx = Math.max(safe.top + pad, stageTop + pad);
      }

      const rightFromStage = vw - stageRight + pad;
      const rightPx = Math.max(safe.right + 10, Math.min(vw - btnW - safe.left - 8, rightFromStage));

      fsBtn.style.top = Math.round(topPx) + 'px';
      fsBtn.style.right = Math.round(rightPx) + 'px';

      const finalRight = vw - rightPx;
      const finalLeft = finalRight - btnW;
      const finalBottom = topPx + btnH;
      const overlapsStageTop =
        finalBottom > stageTop + 2 &&
        topPx < stageTop + 120 * geom.scale &&
        finalLeft < stageRight;

      if (overlapsStageTop && geom.scale > 0) {
        const coveredFromStageRightPx = Math.max(0, stageRight - finalLeft) + 10;
        lastMenuOffset = Math.min(540, Math.ceil(coveredFromStageRightPx / geom.scale));
      } else {
        lastMenuOffset = 0;
      }
    }

    function updateOrientationPrompt(vw, vh, coarse) {
      if (!orientPrompt) return;
      const isPortrait = vh > vw * 1.05;
      const isHandheld = coarse || isSmartphoneDevice(win) || Math.min(vw, vh) <= 680;
      if (!isPortrait) {
        portraitDismissed = false;
        orientPrompt.hidden = true;
        return;
      }
      orientPrompt.hidden = !(isHandheld && !portraitDismissed);
    }

    if (orientDismiss) {
      orientDismiss.onclick = () => {
        portraitDismissed = true;
        orientPrompt.hidden = true;
      };
    }

    // In Smartphone PWA mode, safely request landscape lock where supported (no-op on iOS)
    if (isStandaloneMode(win) && isSmartphoneDevice(win)) {
      tryLockLandscape(win);
      const lockOnce = () => {
        tryLockLandscape(win);
        doc.removeEventListener('pointerdown', lockOnce);
      };
      doc.addEventListener('pointerdown', lockOnce, { passive: true });
    }

    async function toggleFullscreen() {
      const fsActive = !!getFullscreenElement(doc);
      try {
        if (fsActive) {
          const exit =
            doc.exitFullscreen ||
            doc.webkitExitFullscreen ||
            doc.mozCancelFullScreen ||
            doc.msExitFullscreen;
          if (exit) await exit.call(doc);
          return;
        }
        if (!isFullscreenSupported(doc)) {
          if (isIosDevice(win)) {
            showToast(
              t(
                'iPhone / iPad の Safari では、共有ボタン →「ホーム画面に追加」から起動するとアドレスバーなしの大画面でプレイできます。このまま通常表示でもプレイできます。',
                'On iPhone/iPad Safari, tap Share → "Add to Home Screen" to launch full screen without the address bar. You can also keep playing here.',
                'En Safari de iPhone/iPad, pulsa Compartir → «Añadir a pantalla de inicio» para jugar sin barra de direcciones. También puedes seguir jugando aquí.',
                'No Safari do iPhone/iPad, toque em Compartilhar → "Adicionar à Tela de Início" para jogar sem barra de endereços. Você também pode continuar jogando aqui.',
                '在 iPhone / iPad 的 Safari 中，點擊「分享」→「加入主畫面」即可在無網址列的大畫面下遊玩，也可以直接維持目前畫面繼續遊戲。',
                'iPhone / iPad의 Safari에서는 공유 버튼 → "홈 화면에 추가"로 실행하면 주소창 없는 큰 화면으로 플레이할 수 있습니다. 이대로 일반 화면에서도 플레이할 수 있습니다.'
              ),
              8000
            );
          } else {
            showToast(
              t(
                'お使いのブラウザーまたは表示環境では全画面表示を利用できません。このまま通常表示でプレイできます。',
                'Fullscreen is not available in this browser or view. You can continue playing normally.',
                'La pantalla completa no está disponible en este navegador. Puedes seguir jugando normalmente.',
                'A tela cheia não está disponível neste navegador. Você pode continuar jogando normalmente.',
                '目前的瀏覽器或顯示環境不支援全螢幕顯示，您仍可直接以一般畫面繼續遊玩。',
                '사용 중인 브라우저 또는 표시 환경에서는 전체 화면을 이용할 수 없습니다. 이대로 일반 화면으로 플레이할 수 있습니다.'
              )
            );
          }
          return;
        }
        const target = doc.documentElement;
        const enter =
          target.requestFullscreen ||
          target.webkitRequestFullscreen ||
          target.mozRequestFullScreen ||
          target.msRequestFullscreen;
        if (!enter) {
          showToast(t(
            '全画面表示を開始できませんでした。このまま通常表示でプレイできます。',
            'Could not enter fullscreen. You can continue playing normally.',
            'No se pudo activar la pantalla completa. Puedes seguir jugando normalmente.',
            'Não foi possível ativar a tela cheia. Você pode continuar jogando normalmente.',
            '無法進入全螢幕顯示，您仍可直接以一般畫面繼續遊玩。',
            '전체 화면을 시작할 수 없습니다. 이대로 일반 화면으로 플레이할 수 있습니다.'
          ));
          return;
        }
        try {
          await enter.call(target, { navigationUI: 'hide' });
        } catch (_optErr) {
          await enter.call(target);
        }
      } catch (_err) {
        if (isIosDevice(win)) {
          showToast(
            t(
              '全画面表示に切り替えられませんでした。ホーム画面に追加して起動すると大画面でプレイできます。',
              'Could not switch to fullscreen. Add to Home Screen for a full-screen view.',
              'No se pudo cambiar a pantalla completa. Añádelo a tu pantalla de inicio para jugar en grande.',
              'Não foi possível mudar para tela cheia. Adicione à Tela de Início para jogar em tela maior.',
              '無法切換為全螢幕顯示。建議加入主畫面後開啟，即可享有大畫面體驗。',
              '전체 화면으로 전환할 수 없습니다. 홈 화면에 추가해 실행하면 큰 화면으로 플레이할 수 있습니다.'
            )
          );
        } else {
          showToast(
            t(
              'このブラウザーまたは埋め込み環境では全画面表示が制限されています。このまま通常表示でプレイできます。',
              'Fullscreen is restricted in this browser or embedded view. You can keep playing normally.',
              'La pantalla completa está restringida aquí. Puedes seguir jugando normalmente.',
              'A tela cheia é restrita neste navegador ou janela. Você pode continuar jogando normalmente.',
              '此瀏覽器或內嵌環境限制了全螢幕顯示，您仍可直接以一般畫面繼續遊玩。',
              '이 브라우저 또는 삽입된 환경에서는 전체 화면이 제한되어 있습니다. 이대로 일반 화면으로 플레이할 수 있습니다.'
            )
          );
        }
      } finally {
        updateFullscreenButtonVisual();
        schedule();
      }
    }

    if (fsBtn) {
      fsBtn.addEventListener('click', toggleFullscreen);
    }

    function paint(anchor) {
      const vv = win.visualViewport;
      const vw = previewSize
        ? previewSize[0]
        : Math.round(vv?.width || doc.documentElement.clientWidth || win.innerWidth);
      const vh = previewSize
        ? previewSize[1]
        : Math.round(vv?.height || doc.documentElement.clientHeight || win.innerHeight);

      const safe = previewSize
        ? { top: 0, right: 0, bottom: 0, left: 0 }
        : readSafeArea();
      const coarse = !!win.matchMedia?.('(pointer:coarse)')?.matches;

      const nextPhoneZoom =
        !previewSize &&
        phoneZoomEligible({
          width: vw,
          height: vh,
          coarse,
          screenWidth: win.screen.width,
          screenHeight: win.screen.height,
        });

      if (nextPhoneZoom !== phoneZoom) {
        phoneZoom = nextPhoneZoom;
        if (!phoneZoom) zoom = 1;
      }

      doc.documentElement.toggleAttribute('data-whole-canvas', true);
      doc.documentElement.toggleAttribute('data-phone-zoom', phoneZoom);

      if (previewSize) {
        const hostW = doc.documentElement.clientWidth;
        const hostH = doc.documentElement.clientHeight;
        Object.assign(viewport.style, {
          left: Math.max(0, (hostW - vw) / 2) + 'px',
          top: Math.max(0, (hostH - vh) / 2) + 'px',
          width: vw + 'px',
          height: vh + 'px',
        });
      } else {
        Object.assign(viewport.style, {
          left: '0px',
          top: '0px',
          width: vw + 'px',
          height: vh + 'px',
        });
      }

      g = geometry(vw, vh, zoom, safe);

      viewport.classList.toggle('is-zoomed', zoom > 1.001);
      Object.assign(surface.style, {
        width: Math.ceil(g.surfaceWidth) + 'px',
        height: Math.ceil(g.surfaceHeight) + 'px',
      });
      Object.assign(holder.style, {
        left: Math.round(g.left) + 'px',
        top: Math.round(g.top) + 'px',
        width: Math.round(g.width) + 'px',
        height: Math.round(g.height) + 'px',
      });
      Object.assign(frame.style, {
        width: design.width + 'px',
        height: design.height + 'px',
        zoom: '',
        transform: `scale(${g.scale})`,
      });

      if (tools) {
        tools.hidden = !phoneZoom;
        const ratioEl = doc.getElementById('canvas-ratio');
        if (ratioEl) ratioEl.textContent = Math.round(zoom * 100) + '%';
      }

      updateFullscreenButtonVisual();
      positionFullscreenButton(vw, vh, safe, g);
      updateOrientationPrompt(vw, vh, coarse);

      if (anchor) {
        viewport.scrollLeft = anchor.x * g.scale + g.left - anchor.screenX;
        viewport.scrollTop = anchor.y * g.scale + g.top - anchor.screenY;
      } else if (zoom === 1) {
        viewport.scrollLeft = 0;
        viewport.scrollTop = 0;
      }

      notifyIframe();
    }

    function changeZoom(value) {
      if (!g) return;
      const rect = viewport.getBoundingClientRect();
      const anchor = {
        x: (viewport.scrollLeft + rect.width / 2 - g.left) / g.scale,
        y: (viewport.scrollTop + rect.height / 2 - g.top) / g.scale,
        screenX: rect.width / 2,
        screenY: rect.height / 2,
      };
      zoom = Math.max(1, Math.min(5, value));
      paint(anchor);
    }

    const plusBtn = doc.getElementById('canvas-plus');
    const minusBtn = doc.getElementById('canvas-minus');
    const resetBtn = doc.getElementById('canvas-reset');
    if (plusBtn) plusBtn.onclick = () => changeZoom(zoom * 1.35);
    if (minusBtn) minusBtn.onclick = () => changeZoom(zoom / 1.35);
    if (resetBtn) resetBtn.onclick = () => { zoom = 1; paint(); };

    frame.addEventListener('load', () => {
      paint();
    });

    win.addEventListener('message', e => {
      if (e.source !== frame.contentWindow || e.origin !== win.location.origin) return;
      const d = e.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'orbital-screen-state') {
        isTitleScreen = d.isTitle === true;
        doc.documentElement.setAttribute('data-title-screen', String(isTitleScreen));
        schedule();
        return;
      }
      if (d.type === 'orbital-toggle-fullscreen') {
        toggleFullscreen();
        return;
      }
      if (d.type === 'orbital-request-fs-sync') {
        notifyIframe();
        return;
      }
      if (!phoneZoom || !g) return;
      if (d.type === 'whole-canvas-pinch-start' && [d.x, d.y].every(Number.isFinite)) {
        gesture = {
          zoom,
          x: d.x,
          y: d.y,
          screenX: d.x * g.scale + g.left - viewport.scrollLeft,
          screenY: d.y * g.scale + g.top - viewport.scrollTop,
        };
      } else if (
        d.type === 'whole-canvas-pinch' &&
        gesture &&
        [d.ratio, d.dx, d.dy].every(Number.isFinite)
      ) {
        zoom = Math.max(1, Math.min(5, gesture.zoom * d.ratio));
        paint({
          x: gesture.x,
          y: gesture.y,
          screenX: gesture.screenX + d.dx,
          screenY: gesture.screenY + d.dy,
        });
      } else if (d.type === 'whole-canvas-pinch-end') {
        gesture = null;
      }
    });

    function schedule() {
      if ((win.visualViewport?.scale || 1) > 1.01) return;
      if (!raf) {
        raf = win.requestAnimationFrame(() => {
          raf = 0;
          paint();
        });
      }
    }

    function scheduleSettled() {
      schedule();
      win.setTimeout(schedule, 140);
      win.setTimeout(schedule, 360);
    }

    win.addEventListener('resize', schedule, { passive: true });
    win.addEventListener('orientationchange', scheduleSettled, { passive: true });
    win.screen?.orientation?.addEventListener?.('change', scheduleSettled);
    win.visualViewport?.addEventListener('resize', schedule, { passive: true });
    win.visualViewport?.addEventListener('scroll', schedule, { passive: true });

    ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange'].forEach(
      ev => doc.addEventListener(ev, scheduleSettled)
    );

    ['(display-mode: standalone)', '(display-mode: fullscreen)'].forEach(mqStr => {
      try {
        win.matchMedia(mqStr).addEventListener?.('change', scheduleSettled);
      } catch (_) {}
    });

    win.addEventListener('orbital-lang-change', applyShellLang);
    applyShellLang();
    paint();
    return { paint, toggleFullscreen };
  }

  return {
    design,
    eligible: phoneZoomEligible,
    geometry,
    isStandaloneMode,
    isSmartphoneDevice,
    shouldHideFullscreenUi,
    mount,
  };
});
