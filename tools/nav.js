/* 移動の導線と「断る／何もしない」分岐のシナリオ（開発時のみ）。
   使い方: node tools/nav.js <appDir> <outDir> [--driver=old|new] [--only=<場面の名の一部>]

   操作シナリオ（ops.js）が踏まない所を、UI から実際に踏む：
     ・ことばで探す → その日へ飛ぶ／‹ ›／指で払う日めくり（横・斜め・きょうから未来へ）／遠い過去日／振り返りの日送り
     ・履歴：日の詳細を前後の記録日へ・画像ビューア・絵日記の 2 枚表示・月送り
     ・PC：← → / N / Esc（「/」は新しい版だけのキー。台帳に意図した差として書いてある）、履歴の 2 分割での ← →
     ・断る分岐：すでに文が結ばれている日へのつづき／空のプロンプトの角度／空の願い／記録の無い月の絵日記／
       空の便り／記録の無い期間の書き出し／保存できない環境でのバックアップ／復元のキャンセル／旧アプリ形式で上書き
     ・インストール案内
   手順ごとに記録するのは、ドライバの読み取り関数（uiState）で取れる「状態」だけ：
     画面・選択日・開いているシート・ビューアと確認ダイアログの開閉・検索の件数・日の詳細の見出し・文字を打てる欄にいるか・出たお知らせ・IndexedDB の差分。
   DOM そのものは記録しないので、UI を作り直しても同じ golden（tools/golden/nav-trace.json。改修前の版から取る）と比べられる。
   出力: <outDir>/nav-trace.json。pageerror・console.error が 1 件でもあれば終了コード 1。 */
const fs=require('fs'), path=require('path');
const L=require('./lib.js');
const {buildSeed}=require('./seed.js');

const {pos,opt}=L.parseArgs(process.argv.slice(2));
const [appDir='.', outDir='out-nav']=pos;
const T=L.TODAY, D=n=>L.shiftDay(T,n), YM=ds=>ds.slice(0,7);

