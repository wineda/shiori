/* ドライバ（改修前の UI 用）。
   「シナリオ（何をするか）」は tools/ops.js・tools/harness.js が持ち、
   ここは「この UI でそれをどう行うか（セレクタと手順）」だけを持つ。
   画面を作り直したら drivers/new.js 側に同じ名前の関数を書き直す。

   約束：
   - 関数は「操作を始めて、UI 上の完了が見えるところまで」を行う。保存の完了待ちは呼び出し側（lib.waitIdle）。
   - 日付は 'YYYY-MM-DD'、時刻は 'HH:MM'、月は 'YYYY-MM'。呟き・追伸・便り・角度は id で指す。
   - ネイティブの日付・時刻ピッカーは自動操作できないので、値を入れて change を発火させる。 */
const fs=require('fs');

module.exports=function createDriver(page){
  const $=sel=>page.locator(sel);
  const setValue=(sel,value,ev)=>page.evaluate(({sel,value,ev})=>{
    const el=document.querySelector(sel); if(!el) throw new Error('no element: '+sel);
    el.value=value; el.dispatchEvent(new Event(ev||'change',{bubbles:true}));
  },{sel,value,ev});
  const blur=()=>page.evaluate(()=>{ const a=document.activeElement; if(a&&a!==document.body&&a.blur) a.blur(); });
  /* 入力欄にフォーカスがある間、スマホ幅では下タブが隠れている。そのまま画面下端のボタンを押すと、
     押した瞬間にフォーカスが外れて下タブが戻り、クリックが下タブに奪われて保存されない
     （改修前の版の既知の不具合。位置しだいで起きる）。先にフォーカスを外してから押す。 */
  const press=async(loc)=>{ await blur(); await page.waitForTimeout(60); await loc.click(); };
  const activeScreen=()=>page.evaluate(()=>{ const s=document.querySelector('.screen.active'); return s?s.id.replace('screen-',''):''; });
  const row=id=>$(`#murmurFeed .murmur[data-id="${id}"]`);
  const echo=(mid,eid)=>row(mid).locator(`.echo[data-eid="${eid}"]`);
  // 呟きの行を選択状態にする（操作アイコンは選択中だけ出る）
  async function select(id){
    const r=row(id);
    await r.waitFor();
    if(!(await r.evaluate(el=>el.classList.contains('selected')))) await r.locator('.track').click();
  }
  // 設定シートの折りたたみ（details.acc）のうち、sel を含むものを開く
  async function openAcc(sel){
    const idx=await page.evaluate(sel=>{
      const el=document.querySelector(sel); if(!el) throw new Error('no element: '+sel);
      const acc=[...document.querySelectorAll('#settingsSheet details.acc')];
      const i=acc.findIndex(d=>d.contains(el));
      return (i>=0 && !acc[i].open) ? i : -1;
    },sel);
    if(idx>=0) await $('#settingsSheet details.acc').nth(idx).locator('> summary').click();
  }
  async function sheetOpen(){ return page.evaluate(()=>!!document.querySelector('.sheet.show')); }
  async function download(trigger){
    const [dl]=await Promise.all([page.waitForEvent('download'), trigger()]);
    const p=await dl.path();
    return {name:dl.suggestedFilename(), text:fs.readFileSync(p,'utf8')};
  }
  async function chooseFile(trigger, file){
    const [fc]=await Promise.all([page.waitForEvent('filechooser'), trigger()]);
    await fc.setFiles(file);
  }
  async function angleIndex(id){
    // 角度の行は id を持たないので、保存済みの並びから位置を求める
    const i=await page.evaluate(async(id)=>{
      const db=await new Promise((res,rej)=>{ const r=indexedDB.open('shiori'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
      const s=await new Promise((res,rej)=>{ const rq=db.transaction('kv','readonly').objectStore('kv').get('journal:settings'); rq.onsuccess=()=>res(rq.result); rq.onerror=()=>rej(rq.error); });
      db.close();
      return ((s&&s.anglePrompts)||[]).findIndex(a=>a.id===id);
    },id);
    if(i<0) throw new Error('angle not found: '+id);
    return i;
  }
  async function openAngle(id){
    await openAcc('#angleList');
    const item=$('#angleList .angle-item').nth(await angleIndex(id));
    if(!(await item.evaluate(el=>el.open))) await item.locator('> summary').click();
    return item;
  }
  // AI 共有シートが（前回の中身ではなく）今回の中身で開くまで待つ。開く前に記録を集める非同期処理がある。
  const bridgeReady=()=>page.waitForSelector('#importSheet.show #bPaste');
  const PROMPT_ID={draft:'#setPromptDraft',week:'#setPromptWeek',month:'#setPromptMonth',custom:'#setPromptCustom',enikki:'#setPromptEnikki',shitae:'#setPromptShitae'};

  const d={
    name:'old',

    /* ---- 起動・待ち ---- */
    // 起動が終わるまで待つ：日付が出て、同期の初期化（この環境では失敗）が済み、最初のフェードが終わるまで。
    async waitReady(){
      await page.waitForFunction(()=>{ const t=document.querySelector('#todayDate'); return t && t.textContent.trim()!=='—'; }, null, {timeout:15000});
      await page.waitForFunction(()=>{ const b=document.querySelector('#syncLoginBtn'); return b && b.disabled; }, null, {timeout:15000});
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(500);
    },
    // 見た目が落ち着くまで待つ（撮影の前に呼ぶ）：トーストが消え、シートやフェードの動きが終わるまで。
    async settle(){
      await page.waitForFunction(()=>{ const t=document.querySelector('#toast'); return !t || !t.classList.contains('show'); }, null, {timeout:5000}).catch(()=>{});
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(750);
    },
    // 出たお知らせ（トースト）の文言を、出た順に cb へ渡す。ページを開く前に呼ぶ（再読み込みの後も続く）。
    async watchToasts(cb){
      await page.exposeFunction('__toastSeen', cb);
      await page.addInitScript(()=>{
        new MutationObserver(ms=>{
          for(const m of ms){ const t=m.target; if(t && t.id==='toast' && m.addedNodes.length) window.__toastSeen(t.textContent); }
        }).observe(document, {childList:true, subtree:true});
      });
    },
    async toastText(){ return page.evaluate(()=>{ const t=document.querySelector('#toast'); return (t&&t.classList.contains('show'))?t.textContent:''; }); },

    /* ---- 移動 ---- */
    async gotoScreen(name){ await blur(); await $(`.nav button[data-screen="${name}"]`).click(); await page.waitForTimeout(120); },
    // 呟き・振り返りの選択日を変える（どちらかの画面を開いていること）
    async gotoDay(ds){
      const s=await activeScreen();
      if(s!=='murmur'&&s!=='reflect') await d.gotoScreen('murmur');
      await setValue((await activeScreen())==='reflect'?'#dayPickerR':'#dayPicker', ds, 'change');
      await page.waitForTimeout(120);
    },
    async closeSheets(){
      if(await sheetOpen()){ await $('#overlay').click({position:{x:10,y:10}}); await page.waitForTimeout(400); }
    },
    // 表示中の画面を一番下までスクロール（撮影用）
    async scrollToBottom(){ await page.evaluate(()=>{ const s=document.querySelector('.screen.active'); if(s) s.scrollTop=s.scrollHeight; }); },

    /* ---- 呟き ---- */
    async postMurmur(text){ await $('#murmurInput').fill(text); await press($('#postBtn')); },
    async selectMurmur(id){ await select(id); },
    async editMurmur(id,text){ await select(id); await row(id).locator('.act.edit').click(); await row(id).locator('.edit-input').fill(text); await press(row(id).locator('.edit-save')); },
    async setMurmurTime(id,hhmm){
      await row(id).waitFor();
      await page.evaluate(({id,hhmm})=>{ const t=document.querySelector(`#murmurFeed .murmur[data-id="${id}"] .time-picker`); t.value=hhmm; t.dispatchEvent(new Event('change')); },{id,hhmm});
    },
    async toggleKokoromi(id){ await select(id); await row(id).locator('.act.kk').click(); },
    async addTsuishin(id,text){ await select(id); await row(id).locator('.act.tsn').click(); await row(id).locator('.tsn-box .tsn-input').fill(text); await press(row(id).locator('.tsn-box .edit-save')); },
    // こころみの結果（「どうだった?」から）
    async addResult(id,text){ await row(id).locator('.ask-btn').click(); await row(id).locator('.tsn-box .tsn-input').fill(text); await press(row(id).locator('.tsn-box .edit-save')); },
    async editEcho(mid,eid,text){ const e=echo(mid,eid); await e.locator('.echo-meta').click(); await e.locator('.e-edit').click(); await e.locator('.tsn-input').fill(text); await press(e.locator('.edit-save')); },
    async deleteEcho(mid,eid){ const e=echo(mid,eid); await e.locator('.echo-meta').click(); await e.locator('.e-del').click(); },
    async deleteMurmur(id){ await select(id); await row(id).locator('.act.del').click(); },

    /* ---- 届いた文（今日の呟き画面） ---- */
    async letterState(){ return page.evaluate(()=>{ const w=document.querySelector('#dengonLetter'); if(!w||w.style.display==='none') return 'none'; return w.classList.contains('open')?'open':w.classList.contains('folded')?'folded':'closed'; }); },
    // 開封（水引をほどく）。演出が終わって便箋が出るまで待つ。
    async openLetter(){ await $('#dgClosed').click(); await page.waitForFunction(()=>document.querySelector('#dengonLetter').classList.contains('open'), null, {timeout:5000}); },
    // 畳んだ一行から読み返す
    async reopenLetter(){ await $('#dgMini').click(); },
    async foldLetter(){ await $('#dgFold').click(); },
    // 返事／こころみの結果を書く（すでにあれば書き直す）
    async replyLetter(text){
      const edit=await page.evaluate(()=>document.querySelector('#henjiEditBtn').style.display!=='none');
      await $(edit?'#henjiEditBtn':'#henjiBtn').click();
      await $('#henjiInput').fill(text); await press($('#henjiSave'));
    },
    // つづきを結ぶ（days は 3 / 7 / 30）
    async relayLetter(days){ await $(`#relayRow .relay-chip[data-d="${days}"]`).click(); },

    /* ---- 振り返り ---- */
    async writeReflection(text){ await $('#reflectInput').fill(text); },
    // あて先：'tomorrow' か 'YYYY-MM-DD'
    async setDengonDest(dest){
      if(dest==='tomorrow') await $('#destTomorrow').click();
      else await setValue('#destDate', dest, 'change');
    },
    async setDengonKokoromi(on){
      const cur=(await $('#destKokoromi').getAttribute('aria-pressed'))==='true';
      if(cur!==!!on) await $('#destKokoromi').click();
    },
    async writeDengon(text){ await $('#dengonInput').fill(text); },
    async dengonValue(){ return $('#dengonInput').inputValue(); },
    // 「あしたへ文を出す」。入力欄にフォーカスがあると下タブが戻ってきてクリックを奪うので、先に外す。
    async saveReflection(){ await press($('#saveReflect')); },
    // 結ばれている文を解く（宛先日で指す）
    async untieLetter(to){
      const [,m,dd]=to.split('-').map(Number);
      await $('#pendingList .p-item').filter({has:page.locator('.p-to',{hasText:`${m}月${dd}日（`})}).locator('.p-undo').click();
    },
    // 呟きからAI下書き：共有シートを開き、貼り付けて反映（保存はしない）
    async aiDraft(text){ await blur(); await $('#aiDraftBtn').click(); await bridgeReady(); await $('#bPaste').fill(text); await $('#bConfirm').click(); await page.waitForTimeout(400); },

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
    async openDraftBridge(){ await blur(); await $('#aiDraftBtn').click(); await bridgeReady(); },
    async saveInsight(text){ await d.openInsightBridge(); await $('#bPaste').fill(text); await $('#bConfirm').click(); await page.waitForTimeout(400); },
    async keepInsight(){ await $('#uKeep').click(); },

    /* ---- 文箱 ---- */
    async addFubako(text){ await $('#fbAdd').click(); await $('#fbText').fill(text); await $('#fbSave').click(); await page.waitForTimeout(400); },
    async openFubako(id){ await $(`#fbList .fb-card[data-id="${id}"]`).click(); await $('#fbEdit').waitFor(); },
    async editFubako(id, patch){
      await d.openFubako(id); await $('#fbEdit').click();
      if(patch.title!==undefined) await $('#fbTitleIn').fill(patch.title);
      if(patch.text!==undefined) await $('#fbText').fill(patch.text);
      await $('#fbSave').click(); await page.waitForTimeout(400);
    },
    async deleteFubako(id){ await d.openFubako(id); await $('#fbDel').click(); await page.waitForTimeout(400); },
    async searchFubako(q){ await $('#fbSearch').fill(q); },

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
    // 日の詳細（スマホ＝シート、PC＝右欄）。記録のある日だけ開ける。
    async openDayDetail(ds){ await $(`#calGrid .cell[data-ds="${ds}"]`).click(); await page.waitForTimeout(150); },
    // 表示中の月の絵日記・下絵をひらく
    async openEnikki(){ await $('#enikkiEntry').click(); await page.waitForTimeout(300); },
    // 絵日記／下絵のタブ（あれば）を選ぶ。kind: 'enikki' | 'shitae' | 'duo'
    async selectEnikkiTab(kind){
      const t=$(`.ek-tab[data-tab="${kind}"]`);
      if(await t.count()){ await t.click(); await page.waitForTimeout(200); }
    },
    // 画像を取り込む（まだ無ければ「画像を取り込む」、あれば「差し替える」）。file は {name,mimeType,buffer}
    async importImage(kind, file){
      await d.selectEnikkiTab(kind);
      const emptyBtn=kind==='shitae'?'#skImport':'#ekImport';
      const sel=(await $(emptyBtn).count())?emptyBtn:'.ek-act[data-a="rep"]';
      await chooseFile(()=>$(sel).click(), file);
      await page.waitForFunction(()=>{ const t=document.querySelector('#toast'); return t && /貼りました|読み込めません/.test(t.textContent); }, null, {timeout:10000});
    },
    // 下絵の願いを書いて「この願いをAIへ（共有）」（願いが控えられる）
    async shareShitaeWish(text){ await d.selectEnikkiTab('shitae'); await $('#ekWish').fill(text); await $('#skShare').click(); },
    // 絵日記の「この月をAIへ（共有）」（その月の絵日記がまだ無いとき）
    async shareEnikki(){ await d.selectEnikkiTab('enikki'); await $('#ekShare').click(); await page.waitForTimeout(300); },
    async deleteImage(kind){ await d.selectEnikkiTab(kind); await $('.ek-act[data-a="del"]').click(); },

    /* ---- 設定 ---- */
    async openSettings(){ await blur(); await $('#openSettings').click(); await page.waitForTimeout(450); },
    async toggleReminder(){ await $('#remToggle').click(); },
    async setReminderTime(hhmm){ await setValue('#remTime', hhmm, 'change'); },
    // key: draft | week | month | custom | enikki | shitae
    async setPrompt(key,text){ const sel=PROMPT_ID[key]; await openAcc(sel); await $(sel).fill(text); await $(sel).blur(); },
    async resetPrompts(){ await openAcc('#resetPrompts'); await $('#resetPrompts').click(); },
    async addAngle(){ await openAcc('#addAngle'); await $('#addAngle').click(); await blur(); },
    async editAngle(id, patch){
      const item=await openAngle(id);
      if(patch.name!==undefined){ await item.locator('.pf-name').fill(patch.name); await item.locator('.pf-name').blur(); await page.waitForTimeout(150); }
      if(patch.text!==undefined){ await item.locator('.pf-input').fill(patch.text); await item.locator('.pf-input').blur(); }
    },
    async deleteAngle(id){ const item=await openAngle(id); await item.locator('.angle-del').click(); },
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
      await page.waitForFunction(()=>!document.querySelector('#confirmOverlay').hidden || document.querySelector('#toast').classList.contains('show'), null, {timeout:5000});
      if(await page.evaluate(()=>document.querySelector('#confirmOverlay').hidden)) return {accepted:false, message:await d.toastText()};
      const desc=await $('#restoreDesc').textContent();
      await $(mode==='overwrite'?'#restoreOverwrite':'#restoreMerge').click();
      return {accepted:true, desc};
    },
    // 「まっさらに」
    async resetData(){ await $('#resetData').click(); },

    /* ---- 移動・検索・ビューア・断る分岐（tools/nav.js が使う） ---- */
    // いまの UI の状態（DOM の形に依らない言い方で返す）
    async uiState(){
      return page.evaluate(()=>{
        const vis=e=>!!e&&e.getClientRects().length>0, t=e=>e?e.textContent.replace(/\s+/g,' ').trim():null;
        // いま文字を打てる欄：'murmur'（呟き）| 'search'（ことばで探す）| 'reflect' | 'dengon' | 'other' | null（欄にいない）
        const typing=()=>{ const a=document.activeElement; if(!a||!a.matches('textarea,input:not([type=button]):not([type=checkbox]):not([type=radio]):not([type=file]),select,[contenteditable]')) return null;
          return ({murmurInput:'murmur', msearchInput:'search', reflectInput:'reflect', dengonInput:'dengon'})[a.id]||'other'; };
        const sh=document.querySelector('.sheet.show');
        const sheetEl=sh?sh.id.replace('Sheet',''):null;   // 'detail'（日の詳細・絵日記）| 'import'（AI 共有）| 'fubako' | 'settings'
        const hd=document.querySelector('#histDate'), dd=document.querySelector('#detailDate');
        return {screen:(document.querySelector('.screen.active')||{id:''}).id.replace('screen-',''), day:murmurDay,
          sheet:sheetEl, viewer:document.querySelector('#imgViewer').classList.contains('show'),
          confirm:!document.querySelector('#confirmOverlay').hidden,
          search:msearchOpen, results:msearchOpen?document.querySelectorAll('#msearchResults .ms-item').length:0,
          detail:(sh&&sh.id==='detailSheet')?t(dd):vis(hd)?t(hd):null,
          installHint:vis(document.querySelector('#installHint')), typing:typing()};
      });
    },
    // ことばで探す（呟きの横断検索）をひらく
    async openSearch(){ await blur(); await $('#murmurSearchBtn').click(); await page.waitForTimeout(300); },
    // ‹ ›（前の日・次の日）。押せないときは何もしない
    async dayStep(n){
      const r=(await activeScreen())==='reflect'?'R':'';
      const b=$(n<0?'#dayPrev'+r:'#dayNext'+r);
      if(await b.isDisabled()) return;
      await b.click(); await page.waitForTimeout(300);
    },
    async closeViewer(){ await $('#imgViewer').click(); await page.waitForTimeout(300); },
    // 復元：ファイルを選び、確認で「やめる」
    async cancelRestore(file){
      await openAcc('#restoreBtn');
      await chooseFile(()=>$('#restoreBtn').click(), file);
      await page.waitForFunction(()=>!document.querySelector('#confirmOverlay').hidden, null, {timeout:5000});
      await $('#restoreCancel').click(); await page.waitForTimeout(300);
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
    // 履歴の日の詳細（スマホのシート）を払う：前後の記録のある日へ
    async swipeDetail(dx){ await d._swipe('#detailSheet', dx, 0); },
    // 検索欄にことばを入れる（結果が出るまで待つ）／i 番目の結果へ飛ぶ
    async typeSearch(q){ await $('#msearchInput').fill(q); await page.waitForTimeout(450); },
    async jumpSearch(i){ await $('#msearchResults .ms-item').nth(i||0).click(); await page.waitForTimeout(900); },
    // 画像ビューアを開く（絵日記・下絵の画像を押す。手書きの原本は画面に出していないので対象外）。画像が無ければ false
    async openImage(){
      const img=$('.ek-img').first();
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
      await page.waitForFunction(()=>{ const t=document.querySelector('#todayDate'); return t && t.textContent.trim()!=='—'; }, null, {timeout:15000});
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
        const state=(!w||w.style.display==='none')?'none':w.classList.contains('open')?'open':w.classList.contains('folded')?'folded':'closed';
        return state==='none'?{state}:{state, cap:t('#dgCap'), from:t('#dgFrom'), text:t('#dgText')}; });
    },
    // 結ばれている文（振り返り画面の一覧）：[{to（あて先の一行）, text}]。出ていなければ []
    async pendingLetters(){
      return page.evaluate(()=>{ const w=document.querySelector('#pendingWrap'); if(!w||!w.getClientRects().length) return [];
        return [...document.querySelectorAll('#pendingList .p-item')].map(el=>({to:el.querySelector('.p-to').textContent.replace(/\s+/g,' ').trim(), text:el.querySelector('.p-text').textContent})); });
    },
  };
  return d;
};
