/* Service Worker での入れ替えとオフライン起動の確認（開発時のみ）。
   使い方: node tools/sw-check.js <appDir> <outDir> [--from=<いま端末に入っている版のディレクトリ>] [--case=stale-sw|stale-index] [--driver=old|new]

   他の道具は Service Worker を止めて動かす。これだけは実際に動かして、次を確かめる：
     1. （--from があれば）古い版を開いて SW を入れる → 配信を新しい版に差し替えて開き直す
        → 新しい SW が一式を取り込み、古いキャッシュを消し、ページが新しい版に切り替わる
     2. キャッシュに SHELL が全部入っている
     3. 通信を切って開き直しても起動し、ページエラーが無い（import を含む全ファイルがキャッシュから出る）
     4. 入れ替えの前後で IndexedDB（記録）が変わらない
   --case は、配信の途中で index.html と service-worker.js の新旧がずれた状態（--from が要る）：
     stale-sw    … index.html などは新しいのに、service-worker.js だけ古いまま届く（CDN の持ち越し・更新の確認の失敗）。
                   古い SW が新しい index.html を自分のキャッシュに入れてしまう。
                   → 通信があれば新しい版で起動する／通信が無ければ「うまく開けませんでした」の知らせが出る（空の画面で止まらない）
                   → 新しい service-worker.js が届けば、ふつうに入れ替わる。どの段階でも記録は変わらない。
     stale-index … service-worker.js などは新しいのに、index.html だけ古いまま届く。
                   → 新しい SW は取り込みをやめ、古い版がそのまま動きつづける（通信が無くても）
                   → 新しい index.html が届けば、ふつうに入れ替わる。どの段階でも記録は変わらない。
   結果は <outDir>/sw-trace.json。どれかが崩れたら終了コード 1。 */
const fs=require('fs'), path=require('path');
const L=require('./lib.js');
const {buildSeed}=require('./seed.js');

const {pos,opt}=L.parseArgs(process.argv.slice(2));
const [appDir='.', outDir='out-sw']=pos;
const CASE=opt.case||null;
if(CASE&&!['stale-sw','stale-index'].includes(CASE)){ console.error('--case は stale-sw か stale-index'); process.exit(1); }
if(CASE&&!opt.from){ console.error('--case には --from（いま端末に入っている版）が要る'); process.exit(1); }

function readSW(dir){
  const sw=fs.readFileSync(path.join(dir,'service-worker.js'),'utf8');
  const cache=(sw.match(/const\s+CACHE\s*=\s*['"]([^'"]+)['"]/)||[])[1];
  const body=(sw.match(/const\s+SHELL\s*=\s*\[([\s\S]*?)\];/)||[])[1]||'';
  const shell=[...body.matchAll(/['"]([^'"]+)['"]/g)].map(m=>m[1]);
  return {cache, shell};
}

