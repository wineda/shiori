/* ドライバ（改修後の UI 用）。
   「シナリオ（何をするか）」は tools/ops.js・tools/harness.js が持ち、
   ここは「この UI でそれをどう行うか（セレクタと手順）」だけを持つ。関数の名前と約束は drivers/old.js と同じ。
   画面を作り直したら、その画面の関数をここで書き直す。

   改修前（old.js）との違い：
   - 起動の目印は <html data-ready="1">（js/main.js）。
   - ナビは .nav-item[data-screen]、日付は ヘッダーの #dayPicker（1 つだけ）。切り替えの完了は __fumi.shell.settled() で待つ。
   - シートは <dialog class="sheet">（[open] が開いている印）。とじるは [data-sheet-close]。
   - お知らせは .toast（文言は .toast-msg。「もとに戻す」は .toast-action）。操作つきのお知らせは次の操作まで残るので、
     各操作の前に片づける（記録は出た瞬間に取っているので、文言の記録には影響しない）。
   - 確認ダイアログは <dialog class="dialog">（本文 .dialog-body、ボタン .dialog-actions button）。
     「まっさらに」「プロンプトを既定に戻す」は確認を「実行する」側で通す。「やめる」側は cancelConfirm()。
   - 取り消しは undo()（出ているお知らせの「もとに戻す」を押す）。 */
const fs=require('fs');

