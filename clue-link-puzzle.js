/* Reusable optional clue-linking puzzle; all story facts remain in chapter config. */
(() => {
  'use strict';
  const t = (ja, en, es, pt, zh, ko) => (window.gameI18n?.t ? window.gameI18n.t(ja, en, es, pt, zh, ko) : ja);
  const isMatch = (attempt,solution) => !!attempt?.mirror && Array.isArray(attempt.order)
    && attempt.order.length === solution.length
    && new Set(attempt.order).size === solution.length
    && attempt.order.every((value,index)=>value===solution[index]);
  function create(config) {
    const symbols = [
      {id:'star',label:t('星（点の痕）','Star (Dot trace)','Estrella (Punto)','Estrela (Ponto)','星星（點狀痕跡）','별 (점 흔적)')},
      {id:'house',label:t('家（直線の痕）','House (Line trace)','Casa (Línea)','Casa (Linha)','房子（直線痕跡）','집 (직선 흔적)')},
      {id:'bear',label:t('熊（波の痕）','Bear (Wave trace)','Oso (Onda)','Urso (Onda)','小熊（波紋痕跡）','곰 (물결 흔적)')},
    ];
    const hintTexts = config.hints;
    const sourceIds = config.sources.map(source => source.id);
    const ready = () => sourceIds.every(id => config.hasClue(id));
    const title = config.title;
    let resolving = false;
    let revealTimer = null;
    function update() {
      if (!config.trigger) return;
      const total = sourceIds.filter(id=>config.hasClue(id)).length;
      config.trigger.textContent = config.isSolved()
        ? t('記憶の照合：解析済み','Memory Link: Done','Memoria: Lista','Memória: Pronta','記憶比對：解析完成','기억 대조: 분석 완료')
        : t(`記憶の照合：断片 ${total}/${sourceIds.length}`,`Memory Link: ${total}/${sourceIds.length}`,`Memoria: ${total}/${sourceIds.length}`,`Memória: ${total}/${sourceIds.length}`,`記憶比對：碎片 ${total}/${sourceIds.length}`,`기억 대조: 단서 ${total}/${sourceIds.length}`);
      config.trigger.classList.toggle('memory-ready',ready()&&!config.isSolved());
    }
    function records() {
      return config.sources.filter(source=>config.hasClue(source.id)).map(source => `<div class="memory-source unlocked"><strong>${source.title}</strong><p>${source.clue}</p></div>`).join('');
    }
    function selectMarkup(value,index) {
      return `<label class="memory-slot"><span>${t(`${index+1} 番目`,`Slot ${index+1}`,`Pos. ${index+1}`,`Pos. ${index+1}`,`第 ${index+1} 個`,`${index+1}번째`)}</span><select data-memory-slot="${index}" aria-label="${t(`${index+1}番目の記号`,`Symbol ${index+1}`,`Símbolo ${index+1}`,`Símbolo ${index+1}`,`第 ${index+1} 個符號`,`${index+1}번째 기호`)}"><option value="">${t('記号を選ぶ','Select symbol','Elegir símbolo','Escolher símbolo','選擇符號','기호 선택')}</option>${symbols.map(s=>`<option value="${s.id}"${value===s.id?' selected':''}>${s.label}</option>`).join('')}</select></label>`;
    }
    function finishedRecord() {
      const lang = window.gameI18n?.getLang?.() || 'ja';
      if (lang === 'ko-KR') {
        return `<div class="memory-analysis-record"><strong>분석 과정 / TRACE CORRELATION</strong><ol><li>아이의 낙서: 점, 직선, 물결 흔적을 별, 집, 곰으로 임시 분류.</li><li>깨진 사진 액자: 왼쪽부터 별, 집, 곰의 위치 관계를 검출. 유리로 인한 좌우 반전을 보정.</li><li>소형 음악 플레이어: 물결 → 직선 → 점의 시간 순서를 복원.</li></ol><p>대조 결과: 곰 → 집 → 별 / 사진 보정: 좌우 반전. 세 가지 분석 기록에서 공통된 배열 순서가 확인되었다.</p><small>잔류 정보를 대조한 결과이며, 그림을 그린 인물이나 기호의 본래 의미를 단정하는 것은 아닙니다.</small></div>`;
      }
      if (lang === 'zh-TW') {
        return `<div class="memory-analysis-record"><strong>解析過程 / TRACE CORRELATION</strong><ol><li>牆上孩童的塗鴉：將點狀、直線與波紋痕跡暫時分類為星星、房子與小熊。</li><li>裂開的相框：由左至右偵測到星星、房子、小熊的位置關係，並修正玻璃造成的左右鏡像反轉。</li><li>小型音樂播放器：還原時間順序為波紋 → 直線 → 點狀。</li></ol><p>比對結果：小熊 → 房子 → 星星 ／ 照片修正：左右反轉。三筆解析紀錄中確認了共通的排列順序。</p><small>此為殘留資訊的比對結果，無法斷定塗鴉者身分或符號原本的涵義。</small></div>`;
      }
      if (lang === 'pt-BR') {
        return `<div class="memory-analysis-record"><strong>REGISTRO DE ANÁLISE / VESTÍGIOS</strong><ol><li>Desenho na parede: traços de ponto, linha e onda classificados provisoriamente como Estrela, Casa e Urso.</li><li>Porta-retrato quebrado: detectado Estrela, Casa, Urso da esq. para a dir. Corrigido o espelhamento lateral do vidro.</li><li>Reprodutor musical: sequência temporal restaurada como Onda → Linha → Ponto.</li></ol><p>Resultado: Urso → Casa → Estrela / Foto: Espelhada (E↔D). Os três registros compartilham a mesma ordem.</p><small>Baseado apenas na correlação de vestígios residuais. Não confirma quem fez as marcas nem seu significado original.</small></div>`;
      }
      if (lang === 'es') {
        return `<div class="memory-analysis-record"><strong>REGISTRO DE ANÁLISIS / TRAZAS</strong><ol><li>Dibujo en la pared: trazos de punto, línea y onda clasificados como Estrella, Casa y Oso.</li><li>Marco roto: detectado Estrella, Casa, Oso de izq. a der. Corregido reflejo lateral del cristal.</li><li>Reproductor: secuencia temporal restaurada como Onda → Línea → Punto.</li></ol><p>Resultado: Oso → Casa → Estrella / Foto: Espejo (I↔D). Los tres registros comparten el mismo orden.</p><small>Solo correlación de trazas residuales. No confirma quién dejó las marcas ni su significado.</small></div>`;
      }
      if (lang === 'en') {
        return `<div class="memory-analysis-record"><strong>ANALYSIS LOG / TRACE CORRELATION</strong><ol><li>Wall Scribble: Tentatively sorted dot, line, and wave traces into Star, House, and Bear.</li><li>Cracked Photo Frame: Detected Star, House, Bear from left to right. Corrected left-right glass reflection.</li><li>Music Player: Restored time order as Wave → Line → Dot.</li></ol><p>Result: Bear → House → Star / Photo: Mirrored (L↔R). All three records share the same sequence.</p><small>Based on residual trace correlation only. Does not confirm who left the marks or their original meaning.</small></div>`;
      }
      return `<div class="memory-analysis-record"><strong>解析過程 / TRACE CORRELATION</strong><ol><li>子供の落書き：点・直線・波の痕跡を星・家・熊に仮分類。</li><li>割れた写真立て：左から星・家・熊の位置関係を検出。ガラスの左右反転を補正。</li><li>小型音楽プレイヤー：波 → 直線 → 点の時間順を復元。</li></ol><p>照合結果：熊 → 家 → 星 ／ 写真補正：左右反転。3つの解析記録に共通する並びが確認された。</p><small>これは残留情報の照合結果です。描いた人物や記号の本来の意味を確定するものではありません。</small></div>`;
    }
    function open(status='') {
      update();
      const complete = config.isSolved();
      const draft = config.getDraft();
      const foundCount = sourceIds.filter(id=>config.hasClue(id)).length;
      const markup = `<div class="eyebrow">SCAN / TRACE CORRELATION</div><h3>${title}</h3><p class="memory-intro">${t('微弱な痕跡を照合する。記号はスキャンで復元した仮の表示であり、背景画像に直接描かれていたものではない。','Correlate faint residual traces. These symbols are tentative scan reconstructions, not markings painted onto the room.','Coteja trazas residuales. Estos símbolos son reconstrucciones del escáner, no marcas pintadas en la pared.','Compare vestígios residuais. Estes símbolos são reconstruções provisórias do scanner, não marcas pintadas no ambiente.','比對微弱的殘留痕跡。這些符號是由掃描還原的暫定標記，並非原本直接畫在背景上的圖案。','미약한 잔류 흔적을 대조한다. 기호는 스캔으로 복원한 임시 표시이며, 배경에 직접 그려져 있던 것은 아니다.')}</p><div class="memory-clue-tools"><button class="btn" id="memoryClueToggle" type="button" aria-expanded="${!ready()||complete}" aria-controls="memoryClueList">${!ready()||complete?t('手掛かりを閉じる','Hide Clues','Ocultar pistas','Ocultar pistas','收合線索','단서 닫기'):t('手掛かりを確認','View Clues','Ver pistas','Ver pistas','查看線索','단서 확인')}</button><span>${t(`取得済み ${foundCount}/3`,`Collected ${foundCount}/3`,`Halladas ${foundCount}/3`,`Encontradas ${foundCount}/3`,`已取得 ${foundCount}/3`,`확보함 ${foundCount}/3`)}</span></div><div class="memory-records" id="memoryClueList" ${ready()&&!complete?'hidden':''}>${records()}</div>${complete?`<div class="memory-success"><strong>${t('TRACE LINK CONFIRMED / 照合完了','TRACE LINK CONFIRMED','CORRELACIÓN CONFIRMADA','CORRELAÇÃO CONFIRMADA','TRACE LINK CONFIRMED / 比對完成','TRACE LINK CONFIRMED / 대조 완료')}</strong><p>${config.reward}</p></div>${finishedRecord()}`:ready()?`<div class="memory-board"><p>${t('写真立ての像は、割れたガラスによって左右が反転している可能性がある。写真の向きを補正し、音の記録と一致する順に3つの記号を選ぼう。','Cracked glass may have flipped the photo left-to-right. Adjust the orientation, then set the 3 symbols to match the audio record.','El cristal roto pudo invertir la foto. Corrige la orientación y ordena los 3 símbolos según la grabación de audio.','O vidro quebrado pode ter espelhado a foto. Corrija a orientação e escolha os 3 símbolos na ordem do áudio.','相框裡的影像可能因玻璃破裂而左右反轉。請修正照片方向，並依聲音紀錄的順序選出 3 個符號。','액자 속 상은 깨진 유리 때문에 좌우가 반전되었을 가능성이 있다. 사진 방향을 보정하고 소리 기록과 일치하는 순서대로 기호 3개를 고르자.')}</p><button class="btn memory-flip" id="memoryFlip" type="button" aria-pressed="${draft.mirror}">${t(`写真の補正：${draft.mirror?'左右反転':'そのまま'}`,`Photo: ${draft.mirror?'Mirrored (L↔R)':'Normal'}`,`Foto: ${draft.mirror?'Espejo (I↔D)':'Normal'}`,`Foto: ${draft.mirror?'Espelhada (E↔D)':'Normal'}`,`照片修正：${draft.mirror?'左右反轉':'維持原狀'}`,`사진 보정: ${draft.mirror?'좌우 반전':'그대로'}`)}</button><div class="memory-slots">${draft.order.map(selectMarkup).join('')}</div><button class="btn primary" id="memorySubmit" type="button">${t('痕跡を照合する','Match Traces','Cotejar trazas','Comparar vestígios','比對痕跡','흔적 대조하기')}</button></div>`:`<p class="memory-pending">${t('照合には3つの対象の調査記録が必要だ。','Inspect all 3 trace sources to begin correlation.','Inspecciona las 3 fuentes para iniciar el cotejo.','Inspecione as 3 fontes para iniciar a comparação.','需要調查全部 3 個對象的紀錄才能進行比對。','대조하려면 대상 3곳의 조사 기록이 필요하다.')}</p>`}<p class="memory-status" id="memoryStatus" role="status">${status}</p>${!complete?`<div class="memory-hint"><button class="btn" id="memoryHint" type="button">${t(`段階ヒントを見る（${Math.min(3,config.getHintLevel()+1)}/3）`,`Hint (${Math.min(3,config.getHintLevel()+1)}/3)`,`Pista (${Math.min(3,config.getHintLevel()+1)}/3)`,`Dica (${Math.min(3,config.getHintLevel()+1)}/3)`,`查看階段提示（${Math.min(3,config.getHintLevel()+1)}/3）`,`단계별 힌트 보기 (${Math.min(3,config.getHintLevel()+1)}/3)`)}</button><p id="memoryHintText"></p></div>`:''}<div class="modalactions"><button class="btn primary" data-close>${t('探索へ戻る','Back','Volver','Voltar','返回探索','탐색으로 돌아가기')}</button></div>`;
      config.openModal(markup);
      // モーダルは成功時や再表示時にも描き直されるため、その都度「戻る」を結び直す。
      const closeButton=document.querySelector('[data-close]');
      if(closeButton)closeButton.onclick=()=>config.closeModal?.();
      const clues=document.getElementById('memoryClueList'),toggle=document.getElementById('memoryClueToggle');
      if(toggle)toggle.onclick=()=>{clues.hidden=!clues.hidden;toggle.setAttribute('aria-expanded',String(!clues.hidden));toggle.textContent=clues.hidden?t('手掛かりを確認','View Clues','Ver pistas','Ver pistas','查看線索','단서 확인'):t('手掛かりを閉じる','Hide Clues','Ocultar pistas','Ocultar pistas','收合線索','단서 닫기');};
      if (complete) return;
      const mirrorButton = document.getElementById('memoryFlip');
      if (mirrorButton) mirrorButton.onclick = () => {
        const current = config.getDraft();
        config.setDraft({ ...current, mirror:!current.mirror });
        open();
      };
      document.querySelectorAll('[data-memory-slot]').forEach(select => select.onchange = () => {
        const current = config.getDraft();
        current.order[Number(select.dataset.memorySlot)] = select.value;
        config.setDraft(current);
      });
      const submit = document.getElementById('memorySubmit');
      if (submit) submit.onclick=()=>{
        if (resolving) return;
        const attempt=config.getDraft();
        if (new Set(attempt.order).size!==3||attempt.order.includes('')) {
          document.getElementById('memoryStatus').textContent=t('同じ記号を重ねず、3つの痕跡を選ぼう。','Pick 3 distinct symbols—no repeats.','Elige 3 símbolos distintos, sin repetir.','Escolha 3 símbolos diferentes, sem repetir.','請選擇 3 個不重複的符號。','같은 기호가 겹치지 않게 흔적 3개를 고르자.');
          return;
        }
        const solved = isMatch(attempt,config.solution);
        if (solved) {
          resolving=true;
          config.onSolved();
          showConfirmation(attempt);
        } else {
          window.gameSfx?.play('error');
          document.getElementById('memoryStatus').textContent=t('……まだ、記録がうまく重ならないみたい。手掛かりをもう一度見直してみよう。','...Still not lining up. Check the clues again.','...Aún no coincide. Revisa las pistas otra vez.','...Ainda não está batendo. Vamos revisar as pistas de novo.','……紀錄好像還沒對上。再重新看一下線索吧。','……아직 기록이 잘 맞지 않는 것 같아. 단서를 다시 한번 살펴보자.');
          submit.classList?.remove('memory-retry');void submit.offsetWidth;submit.classList.add('memory-retry');
        }
      };
      const hint=document.getElementById('memoryHint');
      if (hint) hint.onclick=()=>{
        const next=Math.min(3,config.getHintLevel()+1);
        config.setHintLevel(next);
        document.getElementById('memoryHintText').textContent=hintTexts[next-1];
        hint.textContent=t(`段階ヒントを見る（${Math.min(3,next+1)}/3）`,`Hint (${Math.min(3,next+1)}/3)`,`Pista (${Math.min(3,next+1)}/3)`,`Dica (${Math.min(3,next+1)}/3)`,`查看階段提示（${Math.min(3,next+1)}/3）`,`단계별 힌트 보기 (${Math.min(3,next+1)}/3)`);
      };
    }
    function showConfirmation(attempt) {
      const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||document.body.classList.contains('gm-reduce-motion')||config.shortEffects?.();
      window.gameBgm?.duck(reduced?500:2200);
      window.gameSfx?.play(reduced?'success':'trace');
      const labels={star:t('星','Star','Estrella','Estrela','星星','별'),house:t('家','House','Casa','Casa','房子','집'),bear:t('熊','Bear','Oso','Urso','小熊','곰')};
      const markup=`<div class="memory-link-animation" role="status" aria-live="polite"><div class="eyebrow">ARCHIVE / CORRELATION</div><h3>${title}</h3><p>${t('記録の結びつきを復元しています。','Reconstructing trace correlation...','Reconstruyendo correlación de trazas...','Reconstruindo a correlação dos vestígios...','正在還原紀錄之間的關聯……','기록 간의 연결을 복원하고 있습니다.')}</p><div class="memory-linked-symbols">${attempt.order.map((key,index)=>`<span class="memory-linked-symbol" style="--memory-step:${index}"><small>TRACE ${index+1}</small><strong>${labels[key]}</strong></span>`).join('')}</div><div class="memory-link-line" aria-hidden="true"></div><div class="memory-orientation">${t('写真の補正：左右反転を適用','Photo correction: Mirrored (L↔R) applied','Corrección: Espejo (I↔D) aplicado','Correção: Espelhamento (E↔D) aplicado','照片修正：已套用左右反轉','사진 보정: 좌우 반전 적용됨')}</div><strong class="memory-confirm-title">${t('TRACE LINK CONFIRMED','TRACE LINK CONFIRMED','CORRELACIÓN CONFIRMADA','CORRELAÇÃO CONFIRMADA','TRACE LINK CONFIRMED / 比對完成','TRACE LINK CONFIRMED / 대조 완료')}</strong><p>${t('3つの痕跡が一致しました。','All three traces match.','Las tres trazas coinciden.','Os três vestígios coincidem.','3 項痕跡已完全吻合。','세 가지 흔적이 일치했습니다.')}</p><div class="modalactions"><button class="btn" id="memorySkipConfirm" type="button">${t('演出をスキップ','Skip','Saltar','Pular','略過演出','연출 건너뛰기')}</button></div></div>`;
      config.openModal(markup);
      let finished=false;
      const finish=()=>{if(finished)return;finished=true;clearTimeout(revealTimer);resolving=false;open();};
      document.getElementById('memorySkipConfirm').onclick=finish;
      revealTimer=setTimeout(finish,reduced?100:2200);
    }
    config.trigger?.addEventListener('click',()=>open());
    update();
    return {update,open,records,finishedRecord};
  }
  window.ClueLinkPuzzle={create,isMatch};
})();
