/* 枠と守りの確認（開発時のみ。新しい UI 用）。時刻は固定（tools/lib.js）。
   使い方: node tools/ui-check.js <appDir> <outDir> [--only=tab,midnight,undo,draft,keys,touch,theme,screens]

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
    const arrived=await d.arrivedLetter();
    check('midnight','出した伝言は、新しい「きょう」に届いている', arrived.state!=='none'&&arrived.text==='またぐ前に書いた伝言', arrived);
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
  const refresh=async()=>{ await page.evaluate(()=>window.__fumi.ui.syncRefreshUI()); await page.waitForTimeout(100); };
  const todayMurmurs=[...seed['journal:day:'+L.TODAY].murmurs].sort((a,b)=>b.ts-a.ts);
  // 呟き（入力欄）と行内の追伸
  await page.locator('#murmurInput').fill(M);
  await page.locator(`#murmurFeed .murmur[data-id="${todayMurmurs[0].id}"] .track`).click();
  await page.locator(`#murmurFeed .murmur[data-id="${todayMurmurs[0].id}"] .act.tsn`).click();
  await page.locator('#murmurFeed .tsn-box .tsn-input').fill(T);
  await refresh();
  check('draft','同期受信の描き直し：行内の追伸（入力中）が残る', (await page.locator('#murmurFeed .tsn-box .tsn-input').count())===1&&(await val('#murmurFeed .tsn-box .tsn-input'))===T);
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
  check('draft','タブ移動のあとも残る（呟き・行内の追伸）', (await val('#murmurInput'))===M&&(await val('#murmurFeed .tsn-box .tsn-input'))===T);
  const ls=await L.dumpLS(page);
  const draftKeys=Object.keys(ls).filter(k=>k.startsWith('fumi:draft:')).sort();
  check('draft','控えは localStorage の fumi:draft:* だけ（IndexedDB は変わらない）', draftKeys.length>=4&&raw(await L.waitIdle(page))===raw(idb0), draftKeys);
  // 再読み込み
  await page.reload();
  await d.waitReady();
  check('draft','再読み込みのあとも残る（呟き・行内の追伸）', (await val('#murmurInput'))===M&&(await page.locator('#murmurFeed .tsn-box .tsn-input').count())===1&&(await val('#murmurFeed .tsn-box .tsn-input'))===T);
  await d.gotoScreen('reflect');
  check('draft','再読み込みのあとも残る（振り返り・伝言とあて先）', (await val('#reflectInput'))===R&&(await val('#dengonInput'))===G&&(await page.evaluate(()=>window.__fumi.state.dengonDest))===D(5));
  // 保存すると控えが消える
  await d.saveReflection();
  await L.waitIdle(page);
  await d.gotoScreen('murmur');
  await page.locator('#murmurFeed .tsn-box .edit-save').click();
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
  await first.focus(); await page.keyboard.press('Enter');
  const sel=await first.evaluate(el=>el.classList.contains('selected'));
  await page.keyboard.press('Escape');
  check('keys','呟きの行：Enter で選び、Esc で解く', sel&&!(await first.evaluate(el=>el.classList.contains('selected'))));
  await d.gotoScreen('history');
  const cell=page.locator(`#calGrid .cal-day[data-ds="${D(-1)}"]`);
  await cell.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  check('keys','カレンダーの日：Enter でひらく', (await page.locator('#histDate').textContent()).startsWith((Number(D(-1).slice(5,7)))+'月'), await page.locator('#histDate').textContent());
  // 設定の欄はフォーカスが外れたときに保存する。入力したまま Esc で閉じても保存されること
  await d.openSettings();
  await page.locator('#settingsSheet summary',{hasText:'AIへのお願い'}).click();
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
    await page.evaluate(()=>window.__fumi.ui.syncRefreshUI()); await page.waitForTimeout(200);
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
    await page.evaluate(async()=>{ const f=window.__fumi, arr=await f.model.getFubako(); const n=arr.find(x=>x.id==='f3'); await f.model.saveFubakoNote({...n, title:'ほかの端末でなおした題'}); await f.ui.syncRefreshUI(); });
    await page.waitForTimeout(200);
    check(G,'文箱：同期受信の描き直しで、書いている途中の欄を上書きしない（一覧は新しくなる）', (await page.locator('#fbText').inputValue())==='受信の前に書きかけた本文'&&(await d.fubakoIds()).includes('f3:ほかの端末でなおした題'));
    await tabTo(page,'[data-action="fb-cancel"]'); await key(page,'Enter',500);
    await key(page,'Escape',600); await waitClosed(page).catch(()=>{});
    await d.closeSheets();
    // 読んでいる便りは、受信で新しい中身に。消えていたら閉じる
    await d.openFubako('f3');
    await page.evaluate(async()=>{ const f=window.__fumi, arr=await f.model.getFubako(); const n=arr.find(x=>x.id==='f3'); await f.model.saveFubakoNote({...n, text:'ほかの端末でなおした本文'}); await f.ui.syncRefreshUI(); });
    await page.waitForTimeout(200);
    const live=await page.locator('#fbBody').innerText();
    await page.evaluate(async()=>{ const f=window.__fumi; await f.model.deleteFubakoNote('f3'); await f.ui.syncRefreshUI(); });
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

(async()=>{
  fs.mkdirSync(outDir,{recursive:true});
  const server=await L.serve(appDir);
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await L.launch();
  const jobs={tab:runTab, midnight:runMidnight, undo:runUndo, draft:runDraft, keys:runKeys, touch:runTouch, theme:runTheme, screens:runScreens};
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
