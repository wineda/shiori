/* 枠と守りの確認（開発時のみ。新しい UI 用）。時刻は固定（tools/lib.js）。
   使い方: node tools/ui-check.js <appDir> <outDir> [--only=tab,midnight,undo,draft,keys,touch,theme,screens,history,reflect,murmur,settings,polish]

   tab      … Tab を 80 回押しても .app がずれない／閉じたシートの中にフォーカスが入らない（スマホ・タブレット・PC）。
              設定シートを開いた状態でも同じ（フォーカスはシートの中にとどまる）。
   midnight … 23:59 → 00:01：ヘッダーの日付・「›」・日付ピッカーの上限・伝言あて先の下限・呟きの保存先が追従する。
              過去日を見ているときは日を動かさない。書きかけ（振り返り）があるときは追従せず、お知らせから「きょうへ」。
              振り返りと伝言を書いている途中でまたいで出すと、伝言は書いた日から・書いたときのあて先へ出る。
              出さずに「きょうへ」移ると、伝言の控えは新しい「あした」あてに残る。
   undo     … 消す → もとに戻す で IndexedDB が消す前と完全に一致（呟き・追伸・文箱・結びを解く・下絵・角度・プロンプト既定戻し）。
              「まっさらに」「プロンプトを既定に戻す」の確認を「やめる」で閉じると何も変わらない。
              確認の中でバックアップを保存すると注記が差し替わる。
   draft    … 書きかけ（振り返り・呟き・伝言・行内の追伸）が、タブ移動・日付移動・再読み込み・同期受信の描き直しのあとも残る。
              保存すると控えが消える。控えは localStorage の fumi:draft:* だけ（IndexedDB には書かない）。
   history  … 作り直した履歴・ことばで探す・月の絵日記を、キーボードだけ（スマホ幅は指も）で操作する。
              カレンダー（Tab・矢印・読み上げ名・月送りの連打・未来の日）、日の詳細（中身・前後の日・払う・ひらく）、
              絵日記（消す→戻す・取り込み先の月は押した時点・願いの控え）、横断検索（種類・飛び先・上限・はみ出し）、
              ヒートマップの数字のコントラスト（明・暗の実測）、900〜1099px・横向き・768px・320px の収まり。
   keys     … ← → / N / / / Esc / Ctrl+Enter、IME 変換中の Enter で送信しない。
              シート・確認ダイアログの中の Ctrl+Enter は背面の主ボタンを押さない。ヘッダーの検索ボタンは呟きと履歴だけ。
   touch    … 指で払う日めくり（向き・誤爆しない条件）、シートを下へ引いて閉じる／背面を押して閉じる（スマホ幅・指の操作は模擬）。
              ソフトキーボード相当（表示領域を縮めて模擬）：下タブを畳む／下端の主ボタンを押すと保存される／下りると戻る。
              ピンチ拡大中は下タブを畳まない。
   theme    … 見た目の切替が効き、再読み込み後も保たれる。
   screens  … 作り直した画面（うつろい・文箱・AI 共有シート）を、キーボードだけで操作する（PC。スマホ幅でも Tab の届く先を確かめる）。
              Tab だけで全操作に届く／Enter・Space・Ctrl+Enter・Esc で一通り操作できる／シートを閉じるとフォーカスが元の所へ戻る／
              AI 共有シート：貼りかけは閉じても残る・保存先は開いた時点の期間で決まる・共有できない環境でコピーが 1 つ・共有とコピーの文面は同じ／
              読み解き：のこす・入れ替えてもとに戻す・文箱に仕舞う（同じ本文は重ねない）・これまでの読み解きを開く／
              文箱：探す（/ ・Esc）・開く・なおす（書きかけは閉じても残る・やめるは戻せる）・仕舞う（空は断る）・消す → もとに戻す／
              同期受信の描き直しで、書いている欄・貼りかけを上書きしない。読んでいる便りは新しい中身になる／
              レールのキー操作の手引きが画面ごとに変わる。
   reflect  … 作り直した振り返り（js/ui/reflect.js）を、キーボードだけで操作する（PC）。構成と見出し／Tab の届く先／畳む・ひらく／
              書きかけ → 出す → 状態の表示／伝言の書き換え規則（触れない・同じに戻す・あて先だけ変える＝不変、印だけ変える＝その 1 通だけ、
              空にする＝取り消し、伝言だけで出す）／壊れた日付を受け取らない／結ばれている文（ひらく・解く → もとに戻す）／
              AI 下書きの置き換え → もとに戻す／同期受信で上書きしない／過去日（late・source）／呟きの多い日・無い日／
              0時またぎで「出しました」と言わない／保存バーの置き場所とお知らせの位置（スマホ・PC・320px・横向き）／44px・12px・コントラスト（明・暗）。
   settings … 作り直した設定（js/ui/settings.js）を、キーボードだけで操作する（PC）。構成と見出し／Tab の届く先／リマインド・見た目／
              お願いの文（控え → 欄を離れると保存・お知らせなし・空は既定に戻る）／同期受信で書いている欄を上書きしない／
              角度（足す・名前を空に・消す → もとに戻す）／プロンプトを既定に戻す（確認の文・やめる・もとに戻す）／
              バックアップ（最後に保存した日）・Markdown・復元をやめる／日々の記録をすべて消す（確認の文・消える範囲は journal:day:* だけ）／
              書きかけの復旧（読み直し → ひらくと欄へ戻す → 離れると保存）・同期の受信と書きかけ・同じ id の角度・確認の二重・狭くて低い表示／雲からの入口／スマホ全画面・320px・横向き・タブレット（44px・12px・はみ出し）／コントラスト（明・暗）。
   polish   … 完成版レビューの指摘の直し（runPolish の冒頭コメント）。既定に戻したあとの編集・古い書きかけと届いた文・日めくりの距離と断る状態・
              伝言が無いときの知らせ・移った先のフォーカス・絵日記の右の欄と ← →・文言・設定の近道・無効になったボタンのフォーカス・
              お知らせへの Tab と Ctrl+Z・入力欄の輪・消したあとのフォーカス・manifest・一文字のキーの入切・見出しの段・時刻の読み上げ名・
              ヘッダーの中央・ロゴの傍線・選択中の hover・窓の動きの時間・保存庫を開けない・書き込みの失敗・コピーの失敗・core に DOM なし・道具の重複。
   結果は <outDir>/ui-check.json。1 つでも NG なら終了コード 1。 */
const fs=require('fs'), path=require('path');
const L=require('./lib.js');
const {buildSeed}=require('./seed.js');
const createDriver=require('./drivers/new.js');

const {pos,opt}=L.parseArgs(process.argv.slice(2));
const appDir=path.resolve(pos[0]||path.join(__dirname,'..'));
const outDir=path.resolve(pos[1]||'out-ui-check');
const only=opt.only?new Set(String(opt.only).split(',')):null;
const results=[], errors=[];
const check=(group,name,ok,detail)=>{ results.push({group,name,ok:!!ok,detail}); console.log((ok?'[ OK ] ':'[ NG ] ')+group+': '+name+(detail!==undefined?' … '+(typeof detail==='string'?detail:JSON.stringify(detail)):'')); };
const D=n=>L.shiftDay(L.TODAY,n);
const seed=buildSeed(L.TODAY);
const raw=x=>JSON.stringify(x);   // キーの並びまで含めた比較
// 値として同じか（キーの並びは見ない。dump はキーを並べ替えて返すので、seed と比べるときはこちら）
const canon=x=>Array.isArray(x)?x.map(canon):(x&&typeof x==='object')?Object.keys(x).sort().reduce((o,k)=>(o[k]=canon(x[k]),o),{}):x;
const sameVal=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));

async function open(browser, base, o){
  o=o||{};
  const ctx=await L.newContext(browser,{view:o.view||'phone',dsf:1});
  if(o.now){ ctx.__now=o.now; await ctx.clock.setFixedTime(o.now); }
  const page=await ctx.newPage();
  L.collectErrors(page, o.label||'ui-check', errors);
  await L.seedPage(page, base, o.seed||seed);
  await page.goto(base+'/index.html');
  const d=createDriver(page);
  await d.waitReady();
  return {ctx,page,d};
}
const settled=page=>page.evaluate(()=>window.__fumi.shell.settled());
const focusInfo=page=>page.evaluate(()=>{
  const a=document.activeElement, app=document.querySelector('.app');
  const closed=a&&a.closest?a.closest('dialog:not([open])'):null;
  return {tag:a?a.tagName+(a.id?'#'+a.id:''):'', inClosedSheet:!!closed, visible:!!(a&&(a===document.body||a.getClientRects().length)),
    inOpenDialog:!!(a&&a.closest&&a.closest('dialog[open]')), appTop:app.scrollTop, appLeft:app.scrollLeft, docTop:document.documentElement.scrollTop, bodyTop:document.body.scrollTop};
});

async function runTab(browser, base){
  for(const view of ['phone','tablet','pc']){
    const {ctx,page}=await open(browser, base, {view, label:'tab-'+view});
    const closedRendered=await page.evaluate(()=>[...document.querySelectorAll('dialog')].filter(d=>!d.open&&d.getClientRects().length).map(d=>d.id));
    check('tab', view+': 閉じているシートは描画されていない', closedRendered.length===0, closedRendered);
    let bad=[], stops=new Set();
    for(let i=0;i<80;i++){
      await page.keyboard.press('Tab');
      const f=await focusInfo(page);
      stops.add(f.tag);
      if(f.inClosedSheet||!f.visible||f.appTop||f.appLeft||f.docTop||f.bodyTop) bad.push({i,...f});
    }
    check('tab', view+': Tab 80 回（.app はずれず、閉じたシートに入らない）', bad.length===0, bad.length?bad.slice(0,3):'止まった所 '+stops.size+' 種');
    // 設定シートを開いて Tab 80 回：フォーカスはシートの中
    await page.evaluate(()=>window.__fumi.shell.openSettings());
    await page.waitForSelector('#settingsSheet[open]'); await page.waitForTimeout(400);
    bad=[];
    for(let i=0;i<80;i++){
      await page.keyboard.press('Tab');
      const f=await focusInfo(page);
      // シートの端まで行くと、いったんブラウザの枠（body）へ出てから戻る。背面の要素に入らなければよい。
      if((!f.inOpenDialog&&f.tag!=='BODY')||f.appTop||f.docTop) bad.push({i,...f});
    }
    check('tab', view+': 設定シートを開いて Tab 80 回（背面に出ない・.app はずれない）', bad.length===0, bad.slice(0,3));
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
    const back=await focusInfo(page);
    check('tab', view+': Esc で閉じ、フォーカスが開いた側へ戻る', !back.inClosedSheet&&back.appTop===0, back.tag);
    await ctx.close();
  }
}

async function runMidnight(browser, base){
  const at=(d,h,m)=>new Date(d+'T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':00+09:00').getTime();
  const head=page=>page.evaluate(()=>({date:document.querySelector('#dayDate').textContent, rel:document.querySelector('#dayRel').textContent,
    nextDisabled:document.querySelector('#dayNext').disabled, todayHidden:document.querySelector('#dayToday').hidden, pickerMax:document.querySelector('#dayPicker').max,
    destMin:document.querySelector('#destDate').min, day:window.__fumi.shell.getDay(), todayKey:window.__fumi.todayKey, feedLabel:document.querySelector('#feedLabel').textContent}));
  const tomorrow=D(1), dayAfter=D(2);
  // 1) きょうを見ている：戻ってきたとき（focus）に追従。書きかけの呟きは付いていき、保存先は新しい「きょう」
  {
    const {ctx,page,d}=await open(browser, base, {now:at(L.TODAY,23,59), label:'midnight-1'});
    const before=await head(page);
    check('midnight','23:59 の表示', before.rel==='きょう'&&before.nextDisabled&&before.pickerMax===L.TODAY, before);
    await page.locator('#murmurInput').fill('日付をまたぐ呟き');
    await L.advance(ctx, 2*60000);
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await settled(page);
    const after=await head(page);
    check('midnight','00:01：ヘッダーが新しい「きょう」に追従', after.day===tomorrow&&after.todayKey===tomorrow&&after.rel==='きょう'&&after.nextDisabled&&after.todayHidden, after);
    check('midnight','00:01：日付ピッカーの上限・伝言あて先の下限', after.pickerMax===tomorrow&&after.destMin===dayAfter, {pickerMax:after.pickerMax, destMin:after.destMin});
    check('midnight','書きかけの呟きは残る', (await page.locator('#murmurInput').inputValue())==='日付をまたぐ呟き');
    await page.locator('#postBtn').click();
    const dump=await L.waitIdle(page);
    const m=((dump['journal:day:'+tomorrow]||{}).murmurs||[]).find(x=>x.text==='日付をまたぐ呟き');
    const inOld=((dump['journal:day:'+L.TODAY]||{}).murmurs||[]).some(x=>x.text==='日付をまたぐ呟き');
    check('midnight','呟きは新しい「きょう」に、いまの時刻で入る', !!m&&m.time==='00:01'&&!m.late&&!inOld, m);
    await ctx.close();
  }
  // 2) 時計だけ進んで、なにも起きないうちに「のこす」：押した瞬間の日付で決まる
  {
    const {ctx,page}=await open(browser, base, {now:at(L.TODAY,23,59), label:'midnight-2'});
    await page.locator('#murmurInput').fill('押した瞬間の呟き');
    await L.advance(ctx, 2*60000);
    await page.locator('#postBtn').click();
    const dump=await L.waitIdle(page);
    const m=((dump['journal:day:'+tomorrow]||{}).murmurs||[]).find(x=>x.text==='押した瞬間の呟き');
    const h=await head(page);
    check('midnight','追従の前に「のこす」：新しい「きょう」に入り、表示も追従', !!m&&m.time==='00:01'&&!m.late&&h.day===tomorrow, {m, day:h.day});
    await ctx.close();
  }
  // 3) なにもしなくても、一定間隔の数え直しで追従する
  {
    const {ctx,page}=await open(browser, base, {now:at(L.TODAY,23,59), label:'midnight-3'});
    await L.advance(ctx, 2*60000);
    await page.waitForFunction(t=>window.__fumi.shell.getDay()===t, tomorrow, {timeout:20000}).catch(()=>{});
    const h=await head(page);
    check('midnight','タイマーだけで追従（20 秒以内）', h.day===tomorrow&&h.rel==='きょう', h);
    await ctx.close();
  }
  // 4) 過去日を見ている：日は動かさず、相対の表示と「›」だけ更新
  {
    const {ctx,page,d}=await open(browser, base, {now:at(L.TODAY,23,59), label:'midnight-4'});
    await d.gotoDay(D(-1));
    const b=await head(page);
    await L.advance(ctx, 2*60000);
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await settled(page);
    const a=await head(page);
    check('midnight','過去日を見ているときは日を動かさない', b.rel==='きのう'&&a.day===D(-1)&&a.rel==='2日前'&&!a.nextDisabled&&!a.todayHidden&&a.pickerMax===tomorrow, {before:b.rel, after:a});
    await ctx.close();
  }
  // 5) 振り返りを書いている途中：追従せず知らせる。「きょうへ」で移り、書きかけは元の日に残る
  {
    const {ctx,page,d}=await open(browser, base, {now:at(L.TODAY,23,59), label:'midnight-5'});
    await d.gotoScreen('reflect');
    await page.locator('#reflectInput').fill('またぐ前に書いていた振り返り');
    await L.advance(ctx, 2*60000);
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await settled(page);
    const a=await head(page);
    const toast=await d.toastText();
    check('midnight','書きかけがあるときは追従せず、知らせる', a.day===L.TODAY&&a.rel==='きのう'&&toast==='日付が変わりました', {day:a.day, rel:a.rel, toast});
    check('midnight','書きかけの振り返りはそのまま', (await page.locator('#reflectInput').inputValue())==='またぐ前に書いていた振り返り');
    await d.undo();   // お知らせの操作（ここでは「きょうへ」）を押す
    await settled(page);
    const c=await head(page);
    check('midnight','「きょうへ」で新しい「きょう」へ', c.day===tomorrow&&c.rel==='きょう', c.day);
    await d.gotoDay(L.TODAY);
    check('midnight','元の日に戻ると、書きかけが残っている', (await page.locator('#reflectInput').inputValue())==='またぐ前に書いていた振り返り');
    await ctx.close();
  }
  // 6) 振り返りと伝言を書いている途中でまたぎ、そのまま出す：伝言は、書いた日から・書いたときのあて先（その翌日）へ出る
  {
    const {ctx,page,d}=await open(browser, base, {now:at(L.TODAY,23,59), label:'midnight-6'});
    await d.gotoScreen('reflect');
    await page.locator('#reflectInput').fill('またぐ前に書いた振り返り');
    await page.locator('#dengonInput').fill('またぐ前に書いた伝言');
    const lettersBefore=(await L.waitIdle(page))['journal:letters'].length;
    await L.advance(ctx, 2*60000);
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await settled(page);
    const ui=await page.evaluate(()=>({dengonShown:document.querySelector('#dengonInput').getClientRects().length>0, dengon:document.querySelector('#dengonInput').value, note:document.querySelector('#destNote').textContent, min:document.querySelector('#destDate').min, drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:dengon')).sort()}));
    check('midnight','またいでも、書いている日の伝言の欄・あて先・控えはそのまま', ui.dengonShown&&ui.dengon==='またぐ前に書いた伝言'&&ui.min===tomorrow&&ui.drafts.every(k=>k.endsWith(':'+tomorrow))&&ui.drafts.includes('fumi:draft:dengon:'+tomorrow)&&ui.note.includes('きょう届きます'), ui);
    await d.saveReflection();
    const db=await L.waitIdle(page);
    const day=db['journal:day:'+L.TODAY], mine=db['journal:letters'].filter(l=>l.text==='またぐ前に書いた伝言');
    check('midnight','またいでから出す：振り返りは書いた日に（late なし）、伝言は書いた日から翌日あてに 1 通', !!day.reflection&&day.reflection.text==='またぐ前に書いた振り返り'&&!day.reflection.late&&!db['journal:day:'+tomorrow]&&mine.length===1&&mine[0].from===L.TODAY&&mine[0].to===tomorrow&&db['journal:letters'].every(l=>/^\d{4}-\d{2}-\d{2}$/.test(l.to))&&new Set(db['journal:letters'].map(l=>l.to)).size===db['journal:letters'].length, {reflection:day.reflection, mine, letters:lettersBefore+' → '+db['journal:letters'].length});
    const after=await page.evaluate(()=>({dengonShown:document.querySelector('#dengonInput').getClientRects().length>0, held:window.__fumi.state.heldDay, drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:')), min:document.querySelector('#destDate').min}));
    check('midnight','出し終えたら、その日はふつうの過去日に戻る（控えも残らない）', !after.dengonShown&&!after.held&&after.drafts.length===0&&after.min===dayAfter, after);
    await page.evaluate(()=>window.__fumi.shell.gotoToday()); await settled(page);
    await d.gotoScreen('murmur');
    // 結ばれたままのカードは本文を画面に出さない（ひらくまで）。どの文のカードかは、画面の状態と記録で見る
    const arrived=await d.arrivedLetter();
    const which=await page.evaluate(()=>{ const st=window.__fumi.state.dengonState, l=st&&window.__fumi.LETTERS.find(x=>x.to===st.to); return l?{to:l.to, text:l.text}:null; });
    check('midnight','出した伝言は、新しい「きょう」に届いている（結ばれたまま。本文は画面に出ていない）', arrived.state==='closed'&&arrived.text===null&&!!which&&which.to===tomorrow&&which.text==='またぐ前に書いた伝言', {arrived, which});
    await ctx.close();
  }
  // 7) またいだあと出さずに「きょうへ」移る：伝言の控えは捨てず、新しい「あした」あてに残る
  {
    const {ctx,page,d}=await open(browser, base, {now:at(L.TODAY,23,59), label:'midnight-7'});
    await d.gotoScreen('reflect');
    await page.locator('#dengonInput').fill('出さなかった伝言');
    await L.advance(ctx, 2*60000);
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await settled(page);
    await page.evaluate(()=>window.__fumi.shell.gotoToday()); await settled(page);
    const ui=await page.evaluate(()=>({day:window.__fumi.shell.getDay(), dengon:document.querySelector('#dengonInput').value, drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:dengon')).sort(), held:window.__fumi.state.heldDay}));
    check('midnight','出さずに「きょうへ」：伝言の控えは新しい「あした」あてに残る', ui.day===tomorrow&&ui.dengon==='出さなかった伝言'&&ui.drafts.every(k=>k.endsWith(':'+dayAfter))&&ui.drafts.includes('fumi:draft:dengon:'+dayAfter)&&!ui.held, ui);
    await ctx.close();
  }
  // 返事を書いている途中で 0 時：便箋と欄は消えない → 保存できる → 片づいたら新しい「きょう」へ
  {
    const one=JSON.parse(JSON.stringify(seed)); one['journal:letters']=[{from:D(-1),to:L.TODAY,text:'一通だけ',ts:5}];
    const {ctx,page,d}=await open(browser, base, {now:at(L.TODAY,23,58), label:'midnight-reply', seed:one});
    await d.openLetter(); await page.waitForTimeout(200); await page.locator('#henjiBtn').click(); await page.locator('#henjiInput').click(); await page.keyboard.type('真夜中に書いている返事');
    await L.advance(ctx, 12*60000);
    await page.evaluate(()=>{ document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }); await settled(page); await page.waitForTimeout(300);
    const m1=await page.evaluate(()=>({today:window.__fumi.todayKey, day:window.__fumi.shell.getDay(), hidden:document.querySelector('#dengonLetter').hidden, v:(document.querySelector('#henjiInput')||{}).value, active:document.activeElement.id, draft:window.__fumi.kit.draft.get('henji:2026-12-12')}));
    check('midnight','返事を書いている途中で 0 時：便箋も欄も残り、フォーカスも欄のまま（きのうを映したまま・控えも残る）', m1.today===tomorrow&&m1.day===L.TODAY&&!m1.hidden&&m1.v==='真夜中に書いている返事'&&m1.active==='henjiInput'&&m1.draft==='真夜中に書いている返事', m1);
    await page.keyboard.type('。つづき'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(300); await settled(page); await page.waitForTimeout(300);
    const db=await L.waitIdle(page);
    const m2=await page.evaluate(()=>({day:window.__fumi.shell.getDay(), rel:document.querySelector('#dayRel').textContent, state:document.querySelector('#dengonLetter').hidden?'none':document.querySelector('#dengonLetter').dataset.state, drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:')), focusBody:document.activeElement===document.body}));
    const rp=db['journal:letters'][0].reply;
    check('midnight','そのまま返事をのこせる → 片づいたら新しい「きょう」へ追従（控えは消える・フォーカスは body に落ちない）', !!rp&&rp.text==='真夜中に書いている返事。つづき'&&m2.day===tomorrow&&m2.rel==='きょう'&&m2.drafts.length===0&&!m2.focusBody, {rp, m2});
    await ctx.close();
  }
  // 途中で日を移った・読み直した：書きかけの返事がある文は、既読がきのうでも畳んだ一行で辿れる
  {
    const one=JSON.parse(JSON.stringify(seed)); one['journal:letters']=[{from:D(-1),to:L.TODAY,text:'一通だけ',ts:5}];
    const {ctx,page,d}=await open(browser, base, {now:at(L.TODAY,23,58), label:'midnight-reply-trace', seed:one});
    await d.openLetter(); await page.waitForTimeout(200); await page.locator('#henjiBtn').click(); await page.locator('#henjiInput').fill('辿れるはずの返事');
    await L.advance(ctx, 12*60000);
    await page.reload(); await d.waitReady(); await page.waitForTimeout(300);
    const t1=await page.evaluate(()=>({day:window.__fumi.shell.getDay(), state:document.querySelector('#dengonLetter').hidden?'none':document.querySelector('#dengonLetter').dataset.state, label:(document.querySelector('#dgMiniLabel')||{}).textContent}));
    const before=raw(await L.waitIdle(page));
    await page.locator('#dgMini').click(); await page.waitForTimeout(200);
    const t2=await page.evaluate(()=>({v:(document.querySelector('#henjiInput')||{}).value}));
    check('midnight','返事の書きかけを残して 0 時を過ぎ、読み直す：新しいきょうに畳んだ一行「（書きかけの返事）」が出て、ひらくと欄に戻る（読み返しでは書き込まない）', t1.day===tomorrow&&t1.state==='folded'&&/書きかけの返事/.test(t1.label||'')&&t2.v==='辿れるはずの返事'&&raw(await L.waitIdle(page))===before, {t1,t2});
    await ctx.close();
  }
  // 行内の欄を開いたまま 0 時 → 保存：新しい「きょう」へ追従し、次の呟きは新しいきょうに実時刻で入る
  {
    const {ctx,page,d}=await open(browser, base, {now:at(L.TODAY,23,58), label:'midnight-editor'});
    const T=[...seed['journal:day:'+L.TODAY].murmurs].sort((a,b)=>b.ts-a.ts);
    await page.locator('#murmurInput').fill('入力欄の書きかけ');
    await d.openMurmurEditor(T[0].id,'edit'); await page.locator('#murmurFeed .mm-editor textarea').fill('またいで直す');
    await L.advance(ctx, 12*60000);
    await page.evaluate(()=>{ document.dispatchEvent(new Event('visibilitychange')); }); await settled(page); await page.waitForTimeout(300);
    const e1=await page.evaluate(()=>({day:window.__fumi.shell.getDay(), ed:!!document.querySelector('#murmurFeed .mm-editor textarea')}));
    await page.locator('#murmurFeed .mm-editor [data-action="mm-save"]').click(); await page.waitForTimeout(300); await settled(page); await page.waitForTimeout(300);
    const e2=await page.evaluate(()=>({day:window.__fumi.shell.getDay(), rel:document.querySelector('#dayRel').textContent, label:document.querySelector('#feedLabel').textContent, input:document.querySelector('#murmurInput').value, drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:')).sort()}));
    await page.locator('#postBtn').click(); await page.waitForTimeout(300);
    const db=await L.waitIdle(page);
    const old=db['journal:day:'+L.TODAY].murmurs, neu=(db['journal:day:'+tomorrow]||{murmurs:[]}).murmurs;
    check('midnight','行内の欄を開いたまま 0 時：欄は残り、きのうを映したまま → 保存は開いた日（きのう）へ', e1.day===L.TODAY&&e1.ed&&old.find(m=>m.id===T[0].id).text==='またいで直す'&&old.length===T.length, e1);
    check('midnight','欄を閉じたら新しい「きょう」へ追従（入力欄の書きかけも付いてくる）→ 次の呟きは新しいきょうに実時刻で入る（late・✎ にならない）', e2.day===tomorrow&&e2.rel==='きょう'&&e2.label==='きょうの呟き'&&e2.input==='入力欄の書きかけ'&&e2.drafts.join()==='fumi:draft:murmur:'+tomorrow&&neu.length===1&&neu[0].text==='入力欄の書きかけ'&&neu[0].time==='00:10'&&!neu[0].late, {e2, neu});
    await ctx.close();
  }
}

async function runUndo(browser, base){
  const {ctx,page,d}=await open(browser, base, {label:'undo'});
  const todayMurmurs=[...seed['journal:day:'+L.TODAY].murmurs];
  const withEcho=todayMurmurs.find(m=>(m.echoes||[]).length);
  const plain=todayMurmurs.find(m=>!(m.echoes||[]).length&&!m.kokoromi);
  const pending=seed['journal:letters'].filter(l=>l.to>L.TODAY).sort((a,b)=>a.to<b.to?-1:1)[0];
  async function roundTrip(name, del, prep){
    if(prep) await prep();
    const before=await L.waitIdle(page);
    await del();
    const mid=await L.waitIdle(page);
    const changed=raw(mid)!==raw(before);
    await d.undo();
    const after=await L.waitIdle(page);
    check('undo', name+'：消す → もとに戻す で完全に一致', changed&&raw(after)===raw(before), changed?(raw(after)===raw(before)?'消えたことも確認':L.diff(before,after,5)):'消えていない');
  }
  await roundTrip('呟き（追伸つき）', ()=>d.deleteMurmur(withEcho.id));
  await roundTrip('呟き', ()=>d.deleteMurmur(plain.id));
  await roundTrip('追伸', ()=>d.deleteEcho(withEcho.id, withEcho.echoes[0].id));
  await roundTrip('結びを解く', ()=>d.untieLetter(pending.to), async()=>{ await d.gotoScreen('reflect'); await d.scrollToBottom(); });
  await roundTrip('文箱の便り', ()=>d.deleteFubako('f1'), ()=>d.gotoScreen('fubako'));
  await roundTrip('下絵', ()=>d.deleteImage('shitae'), async()=>{ await d.gotoScreen('history'); await d.openEnikki(); });
  await d.closeSheets();
  await d.openSettings();
  await roundTrip('読み解きの角度', ()=>d.deleteAngle('d1'));
  await roundTrip('プロンプトを既定に戻す', ()=>d.resetPrompts(), ()=>d.setPrompt('week','書き換えたお願い文'));
  // 確認ダイアログを「やめる」で閉じると、何も変わらない
  {
    const before=await L.waitIdle(page);
    await page.evaluate(()=>window.__fumi.kit.dismissToast());
    await page.locator('#resetData').click();
    const body=await page.locator('dialog.dialog .dialog-body').textContent();
    const btn=await page.locator('dialog.dialog .dialog-actions button[data-i="1"]').textContent();
    await d.cancelConfirm();
    const after=await L.waitIdle(page);
    const days=Object.keys(before).filter(k=>k.startsWith('journal:day:')).length;
    check('undo','「まっさらに」は確認を挟み、消える量を示す', body.includes(days+' 日分')&&btn.includes(days+' 日分'), btn);
    check('undo','「まっさらに」を「やめる」と何も変わらない', raw(after)===raw(before));
    await page.locator('#resetData').click();
    await page.waitForSelector('dialog.dialog[open]');
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.querySelector('dialog.dialog'));
    check('undo','「まっさらに」の確認を Esc で閉じても何も変わらない', raw(await L.waitIdle(page))===raw(before));
    // 確認の中で「先にバックアップを保存する」→ 注記が「まだ保存していません」のままにならない
    await page.locator('#resetData').click();
    await page.waitForSelector('dialog.dialog[open]');
    const note0=await page.locator('dialog.dialog .dialog-note').textContent();
    const [dl]=await Promise.all([page.waitForEvent('download'), page.locator('dialog.dialog .dialog-actions button[data-i="0"]').click()]);
    await dl.path(); await page.waitForTimeout(200);
    const note1=await page.locator('dialog.dialog .dialog-note').textContent();
    check('undo','「まっさらに」の確認の中でバックアップを保存すると、注記が差し替わる', /まだ/.test(note0)&&/保存しました/.test(note1)&&!/まだ/.test(note1)&&await page.evaluate(()=>!!localStorage.getItem('fumi:lastBackupAt'))&&await page.evaluate(()=>!!document.querySelector('dialog.dialog[open]')), {before:note0, after:note1});
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.querySelector('dialog.dialog'));
    check('undo','　（バックアップの保存だけでは何も消えない）', raw(await L.waitIdle(page))===raw(before));
  }
  await ctx.close();
}

async function runDraft(browser, base){
  const {ctx,page,d}=await open(browser, base, {label:'draft'});
  const idb0=await L.waitIdle(page);
  const R='書きかけの振り返り。まだ出していない。', M='書きかけの呟き', G='書きかけの伝言', T='書きかけの追伸';
  const val=sel=>page.locator(sel).inputValue();
  const refresh=async()=>{ await page.evaluate(()=>window.__fumi.settingsUi.syncRefreshUI()); await page.waitForTimeout(100); };
  const todayMurmurs=[...seed['journal:day:'+L.TODAY].murmurs].sort((a,b)=>b.ts-a.ts);
  // 呟き（入力欄）と行内の追伸
  await page.locator('#murmurInput').fill(M);
  await d.openMurmurEditor(todayMurmurs[0].id,'tsn');
  await page.locator('#murmurFeed .mm-editor .mm-input').fill(T);
  await refresh();
  check('draft','同期受信の描き直し：行内の追伸（入力中）が残る', (await page.locator('#murmurFeed .mm-editor .mm-input').count())===1&&(await val('#murmurFeed .mm-editor .mm-input'))===T);
  check('draft','同期受信の描き直し：呟きの入力欄が残る', (await val('#murmurInput'))===M);
  // 振り返りと伝言
  await d.gotoScreen('reflect');
  await page.locator('#reflectInput').fill(R);
  await d.setDengonDest(D(5));
  await page.locator('#dengonInput').fill(G);
  await refresh();
  check('draft','同期受信の描き直し：振り返り・伝言（入力中）が残る', (await val('#reflectInput'))===R&&(await val('#dengonInput'))===G);
  await page.evaluate(()=>document.activeElement&&document.activeElement.blur());
  await refresh();
  check('draft','同期受信の描き直し：フォーカスを外していても残る', (await val('#reflectInput'))===R&&(await val('#dengonInput'))===G);
  await d.gotoScreen('history'); await d.gotoScreen('reflect');
  check('draft','タブ移動のあとも残る（振り返り・伝言）', (await val('#reflectInput'))===R&&(await val('#dengonInput'))===G);
  await d.gotoDay(D(-1));
  const other=await val('#reflectInput');
  await d.gotoDay(L.TODAY);
  check('draft','日付移動：別の日には紛れず、戻ると残っている', other!==R&&(await val('#reflectInput'))===R&&(await val('#dengonInput'))===G, {otherDay:other.slice(0,12)});
  await d.gotoScreen('murmur');
  check('draft','タブ移動のあとも残る（呟き・行内の追伸）', (await val('#murmurInput'))===M&&(await val('#murmurFeed .mm-editor .mm-input'))===T);
  const ls=await L.dumpLS(page);
  const draftKeys=Object.keys(ls).filter(k=>k.startsWith('fumi:draft:')).sort();
  check('draft','控えは localStorage の fumi:draft:* だけ（IndexedDB は変わらない）', draftKeys.length>=4&&raw(await L.waitIdle(page))===raw(idb0), draftKeys);
  // 再読み込み
  await page.reload();
  await d.waitReady();
  check('draft','再読み込みのあとも残る（呟き・行内の追伸）', (await val('#murmurInput'))===M&&(await page.locator('#murmurFeed .mm-editor .mm-input').count())===1&&(await val('#murmurFeed .mm-editor .mm-input'))===T);
  await d.gotoScreen('reflect');
  check('draft','再読み込みのあとも残る（振り返り・伝言とあて先）', (await val('#reflectInput'))===R&&(await val('#dengonInput'))===G&&(await page.evaluate(()=>window.__fumi.state.dengonDest))===D(5));
  // 保存すると控えが消える
  await d.saveReflection();
  await L.waitIdle(page);
  await d.gotoScreen('murmur');
  await page.locator('#murmurFeed .mm-editor [data-action="mm-save"]').click();
  await L.waitIdle(page);
  await page.locator('#postBtn').click();
  const dump=await L.waitIdle(page);
  const left=Object.keys(await L.dumpLS(page)).filter(k=>k.startsWith('fumi:draft:'));
  const day=dump['journal:day:'+L.TODAY];
  check('draft','保存すると控えが消え、内容は記録に入る', left.length===0&&day.reflection.text===R&&day.murmurs.some(m=>m.text===M)&&day.murmurs.some(m=>(m.echoes||[]).some(e=>e.text===T))&&dump['journal:letters'].some(l=>l.to===D(5)&&l.text===G), left);
  await ctx.close();
}

async function runKeys(browser, base){
  const {ctx,page,d}=await open(browser, base, {view:'pc', label:'keys'});
  const day=()=>page.evaluate(()=>window.__fumi.shell.getDay());
  await page.evaluate(()=>document.activeElement&&document.activeElement.blur());
  await page.keyboard.press('ArrowLeft'); await settled(page);
  const d1=await day();
  await page.keyboard.press('ArrowRight'); await settled(page);
  const d2=await day();
  await page.keyboard.press('ArrowRight'); await settled(page);
  check('keys','← → で日をめくる（きょうより先へは行かない）', d1===D(-1)&&d2===L.TODAY&&(await day())===L.TODAY, {d1,d2});
  await page.locator('#murmurInput').fill('やじるしは文字の移動');
  await page.keyboard.press('ArrowLeft'); await settled(page);
  check('keys','入力中は ← → で日をめくらない', (await day())===L.TODAY);
  await page.locator('#murmurInput').fill('');
  await d.gotoScreen('utsuroi');
  await page.keyboard.press('n'); await settled(page); await page.waitForTimeout(100);
  check('keys','N：どの画面からでも呟きの入力欄へ', await page.evaluate(()=>window.__fumi.shell.getScreen()==='murmur'&&document.activeElement.id==='murmurInput'));
  await page.keyboard.type('キーでのこす');
  // IME の変換中の Enter では送信しない
  await page.evaluate(()=>document.querySelector('#murmurInput').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,isComposing:true,bubbles:true,cancelable:true})));
  const mid=await L.waitIdle(page);
  const sentEarly=mid['journal:day:'+L.TODAY].murmurs.some(m=>m.text==='キーでのこす');
  await page.keyboard.press('Control+Enter');
  const dump=await L.waitIdle(page);
  check('keys','Ctrl+Enter でのこす（IME の変換中は送信しない）', !sentEarly&&dump['journal:day:'+L.TODAY].murmurs.some(m=>m.text==='キーでのこす'));
  await page.evaluate(()=>document.activeElement&&document.activeElement.blur());
  await d.gotoScreen('history');
  await page.keyboard.press('/'); await settled(page); await page.waitForTimeout(100);
  const s1=await page.evaluate(()=>({screen:window.__fumi.shell.getScreen(), open:window.__fumi.state.msearchOpen, active:document.activeElement.id}));
  await page.keyboard.press('Escape'); await page.waitForFunction(()=>!document.querySelector('dialog.sheet[open]'), null, {timeout:3000}).catch(()=>{});
  const s2=await page.evaluate(()=>window.__fumi.state.msearchOpen);
  await d.gotoScreen('murmur');
  check('keys','/ で「ことばで探す」をひらき（画面は変えない）、Esc で閉じる', s1.screen==='history'&&s1.open&&s1.active==='searchInput'&&!s2, s1);
  // 行は Tab で届き、Enter で選べる
  const first=page.locator('#murmurFeed .murmur').first();
  await first.locator('.mm-text').focus(); await page.keyboard.press('Enter');
  const sel=await first.evaluate(el=>el.classList.contains('is-selected'));
  await page.keyboard.press('Escape');
  check('keys','呟きの行：Enter で選び、Esc で解く', sel&&!(await first.evaluate(el=>el.classList.contains('is-selected'))));
  await d.gotoScreen('history');
  const cell=page.locator(`#calGrid .cal-day[data-ds="${D(-1)}"]`);
  await cell.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  check('keys','カレンダーの日：Enter でひらく', (await page.locator('#histDate').textContent()).startsWith((Number(D(-1).slice(5,7)))+'月'), await page.locator('#histDate').textContent());
  // 設定の欄はフォーカスが外れたときに保存する。入力したまま Esc で閉じても保存されること
  await d.openSettings();
  await page.locator('#settingsSheet summary',{hasText:'今週の読み解き'}).click();
  await page.locator('#setPromptWeek').fill('Esc の前に書いたお願い文');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
  check('keys','設定：入力したまま Esc で閉じても保存される', (await L.waitIdle(page))['journal:settings'].promptWeek==='Esc の前に書いたお願い文');
  // シート・確認ダイアログの中の Ctrl+Enter は、背面の画面の主ボタンを押さない
  await d.gotoDay(L.TODAY);
  await d.gotoScreen('reflect');
  await page.locator('#reflectInput').fill('背面にある書きかけの振り返り');
  const behind=raw(await L.waitIdle(page));
  await d.openSettings();
  await page.evaluate(()=>document.querySelectorAll('#settingsSheet details').forEach(x=>{ x.open=true; }));
  await page.focus('#setPromptDraft'); await page.keyboard.press('Control+Enter');
  await page.focus('#remTime'); await page.keyboard.press('Meta+Enter');
  await page.focus('#resetData'); await page.keyboard.press('Control+Enter');
  const inSheet=raw(await L.waitIdle(page));
  await page.locator('#resetData').click();
  await page.waitForSelector('dialog.dialog[open]');
  await page.keyboard.press('Control+Enter');
  const inDialog=raw(await L.waitIdle(page));
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('dialog.dialog'));
  check('keys','シート・確認ダイアログの中の Ctrl/⌘+Enter は背面の主ボタンを押さない（IndexedDB 不変）', inSheet===behind&&inDialog===behind&&(await page.locator('#reflectInput').inputValue())==='背面にある書きかけの振り返り', {sheet:inSheet===behind, dialog:inDialog===behind});
  await d.closeSheets();
  await page.locator('#reflectInput').fill('');
  // シートの中に主ボタンがあるときは、それが押される（文箱に仕舞う）
  await d.gotoScreen('fubako');
  await page.locator('#fbAdd').click(); await page.waitForSelector('#fubakoSheet[open] #fbText');
  await page.locator('#fbText').fill('Ctrl+Enter で仕舞う便り'); await page.keyboard.press('Control+Enter');
  check('keys','シートの中の主ボタンは Ctrl+Enter で押せる（文箱に仕舞う）', (await L.waitIdle(page))['journal:fubako'].some(n=>n.text==='Ctrl+Enter で仕舞う便り'));
  await d.closeSheets();
  // ヘッダーの虫めがねは、呟きと履歴だけ
  const lens={};
  for(const sc of ['murmur','reflect','history','utsuroi','fubako']){ await d.gotoScreen(sc); lens[sc]=await page.locator('#murmurSearchBtn').isVisible(); }
  check('keys','ヘッダーの検索ボタンは呟きと履歴だけ', lens.murmur&&lens.history&&!lens.reflect&&!lens.utsuroi&&!lens.fubako, lens);
  await d.gotoScreen('murmur');
  // 続けて押す（マウス）：切り替えの動きの最中でも取りこぼさない
  await d.gotoDay(L.TODAY);
  const pb=await page.locator('#dayPrev').boundingBox();
  for(let i=0;i<5;i++){ await page.mouse.click(pb.x+pb.width/2, pb.y+pb.height/2); await page.waitForTimeout(100); }
  await settled(page);
  check('keys','‹ を続けて 5 回クリックすると 5 日戻る', (await day())===D(-5), await day());
  await ctx.close();
}

// 指の動きは CDP の Input.dispatchTouchEvent で起こす（touch と pointer の両方のイベントが出る）
async function runTouch(browser, base){
  const {ctx,page,d}=await open(browser, base, {label:'touch'});
  const cdp=await ctx.newCDPSession(page);
  const drag=async(x1,y1,x2,y2,steps,stepMs)=>{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x1,y:y1}]});
    for(let i=1;i<=(steps||6);i++){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x1+(x2-x1)*i/(steps||6), y:y1+(y2-y1)*i/(steps||6)}]});
      await page.waitForTimeout(stepMs||16);
    }
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForTimeout(80);
  };
  const day=()=>page.evaluate(()=>window.__fumi.shell.getDay());
  const feed=await page.locator('#murmurFeed').boundingBox();
  const y=Math.min(feed.y+120, 700);
  await drag(60,y,300,y+6); await settled(page);
  const a=await day();
  await drag(300,y,60,y+6); await settled(page);
  const b=await day();
  await drag(300,y,60,y+6); await settled(page);
  const c=await day();
  check('touch','日めくり：右へ払うと前の日、左へ払うと次の日（きょうより先へは行かない）', a===D(-1)&&b===L.TODAY&&c===L.TODAY, {a,b,c});
  await drag(200,y,290,y+200); await settled(page);
  const v=await day();
  await drag(200,y,240,y); await settled(page);
  check('touch','日めくり：斜め・短い動きではめくらない', v===L.TODAY&&(await day())===L.TODAY);
  const box=await page.locator('#murmurInput').boundingBox();
  await drag(box.x+20,box.y+box.height/2,box.x+280,box.y+box.height/2); await settled(page);
  check('touch','日めくり：入力欄の上から払ってもめくらない', (await day())===L.TODAY);
  // 続けて払う・続けて押す：切り替えの動きの最中でも取りこぼさない
  await drag(60,y,300,y+6); await drag(60,y,300,y+6); await drag(60,y,300,y+6); await settled(page);
  check('touch','日めくり：続けて 3 回払うと 3 日戻る', (await day())===D(-3), await day());
  await d.gotoDay(L.TODAY);
  const pb=await page.locator('#dayPrev').boundingBox();
  for(let i=0;i<5;i++){ await page.touchscreen.tap(pb.x+pb.width/2, pb.y+pb.height/2); await page.waitForTimeout(120); }
  await settled(page);
  check('touch','‹ を続けて 5 回押すと 5 日戻る（動きの最中の押下を取りこぼさない）', (await day())===D(-5), await day());
  await d.gotoDay(L.TODAY);
  for(const t of ['reflect','history','utsuroi','fubako','murmur','history']){
    const r=await page.locator(`.nav-item[data-screen="${t}"]`).boundingBox();
    await page.touchscreen.tap(r.x+r.width/2, r.y+r.height/2); await page.waitForTimeout(100);
  }
  await settled(page);
  check('touch','タブを続けて 6 回押すと最後に押した画面になる', (await page.evaluate(()=>window.__fumi.shell.getScreen()))==='history');
  // 切り替えの動き（View Transition）は本文の器だけを取り込む
  const vt=await page.evaluate(async()=>{
    if(typeof document.startViewTransition!=='function') return null;
    const names=()=>[...new Set(document.getAnimations().map(a=>a.effect&&a.effect.pseudoElement).filter(Boolean))].sort();
    // 動きが始まるまで少し待ちながら、出てきた名前を集める
    const watch=async()=>{ const seen=new Set(); for(let i=0;i<20;i++){ await new Promise(r=>requestAnimationFrame(r)); names().forEach(n=>seen.add(n)); } return [...seen].sort(); };
    document.querySelector('.nav-item[data-screen="murmur"]').click();
    const tab=await watch();
    await window.__fumi.shell.settled(); await new Promise(r=>setTimeout(r,500));
    document.querySelector('#dayPrev').click();
    const dayv=await watch();
    await window.__fumi.shell.settled(); await new Promise(r=>setTimeout(r,500));
    return {tab, day:dayv, after:names(), attr:document.documentElement.dataset.vt||''};
  });
  check('touch','切り替えの動き：タブは本文の器、日めくりは日付の下だけ（ページ全体は取り込まない）', !vt||(vt.tab.some(n=>n.includes('(main)'))&&vt.day.some(n=>n.includes('(day-body)'))&&![...vt.tab,...vt.day].some(n=>n.includes('(root)'))&&vt.after.length===0&&vt.attr===''), vt||'View Transition 非対応');
  await d.gotoDay(L.TODAY);
  // シート：見出しを下へ引いて閉じる／少しだけ引いて離すと戻る／背面を押して閉じる
  await d.gotoScreen('history');
  await d.openDayDetail(D(-1));
  await page.waitForSelector('#detailSheet[open]'); await page.waitForTimeout(450);
  let h=await page.locator('#detailSheet .sheet-head').boundingBox();
  await drag(h.x+80,h.y+12,h.x+80,h.y+42,6,60); await page.waitForTimeout(450);
  const stay=await page.evaluate(()=>{ const el=document.querySelector('#detailSheet'); return {open:el.open, translate:el.style.translate, cls:el.className}; });
  check('touch','シート：少し引いて離すと元に戻る', stay.open&&!stay.translate&&stay.cls==='sheet', stay);
  h=await page.locator('#detailSheet .sheet-head').boundingBox();
  await drag(h.x+80,h.y+12,h.x+80,h.y+260,8,16);
  await page.waitForFunction(()=>!document.querySelector('dialog[open]'), null, {timeout:3000}).catch(()=>{});
  const gone=await page.evaluate(()=>({open:document.querySelector('#detailSheet').open, rects:document.querySelector('#detailSheet').getClientRects().length, sheet:window.__fumi.kit.sheetOpen()}));
  check('touch','シート：見出しを下へ引くと閉じる', !gone.open&&gone.rects===0&&!gone.sheet, gone);
  await d.openDayDetail(D(-1));
  await page.waitForSelector('#detailSheet[open]'); await page.waitForTimeout(450);
  const top=(await page.locator('#detailSheet').boundingBox()).y;
  await page.touchscreen.tap(195, Math.max(4, top/2));
  await page.waitForFunction(()=>!document.querySelector('dialog[open]'), null, {timeout:3000}).catch(()=>{});
  check('touch','シート：背面を押すと閉じる', !(await page.evaluate(()=>document.querySelector('#detailSheet').open)), {sheetTop:top});
  await d.openDayDetail(D(-1));
  await page.waitForSelector('#detailSheet[open]'); await page.waitForTimeout(450);
  const body=await page.locator('#detailSheet .sheet-body').boundingBox();
  await page.touchscreen.tap(body.x+body.width/2, body.y+body.height/2);
  await page.waitForTimeout(400);
  check('touch','シート：中身を押しても閉じない', await page.evaluate(()=>document.querySelector('#detailSheet').open));
  await d.closeSheets();
  await runKeyboardShrink(browser, base);
  await ctx.close();
}

async function runTheme(browser, base){
  const {ctx,page,d}=await open(browser, base, {label:'theme'});
  const read=()=>page.evaluate(()=>({attr:document.documentElement.dataset.theme||'', ls:localStorage.getItem('fumi:theme'), paper:getComputedStyle(document.documentElement).getPropertyValue('--paper').trim(),
    meta:[...document.querySelectorAll('meta[name="theme-color"]')].map(m=>m.content), pressed:[...document.querySelectorAll('#themeSeg button')].filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.themeValue)}));
  const a=await read();
  await d.openSettings();
  await d.setTheme('dark');
  const b=await read();
  check('theme','「暗い」：色と theme-color が切り替わり、fumi:theme に控える', b.attr==='dark'&&b.ls==='dark'&&b.paper!==a.paper&&b.meta.every(c=>c===b.meta[0])&&b.pressed.join()==='dark', b);
  await page.reload(); await d.waitReady();
  const c=await read();
  check('theme','再読み込みのあとも保たれる', c.attr==='dark'&&c.paper===b.paper&&c.pressed.join()==='dark', c);
  await d.openSettings();
  await d.setTheme('auto');
  const e=await read();
  check('theme','「端末に合わせる」で控えを消す', e.attr===''&&e.ls===null&&e.paper===a.paper, e);
  await ctx.close();
}

/* 作り直した画面（うつろい・文箱・AI 共有シート）：キーボードだけの操作と守り */
async function runScreens(browser, base){
  const G='screens';
  const desc=`(()=>{ const a=document.activeElement; if(!a||a===document.body) return 'BODY';
    if(a.id) return '#'+a.id; const ds=a.dataset||{};
    if(ds.action) return '['+ds.action+(ds.key?':'+ds.key:ds.id?':'+ds.id:ds.p?':'+ds.p:'')+']';
    if(ds.screen) return 'nav:'+ds.screen; if(a.hasAttribute('data-sheet-close')) return '[close]';
    return a.tagName.toLowerCase()+(a.className&&typeof a.className==='string'?'.'+a.className.split(' ')[0]:''); })()`;
  const active=page=>page.evaluate(desc);
  // Tab を n 回押して、止まった所を集める
  const tabStops=async(page,n)=>{ const out=[]; for(let i=0;i<n;i++){ await page.keyboard.press('Tab'); const x=await active(page); if(!out.includes(x)) out.push(x); } return out; };
  // Tab だけで sel まで行く（行けたら true）
  const tabTo=async(page,sel,max)=>{ for(let i=0;i<(max||70);i++){ if(await page.evaluate(sel=>{ const a=document.activeElement; return !!(a&&a.matches&&a.matches(sel)); }, sel)) return true; await page.keyboard.press('Tab'); } return false; };
  const key=async(page,k,ms)=>{ await page.keyboard.press(k); await page.waitForTimeout(ms||350); };
  const sheetId=page=>page.evaluate(()=>{ const s=document.querySelector('dialog.sheet[open]:not(.is-closing)'); return s?s.id:null; });
  const waitClosed=page=>page.waitForFunction(()=>!document.querySelector('dialog.sheet[open]'), null, {timeout:5000});
  const toastNow=page=>page.evaluate(()=>{ const t=document.querySelector('.toast.is-on .toast-msg'); return t?t.textContent:''; });
  const st=page=>page.evaluate(()=>window.__fumi.state);
  const lsDraft=(page,k)=>page.evaluate(k=>window.__fumi.kit.draft.get(k), k);
  const WK='journal:insight:week:'+L.TODAY, MK='journal:insight:month:'+L.TODAY;

  /* ---------- うつろい・AI 共有シート（PC・キーボードだけ） ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'screens-utsuroi'});
    const clips=[];
    await page.evaluate(()=>{ window.__clips=[]; const clip={writeText:async t=>{ window.__clips.push(String(t)); }, readText:async()=>'クリップボードの中身'}; Object.defineProperty(navigator,'clipboard',{configurable:true, get:()=>clip}); });
    await d.gotoScreen('utsuroi');
    const stops=await tabStops(page, 40);
    const need=['[u-period:week]','[u-period:month]','[u-period:custom]','#uAngle','#uRegen','#uKeep'];
    const rows=stops.filter(x=>x.startsWith('[u-open:')).length;
    check(G,'うつろい：Tab だけで 期間・角度・送り直す・仕舞う・これまでの読み解き に届く', need.every(x=>stops.includes(x))&&rows===2, {missing:need.filter(x=>!stops.includes(x)), pastRows:rows});
    // 期間を Enter で切り替える（フォーカスは残る）
    await tabTo(page,'[data-p="month"]'); await key(page,'Enter');
    let s1=await st(page);
    check(G,'うつろい：期間を Enter で切り替える（押したボタンにフォーカスが残る）', s1.utsuroiPeriod==='month'&&(await active(page))==='[u-period:month]'&&await page.locator('#uGen').isVisible(), {state:s1.utsuroiPeriod, focus:await active(page)});
    const lastTitle=await page.evaluate(()=>{ const h=document.querySelector('#uLastTitle'); const m=document.querySelectorAll('#uReviewArea .u-letter-meta'); return h?h.textContent+' / '+[...m].map(x=>x.textContent).join(' / '):null; });
    check(G,'うつろい：きょうの読み解きが無いとき、同じ期間種別の直近を「◯に読み解いたもの」で見せる', !!lastTitle&&/読み解いたもの/.test(lastTitle)&&/問いだけ返す/.test(lastTitle), lastTitle);
    // 期間指定：日付の欄にも届く
    await tabTo(page,'[data-p="custom"]'); await key(page,' ');
    const cstops=await tabStops(page, 40);
    check(G,'うつろい：期間指定の 開始・終了 に Tab で届く（Space でも切り替わる）', (await st(page)).utsuroiPeriod==='custom'&&cstops.includes('#uFrom')&&cstops.includes('#uTo'), cstops.filter(x=>x.startsWith('#u')));
    await tabTo(page,'[data-p="month"]'); await key(page,'Enter');
    // 角度：select をキーで変える
    await tabTo(page,'#uAngle'); await key(page,'ArrowDown');
    const ang=(await st(page)).utsuroiAngle;
    await key(page,'ArrowUp');
    check(G,'うつろい：角度を ↓ ↑ で変える', ang!=='base'&&(await st(page)).utsuroiAngle==='base', {down:ang});
    // AI 共有シートを Enter で開く
    await tabTo(page,'#uGen'); await key(page,'Enter',600);
    check(G,'AI 共有シート：Enter で開き、フォーカスがシートの中へ入る', (await sheetId(page))==='importSheet'&&(await focusInfo(page)).inOpenDialog, await active(page));
    const bstops=await tabStops(page, 24);
    const bneed=['#bridgePrompt','#bCopy','#bPaste','#bPasteBtn','[close]'];
    check(G,'AI 共有シート：Tab で お願い・コピー・貼り付け欄・貼り付けボタン・とじる に届く（背面へは出ない。空の間「のこす」は無効）',
      bneed.every(x=>bstops.includes(x))&&bstops.every(x=>x==='BODY'||x.startsWith('#b')||x==='[close]'||x.startsWith('summary'))&&await page.locator('#bConfirm').isDisabled(), bstops);
    const copyBtns=await page.evaluate(()=>[...document.querySelectorAll('#importSheet button')].filter(b=>b.getClientRects().length&&/コピー|共有/.test(b.textContent)).map(b=>b.id));
    check(G,'AI 共有シート：共有できない環境では「コピー」が 1 つだけ', copyBtns.join()==='bCopy', copyBtns);
    // コピー → 手順 1 に済みの印。貼り付けボタン → 欄に入り、手順 2 に印・主ボタンが有効に
    await tabTo(page,'#bCopy'); await key(page,'Enter');
    const copied=await page.evaluate(()=>({n:window.__clips.length, done:document.querySelector('#bStep1').classList.contains('is-done')}));
    await tabTo(page,'#bPasteBtn'); await key(page,'Enter');
    const pasted=await page.evaluate(()=>({v:document.querySelector('#bPaste').value, done:document.querySelector('#bStep2').classList.contains('is-done'), ok:!document.querySelector('#bConfirm').disabled}));
    check(G,'AI 共有シート：コピーで手順 1 に印／「クリップボードから貼り付ける」で欄に入り、手順 3 が押せる', copied.n===1&&copied.done&&pasted.v==='クリップボードの中身'&&pasted.done&&pasted.ok, {copied,pasted});
    // 貼りかけのまま Esc → 閉じる。控えが残り、フォーカスは押したボタンへ戻る。IndexedDB は変わらない
    const before=raw(await L.waitIdle(page));
    await tabTo(page,'#bPaste'); await page.keyboard.press('Control+A'); await page.keyboard.type('キーボードだけで貼った読み解き');
    await key(page,'Escape',600); await waitClosed(page);
    const dk='bridge:insight:'+MK;
    check(G,'AI 共有シート：貼りかけのまま Esc で閉じても控えが残る（保存はされない・フォーカスは押したボタンへ）', (await lsDraft(page,dk))==='キーボードだけで貼った読み解き'&&raw(await L.waitIdle(page))===before&&(await active(page))==='#uGen', {draft:await lsDraft(page,dk), focus:await active(page)});
    // 開き直すと戻っている。開いたまま背面の期間が変わっても、保存先は開いたときの期間
    await key(page,'Enter',600);
    const back=await page.locator('#bPaste').inputValue();
    await page.evaluate(()=>document.querySelector('#uSeg [data-p="week"]').click()); await page.waitForTimeout(300);
    const behind=(await st(page)).utsuroiPeriod;
    await tabTo(page,'#bPaste'); await page.keyboard.press('Control+Enter'); await waitClosed(page); await page.waitForTimeout(400);
    let db=await L.waitIdle(page);
    check(G,'AI 共有シート：開き直すと貼りかけが戻る／Ctrl+Enter でのこす／保存先は開いた時点の期間（今月）で、背面の切り替え（今週）に引きずられない',
      back==='キーボードだけで貼った読み解き'&&behind==='week'&&db[MK]&&db[MK].text==='キーボードだけで貼った読み解き'&&sameVal(db[WK],seed[WK])&&(await lsDraft(page,dk))===null,
      {back, behind, month:db[MK]&&db[MK].text, weekSame:sameVal(db[WK],seed[WK]), toast:await toastNow(page)});
    check(G,'読み解き：のこすとお知らせが出て、フォーカスは「送り直す／読み解いてもらう」へ戻る', (await toastNow(page))==='読み解きをのこしました'&&['#uRegen','#uGen'].includes(await active(page)), {toast:await toastNow(page), focus:await active(page)});
    // 送り直して入れ替える → もとに戻す で完全に一致
    const b2=await L.waitIdle(page);
    await tabTo(page,'#uRegen'); await key(page,'Enter',600);
    await tabTo(page,'#bPaste'); await page.keyboard.type('送り直した読み解き'); await page.keyboard.press('Control+Enter'); await waitClosed(page); await page.waitForTimeout(400);
    const mid=await L.waitIdle(page), t2=await toastNow(page);
    await d.undo(); await page.waitForTimeout(300);
    const a2=await L.waitIdle(page);
    check(G,'読み解き：送り直して入れ替える → もとに戻す で完全に一致', mid[WK].text==='送り直した読み解き'&&t2==='読み解きを入れ替えました'&&raw(a2)===raw(b2)&&/今週の流れ/.test(await page.locator('#uReviewArea .md').first().innerText()), {toast:t2, diff:L.diff(b2,a2,5)});
    // 文箱に仕舞う：同じ本文が既にあれば作らない（表示の後で、ほかの端末から同じ便りが届いた場合）
    await page.evaluate(async wk=>{ const f=window.__fumi, v=await f.Store.get(wk); await f.model.saveFubakoNote({id:'fbx', title:'先に届いた便り', text:v.text, from:'', ts:1}); }, WK);
    const n0=(await L.waitIdle(page))['journal:fubako'].length;
    await tabTo(page,'#uKeep'); await key(page,'Enter',500);
    const dup={toast:await toastNow(page), n:(await L.waitIdle(page))['journal:fubako'].length, focus:await active(page), btn:await page.locator('#uKeep').count()};
    check(G,'文箱に仕舞う：同じ本文が既にあれば重ねない（「もう仕舞ってあります」。ボタンは印に変わり、フォーカスは印へ）', dup.toast==='もう仕舞ってあります'&&dup.n===n0&&dup.btn===0&&dup.focus==='#uKeepDone', dup);
    // これまでの読み解きを開いて、そこから仕舞う
    const mrow='[data-action="u-open"][data-key="'+MK+'"]';
    const okRow=await tabTo(page, mrow); await key(page,'Enter',600);
    const ins={sheet:await sheetId(page), title:await page.locator('#insTitle').innerText(), meta:await page.locator('#insMeta').innerText(), body:await page.locator('#insBody').innerText()};
    await tabTo(page,'#insKeep'); await key(page,'Enter',500);
    const fb=(await L.waitIdle(page))['journal:fubako'], kept=fb[fb.length-1];
    const insAfter={focus:await active(page), toast:await toastNow(page)};
    await key(page,'Escape',600); await waitClosed(page);
    check(G,'これまでの読み解き：行に Tab で届き、Enter で全文が開く（読み解いた日時・対象の期間・角度つき）', okRow&&ins.sheet==='insightSheet'&&/きょう .*に読み解いたもの/.test(ins.title)&&/1か月（11\/13〜12\/12）/.test(ins.meta)&&/きほんの読み解き/.test(ins.meta)&&/キーボードだけで貼った読み解き/.test(ins.body), ins);
    check(G,'これまでの読み解き：シートから文箱に仕舞える（出典つき。印に変わる）。Esc で閉じるとフォーカスは開いた行へ戻る',
      fb.length===n0+1&&kept.text==='キーボードだけで貼った読み解き'&&kept.from==='うつろい・12/12 までの1か月'&&insAfter.focus==='#insKeepDone'&&insAfter.toast==='文箱に仕舞いました'&&(await active(page))==='[u-open:'+MK+']', {from:kept.from, ...insAfter, focusAfterClose:await active(page)});
    // 同期の受信で描き直しても、貼りかけは消えない
    await tabTo(page,'#uRegen'); await key(page,'Enter',600);
    await tabTo(page,'#bPaste'); await page.keyboard.type('受信の前に貼りかけた文');
    await page.evaluate(()=>window.__fumi.settingsUi.syncRefreshUI()); await page.waitForTimeout(200);
    check(G,'AI 共有シート：同期受信の描き直しで貼りかけを上書きしない', (await page.locator('#bPaste').inputValue())==='受信の前に貼りかけた文'&&(await sheetId(page))==='importSheet');
    await page.locator('#bPaste').fill(''); await key(page,'Escape',600); await waitClosed(page);
    // レールのキー操作の手引き：画面ごとに、効くものだけ
    const hints={};
    for(const sc of ['murmur','reflect','history','utsuroi','fubako']){ await d.gotoScreen(sc); hints[sc]=await page.evaluate(()=>{ const f=document.querySelector('#navFoot'); return f.getClientRects().length?f.innerText.replace(/\s+/g,' ').trim():null; }); }
    check(G,'レールの手引き：呟き・振り返り＝日をめくる／履歴（2 分割の幅）＝前後の日／うつろい＝←→ なし／文箱＝「/ 文箱を探す」',
      /日をめくる/.test(hints.murmur)&&/日をめくる/.test(hints.reflect)&&/前後の日/.test(hints.history)&&!/日をめくる/.test(hints.history)&&!/←/.test(hints.utsuroi)&&/探す/.test(hints.utsuroi)&&/文箱を探す/.test(hints.fubako)&&!/←/.test(hints.fubako)&&/呟く/.test(hints.fubako), hints);
    await ctx.close();
  }
  // 共有できる環境：共有とコピーの文面は同じ（お願い＋空行＋記録）
  {
    const ctx=await L.newContext(browser,{view:'phone',dsf:1});
    const page=await ctx.newPage();
    L.collectErrors(page, 'screens-share', errors);
    await page.addInitScript(()=>{ window.__clips=[]; window.__shared=[];
      const clip={writeText:async t=>{ window.__clips.push(String(t)); }, readText:async()=>''};
      Object.defineProperty(navigator,'clipboard',{configurable:true, get:()=>clip});
      Object.defineProperty(navigator,'share',{configurable:true, value:async o=>{ window.__shared.push(o.text); }}); });
    await L.seedPage(page, base, seed);
    await page.goto(base+'/index.html');
    const d=createDriver(page); await d.waitReady();
    await d.gotoScreen('utsuroi'); await d.openInsightBridge();
    const vis=await page.locator('#bShare').isVisible();
    await page.locator('#bShare').click(); await page.waitForTimeout(200);
    await page.locator('#bCopy').click(); await page.waitForTimeout(200);
    const r=await page.evaluate(()=>({shared:window.__shared, clips:window.__clips, prompt:document.querySelector('#bridgePrompt').value, ctx:document.querySelector('#bContext').textContent}));
    check(G,'AI 共有シート：共有できる環境では「AIアプリに共有」が出て、共有・コピーの文面は同じ（お願い＋空行＋記録）',
      vis&&r.shared.length===1&&r.clips.length===2&&r.clips.every(c=>c===r.shared[0])&&r.shared[0]===r.prompt+'\n\n'+r.ctx&&r.ctx.startsWith('【今週の記録】'), {vis, shared:r.shared.length, clips:r.clips.length});
    await ctx.close();
  }

  /* ---------- 文箱（PC・キーボードだけ） ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'screens-fubako'});
    await d.gotoScreen('fubako');
    const stops=await tabStops(page, 30);
    const need=['#fbSearch','#fbAdd','[fb-open:f1]','[fb-open:f2]','[fb-open:f3]'];
    check(G,'文箱：Tab だけで 検索・仕舞う・便りの札 に届く', need.every(x=>stops.includes(x)), {missing:need.filter(x=>!stops.includes(x))});
    // / で検索欄、Esc で消す
    await page.evaluate(()=>document.activeElement&&document.activeElement.blur());
    await key(page,'/'); const f1=await active(page);
    await page.keyboard.type('回復'); await page.waitForTimeout(300);
    const found=await d.fubakoIds(), marks=await page.locator('#fbList mark').count(), count=await page.locator('#fbCount').innerText();
    await key(page,'Escape');
    const all=await d.fubakoIds();
    check(G,'文箱：「/」で検索欄へ／打つと一覧が絞られ、一致が印になる／Esc で消える（画面は文箱のまま）', f1==='#fbSearch'&&found.length===1&&found[0].startsWith('f1:')&&marks>=1&&/1 通（全 3 通）/.test(count)&&all.length===3&&(await page.locator('#fbSearch').inputValue())===''&&(await st(page)).fubakoQuery===''&&(await page.evaluate(()=>window.__fumi.shell.getScreen()))==='fubako', {f1, found, marks, count});
    await page.locator('#fbSearch').fill('うつろい・今月'); await page.waitForTimeout(200);
    const byFrom=await d.fubakoIds();
    await page.locator('#fbSearch').fill('みつからないことば'); await page.waitForTimeout(200);
    const none={cards:(await d.fubakoIds()).length, text:await page.locator('#fbList').innerText()};
    await tabTo(page,'#fbList [data-action="fb-clear"]'); await key(page,'Enter');
    check(G,'文箱：出典でも探せる／該当なしのとき「探すことばを消す」で戻れる', byFrom.length===1&&byFrom[0].startsWith('f2:')&&none.cards===0&&/見つかりませんでした/.test(none.text)&&(await d.fubakoIds()).length===3, {byFrom, none:none.cards});
    // 開く → なおす → 書きかけのまま Esc
    const before=await L.waitIdle(page);
    await tabTo(page,'.fb-card[data-id="f1"]'); await key(page,'Enter',600);
    const sstops=await tabStops(page, 10);
    check(G,'文箱：札を Enter で開く。シートの中は とじる・消す・なおす に Tab で届く', (await sheetId(page))==='fubakoSheet'&&['[close]','#fbDel','#fbEdit'].every(x=>sstops.includes(x))&&sstops.every(x=>['[close]','#fbDel','#fbEdit','BODY'].includes(x)), sstops);
    await tabTo(page,'#fbEdit'); await key(page,'Enter',400);
    const inEditor=await active(page);
    await page.keyboard.type('（書きかけの追記）');
    await key(page,'Escape',600); await waitClosed(page);
    const d1=await lsDraft(page,'fubako:f1');
    check(G,'文箱：「なおす」で本文の欄へフォーカス／書きかけのまま Esc で閉じても控えが残る（保存はされない・フォーカスは札へ）', inEditor==='#fbText'&&!!d1&&d1.endsWith('（書きかけの追記）')&&raw(await L.waitIdle(page))===raw(before)&&(await active(page))==='[fb-open:f1]', {inEditor, draft:d1&&d1.slice(-12), focus:await active(page)});
    // 開き直すと「書きかけがあります」→ なおす で戻る → やめる で捨てる → もとに戻す → Ctrl+Enter で仕舞う
    await key(page,'Enter',600);
    const note=await page.locator('#fbBody .fb-note').count();
    await tabTo(page,'#fbEdit'); await key(page,'Enter',400);
    const restored=(await page.locator('#fbText').inputValue()).endsWith('（書きかけの追記）');
    await tabTo(page,'[data-action="fb-cancel"]'); await key(page,'Enter',500);
    const afterCancel={draft:await lsDraft(page,'fubako:f1'), toast:await toastNow(page), focus:await active(page), mode:await page.locator('#fbEdit').count()};
    await d.undo(); await page.waitForTimeout(400);
    const afterUndo={value:await page.locator('#fbText').inputValue(), focus:await active(page)};
    check(G,'文箱：開き直すと書きかけを知らせ、「なおす」で戻る／「やめる」で捨てて読む側へ（フォーカスは「なおす」）／お知らせから戻せる',
      note===1&&restored&&afterCancel.draft===null&&afterCancel.toast==='書きかけを捨てました'&&afterCancel.focus==='#fbEdit'&&afterCancel.mode===1&&afterUndo.value.endsWith('（書きかけの追記）')&&afterUndo.focus==='#fbText', {note, restored, afterCancel, undo:afterUndo.value.slice(-12)});
    await page.keyboard.press('Control+Enter'); await waitClosed(page); await page.waitForTimeout(300);
    let db=await L.waitIdle(page);
    const n1=db['journal:fubako'].find(n=>n.id==='f1'), o1=seed['journal:fubako'].find(n=>n.id==='f1');
    check(G,'文箱：Ctrl+Enter でなおして仕舞う（本文だけ変わり、id・ts・出典・題は変わらない。控えは消える。フォーカスは札へ）',
      n1.text===o1.text+'（書きかけの追記）'&&n1.ts===o1.ts&&n1.from===o1.from&&n1.title===o1.title&&Object.keys(n1).sort().join()===Object.keys(o1).sort().join()&&(await lsDraft(page,'fubako:f1'))===null&&(await toastNow(page))==='便りをなおしました'&&(await active(page))==='[fb-open:f1]', {toast:await toastNow(page), focus:await active(page)});
    // 同期の受信：書いている途中の欄は上書きしない。一覧は新しくなる
    await d.openFubakoEditor('f2');
    await page.locator('#fbText').fill('受信の前に書きかけた本文');
    await page.evaluate(async()=>{ const f=window.__fumi, arr=await f.model.getFubako(); const n=arr.find(x=>x.id==='f3'); await f.model.saveFubakoNote({...n, title:'ほかの端末でなおした題'}); await f.settingsUi.syncRefreshUI(); });
    await page.waitForTimeout(200);
    check(G,'文箱：同期受信の描き直しで、書いている途中の欄を上書きしない（一覧は新しくなる）', (await page.locator('#fbText').inputValue())==='受信の前に書きかけた本文'&&(await d.fubakoIds()).includes('f3:ほかの端末でなおした題'));
    await tabTo(page,'[data-action="fb-cancel"]'); await key(page,'Enter',500);
    await key(page,'Escape',600); await waitClosed(page).catch(()=>{});
    await d.closeSheets();
    // 読んでいる便りは、受信で新しい中身に。消えていたら閉じる
    await d.openFubako('f3');
    await page.evaluate(async()=>{ const f=window.__fumi, arr=await f.model.getFubako(); const n=arr.find(x=>x.id==='f3'); await f.model.saveFubakoNote({...n, text:'ほかの端末でなおした本文'}); await f.settingsUi.syncRefreshUI(); });
    await page.waitForTimeout(200);
    const live=await page.locator('#fbBody').innerText();
    await page.evaluate(async()=>{ const f=window.__fumi; await f.model.deleteFubakoNote('f3'); await f.settingsUi.syncRefreshUI(); });
    await page.waitForFunction(()=>!document.querySelector('dialog.sheet[open]'), null, {timeout:3000}).catch(()=>{});
    check(G,'文箱：読んでいる便りは受信で新しい中身になり、ほかの端末で消されたら閉じる', /ほかの端末でなおした本文/.test(live)&&(await sheetId(page))===null&&!(await d.fubakoIds()).some(x=>x.startsWith('f3:')), {live:live.slice(0,30)});
    // ＋：空は断る → 1 行目が題
    await tabTo(page,'#fbAdd'); await key(page,'Enter',600);
    const newFocus=await active(page);
    const b3=raw(await L.waitIdle(page));
    await page.keyboard.press('Control+Enter'); await page.waitForTimeout(300);
    const refused={toast:await toastNow(page), sheet:await sheetId(page), same:raw(await L.waitIdle(page))===b3};
    await page.keyboard.type('# キーボードで仕舞った便り'); await page.keyboard.press('Enter'); await page.keyboard.type('二行目の本文'); 
    await page.keyboard.press('Control+Enter'); await waitClosed(page); await page.waitForTimeout(300);
    db=await L.waitIdle(page);
    const added=db['journal:fubako'][db['journal:fubako'].length-1];
    check(G,'文箱：＋ を Enter で開くと本文の欄へ／空のままは断る／Ctrl+Enter で仕舞う（1 行目が題）', newFocus==='#fbText'&&refused.toast==='本文が空です'&&refused.sheet==='fubakoSheet'&&refused.same&&added.title==='キーボードで仕舞った便り'&&added.text==='# キーボードで仕舞った便り\n二行目の本文'&&added.from===''&&(await d.fubakoIds())[0]===added.id+':キーボードで仕舞った便り', {newFocus, refused, title:added.title});
    // 消す → もとに戻す（キーボードだけ）
    const b4=await L.waitIdle(page);
    await tabTo(page,'.fb-card[data-id="f2"]'); await key(page,'Enter',600);
    await tabTo(page,'#fbDel'); await key(page,'Enter',700); await waitClosed(page); await page.waitForTimeout(300);
    const gone={has:(await L.waitIdle(page))['journal:fubako'].some(n=>n.id==='f2'), toast:await toastNow(page), focus:await active(page)};
    await tabTo(page,'.toast-action', 80); await key(page,'Enter',500);
    const a4=await L.waitIdle(page);
    check(G,'文箱：消す → 隣の札へフォーカス → お知らせの「もとに戻す」に Tab で届き、戻すと完全に一致（フォーカスは戻した札へ）', !gone.has&&gone.toast==='便りを消しました'&&gone.focus.startsWith('[fb-open:')&&raw(a4)===raw(b4)&&(await active(page))==='[fb-open:f2]', {gone, focusAfterUndo:await active(page), diff:L.diff(b4,a4,5)});
    await ctx.close();
  }
  /* ---------- スマホ幅でも Tab で届く ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {view:'phone', label:'screens-phone'});
    await d.gotoScreen('utsuroi');
    const u=await tabStops(page, 40);
    await d.gotoScreen('fubako');
    const f=await tabStops(page, 30);
    const needU=['[u-period:week]','[u-period:month]','[u-period:custom]','#uAngle','#uRegen','#uKeep'], needF=['#fbSearch','#fbAdd','[fb-open:f1]','[fb-open:f2]','[fb-open:f3]'];
    check(G,'スマホ幅：うつろい・文箱の操作に Tab で届く', needU.every(x=>u.includes(x))&&needF.every(x=>f.includes(x)), {u:needU.filter(x=>!u.includes(x)), f:needF.filter(x=>!f.includes(x))});
    // 44px 未満の操作対象が無い（当たり判定。::after で広げているものは、その大きさで測る）
    const small=await page.evaluate(()=>{
      const out=[]; const hit=el=>{ const r=el.getBoundingClientRect(); let w=r.width, h=r.height; for(const p of ['::before','::after']){ const cs=getComputedStyle(el,p); if(cs.content&&cs.content!=='none'&&cs.position==='absolute'){ const ph=parseFloat(cs.height), pw=parseFloat(cs.width); if(ph>h) h=ph; if(pw>w) w=pw; } } return {w,h}; };
      for(const sc of ['#screen-utsuroi','#screen-fubako']) for(const el of document.querySelectorAll(sc+' button,'+sc+' select,'+sc+' input,'+sc+' summary')){ if(!el.getClientRects().length) continue; const {w,h}=hit(el); if(h<43.5||w<43.5) out.push((el.id||el.dataset.action||el.tagName)+' '+Math.round(w)+'x'+Math.round(h)); }
      return out; });
    await d.gotoScreen('utsuroi');
    const small2=await page.evaluate(()=>{ const out=[]; for(const el of document.querySelectorAll('#screen-utsuroi button,#screen-utsuroi select,#screen-utsuroi input')){ if(!el.getClientRects().length) continue; const r=el.getBoundingClientRect(); let h=r.height, w=r.width; const cs=getComputedStyle(el,'::after'); if(cs.content&&cs.content!=='none'&&cs.position==='absolute'){ h=Math.max(h,parseFloat(cs.height)||0); } if(h<43.5||w<43.5) out.push((el.id||el.dataset.action||el.tagName)+' '+Math.round(w)+'x'+Math.round(h)); } return out; });
    check(G,'スマホ幅：うつろい・文箱の操作対象は 44px 以上（当たり判定）', small.length===0&&small2.length===0, [...small,...small2]);
    await ctx.close();
  }
  /* ---------- 修正の確認：続けて押しても 1 回／手順の「済み」／320px の当たり判定／背の低い画面／PC の文箱は 1 列／暗い配色の窓の縁 ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {view:'phone', label:'screens-fix'});
    await page.evaluate(()=>{ window.__seen=[]; new MutationObserver(ms=>{ for(const m of ms){ const t=m.target; if(t&&t.id==='toast'&&m.addedNodes.length){ const x=t.querySelector('.toast-msg'); if(x) window.__seen.push(x.textContent); } } }).observe(document,{childList:true,subtree:true}); });
    const seen=()=>page.evaluate(()=>window.__seen.splice(0));
    const nFb=async()=>(await L.waitIdle(page))['journal:fubako'].length;
    // 320px：「AIに送り直す」「文箱に仕舞う」が 2 段に折れても、上下 ±21px の当たりが相手に取られない
    await page.setViewportSize({width:320, height:568}); await d.gotoScreen('utsuroi'); await page.waitForTimeout(200);
    const hit=await page.evaluate(()=>{ const out={}; for(const id of ['uRegen','uKeep']){ const x=document.getElementById(id); if(!x){ out[id]=null; continue; } x.scrollIntoView({block:'center'}); const r=x.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2; out[id]=[-21,0,21].every(dy=>{ const e=document.elementFromPoint(cx,cy+dy); return !!e&&e.closest('button')===x; }); } return out; });
    check(G,'320px：折り返した「AIに送り直す」「文箱に仕舞う」の当たり判定（上下 44px）が重ならない', hit.uRegen===true&&hit.uKeep===true, hit);
    await page.setViewportSize({width:390, height:844});
    await d.gotoScreen('utsuroi'); const n0=await nFb();
    await page.locator('#uKeep').dblclick(); await page.waitForTimeout(700);
    const r1={n:await nFb()-n0, toasts:await seen()};
    await ctx.clock.setFixedTime(new Date(L.FIXED_NOW+60000));
    await d.gotoScreen('fubako'); await page.locator('#fbAdd').click(); await page.locator('#fbText').fill('連打で仕舞う'); await page.locator('#fbSave').dblclick(); await page.waitForTimeout(900);
    const r2={n:await nFb()-n0, toasts:await seen()};
    await d.openFubako('f1'); await page.locator('#fbEdit').click(); await page.locator('#fbText').fill('連打でなおす'); await page.locator('#fbSave').dblclick(); await page.waitForTimeout(900);
    const r3={n:await nFb()-n0, toasts:await seen()};
    await d.openFubako('f1'); await page.locator('#fbDel').dblclick({timeout:3000}).catch(()=>{}); await page.waitForTimeout(900);
    const r4={n:await nFb()-n0, toasts:await seen()};
    check(G,'続けて 2 回押しても 1 回だけ：文箱に仕舞う／仕舞う／なおして仕舞う／消す（お知らせも 1 回）',
      r1.n===1&&r1.toasts.join()==='文箱に仕舞いました'&&r2.n===2&&r2.toasts.join()==='文箱に仕舞いました'&&r3.n===2&&r3.toasts.join()==='便りをなおしました'&&r4.n===1&&r4.toasts.join()==='便りを消しました', {r1,r2,r3,r4});
    // AI 共有シート：済んだ手順は、色だけでなく ✓ と読み上げ用の「（済み）」で示す
    await d.gotoScreen('utsuroi'); await d.openInsightBridge();
    const stp=()=>page.evaluate(()=>[1,2].map(n=>{ const li=document.querySelector('#bStep'+n), dn=li.querySelector('h3 .step-done'), num=li.querySelector('.step-num'); return {done:li.classList.contains('is-done'), said:!!dn&&getComputedStyle(dn).display!=='none'&&dn.textContent==='（済み）', mark:getComputedStyle(num,'::after').content!=='none'&&getComputedStyle(num).fontSize==='0px'}; }));
    const s0=await stp(); await d.fillBridgePaste('返事'); const s1=await stp();
    check(G,'AI 共有シート：済んだ手順は ✓ と「（済み）」（読み上げ）で分かる。済んでいない手順には出ない', s0.every(x=>!x.done&&!x.said&&!x.mark)&&s1[1].done&&s1[1].said&&s1[1].mark&&!s1[0].said, {s0,s1});
    await d.closeSheets();
    // 背の低い画面（横向き 844×390・拡大相当 640×400）：なおす欄は本文 3 行以上、AI 共有シートは開いてすぐ貼り付け欄が見える
    const low=[];
    for(const [w,h] of [[844,390],[640,400]]){
      await page.setViewportSize({width:w, height:h}); await d.gotoScreen('fubako'); await d.openFubakoEditor('f2'); await page.waitForTimeout(300);
      const e=await page.evaluate(()=>{ const tx=document.querySelector('#fbText'), b=document.querySelector('#fbBody'), r=tx.getBoundingClientRect(), br=b.getBoundingClientRect(), ti=document.querySelector('#fbTitleIn').getBoundingClientRect(); return {rows:(Math.min(r.bottom,br.bottom)-Math.max(r.top,br.top))/parseFloat(getComputedStyle(tx).lineHeight), titleSeen:ti.top>=br.top&&ti.bottom<=br.bottom, save:document.querySelector('#fbSave').getBoundingClientRect().bottom<=innerHeight}; });
      await d.closeSheets(); await d.gotoScreen('utsuroi'); await d.openInsightBridge(); await page.waitForTimeout(300);
      const g=await page.evaluate(()=>{ const ps=document.querySelector('#bPaste').getBoundingClientRect(), br=document.querySelector('#importBody').getBoundingClientRect(), bt=document.querySelector('#bCopy').getBoundingClientRect(); return {paste:Math.round(Math.min(ps.bottom,br.bottom)-Math.max(ps.top,br.top)), copySeen:bt.bottom<=br.bottom+1, confirm:document.querySelector('#bConfirm').getBoundingClientRect().bottom<=innerHeight, over:document.documentElement.scrollWidth>innerWidth+1}; });
      await d.closeSheets();
      low.push({w,h,e,g});
    }
    check(G,'背の低い画面（844×390・640×400）：文箱の「なおす」は題が見えて本文 3 行以上／AI 共有シートは開いてすぐ貼り付け欄とコピーが見える', low.every(x=>x.e.rows>=3&&x.e.titleSeen&&x.e.save&&x.g.paste>=60&&x.g.copySeen&&x.g.confirm&&!x.g.over), low);
    await ctx.close();
  }
  {
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'screens-fix-pc'});
    await d.gotoScreen('fubako'); await page.waitForTimeout(200);
    const col=await page.evaluate(()=>{ const l=document.querySelector('.fb-list'), xs=new Set([...l.children].map(c=>Math.round(c.getBoundingClientRect().left))); return {w:Math.round(l.getBoundingClientRect().width), cols:xs.size}; });
    check(G,'PC の文箱：中央寄せ 1 列・最大 760px（ブリーフ §3.1）', col.cols===1&&col.w<=760, col);
    await ctx.close();
  }
  {
    const ctx=await L.newContext(browser,{view:'pc', colorScheme:'dark', dsf:1});
    const page=await ctx.newPage(); L.collectErrors(page,'screens-fix-dark',errors);
    await L.seedPage(page, base, seed); await page.goto(base+'/index.html');
    const d=createDriver(page); await d.waitReady();
    await d.gotoScreen('fubako'); await d.openFubako('f1'); await page.waitForTimeout(300);
    const edge=await page.evaluate(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=1; const g=cv.getContext('2d',{willReadFrequently:true}); const rgb=c=>{ g.clearRect(0,0,1,1); g.fillStyle=c; g.fillRect(0,0,1,1); const p=g.getImageData(0,0,1,1).data; return [p[0],p[1],p[2],p[3]]; };
      const lum=([r,gg,b])=>{ const f=v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(r)+0.7152*f(gg)+0.0722*f(b); };
      const cs=getComputedStyle(document.querySelector('#fubakoSheet')), line=rgb(cs.borderTopColor), face=rgb(cs.backgroundColor); const a=lum(line), b=lum(face);
      return {width:cs.borderTopWidth, alpha:line[3], ratio:Math.round((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)*100)/100}; });
    check(G,'暗い配色の窓（600px 以上のシート）：縁に罫が 1 本ある（面より明るい線）', edge.width==='1px'&&edge.alpha===255&&edge.ratio>1.3, edge);
    await ctx.close();
  }
}

/* 作り直した画面（履歴・ことばで探す・月の絵日記）：キーボードだけの操作と守り */
async function runHistory(browser, base){
  const G='history';
  const desc=`(()=>{ const a=document.activeElement; if(!a||a===document.body) return 'BODY';
    if(a.id) return '#'+a.id; const ds=a.dataset||{};
    if(ds.action) return '['+ds.action+(ds.ds?':'+ds.ds:ds.tab?':'+ds.tab:ds.kind?':'+ds.kind:'')+']';
    if(ds.screen) return 'nav:'+ds.screen; if(a.hasAttribute('data-sheet-close')) return '[close]';
    return a.tagName.toLowerCase()+(a.className&&typeof a.className==='string'?'.'+a.className.split(' ')[0]:''); })()`;
  const active=page=>page.evaluate(desc);
  const tabStops=async(page,n)=>{ const out=[]; for(let i=0;i<n;i++){ await page.keyboard.press('Tab'); out.push(await active(page)); } return out; };
  const tabTo=async(page,sel,max)=>{ for(let i=0;i<(max||70);i++){ if(await page.evaluate(sel=>{ const a=document.activeElement; return !!(a&&a.matches&&a.matches(sel)); }, sel)) return true; await page.keyboard.press('Tab'); } return false; };
  const key=async(page,k,ms)=>{ await page.keyboard.press(k); await page.waitForTimeout(ms||350); };
  const sheetId=page=>page.evaluate(()=>{ const s=document.querySelector('dialog.sheet[open]:not(.is-closing)'); return s?s.id:null; });
  const waitClosed=page=>page.waitForFunction(()=>!document.querySelector('dialog.sheet[open]'), null, {timeout:5000});
  const toastNow=page=>page.evaluate(()=>{ const t=document.querySelector('.toast.is-on .toast-msg'); return t?t.textContent:''; });
  const st=page=>page.evaluate(()=>window.__fumi.state);
  const txt=(page,sel)=>page.evaluate(sel=>{ const el=document.querySelector(sel); return el?el.textContent.replace(/\s+/g,' ').trim():null; }, sel);
  const md=ds=>Number(ds.slice(5,7))+'月'+Number(ds.slice(8))+'日';
  const YM=L.TODAY.slice(0,7), NEXT=D(25).slice(0,7), PREV=D(-34).slice(0,7);
  const daysIn=ym=>{ const [y,m]=ym.split('-').map(Number); return new Date(y,m,0).getDate(); };
  // 当たり判定が 44px 未満の操作対象（::before/::after で広げているものは、その大きさで測る）
  const smallTargets=(page,root)=>page.evaluate(root=>{
    const out=[]; for(const el of document.querySelectorAll(root+' button,'+root+' select,'+root+' input:not([type=file]),'+root+' textarea,'+root+' summary')){
      if(!el.getClientRects().length) continue; const r=el.getBoundingClientRect(); let w=r.width, h=r.height;
      for(const p of ['::before','::after']){ const cs=getComputedStyle(el,p); if(cs.content&&cs.content!=='none'&&cs.position==='absolute'){ const ph=parseFloat(cs.height), pw=parseFloat(cs.width); if(ph>h) h=ph; if(pw>w) w=pw; } }
      if(h<43.5||w<43.5) out.push((el.id||el.dataset.action||el.tagName)+' '+Math.round(w)+'x'+Math.round(h)); }
    return out; }, root);
  // はみ出し（横スクロール）が無いこと
  const overflow=(page,sels)=>page.evaluate(sels=>sels.filter(s=>{ const el=document.querySelector(s); return el&&el.scrollWidth>el.clientWidth+1; }).concat(document.documentElement.scrollWidth>innerWidth+1?['html']:[]), sels);

  /* ---------- PC（2 分割）・キーボードだけ ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'history-pc'});
    await d.gotoScreen('history');
    await page.waitForTimeout(300);
    const stops=await tabStops(page, 40);
    const need=['#prevMonth','#nextMonth','[cal-day:'+L.TODAY+']','#enikkiEntry','[hd-prev]','[hd-open:'+L.TODAY+']'];
    const calStops=[...new Set(stops.filter(x=>x.startsWith('[cal-day')))];
    check(G,'履歴（PC）：Tab だけで 月送り・カレンダー（1 日ぶんだけ）・絵日記の入口・右欄の 前の日／この日をひらく に届く', need.every(x=>stops.includes(x))&&calStops.length===1, {missing:need.filter(x=>!stops.includes(x)), calStops});
    // 読み上げ名・今日・未来
    const cells=await page.evaluate(([t,y,f])=>{ const g=ds=>{ const c=document.querySelector('.cal-day[data-ds="'+ds+'"]'); return c?{label:c.getAttribute('aria-label'), cur:c.getAttribute('aria-current'), pressed:c.getAttribute('aria-pressed'), disabled:c.disabled, tag:c.tagName}:null; }; return {today:g(t), yest:g(y), future:g(f)}; }, [L.TODAY, D(-1), D(1)]);
    check(G,'カレンダー：日は button。読み上げ名に件数と振り返り／きょうは aria-current／えらんだ日は aria-pressed／未来の日は押せない',
      cells.yest.tag==='BUTTON'&&/^12月11日.*、呟き3件・振り返りあり/.test(cells.yest.label)&&cells.today.cur==='date'&&cells.today.pressed==='true'&&cells.yest.pressed==='false'&&cells.future.disabled&&/まだ来ていない日/.test(cells.future.label), cells);
    // 矢印キー
    await tabTo(page,'.cal-day');
    await key(page,'ArrowLeft');
    const a1={f:await active(page), pane:await txt(page,'#histDate'), sel:(await st(page)).detailDay};
    await key(page,'ArrowRight'); await key(page,'ArrowRight');
    const a2=await active(page);
    await key(page,'ArrowUp');
    const a3={f:await active(page), pane:await txt(page,'#histDate')};
    await key(page,'Home'); const a4=await active(page);
    await key(page,'End'); const a5=await active(page);
    const wd=new Date(D(-7)+'T12:00:00+09:00').getDay();
    check(G,'カレンダー：← → ↑ ↓・Home・End で日を移る（未来へは行かない）。2 分割では右欄も付いてくる',
      a1.f==='[cal-day:'+D(-1)+']'&&a1.pane.startsWith(md(D(-1)))&&a1.sel===D(-1)&&a2==='[cal-day:'+L.TODAY+']'&&a3.f==='[cal-day:'+D(-7)+']'&&a3.pane.startsWith(md(D(-7)))&&a4==='[cal-day:'+D(-7-wd)+']'&&a5==='[cal-day:'+D(-7-wd+6)+']', {a1,a2,a3,a4,a5});
    await key(page,'PageUp',600);
    const pu={title:await txt(page,'#calTitle'), f:await active(page), n:await page.locator('#calGrid .cal-day').count(), back:await page.locator('#calBack').isVisible()};
    await tabTo(page,'#calBack',80); await key(page,'Enter',600);
    const back={title:await txt(page,'#calTitle'), hidden:!(await page.locator('#calBack').isVisible()), f:await active(page)};
    check(G,'カレンダー：PageUp で前の月の同じ日へ／「今月へ」で戻る（フォーカスはきょうのマスへ）', pu.title.includes(Number(PREV.slice(5))+'月')&&pu.f.startsWith('[cal-day:'+PREV)&&pu.n===daysIn(PREV)&&pu.back&&back.title.includes(Number(YM.slice(5))+'月')&&back.hidden&&back.f==='[cal-day:'+L.TODAY+']', {pu,back});
    // 月送りの連打：最後の 1 回だけが描く（マスが二重にならない）
    await page.evaluate(()=>{ const p=document.querySelector('#prevMonth'); for(let i=0;i<7;i++) p.click(); });
    await page.waitForTimeout(900);
    const [ty,tm]=YM.split('-').map(Number), tgt=new Date(ty,tm-1-7,1), tgtYM=tgt.getFullYear()+'-'+String(tgt.getMonth()+1).padStart(2,'0');
    const rapid=await page.evaluate(()=>({title:document.querySelector('#calTitle').textContent, n:document.querySelectorAll('#calGrid .cal-day').length, uniq:new Set([...document.querySelectorAll('#calGrid .cal-day')].map(c=>c.dataset.ds)).size, first:document.querySelector('#calGrid .cal-day').dataset.ds, blanks:document.querySelectorAll('#calGrid .cal-blank').length}));
    check(G,'カレンダー：月送りを 7 回続けて押しても、マスは 1 か月ぶんだけ（見出しと中身が同じ月）', rapid.n===daysIn(tgtYM)&&rapid.uniq===rapid.n&&rapid.first===tgtYM+'-01'&&rapid.title===tgt.getFullYear()+'年 '+(tgt.getMonth()+1)+'月'&&rapid.blanks===new Date(tgt.getFullYear(),tgt.getMonth(),1).getDay(), {rapid, want:tgtYM});
    await d.gotoMonth(YM);
    // 右欄：内容（改修前に出ていたもの全部）
    await d.openDayDetail(D(-1));
    const body1=await page.locator('#histBody').innerText();
    const has1=['今日は電車で本を読めたのがうれしかった。','会議の前に、言いたいことを一行だけ書いておいて。','傘を持って出ること。','持って出た。降らなかったけど、安心して歩けた。','電車で本を読めた。ひさしぶり。','30分早く眠れた。朝がらくだった。','母から電話。声が元気そうでよかった。'];
    await d.openDayDetail(D(-3));
    const body3=await page.locator('#histBody').innerText();
    const orig=await page.locator('#histBody [data-action="hd-img"]').count();
    await d.openDayDetail(D(-2));
    const body2=await page.locator('#histBody').innerText();
    check(G,'日の詳細：振り返り・出した文・届いた文と返事・呟き・追伸（結果）・手書き／あとから の印・原本の画像 が出る。未読の文は中身を出さない',
      has1.every(t=>body1.includes(t))&&/結果/.test(body1)&&body3.includes('手書き')&&orig===2&&body2.includes('あとから')&&body2.includes('まだひらいていません')&&!body2.includes('朝、5分だけ机の上を片づけてみる'), {missing:has1.filter(t=>!body1.includes(t)), orig});
    // 原本の画像：Enter でビューア、Esc で閉じてフォーカスが戻る
    await d.openDayDetail(D(-3));
    await tabTo(page,'[data-action="hd-img"]'); await key(page,'Enter',500);
    const v1=await page.evaluate(()=>!!document.querySelector('dialog.viewer[open]'));
    await key(page,'Escape',500);
    check(G,'日の詳細：「原本を見る」を Enter で画像ビューア、Esc で閉じるとフォーカスが戻る', v1&&!(await page.evaluate(()=>!!document.querySelector('dialog.viewer[open]')))&&(await active(page))==='[hd-img:'+D(-3)+']', await active(page));
    // 前後の日（右欄のボタン）
    await tabTo(page,'[data-action="hd-prev"]'); await key(page,'Enter');
    const p1={pane:await txt(page,'#histDate'), f:await active(page)};
    await d.openDayDetail(L.TODAY);
    const nextDis=await page.locator('#histActions [data-action="hd-next"]').isDisabled();
    check(G,'日の詳細：‹ で前の日へ（フォーカスはボタンに残る）／きょうでは › が押せない', p1.pane.startsWith(md(D(-4)))&&p1.f==='[hd-prev]'&&nextDis, {p1,nextDis});
    // 記録の無い過去の日：開ける →「この日に書き足す」で呟きのその日へ
    await d.openDayDetail(D(-4));
    const e1={sub:await txt(page,'#histSub'), btn:await txt(page,'#histActions [data-action="hd-open"]')};
    await tabTo(page,'[data-action="hd-open"]'); await key(page,'Enter',700); await settled(page);
    const e2=await page.evaluate(()=>({screen:window.__fumi.shell.getScreen(), day:window.__fumi.shell.getDay()}));
    check(G,'記録の無い過去の日も開ける／「この日に書き足す」で呟きの画面のその日へ', e1.sub==='記録はありません'&&e1.btn==='この日に書き足す'&&e2.screen==='murmur'&&e2.day===D(-4), {e1,e2});
    await d.gotoDay(L.TODAY); await d.gotoScreen('history');
    await d.openDayDetail(D(-1));
    await tabTo(page,'[data-action="hd-reflect"]'); await key(page,'Enter',700); await settled(page);
    const e3=await page.evaluate(()=>({screen:window.__fumi.shell.getScreen(), day:window.__fumi.shell.getDay()}));
    check(G,'振り返りの「ひらく」で振り返りの画面のその日へ', e3.screen==='reflect'&&e3.day===D(-1), e3);
    await d.gotoDay(L.TODAY); await d.gotoScreen('history');

    /* 絵日記・下絵（右欄） */
    await tabTo(page,'#enikkiEntry'); await key(page,'Enter',500);
    const ek1={title:await txt(page,'#histDate'), mode:(await st(page)).histPane, pressed:await page.evaluate(()=>[...document.querySelectorAll('.cal-day[aria-pressed="true"]')].length)};
    const ekStops=[...new Set(await tabStops(page, 12))];
    const needEk=['[ek-tab:enikki]','[ek-tab:shitae]','[ek-view:shitae]','[ek-import:shitae]','[ek-del:shitae]'];
    check(G,'絵日記（PC）：入口を Enter で右欄に開く／切り替え・画像・差し替える・消す に Tab で届く', ek1.title==='十二月'&&ek1.mode==='enikki'&&ek1.pressed===0&&needEk.every(x=>ekStops.includes(x)), {ek1, missing:needEk.filter(x=>!ekStops.includes(x))});
    await tabTo(page,'[data-action="ek-view"]'); await key(page,'Enter',500);
    const v2=await page.evaluate(()=>!!document.querySelector('dialog.viewer[open]'));
    await key(page,'Escape',500);
    check(G,'絵日記：画像を Enter で大きく見る、Esc で閉じるとフォーカスが戻る', v2&&(await active(page))==='[ek-view:shitae]', await active(page));
    // 消す → もとに戻す（キーボードだけ）
    const b0=await L.waitIdle(page);
    await tabTo(page,'[data-action="ek-del"]'); await key(page,'Enter',600);
    const del={has:!!(await L.waitIdle(page))['journal:shitae:'+YM], toast:await toastNow(page), f:await active(page), sub:await txt(page,'#enikkiSub')};
    await tabTo(page,'.toast-action',80); await key(page,'Enter',600);
    const a0=await L.waitIdle(page);
    check(G,'下絵を消す → お知らせの「もとに戻す」に Tab で届き、戻すと完全に一致（入口のひとことも戻る）', !del.has&&del.toast==='下絵を消しました'&&del.f!=='BODY'&&raw(a0)===raw(b0)&&(await txt(page,'#enikkiSub'))==='下絵があります・絵日記はまだ', {del, sub:await txt(page,'#enikkiSub'), diff:L.diff(b0,a0,5)});
    // 取り込み先の月は、押した時点で決まる（ファイルを選んでいる間に月を送っても、押した月へ入る）。願いも一緒に
    await d.gotoMonth(NEXT); await page.waitForTimeout(300);
    const future={title:await txt(page,'#histDate'), tabs:await page.locator('#histBody [data-action="ek-tab"]').count()};
    await page.locator('#ekWish').fill('来月はよく歩く');
    const b1=await L.waitIdle(page);
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'), (async()=>{ await tabTo(page,'#skImport'); await page.keyboard.press('Enter'); })()]);
    const kindAtPress=(await st(page)).enikkiImportKind;
    await page.locator('#prevMonth').click(); await page.waitForTimeout(400);
    const shownWhilePicking=await txt(page,'#histDate');
    await chooser.setFiles(L.makePng(40,30,[200,180,160],'shitae.png'));
    await page.waitForFunction(()=>{ const t=document.querySelector('.toast.is-on .toast-msg'); return t&&/貼りました|読み込めません/.test(t.textContent); }, null, {timeout:10000});
    const a1b=await L.waitIdle(page);
    const changedKeys=Object.keys(a1b).filter(k=>raw(a1b[k])!==raw(b1[k]));
    const sv=a1b['journal:shitae:'+NEXT]||{};
    check(G,'未来の月は下絵だけ／取り込み先の月は「画像を取り込む」を押した時点の月（選んでいる間に月を送っても変わらない）。書いた願いも一緒に入り、控えは消える',
      future.title==='一月の下絵'&&future.tabs===0&&kindAtPress==='shitae'&&shownWhilePicking==='十二月'&&changedKeys.join()==='journal:shitae:'+NEXT&&typeof sv.img==='string'&&sv.img.startsWith('data:image/')&&sv.wish==='来月はよく歩く'&&(await toastNow(page))==='下絵を貼りました'&&(await page.evaluate(k=>window.__fumi.kit.draft.get(k),'wish:'+NEXT))===null, {future, kindAtPress, shownWhilePicking, changedKeys, wish:sv.wish});
    await d.gotoMonth(YM);
    await ctx.close();
  }

  /* ---------- スマホ（シート）・キーボードと指 ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {view:'phone', label:'history-phone'});
    await d.gotoScreen('history');
    const stops=[...new Set(await tabStops(page, 30))];
    const need=['#murmurSearchBtn','#prevMonth','#nextMonth','[cal-day:'+L.TODAY+']','#enikkiEntry'];
    check(G,'履歴（スマホ）：Tab だけで 虫めがね・月送り・カレンダー・絵日記の入口 に届く', need.every(x=>stops.includes(x)), {missing:need.filter(x=>!stops.includes(x))});
    check(G,'履歴（スマホ）：操作対象は 44px 以上（当たり判定）', (await smallTargets(page,'#screen-history')).length===0, await smallTargets(page,'#screen-history'));
    // Enter でシート → 中の Tab → ← → → Esc でマスへ戻る
    await tabTo(page,'.cal-day'); await key(page,'ArrowLeft'); await key(page,'Enter',600);
    const s1={sheet:await sheetId(page), title:await txt(page,'#detailDate'), sel:(await st(page)).detailDay};
    const inSheet=[...new Set(await tabStops(page, 8))];
    const needS=['[close]','[hd-reflect:'+D(-1)+']','[hd-prev]','[hd-next]','[hd-open:'+D(-1)+']'];
    const small1=await smallTargets(page,'#detailSheet');
    check(G,'日の詳細（シート）：Enter で開く／とじる・振り返りをひらく・前の日・次の日・この日をひらく に Tab で届く（背面へは出ない・44px 以上）', s1.sheet==='detailSheet'&&s1.title.startsWith(md(D(-1)))&&needS.every(x=>inSheet.includes(x))&&!inSheet.some(x=>x.startsWith('nav:')||x.startsWith('[cal-'))&&small1.length===0, {s1, inSheet, small1});
    await key(page,'ArrowLeft',500);
    const s2=await txt(page,'#detailDate');
    await key(page,'ArrowRight',500); await key(page,'ArrowRight',500); await key(page,'ArrowRight',500);
    const s3=await txt(page,'#detailDate');
    await key(page,'ArrowLeft',500); await key(page,'ArrowLeft',500);
    await key(page,'Escape',600); await waitClosed(page).catch(()=>{});
    const s4={f:await active(page), sel:(await st(page)).detailDay, pressed:await page.evaluate(()=>document.querySelectorAll('.cal-day[aria-pressed="true"]').length)};
    check(G,'日の詳細（シート）：← → で前後の日へ（きょうより先へは行かない）／Esc で閉じると、さいごに見ていた日のマスへフォーカス', s2.startsWith(md(D(-2)))&&s3.startsWith(md(L.TODAY))&&s4.f==='[cal-day:'+D(-2)+']'&&s4.sel===null&&s4.pressed===0, {s2,s3,s4});
    // 指で払う：日の詳細は前後の日へ。月をまたぐとカレンダーも付いてくる
    await d.openDayDetail(D(-1)); await page.waitForTimeout(450);
    await d.swipeDetail(160);
    const w1=await txt(page,'#detailDate');
    await d.swipeDetail(-160);
    const w2=await txt(page,'#detailDate');
    check(G,'日の詳細（シート）：指で払うと前後の日へ', w1.startsWith(md(D(-2)))&&w2.startsWith(md(D(-1))), {w1,w2});
    await tabTo(page,'[data-action="hd-open"]',20); await key(page,'Enter',900); await settled(page);
    const o1=await page.evaluate(()=>({screen:window.__fumi.shell.getScreen(), day:window.__fumi.shell.getDay(), sheet:!!document.querySelector('dialog.sheet[open]')}));
    check(G,'「この日をひらく」：シートを閉じて、呟きの画面のその日へ', o1.screen==='murmur'&&o1.day===D(-1)&&!o1.sheet, o1);
    await d.gotoDay(L.TODAY); await d.gotoScreen('history');
    // 絵日記のシートを払っても、日の詳細に化けない
    await tabTo(page,'#enikkiEntry'); await key(page,'Enter',600);
    const k0={sheet:await sheetId(page), title:await txt(page,'#enikkiTitle')};
    await d._swipe('#enikkiSheet', 160, 0); await d._swipe('#enikkiSheet', -160, 0);
    const k1={sheet:await sheetId(page), title:await txt(page,'#enikkiTitle'), detail:(await st(page)).detailDay, month:await txt(page,'#calTitle')};
    const small2=await smallTargets(page,'#enikkiSheet');
    check(G,'絵日記（シート）：指で払っても日の詳細に化けない（月も変わらない）／操作対象は 44px 以上', k0.sheet==='enikkiSheet'&&k1.sheet==='enikkiSheet'&&k1.title===k0.title&&k1.detail===null&&k1.month===k0.title.replace('十二月','')+YM.slice(0,4)+'年 '+Number(YM.slice(5))+'月'&&small2.length===0, {k0,k1,small2});
    // 絵日記が白紙の月：共有 → AI 共有シート／記録の無い月は断る
    await tabTo(page,'[data-action="ek-tab"][data-tab="enikki"]',20); await key(page,'Enter',400);
    const emptyStops=[...new Set(await tabStops(page, 8))];
    check(G,'絵日記が白紙のとき：この月をAIへ・画像を取り込む に Tab で届く', ['#ekShare','#ekImport'].every(x=>emptyStops.includes(x)), emptyStops);
    await key(page,'Escape',600); await waitClosed(page).catch(()=>{});
    check(G,'絵日記（シート）：Esc で閉じるとフォーカスは入口の行へ戻る', (await active(page))==='#enikkiEntry', await active(page));
    // 下絵の願い：書きかけは控える／同期受信で上書きしない／空のままは断って欄へ戻す
    await d.gotoMonth(NEXT);
    const small3=await smallTargets(page,'#screen-history');
    check(G,'履歴（スマホ）：ほかの月を見ているとき（「今月へ」が出ている）も、操作対象は 44px 以上', small3.length===0&&await page.locator('#calBack').isVisible(), small3);
    await d.openEnikki();
    await page.locator('#ekWish').fill('書きかけの願い');
    await page.evaluate(()=>window.__fumi.settingsUi.syncRefreshUI()); await page.waitForTimeout(250);
    const wv1=await page.locator('#ekWish').inputValue();
    await key(page,'Escape',600); await waitClosed(page).catch(()=>{});
    const b2=await L.waitIdle(page);
    await d.openEnikki();
    const wv2=await page.locator('#ekWish').inputValue();
    check(G,'下絵の願い：同期受信の描き直しで書いている途中の欄を上書きしない／閉じても書きかけは控えてあり、開き直すと戻る（保存はまだ）', wv1==='書きかけの願い'&&wv2==='書きかけの願い'&&!b2['journal:shitae:'+NEXT], {wv1,wv2});
    await page.locator('#ekWish').fill('');
    await tabTo(page,'#skShare',20); await key(page,'Enter',400);
    check(G,'下絵：願いが空のまま共有は断り、願いの欄へフォーカスを戻す', (await toastNow(page))==='願いをひとこと書いてください'&&(await active(page))==='#ekWish'&&raw(await L.waitIdle(page))===raw(b2), {toast:await toastNow(page), f:await active(page)});
    await d.closeSheets(); await d.gotoMonth(YM);
    await ctx.close();
  }

  /* ---------- ことばで探す（PC・キーボードだけ） ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'search-pc'});
    await page.evaluate(()=>document.activeElement&&document.activeElement.blur());
    await key(page,'/',600);
    const o={sheet:await sheetId(page), f:await active(page), screen:await page.evaluate(()=>window.__fumi.shell.getScreen())};
    await page.keyboard.type('ほっとした'); await page.waitForTimeout(500);
    const r=await page.evaluate(()=>({kinds:[...document.querySelectorAll('#searchBody .s-item')].map(el=>el.dataset.kind), marks:document.querySelectorAll('#searchBody mark').length, count:document.querySelector('#searchCount').textContent, chips:[...document.querySelectorAll('#searchKinds .chip')].map(c=>c.textContent.replace(/\s+/g,''))}));
    check(G,'ことばで探す：「/」で開き入力欄へ／呟き・振り返り・文箱を横断して新しい順、一致に印、種類ごとの件数', o.sheet==='searchSheet'&&o.f==='#searchInput'&&o.screen==='murmur'&&r.kinds.join()==='fubako,reflect,murmur'&&r.marks>=3&&r.count==='3 件'&&r.chips.join()==='すべて3,呟き1,振り返り1,文箱1', {o,r});
    await key(page,'ArrowDown',150); const k1=await page.evaluate(()=>document.activeElement.dataset.i);
    await key(page,'ArrowDown',150); const k2=await page.evaluate(()=>document.activeElement.dataset.i);
    await key(page,'ArrowUp',150); await key(page,'ArrowUp',150); const k3=await active(page);
    const sStops=[...new Set(await tabStops(page, 12))];
    check(G,'ことばで探す：↓ で結果へ、↑ で入力欄へ戻る／消す・種類・結果・とじる に Tab で届く（背面へは出ない）', k1==='0'&&k2==='1'&&k3==='#searchInput'&&['#searchClear','[s-kind:all]','[s-kind:murmur]','[s-go:fubako]','[s-go:reflect]','[s-go:murmur]','[close]'].every(x=>sStops.includes(x))&&!sStops.some(x=>x.startsWith('nav:')), {k1,k2,k3,sStops});
    // 種類でしぼる（フォーカスはチップに残る）
    await tabTo(page,'[data-action="s-kind"][data-kind="murmur"]',30); await key(page,'Enter',250);
    const f1={n:await page.locator('#searchBody .s-item').count(), f:await active(page), pressed:await page.evaluate(()=>document.querySelector('#searchKinds [aria-pressed="true"]').dataset.kind)};
    check(G,'ことばで探す：種類のチップでしぼる（フォーカスはチップに残る）', f1.n===1&&f1.f==='[s-kind:murmur]'&&f1.pressed==='murmur', f1);
    // 呟きへ飛ぶ：その日の呟き画面で、該当の呟きが光ってフォーカスされる
    await tabTo(page,'.s-item',20); await page.keyboard.press('Enter');
    await waitClosed(page); await settled(page); await page.waitForTimeout(500);
    const j1=await page.evaluate(()=>{ const a=document.activeElement, f=document.querySelector('#murmurFeed .murmur.found'); return {screen:window.__fumi.shell.getScreen(), day:window.__fumi.shell.getDay(), found:f?f.textContent.includes('ほっとした'):false, focusOnIt:!!(f&&(a===f||f.contains(a)))}; });
    check(G,'ことばで探す：呟きの結果を Enter → 呟きの画面のその日へ。該当の呟きが光り、フォーカスもそこへ', j1.screen==='murmur'&&j1.day===D(-9)&&j1.found&&j1.focusOnIt, j1);
    // 開き直すと同じことば（選択済み）→ 振り返りへ
    await page.evaluate(()=>document.activeElement&&document.activeElement.blur());
    await key(page,'/',600);
    const again={v:await page.locator('#searchInput').inputValue(), n:await page.locator('#searchBody .s-item').count()};
    await d.filterSearch('reflect'); await tabTo(page,'.s-item',30); await page.keyboard.press('Enter');
    await waitClosed(page); await settled(page); await page.waitForTimeout(400);
    const j2=await page.evaluate(()=>({screen:window.__fumi.shell.getScreen(), day:window.__fumi.shell.getDay(), focusInScreen:!!(document.activeElement&&document.activeElement.closest('#screen-reflect')), focusTag:document.activeElement.tagName}));
    check(G,'ことばで探す：開き直すと同じことばが残っている／振り返りの結果 → 振り返りの画面のその日へ（フォーカスは画面の見出しへ。body に落ちない）', again.v==='ほっとした'&&again.n>=1&&j2.screen==='reflect'&&j2.day===D(-9)&&j2.focusInScreen&&j2.focusTag==='H2', {again,j2});
    // 文箱へ
    await d.gotoDay(L.TODAY);
    await d.openSearch(); await d.filterSearch('fubako'); await tabTo(page,'.s-item',30); await page.keyboard.press('Enter');
    await page.waitForSelector('#fubakoSheet[open]',{timeout:5000}).catch(()=>{}); await page.waitForTimeout(300);
    const j3={screen:await page.evaluate(()=>window.__fumi.shell.getScreen()), sheet:await sheetId(page), body:(await page.locator('#fbBody').innerText().catch(()=>'')).includes('ほっとした')};
    check(G,'ことばで探す：文箱の結果 → 文箱のその便りが開く', j3.screen==='fubako'&&j3.sheet==='fubakoSheet'&&j3.body, j3);
    await d.closeSheets();
    // 文（伝言・返事）へ：書いた日の詳細
    await d.gotoScreen('history');
    await d.openSearch(); await d.typeSearch('安心して歩けた');
    const lr=await page.evaluate(()=>[...document.querySelectorAll('#searchBody .s-item')].map(el=>el.dataset.kind+':'+el.textContent.replace(/\s+/g,' ').trim().slice(0,60)));
    await tabTo(page,'.s-item',30); await page.keyboard.press('Enter');
    await page.waitForSelector('#searchSheet:not([open])',{state:'attached'}); await settled(page); await page.waitForTimeout(600);
    const j4={screen:await page.evaluate(()=>window.__fumi.shell.getScreen()), pane:await txt(page,'#histDate'), body:(await page.locator('#histBody').innerText()).includes('安心して歩けた')};
    check(G,'ことばで探す：文の返事でも見つかる → 履歴の、その文を書いた日の詳細へ', lr.length===1&&lr[0].startsWith('letter:')&&/返事/.test(lr[0])&&j4.screen==='history'&&j4.pane.startsWith(md(D(-2)))&&j4.body, {lr,j4});
    // 追伸・1 文字・長い語・0 件・未読の文
    await page.evaluate(async()=>{ const f=window.__fumi; await f.model.saveFubakoNote(f.model.newFubakoNote('', 'ChatGPT に聞いたことの控え。', '')); });
    await d.openSearch(); await d.typeSearch('上出来');
    const echo=await page.evaluate(()=>[...document.querySelectorAll('#searchBody .s-item')].map(el=>el.dataset.kind+':'+!!el.querySelector('.s-sub mark')));
    await d.typeSearch('た');
    const one={n:await page.locator('#searchBody .s-item').count(), over:await overflow(page,['#searchBody','#searchSheet','#searchKinds'])};
    await d.typeSearch('abcdefghij'.repeat(30));
    const long={count:await txt(page,'#searchCount'), over:await overflow(page,['#searchBody','#searchSheet']), empty:await txt(page,'#searchBody .empty-title')};
    await d.typeSearch('CHATgpt');
    const upper=await page.locator('#searchBody .s-item').count();
    await d.typeSearch('chatGPT');
    const lower=await page.locator('#searchBody .s-item').count();
    check(G,'ことばで探す：追伸でも見つかる／1 文字・とても長い語・0 件でも横にはみ出さない／大文字小文字を区別しない', echo.includes('murmur:true')&&one.n>10&&one.over.length===0&&long.count==='0 件'&&long.over.length===0&&long.empty==='見つかりませんでした'&&upper===1&&lower===1, {echo,one,long,upper,lower});
    await tabTo(page,'#searchClear',30); await key(page,'Enter',400);
    const cleared={v:await page.locator('#searchInput').inputValue(), f:await active(page), n:await page.locator('#searchBody .s-item').count()};
    await key(page,'Escape',600); await waitClosed(page).catch(()=>{});
    check(G,'ことばで探す：「消す」で空に戻り入力欄へ／Esc で閉じる', cleared.v===''&&cleared.f==='#searchInput'&&cleared.n===0&&(await sheetId(page))===null, cleared);
    // 上限 100 件
    await page.evaluate(async()=>{ const f=window.__fumi; const ms=Array.from({length:130},(_,i)=>({id:'lim'+i, text:'上限の確認 '+i, ts:Date.now()-i*1000, time:'10:00'})); await f.model.setDay('2026-10-01', {murmurs:ms, reflection:null}); });
    await d.openSearch(); await d.typeSearch('上限の確認');
    const lim={n:await page.locator('#searchBody .s-item').count(), count:await txt(page,'#searchCount')};
    check(G,'ことばで探す：結果は 100 件まで（その旨を添える）', lim.n===100&&/100 件まで/.test(lim.count), lim);
    // 種類でしぼると、その種類だけで探し直す（まとめての 100 件から漏れた古い便りにも届く）。チップの数は一致の総数
    await page.evaluate(async()=>{ const f=window.__fumi; for(let i=0;i<30;i++) await f.model.saveFubakoNote({id:'lf'+i, title:'古い便り '+i, text:'上限の確認 の便り '+i, ts:new Date('2026-09-01T09:00:00+09:00').getTime()+i*1000}); });
    await d.typeSearch(''); await d.typeSearch('上限の確認');
    const k0={n:await page.locator('#searchBody .s-item').count(), fb:await page.locator('#searchBody .s-item[data-kind="fubako"]').count(), count:await txt(page,'#searchCount'), chips:await page.evaluate(()=>[...document.querySelectorAll('#searchKinds .chip')].map(c=>c.textContent.replace(/\s+/g,'')))};
    await d.filterSearch('fubako'); await page.waitForTimeout(300);
    const k1x={n:await page.locator('#searchBody .s-item').count(), fb:await page.locator('#searchBody .s-item[data-kind="fubako"]').count(), count:await txt(page,'#searchCount')};
    await d.filterSearch('murmur'); await page.waitForTimeout(300);
    const k2x={n:await page.locator('#searchBody .s-item').count(), count:await txt(page,'#searchCount')};
    check(G,'ことばで探す：種類のチップは、その種類だけで 100 件まで探し直す（古い文箱 30 通に届く）。打ち切りの添え書きは、しぼった種類が 100 件を超えたときだけ',
      k0.n===100&&k0.fb===0&&k0.chips.join()==='すべて160,呟き130,文箱30'&&/100 件まで/.test(k0.count)&&k1x.n===30&&k1x.fb===30&&k1x.count==='30 件'&&k2x.n===100&&/100 件まで/.test(k2x.count), {k0,k1x,k2x});
    await d.filterSearch('all');
    // 届いていて、まだひらいていない文：本文を出さない（日の詳細の「届いた文」と同じ）
    await d.typeSearch('机の上');
    const un=await page.evaluate(()=>[...document.querySelectorAll('#searchBody .s-item')].map(el=>el.dataset.kind+':'+el.textContent.replace(/\s+/g,' ').trim()));
    check(G,'ことばで探す：届いていて未読の文は、本文を出さない', un.length===1&&un[0].startsWith('letter:')&&un[0].includes('まだひらいていない文です')&&!un[0].includes('片づけて'), un);
    // 文箱：記号を外した平文で探す（「**」だけでは当たらない。表の区切り行は抜粋に出ない）
    await page.evaluate(async()=>{ const f=window.__fumi; await f.model.saveFubakoNote({id:'ltb', title:'表の便り', text:'| x | y |\n|---|:---:|\n| 表のなかみ | 1 |\n\n**強調**', ts:new Date('2026-09-02T09:00:00+09:00').getTime()}); });
    await d.typeSearch('**'); const sym=await page.locator('#searchBody .s-item').count();
    await d.typeSearch('表のなかみ'); const tb=await page.evaluate(()=>[...document.querySelectorAll('#searchBody .s-item')].map(el=>el.textContent.replace(/\s+/g,' ').trim()+' marks='+el.querySelectorAll('mark').length));
    check(G,'ことばで探す：文箱は記号を外した文で探す（「**」は 0 件）／表の区切り（---）は抜粋に出ない', sym===0&&tb.length===1&&!tb[0].includes('---')&&/marks=1$/.test(tb[0]), {sym,tb});
    // 差出日が壊れた文：届いたあて先の日の詳細へ。どちらの日も使えなければ、閉じずに知らせる
    await page.evaluate(async(to)=>{ const f=window.__fumi; f.model.LETTERS.push({from:'こわれた日付', to, text:'壊れた差出日の文', ts:5, readAt:6}, {from:'xx', to:'yy', text:'両方こわれた文', ts:7}); }, D(-5));
    await d.typeSearch('壊れた差出日'); await tabTo(page,'.s-item',30); await page.keyboard.press('Enter');
    await page.waitForSelector('#searchSheet:not([open])',{state:'attached'}); await settled(page); await page.waitForTimeout(600);
    const bad1={screen:await page.evaluate(()=>window.__fumi.shell.getScreen()), pane:await txt(page,'#histDate'), body:(await page.locator('#histBody').innerText()).includes('壊れた差出日の文')};
    await d.openSearch(); await d.typeSearch('両方こわれた'); await tabTo(page,'.s-item',30); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    const bad2={sheet:await sheetId(page), toast:await toastNow(page), f:await active(page)};
    check(G,'ことばで探す：差出日が壊れた文 → あて先の日の詳細へ／日付がどちらも無ければ「この文の日付が分かりません」（シートは閉じない）', bad1.screen==='history'&&bad1.pane.startsWith(md(D(-5)))&&bad1.body&&bad2.sheet==='searchSheet'&&bad2.toast==='この文の日付が分かりません', {bad1,bad2});
    await d.closeSheets();
    await ctx.close();
  }

  /* ---------- 修正の確認：種類チップの折り返し（390・320）／日送りの連打／画像ビューア ---------- */
  for(const [w,h] of [[390,844],[320,568]]){
    const {ctx,page,d}=await open(browser, base, {label:'chips-'+w});
    await page.setViewportSize({width:w, height:h});
    await d.openSearch(); await d.typeSearch('の'); await page.waitForTimeout(300);
    const cs=await page.evaluate(()=>({n:document.querySelectorAll('#searchKinds .chip').length, out:[...document.querySelectorAll('#searchKinds .chip')].filter(c=>{ const r=c.getBoundingClientRect(); return r.left<0||r.right>innerWidth; }).length, scroll:document.querySelector('#searchKinds').scrollWidth>document.querySelector('#searchKinds').clientWidth+1}));
    check(G,'ことばで探す（'+w+'px）：種類のチップ 5 個がすべて画面の中にある（横へ流れない）', cs.n===5&&cs.out===0&&!cs.scroll, cs);
    await ctx.close();
  }
  for(const view of ['phone','pc']){
    const {ctx,page,d}=await open(browser, base, {view, label:'daystep-'+view});
    await d.gotoScreen('history'); await d.openDayDetail(D(-1));
    await page.evaluate(()=>{ for(let i=0;i<15;i++) document.querySelector('[data-action="hd-prev"]').click(); });
    await page.waitForTimeout(1200);
    const ds15=await page.evaluate(()=>({title:(document.querySelector('#detailSheet[open] #detailDate')||document.querySelector('#histDate')).textContent, sel:[...document.querySelectorAll('.cal-day[aria-pressed="true"]')].map(x=>x.dataset.ds), cells:document.querySelectorAll('.cal-day').length}));
    check(G,'日の詳細（'+view+'）：月をまたいで「前の日」を続けて 15 回 → 押した回数ぶん進む（'+md(D(-16))+'）', ds15.title.startsWith(md(D(-16)))&&ds15.sel.join()===D(-16)&&ds15.cells===30, ds15);
    if(view==='phone'){
      // 画像ビューア：読み上げ名は渡した名前。背面は透けない（不透明）
      await d.closeSheets(); await d.gotoMonth(L.TODAY.slice(0,7)); await d.openEnikki(); await page.locator('.ek-img').first().click(); await page.waitForTimeout(500);
      const vw=await page.evaluate(()=>{ const v=document.querySelector('dialog.viewer[open]'); if(!v) return null; const bg=getComputedStyle(v).backgroundColor, m=bg.match(/\/\s*([\d.]+)\)|rgba\([^)]*,\s*([\d.]+)\)/); return {label:v.getAttribute('aria-label'), alt:v.querySelector('img').alt, bg, alpha:m?Number(m[1]||m[2]):1}; });
      check(G,'画像ビューア：読み上げ名が渡した名前（「画像」固定でない）／背面が透けない', !!vw&&vw.label===vw.alt&&/^この月の/.test(vw.label)&&vw.alpha===1, vw);
    }
    await ctx.close();
  }

  /* ---------- 色と幅：ヒートマップの数字のコントラスト（明・暗）、900〜1099px・横向き・320px ---------- */
  for(const scheme of ['light','dark']){
    const ctx=await L.newContext(browser,{view:'phone', colorScheme:scheme, dsf:1});
    const page=await ctx.newPage(); L.collectErrors(page,'history-contrast-'+scheme,errors);
    // 今月に 5 つの段階がそろうよう、記録の無い日に呟きを 1 件だけ足した種で測る
    const seed5={...seed, ['journal:day:'+D(-4)]:{murmurs:[{id:'lv1', text:'ひとこと。', ts:new Date(D(-4)+'T09:00:00+09:00').getTime(), time:'09:00'}], reflection:null}};
    await L.seedPage(page, base, seed5); await page.goto(base+'/index.html');
    const d=createDriver(page); await d.waitReady(); await d.gotoScreen('history'); await page.waitForTimeout(300);
    const res=await page.evaluate(()=>{
      const cv=document.createElement('canvas'); cv.width=cv.height=1; const g=cv.getContext('2d',{willReadFrequently:true});
      const rgb=(c,under)=>{ g.clearRect(0,0,1,1); if(under){ g.fillStyle=under; g.fillRect(0,0,1,1); } g.fillStyle=c; g.fillRect(0,0,1,1); const p=g.getImageData(0,0,1,1).data; return [p[0],p[1],p[2]]; };
      const lum=([r,gg,b])=>{ const f=v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(r)+0.7152*f(gg)+0.0722*f(b); };
      const ratio=(a,b)=>{ const x=lum(a), y=lum(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
      const paper=getComputedStyle(document.querySelector('.app')).backgroundColor, base=getComputedStyle(document.body).backgroundColor;
      const out={};
      for(const lv of [0,1,2,3,4]){ const c=document.querySelector('#calGrid .cal-day.lv'+lv+':not(:disabled) .cal-day-box'); if(!c){ out['lv'+lv]=null; continue; }
        const cs=getComputedStyle(c), bg=cs.backgroundColor==='rgba(0, 0, 0, 0)'?rgb(paper, base):rgb(cs.backgroundColor, base);
        out['lv'+lv]=Math.round(ratio(rgb(cs.color), bg)*100)/100; }
      const fu=document.querySelector('#calGrid .cal-day:disabled .cal-day-box'); if(fu){ out.future=Math.round(ratio(rgb(getComputedStyle(fu).color), rgb(paper, base))*100)/100; }
      return out; });
    const vals=Object.values(res);
    check(G,'ヒートマップ（'+(scheme==='light'?'明':'暗')+'）：0〜4 段階と未来の日の数字が、どれも地の色に対して 4.5:1 以上（実測）', vals.length===6&&vals.every(v=>v!==null&&v>=4.5), res);
    await ctx.close();
  }
  for(const [label,vp,max] of [['1000px（900〜1099px）',{width:1000,height:800},60.5],['横向き 844x390',{width:844,height:390},60.5],['タブレット 768px',{width:768,height:1024},60.5],['320px',{width:320,height:568},60.5]]){
    const {ctx,page,d}=await open(browser, base, {view:vp.width>=900?'pc':'phone', label:'history-'+vp.width});
    await page.setViewportSize(vp); await page.waitForTimeout(200);
    await d.gotoScreen('history'); await page.waitForTimeout(300);
    const m=await page.evaluate(()=>{ const c=document.querySelector('#calGrid .cal-day').getBoundingClientRect(), g=document.querySelector('#histCal').getBoundingClientRect(), s=document.querySelector('#screen-history');
      return {cell:[Math.round(c.width*10)/10, Math.round(c.height*10)/10], cal:Math.round(g.width), over:s.scrollWidth>s.clientWidth+1||document.documentElement.scrollWidth>innerWidth+1, pane:getComputedStyle(document.querySelector('#histDetail')).display!=='none', fits:s.scrollHeight<=s.clientHeight+1}; });
    await d.openDayDetail(D(-1)); await page.waitForTimeout(450);
    const sh=await page.evaluate(()=>{ const el=document.querySelector('#detailSheet[open]'); if(!el) return null; const r=el.getBoundingClientRect(), b=document.querySelector('#detailSheet [data-action="hd-open"]').getBoundingClientRect(); return {inView:r.left>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.top>=-1, btnIn:b.bottom<=innerHeight+1&&b.right<=innerWidth+1&&b.left>=0, over:el.scrollWidth>el.clientWidth+1}; });
    check(G,'幅 '+label+'：横にはみ出さない／マスは 44〜60px に収まる／日の詳細はシートで、下端の「この日をひらく」が画面内', !m.over&&m.cell[0]>=39.5&&m.cell[0]<=max&&m.cell[1]>=43.5&&m.cell[1]<=max&&!m.pane&&sh&&sh.inView&&sh.btnIn&&!sh.over, {m,sh});
    await ctx.close();
  }
}

/* 振り返り・未来のわたしへの伝言（js/ui/reflect.js）：キーボードだけの操作、伝言の書き換え規則、保存バー、書きかけ、0時またぎの表示 */
async function runReflect(browser, base){
  const G='reflect';
  const at=(d,h,m)=>new Date(d+'T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':00+09:00').getTime();
  const desc=`(()=>{ const a=document.activeElement; if(!a||a===document.body) return 'BODY';
    if(a.id) return '#'+a.id; const ds=a.dataset||{};
    if(ds.action) return '['+ds.action+(ds.to?':'+ds.to:'')+']';
    if(ds.screen) return 'nav:'+ds.screen; if(a.hasAttribute('data-sheet-close')) return '[close]';
    return a.tagName.toLowerCase()+(a.className&&typeof a.className==='string'?'.'+a.className.split(' ')[0]:''); })()`;
  const active=page=>page.evaluate(desc);
  const tabStops=async(page,n)=>{ const out=[]; for(let i=0;i<n;i++){ await page.keyboard.press('Tab'); const x=await active(page); if(!out.includes(x)) out.push(x); } return out; };
  const tabTo=async(page,sel,max)=>{ for(let i=0;i<(max||70);i++){ if(await page.evaluate(sel=>{ const a=document.activeElement; return !!(a&&a.matches&&a.matches(sel)); }, sel)) return true; await page.keyboard.press('Tab'); } return false; };
  const key=async(page,k,ms)=>{ await page.keyboard.press(k); await page.waitForTimeout(ms||300); };
  const toastNow=page=>page.evaluate(()=>{ const t=document.querySelector('.toast.is-on .toast-msg'); return t?t.textContent:''; });
  const st=page=>page.evaluate(()=>window.__fumi.state);
  const val=(page,sel)=>page.locator(sel).inputValue();
  const blur=page=>page.evaluate(()=>{ if(document.activeElement&&document.activeElement.blur) document.activeElement.blur(); });
  const lsDraft=(page,k)=>page.evaluate(k=>window.__fumi.kit.draft.get(k), k);
  const drafts=page=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:')).sort());
  const bar=page=>page.evaluate(()=>{ const b=document.querySelector('#saveReflect'), n=document.querySelector('#savedNote');
    return {status:n.textContent, label:b.textContent, disabled:b.disabled, primary:b.classList.contains('btn--primary')}; });
  const letters=async page=>(await L.waitIdle(page))['journal:letters'];
  const okTo=ls=>ls.every(l=>/^\d{4}-\d{2}-\d{2}$/.test(l.to)&&!isNaN(new Date(l.to+'T00:00:00').getTime())&&(l.relayTo===undefined||/^\d{4}-\d{2}-\d{2}$/.test(l.relayTo)))&&new Set(ls.map(l=>l.to)).size===ls.length;
  const smallTargets=(page,root)=>page.evaluate(root=>{
    const out=[]; for(const el of document.querySelectorAll(root+' button,'+root+' select,'+root+' input:not([type=file]),'+root+' textarea,'+root+' summary')){
      if(!el.getClientRects().length||el.getAttribute('aria-hidden')==='true') continue; const r=el.getBoundingClientRect(); let w=r.width, h=r.height;
      for(const p of ['::before','::after']){ const cs=getComputedStyle(el,p); if(cs.content&&cs.content!=='none'&&cs.position==='absolute'){ const ph=parseFloat(cs.height), pw=parseFloat(cs.width); if(ph>h) h=ph; if(pw>w) w=pw; } }
      if(h<43.5||w<43.5) out.push((el.id||el.dataset.action||el.tagName)+' '+Math.round(w)+'x'+Math.round(h)); }
    return out; }, root);
  // 画面の中で見えている文字の、いちばん小さい大きさ（px）
  const minFont=page=>page.evaluate(()=>{ let min=99, who=''; const w=document.createTreeWalker(document.querySelector('#screen-reflect'), NodeFilter.SHOW_TEXT);
    for(let n=w.nextNode(); n; n=w.nextNode()){ if(!n.textContent.trim()) continue; const el=n.parentElement; if(!el.getClientRects().length||el.closest('.visually-hidden')) continue;
      const f=parseFloat(getComputedStyle(el).fontSize); if(f<min){ min=f; who=el.className||el.tagName; } } return {min, who}; });
  // 文字と地のコントラスト（地は、透明でない最初の祖先の背景）
  const contrasts=(page,sels)=>page.evaluate(sels=>{
    const rgb=s=>{ const m=String(s).match(/[\d.]+/g)||[]; return m.map(Number); };
    const lum=([r,g,b])=>{ const f=v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
    const bgOf=el=>{ for(let n=el; n; n=n.parentElement){ const c=rgb(getComputedStyle(n).backgroundColor); if(c.length>=3&&(c.length===3||c[3]>0.99)) return c; } return [255,255,255]; };
    const out={}; for(const s of sels){ const el=document.querySelector(s); if(!el||!el.getClientRects().length){ out[s]=null; continue; }
      const a=lum(rgb(getComputedStyle(el).color)), b=lum(bgOf(el)); out[s]=Math.round(((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05))*100)/100; } return out; }, sels);
  const overflow=(page,sels)=>page.evaluate(sels=>sels.filter(s=>{ const el=document.querySelector(s); return el&&el.scrollWidth>el.clientWidth+1; }).concat(document.documentElement.scrollWidth>innerWidth+1?['html']:[]), sels);
  const L0=seed['journal:letters'];
  const TOM=D(1);

  /* ---------- PC・キーボードだけ：一通りの操作と、伝言の書き換え規則 ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'reflect-pc'});
    const idb0=await L.waitIdle(page);
    await tabTo(page,'.nav-item[data-screen="reflect"]'); await key(page,'Enter',500); await settled(page);
    const s0=await page.evaluate(()=>({screen:window.__fumi.shell.getScreen(), h2:[...document.querySelectorAll('#screen-reflect h2')].filter(h=>h.getClientRects().length).map(h=>h.textContent.replace(/\s+/g,' ').trim()),
      g:document.querySelector('#gToggle').getAttribute('aria-expanded'), dg:document.querySelector('#dengonToggle').getAttribute('aria-expanded'), dengon:document.querySelector('#dengonInput').value,
      status:document.querySelector('#savedNote').getAttribute('role'), items:document.querySelectorAll('#gList .rf-g-item').length, ai:document.querySelector('#aiDraftBtn').disabled}));
    check(G,'構成：集めた呟き → 本文 → 未来のわたしへ（結んだ文があるのでひらいている）→ 結ばれている文。見出しは h2', s0.screen==='reflect'&&s0.h2.length===4&&/集めた呟き/.test(s0.h2[0])&&/振り返りの本文/.test(s0.h2[1])&&/未来のわたしへ/.test(s0.h2[2])&&s0.h2[3]==='結ばれている文'&&s0.g==='true'&&s0.dg==='true'&&s0.dengon===L0.find(l=>l.to===TOM).text&&s0.status==='status'&&s0.items===4&&!s0.ai, s0);
    const stops=await tabStops(page, 30);
    const need=['#gToggle','#reflectInput','#aiDraftBtn','#dengonToggle','#destTomorrow','#destPick','#destKokoromi','#dengonInput','[rf-p-edit:'+TOM+']','[rf-p-untie:'+TOM+']','[rf-p-edit:'+D(10)+']','[rf-p-untie:'+D(10)+']'];
    check(G,'Tab だけで 畳む・本文・AI 下書き・伝言の見出し・あて先 2 つ・こころみ・伝言・結ばれている文（なおす／解く）に届く。隠した日付欄には止まらない', need.every(x=>stops.includes(x))&&!stops.includes('#destDate'), {missing:need.filter(x=>!stops.includes(x)), stops});
    // 畳む・ひらく（Enter / Space）。好みは端末の中に残り、記録は変わらない
    await page.evaluate(()=>{ document.activeElement.blur(); document.querySelector('#screen-reflect').scrollTop=0; });
    await tabTo(page,'#gToggle'); await key(page,'Enter');
    const f1=await page.evaluate(()=>({exp:document.querySelector('#gToggle').getAttribute('aria-expanded'), shown:document.querySelector('#gBody').getClientRects().length>0, ls:localStorage.getItem('fumi:gatheredFolded')}));
    await key(page,' ');
    const f2=await page.evaluate(()=>({exp:document.querySelector('#gToggle').getAttribute('aria-expanded'), shown:document.querySelector('#gBody').getClientRects().length>0, ls:localStorage.getItem('fumi:gatheredFolded')}));
    await tabTo(page,'#dengonToggle'); await key(page,'Enter');
    const f3=await page.evaluate(()=>({exp:document.querySelector('#dengonToggle').getAttribute('aria-expanded'), shown:document.querySelector('#dengonInput').getClientRects().length>0, meta:document.querySelector('#dengonMeta').textContent}));
    await key(page,'Enter');
    const f4=await page.evaluate(()=>({exp:document.querySelector('#dengonToggle').getAttribute('aria-expanded'), shown:document.querySelector('#dengonInput').getClientRects().length>0}));
    check(G,'集めた呟き・伝言を Enter / Space で畳む・ひらく（aria-expanded。畳んだ伝言には「結んであります」）。記録は変わらない', f1.exp==='false'&&!f1.shown&&f1.ls==='1'&&f2.exp==='true'&&f2.shown&&f2.ls===null&&f3.exp==='false'&&!f3.shown&&f3.meta==='結んであります'&&f4.exp==='true'&&f4.shown&&raw(await L.waitIdle(page))===raw(idb0), {f1,f2,f3,f4});
    // 本文を書く → 書きかけ → Ctrl+Enter で出す。伝言欄には触れない → 伝言は 1 つも変わらない
    const b0=await bar(page);
    await page.evaluate(()=>{ document.activeElement.blur(); });
    await tabTo(page,'#reflectInput'); await page.keyboard.type('キーボードで書いた振り返り');
    const b1=await bar(page); const dr1=await lsDraft(page,'reflect:'+L.TODAY);
    await key(page,'Control+Enter',500);
    let db=await L.waitIdle(page);
    const b2=await bar(page), t2=await toastNow(page);
    check(G,'はじめは押せない → 書くと「書きかけ」＋主ボタンが紅 → Ctrl+Enter で出す →「21:10 にのこしました」（伝言が無いので「出しました」と言わない。控えは消え、ボタンは落ち着く）', b0.disabled&&b0.status===''&&b0.label==='あしたへ文を出す'&&b1.status==='書きかけ'&&!b1.disabled&&b1.primary&&dr1==='キーボードで書いた振り返り'&&db['journal:day:'+L.TODAY].reflection.text==='キーボードで書いた振り返り'&&b2.status==='21:10 にのこしました'&&!b2.primary&&!b2.disabled&&t2==='振り返りをのこしました'&&(await drafts(page)).length===0, {b0,b1,b2,t2});
    check(G,'伝言の規則：伝言欄に触れずに出す → journal:letters は 1 文字も変わらない（from・ts・readAt・reply・relayTo とも）', raw(db['journal:letters'])===raw(idb0['journal:letters']), db['journal:letters'].find(l=>l.to===TOM));
    // 触れたが、結ばれている文と同じに戻した → 変わらない
    await tabTo(page,'#dengonInput'); await page.keyboard.press('End'); await page.keyboard.type('あ'); const b3=await bar(page); await page.keyboard.press('Backspace'); const b4=await bar(page);
    await key(page,'Control+Enter',500);
    db=await L.waitIdle(page);
    check(G,'伝言の規則：伝言欄に書いて消し、結ばれている文と同じに戻して出す → 変わらない（書いている間は「書きかけ」）', b3.status==='書きかけ'&&b4.status!=='書きかけ'&&raw(db['journal:letters'])===raw(idb0['journal:letters']), {b3,b4});
    // あて先だけ変えて（既に文のある日）、書き直さずに出す → 変わらない
    await d.setDengonDest(D(10));
    const p1=await page.evaluate(()=>({v:document.querySelector('#dengonInput').value, note:document.querySelector('#destNote').textContent, pick:document.querySelector('#destPick').textContent, pressed:[document.querySelector('#destTomorrow').getAttribute('aria-pressed'), document.querySelector('#destPick').getAttribute('aria-pressed')], kk:document.querySelector('#destKokoromi').getAttribute('aria-pressed'), label:document.querySelector('#dengonLabel').textContent}));
    await tabTo(page,'#reflectInput'); await key(page,'Control+Enter',500);
    db=await L.waitIdle(page);
    check(G,'あて先を日付でえらぶ → その日に結ばれている文が欄に出る（注記・チップの表示・こころみの印も）。書き直さずに出す → 変わらない', p1.v===L0.find(l=>l.to===D(10)).text&&/12月22日/.test(p1.note)&&p1.pick==='12月22日'&&p1.pressed.join()==='false,true'&&p1.kk==='false'&&p1.label==='未来のわたしへ、ひとこと'&&raw(db['journal:letters'])===raw(idb0['journal:letters']), p1);
    // 壊れた日付・過ぎた日は受け取らない
    const bad=[];
    for(const v of ['', D(0), D(-3), '2026-02-31']){
      await page.evaluate(v=>{ const el=document.querySelector('#destDate'); el.value=v; el.dispatchEvent(new Event('change',{bubbles:true})); }, v);
      bad.push(await page.evaluate(()=>window.__fumi.state.dengonDest));
    }
    check(G,'あて先に、空・きょう・過ぎた日・実在しない日付は受け取らない（えらんでいた日のまま）', bad.every(x=>x===D(10)), bad);
    // こころみの印だけ変える → その 1 通だけ、きょうから・いまの時刻で結び直す
    await page.locator('#destTomorrow').focus(); await key(page,'Enter');
    await tabTo(page,'#destKokoromi'); await key(page,' ');
    const k1=await page.evaluate(()=>({kk:document.querySelector('#destKokoromi').getAttribute('aria-pressed'), label:document.querySelector('#dengonLabel').textContent, kkDraft:localStorage.getItem('fumi:draft:dengonkk:'+window.__fumi.dates.tomorrowKey())}));
    const b5=await bar(page);
    await tabTo(page,'#dengonInput'); await key(page,'Control+Enter',500);
    db=await L.waitIdle(page);
    const tomL=db['journal:letters'].find(l=>l.to===TOM), others=db['journal:letters'].filter(l=>l.to!==TOM), others0=idb0['journal:letters'].filter(l=>l.to!==TOM);
    check(G,'伝言の規則：こころみの印だけ外して出す → その宛先の 1 通だけ、きょうから結び直す（文面は同じ・ほかの文は不変・印の控えは消える）', k1.kk==='false'&&k1.label==='未来のわたしへ、ひとこと'&&!!k1.kkDraft&&b5.status==='書きかけ'&&tomL&&tomL.from===L.TODAY&&tomL.text===L0.find(l=>l.to===TOM).text&&tomL.kokoromi===undefined&&raw(others)===raw(others0)&&okTo(db['journal:letters'])&&(await drafts(page)).length===0, {k1, tomL});
    // 空にして出す＝取り消し
    await tabTo(page,'#dengonInput'); await page.keyboard.press('Control+A'); await page.keyboard.press('Delete');
    const b6=await bar(page);
    await key(page,'Control+Enter',500);
    db=await L.waitIdle(page);
    const pend=await d.pendingLetters();
    check(G,'伝言の規則：空にして出す → その宛先の文だけ取り消し（ほかの文は不変。結ばれている文の一覧からも消える）', b6.status==='書きかけ'&&!db['journal:letters'].some(l=>l.to===TOM)&&raw(db['journal:letters'])===raw(others0)&&pend.length===1&&/12月22日/.test(pend[0].to), {b6, pend});
    // 結ばれている文：押すとその日あての欄がひらく／解く → もとに戻す
    const lBefore=db['journal:letters'];
    await page.evaluate(()=>document.activeElement.blur());
    await tabTo(page,'[data-action="rf-p-edit"]'); await key(page,'Enter');
    const e1=await page.evaluate(()=>({dest:window.__fumi.state.dengonDest, f:document.activeElement.id, v:document.activeElement.value}));
    await tabTo(page,'[data-action="rf-p-untie"]'); await key(page,'Enter',500);
    const u1={toast:await toastNow(page), f:await active(page), n:(await letters(page)).length, pendShown:await page.evaluate(()=>document.querySelector('#pendingWrap').getClientRects().length>0)};
    await tabTo(page,'.toast-action'); await key(page,'Enter',500);
    const u2={toast:await toastNow(page), same:raw(await letters(page))===raw(lBefore), f:await active(page)};
    check(G,'結ばれている文：Enter でその日あての欄がひらく（フォーカスは欄へ）／解く → フォーカスは落ちない →「もとに戻す」で完全に一致', e1.dest===D(10)&&e1.f==='dengonInput'&&e1.v===L0.find(l=>l.to===D(10)).text&&u1.toast==='結びを解きました'&&u1.f!=='BODY'&&u1.n===lBefore.length-1&&!u1.pendShown&&u2.toast==='もとに戻しました'&&u2.same&&u2.f!=='BODY', {e1,u1,u2});
    // 呟きからAI下書き：本文があるので置き換え＋もとに戻す。記録は出すまで変わらない
    const dbA=await L.waitIdle(page);
    await page.evaluate(()=>document.activeElement.blur());
    await tabTo(page,'#aiDraftBtn'); await key(page,'Enter',600);
    const a0=await page.evaluate(()=>({sheet:(document.querySelector('dialog.sheet[open]')||{}).id, title:document.querySelector('#impTitle').textContent, confirm:document.querySelector('#bConfirm').textContent}));
    await tabTo(page,'#bPaste'); await page.keyboard.type('キーボードで貼った下書き'); await key(page,'Control+Enter',700);
    await page.waitForFunction(()=>!document.querySelector('dialog.sheet[open]'), null, {timeout:5000});
    const a1={v:await val(page,'#reflectInput'), toast:await toastNow(page), f:await active(page), bar:await bar(page), note:await page.evaluate(()=>document.querySelector('#aiNote').textContent), draft:await lsDraft(page,'reflect:'+L.TODAY)};
    await tabTo(page,'.toast-action'); await key(page,'Enter',400);
    const a2={v:await val(page,'#reflectInput'), toast:await toastNow(page), bar:await bar(page), draft:await lsDraft(page,'reflect:'+L.TODAY), f:await active(page)};
    check(G,'AI 下書き：Enter で AI 共有シート → Ctrl+Enter で反映 → 本文を置き換え（書きかけ・控えに入る・フォーカスは元のボタンへ）→「もとに戻す」で置き換え前の本文と状態に戻る。記録は変わらない',
      a0.sheet==='importSheet'&&a0.title==='呟きからAI下書き'&&a0.confirm==='下書きに反映'&&a1.v==='キーボードで貼った下書き'&&a1.toast==='本文を下書きに置き換えました'&&a1.f==='#aiDraftBtn'&&a1.bar.status==='書きかけ'&&a1.draft==='キーボードで貼った下書き'&&/下書き/.test(a1.note)
      &&a2.v==='キーボードで書いた振り返り'&&a2.toast==='もとの本文に戻しました'&&a2.bar.status==='21:10 にのこしました'&&a2.draft===null&&a2.f==='#reflectInput'&&raw(await L.waitIdle(page))===raw(dbA), {a0,a1,a2});
    // 同期の受信：空にした伝言欄（取り消しの意思）・書きかけの本文を上書きしない
    await d.editPending(D(10));
    await page.locator('#dengonInput').fill(''); await page.locator('#reflectInput').fill('受信のあいだも残る書きかけ'); await blur(page);
    await page.evaluate(()=>window.__fumi.settingsUi.syncRefreshUI()); await page.waitForTimeout(150);
    const r1={dg:await val(page,'#dengonInput'), rf:await val(page,'#reflectInput'), bar:await bar(page)};
    check(G,'同期の受信の描き直し：空にした伝言欄・書きかけの本文を上書きしない（フォーカスが外れていても）', r1.dg===''&&r1.rf==='受信のあいだも残る書きかけ'&&r1.bar.status==='書きかけ', r1);
    // 過去日：伝言と結ばれている文は出ない・ボタンの文言・印。書き直すと late（手書き由来の source は残る）。伝言は不変
    await page.locator('#reflectInput').fill('キーボードで書いた振り返り');
    const lP=await letters(page);
    await blur(page); await key(page,'ArrowLeft',500); await key(page,'ArrowLeft',500); await key(page,'ArrowLeft',600); await settled(page);
    const pd=await page.evaluate(()=>({day:window.__fumi.shell.getDay(), dengon:document.querySelector('#dengonWrap').getClientRects().length>0, pend:document.querySelector('#pendingWrap').getClientRects().length>0, v:document.querySelector('#reflectInput').value, title:document.querySelector('#gTitle').textContent}));
    const bp=await bar(page);
    await tabTo(page,'#reflectInput'); await page.keyboard.press('Control+A'); await page.keyboard.type('過去日を書き直した'); await key(page,'Control+Enter',500);
    db=await L.waitIdle(page);
    const rp=db['journal:day:'+D(-3)].reflection, bp2=await bar(page), tp=await toastNow(page);
    check(G,'過去日（手書き由来）：伝言・結ばれている文は出ない／「この日から文を出す」／状態に日付と「手書き」／書き直すと late が付き source は残る。伝言は不変',
      pd.day===D(-3)&&!pd.dengon&&!pd.pend&&pd.v===seed['journal:day:'+D(-3)].reflection.text&&/12月9日.*に集めた呟き/.test(pd.title)&&bp.label==='この日から文を出す'&&/12月9日に出しました（手書き）/.test(bp.status)
      &&rp.text==='過去日を書き直した'&&rp.late===true&&rp.source==='hand'&&/から文を出しました$/.test(tp)&&/あとから・手書き/.test(bp2.status)&&raw(db['journal:letters'])===raw(lP), {pd,bp,rp,bp2,tp});
    await ctx.close();
  }

  /* ---------- 伝言だけで出す・壊れた控え・呟きの多い日・呟きの無い日 ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'reflect-dengon-only'});
    const idb0=await L.waitIdle(page);
    await d.gotoScreen('reflect');
    await tabTo(page,'#dengonInput'); await page.keyboard.press('Control+A'); await page.keyboard.type('伝言だけを出す');
    const b1=await bar(page);
    await key(page,'Control+Enter',500);
    const db=await L.waitIdle(page), t=await toastNow(page), l=db['journal:letters'].find(x=>x.to===TOM);
    check(G,'本文が空でも、伝言だけで出せる（振り返りは作らない。あしたあての 1 通だけ上書き・こころみの印は欄のまま）', !b1.disabled&&b1.status==='書きかけ'&&db['journal:day:'+L.TODAY].reflection===null&&l.text==='伝言だけを出す'&&l.from===L.TODAY&&l.kokoromi===true&&t==='12月13日のわたしへ、こころみを結びました'&&raw(db['journal:letters'].filter(x=>x.to!==TOM))===raw(idb0['journal:letters'].filter(x=>x.to!==TOM))&&okTo(db['journal:letters']), {b1,t,l});
    // 壊れた控え（日付でない宛先）を置いて開き直す → あて先は あした のまま・壊れた控えは片づく・出しても to は正しい日付だけ
    await page.evaluate(()=>{ localStorage.setItem('fumi:draft:dengon:NaN-aN-aN', JSON.stringify({v:'壊れたあて先の控え', at:Date.now()})); localStorage.setItem('fumi:draft:dengon:2026-02-31', JSON.stringify({v:'実在しない日の控え', at:Date.now()})); });
    await page.reload(); await d.waitReady(); await d.gotoScreen('reflect');
    const s1=await page.evaluate(()=>({dest:window.__fumi.state.dengonDest, v:document.querySelector('#dengonInput').value, drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:dengon'))}));
    await page.locator('#reflectInput').fill('壊れた控えのあとに出す'); await d.saveReflection();
    const db2=await L.waitIdle(page);
    check(G,'壊れたあて先の控えがあっても、あて先は「あした」・壊れた控えは片づく・出したあとの to は正しい日付だけ', s1.dest==='tomorrow'&&s1.v==='伝言だけを出す'&&s1.drafts.length===0&&okTo(db2['journal:letters'])&&raw(db2['journal:letters'])===raw(db['journal:letters']), s1);
    // 呟きの多い日：冒頭 5 件＋「すべて見る」→ 全部（フォーカスは続きの先頭へ）
    await page.evaluate(async()=>{ const f=window.__fumi, ds=f.todayKey, day=await f.model.getDay(ds);
      for(let i=0;i<9;i++) day.murmurs.push({id:'many'+i, text:'たくさん呟いた日 '+i, ts:Date.now()+i*1000, time:'21:1'+i});
      await f.model.setDay(ds, day); await f.kit.bus.emit('days:changed'); });
    await page.waitForTimeout(200);
    const m1=await page.evaluate(()=>({n:document.querySelectorAll('#gList .rf-g-item').length, more:document.querySelector('#gMore').hidden?null:document.querySelector('#gMore').textContent, count:document.querySelector('#gCount').textContent}));
    await blur(page); await tabTo(page,'#gMore'); await key(page,'Enter');
    const m2=await page.evaluate(()=>({n:document.querySelectorAll('#gList .rf-g-item').length, more:!document.querySelector('#gMore').hidden, f:document.activeElement.className, idx:[...document.querySelectorAll('#gList .rf-g-item')].indexOf(document.activeElement)}));
    check(G,'呟きの多い日：冒頭 5 件＋「すべて見る（あと 8 件）」→ Enter で 13 件ぜんぶ（フォーカスは続きの先頭へ。body に落ちない）', m1.n===5&&m1.more==='すべて見る（あと 8 件）'&&m1.count==='13 件'&&m2.n===13&&!m2.more&&m2.idx===5, {m1,m2});
    await ctx.close();
  }
  {
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'reflect-empty', seed:{}});
    await d.gotoScreen('reflect');
    const e=await page.evaluate(()=>({ai:document.querySelector('#aiDraftBtn').disabled, note:document.querySelector('#aiNote').textContent, list:document.querySelector('#gList').textContent.trim(), dg:document.querySelector('#dengonToggle').getAttribute('aria-expanded'), pend:document.querySelector('#pendingWrap').getClientRects().length>0, count:document.querySelector('#gCount').textContent}));
    const b=await bar(page);
    await tabTo(page,'#dengonToggle'); await key(page,'Enter'); await tabTo(page,'#dengonInput'); await page.keyboard.type('はじめての伝言'); await key(page,'Control+Enter',500);
    const db=await L.waitIdle(page);
    check(G,'何も無い日：AI 下書きは押せず理由が出る・伝言は畳んである・出すボタンは押せない／伝言をひらいて書けば、あしたあてに 1 通',
      e.ai&&/呟きがあると/.test(e.note)&&/まだ呟きがありません/.test(e.list)&&e.dg==='false'&&!e.pend&&e.count==='0 件'&&b.disabled&&b.status===''
      &&db['journal:letters'].length===1&&db['journal:letters'][0].to===TOM&&db['journal:letters'][0].from===L.TODAY&&db['journal:letters'][0].text==='はじめての伝言'&&db['journal:letters'][0].kokoromi===undefined&&(await toastNow(page))==='あしたへ伝言を結びました', {e,b,letters:db['journal:letters']});
    await ctx.close();
  }

  /* ---------- 0時またぎ：出していないのに「出しました」と言わない ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {now:at(L.TODAY,23,58), label:'reflect-midnight'});
    await d.gotoScreen('reflect');
    await page.locator('#reflectInput').fill('またぐ前に出した振り返り'); await d.saveReflection(); await L.waitIdle(page); await blur(page);
    const b0=await bar(page);
    await L.advance(ctx, 3*60000);
    await page.evaluate(()=>window.dispatchEvent(new Event('focus'))); await settled(page); await page.waitForTimeout(150);
    const b1=await bar(page), s1=await page.evaluate(()=>({day:window.__fumi.shell.getDay(), v:document.querySelector('#reflectInput').value, held:window.__fumi.state.heldDay}));
    check(G,'出したあとで 0 時をまたぐ：新しい「きょう」へ追従し、本文は空・状態も空（「出しました」と言わない）・ボタンは押せない', b0.status==='23:58 にのこしました'&&s1.day===D(1)&&s1.v===''&&b1.status===''&&b1.disabled&&!s1.held, {b0,b1,s1});
    await page.locator('#reflectInput').fill('またいだあとの書きかけ'); await blur(page);
    await d.gotoDay(L.TODAY);
    const b2=await bar(page);
    await d.gotoDay(D(1));
    const b3=await bar(page);
    check(G,'またいだあと：前の日は「12月12日にのこしました」（日付で言う。伝言は無い）、新しいきょうの書きかけは「書きかけ」', b2.status==='12月12日にのこしました'&&b2.label==='この日から文を出す'&&b3.status==='書きかけ'&&b3.label==='あしたへ文を出す', {b2,b3});
    await ctx.close();
  }

  /* ---------- 保存バー：置き場所・お知らせの位置・当たり判定・文字の大きさ（スマホ・PC・320px・横向き） ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {label:'reflect-phone'});
    await d.gotoScreen('reflect');
    const geo=()=>page.evaluate(()=>{ const r=s=>{ const e=document.querySelector(s); const b=e.getBoundingClientRect(); return {t:Math.round(b.top), b:Math.round(b.bottom), l:Math.round(b.left), r:Math.round(b.right), h:Math.round(b.height)}; };
      const btn=document.querySelector('#saveReflect').getBoundingClientRect(); const hit=document.elementFromPoint(btn.left+btn.width/2, btn.top+btn.height/2);
      return {bar:r('#reflectBar'), nav:r('#nav'), screen:r('#screen-reflect'), btn:r('#saveReflect'), hit:hit&&(hit.id||hit.className), barH:getComputedStyle(document.documentElement).getPropertyValue('--bar-h'), sticky:getComputedStyle(document.querySelector('#reflectBar')).position, vh:innerHeight}; });
    await page.locator('#reflectInput').fill('スマホで出す'); await blur(page);   // 書くとボタンが押せるようになる
    // 画面の切り替えの動き（view transition）のあいだは、どこを押しても当たらない。終わるのを待ってから測る
    const calm=()=>page.waitForFunction(()=>!document.getAnimations().some(a=>a.effect&&String(a.effect.pseudoElement||'').startsWith('::view-transition')), null, {timeout:5000});
    await calm();
    const g0=await geo();
    await d.scrollToBottom(); const g1=await geo();
    check(G,'スマホ：保存バーは下タブの直上に貼り付く（スクロールしても同じ位置・ナビと重ならない・ボタンは 44px 以上で、押すとボタンに当たる）', g0.sticky==='sticky'&&Math.abs(g0.bar.b-g0.nav.t)<=1&&g1.bar.b===g0.bar.b&&g0.btn.h>=44&&g0.hit==='saveReflect'&&g1.hit==='saveReflect'&&g0.barH.trim()===g0.bar.h+'px', {g0,g1});
    await d.saveReflection(); await page.waitForSelector('.toast.is-on');
    // 実際に指で押して出せる（下タブに奪われない）
    await page.locator('#reflectInput').fill('スマホで出す。指で押す'); await blur(page);
    { const r=await page.evaluate(()=>{ const b=document.querySelector('#saveReflect').getBoundingClientRect(); return {x:b.left+b.width/2, y:b.top+b.height/2}; });
      await page.mouse.click(r.x, r.y); await page.waitForTimeout(400); }
    const tapped={screen:await page.evaluate(()=>window.__fumi.shell.getScreen()), text:(await L.waitIdle(page))['journal:day:'+L.TODAY].reflection.text};
    check(G,'スマホ：保存バーのボタンを座標で押して出せる（下タブへ移らない）', tapped.screen==='reflect'&&tapped.text==='スマホで出す。指で押す', tapped);
    const t1=await page.evaluate(()=>{ const t=document.querySelector('.toast.is-on').getBoundingClientRect(), b=document.querySelector('#reflectBar').getBoundingClientRect(); return {toastBottom:Math.round(t.bottom), barTop:Math.round(b.top)}; });
    check(G,'スマホ：お知らせは保存バーの上に出る（重ならない）', t1.toastBottom<=t1.barTop, t1);
    const small=await smallTargets(page,'#screen-reflect'), mf=await minFont(page), ov=await overflow(page,['#screen-reflect','#reflectBody']);
    check(G,'スマホ：操作対象は 44px 以上（当たり判定）・文字は 12px 以上・横にはみ出さない', small.length===0&&mf.min>=12&&ov.length===0, {small, mf, ov});
    // 画面を離れると、お知らせの位置は元に戻る
    await d.gotoScreen('history');
    const h=await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--bar-h'));
    check(G,'振り返りを離れると --bar-h を外す（ほかの画面のお知らせの位置は変わらない）', h.trim()==='', h);
    // 320px・長い英数字
    await d.gotoScreen('reflect');
    await page.setViewportSize({width:320, height:568}); await page.waitForTimeout(250);
    await page.locator('#reflectInput').fill('https://example.com/'+'abcdefghij'.repeat(12)+'\nつづきの行。');
    await d.writeDengon('abcdefghij'.repeat(10)); await blur(page);
    const ov2=await overflow(page,['#screen-reflect','#reflectBody','#reflectBar']), small2=await smallTargets(page,'#screen-reflect'), g2=await geo();
    const grow=await page.evaluate(()=>{ const t=document.querySelector('#reflectInput'); return {scroll:t.scrollHeight, client:t.clientHeight}; });
    check(G,'320px：長い英数字でも横にはみ出さない・44px 以上・保存バーの中身が収まる・本文欄は中身に合わせて伸びる（欄の中でスクロールしない）', ov2.length===0&&small2.length===0&&g2.btn.r<=320&&g2.btn.l>=0&&Math.abs(g2.bar.b-g2.nav.t)<=1&&grow.scroll<=grow.client+1, {ov2,small2,btn:g2.btn,grow});
    // 横向き 844×390
    await page.setViewportSize({width:844, height:390}); await page.waitForTimeout(250);
    await page.evaluate(()=>{ document.querySelector('#screen-reflect').scrollTop=0; });
    await calm();
    const g3=await geo(), ov3=await overflow(page,['#screen-reflect','#reflectBar']);
    const seen=await page.evaluate(()=>{ const s=document.querySelector('#screen-reflect').getBoundingClientRect(), b=document.querySelector('#reflectBar').getBoundingClientRect(); return Math.round(b.top-s.top); });
    check(G,'横向き（844×390）：保存バーは画面の下端・本文の見える高さが 150px 以上・はみ出さない', Math.abs(g3.bar.b-g3.screen.b)<=1&&g3.hit==='saveReflect'&&seen>=150&&ov3.length===0, {bar:g3.bar, seen, ov3});
    await ctx.close();
  }
  {
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'reflect-pc-bar'});
    await d.gotoScreen('reflect');
    const g=await page.evaluate(()=>{ const r=e=>{ const b=e.getBoundingClientRect(); return {t:Math.round(b.top), b:Math.round(b.bottom), l:Math.round(b.left), r:Math.round(b.right)}; };
      return {bar:r(document.querySelector('#reflectBar')), col:r(document.querySelector('#screen-reflect .pad')), screen:r(document.querySelector('#screen-reflect')), rows:Math.round(document.querySelector('#reflectInput').getBoundingClientRect().height/32)}; });
    await page.locator('#reflectInput').fill('PC で出す'); await d.saveReflection(); await page.waitForSelector('.toast.is-on');
    const t=await page.evaluate(()=>{ const t=document.querySelector('.toast.is-on').getBoundingClientRect(), b=document.querySelector('#reflectBar').getBoundingClientRect(); return {toastBottom:Math.round(t.bottom), barTop:Math.round(b.top), toastMid:Math.round(t.left+t.width/2), barMid:Math.round(b.left+b.width/2)}; });
    check(G,'PC：保存バーは本文の列の下端（列と同じ幅）・お知らせはその上・本文欄は 9 行以上', g.bar.l===g.col.l&&g.bar.r===g.col.r&&Math.abs(g.bar.b-g.screen.b)<=1&&t.toastBottom<=t.barTop&&Math.abs(t.toastMid-t.barMid)<=2&&g.rows>=9, {g,t});
    await ctx.close();
  }
  /* ---------- 読み込んだままの伝言欄は「書きかけ」にしない（解いた・同期で変わった文を、古い文面で結び直さない） ---------- */
  {
    const syncLetters=(page,fn,arg)=>page.evaluate(async({src,arg})=>{ const F=window.__fumi; const f=new Function('arr','arg','return ('+src+')(arr,arg)');
      await F.Store.set('journal:letters', f(JSON.parse(JSON.stringify(F.LETTERS)), arg)); await F.settingsUi.syncRefreshUI(); }, {src:fn.toString(), arg});
    const dg=page=>page.evaluate(()=>({v:document.querySelector('#dengonInput').value, kk:document.querySelector('#destKokoromi').getAttribute('aria-pressed')}));
    // 解く → 欄は空・書きかけにならない → 本文だけ出す → 解いた文は戻らない
    {
      const {ctx,page,d}=await open(browser, base, {view:'phone', label:'reflect-untie-save'});
      await d.gotoScreen('reflect');
      await d.untieLetter(TOM); await page.waitForTimeout(300);
      const a=await dg(page), b=await bar(page), dr=await drafts(page);
      await d.writeReflection('解いたあとの本文'); await d.saveReflection();
      const ls=await letters(page);
      check(G,'あした宛の文を解く → 欄は空・「書きかけ」にならず主ボタンは押せない → 本文だけ出しても、解いた文は結び直されない', a.v===''&&a.kk==='false'&&b.status===''&&b.disabled&&dr.length===0&&!ls.some(l=>l.to===TOM)&&ls.length===L0.length-1, {a,b,dr,tom:ls.find(l=>l.to===TOM)});
      await ctx.close();
    }
    // あて先を日付にして、その文を解く → 同じ
    {
      const {ctx,page,d}=await open(browser, base, {view:'phone', label:'reflect-untie-date'});
      await d.gotoScreen('reflect'); await d.setDengonDest(D(10));
      const a0=await dg(page);
      await d.untieLetter(D(10)); await page.waitForTimeout(300);
      const a=await dg(page), b=await bar(page);
      await d.writeReflection('日付あてを解いたあと'); await d.saveReflection();
      const ls=await letters(page);
      check(G,'あて先を 10 日後にして、その文を解く → 欄は空 → 本文だけ出しても結び直されない（あした宛は 1 文字も変わらない）', a0.v===L0.find(l=>l.to===D(10)).text&&a.v===''&&b.status===''&&!ls.some(l=>l.to===D(10))&&raw(ls.find(l=>l.to===TOM))===raw(canon(L0.find(l=>l.to===TOM))), {a0,a,b});
      await ctx.close();
    }
    // 解く →「もとに戻す」→ 欄も記録も解く前に戻る（書き直しかけの控えも）
    {
      const {ctx,page,d}=await open(browser, base, {view:'phone', label:'reflect-untie-undo'});
      const idb0=await L.waitIdle(page);
      await d.gotoScreen('reflect');
      await page.locator('#dengonInput').fill('書き直しかけの伝言'); await blur(page);
      await page.locator('#pendingList [data-action="rf-p-untie"][data-to="'+TOM+'"]').click(); await page.waitForSelector('.toast.is-on .toast-action');
      const a=await dg(page), dr1=await drafts(page), b1=await bar(page);
      await page.locator('.toast.is-on .toast-action').click(); await page.waitForTimeout(400);
      const c=await dg(page), dr2=await lsDraft(page,'dengon:'+TOM), b2=await bar(page);
      const same=raw(await L.waitIdle(page))===raw(idb0);
      check(G,'伝言を書き直しかけて、その文を解く → 欄と控えも空（書きかけにならない）→「もとに戻す」で記録は完全に戻り、書き直しかけも欄と控えに戻る', a.v===''&&dr1.length===0&&b1.status===''&&same&&c.v==='書き直しかけの伝言'&&dr2==='書き直しかけの伝言'&&b2.status==='書きかけ', {a,dr1,b1,c,dr2,b2,same});
      await ctx.close();
    }
    // 同期の受信：ほかの端末で解かれた／書き直された → 触れていない欄は読み直す。出しても受信した文のまま
    {
      const {ctx,page,d}=await open(browser, base, {view:'phone', label:'reflect-sync-removed'});
      await d.gotoScreen('reflect');
      await syncLetters(page, (arr,to)=>arr.filter(l=>l.to!==to), TOM); await page.waitForTimeout(300);
      const a=await dg(page), b=await bar(page);
      await d.writeReflection('同期で解かれたあと'); await d.saveReflection();
      const ls=await letters(page);
      check(G,'同期の受信で、あした宛の文がほかの端末で解かれた → 触れていない欄は空になる（こころみの印も外れる）→ 本文を出しても文は戻らない', a.v===''&&a.kk==='false'&&b.status===''&&!ls.some(l=>l.to===TOM), {a,b});
      await ctx.close();
    }
    {
      const {ctx,page,d}=await open(browser, base, {view:'phone', label:'reflect-sync-changed'});
      await d.gotoScreen('reflect');
      const edit=(arr,to)=>{ const l=arr.find(l=>l.to===to); l.text='ほかの端末で書き直した文'; l.ts=1797077000000; delete l.kokoromi; return arr; };
      // 欄にフォーカスがあるだけ（打っていない）でも読み直す
      await page.locator('#dengonInput').focus();
      await syncLetters(page, edit, TOM); await page.waitForTimeout(300);
      const a=await dg(page), b=await bar(page);
      const want=raw((await letters(page)).find(l=>l.to===TOM));
      await d.writeReflection('同期で書き直されたあと'); await d.saveReflection();
      const got=raw((await letters(page)).find(l=>l.to===TOM));
      check(G,'同期の受信で、あした宛の文がほかの端末で書き直された → 触れていない欄（フォーカスだけ）は新しい文面になる → 本文を出しても、受信した文は 1 文字も変わらない', a.v==='ほかの端末で書き直した文'&&a.kk==='false'&&b.status===''&&got===want, {a,b,got});
      await ctx.close();
    }
    // 打っている途中の受信：書きかけは保つ（出せば自分の文で上書き＝宛先日ごとに 1 通）
    {
      const {ctx,page,d}=await open(browser, base, {view:'phone', label:'reflect-sync-typing'});
      await d.gotoScreen('reflect');
      await page.locator('#dengonInput').fill('自分で書き直している'); 
      await syncLetters(page, (arr,to)=>{ arr.find(l=>l.to===to).text='ほかの端末の文'; return arr; }, TOM); await page.waitForTimeout(300);
      const a=await dg(page), b=await bar(page);
      check(G,'伝言を書いている途中の受信 → 書きかけの欄はそのまま（「書きかけ」）', a.v==='自分で書き直している'&&b.status==='書きかけ', {a,b});
      await ctx.close();
    }
    // 過ぎた日あての控え：あしたに文が結ばれているときは、あした宛へ持ち越さない（結ばれている文を置き換えない）
    {
      const ctx=await L.newContext(browser,{view:'phone', dsf:1});
      const page=await ctx.newPage(); L.collectErrors(page,'reflect-stale-draft',errors);
      await L.seedPage(page, base, seed);
      await page.evaluate(({k,v})=>localStorage.setItem(k,v), {k:'fumi:draft:dengon:'+D(-11), v:JSON.stringify({v:'過ぎた日の控え', at:L.FIXED_NOW})});
      await page.goto(base+'/index.html');
      const d=createDriver(page); await d.waitReady();
      await d.gotoScreen('reflect'); await page.waitForTimeout(300);
      const s1=await st(page), a=await dg(page), dr=await drafts(page), note=await page.locator('#destNote').textContent();
      await d.writeReflection('控えがあっても'); await d.saveReflection();
      const ls=await letters(page);
      const moved=ls.find(l=>l.text==='過ぎた日の控え');
      check(G,'過ぎた日あての控え＋あしたには結ばれた文 → 控えは空いているいちばん近い日あて（あさって）の書きかけになる。出しても、あした宛の文は 1 文字も変わらない', s1.dengonDest===D(2)&&a.v==='過ぎた日の控え'&&dr.join()==='fumi:draft:dengon:'+D(2)&&/あさって|2日後/.test(note)&&raw(ls.find(l=>l.to===TOM))===raw(canon(L0.find(l=>l.to===TOM)))&&!!moved&&moved.to===D(2)&&okTo(ls), {dest:s1.dengonDest, a, dr, note, moved});
      await ctx.close();
    }
    // 壊れたあて先の文：読めない文として出し、解くだけできる。押しても記録は変わらない
    {
      const bad=JSON.parse(JSON.stringify(seed));
      bad['journal:letters'].push({from:D(-1),to:'NaN-NaN-NaN',text:'NaN あて',ts:7},{from:D(-1),to:'2027-02-31',text:'実在しない日あて',ts:6});
      const {ctx,page,d}=await open(browser, base, {view:'phone', label:'reflect-bad-dest', seed:bad});
      const idb0=await L.waitIdle(page);
      await d.gotoScreen('reflect'); await page.waitForTimeout(200);
      const rows=await page.evaluate(()=>[...document.querySelectorAll('#pendingList li')].map(li=>({to:li.dataset.to, head:li.querySelector('.rf-p-to').textContent, edit:!!li.querySelector('[data-action="rf-p-edit"]'), untie:(li.querySelector('[data-action="rf-p-untie"]')||{getAttribute(){return null;}}).getAttribute('aria-label')})));
      const badRows=rows.filter(r=>r.to==='NaN-NaN-NaN'||r.to==='2027-02-31');
      const txt=await page.locator('#pendingList').innerText();
      const same0=raw(await L.waitIdle(page))===raw(idb0);
      await page.locator('#pendingList li[data-to="NaN-NaN-NaN"] [data-action="rf-p-untie"]').click(); await page.waitForSelector('.toast.is-on .toast-action');
      const ls1=await letters(page);
      await page.locator('.toast.is-on .toast-action').click(); await page.waitForTimeout(400);
      const same2=raw(await L.waitIdle(page))===raw(idb0);
      check(G,'あて先が日付として読めない文は「あて先が読めない文」と出る（NaN・undefined を見せない。なおすボタンは無く、解くだけ）。解ける・戻せる。記録は書き換えない', badRows.length===2&&badRows.every(r=>r.head==='あて先が読めない文'&&!r.edit&&r.untie==='あて先が読めない文の結びを解く')&&!/NaN月|NaN日|NaN年|undefined/.test(txt)&&same0&&!ls1.some(l=>l.to==='NaN-NaN-NaN')&&ls1.some(l=>l.to==='2027-02-31')&&same2, {rows, same0, same2});
      await ctx.close();
    }
    // 状態の括弧の印は、語の途中で折れない（390px・過去日の手書き）
    {
      const {ctx,page,d}=await open(browser, base, {view:'phone', label:'reflect-status-wrap'});
      await d.gotoScreen('reflect'); await d.gotoDay(D(-3)); await page.waitForTimeout(300);
      const r=await page.evaluate(()=>{ const n=document.querySelector('#savedNote'), m=n.querySelector('.rf-bar-meta'); return {text:n.textContent, meta:m?m.textContent:null, lines:m?m.getClientRects().length:0, h:m?Math.round(m.getBoundingClientRect().height):0, lh:parseFloat(getComputedStyle(n).lineHeight)}; });
      check(G,'390px：状態「…に出しました（手書き）」の括弧の印は、途中で折れない（ひとかたまり）', /に出しました（.*手書き.*）$/.test(r.text)&&r.meta&&r.lines===1&&r.h<=r.lh+2, r);
      await ctx.close();
    }
  }
  // 文字のコントラスト（明・暗）：状態・小見出し・追伸の添え書き・あて先・ヒント
  for(const scheme of ['light','dark']){
    const ctx=await L.newContext(browser,{view:'phone', dsf:1, colorScheme:scheme});
    const page=await ctx.newPage(); L.collectErrors(page,'reflect-contrast-'+scheme,errors);
    await L.seedPage(page, base, seed); await page.goto(base+'/index.html');
    const d=createDriver(page); await d.waitReady();
    await d.gotoScreen('reflect'); await page.locator('#reflectInput').fill('コントラストを測る'); await d.saveReflection(); await L.waitIdle(page); await d.settle();
    const c=await contrasts(page,['#savedNote','#gTitle','#gCount','.rf-g-echo-meta','.rf-g-ask','.rf-g-text','#dengonLabel','.rf-dest-cap','#dengonHint','.rf-p-to','.rf-p-text','.rf-pending .section-label','#aiDraftBtn','#saveReflect','#destPick','#destTomorrow']);
    const low=Object.entries(c).filter(([,v])=>v===null||v<4.5);
    check(G,'コントラスト（'+(scheme==='light'?'明':'暗')+'）：振り返りの画面の文字はどれも 4.5:1 以上', low.length===0, c);
    await ctx.close();
  }
}

/* ソフトキーボード相当（可視高さが縮む）と、ピンチ拡大。実機のキーボードは出せないので、表示領域を縮めて模擬する。 */
async function runKeyboardShrink(browser, base){
  const kb=page=>page.evaluate(()=>({kb:document.querySelector('.app').classList.contains('kb-open'), nav:document.querySelector('.nav').getClientRects().length>0}));
  // 1) 入力中に表示領域が縮む → 下タブを畳む。その状態で、画面の下端に来た主ボタンを押す → 保存される
  for(const [label,sel,input,screen] of [['あしたへ文を出す','#saveReflect','#reflectInput','reflect'],['のこす','#postBtn','#murmurInput','murmur']]){
    const {ctx,page,d}=await open(browser, base, {label:'kb-'+screen});
    await d.gotoScreen(screen);
    await page.locator(input).tap(); await page.keyboard.type('キーボードを出したまま押す');
    const a=await kb(page);
    await page.setViewportSize({width:390,height:520}); await page.waitForTimeout(300);
    const b=await kb(page);
    if(screen==='reflect') check('touch','キーボード：縮まないうちは下タブを出したまま、縮んだら畳む', !a.kb&&a.nav&&b.kb&&!b.nav, {before:a, shrunk:b});
    // ボタンを画面の下端（下タブが戻ってくる帯）へ寄せて、指で押す
    const pos=await page.evaluate(sel=>{ const s=document.querySelector('.screen.active'), el=document.querySelector(sel); s.scrollTop+=el.getBoundingClientRect().bottom-s.getBoundingClientRect().bottom+4; const r=el.getBoundingClientRect(); return {x:r.left+r.width/2, y:r.top+r.height/2, fromBottom:Math.round(innerHeight-r.bottom)}; }, sel);
    await page.touchscreen.tap(pos.x, pos.y);
    const day=(await L.waitIdle(page))['journal:day:'+L.TODAY];
    const saved=screen==='reflect'?(day.reflection&&day.reflection.text==='キーボードを出したまま押す'):day.murmurs.some(m=>m.text==='キーボードを出したまま押す');
    check('touch','キーボード表示中に「'+label+'」を押す → 保存される（下タブに奪われない）', !!saved, {buttonFromBottom:pos.fromBottom, screen:await page.evaluate(()=>window.__fumi.shell.getScreen())});
    if(screen==='reflect'){
      // キーボードが下りる（表示領域が戻る）と、下タブが戻る
      await page.setViewportSize({width:390,height:844}); await page.waitForTimeout(600);
      const c=await kb(page);
      check('touch','キーボードが下りると下タブが戻る', !c.kb&&c.nav, c);
    } else {
      // 欄の外（ボタンでない所）を押してフォーカスが外れた：少し経つと下タブが戻る
      await page.evaluate(()=>document.activeElement&&document.activeElement.blur()); await page.waitForTimeout(900);
      const c=await kb(page);
      check('touch','フォーカスが外れたままなら、少し経って下タブが戻る', !c.kb&&c.nav, c);
    }
    await ctx.close();
  }
  // 2) ピンチで拡大している間は、入力欄にフォーカスしても下タブを畳まない（--app-h も変えない）
  {
    const {ctx,page}=await open(browser, base, {label:'pinch'});
    const cdp=await ctx.newCDPSession(page);
    const h0=await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--app-h'));
    await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:2}); await page.waitForTimeout(300);
    await page.evaluate(()=>{ window.dispatchEvent(new Event('resize')); document.querySelector('#murmurInput').focus(); }); await page.waitForTimeout(300);
    const z=await page.evaluate(()=>({scale:visualViewport.scale, kb:document.querySelector('.app').classList.contains('kb-open'), nav:document.querySelector('.nav').getClientRects().length>0, appH:getComputedStyle(document.documentElement).getPropertyValue('--app-h')}));
    check('touch','拡大中に入力欄へフォーカスしても下タブを畳まない', z.scale>1.9&&!z.kb&&z.nav&&z.appH===h0, z);
    await ctx.close();
  }
}

/* 呟き・届いた文（js/ui/murmur.js・js/ui/letter.js）：キーボードだけの操作、行の操作と取り消し、書きかけ、届いた文の開封・返事・つづき、
   入力欄の置き場所（スマホは下タブの直上に固定・600px 以上は一覧の上）、件数の多い日 */
async function runMurmur(browser, base){
  const G='murmur';
  const at=(d,h,m)=>new Date(d+'T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':00+09:00').getTime();
  const desc=`(()=>{ const a=document.activeElement; if(!a||a===document.body) return 'BODY';
    if(a.id) return '#'+a.id; const ds=a.dataset||{};
    if(ds.action){ const li=a.closest('.murmur'), ec=a.closest('.mm-echo'); return '['+ds.action+(ds.d?':'+ds.d:'')+(li?'@'+li.dataset.id:'')+(ec?'/'+ec.dataset.eid:'')+']'; }
    if(ds.screen) return 'nav:'+ds.screen;
    return a.tagName.toLowerCase()+(a.className&&typeof a.className==='string'?'.'+a.className.split(' ')[0]:''); })()`;
  const active=page=>page.evaluate(desc);
  const tabStops=async(page,n)=>{ const out=[]; for(let i=0;i<n;i++){ await page.keyboard.press('Tab'); const x=await active(page); if(!out.includes(x)) out.push(x); } return out; };
  const tabTo=async(page,sel,max)=>{ for(let i=0;i<(max||70);i++){ if(await page.evaluate(sel=>{ const a=document.activeElement; return !!(a&&a.matches&&a.matches(sel)); }, sel)) return true; await page.keyboard.press('Tab'); } return false; };
  const key=async(page,k,ms)=>{ await page.keyboard.press(k); await page.waitForTimeout(ms||300); };
  const toastNow=page=>page.evaluate(()=>{ const t=document.querySelector('.toast.is-on .toast-msg'); return t?t.textContent:''; });
  const st=page=>page.evaluate(()=>window.__fumi.state);
  const drafts=page=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:')).sort());
  const dayOf=async(page,ds)=>(await L.waitIdle(page))['journal:day:'+(ds||L.TODAY)];
  const letters=async page=>(await L.waitIdle(page))['journal:letters'];
  const refresh=async page=>{ await page.evaluate(()=>window.__fumi.settingsUi.syncRefreshUI()); await page.waitForTimeout(120); };
  const order=page=>page.evaluate(()=>[...document.querySelectorAll('#murmurFeed .murmur')].map(el=>el.dataset.id));
  const rowSel=id=>`#murmurFeed .murmur[data-id="${id}"]`;
  const smallTargets=(page,root)=>page.evaluate(root=>{
    const out=[]; for(const el of document.querySelectorAll(root+' button,'+root+' [role=button],'+root+' input:not([type=file]),'+root+' textarea')){
      if(!el.getClientRects().length||el.getAttribute('aria-hidden')==='true'||el.closest('[inert]')) continue; const r=el.getBoundingClientRect(); let w=r.width, h=r.height;
      for(const p of ['::before','::after']){ const cs=getComputedStyle(el,p); if(cs.content&&cs.content!=='none'&&cs.position==='absolute'){ const ph=parseFloat(cs.height), pw=parseFloat(cs.width); if(ph>h) h=ph; if(pw>w) w=pw; } }
      if(h<43.5||w<43.5) out.push((el.id||el.dataset.action||el.className||el.tagName)+' '+Math.round(w)+'x'+Math.round(h)); }
    return out; }, root);
  const minFont=page=>page.evaluate(()=>{ let min=99, who=''; const w=document.createTreeWalker(document.querySelector('#screen-murmur'), NodeFilter.SHOW_TEXT);
    for(let n=w.nextNode(); n; n=w.nextNode()){ if(!n.textContent.trim()) continue; const el=n.parentElement; if(!el.getClientRects().length||el.closest('.visually-hidden')) continue;
      const f=parseFloat(getComputedStyle(el).fontSize); if(f<min){ min=f; who=el.className||el.tagName; } } return {min, who}; });
  const contrasts=(page,sels)=>page.evaluate(sels=>{
    const rgb=s=>{ const m=String(s).match(/[\d.]+/g)||[]; return m.map(Number); };
    const lum=([r,g,b])=>{ const f=v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
    const bgOf=el=>{ for(let n=el; n; n=n.parentElement){ const c=rgb(getComputedStyle(n).backgroundColor); if(c.length>=3&&(c.length===3||c[3]>0.99)) return c; } return [255,255,255]; };
    const out={}; for(const s of sels){ const el=document.querySelector(s); if(!el||!el.getClientRects().length){ out[s]=null; continue; }
      const a=lum(rgb(getComputedStyle(el).color)), b=lum(bgOf(el)); out[s]=Math.round(((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05))*100)/100; } return out; }, sels);
  const overflow=page=>page.evaluate(()=>{ const s=document.querySelector('#screen-murmur'); return (s.scrollWidth>s.clientWidth+1?['screen']:[]).concat(document.documentElement.scrollWidth>innerWidth+1?['html']:[])
    .concat([...document.querySelectorAll('#screen-murmur .murmur, #screen-murmur .lt, #composeDock')].filter(el=>el.getBoundingClientRect().right>innerWidth+1).map(el=>el.className)); });
  const T0=[...seed['journal:day:'+L.TODAY].murmurs].sort((a,b)=>b.ts-a.ts);   // 新しい順（15:48, 12:05 こころみ, 09:15 追伸あり, 07:42）
  const [mNew, mKk, mEcho, mOld]=T0;
  const L0=seed['journal:letters'];

  /* ---------- PC・キーボードだけ：呟きの一通り ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'murmur-pc'});
    const idb0=await L.waitIdle(page);
    const s0=await page.evaluate(()=>{ const sc=document.querySelector('#screen-murmur'); const pos=(a,b)=>!!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING);
      return {h2:[...sc.querySelectorAll('h2')].map(h=>h.textContent.trim()), h3:sc.querySelectorAll('h3').length, order:pos(document.querySelector('#murmurInput'), document.querySelector('#dengonLetter'))&&pos(document.querySelector('#dengonLetter'), document.querySelector('#murmurFeed')),
        list:document.querySelector('#murmurFeed').tagName, rows:sc.querySelectorAll('#murmurFeed > li.murmur').length, post:{disabled:document.querySelector('#postBtn').disabled, primary:document.querySelector('#postBtn').hasAttribute('data-primary')},
        label:document.querySelector('#murmurInput').getAttribute('aria-label'), timeTab:[...sc.querySelectorAll('.mm-time-input')].every(i=>i.tabIndex===-1&&!!i.getAttribute('aria-label'))}; });
    check(G,'構成：入力欄 → 届いた文 → 一覧（ul > li）。見出しは h2（届いた文・きょうの呟き）。「のこす」は空のあいだ無効で data-primary', s0.order&&s0.h2.length===2&&/文が届いています/.test(s0.h2[0])&&s0.h2[1]==='きょうの呟き'&&s0.list==='UL'&&s0.rows===4&&s0.post.disabled&&s0.post.primary&&!!s0.label&&s0.timeTab, s0);
    const stops=await tabStops(page, 24);
    const need=['#murmurInput','#dgClosed'].concat(T0.map(m=>'[mm-select@'+m.id+']'), ['[mm-result@'+mKk.id+']','[mm-echo-select@'+mEcho.id+'/e1]']);
    check(G,'Tab だけで 入力欄・届いた文・呟き 4 行・「どうだった?」・追伸 に届く（無効の「のこす」と、透明の時刻入力には止まらない）', need.every(x=>stops.includes(x))&&!stops.includes('#postBtn')&&!stops.some(x=>/mm-time-input/.test(x)), {missing:need.filter(x=>!stops.includes(x)), stops});
    // N → 書く → Ctrl+Enter。一番上に現れ、欄は空になってフォーカスは欄のまま
    await page.evaluate(()=>document.activeElement.blur());
    await key(page,'n');
    const n1=await active(page);
    await page.keyboard.type('キーボードでのこした呟き');
    const dr1=await drafts(page);
    const en=await page.evaluate(()=>!document.querySelector('#postBtn').disabled);
    await key(page,'Control+Enter',400);
    const day1=await dayOf(page);
    const added=day1.murmurs.find(m=>m.text==='キーボードでのこした呟き');
    const p1=await page.evaluate(()=>({first:document.querySelector('#murmurFeed .murmur .mm-text').textContent, val:document.querySelector('#murmurInput').value, disabled:document.querySelector('#postBtn').disabled}));
    check(G,'N で入力欄へ → 書くと控え（murmur:<日>）→ Ctrl+Enter でのこす：一番上に現れ、欄は空・フォーカスは欄のまま・控えは消える。late は付かない', n1==='#murmurInput'&&dr1.includes('fumi:draft:murmur:'+L.TODAY)&&en&&!!added&&!('late' in added)&&added.time==='21:10'&&/キーボードでのこした呟き/.test(p1.first)&&p1.val===''&&p1.disabled&&(await active(page))==='#murmurInput'&&(await drafts(page)).length===0&&(await toastNow(page))==='呟きをのこしました', {added,p1,dr1});
    await page.evaluate(()=>window.__fumi.kit.dismissToast());
    // 行を選ぶ：Enter で操作列、Esc で解いて行へ戻る
    await tabTo(page, rowSel(mNew.id)+' .mm-text'); await key(page,'Enter');
    const a1=await page.evaluate(sel=>{ const li=document.querySelector(sel); return {sel:li.classList.contains('is-selected'), exp:li.querySelector('.mm-text').getAttribute('aria-expanded'), acts:[...li.querySelectorAll(':scope > .mm-acts button')].map(b=>b.textContent.trim()), group:li.querySelector('.mm-acts').getAttribute('role'), pressed:li.querySelector('[data-action="mm-kk"]').getAttribute('aria-pressed')}; }, rowSel(mNew.id));
    const f1=await active(page);
    const actStops=await tabStops(page, 5);
    await key(page,'Escape');
    const a2=await page.evaluate(sel=>({sel:document.querySelector(sel).classList.contains('is-selected'), acts:!!document.querySelector(sel+' .mm-acts')}), rowSel(mNew.id));
    const f2=await active(page);
    check(G,'行を Enter で選ぶ → 文字ラベルの操作列「追伸・こころみ・なおす・時刻／消す」（aria-expanded・aria-pressed）。Tab で 5 つに届き、Esc で解くとフォーカスは行へ戻る', a1.sel&&a1.exp==='true'&&a1.acts.join()==='追伸,こころみ,なおす,時刻,消す'&&a1.group==='group'&&a1.pressed==='false'&&f1==='[mm-select@'+mNew.id+']'&&['mm-tsn','mm-kk','mm-edit','mm-time','mm-del'].every((x,i)=>actStops[i]==='['+x+'@'+mNew.id+']')&&!a2.sel&&!a2.acts&&f2==='[mm-select@'+mNew.id+']'&&sameVal(await dayOf(page), day1), {a1,f1,actStops,a2,f2});
    // 追伸：書きかけは控え（feed:tsn:…）。別の行は触れない。Ctrl+Enter でのこす
    await key(page,'Enter'); await tabTo(page, rowSel(mNew.id)+' [data-action="mm-tsn"]'); await key(page,'Enter');
    const t1=await page.evaluate(()=>({tag:document.activeElement.tagName, label:document.activeElement.getAttribute('aria-label'), acts:!!document.querySelector('#murmurFeed .mm-acts')}));
    await page.keyboard.type('キーボードの追伸');
    const dr2=await drafts(page);
    const g1=await page.evaluate(()=>({flip:window.__fumi.state.feedEditor}));
    await key(page,'ArrowLeft');   // 入力中は日をめくらない（文字の移動になる）
    await page.locator(rowSel(mOld.id)+' .mm-text').click(); await page.waitForTimeout(150);
    const busy=await page.evaluate(sel=>({toast:(document.querySelector('.toast.is-on .toast-msg')||{}).textContent, otherSel:document.querySelector(sel).classList.contains('is-selected'), tag:document.activeElement.tagName, day:window.__fumi.shell.getDay()}), rowSel(mOld.id));
    await refresh(page);
    const keep=await page.evaluate(()=>{ const t=document.querySelector('#murmurFeed .mm-editor .mm-input'); return t?t.value:null; });
    await page.locator('#murmurFeed .mm-editor .mm-input').focus();
    await key(page,'Control+Enter',400);
    const day2=await dayOf(page);
    const e2=(day2.murmurs.find(m=>m.id===mNew.id).echoes||[]);
    check(G,'追伸（キーボード）：欄にフォーカス → 書きかけは控え → 別の行を押しても開かず知らせる → 同期の描き直しでも欄は残る → Ctrl+Enter でのこす（{id,text,ts,day}。result は付かない）。フォーカスは落ちない', t1.tag==='TEXTAREA'&&!!t1.label&&!t1.acts&&dr2.some(k=>k.startsWith('fumi:draft:feed:tsn:'+L.TODAY+':'))&&g1.flip&&g1.flip.kind==='tsn'&&busy.toast==='書きかけの欄を、先に終えてください'&&!busy.otherSel&&busy.tag==='TEXTAREA'&&busy.day===L.TODAY&&keep==='キーボードの追伸'&&e2.length===1&&e2[0].text==='キーボードの追伸'&&e2[0].day===L.TODAY&&!('result' in e2[0])&&Object.keys(e2[0]).sort().join()==='day,id,text,ts'&&(await drafts(page)).length===0&&(await active(page))!=='BODY'&&(await toastNow(page))==='追伸をのこしました', {t1,dr2,busy,keep,e2,active:await active(page)});
    // なおす：やめる → 変わらない／保存 → text だけ変わる。空では保存しない
    await page.evaluate(()=>window.__fumi.kit.dismissToast());
    await page.locator(rowSel(mOld.id)+' .mm-text').focus(); await key(page,'Enter'); await tabTo(page, rowSel(mOld.id)+' [data-action="mm-edit"]'); await key(page,' ');
    const ed1=await page.evaluate(()=>document.activeElement.value);
    await page.keyboard.press('Control+a'); await page.keyboard.type('書きかけてやめる');
    await tabTo(page, rowSel(mOld.id)+' [data-action="mm-cancel"]'); await key(page,'Enter');
    const c1={same:sameVal(await dayOf(page), day2), drafts:await drafts(page), focus:await active(page), editor:(await st(page)).feedEditor};
    await key(page,'Enter'); await tabTo(page, rowSel(mOld.id)+' [data-action="mm-edit"]'); await key(page,'Enter');
    await page.keyboard.press('Control+a'); await page.keyboard.press('Backspace'); await key(page,'Control+Enter');
    const emptyKept={same:sameVal(await dayOf(page), day2), editor:!!(await st(page)).feedEditor};
    await page.keyboard.type('なおした呟き'); await key(page,'Control+Enter',400);
    const day3=await dayOf(page); const m3=day3.murmurs.find(m=>m.id===mOld.id);
    check(G,'なおす（キーボード）：欄にはいまの文 → 「やめる」で控えごと消えて行へ戻る → 空では保存しない → 保存すると text だけが変わる（ts・time はそのまま）', ed1===mOld.text&&c1.same&&c1.drafts.length===0&&c1.focus==='[mm-select@'+mOld.id+']'&&!c1.editor&&emptyKept.same&&emptyKept.editor&&m3.text==='なおした呟き'&&m3.ts===mOld.ts&&m3.time===mOld.time&&sameVal(day3.murmurs.filter(m=>m.id!==mOld.id), day2.murmurs.filter(m=>m.id!==mOld.id))&&(await toastNow(page))==='呟きをなおしました', {ed1,c1,emptyKept,m3});
    // こころみ：付ける → 「どうだった?」が出る → 外すと項目ごと消える
    await page.evaluate(()=>window.__fumi.kit.dismissToast());
    await page.locator(rowSel(mOld.id)+' .mm-text').focus(); await key(page,'Enter'); await tabTo(page, rowSel(mOld.id)+' [data-action="mm-kk"]'); await key(page,'Enter',400);
    const k1={m:(await dayOf(page)).murmurs.find(m=>m.id===mOld.id), ask:await page.locator(rowSel(mOld.id)+' [data-action="mm-result"]').count(), toast:await toastNow(page), focus:await active(page)};
    // 行は選んだまま・フォーカスは「こころみ」のまま（続けて Space で外せる）
    const pressed=await page.locator(rowSel(mOld.id)+' [data-action="mm-kk"]').getAttribute('aria-pressed');
    await key(page,' ',400);
    const k2={m:(await dayOf(page)).murmurs.find(m=>m.id===mOld.id), ask:await page.locator(rowSel(mOld.id)+' [data-action="mm-result"]').count(), toast:await toastNow(page)};
    check(G,'こころみ（キーボード）：印を付けると kokoromi:true と「どうだった?」（行は選んだまま・フォーカスは「こころみ」のまま）、続けて Space で外すと項目ごと消える（false を書かない）', k1.m.kokoromi===true&&k1.ask===1&&k1.toast==='こころみの印をつけました'&&k1.focus==='[mm-kk@'+mOld.id+']'&&pressed==='true'&&!('kokoromi' in k2.m)&&k2.ask===0&&k2.toast==='こころみの印を外しました'&&sameVal(await dayOf(page), day3), {k1,pressed,k2});
    // 結果（どうだった?）：result:true の追伸として入る
    await page.evaluate(()=>window.__fumi.kit.dismissToast());
    await tabTo(page, rowSel(mKk.id)+' [data-action="mm-result"]'); await key(page,'Enter');
    await page.keyboard.type('歩けた。気持ちよかった。'); await key(page,'Control+Enter',400);
    const day4=await dayOf(page); const r4=day4.murmurs.find(m=>m.id===mKk.id).echoes||[];
    check(G,'「どうだった?」（キーボード）：結果は result:true の追伸として入り、促しは消える', r4.length===1&&r4[0].result===true&&r4[0].text==='歩けた。気持ちよかった。'&&r4[0].day===L.TODAY&&(await page.locator(rowSel(mKk.id)+' [data-action="mm-result"]').count())===0&&(await toastNow(page))==='こころみの結果をのこしました', r4);
    // 追伸を選ぶ → なおす／消す → もとに戻す
    await page.evaluate(()=>window.__fumi.kit.dismissToast());
    await page.locator(rowSel(mEcho.id)+' [data-action="mm-echo-select"]').focus(); await key(page,'Enter');
    const es=await page.evaluate(sel=>[...document.querySelectorAll(sel+' .mm-echo .mm-acts button')].map(b=>b.textContent.trim()), rowSel(mEcho.id));
    await tabTo(page, rowSel(mEcho.id)+' [data-action="mm-echo-edit"]'); await key(page,'Enter');
    const ev=await page.evaluate(()=>document.activeElement.value);
    await page.keyboard.press('Control+a'); await page.keyboard.type('なおした追伸'); await key(page,'Control+Enter',400);
    const day5=await dayOf(page); const e5=day5.murmurs.find(m=>m.id===mEcho.id).echoes[0];
    await page.evaluate(()=>window.__fumi.kit.dismissToast());
    await page.locator(rowSel(mEcho.id)+' [data-action="mm-echo-select"]').focus(); await key(page,'Enter'); await tabTo(page, rowSel(mEcho.id)+' [data-action="mm-echo-del"]'); await key(page,'Enter',400);
    const day6=await dayOf(page); const gone=!(day6.murmurs.find(m=>m.id===mEcho.id).echoes||[]).length; const fDel=await active(page); const tDel=await toastNow(page);
    await d.undo(); await page.waitForTimeout(300);
    const day7=await dayOf(page);
    check(G,'追伸（キーボード）：選ぶと「なおす／消す」→ なおすと text だけ変わる（ts・day はそのまま）→ 消す → 「もとに戻す」で完全に一致。フォーカスは落ちない', es.join()==='なおす,消す'&&ev==='半分言えたなら上出来だったと思う。'&&e5.text==='なおした追伸'&&e5.ts===mEcho.echoes[0].ts&&e5.day===mEcho.echoes[0].day&&gone&&fDel!=='BODY'&&tDel==='追伸を消しました'&&raw(day7)===raw(day5)&&(await active(page))!=='BODY', {es,ev,e5,gone,fDel,after:await active(page)});
    // 呟きを消す → もとに戻す（位置も中身も）
    await page.evaluate(()=>window.__fumi.kit.dismissToast());
    await page.locator(rowSel(mEcho.id)+' .mm-text').focus(); await key(page,'Enter'); await tabTo(page, rowSel(mEcho.id)+' [data-action="mm-del"]'); await key(page,'Enter',400);
    const day8=await dayOf(page); const fDel2=await active(page);
    await d.undo(); await page.waitForTimeout(300);
    const day9=await dayOf(page);
    check(G,'消す（キーボード）→ 「もとに戻す」で journal:day が完全に一致（並びも）。消した直後も戻した直後もフォーカスは落ちない', !day8.murmurs.some(m=>m.id===mEcho.id)&&fDel2!=='BODY'&&raw(day9)===raw(day7)&&(await active(page))!=='BODY'&&(await order(page)).includes(mEcho.id), {fDel2, after:await active(page)});
    // 時刻：操作列の「時刻」と時刻そのものから。値を変えると time と ts が変わり、並び直る
    await page.locator(rowSel(mNew.id)+' .mm-text').focus(); await key(page,'Enter');
    const tb=await page.evaluate(sel=>{ const li=document.querySelector(sel), i=li.querySelector('.mm-time-input'), t=li.querySelector('.mm-time'); const r=t.getBoundingClientRect(), ir=i.getBoundingClientRect();
      return {btn:!!li.querySelector('[data-action="mm-time"]'), value:i.value, covers:ir.width>=43.5&&ir.height>=43.5&&ir.left<=r.left+1&&ir.right>=r.right-1, w:Math.round(ir.width), h:Math.round(ir.height)}; }, rowSel(mNew.id));
    await key(page,'Escape');
    await d.setMurmurTime(mNew.id,'06:30'); await page.waitForTimeout(300);
    const day10=await dayOf(page); const m10=day10.murmurs.find(m=>m.id===mNew.id); const ord=await order(page);
    check(G,'時刻：操作列に「時刻」・時刻そのものに 44px 以上の入力が重なる。変えると time と ts（同じ日の HH:MM）が変わり、一覧が並び直る', tb.btn&&tb.value==='15:48'&&tb.covers&&m10.time==='06:30'&&m10.ts===at(L.TODAY,6,30)&&ord[ord.length-1]===mNew.id&&(await toastNow(page))==='時刻を変えました', {tb,m10,ord});
    // ほかのキー（伝言・文箱・設定）には触れていない
    const end=await L.waitIdle(page);
    check(G,'ここまでの操作で変わったのは journal:day:<きょう> だけ', Object.keys(idb0).every(k=>k==='journal:day:'+L.TODAY||raw(end[k])===raw(idb0[k]))&&Object.keys(end).length===Object.keys(idb0).length, Object.keys(end).filter(k=>raw(end[k])!==raw(idb0[k])));
    await ctx.close();
  }

  /* ---------- PC・キーボードだけ：届いた文（開封・返事・書きかけ・たたむ） ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'letter-pc'});
    const TO=L.TODAY;
    // ひらくまで readAt は付かない（描き直し・日めくり・画面の行き来・再読み込みでは付かない）
    await refresh(page); await d.gotoDay(D(-1)); await d.gotoDay(L.TODAY); await d.gotoScreen('reflect'); await d.gotoScreen('murmur');
    await page.reload(); await d.waitReady();
    const c0=await page.evaluate(()=>{ const w=document.querySelector('#dengonLetter'); return {state:w.dataset.state, text:w.textContent.replace(/\s+/g,' ').trim(), body:!!document.querySelector('#dgText'), btn:document.querySelector('#dgClosed').tagName, labelled:w.getAttribute('aria-labelledby'), head:document.querySelector('#ltHead').textContent}; });
    check(G,'届いた文：結ばれたまま（button）。本文は画面に無く、描き直し・日めくり・画面の行き来・再読み込みでは readAt が付かない', c0.state==='closed'&&!c0.body&&c0.btn==='BUTTON'&&c0.labelled==='ltHead'&&c0.head==='きのうのわたしから、文が届いています'&&!/会議の前に/.test(c0.text)&&raw(await letters(page))===raw((await L.waitIdle(page))['journal:letters'])&&sameVal(await letters(page), L0), c0);
    await tabTo(page,'#dgClosed'); await key(page,'Enter',500);
    const ls1=await letters(page); const l1=ls1.find(l=>l.to===TO);
    const o1=await page.evaluate(()=>({state:document.querySelector('#dengonLetter').dataset.state, from:document.querySelector('#dgFrom').textContent.trim(), text:document.querySelector('#dgText').textContent, focusIn:document.querySelector('#dengonLetter').contains(document.activeElement), ghost:!!document.querySelector('#dengonLetter .lt-untie'), ghostInert:(document.querySelector('#dengonLetter .lt-untie')||{inert:null}).inert}));
    check(G,'Enter でひらく：その 1 通にだけ readAt が付き（ほかの文・ほかの項目はそのまま）、差出人と本文が出て、フォーカスは便箋の中', o1.state==='open'&&o1.from==='きのうのわたしから'&&o1.text===L0.find(l=>l.to===TO).text&&o1.focusIn&&typeof l1.readAt==='number'&&sameVal(ls1.map(l=>l.to===TO?(({readAt,...r})=>r)(l):l), L0), {o1,l1});
    // たたむ → まだひらいていない文があれば、続けて結ばれたカードで届く（その文には、ひらくまで readAt が付かない）
    await tabTo(page,'#dgFold'); await key(page,'Enter');
    const nx=await page.evaluate(()=>({state:document.querySelector('#dengonLetter').dataset.state, focus:document.activeElement.id, head:document.querySelector('#ltHead').textContent, to:window.__fumi.state.dengonState.to}));
    const sameAfterFold=raw(await letters(page))===raw(ls1);
    await key(page,'Enter',500);
    const ls1b=await letters(page);
    // 全部ひらいたあとは、たたむと一行（読み返す）になる → Enter でひらき直す。readAt は書き換えない
    await tabTo(page,'#dgFold'); await key(page,'Enter');
    const fo=await page.evaluate(()=>({state:document.querySelector('#dengonLetter').dataset.state, focus:document.activeElement.id, label:document.querySelector('#dgMini').textContent.replace(/\s+/g,' ').trim(), to:window.__fumi.state.dengonState.to}));
    await key(page,'Enter');
    const ro=await page.evaluate(()=>({state:document.querySelector('#dengonLetter').dataset.state, focusIn:document.querySelector('#dengonLetter').contains(document.activeElement), fresh:document.querySelector('#dengonLetter').dataset.fresh||null}));
    check(G,'たたむ：まだひらいていない文があれば続けて届く（ひらくまで readAt は付かない）→ ひらくとその 1 通にだけ付く → 全部ひらいたら、たたむと一行（読み返す）→ Enter でひらき直す（書き込まない・ほどける動きは出さない）。フォーカスは落ちない', nx.state==='closed'&&nx.focus==='dgClosed'&&nx.to===D(-2)&&/こころみの文が届いています/.test(nx.head)&&sameAfterFold&&typeof ls1b.find(l=>l.to===D(-2)).readAt==='number'&&sameVal(ls1b.map(l=>l.to===D(-2)?(({readAt,...r})=>r)(l):l), ls1)&&fo.state==='folded'&&fo.focus==='dgMini'&&fo.to===TO&&/きのうのわたしから/.test(fo.label)&&ro.state==='open'&&ro.focusIn&&!ro.fresh&&raw(await letters(page))===raw(ls1b), {nx,fo,ro});
    const ls1c=ls1b;
    // 返事：書きかけは控え（henji:<あて先>）。たたんでも・同期の描き直しでも・再読み込みでも残る
    await tabTo(page,'#henjiBtn'); await key(page,'Enter');
    const h1=await active(page);
    await page.keyboard.type('書きかけの返事');
    const dr=await drafts(page);
    await refresh(page);
    const h2=await page.evaluate(()=>({val:(document.querySelector('#henjiInput')||{}).value, focus:document.activeElement.id}));
    await page.evaluate(()=>window.__fumi.shell.checkToday&&0);
    await tabTo(page,'#dgFold'); await key(page,'Enter');
    const h3=await page.evaluate(()=>({label:document.querySelector('#dgMini').textContent.replace(/\s+/g,' ').trim(), editing:window.__fumi.state.henjiOpenTo}));
    await page.reload(); await d.waitReady();
    const h4a=await page.evaluate(()=>({state:document.querySelector('#dengonLetter').dataset.state, label:document.querySelector('#dgMini').textContent.replace(/\s+/g,' ').trim()}));
    await tabTo(page,'#dgMini'); await key(page,'Enter');
    const h4=await page.evaluate(()=>({state:document.querySelector('#dengonLetter').dataset.state, val:(document.querySelector('#henjiInput')||{}).value, focus:document.activeElement===document.body?'BODY':document.activeElement.id}));
    check(G,'返事：欄にフォーカス → 書きかけは控え（henji:<あて先>）→ 同期の描き直しでも欄はそのまま → たたむと「書きかけの返事」と出る → 再読み込みのあとも一行にそう出て、読み返すと欄がひらいて戻る（フォーカスは欄に奪わない）。記録は変わらない', h4a.state==='folded'&&/書きかけの返事/.test(h4a.label)&&h1==='#henjiInput'&&dr.join()==='fumi:draft:henji:'+TO&&h2.val==='書きかけの返事'&&h2.focus==='henjiInput'&&/書きかけの返事/.test(h3.label)&&!h3.editing&&h4.state==='open'&&h4.val==='書きかけの返事'&&h4.focus==='dgNote'&&raw(await letters(page))===raw(ls1c), {h1,dr,h2,h3,h4a,h4});
    // やめる → 控えが消える／書く → Ctrl+Enter でのこす
    await tabTo(page,'#henjiCancel'); await key(page,'Enter');
    const cz={drafts:await drafts(page), box:await page.locator('#henjiBox').count(), focus:await active(page), same:raw(await letters(page))===raw(ls1c)};
    await tabTo(page,'#henjiBtn'); await key(page,'Enter');
    const empty=await page.evaluate(()=>document.querySelector('#henjiInput').value);
    await key(page,'Control+Enter');
    const noEmpty=raw(await letters(page))===raw(ls1c);
    await page.keyboard.type('キーボードで書いた返事'); await key(page,'Control+Enter',400);
    const ls2=await letters(page); const l2=ls2.find(l=>l.to===TO);
    const v2=await page.evaluate(()=>({meta:document.querySelector('#henjiMeta').textContent, text:document.querySelector('#henjiText').textContent, edit:!!document.querySelector('#henjiEditBtn'), relay:!!document.querySelector('#relayRow'), focus:document.activeElement===document.body?'BODY':(document.activeElement.id||document.activeElement.tagName)}));
    check(G,'返事：「やめる」で控えが消えて欄が閉じる → 空では保存しない → Ctrl+Enter でのこす（reply:{text,ts,day}。ほかの項目・ほかの文はそのまま）。こころみでない文に「つづきを結ぶ」は出ない', cz.drafts.length===0&&cz.box===0&&cz.focus!=='BODY'&&cz.same&&empty===''&&noEmpty&&l2.reply&&l2.reply.text==='キーボードで書いた返事'&&l2.reply.day===L.TODAY&&typeof l2.reply.ts==='number'&&Object.keys(l2.reply).sort().join()==='day,text,ts'&&sameVal(ls2.map(l=>l.to===TO?(({reply,...r})=>r)(l):l), ls1c)&&v2.meta==='きょうのわたしより、返事'&&v2.text==='キーボードで書いた返事'&&v2.edit&&!v2.relay&&v2.focus!=='BODY'&&(await drafts(page)).length===0&&(await toastNow(page))==='きのうのわたしへ、返事をのこしました', {cz,l2,v2,toast:await toastNow(page)});
    // 過去の日では届いた文を出さない
    await d.gotoDay(D(-1));
    const past=await d.letterState();
    await d.gotoDay(L.TODAY);
    check(G,'届いた文は「きょう」だけに出る（過去の日では出ない。戻ると、たたんだ一行で出る）', past==='none'&&(await d.letterState())==='folded', {past, back:await d.letterState()});
    await ctx.close();
  }

  /* ---------- こころみの文：結果 → つづきを結ぶ（あくる日 2026-12-13 に届く文で） ---------- */
  {
    const NOW=at(D(1),9,0), TO=D(1);
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'letter-relay', now:NOW});
    const c=await d.arrivedLetter();
    await tabTo(page,'#dgClosed'); await key(page,'Enter',500);
    const o=await page.evaluate(()=>({from:[...document.querySelector('#dgFrom').children].map(x=>x.textContent.trim()), btn:(document.querySelector('#henjiBtn')||{}).textContent, relay:!!document.querySelector('#relayRow')}));
    await tabTo(page,'#henjiBtn'); await key(page,'Enter');
    const cap=await page.evaluate(()=>document.querySelector('#henjiCap').textContent);
    await page.keyboard.type('言えた。'); await key(page,'Control+Enter',400);
    const chips=await page.evaluate(()=>[...document.querySelectorAll('#relayRow .relay-chip')].map(b=>b.textContent.trim()+':'+b.dataset.d));
    const fAfter=await active(page);
    const before=await letters(page);
    // すでに文のある日（3 日後＝12/16 は空き、7 日後＝12/20 は空き）。まず、すでに文のある 12/22（9 日後）は選べないので、3 日後へ
    await tabTo(page,'#relayRow .relay-chip[data-d="3"]'); await key(page,'Enter',400);
    const after=await letters(page); const src=after.find(l=>l.to===TO), nw=after.find(l=>l.to===L.shiftDay(TO,3));
    const done=await page.evaluate(()=>({row:!!document.querySelector('#relayRow'), done:(document.querySelector('#relayDone')||{}).textContent, focus:document.activeElement===document.body?'BODY':(document.activeElement.id||document.activeElement.tagName)}));
    check(G,'こころみの文（キーボード）：見出しと印 → 「結果を書く」→ のこすと「つづきを結ぶ？」（3日後・1週間後・ひと月後）→ 選ぶと relayTo と、同じ文面・kokoromi:true の新しい文が 1 通。フォーカスは落ちない', c.state==='closed'&&/こころみの文が届いています/.test(c.cap)&&o.from[1]==='こころみ'&&o.btn==='結果を書く'&&!o.relay&&cap==='やってみて、どうだった?'&&chips.length===3&&chips.map(x=>x.split(':')[1]).join()==='3,7,30'&&fAfter!=='BODY'&&src.relayTo===L.shiftDay(TO,3)&&src.reply.text==='言えた。'&&!!nw&&nw.text===src.text&&nw.kokoromi===true&&nw.from===TO&&!('readAt' in nw)&&!('reply' in nw)&&after.length===before.length+1&&!done.row&&/結ばれています/.test(done.done||'')&&done.focus!=='BODY'&&(await toastNow(page))!=='' , {c,o,cap,chips,src,nw,done,toast:await toastNow(page)});
    await ctx.close();
  }

  /* ---------- ひらいた直後（既読の保存が済む前）に返事を出しても、取りこぼさない ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {label:'letter-fast'});
    await page.evaluate(()=>{ document.querySelector('#dgClosed').click(); document.querySelector('#henjiBtn').click();
      const t=document.querySelector('#henjiInput'); t.value='すぐに書いた返事'; t.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('#henjiSave').click(); });
    await page.waitForTimeout(300);
    const l=(await letters(page)).find(x=>x.to===L.TODAY);
    check(G,'ひらく → すぐ返事を出す（同じ瞬間）：readAt と reply の両方が残る（書き込みは 1 つずつ順に）', typeof l.readAt==='number'&&!!l.reply&&l.reply.text==='すぐに書いた返事'&&(await page.locator('#henjiBox').count())===0&&(await drafts(page)).length===0, l);
    await ctx.close();
  }

  /* ---------- 結びがほどける動き：CSS だけ。動きを減らす設定では出さない ---------- */
  for(const rm of ['no-preference','reduce']){
    const ctx=await L.newContext(browser,{view:'phone', dsf:1, reducedMotion:rm});
    const page=await ctx.newPage(); L.collectErrors(page,'letter-motion-'+rm,errors);
    await L.seedPage(page, base, seed); await page.goto(base+'/index.html'); const d=createDriver(page); await d.waitReady();
    await page.locator('#dgClosed').click();
    const a=await page.evaluate(()=>{ const w=document.querySelector('#dengonLetter'), g=w.querySelector('.lt-untie'), n=w.querySelector('#dgNote');
      const an=el=>el?getComputedStyle(el).animationName:null;
      return {fresh:w.dataset.fresh||null, ghost:!!g, ghostShown:!!g&&g.getClientRects().length>0, ghostAnim:an(g), knot:an(g&&g.querySelector('.lt-knot')), note:an(n), inline:!!(g&&g.getAttribute('style'))||!!n.getAttribute('style'), aria:g?g.getAttribute('aria-hidden'):null, ids:g?g.querySelectorAll('[id]').length:0}; });
    if(rm==='no-preference') check(G,'ひらく動き：結ばれたカードを重ねて残し、結びが伸びて消え、便箋が現れる（CSS の animation だけ。style 属性は使わない・重ねたカードは aria-hidden で id を持たない）', a.fresh==='1'&&a.ghost&&a.ghostShown&&a.ghostAnim!=='none'&&a.knot!=='none'&&a.note!=='none'&&!a.inline&&a.aria==='true'&&a.ids===0, a);
    else check(G,'動きを減らす設定（prefers-reduced-motion）：重ねたカードは出さず、便箋がすぐ読める', !a.ghostShown&&(a.ghostAnim===null||a.ghostAnim==='none')&&a.note==='none', a);
    await ctx.close();
  }

  /* ---------- スマホ：入力欄は下タブの直上に固定。お知らせはその上 ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {label:'murmur-phone'});
    const geo=()=>page.evaluate(()=>{ const r=s=>{ const e=document.querySelector(s); if(!e||!e.getClientRects().length) return null; const b=e.getBoundingClientRect(); return {t:Math.round(b.top), b:Math.round(b.bottom), l:Math.round(b.left), r:Math.round(b.right), h:Math.round(b.height), w:Math.round(b.width)}; };
      return {dock:r('#composeDock'), input:r('#murmurInput'), post:r('#postBtn'), nav:r('.nav'), nav2:r('.day-nav, #dayNav, .head'), toast:r('.toast.is-on'), dockH:getComputedStyle(document.documentElement).getPropertyValue('--dock-h').trim(), sc:{top:document.querySelector('#screen-murmur').scrollTop}, ih:innerHeight, focus:document.activeElement.id}; });
    const g0=await geo();
    check(G,'スマホ：入力欄は下タブの直上に固定（1 行ぶんの細い欄・「のこす」は欄の右・どちらも 44px 以上）', !!g0.dock&&Math.abs(g0.dock.b-g0.nav.t)<=1&&g0.input.h>=44&&g0.input.h<=60&&g0.post.l>=g0.input.r&&Math.abs((g0.post.t+g0.post.b)/2-(g0.input.t+g0.input.b)/2)<=14&&g0.post.h>=44&&g0.post.w>=44&&g0.dockH===g0.dock.h+'px', g0);
    await page.locator('#murmurInput').fill('一行目\n二行目\n三行目\n四行目');
    const g1=await geo();
    await page.locator('#murmurInput').fill('長い文。'.repeat(120));
    const g2=await geo();
    check(G,'スマホ：書くと欄が上へ伸びる（下端は動かない）。長文でも伸びすぎず、欄の中でスクロールする', g1.input.h>g0.input.h+40&&Math.abs(g1.dock.b-g0.dock.b)<=1&&g2.input.h<=170&&g2.dock.t>g2.ih*0.35&&Math.abs(g2.dock.b-g0.dock.b)<=1&&g2.post.b<=g2.dock.b, {h0:g0.input.h, h1:g1.input.h, h2:g2.input.h, dockTop:g2.dock.t});
    await page.locator('#murmurInput').fill('スマホでのこす');
    await page.touchscreen.tap(g0.post.l+g0.post.w/2, (await geo()).post.t+10);
    await page.waitForSelector('.toast.is-on'); await page.waitForTimeout(350);
    const g3=await geo(); const top=await page.evaluate(()=>document.querySelector('#murmurFeed .murmur .mm-text').textContent);
    check(G,'スマホ：「のこす」を指で押す → 一番上に現れ、お知らせは入力欄の上（重ならない）。欄は縮み、フォーカスは欄のまま（キーボードを閉じない）', /スマホでのこす/.test(top)&&!!g3.toast&&g3.toast.b<=g3.dock.t+1&&g3.input.h<g1.input.h&&g3.focus==='murmurInput', {input:g3.input.h, toast:g3.toast, dock:g3.dock, top});
    await page.evaluate(()=>window.__fumi.kit.dismissToast());
    // 行を指で選ぶ：操作列は 44px 以上・はみ出さない。追伸の欄をひらいても固定の入力欄に隠れない
    await page.locator(rowSel(mEcho.id)+' .mm-text').tap(); await page.waitForTimeout(200);
    const sm1=await smallTargets(page,'#screen-murmur'); const ov1=await overflow(page);
    await page.locator(rowSel(mEcho.id)+' [data-action="mm-tsn"]').tap(); await page.waitForTimeout(300);
    const ed=await page.evaluate(()=>{ const t=document.querySelector('#murmurFeed .mm-editor .mm-input').getBoundingClientRect(), s=document.querySelector('#murmurFeed .mm-editor [data-action="mm-save"]').getBoundingClientRect(), dk=document.querySelector('#composeDock').getBoundingClientRect(); return {focus:document.activeElement.classList.contains('mm-input'), fs:parseFloat(getComputedStyle(document.activeElement).fontSize), inputB:Math.round(t.bottom), saveB:Math.round(s.bottom), dockT:Math.round(dk.top)}; });
    const sm2=await smallTargets(page,'#screen-murmur');
    await page.locator('#murmurFeed .mm-editor [data-action="mm-cancel"]').tap(); await page.waitForTimeout(200);
    const mf=await minFont(page);
    check(G,'スマホ：行を指で選ぶ → 操作列・行内の入力欄とも 44px 以上／入力欄の文字は 16px 以上／最小の文字は 12px 以上／横にはみ出さない', sm1.length===0&&sm2.length===0&&ov1.length===0&&ed.focus&&ed.fs>=16&&mf.min>=12, {sm1,sm2,ov1,ed,mf});
    // 届いた文をひらいた状態の当たり判定
    await d.openLetter(); await page.locator('#henjiBtn').tap(); await page.waitForTimeout(200);
    const sm3=await smallTargets(page,'#screen-murmur'); const ov3=await overflow(page);
    const fsH=await page.evaluate(()=>parseFloat(getComputedStyle(document.querySelector('#henjiInput')).fontSize));
    await page.locator('#henjiCancel').tap();
    check(G,'スマホ：届いた文（便箋・返事の欄）も 44px 以上・入力は 16px 以上・はみ出さない', sm3.length===0&&ov3.length===0&&fsH>=16, {sm3,ov3,fsH});
    // 画面を離れると、お知らせの位置は元に戻る（--dock-h を残さない）
    await d.gotoScreen('history');
    const off=await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--dock-h').trim());
    await d.gotoScreen('murmur');
    const on=await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--dock-h').trim());
    check(G,'ほかの画面では --dock-h を残さない（お知らせの位置が元に戻る）。戻ると付く', off===''&&/px$/.test(on), {off,on});
    // キーボードが出た（表示領域が縮んだ）：下タブは畳まれ、入力欄と「のこす」は見えている
    await page.locator('#murmurInput').tap(); await page.locator('#murmurInput').fill('キーボードの上');
    await page.setViewportSize({width:390, height:500}); await page.waitForTimeout(500);
    const kb=await geo(); const kbOpen=await page.evaluate(()=>document.querySelector('.app').classList.contains('kb-open'));
    check(G,'スマホ：キーボード表示中（表示領域 500px）も、入力欄と「のこす」は見える範囲の下端にある', kbOpen&&!kb.nav&&kb.dock.b<=kb.ih+1&&kb.dock.b>=kb.ih-2&&kb.post.b<=kb.ih&&kb.input.t>=0, {kbOpen, dock:kb.dock, post:kb.post, ih:kb.ih});
    await page.setViewportSize({width:390, height:844}); await page.evaluate(()=>document.activeElement.blur()); await page.waitForTimeout(700);
    await page.locator('#murmurInput').fill('');
    // 320px・横向き
    await page.setViewportSize({width:320, height:568}); await page.waitForTimeout(300);
    await page.locator(rowSel(mEcho.id)+' .mm-text').tap(); await page.waitForTimeout(200);
    const s320={small:await smallTargets(page,'#screen-murmur'), over:await overflow(page), g:await geo(), acts:await page.evaluate(sel=>{ const a=document.querySelector(sel+' > .mm-acts'); const bs=[...a.querySelectorAll('button')].map(b=>b.getBoundingClientRect()); return {in:bs.every(r=>r.left>=0&&r.right<=innerWidth), rows:new Set(bs.map(r=>Math.round(r.top))).size}; }, rowSel(mEcho.id))};
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:844, height:390}); await page.waitForTimeout(300);
    const land=await page.evaluate(()=>{ const dk=document.querySelector('#composeDock').getBoundingClientRect(), sc=document.querySelector('#screen-murmur').getBoundingClientRect(); return {docked:getComputedStyle(document.querySelector('#composeDock')).getPropertyValue('--mm-docked').trim(), dockTop:Math.round(dk.top-sc.top), over:document.documentElement.scrollWidth>innerWidth+1, dockH:getComputedStyle(document.documentElement).getPropertyValue('--dock-h').trim()}; });
    check(G,'320px：操作列は画面の中（折り返してよい）・44px 以上・はみ出さない／横向き 844×390：入力欄は一覧の上（下に固定しない）', s320.small.length===0&&s320.over.length===0&&s320.acts.in&&Math.abs(s320.g.dock.b-s320.g.nav.t)<=1&&land.docked==='0'&&land.dockTop<=2&&!land.over&&land.dockH==='', {s320,land});
    await ctx.close();
  }

  /* ---------- 過去の日へ書き足す（late）・書きかけは日ごと ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {label:'murmur-past'});
    await page.locator('#murmurInput').fill('きょうの書きかけ');
    await d.gotoDay(D(-4));   // 記録の無い日
    const p0=await page.evaluate(()=>({val:document.querySelector('#murmurInput').value, ph:document.querySelector('#murmurInput').placeholder, label:document.querySelector('#feedLabel').textContent, empty:(document.querySelector('#murmurFeed .empty-title')||{}).textContent, letter:document.querySelector('#dengonLetter').hidden}));
    await page.locator('#murmurInput').fill('あとから思い出したこと'); await page.locator('#postBtn').click(); await page.waitForTimeout(300);
    const pd=await dayOf(page, D(-4)); const tp=await toastNow(page);
    await d.gotoDay(L.TODAY);
    const back=await page.evaluate(()=>document.querySelector('#murmurInput').value);
    check(G,'過去の日：書きかけは日ごと（きょうの控えは紛れない）・空の日の案内・のこすと late:true でその日に入り「◯月◯日に呟きをのこしました」。きょうへ戻ると控えが戻る', p0.val===''&&/なにを思った/.test(p0.ph)&&/の呟き$/.test(p0.label)&&p0.label!=='きょうの呟き'&&p0.empty==='この日の呟きはありません'&&p0.letter&&pd&&pd.murmurs.length===1&&pd.murmurs[0].late===true&&pd.murmurs[0].text==='あとから思い出したこと'&&/に呟きをのこしました$/.test(tp)&&back==='きょうの書きかけ', {p0,pd,tp,back});
    await ctx.close();
  }

  /* ---------- 件数の多い日（120 件）：入力欄と日付ナビが流れて消えない ---------- */
  {
    const many={...seed}; const base0=at(L.TODAY,0,5);
    many['journal:day:'+L.TODAY]={murmurs:Array.from({length:120},(_,i)=>({id:'mm'+i, text:'たくさん書いた日の呟き '+i+'。'+(i%7===0?'すこし長めに書いた行。'.repeat(4):''), ts:base0+i*10*60000, time:String(Math.floor((5+i*10)/60)).padStart(2,'0')+':'+String((5+i*10)%60).padStart(2,'0')})), reflection:null};
    for(const view of ['phone','pc']){
      const {ctx,page,d}=await open(browser, base, {view, seed:many, label:'murmur-many-'+view});
      // 見える範囲のいちばん下（入力欄や画面の端に半分隠れた）行を選ぶ → 操作列が見える所まで送られる。欄を開いても「保存」が隠れない
      const edge=await page.evaluate(()=>{ const sc=document.querySelector('#screen-murmur'), dk=document.querySelector('#composeDock').getBoundingClientRect(); const docked=getComputedStyle(document.querySelector('#composeDock')).getPropertyValue('--mm-docked').trim()==='1';
        const bottom=docked?dk.top:sc.getBoundingClientRect().bottom; const li=[...sc.querySelectorAll('.murmur')].find(l=>l.getBoundingClientRect().bottom>bottom-10); return li.dataset.id; });
      await page.locator(`#murmurFeed .murmur[data-id="${edge}"] .mm-text`).click({position:{x:20,y:6}}); await page.waitForTimeout(200);
      const range=sel=>page.evaluate(sel=>{ const sc=document.querySelector('#screen-murmur'), dk=document.querySelector('#composeDock').getBoundingClientRect(); const docked=getComputedStyle(document.querySelector('#composeDock')).getPropertyValue('--mm-docked').trim()==='1';
        const top=docked?sc.getBoundingClientRect().top:dk.bottom, bottom=docked?dk.top:sc.getBoundingClientRect().bottom; const r=document.querySelector(sel).getBoundingClientRect(); return {in:r.top>=top-1&&r.bottom<=bottom+1, t:Math.round(r.top), b:Math.round(r.bottom), top:Math.round(top), bottom:Math.round(bottom)}; }, sel);
      const seenActs=await range(`#murmurFeed .murmur[data-id="${edge}"] > .mm-acts`);
      await page.locator(`#murmurFeed .murmur[data-id="${edge}"] [data-action="mm-tsn"]`).click(); await page.waitForTimeout(250);
      const seenSave=await range('#murmurFeed .mm-editor [data-action="mm-save"]');
      await page.locator('#murmurFeed .mm-editor [data-action="mm-cancel"]').click(); await page.waitForTimeout(150); await page.keyboard.press('Escape');
      check(G,view+'：見える範囲の下端の行を選ぶ → 操作列が、入力欄や画面の端に隠れない所まで送られる。追伸の欄を開いても「のこす」ボタンが見える', seenActs.in&&seenSave.in, {edge,seenActs,seenSave});
      const m=await page.evaluate(()=>{ const sc=document.querySelector('#screen-murmur'); sc.scrollTop=sc.scrollHeight; const vis=s=>{ const e=document.querySelector(s); if(!e||!e.getClientRects().length) return false; const r=e.getBoundingClientRect(); return r.top>=-1&&r.bottom<=innerHeight+1&&r.height>0; };
        const hit=s=>{ const e=document.querySelector(s), r=e.getBoundingClientRect(); const t=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2); return !!t&&(t===e||e.contains(t)); };
        return {rows:sc.querySelectorAll('.murmur').length, scrolled:sc.scrollTop>1000, input:vis('#murmurInput')&&hit('#murmurInput'), date:vis('#dayDate')&&hit('#dayDate'), prev:vis('#dayPrev'), cv:getComputedStyle(sc.querySelector('.murmur')).contentVisibility, appTop:document.querySelector('.app').scrollTop, docTop:document.documentElement.scrollTop}; });
      await page.locator('#murmurInput').fill('121 件目'); await page.locator('#postBtn').click(); await page.waitForTimeout(500);
      const after=await page.evaluate(()=>{ const sc=document.querySelector('#screen-murmur'), li=sc.querySelector('.murmur'), r=li.getBoundingClientRect(), dk=document.querySelector('#composeDock').getBoundingClientRect(); const docked=getComputedStyle(document.querySelector('#composeDock')).getPropertyValue('--mm-docked').trim()==='1';
        return {first:li.querySelector('.mm-text').textContent, seen:r.top>=(docked?0:dk.bottom-1)&&r.bottom<=(docked?dk.top+1:innerHeight+1), rows:sc.querySelectorAll('.murmur').length}; });
      check(G,view+'：120 件の日を一番下まで送っても、入力欄と日付ナビは画面に残って押せる（content-visibility:auto）。のこすと、新しい呟きの見える所まで戻る', m.rows===120&&m.scrolled&&m.input&&m.date&&m.prev&&m.cv==='auto'&&m.appTop===0&&m.docTop===0&&/121 件目/.test(after.first)&&after.seen&&after.rows===121, {m,after});
      await ctx.close();
    }
  }

  /* ---------- 色：明・暗のコントラスト ---------- */
  for(const scheme of ['light','dark']){
    const ctx=await L.newContext(browser,{view:'phone', dsf:1, colorScheme:scheme, reducedMotion:'reduce'});
    const page=await ctx.newPage(); L.collectErrors(page,'murmur-contrast-'+scheme,errors);
    await L.seedPage(page, base, seed); await page.goto(base+'/index.html'); const d=createDriver(page); await d.waitReady();
    const c1=await contrasts(page,['#dgClosed .lt-cap','#dgClosed .lt-sub','#feedLabel','.mm-time-text','.mm-text','.mm-echo-meta','.mm-echo-text','.mm-ask','#postBtn','#murmurInput']);
    await page.locator('#murmurInput').fill('あ'); await page.waitForTimeout(400);
    const c2=await contrasts(page,['#postBtn']);
    await d.selectMurmur(mEcho.id);
    const c3=await contrasts(page,['.murmur.is-selected .mm-text','.murmur.is-selected .mm-time-text','[data-action="mm-tsn"]','[data-action="mm-kk"]','[data-action="mm-del"]']);
    await d.openMurmurEditor(mEcho.id,'tsn');
    const c4=await contrasts(page,['.mm-editor-cap','.mm-editor .mm-input','.mm-editor [data-action="mm-cancel"]','.mm-editor [data-action="mm-save"]']);
    await page.locator('.mm-editor [data-action="mm-cancel"]').click();
    await d.openLetter();
    const c5=await contrasts(page,['#dgFrom','#dgText','#henjiBtn','#dgFold']);
    await page.locator('#henjiBtn').click();
    const c6=await contrasts(page,['#henjiCap','#henjiInput','#henjiCancel','#henjiSave']);
    await page.locator('#henjiInput').fill('返事'); await page.locator('#henjiSave').click(); await page.waitForTimeout(200);
    const c7=await contrasts(page,['#henjiMeta','#henjiText','#henjiEditBtn']);
    // まだひらいていない文が続けて届くので、それもひらいてから、たたむ（一行になる）
    await page.locator('#dgFold').click(); await d.openLetter(); await page.locator('#dgFold').click(); await page.waitForTimeout(200);
    const c8=await contrasts(page,['#dgMiniLabel','.lt-mini-go']);
    const all={...c1, 'postBtn(有効)':c2['#postBtn'], ...c3, ...c4, ...c5, ...c6, ...c7, ...c8};
    const low=Object.entries(all).filter(([k,v])=>v===null||v<4.5);
    check(G,(scheme==='light'?'明':'暗')+'：文字のコントラストは 4.5:1 以上（'+Object.keys(all).length+' か所。最小 '+Math.min(...Object.values(all).filter(v=>v!==null))+'）', low.length===0, low.length?low:undefined);
    await ctx.close();
  }
  /* ---------- 修正の段で足した確認 ---------- */
  // 地の重なり（半透明の地を下から順に重ねる）を数えたコントラスト
  const contrastOver=(page,sel)=>page.evaluate(sel=>{
    const el=document.querySelector(sel); if(!el||!el.getClientRects().length) return null;
    const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const px=c=>{ cv.clearRect(0,0,1,1); cv.fillStyle=c; cv.fillRect(0,0,1,1); const d=cv.getImageData(0,0,1,1).data; return [d[0],d[1],d[2],d[3]/255]; };
    const chain=[]; for(let n=el; n; n=n.parentElement) chain.unshift(px(getComputedStyle(n).backgroundColor));
    let bg=[255,255,255]; for(const c of chain){ if(c[3]>0) bg=bg.map((v,i)=>c[i]*c[3]+v*(1-c[3])); }
    const lum=([r,g,b])=>{ const f=v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
    const a=lum(px(getComputedStyle(el).color)), b=lum(bg); return Math.round(((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05))*100)/100; }, sel);
  for(const scheme of ['light','dark']){
    const ctx=await L.newContext(browser,{view:'pc', dsf:1, colorScheme:scheme});
    const page=await ctx.newPage(); L.collectErrors(page,'murmur-contrast2-'+scheme,errors);
    await L.seedPage(page, base, seed); await page.goto(base+'/index.html');
    const d=createDriver(page); await d.waitReady();
    // こころみの印が付いた行を選ぶ → 押されている「こころみ」
    await page.locator(`#murmurFeed .murmur[data-id="${T0[1].id}"] .mm-text`).click(); await page.waitForTimeout(350);
    const kk=await contrastOver(page,'#murmurFeed .mm-act--kk[aria-pressed="true"]');
    // 追伸を選び、ポインタを乗せたまま
    const em=`#murmurFeed .murmur[data-id="${T0[2].id}"] .mm-echo-main`;
    await page.locator(em).click(); await page.locator(em).hover(); await page.waitForTimeout(350);
    const meta=await contrastOver(page,'#murmurFeed .mm-echo.is-selected .mm-echo-meta');
    check(G,(scheme==='light'?'明':'暗')+'：選んだ行の押されている「こころみ」・選んでポインタを乗せた追伸の添え書きは、重なった地の上でも 4.5:1 以上', kk>=4.5&&meta>=4.5, {kk, meta});
    await ctx.close();
  }
  // 編集中の呟きが、同期でほかの端末から消された → 保存を押しても書きかけを捨てない（知らせて、欄と控えを残す）
  {
    const {ctx,page,d}=await open(browser, base, {view:'phone', label:'murmur-gone'});
    const goneBy=fn=>page.evaluate(async({src,key})=>{ const F=window.__fumi; const day=await F.Store.get(key); const f=new Function('d','return ('+src+')(d)'); await F.Store.set(key, f(day)); await F.settingsUi.syncRefreshUI(); }, {src:fn.toString(), key:'journal:day:'+L.TODAY});
    await d.openMurmurEditor(T0[1].id,'result'); await page.locator('#murmurFeed .mm-editor textarea').fill('消される呟きに書いた結果');
    await goneBy(`d=>{ d.murmurs=d.murmurs.filter(m=>m.id!=='${T0[1].id}'); return d; }`); await page.waitForTimeout(200);
    await page.locator('#murmurFeed .mm-editor [data-action="mm-save"]').click(); await page.waitForTimeout(300);
    const g1=await page.evaluate(()=>({toast:(document.querySelector('.toast.is-on .toast-msg')||{}).textContent, v:(document.querySelector('#murmurFeed .mm-editor textarea')||{}).value, drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:feed:')).length, focus:document.activeElement.tagName}));
    const db1=await L.waitIdle(page);
    await page.locator('#murmurFeed .mm-editor [data-action="mm-cancel"]').click(); await page.waitForTimeout(300);
    const g2=await page.evaluate(id=>({row:!!document.querySelector('#murmurFeed .murmur[data-id="'+id+'"]'), ed:!!document.querySelector('#murmurFeed .mm-editor'), drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:feed:')).length}), T0[1].id);
    check(G,'結果を書いている呟きが同期で消された →「結果をのこす」：知らせが出て、欄・書いた文・控えは残る（記録には書かない）→「やめる」で片づく', /ほかの端末で消されています/.test(g1.toast||'')&&g1.v==='消される呟きに書いた結果'&&g1.drafts===1&&g1.focus==='TEXTAREA'&&!db1['journal:day:'+L.TODAY].murmurs.some(m=>m.id===T0[1].id)&&!g2.row&&!g2.ed&&g2.drafts===0, {g1,g2});
    // 同じ文のまま保存（書き込みなし）は、これまでどおり黙って閉じる
    await d.openMurmurEditor(T0[0].id,'edit'); await page.locator('#murmurFeed .mm-editor [data-action="mm-save"]').click(); await page.waitForTimeout(300);
    const g3=await page.evaluate(()=>({ed:!!document.querySelector('#murmurFeed .mm-editor'), toast:(document.querySelector('.toast.is-on .toast-msg')||{}).textContent||''}));
    check(G,'文を変えずに「保存」：黙って閉じる（知らせない）', !g3.ed&&!/消されています/.test(g3.toast), g3);
    await ctx.close();
  }
  // きょう 2 通ひらき、2 通目に返事の書きかけ → 畳んだ一行は書きかけのある文を指す
  {
    const {ctx,page,d}=await open(browser, base, {view:'phone', label:'letter-two-drafts'});
    await d.openLetter(); const first=await page.evaluate(()=>window.__fumi.state.dengonState.to); await page.waitForTimeout(150);
    await page.locator('#dgFold').click(); await page.waitForTimeout(150);
    await ctx.clock.setFixedTime(L.FIXED_NOW+60000);
    await d.openLetter(); const second=await page.evaluate(()=>window.__fumi.state.dengonState.to);
    await page.locator('#henjiBtn').click(); await page.locator('#henjiInput').fill('二通目への書きかけ');
    await page.locator('#dgFold').click(); await page.waitForTimeout(200);
    const f1=await page.evaluate(()=>({state:document.querySelector('#dengonLetter').dataset.state, to:window.__fumi.state.dengonState.to, label:document.querySelector('#dgMiniLabel').textContent}));
    await page.reload(); await d.waitReady(); await page.waitForTimeout(200);
    const f2=await page.evaluate(()=>({state:document.querySelector('#dengonLetter').dataset.state, to:window.__fumi.state.dengonState.to}));
    await page.locator('#dgMini').click(); await page.waitForTimeout(200);
    const v=await page.locator('#henjiInput').inputValue().catch(()=>null);
    check(G,'きょう 2 通ひらき、2 通目に返事の書きかけ：畳んだ一行は書きかけのある文を指し（読み直しても）、ひらくと欄に戻る', first!==second&&f1.state==='folded'&&f1.to===second&&/書きかけ/.test(f1.label)&&f2.state==='folded'&&f2.to===second&&v==='二通目への書きかけ', {first,second,f1,f2,v});
    await ctx.close();
  }
  // 320px：操作列は 1 段／追伸の欄は、書いて伸びても「追伸をのこす」が入力欄の裏に隠れない
  {
    const ctx=await L.newContext(browser,{view:'small', dsf:1});
    const page=await ctx.newPage(); L.collectErrors(page,'murmur-320-acts',errors);
    await L.seedPage(page, base, seed); await page.goto(base+'/index.html');
    const d=createDriver(page); await d.waitReady();
    await page.locator(`#murmurFeed .murmur[data-id="${T0[0].id}"] .mm-text`).click(); await page.waitForTimeout(350);
    const rowsOf=await page.evaluate(()=>{ const bs=[...document.querySelectorAll('#murmurFeed .murmur.is-selected > .mm-acts .mm-act')]; return {tops:[...new Set(bs.map(b=>Math.round(b.getBoundingClientRect().top)))], n:bs.length, over:document.documentElement.scrollWidth>innerWidth+1}; });
    const small=await smallTargets(page,'#murmurFeed .murmur.is-selected');
    check(G,'320px：選んだ行の操作列（5 つ）は 1 段に収まる（44px の的・はみ出しなし）', rowsOf.n===5&&rowsOf.tops.length===1&&!rowsOf.over&&small.length===0, {rowsOf, small});
    await page.locator('#murmurFeed .murmur.is-selected [data-action="mm-tsn"]').click(); await page.waitForTimeout(300);
    await page.keyboard.type('一行目'); await page.keyboard.press('Enter'); await page.keyboard.type('二行目'); await page.keyboard.press('Enter'); await page.keyboard.type('三行目'); await page.keyboard.press('Enter'); await page.keyboard.type('四行目'); await page.waitForTimeout(300);
    const seen=await page.evaluate(()=>{ const b=document.querySelector('#murmurFeed .mm-editor [data-action="mm-save"]').getBoundingClientRect(), dk=document.querySelector('#composeDock').getBoundingClientRect(); const hit=document.elementFromPoint(b.left+b.width/2, b.top+b.height/2); return {btnBottom:Math.round(b.bottom), dockTop:Math.round(dk.top), hit:!!(hit&&hit.closest('[data-action="mm-save"]'))}; });
    check(G,'320px：追伸を 4 行書いても、「追伸をのこす」は入力欄の上に見えていて押せる', seen.btnBottom<=seen.dockTop&&seen.hit, seen);
    await ctx.close();
  }
}

/* ============ 設定（js/ui/settings.js） ============ */
async function runSettings(browser, base){
  const G='settings';
  const desc=`(()=>{ const a=document.activeElement; if(!a||a===document.body) return 'BODY';
    const ds=a.dataset||{};
    if(ds.angle){ return 'angle-'+ds.angle+'@'+a.closest('.angle-item').dataset.id; }
    if(a.id) return '#'+a.id;
    if(ds.themeValue) return 'theme:'+ds.themeValue;
    if(ds.action) return '['+ds.action+']';
    if(a.tagName==='SUMMARY'){ const f=a.parentElement; return 'summary:'+(f.dataset.id||(f.querySelector('textarea')||{}).id||f.className); }
    if(a.hasAttribute('data-sheet-close')) return 'close';
    return a.tagName.toLowerCase()+(a.className&&typeof a.className==='string'?'.'+a.className.split(' ')[0]:''); })()`;
  const active=page=>page.evaluate(desc);
  const tabStops=async(page,n)=>{ const out=[]; for(let i=0;i<n;i++){ await page.keyboard.press('Tab'); const x=await active(page); if(!out.includes(x)) out.push(x); } return out; };
  const tabTo=async(page,sel,max)=>{ for(let i=0;i<(max||90);i++){ if(await page.evaluate(sel=>{ const a=document.activeElement; return !!(a&&a.matches&&a.matches(sel)); }, sel)) return true; await page.keyboard.press('Tab'); } return false; };
  const key=async(page,k,ms)=>{ await page.keyboard.press(k); await page.waitForTimeout(ms||250); };
  const toastNow=page=>page.evaluate(()=>{ const t=document.querySelector('.toast.is-on .toast-msg'); return t?t.textContent:''; });
  const drafts=page=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:')).sort());
  const cfg=async page=>(await L.waitIdle(page))['journal:settings'];
  const stateOf=(page,sel)=>page.evaluate(sel=>{ const f=document.querySelector(sel).closest('.st-fold'); const s=f.querySelector('.st-state'); return {open:f.open, text:s.textContent, on:s.classList.contains('is-on')}; }, sel);
  const openAll=page=>page.evaluate(()=>document.querySelectorAll('#settingsSheet details').forEach(x=>{ x.open=true; }));
  const smallTargets=page=>page.evaluate(()=>{
    const out=[], root='#settingsSheet'; for(const el of document.querySelectorAll(root+' button,'+root+' summary,'+root+' input:not([type=file]),'+root+' textarea')){
      if(!el.getClientRects().length) continue; const r=el.getBoundingClientRect(); let w=r.width, h=r.height;
      for(const p of ['::before','::after']){ const cs=getComputedStyle(el,p); if(cs.content&&cs.content!=='none'&&cs.position==='absolute'){ const ph=parseFloat(cs.height), pw=parseFloat(cs.width); if(ph>h) h=ph; if(pw>w) w=pw; } }
      if(h<43.5||w<43.5) out.push((el.id||el.dataset.action||el.dataset.themeValue||el.className||el.tagName)+' '+Math.round(w)+'x'+Math.round(h)); }
    return out; });
  const minFont=page=>page.evaluate(()=>{ let min=99, who=''; const w=document.createTreeWalker(document.querySelector('#settingsSheet'), NodeFilter.SHOW_TEXT);
    for(let n=w.nextNode(); n; n=w.nextNode()){ if(!n.textContent.trim()) continue; const el=n.parentElement; if(!el.getClientRects().length||el.closest('.visually-hidden')) continue;
      const f=parseFloat(getComputedStyle(el).fontSize); if(f<min){ min=f; who=el.className||el.tagName; } } return {min, who}; });
  const inputFonts=page=>page.evaluate(()=>[...document.querySelectorAll('#settingsSheet input:not([type=file]), #settingsSheet textarea')].filter(e=>e.getClientRects().length).map(e=>parseFloat(getComputedStyle(e).fontSize)).filter(f=>f<16));
  const overflow=page=>page.evaluate(()=>{ const b=document.querySelector('#settingsBody'); return (b.scrollWidth>b.clientWidth+1?['body']:[]).concat(document.documentElement.scrollWidth>innerWidth+1?['html']:[])
    .concat([...document.querySelectorAll('#settingsBody *')].filter(el=>el.getClientRects().length&&el.getBoundingClientRect().right>b.getBoundingClientRect().right+1).slice(0,5).map(el=>el.id||el.className)); });
  const contrasts=(page,sels)=>page.evaluate(sels=>{
    const rgb=s=>{ const m=String(s).match(/[\d.]+/g)||[]; return m.map(Number); };
    const lum=([r,g,b])=>{ const f=v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
    const bgOf=el=>{ for(let n=el; n; n=n.parentElement){ const c=rgb(getComputedStyle(n).backgroundColor); if(c.length>=3&&(c.length===3||c[3]>0.99)) return c; } return [255,255,255]; };
    const out={}; for(const s of sels){ const el=document.querySelector(s); if(!el||!el.getClientRects().length){ out[s]=null; continue; }
      const a=lum(rgb(getComputedStyle(el).color)), b=lum(bgOf(el)); out[s]=Math.round(((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05))*100)/100; } return out; }, sels);
  const S0=seed['journal:settings'];

  /* ---------- PC・キーボードだけ ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'settings-pc'});
    page.on('filechooser',()=>{});   // ファイル選択の横取りを先に有効にしておく（キーで押す直前に待ち受けを足すと、有効になる前に開いてしまうことがある）
    const idb0=await L.waitIdle(page);
    const A0=await page.evaluate(()=>window.__fumi.model.settings.anglePrompts.map(a=>a.id));   // 種の d1・d8・u1 と、起動時に足される既定の角度
    // 起動の時点で、ログインボタンは配線済み（設定をひらく前。同期の準備ができないこの環境では無効）
    const wired=await page.evaluate(()=>{ const b=document.querySelector('#syncLoginBtn'); return {on:typeof b.onclick==='function', disabled:b.disabled, text:b.textContent, detail:document.querySelector('#syncDetail').textContent, status:document.querySelector('#syncStatus').textContent, rendered:!!b.getClientRects().length}; });
    check(G,'同期：#syncLoginBtn は起動の時点で配線済み（閉じたシートの中にあり、描画はされない）。準備できない環境では無効＋理由', wired.on&&wired.disabled&&wired.text==='同期を準備できません'&&/読み込みに失敗/.test(wired.detail)&&wired.status==='未ログイン'&&!wired.rendered, wired);
    await tabTo(page,'#openSettingsRail'); await key(page,'Enter',500);
    const s0=await page.evaluate(()=>{ const sh=document.querySelector('#settingsSheet'), r=sh.getBoundingClientRect();
      return {open:sh.open, focusIn:sh.contains(document.activeElement), h2:[...sh.querySelectorAll('h2')].map(h=>h.textContent.trim()), h3:[...sh.querySelectorAll('h3')].map(h=>h.textContent.trim()), h4:[...sh.querySelectorAll('h4')].map(h=>h.firstChild.textContent.trim()),
        folds:sh.querySelectorAll('details.st-fold').length, opened:sh.querySelectorAll('details[open]').length, acc:sh.querySelectorAll('details.acc').length, primary:sh.querySelectorAll('.btn--primary').length,
        center:Math.abs((r.left+r.right)/2-innerWidth/2)<1&&Math.abs((r.top+r.bottom)/2-innerHeight/2)<1, w:r.width, remNote:document.querySelector('#remNote').textContent, resetNote:document.querySelector('#resetNote').textContent, resetBtn:document.querySelector('#resetData').textContent,
        sections:[...sh.querySelectorAll('.st-group[data-section]')].map(s=>s.dataset.section)}; });
    check(G,'構成：レールの「設定」を Enter → 中央の窓。見出し h2「設定」→ h3「日々・見た目と操作・AIへのお願い・記録を守る・あぶない操作」→ h4「読み解きの角度」。まとめて畳む段（details.acc）は無く、ひらく行は全部とじている', s0.open&&s0.focusIn&&s0.h2.join()==='設定'&&s0.h3.join()==='日々,見た目と操作,AIへのお願い,記録を守る,あぶない操作'&&s0.h4.join()==='読み解きの角度'&&s0.acc===0&&s0.opened===0&&s0.folds===6+A0.length&&s0.center&&s0.w===600&&s0.sections.join()==='daily,look,ai,keep,danger', s0);
    check(G,'文言：リマインドは「通知はまだ届きません」、消す操作は「日々の記録（呟き・振り返り）」だけで、届いた文・文箱・読み解き・絵日記・設定は残ると書いてある。紅の塗りのボタンは無い', /通知はまだ届きません/.test(s0.remNote)&&/届いた文・文箱・読み解き・絵日記・設定は残ります/.test(s0.resetNote)&&/日々の記録をすべて消す/.test(s0.resetBtn)&&s0.primary===0, {rem:s0.remNote, reset:s0.resetNote});
    const stops=await tabStops(page, 60);
    const need=['close','#remToggle','#remTime','theme:auto','theme:light','theme:dark','#singleKeyToggle'].concat(['Draft','Week','Month','Custom','Enikki','Shitae'].map(k=>'summary:setPrompt'+k), A0.map(id=>'summary:'+id), ['#addAngle','#resetPrompts','summary:st-more','#backupBtn','#restoreBtn','#exFrom','#exTo','#exportBtn','#resetData']);
    const fi=await focusInfo(page);
    check(G,'Tab だけで設定の全操作に届く（'+need.length+' か所。無効のログインボタンには止まらない）。フォーカスは窓の外へ出ない', need.every(x=>stops.includes(x))&&!stops.includes('#syncLoginBtn')&&fi.inOpenDialog&&!stops.some(x=>/^nav:|openSettings/.test(x)), {missing:need.filter(x=>!stops.includes(x)), extra:stops.filter(x=>!need.includes(x))});

    // リマインド：Space で切り替え。時刻の行が隠れ、すぐ保存。お知らせは出ない
    await tabTo(page,'#remToggle'); await key(page,'Space');
    const r1=await page.evaluate(()=>({checked:document.querySelector('#remToggle').getAttribute('aria-checked'), rowHidden:document.querySelector('#remTimeRow').hidden, label:document.querySelector('#remToggle').getAttribute('aria-labelledby')}));
    const c1=await cfg(page), t1=await toastNow(page);
    await key(page,'Enter');
    await page.evaluate(()=>{ const el=document.querySelector('#remTime'); el.value='06:45'; el.dispatchEvent(new Event('change',{bubbles:true})); });
    const c2=await cfg(page), t2=await toastNow(page);
    check(G,'リマインド：Space で切（時刻の行は隠れる）→ Enter で入 → 時刻を変える。そのたびに rem / remTime を保存し、お知らせは出さない', r1.checked==='false'&&r1.rowHidden&&c1.rem===false&&t1===''&&c2.rem===true&&c2.remTime==='06:45'&&t2===''&&c2.promptWeek===S0.promptWeek&&sameVal(c2.anglePrompts.slice(0,3), S0.anglePrompts), {r1,t1,t2,rem:c2.rem,remTime:c2.remTime});

    // 見た目：Enter で切り替え（保存は fumi:theme。journal:settings には書かない）
    await tabTo(page,'[data-theme-value="dark"]'); await key(page,'Enter');
    const th=await page.evaluate(()=>({attr:document.documentElement.dataset.theme, ls:localStorage.getItem('fumi:theme'), pressed:document.querySelector('[data-theme-value="dark"]').getAttribute('aria-pressed')}));
    await page.locator('[data-theme-value="auto"]').focus(); await key(page,'Space');
    const th2=await page.evaluate(()=>({attr:document.documentElement.dataset.theme||'', ls:localStorage.getItem('fumi:theme')}));
    check(G,'見た目：Enter / Space で切り替わる（fumi:theme。journal:settings は変わらない）', th.attr==='dark'&&th.ls==='dark'&&th.pressed==='true'&&th2.attr===''&&th2.ls===null&&sameVal(await cfg(page), c2), {th,th2});

    // お願いの文：行を Enter でひらく → 書く（控え）→ 欄を離れると保存。お知らせは出ず、欄の下に「保存しました」
    await tabTo(page,'#promptList details:nth-of-type(2) > summary'); await key(page,'Enter'); await key(page,'Tab');
    const p0=await active(page);
    await page.keyboard.press('Control+a'); await page.keyboard.type('キーボードで書き換えた今週のお願い');
    const dr1=await drafts(page), cMid=await cfg(page);
    await key(page,'Tab');
    const c3=await cfg(page), dr2=await drafts(page), t3=await toastNow(page), st3=await stateOf(page,'#setPromptWeek');
    check(G,'お願いの文：行を Enter でひらき、書いている間は控え（prompt:promptWeek）だけ。欄を離れると保存して控えを消す。お知らせは出さず、欄の下に「保存しました」', p0==='#setPromptWeek'&&dr1.includes('fumi:draft:prompt:promptWeek')&&cMid.promptWeek===S0.promptWeek&&c3.promptWeek==='キーボードで書き換えた今週のお願い'&&!dr2.some(k=>/prompt:/.test(k))&&t3===''&&st3.text==='保存しました'&&st3.on, {p0,dr1,dr2,t3,st3});
    // 空にして離れる → 既定の文に戻る（欄にも出る）
    const def=await page.evaluate(()=>window.__fumi.ai.DEFAULT_PROMPTS.week);
    await page.locator('#setPromptWeek').focus(); await page.keyboard.press('Control+a'); await page.keyboard.press('Delete'); await page.keyboard.type('   '); await key(page,'Tab');
    const c4=await cfg(page), v4=await page.locator('#setPromptWeek').inputValue(), st4=await stateOf(page,'#setPromptWeek');
    check(G,'お願いの文：空にして離れると、はじめの文に戻る（保存される値も欄も）。そのことを欄の下に書く', c4.promptWeek===def&&v4===def&&/はじめの文に戻しました/.test(st4.text), st4);

    // 同期の受信の描き直し：書いている途中の欄は上書きしない。ほかの欄は新しい値になる
    await page.locator('#setPromptWeek').focus(); await page.keyboard.press('Control+a'); await page.keyboard.type('書いている途中');
    await page.evaluate(async()=>{ const f=window.__fumi; await f.Store.set('journal:settings', {...f.model.settings, promptWeek:'ほかの端末の今週', promptMonth:'ほかの端末の今月', remTime:'05:05'}); await f.settingsUi.syncRefreshUI(); });
    await page.waitForTimeout(150);
    const rf=await page.evaluate(()=>({week:document.querySelector('#setPromptWeek').value, month:document.querySelector('#setPromptMonth').value, rem:document.querySelector('#remTime').value, focus:document.activeElement.id, open:document.querySelector('#setPromptWeek').closest('details').open}));
    await key(page,'Tab');
    const c5=await cfg(page);
    check(G,'同期の受信：書いている途中の欄はそのまま（フォーカスも、ひらいた行も）。ほかの欄は受信した値になる。離れると、書いた文が保存される', rf.week==='書いている途中'&&rf.month==='ほかの端末の今月'&&rf.rem==='05:05'&&rf.focus==='setPromptWeek'&&rf.open&&c5.promptWeek==='書いている途中'&&c5.promptMonth==='ほかの端末の今月', rf);

    // 角度を足す：Enter → 名前の欄へ。Enter でお願いの欄へ。離れると保存
    const nA=c5.anglePrompts.length;
    await tabTo(page,'#addAngle'); await key(page,'Enter',350);
    const a1=await active(page);
    const newId=await page.evaluate(()=>document.activeElement.closest('.angle-item').dataset.id);
    await page.keyboard.type('ことばの癖'); await key(page,'Enter');
    const a2=await active(page);
    await page.keyboard.type('よく使うことばを 3 つ挙げてください。');
    const dr3=await drafts(page);
    await key(page,'Tab');
    const c6=await cfg(page), added=c6.anglePrompts[c6.anglePrompts.length-1];
    const ttl=await page.evaluate(id=>({title:document.querySelector('.angle-item[data-id="'+id+'"] .a-title').textContent, count:document.querySelector('#angleCount').textContent}), newId);
    check(G,'角度を足す（キーボード）：Enter で名前の欄へ → Enter でお願いの欄へ → 離れると保存（{id,name,text} が末尾に 1 件）。行の題と件数が変わり、控えは残らない。お知らせは出ない', a1==='angle-name@'+newId&&a2==='angle-text@'+newId&&dr3.includes('fumi:draft:angle:'+newId+':text')&&c6.anglePrompts.length===nA+1&&added.id===newId&&/^u\d+$/.test(newId)&&added.name==='ことばの癖'&&added.text==='よく使うことばを 3 つ挙げてください。'&&Object.keys(added).sort().join()==='id,name,text'&&ttl.title==='ことばの癖'&&ttl.count===(nA+1)+' 件'&&!(await drafts(page)).some(k=>/angle:/.test(k))&&(await toastNow(page))==='', {a1,a2,added,ttl});
    // 名前を空にすると、前の名前のまま
    await page.locator(`.angle-item[data-id="${newId}"] [data-angle="name"]`).fill(''); await key(page,'Tab');
    const c6b=await cfg(page);
    check(G,'角度の名前を空にして離れると、前の名前に戻る', c6b.anglePrompts.find(a=>a.id===newId).name==='ことばの癖'&&(await page.locator(`.angle-item[data-id="${newId}"] [data-angle="name"]`).inputValue())==='ことばの癖');
    // 角度を消す → もとに戻す：同じ位置・同じ値。フォーカスは落ちない
    const before=raw(await L.waitIdle(page));
    await tabTo(page,`.angle-item[data-id="d8"] > summary`); await key(page,'Enter'); await tabTo(page,`.angle-item[data-id="d8"] [data-action="st-angle-del"]`); await key(page,'Enter',350);
    const c7=await cfg(page), t7=await toastNow(page), f7=await active(page), lost7=await page.evaluate(()=>window.__fumi.kit.focusLost());
    await page.locator('.toast.is-on .toast-action').focus(); await key(page,'Enter',350);
    const after=raw(await L.waitIdle(page));
    check(G,'角度を消す → もとに戻す：一覧から消え、戻すと IndexedDB は消す前と完全に一致。消したあとフォーカスは次の角度の行へ', !c7.anglePrompts.some(a=>a.id==='d8')&&c7.angleSeeded.includes('d8')&&t7==='角度を消しました'&&f7==='summary:u1'&&!lost7&&after===before, {t7,f7});
    await page.evaluate(()=>window.__fumi.kit.dismissToast());

    // プロンプトを既定に戻す：確認に、自分で足した角度も置き換わると書いてある。やめる → 変わらない。戻す → もとに戻す
    await tabTo(page,'#resetPrompts'); await key(page,'Enter',350);
    const dlg=await page.evaluate(()=>{ const g=document.querySelector('dialog.dialog[open]'); return g?{title:g.querySelector('.dialog-title').textContent, body:g.querySelector('.dialog-body').textContent, note:g.querySelector('.dialog-note').textContent, btns:[...g.querySelectorAll('.dialog-actions button')].map(b=>b.textContent.trim()), focus:document.activeElement.textContent.trim()}:null; });
    await key(page,'Enter',400);   // 初期フォーカスは「やめる」
    const cancel=raw(await L.waitIdle(page))===before;
    await d.resetPrompts();
    const c8=await cfg(page), t8=await toastNow(page);
    const defs=await page.evaluate(()=>({p:window.__fumi.ai.DEFAULT_PROMPTS, a:window.__fumi.ai.DEFAULT_ANGLES}));
    const fields=await page.evaluate(()=>({week:document.querySelector('#setPromptWeek').value, n:document.querySelectorAll('#angleList .angle-item').length}));
    await d.undo(); await page.waitForTimeout(200);
    const undone=raw(await L.waitIdle(page))===before;
    const fields2=await page.evaluate(()=>({week:document.querySelector('#setPromptWeek').value, n:document.querySelectorAll('#angleList .angle-item').length}));
    check(G,'プロンプトを既定に戻す：確認の文に「自分で足した角度 2 件も、一覧から無くなります」と「もとに戻す」で取り消せること。初期フォーカスの「やめる」で何も変わらない', !!dlg&&/自分で足した角度 2 件も、一覧から無くなります/.test(dlg.body)&&/角度の一覧/.test(dlg.body)&&/もとに戻す/.test(dlg.note)&&dlg.btns.join()==='既定に戻す,やめる'&&dlg.focus==='やめる'&&cancel, dlg);
    check(G,'既定に戻す → お願い 6 つと角度の一覧が既定に（自作の角度も消える＝現行どおり）。欄も既定の文に。「もとに戻す」で IndexedDB は戻す前と完全に一致し、欄も戻る', c8.promptWeek===defs.p.week&&c8.promptMonth===defs.p.month&&sameVal(c8.anglePrompts, defs.a)&&!c8.anglePrompts.some(a=>a.id===newId)&&t8==='プロンプトを既定に戻しました'&&fields.week===defs.p.week&&fields.n===defs.a.length&&undone&&fields2.week==='書いている途中'&&fields2.n===nA+1, {t8,fields,fields2});
    await page.evaluate(()=>window.__fumi.kit.dismissToast());

    // 記録を守る：バックアップを保存（最後に保存した日が出る）／Markdown／復元をやめる。どれも記録は変わらない
    const last0=await page.evaluate(()=>({text:document.querySelector('#lastBackup').textContent, ls:localStorage.getItem('fumi:lastBackupAt')}));
    await tabTo(page,'#backupBtn');
    const [dl]=await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
    const bk=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
    await page.waitForTimeout(200);
    const last1=await page.evaluate(()=>({text:document.querySelector('#lastBackup').textContent, ls:localStorage.getItem('fumi:lastBackupAt')}));
    const idbNow=await L.waitIdle(page);
    check(G,'バックアップを保存（Enter）：{app,schemaVersion,exportedAt,data} のファイル。「最後に保存した日」が出る（fumi:lastBackupAt。端末の中だけ）。記録は変わらない', last0.ls===null&&/まだ保存していません/.test(last0.text)&&bk.app==='shiori'&&bk.schemaVersion===1&&sameVal(bk.data, idbNow)&&!!last1.ls&&/最後に保存した日：12月12日/.test(last1.text)&&raw(idbNow)===before&&/^fumi_backup_.*\.json$/.test(dl.suggestedFilename()), {last0,last1,name:dl.suggestedFilename()});
    await page.evaluate(()=>window.__fumi.kit.dismissToast());
    await tabTo(page,'#exportBtn');
    const lim=await page.evaluate(()=>({from:document.querySelector('#exFrom').value, to:document.querySelector('#exTo').value, max:document.querySelector('#exTo').max, maxF:document.querySelector('#exFrom').max}));
    const [dl2]=await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
    const md=fs.readFileSync(await dl2.path(),'utf8');
    check(G,'読みものとして書き出す（Enter）：はじめは「きょうまでの 30 日」、上限はきょう。Markdown のファイルが出て、記録は変わらない', lim.from===D(-29)&&lim.to===L.TODAY&&lim.max===L.TODAY&&lim.maxF===L.TODAY&&/\.md$/.test(dl2.suggestedFilename())&&md.length>100&&raw(await L.waitIdle(page))===before, lim);
    await page.evaluate(()=>window.__fumi.kit.dismissToast());
    await tabTo(page,'#restoreBtn');
    const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Enter')]);
    await fc.setFiles(L.jsonFile('b.json', bk));
    await page.waitForSelector('dialog.dialog[open]');
    const rd=await page.evaluate(()=>{ const g=document.querySelector('dialog.dialog[open]'); return {body:g.querySelector('.dialog-body').textContent, btns:[...g.querySelectorAll('.dialog-actions button')].map(b=>b.textContent.trim())}; });
    await key(page,'Escape',400);
    const days=Object.keys(idb0).filter(k=>k.startsWith('journal:day:')).length;
    check(G,'バックアップから復元（Enter → ファイル）：確認に日数と「マージ／上書き」。Esc でやめると何も変わらず、設定はひらいたまま', rd.body.includes(days+' 日分')&&rd.btns.join()==='マージして取り込む（おすすめ）,全部を上書きする,やめる'&&raw(await L.waitIdle(page))===before&&(await page.evaluate(()=>document.querySelector('#settingsSheet').open)), rd);

    // あぶない操作：確認（件数・最後のバックアップ・先に保存）→ 消えるのは journal:day:* だけ
    await tabTo(page,'#resetData'); await key(page,'Enter',350);
    const dd=await page.evaluate(()=>{ const g=document.querySelector('dialog.dialog[open]'); return {body:g.querySelector('.dialog-body').textContent, note:g.querySelector('.dialog-note').textContent, btns:[...g.querySelectorAll('.dialog-actions button')].map(b=>b.textContent.trim()), focus:document.activeElement.textContent.trim()}; });
    await page.locator('dialog.dialog .dialog-actions button[data-i="1"]').focus(); await key(page,'Enter',900);
    const idb9=await L.waitIdle(page);
    const rest=o=>Object.fromEntries(Object.entries(o).filter(([k])=>!k.startsWith('journal:day:')));
    const ui9=await page.evaluate(()=>({sheet:!!document.querySelector('dialog[open]'), toast:(document.querySelector('.toast.is-on .toast-msg')||{}).textContent, rows:document.querySelectorAll('#murmurFeed .murmur').length, lost:window.__fumi.kit.focusLost()}));
    check(G,'日々の記録をすべて消す：確認に「'+days+' 日分」・残るもの・最後にバックアップを保存した日・「先にバックアップを保存する」。初期フォーカスは「やめる」', dd.body.includes(days+' 日分の呟きと振り返りが消えます')&&/届いた文・文箱・読み解き・絵日記・設定は残ります/.test(dd.body)&&/最後にバックアップを保存したのは 12月12日/.test(dd.note)&&dd.btns.join()==='先にバックアップを保存する,'+days+' 日分をすべて消す,やめる'&&dd.focus==='やめる', dd);
    check(G,'消す：journal:day:* が全部（'+days+' 件）消え、ほかのキー（届いた文・文箱・読み解き・絵日記・設定）は 1 文字も変わらない。設定は閉じ、呟きの一覧は空になる', Object.keys(idb9).filter(k=>k.startsWith('journal:day:')).length===0&&raw(rest(idb9))===raw(rest(JSON.parse(before)))&&!ui9.sheet&&ui9.toast==='日々の記録を消しました'&&ui9.rows===0, ui9);
    await ctx.close();
  }

  /* ---------- 同期の受信と書きかけ・角度の取り違え・確認の二重・狭くて低い表示（修正の段） ---------- */
  {
    // ほかの端末の変更を受信した体で、保存庫を直接書き換えて読み直す
    const push=(page,src)=>page.evaluate(async(src)=>{ const db=await new Promise(r=>{ const q=indexedDB.open('shiori'); q.onsuccess=()=>r(q.result); });
      const cur=await new Promise(r=>{ const q=db.transaction('kv').objectStore('kv').get('journal:settings'); q.onsuccess=()=>r(q.result); });
      (new Function('cur',src))(cur);
      await new Promise(r=>{ const tx=db.transaction('kv','readwrite'); tx.objectStore('kv').put(cur,'journal:settings'); tx.oncomplete=r; }); db.close();
      await window.__fumi.settingsUi.syncHandlers.refresh(); }, src);
    {
      const {ctx,page,d}=await open(browser, base, {view:'pc', label:'settings-sync-draft'});
      await d.openSettings(); await d.openSettingsFold('#setPromptWeek');
      await page.locator('#setPromptWeek').focus(); await page.keyboard.press('Control+End'); await page.keyboard.type(' 書きかけの追記');
      await push(page,'cur.promptWeek="別の端末で変えた今週";'); await page.waitForTimeout(200);
      await page.reload(); await d.waitReady();
      const a1=(await cfg(page)).promptWeek;
      await d.openSettings(); await page.waitForTimeout(500);
      const a2=(await cfg(page)).promptWeek;
      const ui=await page.evaluate(()=>({v:document.querySelector('#setPromptWeek').value, state:document.querySelector('#setPromptWeek').closest('details').querySelector('.st-state').textContent, open:document.querySelector('#setPromptWeek').closest('details').open, drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:'))}));
      check(G,'古い書きかけ＋同期で届いた新しい値：設定をひらいても、届いた値を上書きしない（書きかけは欄に戻すだけ。控えは残る）', a1==='別の端末で変えた今週'&&a2==='別の端末で変えた今週'&&/書きかけの追記$/.test(ui.v)&&ui.open&&/^書きかけを戻しました/.test(ui.state)&&ui.drafts.join()==='fumi:draft:prompt:promptWeek', {a1,a2,ui});
      // 受信の描き直しは、戻した書きかけを映している欄を上書きしない
      await push(page,'cur.promptWeek="さらに別の値";'); await page.waitForTimeout(200);
      const v3=await page.locator('#setPromptWeek').inputValue();
      check(G,'戻した書きかけを映している欄は、次の受信でも上書きしない', /書きかけの追記$/.test(v3), v3.slice(-20));
      // 触れていない欄：フォーカスの間に届いた値は、離れたときに欄へ映る（古い文で保存しない）
      await d.openSettingsFold('#setPromptMonth'); await page.locator('#setPromptMonth').focus();
      await push(page,'cur.promptMonth="別の端末で変えた今月";'); await page.waitForTimeout(200);
      await page.keyboard.press('Tab'); await page.waitForTimeout(300);
      const m=(await cfg(page)).promptMonth, mv=await page.locator('#setPromptMonth').inputValue();
      check(G,'打っていない欄にフォーカスがある間の受信：離れても古い文で保存せず、欄は届いた値になる', m==='別の端末で変えた今月'&&mv==='別の端末で変えた今月', {m,mv});
      await ctx.close();
    }
    // 同じ id の角度が 2 つ：書いた行（2 つ目）に入る。「角度を足す」の連打は 1 回
    {
      const dup=JSON.parse(JSON.stringify(seed));
      dup['journal:settings'].anglePrompts=[{id:'d1',name:'一つ目',text:'一つ目の文'},{id:'d1',name:'二つ目',text:'dup'},{id:'d2',name:'三つ目',text:'x'}];
      const {ctx,page,d}=await open(browser, base, {view:'pc', label:'settings-dup-angle', seed:dup});
      await d.openSettings();
      const second=page.locator('#angleList .angle-item').nth(1);
      await second.locator('summary').click(); await second.locator('[data-angle="text"]').fill('二つ目の d1 だけ変える'); await page.locator('#settingsTitle').click(); await page.waitForTimeout(300);
      const a=(await cfg(page)).anglePrompts;
      check(G,'同じ id の角度が 2 つあっても、書いた行（2 つ目）に保存される（先頭の同 id は変わらない）', a[0].text==='一つ目の文'&&a[1].text==='二つ目の d1 だけ変える'&&a[2].text==='x', a.map(x=>x.text.slice(0,20)));
      await page.evaluate(()=>{ const b=document.querySelector('#addAngle'); b.click(); b.click(); b.click(); }); await page.waitForTimeout(400);
      const b=(await cfg(page)).anglePrompts;
      check(G,'「角度を足す」を同じ瞬間に 3 回：足されるのは 1 件（id が重ならない）', b.length===a.length+1&&b.filter(x=>/^u/.test(x.id)).length===1, b.map(x=>x.id));
      await ctx.close();
    }
    // 角度を書いている最中の受信：離れたあと一覧が最新になる／相手が消した角度は知らせる
    {
      const {ctx,page,d}=await open(browser, base, {view:'pc', label:'settings-angle-sync'});
      await d.openSettings();
      const ids=(await cfg(page)).anglePrompts.map(a=>a.id);
      await page.evaluate(()=>{ const a=[...document.querySelectorAll('#angleList .angle-item')]; a[0].open=true; a[1].open=true; });
      const t=page.locator('#angleList .angle-item').nth(0).locator('[data-angle="text"]'); await t.focus(); await page.keyboard.type('角度の書きかけ');
      await push(page,'cur.anglePrompts[1].name="相手が改名";'); await page.waitForTimeout(200);
      const f1=await page.evaluate(()=>document.activeElement.dataset.angle);
      await page.locator('#settingsTitle').click(); await page.waitForTimeout(400);
      const s1=await cfg(page);
      const t1=await page.evaluate(()=>[...document.querySelectorAll('#angleList .a-title')].slice(0,2).map(e=>e.textContent));
      check(G,'角度を書いている間の受信：入力は保たれ（フォーカスも）、離れると自分の文も相手の改名も保存に残り、一覧の題も最新になる', f1==='text'&&/角度の書きかけ$/.test(s1.anglePrompts[0].text)&&s1.anglePrompts[1].name==='相手が改名'&&t1[1]==='相手が改名', {f1,t1});
      await page.locator('#angleList .angle-item').nth(0).locator('[data-angle="text"]').focus(); await page.keyboard.type('消えた角度へ');
      await push(page,'cur.anglePrompts.shift();'); await page.waitForTimeout(200);
      await page.locator('#settingsTitle').click(); await page.waitForTimeout(400);
      const s2=await cfg(page);
      const u=await page.evaluate(()=>({rows:document.querySelectorAll('#angleList .angle-item').length, toast:(document.querySelector('.toast.is-on .toast-msg')||{}).textContent||'', drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:')), count:document.querySelector('#angleCount').textContent}));
      check(G,'相手が消した角度に書いて離れる：角度は復活せず、「ほかの端末で消されています」と知らせ、一覧は設定と同じ件数になり、控えは残らない', !s2.anglePrompts.some(a=>a.id===ids[0])&&u.rows===s2.anglePrompts.length&&/ほかの端末で消されています/.test(u.toast)&&u.drafts.length===0&&u.count===s2.anglePrompts.length+' 件', u);
      await ctx.close();
    }
    // 確認の窓は 1 枚だけ（同じ瞬間に 2 回押しても重ならない）
    {
      const {ctx,page,d}=await open(browser, base, {view:'phone', label:'settings-confirm-once'});
      const idb0=raw(await L.waitIdle(page));
      await d.openSettings(); await d.settingsScrollTo('#resetData');
      await page.evaluate(()=>{ const b=document.querySelector('#resetData'); b.click(); b.click(); }); await page.waitForSelector('dialog.dialog[open]'); await page.waitForTimeout(400);
      const n1=await page.locator('dialog.dialog[open]').count();
      await page.locator('dialog.dialog [data-cancel]').click(); await page.waitForTimeout(400);
      const n2=await page.locator('dialog.dialog').count();
      await page.evaluate(()=>{ const b=document.querySelector('#resetPrompts'); b.click(); b.click(); }); await page.waitForSelector('dialog.dialog[open]'); await page.waitForTimeout(400);
      const n3=await page.locator('dialog.dialog[open]').count();
      await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      // 閉じたあとは、また開ける
      await page.locator('#resetData').click(); await page.waitForSelector('dialog.dialog[open]'); const n4=await page.locator('dialog.dialog[open]').count();
      await page.locator('dialog.dialog [data-cancel]').click(); await page.waitForTimeout(400);
      check(G,'確認の窓は 1 枚だけ：「すべて消す」「既定に戻す」を同じ瞬間に 2 回押しても重ならない。やめれば記録は変わらず、閉じたあとはまた開ける', n1===1&&n2===0&&n3===1&&n4===1&&raw(await L.waitIdle(page))===idb0, {n1,n2,n3,n4});
      await ctx.close();
    }
    // 幅が狭く背も低い表示（390 幅の 200% 相当＝195×422）：ボタン・題が 1 字ずつ縦に折れない
    {
      const ctx=await L.newContext(browser,{view:'phone', dsf:2});
      const page=await ctx.newPage(); L.collectErrors(page,'settings-narrow-low',errors);
      await page.setViewportSize({width:195,height:422});
      await L.seedPage(page, base, seed); await page.goto(base+'/index.html');
      const d=createDriver(page); await d.waitReady();
      await d.openSettings();
      const row=await page.evaluate(()=>{ const l=document.querySelector('label[for="remTime"]'), t=document.querySelector('#remTime'); const lr=l.getBoundingClientRect(), tr=t.getBoundingClientRect(); return {labelW:Math.round(lr.width), labelH:Math.round(lr.height), lh:parseFloat(getComputedStyle(l).lineHeight), below:tr.top>=lr.bottom-1, over:document.querySelector('#settingsBody').scrollWidth>document.querySelector('#settingsBody').clientWidth+1}; });
      await d.settingsScrollTo('#resetData'); await page.locator('#resetData').click(); await page.waitForSelector('dialog.dialog[open]'); await page.waitForTimeout(300);
      const dl=await page.evaluate(()=>{ const bs=[...document.querySelectorAll('dialog.dialog[open] .dialog-actions .btn')].map(b=>{ const r=b.getBoundingClientRect(); return {w:Math.round(r.width), h:Math.round(r.height), t:Math.round(r.top)}; }); const dw=document.querySelector('dialog.dialog[open] .dialog-actions').getBoundingClientRect().width; return {bs, dw:Math.round(dw)}; });
      await page.locator('dialog.dialog [data-cancel]').click(); await page.waitForTimeout(300);
      check(G,'195×422（狭くて低い）：「リマインド時刻」の題は 1 字ずつ縦に折れず（時刻欄は次の行へ）、確認の窓のボタンは縦に 1 つずつ・幅いっぱい', row.labelH<=row.lh*2+2&&row.labelW>=80&&row.below&&!row.over&&dl.bs.length===3&&dl.bs.every(b=>Math.abs(b.w-dl.dw)<=1)&&new Set(dl.bs.map(b=>b.t)).size===3, {row, dl});
      await ctx.close();
    }
  }
  /* ---------- 書きかけの復旧・雲からの入口・Esc ---------- */
  {
    const {ctx,page,d}=await open(browser, base, {view:'pc', label:'settings-draft'});
    const idb0=raw(await L.waitIdle(page));
    await d.openSettings();
    await page.locator('#promptList details:nth-of-type(3) > summary').click();
    await page.locator('#setPromptMonth').fill('書きかけの今月のお願い（保存の前に読み直す）');
    const dr=await drafts(page), same=raw(await L.waitIdle(page))===idb0;
    await page.reload(); await d.waitReady();
    const same2=raw(await L.waitIdle(page))===idb0;
    await d.openSettings(); await page.waitForTimeout(300);
    const c=await cfg(page);
    const ui=await page.evaluate(()=>({month:document.querySelector('#setPromptMonth').value, open:document.querySelector('#setPromptMonth').closest('details').open, state:document.querySelector('#setPromptMonth').closest('details').querySelector('.st-state').textContent, drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:'))}));
const same3=raw(await L.waitIdle(page))===idb0;
    check(G,'書きかけ（お願いの文）：欄を離れる前に読み直しても控え（prompt:promptMonth）に残り、起動でも、設定をひらいただけでも書き込まない。欄に戻して行をひらき「書きかけを戻しました。…」（控えは残る）', dr.join()==='fumi:draft:prompt:promptMonth'&&same&&same2&&same3&&c.promptMonth!=='書きかけの今月のお願い（保存の前に読み直す）'&&ui.month==='書きかけの今月のお願い（保存の前に読み直す）'&&ui.open&&/^書きかけを戻しました/.test(ui.state)&&ui.drafts.join()==='fumi:draft:prompt:promptMonth', {dr,ui});
    // 戻した欄に触れて（打たずに）離れる → 保存される
    await page.waitForTimeout(4200);
    const stay=await page.evaluate(()=>document.querySelector('#setPromptMonth').closest('details').querySelector('.st-state').textContent);
    await page.locator('#setPromptMonth').focus(); await page.keyboard.press('Tab'); await page.waitForTimeout(300);
    const c2=await cfg(page);
    const ui2=await page.evaluate(()=>({state:document.querySelector('#setPromptMonth').closest('details').querySelector('.st-state').textContent, drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:'))}));
    check(G,'戻した書きかけ：合図は出たまま（4 秒で消えない）→ 欄に入って離れると保存され「保存しました」、控えは消える', /^書きかけを戻しました/.test(stay)&&c2.promptMonth==='書きかけの今月のお願い（保存の前に読み直す）'&&ui2.state==='保存しました'&&ui2.drafts.length===0, {stay,ui2});
    const idb1=raw(await L.waitIdle(page));
    await page.locator('.angle-item[data-id="d1"] > summary').click();
    await page.locator('.angle-item[data-id="d1"] [data-angle="text"]').focus(); await page.keyboard.press('Control+a'); await page.keyboard.type('書きかけの角度の文');
    const drA=await drafts(page);
    await page.reload(); await d.waitReady();
    const sameA=raw(await L.waitIdle(page))===idb1;
    await d.openSettings(); await page.waitForTimeout(300);
    const cA=await cfg(page);
    const uiA=await page.evaluate(()=>({angle:document.querySelector('.angle-item[data-id="d1"] [data-angle="text"]').value, aopen:document.querySelector('.angle-item[data-id="d1"]').open, state:document.querySelector('.angle-item[data-id="d1"] .st-state').textContent, drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:'))}));
const sameB=raw(await L.waitIdle(page))===idb1;
    await page.locator('.angle-item[data-id="d1"] [data-angle="text"]').focus(); await page.keyboard.press('Tab'); await page.waitForTimeout(300);
    const cB=await cfg(page);
    const uiB=await page.evaluate(()=>({state:document.querySelector('.angle-item[data-id="d1"] .st-state').textContent, drafts:Object.keys(localStorage).filter(k=>k.startsWith('fumi:draft:'))}));
    check(G,'書きかけ（角度）：同じく控え（angle:d1:text）に残り、設定をひらいただけでは書き込まない（欄に戻す）→ 欄に入って離れると保存', drA.join()==='fumi:draft:angle:d1:text'&&sameA&&sameB&&uiA.angle==='書きかけの角度の文'&&uiA.aopen&&/^書きかけを戻しました/.test(uiA.state)&&uiA.drafts.join()==='fumi:draft:angle:d1:text'&&cB.anglePrompts.find(a=>a.id==='d1').text==='書きかけの角度の文'&&uiB.state==='保存しました'&&uiB.drafts.length===0, {drA,uiA,uiB});
    // Esc で閉じる → フォーカスは開いたボタンへ。入力したまま閉じても保存される
    await page.locator('#setPromptDraft').evaluate(el=>{ el.closest('details').open=true; }); await page.locator('#setPromptDraft').fill('Esc の前の下書きのお願い');
    await key(page,'Escape',600);
    const back=await page.evaluate(()=>({open:!!document.querySelector('dialog[open]'), id:document.activeElement.id}));
    check(G,'Esc で閉じる：入力したままでも保存され、フォーカスは「設定」のボタンへ戻る', !back.open&&back.id==='openSettingsRail'&&(await cfg(page)).promptDraft==='Esc の前の下書きのお願い'&&(await drafts(page)).length===0, back);
    // 雲のボタン（同期の異常の知らせ）からひらくと、「記録を守る」まで送られる
    await page.evaluate(()=>{ const b=document.querySelector('#syncBadge'); b.hidden=false; b.click(); });
    await page.waitForSelector('#settingsSheet[open]'); await page.waitForTimeout(450);
    const go=await page.evaluate(()=>{ const h=document.querySelector('#stKeep'), b=document.querySelector('#settingsBody'), r=h.getBoundingClientRect(), br=b.getBoundingClientRect(); return {focus:document.activeElement.id, top:Math.round(r.top-br.top), seen:r.top>=br.top&&r.bottom<=br.bottom, sync:document.querySelector('#syncLoginBtn').getBoundingClientRect().bottom<=br.bottom}; });
    check(G,'雲のボタンからひらくと「記録を守る」の見出しへ送り、フォーカスを置く（同期の欄が見えている）', go.focus==='stKeep'&&go.seen&&go.top<40&&go.sync, go);
    await ctx.close();
  }

  /* ---------- 幅ごと：スマホは全画面・320px・横向き。44px・12px・はみ出し ---------- */
  for(const view of ['phone','small','land','tablet']){
    const ctx=await L.newContext(browser,{view, dsf:1});
    const page=await ctx.newPage(); L.collectErrors(page,'settings-'+view,errors);
    await L.seedPage(page, base, {...seed, 'journal:settings':{...S0, anglePrompts:S0.anglePrompts.concat([{id:'u2', name:'とても長い名前の角度：https://example.com/a-very-long-url-without-any-break-opportunities-0123456789', text:'長い英数字 '+'x'.repeat(120)}])}});
    await page.goto(base+'/index.html');
    const d=createDriver(page); await d.waitReady();
    await d.openSettings();
    const g=await page.evaluate(()=>{ const sh=document.querySelector('#settingsSheet'), r=sh.getBoundingClientRect(), c=sh.querySelector('[data-sheet-close]').getBoundingClientRect(); return {x:r.left, y:r.top, w:r.width, h:r.height, vw:innerWidth, vh:innerHeight, close:c.right<=innerWidth&&c.top>=0&&c.width>=44, grip:!!(sh.querySelector('.sheet-grip')||{getClientRects:()=>[]}).getClientRects().length}; });
    if(view==='phone'||view==='small') check(G,view+'：全画面（'+g.vw+'×'+g.vh+'）で、右上に「とじる」', g.x===0&&g.y===0&&g.w===g.vw&&g.h===g.vh&&g.close, g);
    else check(G,view+'：中央の窓（画面に収まる）で、右上に「とじる」', g.w<g.vw&&g.h<=g.vh&&g.x>0&&g.y>=0&&g.close, g);
    await openAll(page); await page.waitForTimeout(150);
    const small=await smallTargets(page), mf=await minFont(page), inf=await inputFonts(page), of=await overflow(page);
    check(G,view+'：行を全部ひらいても、44px 未満の操作対象 0・12px 未満の文字 0・16px 未満の入力欄 0・横へのはみ出し 0', small.length===0&&mf.min>=12&&inf.length===0&&of.length===0, {small:small.slice(0,6), mf, inf, of});
    await ctx.close();
  }

  /* ---------- コントラスト（明・暗） ---------- */
  for(const scheme of ['light','dark']){
    const ctx=await L.newContext(browser,{view:'phone', dsf:1, colorScheme:scheme});
    const page=await ctx.newPage(); L.collectErrors(page,'settings-contrast-'+scheme,errors);
    await L.seedPage(page, base, seed);
    await page.goto(base+'/index.html');
    const d=createDriver(page); await d.waitReady();
    await d.openSettings(); await openAll(page);
    await page.evaluate(()=>{ const s=document.querySelector('#settingsSheet .st-state'); s.textContent='保存しました'; s.classList.add('is-on'); });
    await page.waitForTimeout(300);
    const c=await contrasts(page,['#settingsTitle','.st-head','.st-subhead','.st-count','.st-lead','.st-row-title','.st-row-sub','#remTime','#themeSeg [aria-pressed="true"]','#themeSeg [aria-pressed="false"]','.st-fold-title','.st-fold-sub','#setPromptDraft','.st-state','.angle-item .field-label','[data-action="st-angle-del"]','#addAngle','#resetPrompts','#syncStatus','#syncDetail','#syncLoginBtn','.st-block .field-hint','.st-more > summary','#lastBackup','#backupBtn','#restoreBtn','.st-dates .field-label','#exFrom','#exportBtn','#resetData','.st-about']);
    const low=Object.entries(c).filter(([k,v])=>v===null||v<4.5);
    check(G,(scheme==='light'?'明':'暗')+'：文字のコントラストは 4.5:1 以上（'+Object.keys(c).length+' か所。最小 '+Math.min(...Object.values(c).filter(v=>v!==null))+'）', low.length===0, low.length?low:undefined);
    await ctx.close();
  }
}


/* ===== 完成版レビューの指摘の直し（--only=polish） =====
   互換（既定に戻したあとの編集・古い書きかけ）、使いやすさ（日めくりの距離と断る状態・伝言が無いときの知らせ・移った先のフォーカス・
   絵日記の右の欄と ← →・文言・設定の近道）、読み上げとキーボード（無効になったボタン・お知らせへの Tab と Ctrl+Z・入力欄の輪・
   消したあとのフォーカス・manifest・一文字のキーの入切・見出しの段・時刻の読み上げ名）、見た目（ヘッダーの中央・ロゴの傍線・
   選択中の hover・動きの時間）、コード（保存庫を開けない・書き込みの失敗・コピーの失敗・core に DOM を置かない・道具の重複）。 */
async function runPolish(browser, base){
  const G='polish';
  const root=path.join(__dirname,'..');
  const src=f=>fs.readFileSync(path.join(appDir,f),'utf8');
  const toastOf=page=>page.evaluate(()=>{ const t=document.querySelector('.toast.is-on'); return t?t.dataset.msg||t.textContent:''; });
  const act=page=>page.evaluate(()=>{ const a=document.activeElement; return a?(a.id||a.tagName+(a.className?'.'+String(a.className).split(' ')[0]:'')):''; });
  const day=page=>page.evaluate(()=>window.__fumi.shell.getDay());
  // ---- 互換：既定に戻したあとの編集を「もとに戻す」で消さない（R3-COMPAT-1）
  {
    const {ctx,page,d}=await open(browser, base, {label:G+'-prompts', view:'pc'});
    await d.openSettings();
    await d.resetPrompts();
    await page.waitForSelector('.toast.is-on',{timeout:3000}).catch(()=>{});
    const t0=await toastOf(page);
    await d.setPrompt('enikki','既定に戻したあとの編集');
    await page.waitForTimeout(150);
    const t1=await toastOf(page);
    const s1=await page.evaluate(()=>window.__fumi.settings.promptEnikki);
    // お知らせが残っていた場合に備え、戻す処理そのものも「戻した直後から変わっていたら戻さない」こと
    const guard=await page.evaluate(async()=>{
      const m=window.__fumi.model, snap=m.snapshotPrompts();
      const expect=JSON.parse(JSON.stringify(snap)); expect.promptWeek='別の値';
      return await m.restorePrompts({promptWeek:'古い値'}, expect);
    });
    const s2=await page.evaluate(()=>window.__fumi.settings.promptWeek);
    check(G,'既定に戻したあと、お願いの文を書き換えるとお知らせ（もとに戻す）が閉じ、書き換えは残る。戻す処理も、戻した直後から変わっていれば戻さない',
      t0==='プロンプトを既定に戻しました'&&t1!==t0&&s1==='既定に戻したあとの編集'&&guard===false&&s2!=='古い値', {t0,t1,s1,guard});
    await d.closeSheets();
    await d.openSettings(); await d.resetPrompts();
    await d.addAngle(); await page.waitForTimeout(150);
    check(G,'既定に戻したあと「角度を足す」でも、そのお知らせは閉じる', (await toastOf(page))!=='プロンプトを既定に戻しました', await toastOf(page));
    await ctx.close();
  }
  // ---- 互換：古い書きかけが、あとから届いた出した文を隠さない（R3-COMPAT-2）
  {
    const {ctx,page,d}=await open(browser, base, {label:G+'-stale', view:'pc'});
    const ds=D(-6);
    await d.gotoScreen('reflect'); await d.gotoDay(ds);
    await page.fill('#reflectInput','手元の古い書きかけ');
    await page.locator('#reflectInput').blur();
    await page.evaluate(async ds=>{
      const S=window.__fumi.Store, k='journal:day:'+ds, v=await S.get(k);
      v.reflection={...(v.reflection||{}), text:'ほかの端末で出した振り返り', savedAt:Date.now()+60000};
      await S.set(k, v);
      await window.__fumi.settingsUi.syncRefreshUI();
    }, ds);
    await page.waitForTimeout(300);
    const a=await page.evaluate(ds=>({val:document.getElementById('reflectInput').value, stale:!document.getElementById('rfStale').hidden, text:document.getElementById('rfStale').textContent.replace(/\s+/g,' ').trim(),
      draft:localStorage.getItem('fumi:draft:reflect:'+ds), old:!!localStorage.getItem('fumi:draft:reflectold:'+ds), status:document.getElementById('savedNote').textContent}), ds);
    await page.locator('#rfStale [data-action="rf-stale-back"]').click(); await page.waitForTimeout(150);
    const b=await page.evaluate(ds=>({val:document.getElementById('reflectInput').value, stale:!document.getElementById('rfStale').hidden, old:!!localStorage.getItem('fumi:draft:reflectold:'+ds), status:document.getElementById('savedNote').textContent}), ds);
    check(G,'振り返りの控えより新しい出した文が届いたら、欄には届いた文を出し、控えは「書きかけに戻す／捨てる」で選べる（戻すと控えの文が欄に戻る）',
      a.val==='ほかの端末で出した振り返り'&&a.stale&&/前の書きかけ/.test(a.text)&&a.draft===null&&a.old&&b.val==='手元の古い書きかけ'&&!b.stale&&!b.old&&b.status==='書きかけ', {a,b});
    await ctx.close();
  }
  // ---- 日めくりの払い：距離・時間・断る状態（usability:U-01）
  {
    const {ctx,page,d}=await open(browser, base, {label:G+'-swipe'});
    const cdp=await ctx.newCDPSession(page);
    const drag=async(x1,y1,dx,dy,ms)=>{
      const steps=6;
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x1,y:y1}]});
      for(let i=1;i<=steps;i++){ await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x1+dx*i/steps,y:y1+dy*i/steps}]}); await page.waitForTimeout(ms/steps); }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await page.waitForTimeout(120); await settled(page);
    };
    const feed=await page.locator('#murmurFeed').boundingBox();
    const y=Math.min(feed.y+feed.height-30, 640);
    const r={};
    await drag(60,y,80,0,100); r.d80=await day(page);
    await drag(60,y,92,0,100); r.d92=await day(page);
    await drag(60,y,130,0,600); r.slow=await day(page);
    await drag(60,y,130,0,120); r.d130=await day(page);
    await d.gotoDay(L.TODAY);
    await page.fill('#murmurInput','書きかけの呟き'); await page.locator('#murmurInput').blur();
    await drag(60,y,200,0,120); r.typed=await day(page);
    await page.fill('#murmurInput',''); await page.evaluate(()=>{ document.getElementById('murmurInput').dispatchEvent(new Event('input',{bubbles:true})); });
    const id=await page.evaluate(()=>document.querySelector('#murmurFeed .murmur').dataset.id);
    await d.selectMurmur(id);
    await drag(60,y,200,0,120); r.selected=await day(page);
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    const lt=await page.locator('#dengonLetter').boundingBox();
    if(lt){ await drag(60,lt.y+Math.min(30,lt.height/2),200,0,120); r.letter=await day(page); r.letterState=await d.letterState(); }
    await drag(60,y,200,0,120); r.free=await day(page);
    check(G,'日めくりの払い：80・92px では変わらない／ゆっくり（600ms）でも変わらない／130px を素早く＝前の日。書きかけの呟き・呟きを選んでいる間・届いた文のカードの上からは変わらない',
      r.d80===L.TODAY&&r.d92===L.TODAY&&r.slow===L.TODAY&&r.d130===D(-1)&&r.typed===L.TODAY&&r.selected===L.TODAY&&(!lt||(r.letter===L.TODAY&&r.letterState==='closed'))&&r.free===D(-1), r);
    await ctx.close();
  }
  // ---- 伝言が無いときの知らせ（usability:U-02）
  {
    const {ctx,page,d}=await open(browser, base, {label:G+'-nodengon', seed:{}});
    await d.gotoScreen('reflect');
    const meta0=await page.evaluate(()=>document.getElementById('dengonMeta').textContent);
    await page.fill('#reflectInput','本文だけの振り返り');
    await page.locator('#saveReflect').click(); await page.waitForTimeout(250);
    const a={toast:await toastOf(page), status:await page.evaluate(()=>document.getElementById('savedNote').textContent), meta0};
    await d.writeDengon('あしたのわたしへ'); await page.locator('#saveReflect').click(); await page.waitForTimeout(250);
    const b={toast:await toastOf(page), status:await page.evaluate(()=>document.getElementById('savedNote').textContent)};
    check(G,'伝言を書かずに出すと「振り返りをのこしました」・状態「21:10 にのこしました」（畳んだ伝言の見出しに「書くと、あしたの朝に届きます」）。伝言を結ぶと「出しました」',
      a.meta0==='書くと、あしたの朝に届きます'&&a.toast==='振り返りをのこしました'&&a.status==='21:10 にのこしました'&&b.toast==='あしたへ文を出しました'&&b.status==='21:10 に出しました', {a,b});
    await ctx.close();
  }
  // ---- 移った先のフォーカス・絵日記の右の欄と ← →（usability:U-03・U-04）
  {
    const {ctx,page,d}=await open(browser, base, {label:G+'-hist', view:'pc'});
    await d.gotoScreen('history'); await d.openDayDetail(D(-1));
    await page.locator('[data-action="hd-open"]').first().focus(); await page.keyboard.press('Enter');
    await settled(page); await page.waitForTimeout(250);
    const a1={screen:await page.evaluate(()=>window.__fumi.shell.getScreen()), focus:await act(page)};
    await d.gotoScreen('history'); await d.openDayDetail(D(-1));
    const hr=page.locator('[data-action="hd-reflect"]').first();
    let a2=null;
    if(await hr.count()){ await hr.focus(); await page.keyboard.press('Enter'); await settled(page); await page.waitForTimeout(250); a2={screen:await page.evaluate(()=>window.__fumi.shell.getScreen()), focus:await act(page)}; }
    check(G,'履歴の「この日をひらく」→ 呟きの見出し（#feedLabel）、「ひらく」→ 振り返りの見出し（#gHead）にフォーカス（body に落ちない）',
      a1.screen==='murmur'&&a1.focus==='feedLabel'&&(!a2||(a2.screen==='reflect'&&a2.focus==='gHead')), {a1,a2});
    await d.gotoScreen('history');
    await d.openEnikki();
    await page.locator('#enikkiEntry').focus();
    const hint0=await page.evaluate(()=>[...document.querySelectorAll('#navFoot .nav-key')].filter(e=>e.getClientRects().length).map(e=>e.textContent));
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(300);
    const st=await page.evaluate(()=>({pane:window.__fumi.state.histPane, title:document.getElementById('histDate').textContent}));
    await d.gotoScreen('murmur'); await d.gotoScreen('history');
    check(G,'PC：右の欄が絵日記のあいだは ← → で日の詳細に置き換わらず、レールの手引きからも ← → が消える',
      st.pane==='enikki'&&!hint0.some(t=>/←/.test(t)), {st,hint0});
    await ctx.close();
  }
  // ---- 文言（usability:U-05）
  {
    const t=src('js/ui/history.js')+src('js/ui/murmur.js')+src('js/ui/reflect.js')+src('index.html')+src('js/ui/settings.js');
    const bad=['結びを解いて読めます','今日をはじめましょう','今日はまだ呟きがありません','>今日の下書き<','時刻を変更しました','aria-label="閉じる"','まっさらにしました',"editorActions('保存')"].filter(x=>t.includes(x));
    check(G,'文言：結びは「ほどく」・画面の「きょう」・なおす欄の確定は「なおす」・「時刻を変えました」・「とじる」・「日々の記録を消しました」に揃っている', bad.length===0, bad.length?bad:undefined);
  }
  // ---- 設定の近道・消したあとのフォーカス・一文字のキー（usability:U-06・a11y:R3-A11Y-4・R3-A11Y-6）
  {
    const {ctx,page,d}=await open(browser, base, {label:G+'-settings'});
    await d.openSettings();
    const chips=await page.evaluate(()=>[...document.querySelectorAll('#settingsSheet .st-jump .chip')].map(b=>b.dataset.section));
    await page.locator('#settingsSheet .st-jump [data-section="keep"]').click(); await page.waitForTimeout(200);
    const g=await page.evaluate(()=>{ const h=document.querySelector('#settingsSheet .st-group[data-section="keep"] .st-head'), b=document.getElementById('settingsBody'), r=h.getBoundingClientRect(), br=b.getBoundingClientRect(); return {focus:document.activeElement===h, inView:r.top>=br.top-1&&r.bottom<=br.bottom+1}; });
    check(G,'設定の先頭に、まとまりへ送るチップ 5 つ（並びは下と同じ）。「記録を守る」を押すとその見出しが見えてフォーカスが入る',
      JSON.stringify(chips)===JSON.stringify(['daily','look','ai','keep','danger'])&&g.focus&&g.inView, {chips,g});
    // 最後の角度を消す → フォーカスは見える位置の角度へ
    await page.evaluate(()=>{ const f=[...document.querySelectorAll('#angleList .angle-item')].pop(); f.open=true; f.querySelector('summary').scrollIntoView({block:'center'}); });
    await page.locator('#angleList .angle-item:last-child [data-action="st-angle-del"]').focus();
    await page.keyboard.press('Enter'); await page.waitForTimeout(350);
    const v=await page.evaluate(()=>{ const a=document.activeElement, b=document.getElementById('settingsBody'), r=a.getBoundingClientRect(), br=b.getBoundingClientRect(); return {tag:a.tagName, top:Math.round(r.top-br.top), bottom:Math.round(br.bottom-r.bottom), inView:r.top>=br.top-1&&r.bottom<=br.bottom+1}; });
    check(G,'最後の角度を消すと、フォーカスは一つ前の角度へ移り、シートの見える範囲に入る', v.tag==='SUMMARY'&&v.inView, v);
    // 一文字のキー（N・/）を切る
    await page.locator('#singleKeyToggle').scrollIntoViewIfNeeded(); await page.locator('#singleKeyToggle').click();
    const off=await page.evaluate(()=>({ls:localStorage.getItem('fumi:singleKeys'), checked:document.getElementById('singleKeyToggle').getAttribute('aria-checked')}));
    await d.closeSheets(); await d.gotoScreen('history');
    await page.keyboard.press('n'); await page.waitForTimeout(250);
    const sN=await page.evaluate(()=>window.__fumi.shell.getScreen());
    await page.keyboard.press('/'); await page.waitForTimeout(250);
    const sS=await page.evaluate(()=>!!document.querySelector('#searchSheet[open]'));
    await page.evaluate(()=>window.__fumi.shell.setSingleKeys(true));
    await page.keyboard.press('n'); await page.waitForTimeout(300);
    const sN2=await page.evaluate(()=>window.__fumi.shell.getScreen());
    check(G,'設定で一文字のキー操作を切ると、N・/ は効かない（端末の中だけの控え fumi:singleKeys）。入れ直すと N で呟きへ',
      off.ls==='0'&&off.checked==='false'&&sN==='history'&&!sS&&sN2==='murmur', {off,sN,sS,sN2});
    await ctx.close();
  }
  {
    // レールの手引き：切っているときは N・/ を出さない（PC）
    const {ctx,page,d}=await open(browser, base, {label:G+'-hints', view:'pc'});
    await page.evaluate(()=>window.__fumi.shell.setSingleKeys(false));
    const h=await page.evaluate(()=>[...document.querySelectorAll('#navFoot .nav-key')].filter(e=>e.getClientRects().length).map(e=>e.textContent));
    await page.evaluate(()=>window.__fumi.shell.setSingleKeys(true));
    check(G,'一文字のキーを切ると、レールの手引きから N・/ が消える（← → は残る）', h.length===1&&/←/.test(h[0]), h);
    // 無効・非表示になったボタンからフォーカスを落とさない（R3-A11Y-1）
    await page.locator('#murmurInput').fill('キーボードでのこす');
    await page.locator('#postBtn').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    const f1=await act(page);
    await d.gotoDay(D(-1)); await page.locator('#dayNext').focus(); await page.keyboard.press('Enter'); await settled(page); await page.waitForTimeout(150);
    const f2=await act(page);
    await d.gotoDay(D(-3)); await page.locator('#dayToday').focus(); await page.keyboard.press('Enter'); await settled(page); await page.waitForTimeout(150);
    const f3=await act(page);
    check(G,'キーボードで「のこす」→ 欄へ戻る／› できょうに着く・「きょうへ」→ 日付のボタンへ（body に落ちない）', f1==='murmurInput'&&f2==='dayLabel'&&f3==='dayLabel', {f1,f2,f3});
    // お知らせ：7 秒を過ぎても Tab では消えない・Ctrl+Z で戻せる（R3-A11Y-2）
    const id=await page.evaluate(()=>document.querySelector('#murmurFeed .murmur').dataset.id);
    const before=await page.evaluate(id=>window.__fumi.Store.get('journal:day:'+window.__fumi.todayKey).then(v=>JSON.stringify(v)), id);
    await d.selectMurmur(id);
    await page.locator('#murmurFeed [data-action="mm-del"]').focus(); await page.keyboard.press('Enter');
    await page.waitForSelector('.toast.is-on');
    await page.waitForTimeout(7400);
    await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(100);
    const still=await toastOf(page);
    await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
    const after=await page.evaluate(()=>window.__fumi.Store.get('journal:day:'+window.__fumi.todayKey).then(v=>JSON.stringify(v)));
    check(G,'消したあとのお知らせは 7 秒を過ぎても Tab・Shift+Tab では消えず、文字の欄の外の Ctrl+Z で「もとに戻す」が押せる（記録は消す前と同じ）',
      still==='呟きを消しました'&&after===before, {still, same:after===before});
    // 入力欄のフォーカスの輪（R3-A11Y-3）
    await page.keyboard.press('Escape');
    const ring=async()=>page.evaluate(()=>{
      const out={};
      for(const [n,sel,box] of [['murmur','#murmurInput','.mm-field'],['reflectless','#exFrom',null]]){
        const el=document.querySelector(sel); if(!el) continue;
        const t=box?el.closest(box):el, cs=getComputedStyle(t);
        out[n]={style:cs.outlineStyle, width:cs.outlineWidth, color:cs.outlineColor};
      }
      return out;
    });
    await page.locator('#murmurInput').focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
    const r1=await page.evaluate(()=>{ const cs=getComputedStyle(document.querySelector('.mm-field')); return {active:document.activeElement.id, style:cs.outlineStyle, width:cs.outlineWidth}; });
    await page.emulateMedia({forcedColors:'active'});
    const r2=await page.evaluate(()=>{ const cs=getComputedStyle(document.querySelector('.mm-field')); return {style:cs.outlineStyle, width:cs.outlineWidth}; });
    await page.emulateMedia({forcedColors:'none'});
    await d.gotoScreen('fubako'); await page.locator('#fbSearch').focus();
    const r3=await page.evaluate(()=>{ const cs=getComputedStyle(document.getElementById('fbSearch').closest('.field-box')); return {style:cs.outlineStyle, width:cs.outlineWidth}; });
    check(G,'キーボードで入った入力欄（呟き・文箱の検索）は、器に 2px の輪が付く（強制カラーでも）', r1.active==='murmurInput'&&r1.style==='solid'&&r1.width==='2px'&&r2.style==='solid'&&r3.style==='solid'&&r3.width==='2px', {r1,r2,r3});
    // 見た目：選択中のレール項目に hover しても「紙」の面のまま（visual:V3）
    await d.gotoScreen('murmur'); await page.mouse.move(700,500); await page.waitForTimeout(400);
    const bg0=await page.evaluate(()=>getComputedStyle(document.querySelector('.nav-item[aria-current="page"]')).backgroundColor);
    await page.locator('.nav-item[aria-current="page"]').hover(); await page.waitForTimeout(200);
    const bg1=await page.evaluate(()=>getComputedStyle(document.querySelector('.nav-item[aria-current="page"]')).backgroundColor);
    await page.mouse.move(700,500);
    check(G,'選択中のレール項目にポインタが載っても、背景は選択の面のまま', bg0===bg1, {bg0,bg1});
    // 動きの時間：窓（600px 以上のシート）は開く 200ms（visual:V4）
    await d.openSettings();
    const dur=await page.evaluate(()=>getComputedStyle(document.getElementById('settingsSheet')).animationDuration);
    await d.closeSheets();
    check(G,'600px 以上の窓（シート）の開く動きは --dur-2（確認ダイアログと同じ）', dur==='0.2s', dur);
    await ctx.close();
  }
  // ---- 読み上げ：見出しの段・時刻の名前・manifest（R3-A11Y-5・7・8）
  {
    const {ctx,page,d}=await open(browser, base, {label:G+'-ax'});
    const lv=await page.evaluate(()=>[...new DOMParser().parseFromString(window.__fumi.markdown.mdToHtml('## 今週の流れ\n### こまかく\n## まとめ'),'text/html').querySelectorAll('[role="heading"]')].map(e=>e.getAttribute('aria-level')));
    check(G,'読み解きの本文の見出しは、いちばん浅いものが 3 段目（## → 3、### → 4）', lv.join(',')==='3,4,3', lv);
    const names=await page.evaluate(()=>[...document.querySelectorAll('#murmurFeed .mm-time-input')].map(e=>e.getAttribute('aria-label')));
    check(G,'呟きの時刻の入力は、行ごとに違う読み上げ名（「15時48分の呟きの時刻を変える」の形）', names.length>1&&new Set(names).size===names.length&&names.every(n=>/時\d+分の呟きの時刻を変える$/.test(n)||/^この/.test(n)), names);
    const man=await page.evaluate(()=>fetch('manifest.webmanifest').then(r=>r.json()));
    check(G,'manifest に orientation の固定が無い（インストール版も横向きにできる）', !('orientation' in man)||man.orientation==='any', man.orientation);
    // ヘッダーの中央（visual:V1）
    const cx=async()=>page.evaluate(()=>{ const n=document.getElementById('dayNav'), t=document.getElementById('screenTitle'); const el=n.hidden?t:n; const r=el.getBoundingClientRect(); return Math.round(r.left+r.width/2); });
    const xs={};
    for(const s of ['murmur','reflect','history','utsuroi','fubako']){ await d.gotoScreen(s); xs[s]=await cx(); }
    const mid=195, spread=Math.max(...Object.values(xs))-Math.min(...Object.values(xs));
    check(G,'スマホのヘッダー：日付ナビ・画面名の中心がどのタブでも画面の中央（±4px）', spread<=4&&Object.values(xs).every(x=>Math.abs(x-mid)<=4), xs);
    await ctx.close();
  }
  {
    // ロゴ（visual:V2）：600〜899px のレールでも同じ大きさの結び目
    const {ctx,page}=await open(browser, base, {label:G+'-logo', view:'tablet'});
    const lg=await page.evaluate(()=>{ const e=document.querySelector('.nav-logo'), cs=getComputedStyle(e);
      const probe=document.createElement('span'); probe.style.color='var(--accent)'; document.body.append(probe); const accent=getComputedStyle(probe).color; probe.remove();
      return {w:cs.width, h:cs.height, mask:cs.maskImage||cs.webkitMaskImage, bg:cs.backgroundColor, accent}; });
    check(G,'アイコンレール（768px）のロゴは水引の結び目：34px 角、icons/mark.svg を型にして栞紅で塗る', lg.w==='34px'&&lg.h==='34px'&&/icons\/mark\.svg/.test(lg.mask)&&lg.bg===lg.accent, lg);
    await ctx.close();
  }
  // ---- 保存庫を開けない（code:F1）
  {
    const ctx=await L.newContext(browser,{view:'phone',dsf:1});
    const page=await ctx.newPage(); const errs=[];
    L.collectErrors(page, G+'-idbfail', errs);
    await L.seedPage(page, base, seed);
    await page.addInitScript(()=>{
      const orig=IDBFactory.prototype.open;
      IDBFactory.prototype.open=function(){ const r=orig.apply(this,arguments); r.addEventListener('success',e=>{ e.stopImmediatePropagation(); },true);
        setTimeout(()=>{ Object.defineProperty(r,'error',{get:()=>new DOMException('blocked by test','UnknownError')}); const ev=new Event('error'); if(r.onerror) r.onerror(ev); },0); return r; };
    });
    await page.goto(base+'/index.html');
    await page.waitForFunction(()=>document.documentElement.dataset.bootFailed==='store', null, {timeout:8000}).catch(()=>{});
    const st=await page.evaluate(()=>({failed:document.documentElement.dataset.bootFailed||null, shown:!document.getElementById('bootFail').hidden, text:document.getElementById('bootFail').textContent.replace(/\s+/g,' ').trim(), app:getComputedStyle(document.getElementById('app')).display}));
    check(G,'保存庫を開けないときは空の日記を出さず「記録を開けませんでした … 記録は消えていません」と知らせ、画面（入力欄）は出さない',
      st.failed==='store'&&st.shown&&/記録を開けませんでした/.test(st.text)&&/消えていません/.test(st.text)&&st.app==='none', st);
    await ctx.close();
  }
  // ---- 書き込みに失敗したら知らせる（code:F2）
  {
    const ctx=await L.newContext(browser,{view:'pc',dsf:1});
    const page=await ctx.newPage(); const errs=[];
    L.collectErrors(page, G+'-quota', errs);
    await page.addInitScript(()=>{
      window.__failPut=false;
      const orig=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(v,k){ if(window.__failPut){ const tx=this.transaction; setTimeout(()=>{ try{ tx.abort(); }catch(e){} },0); } return orig.call(this,v,k); };
    });
    await L.seedPage(page, base, seed);
    await page.goto(base+'/index.html');
    const d=createDriver(page); await d.waitReady();
    await page.evaluate(()=>{ window.__failPut=true; });
    await page.fill('#murmurInput','こわれた保存のテスト');
    await page.click('#postBtn'); await page.waitForTimeout(600);
    const a={toast:await toastOf(page), input:await page.inputValue('#murmurInput')};
    await d.gotoScreen('reflect');
    await page.fill('#reflectInput','保存できない振り返り'); await page.click('#saveReflect'); await page.waitForTimeout(600);
    const b={toast:await toastOf(page), input:await page.inputValue('#reflectInput'), status:await page.evaluate(()=>document.getElementById('savedNote').textContent)};
    check(G,'書き込みに失敗すると「保存できませんでした。書いた文は欄に残っています」と出て、欄の文は残る（呟き・振り返り。ページのエラーにならない）',
      /保存できませんでした/.test(a.toast)&&a.input==='こわれた保存のテスト'&&/保存できませんでした/.test(b.toast)&&b.input==='保存できない振り返り'&&b.status==='書きかけ'&&errs.length===0, {a,b,errs});
    await ctx.close();
  }
  // ---- コピーに失敗しても「コピーしました」と言わない（code:F3）
  {
    const ctx=await L.newContext(browser,{view:'phone',dsf:1});
    const page=await ctx.newPage();
    L.collectErrors(page, G+'-clip', errors);
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'clipboard',{configurable:true, value:{writeText:async()=>{ throw new DOMException('denied','NotAllowedError'); }, readText:async()=>{ throw new DOMException('denied','NotAllowedError'); }}});
      try{ delete Navigator.prototype.share; }catch(e){}
    });
    await L.seedPage(page, base, seed);
    await page.goto(base+'/index.html');
    const d=createDriver(page); await d.waitReady();
    await d.gotoScreen('history'); await d.openEnikki(); await d.selectEnikkiTab('enikki');
    const label=await page.locator('#ekShare').textContent();
    await page.locator('#ekShare').click(); await page.waitForTimeout(500);
    const r=await page.evaluate(()=>{ const dl=document.querySelector('dialog.dialog[open]'), cp=dl&&dl.querySelector('.dialog-copy'); return {dialog:!!dl, title:dl?dl.querySelector('.dialog-title').textContent:'', copy:cp?cp.value.length:0, focus:document.activeElement===cp}; });
    const said=[];
    check(G,'共有もコピーもできない環境：ボタンに「（共有）」が付かず、押すと「コピーできませんでした」と、文を選んでコピーできる窓（欄にフォーカス）',
      !/共有/.test(label)&&r.dialog&&r.title==='コピーできませんでした'&&r.copy>20&&r.focus, {label:label.trim(), r});
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await ctx.close();
  }
  // ---- コード：core に DOM を置かない・道具の重複・規約のコメント（code:F4・F5・F6）
  {
    const model=src('js/core/model.js');
    const domInCore=['js/core/model.js','js/core/dates.js','js/core/merge.js','js/core/backup.js','js/core/ai.js','js/core/markdown.js'].filter(f=>/document\.|new Image\(|createObjectURL/.test(src(f)));
    check(G,'core（model・dates・merge・backup・ai・markdown）は DOM を使わない（画像の縮小は js/ui/enikki.js）', domInCore.length===0&&!/function compressEnikkiImage/.test(model)&&/function compressEnikkiImage/.test(src('js/ui/enikki.js')), domInCore);
    const dup=['js/ui/murmur.js','js/ui/history.js','js/ui/fubako.js','js/ui/utsuroi.js'].filter(f=>/const cssEsc\s*=\s*v\s*=>/.test(src(f)));
    check(G,'cssEsc は kit に 1 つ（画面ごとに書かない）・時刻の表記は dates.hhmm・escapeHtml は kit.esc と同じ規則', dup.length===0&&/export const cssEsc/.test(src('js/ui/kit.js'))&&/export function hhmm/.test(src('js/core/dates.js'))&&!/getHours\(\)\+':'/.test(src('js/ui/reflect.js'))&&/"'":'&#39;'/.test(src('js/core/markdown.js')), dup);
    check(G,'規約のコメント：dates.js の「きょう」は数え直す、と書いてある／kit.js の知らせの一覧は shell.js を見るよう 1 行', !/一度だけ決める/.test(src('js/core/dates.js'))&&/js\/ui\/shell\.js の冒頭/.test(src('js/ui/kit.js')));
  }
}

(async()=>{
  fs.mkdirSync(outDir,{recursive:true});
  const server=await L.serve(appDir);
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await L.launch();
  const jobs={tab:runTab, midnight:runMidnight, undo:runUndo, draft:runDraft, keys:runKeys, touch:runTouch, theme:runTheme, screens:runScreens, history:runHistory, reflect:runReflect, murmur:runMurmur, settings:runSettings, polish:runPolish};
  try{
    for(const [name,fn] of Object.entries(jobs)){
      if(only&&!only.has(name)) continue;
      try{ await fn(browser, base); }
      catch(e){ check(name,'実行中のエラー',false,String(e&&e.message||e).split('\n')[0]); }
    }
  } finally { await browser.close(); server.close(); }
  fs.writeFileSync(path.join(outDir,'ui-check.json'), JSON.stringify({results,errors},null,1)+'\n');
  const bad=results.filter(r=>!r.ok);
  if(errors.length) console.log('ERRORS ('+errors.length+'):\n'+errors.join('\n')); else console.log('no page errors');
  console.log(bad.length?'NG: '+bad.length+' / '+results.length+' 件':'OK: ui-check '+results.length+' 件');
  process.exit(bad.length||errors.length?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