(async()=>{
  fs.mkdirSync(outDir,{recursive:true});
  const server=await L.serve(appDir);
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await L.launch();
  const driver=L.pickDriver(appDir, opt.driver);
  const errors=[], trace={app:'fumi nav scenario', now:L.FIXED_ISO, timezone:L.TIMEZONE, sessions:{}};
  console.log('nav: app='+path.resolve(appDir)+' driver='+driver.name+' now='+L.FIXED_ISO);

  /* 画面（セッション）を 1 つ開いて fn を流す。opts: {view, seed, hint（インストール案内を出せる状態にする）, clip, before(page)} */
  async function session(name, opts, fn){
    if(opt.only&&!name.includes(opt.only)) return;   // --only=<場面の名の一部>：その場面だけ流す（調べるとき用。golden とは比べられない）
    const ctx=await L.newContext(browser,{view:opts.view||'phone', dsf:1});
    const page=await ctx.newPage();
    page.setDefaultTimeout(8000);
    L.collectErrors(page, name, errors);
    const d=driver.create(page);
    const said=[];
    await d.watchToasts(t=>{ said.push(t); });
    if(opts.clip) await L.watchClipboard(page, t=>{ said.push('（コピー '+t.length+' 文字）'); });
    await L.seedPage(page, base, opts.seed||buildSeed(T));
    if(opts.hint) await page.evaluate(()=>localStorage.removeItem('shiori:installHintSeen'));
    await page.goto(base+'/index.html');
    await d.waitReady();
    const steps=trace.sessions[name]=[];
    let prev=await L.waitIdle(page);
    const step=async(label, act)=>{
      await L.advance(ctx, 60000);
      let result;
      try{ result=await act(); }
      catch(e){ const msg=name+': 「'+label+'」で失敗: '+String(e&&e.message||e).split('\n').slice(0,3).join(' / '); errors.push(msg); console.log('  !! '+msg); }
      const cur=await L.waitIdle(page);
      const rec={step:label, ui:await d.uiState(), toasts:said.splice(0), changes:L.diff(prev,cur,300)};
      if(result!==undefined) rec.result=result;
      steps.push(rec); prev=cur;
      console.log('  ['+name+'] '+label+' … '+JSON.stringify(rec.ui).slice(0,150)+(rec.toasts.length?' 「'+rec.toasts.join('／')+'」':''));
    };
    try{ await fn({page, ctx, d, step}); }
    catch(e){ errors.push(name+': '+String(e&&e.message||e).split('\n')[0]); }
    await ctx.close();
  }
  const blur=page=>page.evaluate(()=>{ const a=document.activeElement; if(a&&a!==document.body&&a.blur) a.blur(); });

  /* ===== 1. スマホ：検索・日めくり ===== */
  await session('スマホ：検索と日めくり', {view:'phone'}, async({page,d,step})=>{
    await step('起動', async()=>{});
    await step('ことばで探すをひらく', ()=>d.openSearch());
    await step('探す：ノート', ()=>d.typeSearch('ノート'));
    await step('探す：スマホ（追伸にも当たる）', ()=>d.typeSearch('スマホ'));
    await step('探す：見つからないことば', ()=>d.typeSearch('zzzz無い'));
    await step('探す：ノート → 1 件目へ飛ぶ', async()=>{ await d.typeSearch('ノート'); await d.jumpSearch(0); });
    await step('‹ 前の日', ()=>d.dayStep(-1));
    await step('› 次の日 ×2', async()=>{ await d.dayStep(1); await d.dayStep(1); });
    await step('きょうへ戻る', ()=>d.gotoDay(T));
    await step('› はきょうで止まる', ()=>d.dayStep(1));
    await step('右へ払う＝前の日', ()=>d.swipeScreen(170,0));
    await step('左へ払う＝次の日', ()=>d.swipeScreen(-170,0));
    await step('斜めに払う（めくらない）', ()=>d.swipeScreen(-130,220));
    await step('きょうから左へ払う（未来へは行かない）', ()=>d.swipeScreen(-170,0));
    await step('遠い過去日（記録なし）', ()=>d.gotoDay('2026-01-05'));
    await step('振り返り（過去日・記録なし）', ()=>d.gotoScreen('reflect'));
    await step('振り返りで › 次の日', ()=>d.dayStep(1));
    await step('振り返りで右へ払う', ()=>d.swipeScreen(170,0));
    await step('振り返りからきょうへ', ()=>d.gotoDay(T));
    await step('呟きへ戻る（選択日は共有）', ()=>d.gotoScreen('murmur'));
  });

  /* ===== 2. スマホ：履歴・絵日記・画像ビューア ===== */
  await session('スマホ：履歴と絵日記', {view:'phone'}, async({page,d,step})=>{
    await step('履歴', ()=>d.gotoScreen('history'));
    await step('日の詳細（3 日前）', ()=>d.openDayDetail(D(-3)));
    await step('詳細を右へ払う（前の記録日）', ()=>d.swipeDetail(170));
    await step('詳細を左へ払う（もとの日へ）', ()=>d.swipeDetail(-170));
    await step('詳細を左へ払う（次の記録日）', ()=>d.swipeDetail(-170));
    await step('詳細をとじる', ()=>d.closeSheets());
    await step('この月の絵日記', ()=>d.openEnikki());
    await step('絵日記を取り込む（下絵と 2 枚に）', ()=>d.importImage('enikki', L.makePng(8,12,[200,120,90],'e.png')));
    await step('2 枚表示', ()=>d.selectEnikkiTab('duo'));
    await step('絵日記の画像ビューアをひらく', ()=>d.openImage());
    await step('画像ビューアをとじる', async()=>{ if((await d.uiState()).viewer) await d.closeViewer(); });
    await step('下絵のタブ', ()=>d.selectEnikkiTab('shitae'));
    await step('シートをとじる', ()=>d.closeSheets());
    await step('前の月', ()=>d.gotoMonth(YM(D(-25))));
    await step('前の月の絵日記', ()=>d.openEnikki());
    await step('とじて来月へ', async()=>{ await d.closeSheets(); await d.gotoMonth(YM(D(25))); });
  });

  /* ===== 3. スマホ：断る・何もしない分岐 ===== */
  const at=(ds,hm)=>new Date(ds+'T'+hm+':00+09:00').getTime();
  const legacyApp={version:3, exportedAt:1700000000000,
    messages:[{id:101,text:' 旧アプリの呟き ',timestamp:at(D(-2),'08:07')},{text:'id なし',timestamp:at(D(-40),'23:59')},{id:'x',text:'   '},{id:102,text:'同じ日',timestamp:at(D(-40),'07:00')}],
    dailyReflections:[{date:D(-40),wins:'できた',insights:'気づいた',updatedAt:123},{date:'bad',summary:'x'}],
    dailyRecords:[{},{}]};
  await session('スマホ：断る分岐', {view:'phone', clip:true}, async({page,d,step})=>{
    // つづきを結ぶ先に、もう文がある
    await step('3 日後のわたしへ文を出しておく', async()=>{ await d.gotoScreen('reflect'); await d.writeReflection('nav：振り返り'); await d.setDengonDest(D(3)); await d.writeDengon('nav：3 日後への文'); await d.saveReflection(); });
    await step('届いた文をひらいて、たたむ', async()=>{ await d.gotoScreen('murmur'); await d.openLetter(); await d.foldLetter(); await page.waitForTimeout(600); });
    await step('次に届いたこころみの文をひらく', ()=>d.openLetter());
    await step('こころみの結果をのこす', ()=>d.replyLetter('nav：やってみた'));
    await step('つづきを 3 日後へ結ぶ（すでに文があるので断られる）', ()=>d.relayLetter(3));
    await step('つづきを 7 日後へ結ぶ', ()=>d.relayLetter(7));
    // 空の便り
    await step('文箱：空のまま仕舞う（断られる）', async()=>{ await d.gotoScreen('fubako'); await d.tapSaveFubako('   '); });
    await step('文箱のシートをとじる', ()=>d.closeSheets());
    // 空のプロンプトの角度
    await step('設定：角度 d1 のプロンプトを空にする', async()=>{ await d.openSettings(); await d.editAngle('d1',{text:''}); await d.closeSheets(); });
    await step('うつろい：空の角度で読み解きを頼む（断られる）', async()=>{ await d.gotoScreen('utsuroi'); await d.setAngle('d1'); await d.tapInsight(); });
    await step('うつろい：記録の無い期間', async()=>{ await d.closeSheets(); await d.setAngle('base'); await d.setPeriod('custom',{from:'2020-01-01',to:'2020-01-07'}); });
    // 絵日記・下絵
    await step('履歴：記録の無い月の絵日記をAIへ（断られる）', async()=>{ await d.gotoScreen('history'); await d.gotoMonth('2026-01'); await d.openEnikki(); await d.shareEnikki(); });
    await step('履歴：来月の下絵を、願いが空のままAIへ（断られる）', async()=>{ await d.closeSheets(); await d.gotoMonth(YM(D(25))); await d.openEnikki(); await d.shareShitaeWish('  '); });
    await step('シートをとじて今月へ', async()=>{ await d.closeSheets(); await d.gotoMonth(YM(T)); });
    // 書き出し・バックアップ・復元
    await step('設定：記録の無い期間を書き出す（断られる）', async()=>{ await d.openSettings(); await d.tapExport('2020-01-01','2020-01-02'); });
    await step('設定：保存できない環境でバックアップ（コピーに切り替わる）', async()=>{
      await page.evaluate(()=>{ HTMLAnchorElement.prototype.click=function(){ throw new Error('no download'); }; });
      await d.tapBackup();
    });
    await step('設定：保存できない環境で書き出し（コピーに切り替わる）', ()=>d.tapExport(D(-9),T));
    await step('復元：ファイルを選んで、やめる（何も変わらない）', ()=>d.cancelRestore(L.jsonFile('legacy.json',legacyApp)));
    await step('復元：旧アプリ形式で上書き', async()=>{ const r=await d.restoreBackup(L.jsonFile('legacy.json',legacyApp),'overwrite'); await page.waitForTimeout(800); return r; });
    await step('上書きのあとの呟き（2 日前）', async()=>{ await d.closeSheets(); await d.gotoScreen('murmur'); await d.gotoDay(D(-2)); return {feed:await d.feedTexts()}; });
    await step('上書きのあとの振り返り（40 日前）', async()=>{ await d.gotoScreen('reflect'); await d.gotoDay(D(-40)); return {reflection:await d.reflectionValue()}; });
  });

  /* ===== 4. PC：キー操作と履歴の 2 分割 ===== */
  await session('PC：キー操作', {view:'pc'}, async({page,d,step})=>{
    const key=async k=>{ await page.keyboard.press(k); await page.waitForTimeout(450); };
    await step('起動（PC）', async()=>{});
    await step('← 前の日', async()=>{ await blur(page); await key('ArrowLeft'); });
    await step('← → →（きょうで止まる）', async()=>{ await key('ArrowLeft'); await key('ArrowRight'); await key('ArrowRight'); await key('ArrowRight'); });
    await step('N で呟きの入力欄へ', ()=>key('n'));
    await step('入力中の ← はめくらない', async()=>{ await page.keyboard.type('pc'); await key('ArrowLeft'); });
    await step('入力を消してフォーカスを外す', async()=>{ await page.keyboard.press('Backspace'); await page.keyboard.press('Delete'); await page.keyboard.press('Backspace'); await blur(page); });
    await step('履歴（2 分割・右にきょう）', ()=>d.gotoScreen('history'));
    await step('履歴で ←（前の記録日）', async()=>{ await blur(page); await key('ArrowLeft'); });
    await step('履歴で ← ← →', async()=>{ await key('ArrowLeft'); await key('ArrowLeft'); await key('ArrowRight'); });
    await step('カレンダーの日を押す（9 日前）', ()=>d.openDayDetail(D(-9)));
    await step('絵日記（右の欄）', ()=>d.openEnikki());
    await step('履歴から N（呟きへ移って入力欄）', async()=>{ await blur(page); await key('n'); });
    await step('振り返りで ←', async()=>{ await d.gotoScreen('reflect'); await blur(page); await key('ArrowLeft'); });
    await step('/ でことばで探す（新しい版だけ。改修前は何も起きない）', async()=>{ await d.gotoScreen('murmur'); await blur(page); await key('/'); });
    await step('Esc で探すのをやめる', ()=>key('Escape'));
    await step('文箱：便りをひらいて Esc', async()=>{ await d.gotoScreen('fubako'); await d.openFubako('f1'); await key('Escape'); await page.waitForTimeout(400); });
  });

  /* ===== 5. インストール案内 ===== */
  await session('インストール案内', {view:'phone', hint:true}, async({page,d,step})=>{
    await step('起動直後（案内は出ていない）', async()=>{});
    await step('ブラウザが追加できると知らせる → 少しして案内が出る', ()=>d.fireInstallPrompt());
    await step('「追加」を押す', async()=>({prompted:await d.tapInstallAdd(), seen:await page.evaluate(()=>localStorage.getItem('shiori:installHintSeen'))}));
  });

  fs.writeFileSync(path.join(outDir,'nav-trace.json'), JSON.stringify(trace,null,1)+'\n');
  await browser.close(); server.close();
  const n=Object.values(trace.sessions).reduce((a,s)=>a+s.length,0);
  if(errors.length){ console.log('ERRORS ('+errors.length+'):\n'+errors.join('\n')); process.exitCode=1; }
  else console.log('no page errors');
  console.log('done: nav ->', path.join(outDir,'nav-trace.json'), '('+n+' 手順)');
})().catch(e=>{ console.error(e); process.exit(1); });