module.exports=function createDriver(page){
  const $=sel=>page.locator(sel);
  const setValue=(sel,value,ev)=>page.evaluate(({sel,value,ev})=>{
    const el=document.querySelector(sel); if(!el) throw new Error('no element: '+sel);
    el.value=value; el.dispatchEvent(new Event(ev||'change',{bubbles:true}));
  },{sel,value,ev});
  const blur=()=>page.evaluate(()=>{ const a=document.activeElement; if(a&&a!==document.body&&a.blur) a.blur(); });
  // 切り替え（画面・日付）の描き直しが済むまで待つ
  // 切り替えの動き（View Transition）が終わるまでも待つ。動きの間は画面の中身が擬似要素の下にあり、
  // その間に押すと Playwright が当たらないとみて送り位置を変えて押し直す（撮るたびに送り位置が変わっていた原因）。
  const settled=async()=>{
    await page.evaluate(()=>window.__fumi.shell.settled());
    await page.waitForFunction(()=>!document.getAnimations().some(a=>a.effect&&String(a.effect.pseudoElement||'').startsWith('::view-transition')), null, {timeout:5000}).catch(()=>{});
  };
  const dismissToast=()=>page.evaluate(()=>{ if(window.__fumi&&window.__fumi.kit) window.__fumi.kit.dismissToast(); });
  const activeScreen=()=>page.evaluate(()=>window.__fumi.shell.getScreen());
  const row=id=>$(`#murmurFeed .murmur[data-id="${id}"]`);
  const echo=(mid,eid)=>row(mid).locator(`.mm-echo[data-eid="${eid}"]`);
  const act=(id,name)=>row(id).locator(`:scope > .mm-acts [data-action="${name}"]`);
  const editor=id=>row(id).locator('.mm-editor');
  const selectEcho=async(mid,eid)=>{ const e=echo(mid,eid); await e.waitFor(); if(!(await e.evaluate(el=>el.classList.contains('is-selected')))) await e.locator('.mm-echo-main').click(); };
  // 呟きの行を選択状態にする（操作アイコンは選択中だけ出る）
  async function select(id){
    const r=row(id);
    await r.waitFor();
    if(!(await r.evaluate(el=>el.classList.contains('is-selected')&&!!el.querySelector(':scope > .mm-acts')))) await r.locator('.mm-text').click();
  }
  // 設定シートの「押すとひらく行」（details）のうち、sel を中に持つものを、外側から順に開く（閉じているものだけ）
  async function openAcc(sel){
    for(;;){
      const n=await page.evaluate(sel=>{
        const el=document.querySelector(sel); if(!el) throw new Error('no element: '+sel);
        const all=[...document.querySelectorAll('#settingsSheet details')];
        return all.findIndex(d=>!d.open&&d!==el&&d.contains(el)&&!d.querySelector(':scope > summary').contains(el));
      },sel);
      if(n<0) return;
      await $('#settingsSheet details').nth(n).locator('> summary').click();
    }
  }
  const sheetOpen=()=>page.evaluate(()=>!!document.querySelector('dialog.sheet[open]'));
  const waitSheetClosed=()=>page.waitForFunction(()=>!document.querySelector('dialog.sheet[open]'), null, {timeout:5000});
  const waitDialog=()=>page.waitForSelector('dialog.dialog[open]', {timeout:5000});
  const waitDialogClosed=()=>page.waitForFunction(()=>!document.querySelector('dialog.dialog'), null, {timeout:5000});
  async function download(trigger){
    const [dl]=await Promise.all([page.waitForEvent('download'), trigger()]);
    const p=await dl.path();
    return {name:dl.suggestedFilename(), text:fs.readFileSync(p,'utf8')};
  }
  async function chooseFile(trigger, file){
    const [fc]=await Promise.all([page.waitForEvent('filechooser'), trigger()]);
    await fc.setFiles(file);
  }
  async function openAngle(id){
    const item=$(`#angleList .angle-item[data-id="${id}"]`);
    await item.waitFor();
    if(!(await item.evaluate(el=>el.open))) await item.locator('> summary').click();
    return item;
  }
  // AI 共有シートが（前回の中身ではなく）今回の中身で開くまで待つ。開く前に記録を集める非同期処理がある。
  // シートの枠は作り置き（index.html）なので、今回の中身を入れ終えた印（data-ready。js/ui/share.js）を待つ。
  // 振り返り：伝言の欄が畳まれていたら、ひらく（あて先・こころみ・文面に触れる前に）
  const openDengon=async()=>{ if(await page.evaluate(()=>{ const b=document.querySelector('#dengonToggle'); return !!b&&b.getClientRects().length>0&&b.getAttribute('aria-expanded')!=='true'; })) await $('#dengonToggle').click(); };
  const bridgeReady=()=>page.waitForSelector('#importSheet[open][data-ready="1"] #bPaste');
  // コピーも共有もできなかったときに出る「コピーできませんでした」の窓（文を選んでコピーする欄つき）を、とじるで閉じる。出ていなければ何もしない
  async function closeCopyFallback(){
    await page.waitForTimeout(250);
    const b=page.locator('dialog.dialog[open]:has(.dialog-copy) [data-cancel]');
    if(await b.count()){ await b.click(); await page.waitForTimeout(250); }
  }
  const PROMPT_ID={draft:'#setPromptDraft',week:'#setPromptWeek',month:'#setPromptMonth',custom:'#setPromptCustom',enikki:'#setPromptEnikki',shitae:'#setPromptShitae'};
  const toastOn=()=>page.evaluate(()=>{ const t=document.querySelector('.toast.is-on .toast-msg'); return t?t.textContent:''; });

  const d={
    name:'new',

    /* ---- 起動・待ち ---- */
    // 起動が終わるまで待つ：画面の取り付けが済み、同期の初期化（この環境では失敗）が済み、最初の動きが終わるまで。
    async waitReady(){
      await page.waitForFunction(()=>document.documentElement.dataset.ready==='1', null, {timeout:15000});
      await page.waitForFunction(()=>{ const b=document.querySelector('#syncLoginBtn'); return b && b.disabled; }, null, {timeout:15000});
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(500);
    },
    // 見た目が落ち着くまで待つ（撮影の前に呼ぶ）：お知らせを片づけ、シートや切り替えの動きが終わるまで。
    async settle(){
      await dismissToast();
      await settled();
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(750);
    },
    // 出たお知らせ（トースト）の文言を、出た順に cb へ渡す。ページを開く前に呼ぶ（再読み込みの後も続く）。
    async watchToasts(cb){
      await page.exposeFunction('__toastSeen', cb);
      await page.addInitScript(()=>{
        new MutationObserver(ms=>{
          for(const m of ms){
            const t=m.target;
            if(t && t.id==='toast' && m.addedNodes.length){ const s=t.querySelector('.toast-msg'); if(s) window.__toastSeen(s.textContent); }
          }
        }).observe(document, {childList:true, subtree:true});
      });
    },
    async toastText(){ return toastOn(); },
    // 出ているお知らせの「もとに戻す」を押す（消す操作の直後に呼ぶ）
    async undo(){ await $('.toast.is-on .toast-action').click(); await page.waitForTimeout(150); },
    // 確認ダイアログを「やめる」で閉じる
    async cancelConfirm(){ await waitDialog(); await $('dialog.dialog [data-cancel]').click(); await waitDialogClosed(); },

    /* ---- 移動 ---- */
    async gotoScreen(name){ await $(`.nav-item[data-screen="${name}"]`).click(); await settled(); await page.waitForTimeout(120); },
    // 呟き・振り返りの選択日を変える（どちらかの画面を開いていること）
    async gotoDay(ds){
      const s=await activeScreen();
      if(s!=='murmur'&&s!=='reflect') await d.gotoScreen('murmur');
      await setValue('#dayPicker', ds, 'change');
      await settled();
      await page.waitForTimeout(120);
    },
    async closeSheets(){
      if(await sheetOpen()){ await $('dialog.sheet[open] [data-sheet-close]').click(); await waitSheetClosed(); await page.waitForTimeout(100); }
    },
    // 表示中の画面を一番下までスクロール（撮影用）
    async scrollToBottom(){ await page.evaluate(()=>{ const s=document.querySelector('.screen.active'); if(s) s.scrollTop=s.scrollHeight; }); },

    /* ---- 呟き ---- */
    async postMurmur(text){ await $('#murmurInput').fill(text); await $('#postBtn').click(); },
    async selectMurmur(id){ await select(id); },
    async editMurmur(id,text){ await select(id); await act(id,'mm-edit').click(); await editor(id).locator('.mm-input').fill(text); await editor(id).locator('[data-action="mm-save"]').click(); },
    async setMurmurTime(id,hhmm){
      await row(id).waitFor();
      await page.evaluate(({id,hhmm})=>{ const t=document.querySelector(`#murmurFeed .murmur[data-id="${id}"] .mm-time-input`); t.value=hhmm; t.dispatchEvent(new Event('change',{bubbles:true})); },{id,hhmm});
    },
    async toggleKokoromi(id){ await select(id); await act(id,'mm-kk').click(); },
    async addTsuishin(id,text){ await select(id); await act(id,'mm-tsn').click(); await editor(id).locator('.mm-input').fill(text); await editor(id).locator('[data-action="mm-save"]').click(); },
    // こころみの結果（「どうだった?」から）
    async addResult(id,text){ await row(id).locator('[data-action="mm-result"]').click(); await editor(id).locator('.mm-input').fill(text); await editor(id).locator('[data-action="mm-save"]').click(); },
    async editEcho(mid,eid,text){ await selectEcho(mid,eid); await echo(mid,eid).locator('[data-action="mm-echo-edit"]').click(); await editor(mid).locator('.mm-input').fill(text); await editor(mid).locator('[data-action="mm-save"]').click(); },
    async deleteEcho(mid,eid){ await selectEcho(mid,eid); await echo(mid,eid).locator('[data-action="mm-echo-del"]').click(); },
    async deleteMurmur(id){ await select(id); await act(id,'mm-del').click(); },
    // 行内の入力欄をひらくだけ（保存しない）：kind は 'edit' | 'tsn' | 'result'
    async openMurmurEditor(id,kind){ if(kind==='result') await row(id).locator('[data-action="mm-result"]').click(); else{ await select(id); await act(id,kind==='tsn'?'mm-tsn':'mm-edit').click(); } await editor(id).locator('.mm-input').waitFor(); },

    /* ---- 届いた文（今日の呟き画面） ---- */
    async letterState(){ return page.evaluate(()=>{ const w=document.querySelector('#dengonLetter'); return (!w||w.hidden)?'none':(w.dataset.state||'none'); }); },
    // 開封（水引をほどく）。演出が終わって便箋が出るまで待つ。
    async openLetter(){ await $('#dgClosed').click(); await page.waitForFunction(()=>document.querySelector('#dengonLetter').dataset.state==='open', null, {timeout:5000}); },
    // 畳んだ一行から読み返す
    async reopenLetter(){ await $('#dgMini').click(); },
    async foldLetter(){ await $('#dgFold').click(); },
    // 返事／こころみの結果を書く（すでにあれば書き直す）
    async replyLetter(text){
      if(!(await page.evaluate(()=>!!document.querySelector('#henjiInput')))){
        const edit=await page.evaluate(()=>!!document.querySelector('#henjiEditBtn'));
        await $(edit?'#henjiEditBtn':'#henjiBtn').click();
      }
      await $('#henjiInput').fill(text); await $('#henjiSave').click();
    },
    // つづきを結ぶ（days は 3 / 7 / 30）
    async relayLetter(days){ await $(`#relayRow .relay-chip[data-d="${days}"]`).click(); },

    /* ---- 振り返り ---- */
    async writeReflection(text){ await $('#reflectInput').fill(text); },
    // あて先：'tomorrow' か 'YYYY-MM-DD'
    async setDengonDest(dest){
      await openDengon();
      if(dest==='tomorrow') await $('#destTomorrow').click();
      else await setValue('#destDate', dest, 'change');
    },
    async setDengonKokoromi(on){
      await openDengon();
      const cur=(await $('#destKokoromi').getAttribute('aria-pressed'))==='true';
      if(cur!==!!on) await $('#destKokoromi').click();
    },
    async writeDengon(text){ await openDengon(); await $('#dengonInput').fill(text); },
    async dengonValue(){ return $('#dengonInput').inputValue(); },
    // 「あしたへ文を出す」
    async saveReflection(){ await $('#saveReflect').click(); },
    // 結ばれている文を解く（宛先日で指す）
    async untieLetter(to){
      const [,m,dd]=to.split('-').map(Number);
      await $('#pendingList .rf-p-item').filter({has:page.locator('.p-to',{hasText:`${m}月${dd}日（`})}).locator('[data-action="rf-p-untie"]').click();
    },
    // 集めた呟き・伝言の欄を畳む／ひらく（見出しを押す）、多い日の「すべて見る」
    async toggleGathered(){ await $('#gToggle').click(); },
    async toggleDengon(){ await $('#dengonToggle').click(); },
    async showAllGathered(){ await $('#gMore').click(); await page.waitForTimeout(100); },
    // 結ばれている文を押して、その日あての欄をひらく（書き直す）
    async editPending(to){ await $(`#pendingList [data-action="rf-p-edit"][data-to="${to}"]`).click(); },
    // 呟きからAI下書き：共有シートを開き、貼り付けて反映（保存はしない）
    async aiDraft(text){ await $('#aiDraftBtn').click(); await bridgeReady(); await $('#bPaste').fill(text); await $('#bConfirm').click(); await waitSheetClosed(); await page.waitForTimeout(100); },

    /* ---- うつろい ---- */
    // period: 'week' | 'month' | 'custom'（custom は range={from,to}）
    async setPeriod(period, range){
      await $(`#uSeg button[data-p="${period}"]`).click();
      if(period==='custom' && range){ await setValue('#uFrom', range.from, 'change'); await setValue('#uTo', range.to, 'change'); }
      await page.waitForTimeout(150);
    },
    // 角度：'base' か角度の id
    async setAngle(id){ await page.selectOption('#uAngle', id); await page.waitForTimeout(150); },
    // AI 共有シートを開く（読み解き。すでに読み解きがあれば「送り直す」から）
    async openInsightBridge(){
      await page.waitForSelector('#uGen, #uRegen');
      await $((await $('#uRegen').count())?'#uRegen':'#uGen').click();
      await bridgeReady();
    },
    // AI 共有シートの「まとめてコピー」（プロンプト＋記録がクリップボードへ）
    async copyBridge(){ await $('#bCopy').click(); await page.waitForTimeout(200); },
    // 呟きからAI下書きの共有シートを開く（振り返り画面で）
    async openDraftBridge(){ await $('#aiDraftBtn').click(); await bridgeReady(); },
    async saveInsight(text){ await d.openInsightBridge(); await $('#bPaste').fill(text); await $('#bConfirm').click(); await waitSheetClosed(); await page.waitForTimeout(100); },
    async keepInsight(){ await $('#uKeep').click(); },
    // 「これまでの読み解き」の i 番目を開く（#insightSheet）
    async openPastInsight(i){ await $('#uPastArea [data-action="u-open"]').nth(i||0).click(); await page.waitForSelector('#insightSheet[open]'); },
    // AI 共有シートの貼り付け欄に入れる（反映はしない）
    async fillBridgePaste(text){ await $('#bPaste').fill(text); },

    /* ---- 文箱 ---- */
    async addFubako(text){ await $('#fbAdd').click(); await $('#fbText').fill(text); await $('#fbSave').click(); await waitSheetClosed(); await page.waitForTimeout(100); },
    async openFubako(id){ await $(`#fbList .fb-card[data-id="${id}"]`).click(); await $('#fbEdit').waitFor(); },
    async editFubako(id, patch){
      await d.openFubako(id); await $('#fbEdit').click();
      if(patch.title!==undefined) await $('#fbTitleIn').fill(patch.title);
      if(patch.text!==undefined) await $('#fbText').fill(patch.text);
      await $('#fbSave').click(); await waitSheetClosed(); await page.waitForTimeout(100);
    },
    async deleteFubako(id){ await d.openFubako(id); await $('#fbDel').click(); await waitSheetClosed(); await page.waitForSelector('.toast.is-on'); await page.waitForTimeout(100); },
    async searchFubako(q){ await $('#fbSearch').fill(q); await page.waitForTimeout(150); },
    // ＋（貼り付けて仕舞う）のシートを開く／便りを開いて「なおす」を押す（どちらも仕舞わない）
    async openFubakoNew(){ await $('#fbAdd').click(); await page.waitForSelector('#fubakoSheet[open] #fbText'); },
    async openFubakoEditor(id){ await d.openFubako(id); await $('#fbEdit').click(); await page.waitForSelector('#fubakoSheet[open] #fbText'); },

    /* ---- 履歴・絵日記 ---- */
    async gotoMonth(ym){
      const [ty,tm]=ym.split('-').map(Number);
      for(let i=0;i<60;i++){
        const t=await $('#calTitle').textContent();
        const mt=t.match(/(\d+)年\s*(\d+)月/); if(!mt) throw new Error('calTitle: '+t);
        const diff=(ty-Number(mt[1]))*12+(tm-Number(mt[2]));
        if(diff===0) return;
        await $(diff<0?'#prevMonth':'#nextMonth').click();
        await page.waitForTimeout(250);   // 月送りの描画（非同期）が終わるのを待つ
      }
      throw new Error('gotoMonth failed: '+ym);
    },
    // 日の詳細（狭い画面＝シート、1100px 以上＝右欄）。記録の無い過去の日も開ける（未来の日は押せない）。
    async openDayDetail(ds){ await $(`#calGrid .cal-day[data-ds="${ds}"]`).click(); await page.waitForTimeout(250); },
    // 表示中の月の絵日記・下絵をひらく
    async openEnikki(){ await $('#enikkiEntry').click(); await page.waitForTimeout(300); },
    // 絵日記／下絵のタブ（あれば）を選ぶ。kind: 'enikki' | 'shitae' | 'duo'
    async selectEnikkiTab(kind){
      const t=$(`[data-action="ek-tab"][data-tab="${kind}"]`);
      if(await t.count()){ await t.click(); await page.waitForTimeout(200); }
    },
    // 画像を取り込む（まだ無ければ「画像を取り込む」、あれば「差し替える」）。file は {name,mimeType,buffer}
    async importImage(kind, file){
      await d.selectEnikkiTab(kind);
      const emptyBtn=kind==='shitae'?'#skImport':'#ekImport';
      const sel=(await $(emptyBtn).count())?emptyBtn:`.ek-foot [data-action="ek-import"][data-kind="${kind==='shitae'?'shitae':'enikki'}"]`;
      await chooseFile(()=>$(sel).click(), file);
      await page.waitForFunction(()=>{ const t=document.querySelector('.toast.is-on .toast-msg'); return t && /貼りました|読み込めません/.test(t.textContent); }, null, {timeout:10000});
    },
    // 下絵の願いを書いて「この願いをAIへ（共有）」（願いが控えられる）
    async shareShitaeWish(text){ await d.selectEnikkiTab('shitae'); await $('#ekWish').fill(text); await $('#skShare').click(); await closeCopyFallback(); },
    // 絵日記の「この月をAIへ（共有）」（その月の絵日記がまだ無いとき）
    async shareEnikki(){ await d.selectEnikkiTab('enikki'); await $('#ekShare').click(); await page.waitForTimeout(300); await closeCopyFallback(); },
    async deleteImage(kind){ await d.selectEnikkiTab(kind); await $('.ek-foot [data-action="ek-del"]').click(); },

    /* ---- 設定 ---- */
    // 設定の入口：スマホ幅はヘッダーの歯車、600px 以上はレールの「設定」
    async openSettings(){
      const rail=await $('#openSettingsRail').isVisible();
      await $(rail?'#openSettingsRail':'#openSettings').click();
      await page.waitForSelector('#settingsSheet[open]');
      await page.waitForTimeout(400);
    },
    // 設定のまとまり（'daily' | 'look' | 'ai' | 'keep' | 'danger'）まで送る／sel を中に持つ「押すとひらく行」をひらく（open=false でとじる）／sel を本文の上端へ（撮影場面と ui-check 用）
    async settingsGoto(section){ await page.evaluate(s=>window.__fumi.shell.openSettings(s), section); await page.waitForTimeout(150); await blur(); },
    async openSettingsFold(sel, open){
      if(open===false) await page.evaluate(sel=>{ const d=document.querySelector(sel).closest('details'); if(d) d.open=false; }, sel);
      else await openAcc(sel);
      await page.waitForTimeout(100);
    },
    async settingsScrollTo(sel){ await page.evaluate(sel=>{ const b=document.querySelector('#settingsBody'), el=document.querySelector(sel); b.scrollTop+=el.getBoundingClientRect().top-b.getBoundingClientRect().top-12; }, sel); await blur(); },
    async toggleReminder(){ await $('#remToggle').click(); },
    async setReminderTime(hhmm){ await setValue('#remTime', hhmm, 'change'); },
    // 見た目：'auto' | 'light' | 'dark'
    async setTheme(v){ await $(`#themeSeg button[data-theme-value="${v}"]`).click(); },
    // key: draft | week | month | custom | enikki | shitae
    async setPrompt(key,text){ const sel=PROMPT_ID[key]; await openAcc(sel); await $(sel).fill(text); await $(sel).blur(); },
    // 「プロンプトを既定に戻す」（確認ダイアログを「既定に戻す」で通す）
    async resetPrompts(){
      await openAcc('#resetPrompts'); await $('#resetPrompts').click();
      await waitDialog(); await $('dialog.dialog .dialog-actions button[data-i="0"]').click(); await waitDialogClosed();
    },
    async addAngle(){ await openAcc('#addAngle'); await $('#addAngle').click(); await blur(); },
    async editAngle(id, patch){
      const item=await openAngle(id);
      if(patch.name!==undefined){ await item.locator('[data-angle="name"]').fill(patch.name); await item.locator('[data-angle="name"]').blur(); await page.waitForTimeout(150); }
      if(patch.text!==undefined){ await item.locator('[data-angle="text"]').fill(patch.text); await item.locator('[data-angle="text"]').blur(); }
    },
    async deleteAngle(id){ const item=await openAngle(id); await blur(); await item.locator('[data-action="st-angle-del"]').click(); },
    // Markdown 書き出し。{name, text} を返す
    async exportMarkdown(from,to){
      await openAcc('#exportBtn');
      await setValue('#exFrom', from, 'change'); await setValue('#exTo', to, 'change');
      return download(()=>$('#exportBtn').click());
    },
    // バックアップ（JSON）書き出し。{name, text} を返す
    async saveBackup(){ await openAcc('#backupBtn'); return download(()=>$('#backupBtn').click()); },
    // バックアップから復元。file は {name,mimeType,buffer}、mode は 'merge' | 'overwrite'。
    // 受け付けられれば {accepted:true, desc}、断られれば {accepted:false, message} を返す。
    async restoreBackup(file, mode){
      await openAcc('#restoreBtn');
      await chooseFile(()=>$('#restoreBtn').click(), file);
      await page.waitForFunction(()=>!!document.querySelector('dialog.dialog[open]') || !!document.querySelector('.toast.is-on'), null, {timeout:5000});
      if(!(await page.evaluate(()=>!!document.querySelector('dialog.dialog[open]')))) return {accepted:false, message:await toastOn()};
      const desc=await $('dialog.dialog .dialog-body').textContent();
      await $(`dialog.dialog .dialog-actions button[data-i="${mode==='overwrite'?1:0}"]`).click();
      await waitDialogClosed();
      return {accepted:true, desc};
    },
    // 「まっさらに」（確認ダイアログを「◯日分をすべて消す」で通す）
    async resetData(){
      await $('#resetData').click();
      await waitDialog(); await $('dialog.dialog .dialog-actions button[data-i="1"]').click(); await waitDialogClosed();
    },

    /* ---- 移動・検索・ビューア・断る分岐（tools/nav.js が使う） ---- */
    // いまの UI の状態（DOM の形に依らない言い方で返す）
    async uiState(){
      return page.evaluate(()=>{
        const f=window.__fumi, st=f.state;
        const vis=e=>!!e&&e.getClientRects().length>0, t=e=>e?e.textContent.replace(/\s+/g,' ').trim():null;
        // いま文字を打てる欄：'murmur'（呟き）| 'search'（ことばで探す）| 'reflect' | 'dengon' | 'other' | null（欄にいない）
        const typing=()=>{ const a=document.activeElement; if(!a||!a.matches('textarea,input:not([type=button]):not([type=checkbox]):not([type=radio]):not([type=file]),select,[contenteditable]')) return null;
          return ({murmurInput:'murmur', searchInput:'search', reflectInput:'reflect', dengonInput:'dengon'})[a.id]||'other'; };
        const sh=document.querySelector('dialog.sheet[open]');
        // 'detail'（日の詳細・絵日記。いまは別々のシートだが、状態としては同じ「履歴の詳細」）| 'import'（AI 共有）| 'fubako' | 'settings'。
        // ことばで探す（#searchSheet）は search / results で表すので、ここでは null
        const isSearch=!!sh&&sh.id==='searchSheet';
        const isDetail=!!sh&&(sh.id==='detailSheet'||sh.id==='enikkiSheet');
        const sheetEl=(!sh||isSearch)?null:isDetail?'detail':sh.id.replace('Sheet','');
        const hd=document.querySelector('#histDate'), dd=sh&&sh.id==='enikkiSheet'?document.querySelector('#enikkiTitle'):document.querySelector('#detailDate');
        return {screen:f.shell.getScreen(), day:f.shell.getDay(),
          sheet:sheetEl, viewer:!!document.querySelector('dialog.viewer[open]'),
          confirm:!!document.querySelector('dialog.dialog[open]'),
          search:isSearch, results:isSearch?document.querySelectorAll('#searchBody .s-item').length:0,
          detail:isDetail?t(dd):vis(hd)?t(hd):null,
          installHint:vis(document.querySelector('#installHint')), typing:typing()};
      });
    },
    // ことばで探す（横断検索のシート）をひらく。ヘッダーに虫めがねの無い画面（振り返りなど）では「/」と同じ知らせで開く
    async openSearch(){
      await blur();
      if(await $('#murmurSearchBtn').isVisible()) await $('#murmurSearchBtn').click();
      else await page.evaluate(()=>window.__fumi.kit.bus.emit('search:open'));
      await page.waitForSelector('#searchSheet[open]'); await page.waitForTimeout(400);
    },
    // ‹ ›（前の日・次の日）。押せないときは何もしない
    async dayStep(n){
      const b=$(n<0?'#dayPrev':'#dayNext');
      if(await b.isDisabled()) return;
      await b.click(); await settled(); await page.waitForTimeout(300);
    },
    async closeViewer(){ await page.keyboard.press('Escape'); await page.waitForFunction(()=>!document.querySelector('dialog.viewer[open]'), null, {timeout:5000}); await page.waitForTimeout(200); },
    // 復元：ファイルを選び、確認で「やめる」
    async cancelRestore(file){
      await openAcc('#restoreBtn');
      await chooseFile(()=>$('#restoreBtn').click(), file);
      await waitDialog(); await $('dialog.dialog [data-cancel]').click(); await waitDialogClosed();
    },
    // 指で払う（CDP で touch を起こす。タッチ端末の表示でだけ使う）。sel の中ほどから (dx, dy) だけ動かす
    async _swipe(sel, dx, dy){
      const p=await page.evaluate(sel=>{ const r=document.querySelector(sel).getBoundingClientRect(); return {x:Math.round(r.left+r.width/2), y:Math.round(r.top+r.height*0.62)}; }, sel);
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:p.x,y:p.y}]});
      for(let i=1;i<=5;i++){ await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.x+dx*i/5,y:p.y+(dy||0)*i/5}]}); await page.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await cdp.detach();
      await page.waitForTimeout(450);
    },
    // 表示中の画面（呟き・振り返り）を払う：dx<0 で次の日、dx>0 で前の日
    async swipeScreen(dx, dy){ await d._swipe('.screen.active', dx, dy); },
    // 履歴の日の詳細（スマホのシート）を払う：前後の日へ
    async swipeDetail(dx){ await d._swipe('#detailSheet', dx, 0); },
    // 検索欄にことばを入れる（結果が出るまで待つ）／i 番目の結果へ飛ぶ
    async typeSearch(q){ await $('#searchInput').fill(q); await page.waitForTimeout(450); },
    async jumpSearch(i){ await $('#searchBody .s-item').nth(i||0).click(); await page.waitForSelector('#searchSheet:not([open])',{state:'attached'}); await settled(); await page.waitForTimeout(900); },
    // 結果を種類でしぼる（'all' | 'murmur' | 'reflect' | 'letter' | 'fubako'）。チップが出ていなければ何もしない
    async filterSearch(kind){ const c=$(`#searchKinds [data-kind="${kind}"]`); if(await c.count()){ await c.click(); await page.waitForTimeout(150); } },
    // 画像ビューアを開く（絵日記・下絵の画像を押す。手書きの原本は画面に出していないので対象外）。画像が無ければ false
    async openImage(){
      const img=$('dialog.sheet[open] .ek-img, #histBody .ek-img').first();
      if(!(await img.count())) return false;
      await img.click(); await page.waitForTimeout(400); return true;
    },
    // 文箱：＋ → 本文を入れて「仕舞う」を押す（閉じるのを待たない。空の本文は断られる）
    async tapSaveFubako(text){ await $('#fbAdd').click(); await $('#fbText').fill(text); await $('#fbSave').click(); await page.waitForTimeout(400); },
    // 書き出し・バックアップのボタンを押すだけ（ダウンロードを待たない。断られる分岐・保存できない環境の確認用）
    async tapExport(from,to){ await openAcc('#exportBtn'); await setValue('#exFrom', from, 'change'); await setValue('#exTo', to, 'change'); await $('#exportBtn').click(); await page.waitForTimeout(500); },
    async tapBackup(){ await openAcc('#backupBtn'); await $('#backupBtn').click(); await page.waitForTimeout(500); },
    // 読み解きの「AI に読み解いてもらう／送り直す」を押すだけ（共有シートが開くのを待たない）
    async tapInsight(){ const b=$('#uGen, #uRegen').first(); await b.click(); await page.waitForTimeout(400); },
    // インストール案内：ブラウザの beforeinstallprompt を起こす（案内は少し経ってから出る）／「追加」を押す
    async fireInstallPrompt(){
      await page.evaluate(()=>{ const e=new Event('beforeinstallprompt',{cancelable:true}); e.prompt=()=>{ window.__prompted=(window.__prompted||0)+1; }; e.userChoice=Promise.resolve({outcome:'accepted'}); window.dispatchEvent(e); });
      await page.waitForTimeout(4600);
    },
    async tapInstallAdd(){ await $('#installAdd').click(); await page.waitForTimeout(300); return page.evaluate(()=>window.__prompted||0); },

    /* ---- 同期（tools/sync-check.js が使う。設定シートを開いていなくても動くこと） ---- */
    // 同期の準備が済んでログインボタンが押せるようになるまで待つ（Firebase を偽物に差し替えたとき用）
    async waitSyncReady(){
      await page.waitForFunction(()=>document.documentElement.dataset.ready==='1', null, {timeout:15000});
      await page.waitForFunction(()=>{ const b=document.querySelector('#syncLoginBtn'), d=document.querySelector('#syncDetail'); return b && !b.disabled && d && !/準備中/.test(d.textContent); }, null, {timeout:15000});
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(500);
    },
    // ログイン／ログアウトのボタンを押す（シートの開閉に依らないよう、要素の click を直接呼ぶ）
    async clickSyncLogin(){ await page.evaluate(()=>document.querySelector('#syncLoginBtn').click()); },
    // 同期の表示（設定の状態欄・ボタン・ヘッダーの雲）
    async syncUi(){
      return page.evaluate(()=>{ const t=s=>{ const e=document.querySelector(s); return e?e.textContent:null; }; const b=document.querySelector('#syncBadge');
        return {status:t('#syncStatus'), detail:t('#syncDetail'), button:t('#syncLoginBtn'), sub:t('#accSyncSub'), badge:b?{on:b.classList.contains('on'), off:b.classList.contains('off'), syncing:b.classList.contains('syncing'), title:b.title}:null}; });
    },
    // いま画面に出ている内容（受信後に描き直されたことの確認用）
    async feedTexts(){ return page.evaluate(()=>[...document.querySelectorAll('#murmurFeed .murmur')].map(el=>el.dataset.id)); },
    async fubakoIds(){ return page.evaluate(()=>[...document.querySelectorAll('#fbList .fb-card')].map(el=>el.dataset.id+':'+el.querySelector('.fb-title').textContent)); },
    async streakText(){ return page.evaluate(()=>document.querySelector('#streakNum').textContent); },
    async reflectionValue(){ return $('#reflectInput').inputValue(); },
    // 届いた文（呟き画面の水引カード）の表示：{state, cap（結びの上の一行）, from（ひらいた便箋の差出人）, text（本文）}
    async arrivedLetter(){
      return page.evaluate(()=>{ const w=document.querySelector('#dengonLetter'), t=s=>{ const e=document.querySelector(s); return e?e.textContent.trim():null; };
        const state=(!w||w.hidden)?'none':(w.dataset.state||'none');
        // cap は目に見えない見出し #ltHead（結ばれたカードの上の一行と同じ文）。from は、こころみの印を除いた差出人の一行
        const from=(()=>{ const e=document.querySelector('#dgFrom'); if(!e) return null; return [...e.children].map(c=>c.textContent.trim()).join(''); })();
        return state==='none'?{state}:{state, cap:t('#ltHead'), from, text:t('#dgText')}; });
    },
    // 結ばれている文（振り返り画面の一覧）：[{to（あて先の一行）, text}]。出ていなければ []
    async pendingLetters(){
      return page.evaluate(()=>{ const w=document.querySelector('#pendingWrap'); if(!w||!w.getClientRects().length) return [];
        return [...document.querySelectorAll('#pendingList .rf-p-item')].map(el=>({to:(el.querySelector('.p-to').textContent+(el.querySelector('.badge')?' こころみ':'')).replace(/\s+/g,' ').trim(), text:el.querySelector('.p-text').textContent})); });
    },
  };
  // 操作の前に、出たままのお知らせを片づける（操作つきのお知らせは次の操作まで残り、下端のボタンに重なることがある）
  const KEEP=new Set(['name','waitReady','waitSyncReady','settle','watchToasts','toastText','undo','syncUi','feedTexts','fubakoIds','streakText','reflectionValue','dengonValue','letterState','clickSyncLogin','arrivedLetter','pendingLetters','uiState','_swipe','closeViewer']);
  for(const k of Object.keys(d)){
    if(KEEP.has(k)||typeof d[k]!=='function') continue;
    const fn=d[k];
    d[k]=async(...a)=>{ await dismissToast(); return fn(...a); };
  }
  return d;
};