(async()=>{
  fs.mkdirSync(outDir,{recursive:true});
  const target=readSW(appDir);
  const server=await L.serve(opt.from||appDir);
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await L.launch();
  const ctx=await L.newContext(browser,{view:'phone', dsf:1, serviceWorkers:'allow'});
  const page=await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errors=[], problems=[];
  // 通信を切っている間・版がずれている間の読み込み失敗は、起きて当然なので数えない（その間は expectFail を立てる）
  let expectFail=false;
  const rawErrors=[];
  L.collectErrors(page, 'sw', rawErrors);
  const takeErrors=()=>{ const e=rawErrors.splice(0); if(!expectFail) errors.push(...e); };
  let lastNav=Date.now();
  page.on('framenavigated', f=>{ if(f===page.mainFrame()) lastNav=Date.now(); });
  const trace={app:path.resolve(appDir), from:opt.from?path.resolve(opt.from):null, case:CASE, steps:[]};
  const note=(name, data)=>{ takeErrors(); trace.steps.push({name, ...data}); console.log('  '+name+' … '+JSON.stringify(data).slice(0,260)); };

  // キャッシュの名前と、その中身（オリジンからの相対パス）
  const cacheState=()=>page.evaluate(async()=>{
    const out={};
    for(const k of await caches.keys()){
      const c=await caches.open(k);
      out[k]=(await c.keys()).map(r=>new URL(r.url).pathname).sort();
    }
    return out;
  });
  const controller=()=>page.evaluate(()=>navigator.serviceWorker.controller?navigator.serviceWorker.controller.scriptURL:null);
  const waitCache=(name)=>page.waitForFunction(async(name)=>{
    const ks=await caches.keys();
    return ks.length===1 && ks[0]===name && !!navigator.serviceWorker.controller;
  }, name, {timeout:30000, polling:200});
  // いま動いているのはどちらの版か：新しい版は window.__fumi を公開している（入口のファイル名には依らない）
  const version=()=>page.evaluate(()=>window.__fumi?'new':([...document.scripts].some(s=>s.getAttribute('src'))?'old':'none'));
  const isNewApp=fs.existsSync(path.join(appDir,'js','main.js'));
  const open=async(dir, drv)=>{
    const d=L.pickDriver(dir, drv).create(page);
    await d.waitReady();
    return d;
  };
  // 新しい SW が有効になると、ページは自分で一度だけ読み直す。キャッシュが入れ替わり、読み直しが止むのを待つ。
  const waitSwitched=async()=>{
    for(let i=0;;i++){
      if(i>150) throw new Error('新しい版に入れ替わらない');
      await page.waitForTimeout(200);
      const ok=await page.evaluate(async(name)=>{
        const ks=await caches.keys();
        return ks.length===1 && ks[0]===name && !!navigator.serviceWorker.controller && document.readyState==='complete';
      }, target.cache).catch(()=>false);
      if(ok && Date.now()-lastNav>2000) break;
    }
  };
  const sameData=(label, a, b)=>{ const df=L.diff(a, b, 300); if(df.length) problems.push(label+'で IndexedDB が変わった: '+df.length+' 件'); return df; };

  await L.seedPage(page, base, buildSeed(L.TODAY));
  const seeded=await L.dumpIDB(page);
  let before=null;

  if(opt.from){
    const old=readSW(opt.from);
    await page.goto(base+'/index.html');
    await open(opt.from, 'old');
    await waitCache(old.cache);
    before=await L.waitIdle(page);
    note('古い版を開いた（SW が入った）', {cache:Object.keys(await cacheState()), version:await version()});
    if(JSON.stringify(old.shell)===JSON.stringify(target.shell) && old.cache===target.cache) problems.push('--from と同じ版を渡している（入れ替えにならない）');

    if(CASE==='stale-sw'){
      /* index.html などは新しいのに、service-worker.js だけ古いまま届く */
      server.setRoot(appDir);
      server.setOverride(p=>p==='/service-worker.js'?opt.from:null);
      expectFail=true;
      await page.reload();
      // 古い SW が、裏で取った新しい index.html を自分のキャッシュに入れるのを待つ
      await page.waitForFunction(async()=>{
        for(const k of await caches.keys()){ const r=await (await caches.open(k)).match('./index.html'); if(r&&/js\/main\.js/.test(await r.text())) return true; }
        return false;
      }, null, {timeout:15000, polling:200});
      await page.waitForTimeout(500);
      note('service-worker.js だけ古いまま、新しい版が配信された', {cache:Object.keys(await cacheState()), version:await version()});
      // そのまま通信が切れた：入口の JS がキャッシュに無い。空の画面で止まらず、知らせが出ること
      await ctx.setOffline(true);
      await page.reload().catch(()=>{});
      await page.waitForFunction(()=>{ const b=document.getElementById('bootFail'); return !!window.__fumi||(!!b&&!b.hidden); }, null, {timeout:15000}).catch(()=>{});
      const off=await page.evaluate(()=>{ const b=document.getElementById('bootFail'), a=document.getElementById('app'); return {booted:!!window.__fumi, notice:!!b&&!b.hidden&&b.getClientRects().length>0, noticeText:b?b.textContent.replace(/\s+/g,' ').trim():null, appShown:!!a&&a.getClientRects().length>0}; });
      const offData=await L.dumpIDB(page);
      note('通信を切って開き直した（版が混ざった状態）', {...off, dataDiff:sameData('版が混ざった状態のオフライン', before, offData)});
      if(!off.booted && !off.notice) problems.push('版が混ざった状態のオフラインで、空の画面のまま止まる（知らせが出ない）');
      if(!off.booted && off.appShown) problems.push('版が混ざった状態のオフラインで、動かない画面が出たまま');
      // 通信が戻った（service-worker.js はまだ古い）：古い SW の下でも、新しい版が通信から読めて起動すること
      await ctx.setOffline(false);
      await page.reload();
      await open(appDir, opt.driver);
      const mixed=await L.waitIdle(page);
      note('通信が戻った（service-worker.js はまだ古い）', {version:await version(), cache:Object.keys(await cacheState()), dataDiff:sameData('古い SW の下での起動', before, mixed)});
      if(isNewApp && (await version())!=='new') problems.push('古い SW の下で、新しい版が起動していない');
      takeErrors(); expectFail=false;
      // 新しい service-worker.js も届いた：ふつうに入れ替わる
      server.setOverride(null);
      await page.reload();
      await waitSwitched();
    } else if(CASE==='stale-index'){
      /* service-worker.js などは新しいのに、index.html だけ古いまま届く */
      server.setRoot(appDir);
      server.setOverride(p=>p==='/index.html'?opt.from:null);
      expectFail=true;
      server.hits.length=0;
      await page.reload();
      await open(opt.from, 'old');
      // 新しい SW の取り込みが試みられ（SHELL の最後のファイルまで取りに来る）、やめになるのを待つ
      const lastShell=target.shell[target.shell.length-1].replace(/^\.\//,'/');
      for(let i=0; !(server.hits.includes('/service-worker.js')&&server.hits.includes(lastShell)); i++){
        if(i>100) throw new Error('新しい SW の取り込みが始まらない');
        await page.waitForTimeout(200);
      }
      await page.waitForFunction(async()=>{ const r=await navigator.serviceWorker.getRegistration(); return !!r&&!r.installing; }, null, {timeout:15000, polling:200});
      await page.waitForTimeout(500);
      const reg=await page.evaluate(async()=>{ const r=await navigator.serviceWorker.getRegistration(); return {installing:!!r.installing, waiting:!!r.waiting, active:!!r.active}; });
      const cs=await cacheState();
      const idx=await page.evaluate(async(name)=>{ const r=await (await caches.open(name)).match('./index.html'); return r?(/js\/main\.js/.test(await r.text())?'new':'old'):'none'; }, old.cache);
      const held=await L.waitIdle(page);
      note('index.html だけ古いまま、新しい版が配信された', {registration:reg, cache:Object.keys(cs), oldCacheIndex:idx, version:await version(), dataDiff:sameData('取り込みをやめた状態', before, held)});
      if(reg.waiting||reg.installing) problems.push('古い index.html のまま、新しい SW が取り込まれた');
      if(!cs[old.cache]) problems.push('古い版のキャッシュが消えた（新しい SW が有効になっている）');
      if((await version())!=='old') problems.push('古い版が動きつづけていない');
      // その状態で通信が切れても、古い版がそのまま起動すること
      await ctx.setOffline(true);
      await page.reload();
      let ok=true;
      try{ await open(opt.from, 'old'); }catch(e){ ok=false; problems.push('取り込みをやめた状態のオフラインで、古い版が起動しない'); }
      note('通信を切って開き直した（古い版のまま）', {booted:ok, version:await version().catch(()=>null), dataDiff:ok?sameData('取り込みをやめた状態のオフライン', before, await L.waitIdle(page)):null});
      await ctx.setOffline(false);
      takeErrors(); expectFail=false;
      // 新しい index.html も届いた：ふつうに入れ替わる
      server.setOverride(null);
      await page.reload();
      await waitSwitched();
    } else {
      // 配信を新しい版へ。開き直すと、古い SW が古い画面を返しつつ、裏で新しい SW が入る。
      server.setRoot(appDir);
      await page.reload();
      await waitSwitched();
    }
    await open(appDir, opt.driver);
    const after=await L.waitIdle(page);
    const df=sameData('入れ替えの前後', before, after);
    note('新しい版に入れ替わった', {cache:Object.keys(await cacheState()), version:await version(), dataDiff:df});
    if(isNewApp && (await version())!=='new') problems.push('ページが新しい版に切り替わっていない');
  } else {
    await page.goto(base+'/index.html');
    await open(appDir, opt.driver);
    await waitCache(target.cache);
    note('はじめて開いた（SW が入った）', {cache:Object.keys(await cacheState()), version:await version()});
  }

  // キャッシュの中身と SHELL の突き合わせ
  const cs=await cacheState();
  const have=new Set(cs[target.cache]||[]);
  const want=target.shell.map(s=>s.replace(/^\.\//,'/'));
  const missing=want.filter(p=>!have.has(p));
  note('キャッシュの中身', {cache:target.cache, entries:have.size, shell:want.length, missing});
  if(Object.keys(cs).length!==1) problems.push('キャッシュが1つになっていない: '+Object.keys(cs).join(', '));
  if(missing.length) problems.push('SHELL のうちキャッシュに無いもの: '+missing.join(', '));

  // 通信を切って開き直す
  const online=await L.waitIdle(page);
  const failed=[];
  page.on('requestfailed', r=>{ if(r.url().startsWith(base)) failed.push(new URL(r.url()).pathname); });
  await ctx.setOffline(true);
  await page.reload();
  let offlineOk=true;
  try{ await open(appDir, opt.driver); }catch(e){ offlineOk=false; problems.push('オフラインで起動しない: '+String(e.message).split('\n')[0]); }
  const offline=offlineOk?await L.waitIdle(page):null;
  const dfOff=offline?L.diff(online, offline, 300):null;
  note('通信を切って開き直した', {booted:offlineOk, controller:await controller().catch(()=>null), failedRequests:failed, dataDiff:dfOff});
  if(failed.length) problems.push('オフラインで読めなかったファイル: '+failed.join(', '));
  if(dfOff&&dfOff.length) problems.push('オフラインの開き直しで IndexedDB が変わった');
  trace.seedKeys=Object.keys(seeded).length;

  fs.writeFileSync(path.join(outDir,'sw-trace.json'), JSON.stringify(trace,null,1)+'\n');
  await browser.close(); server.close();
  for(const p of problems) console.log('NG: '+p);
  if(errors.length) console.log('ERRORS ('+errors.length+'):\n'+errors.join('\n')); else console.log('no page errors');
  console.log((problems.length||errors.length)?'NG: sw-check':'OK: sw-check'+(CASE?'（'+CASE+'）':'')+'（'+target.cache+'・SHELL '+want.length+' 件がキャッシュにあり、オフラインで起動）');
  process.exit((problems.length||errors.length)?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
