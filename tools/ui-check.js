/* 枠と守りの確認（開発時のみ。新しい UI 用）。時刻は固定（tools/lib.js）。
   使い方: node tools/ui-check.js <appDir> <outDir> [--only=tab,midnight,undo,draft,keys,touch,theme]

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
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  const s2=await page.evaluate(()=>window.__fumi.state.msearchOpen);
  check('keys','/ で検索をひらき、Esc で閉じる', s1.screen==='murmur'&&s1.open&&s1.active==='msearchInput'&&!s2, s1);
  // 行は Tab で届き、Enter で選べる
  const first=page.locator('#murmurFeed .murmur').first();
  await first.focus(); await page.keyboard.press('Enter');
  const sel=await first.evaluate(el=>el.classList.contains('selected'));
  await page.keyboard.press('Escape');
  check('keys','呟きの行：Enter で選び、Esc で解く', sel&&!(await first.evaluate(el=>el.classList.contains('selected'))));
  await d.gotoScreen('history');
  const cell=page.locator(`#calGrid .cell[data-ds="${D(-1)}"]`);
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
  const jobs={tab:runTab, midnight:runMidnight, undo:runUndo, draft:runDraft, keys:runKeys, touch:runTouch, theme:runTheme};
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
