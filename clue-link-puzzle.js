/* Reusable optional clue-linking puzzle; all story facts remain in chapter config. */
(() => {
  'use strict';
  const t = (ja, en, es, pt) => (window.gameI18n?.t ? window.gameI18n.t(ja, en, es, pt) : ja);
  const isMatch = (attempt,solution) => !!attempt?.mirror && Array.isArray(attempt.order)
    && attempt.order.length === solution.length
    && new Set(attempt.order).size === solution.length
    && attempt.order.every((value,index)=>value===solution[index]);
  function create(config) {
    const symbols = [
      {id:'star',label:t('星（点の痕）','Star (Dot trace)','Estrella (Punto)','Estrela (Ponto)')},
      {id:'house',label:t('家（直線の痕）','House (Line trace)','Casa (Línea)','Casa (Linha)')},
      {id:'bear',label:t('熊（波の痕）','Bear (Wave trace)','Oso (Onda)','Urso (Onda)')},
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
        ? t('記憶の照合：解析済み','Memory Link: Done','Memoria: Lista','Memória: Pronta')
        : t(`記憶の照合：断片 ${total}/${sourceIds.length}`,`Memory Link: ${total}/${sourceIds.length}`,`Memoria: ${total}/${sourceIds.length}`,`Memória: ${total}/${sourceIds.length}`);
      config.trigger.classList.toggle('memory-ready',ready()&&!config.isSolved());
    }
    function records() {
      return config.sources.filter(source=>config.hasClue(source.id)).map(source => `<div class="memory-source unlocked"><strong>${source.title}</strong><p>${source.clue}</p></div>`).join('');
    }
    function selectMarkup(value,index) {
      return `<label class="memory-slot"><span>${t(`${index+1} 番目`,`Slot ${index+1}`,`Pos. ${index+1}`,`Pos. ${index+1}`)}</span><select data-memory-slot="${index}" aria-label="${t(`${index+1}番目の記号`,`Symbol ${index+1}`,`Símbolo ${index+1}`,`Símbolo ${index+1}`)}"><option value="">${t('記号を選ぶ','Select symbol','Elegir símbolo','Escolher símbolo')}</option>${symbols.map(s=>`<option value="${s.id}"${value===s.id?' selected':''}>${s.label}</option>`).join('')}</select></label>`;
    }
    function finishedRecord() {
      const lang = window.gameI18n?.getLang?.() || 'ja';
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
      const markup = `<div class="eyebrow">SCAN / TRACE CORRELATION</div><h3>${title}</h3><p class="memory-intro">${t('微弱な痕跡を照合する。記号はスキャンで復元した仮の表示であり、背景画像に直接描かれていたものではない。','Correlate faint residual traces. These symbols are tentative scan reconstructions, not markings painted onto the room.','Coteja trazas residuales. Estos símbolos son reconstrucciones del escáner, no marcas pintadas en la pared.','Compare vestígios residuais. Estes símbolos são reconstruções provisórias do scanner, não marcas pintadas no ambiente.')}</p><div class="memory-clue-tools"><button class="btn" id="memoryClueToggle" type="button" aria-expanded="${!ready()||complete}" aria-controls="memoryClueList">${!ready()||complete?t('手掛かりを閉じる','Hide Clues','Ocultar pistas','Ocultar pistas'):t('手掛かりを確認','View Clues','Ver pistas','Ver pistas')}</button><span>${t(`取得済み ${foundCount}/3`,`Collected ${foundCount}/3`,`Halladas ${foundCount}/3`,`Encontradas ${foundCount}/3`)}</span></div><div class="memory-records" id="memoryClueList" ${ready()&&!complete?'hidden':''}>${records()}</div>${complete?`<div class="memory-success"><strong>${t('TRACE LINK CONFIRMED / 照合完了','TRACE LINK CONFIRMED','CORRELACIÓN CONFIRMADA','CORRELAÇÃO CONFIRMADA')}</strong><p>${config.reward}</p></div>${finishedRecord()}`:ready()?`<div class="memory-board"><p>${t('写真立ての像は、割れたガラスによって左右が反転している可能性がある。写真の向きを補正し、音の記録と一致する順に3つの記号を選ぼう。','Cracked glass may have flipped the photo left-to-right. Adjust the orientation, then set the 3 symbols to match the audio record.','El cristal roto pudo invertir la foto. Corrige la orientación y ordena los 3 símbolos según la grabación de audio.','O vidro quebrado pode ter espelhado a foto. Corrija a orientação e escolha os 3 símbolos na ordem do áudio.')}</p><button class="btn memory-flip" id="memoryFlip" type="button" aria-pressed="${draft.mirror}">${t(`写真の補正：${draft.mirror?'左右反転':'そのまま'}`,`Photo: ${draft.mirror?'Mirrored (L↔R)':'Normal'}`,`Foto: ${draft.mirror?'Espejo (I↔D)':'Normal'}`,`Foto: ${draft.mirror?'Espelhada (E↔D)':'Normal'}`)}</button><div class="memory-slots">${draft.order.map(selectMarkup).join('')}</div><button class="btn primary" id="memorySubmit" type="button">${t('痕跡を照合する','Match Traces','Cotejar trazas','Comparar vestígios')}</button></div>`:`<p class="memory-pending">${t('照合には3つの対象の調査記録が必要だ。','Inspect all 3 trace sources to begin correlation.','Inspecciona las 3 fuentes para iniciar el cotejo.','Inspecione as 3 fontes para iniciar a comparação.')}</p>`}<p class="memory-status" id="memoryStatus" role="status">${status}</p>${!complete?`<div class="memory-hint"><button class="btn" id="memoryHint" type="button">${t(`段階ヒントを見る（${Math.min(3,config.getHintLevel()+1)}/3）`,`Hint (${Math.min(3,config.getHintLevel()+1)}/3)`,`Pista (${Math.min(3,config.getHintLevel()+1)}/3)`,`Dica (${Math.min(3,config.getHintLevel()+1)}/3)`)}</button><p id="memoryHintText"></p></div>`:''}<div class="modalactions"><button class="btn primary" data-close>${t('探索へ戻る','Back','Volver','Voltar')}</button></div>`;
      config.openModal(markup);
      // モーダルは成功時や再表示時にも描き直されるため、その都度「戻る」を結び直す。
      const closeButton=document.querySelector('[data-close]');
      if(closeButton)closeButton.onclick=()=>config.closeModal?.();
      const clues=document.getElementById('memoryClueList'),toggle=document.getElementById('memoryClueToggle');
      if(toggle)toggle.onclick=()=>{clues.hidden=!clues.hidden;toggle.setAttribute('aria-expanded',String(!clues.hidden));toggle.textContent=clues.hidden?t('手掛かりを確認','View Clues','Ver pistas','Ver pistas'):t('手掛かりを閉じる','Hide Clues','Ocultar pistas','Ocultar pistas');};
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
          document.getElementById('memoryStatus').textContent=t('同じ記号を重ねず、3つの痕跡を選ぼう。','Pick 3 distinct symbols—no repeats.','Elige 3 símbolos distintos, sin repetir.','Escolha 3 símbolos diferentes, sem repetir.');
          return;
        }
        const solved = isMatch(attempt,config.solution);
        if (solved) {
          resolving=true;
          config.onSolved();
          showConfirmation(attempt);
        } else {
          window.gameSfx?.play('error');
          document.getElementById('memoryStatus').textContent=t('……まだ、記録がうまく重ならないみたい。手掛かりをもう一度見直してみよう。','...Still not lining up. Check the clues again.','...Aún no coincide. Revisa las pistas otra vez.','...Ainda não está batendo. Vamos revisar as pistas de novo.');
          submit.classList?.remove('memory-retry');void submit.offsetWidth;submit.classList.add('memory-retry');
        }
      };
      const hint=document.getElementById('memoryHint');
      if (hint) hint.onclick=()=>{
        const next=Math.min(3,config.getHintLevel()+1);
        config.setHintLevel(next);
        document.getElementById('memoryHintText').textContent=hintTexts[next-1];
        hint.textContent=t(`段階ヒントを見る（${Math.min(3,next+1)}/3）`,`Hint (${Math.min(3,next+1)}/3)`,`Pista (${Math.min(3,next+1)}/3)`,`Dica (${Math.min(3,next+1)}/3)`);
      };
    }
    function showConfirmation(attempt) {
      const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||document.body.classList.contains('gm-reduce-motion')||config.shortEffects?.();
      window.gameBgm?.duck(reduced?500:2200);
      window.gameSfx?.play(reduced?'success':'trace');
      const labels={star:t('星','Star','Estrella','Estrela'),house:t('家','House','Casa','Casa'),bear:t('熊','Bear','Oso','Urso')};
      const markup=`<div class="memory-link-animation" role="status" aria-live="polite"><div class="eyebrow">ARCHIVE / CORRELATION</div><h3>${title}</h3><p>${t('記録の結びつきを復元しています。','Reconstructing trace correlation...','Reconstruyendo correlación de trazas...','Reconstruindo a correlação dos vestígios...')}</p><div class="memory-linked-symbols">${attempt.order.map((key,index)=>`<span class="memory-linked-symbol" style="--memory-step:${index}"><small>TRACE ${index+1}</small><strong>${labels[key]}</strong></span>`).join('')}</div><div class="memory-link-line" aria-hidden="true"></div><div class="memory-orientation">${t('写真の補正：左右反転を適用','Photo correction: Mirrored (L↔R) applied','Corrección: Espejo (I↔D) aplicado','Correção: Espelhamento (E↔D) aplicado')}</div><strong class="memory-confirm-title">${t('TRACE LINK CONFIRMED','TRACE LINK CONFIRMED','CORRELACIÓN CONFIRMADA','CORRELAÇÃO CONFIRMADA')}</strong><p>${t('3つの痕跡が一致しました。','All three traces match.','Las tres trazas coinciden.','Os três vestígios coincidem.')}</p><div class="modalactions"><button class="btn" id="memorySkipConfirm" type="button">${t('演出をスキップ','Skip','Saltar','Pular')}</button></div></div>`;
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
