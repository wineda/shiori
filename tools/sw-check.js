/* Service Worker での入れ替えとオフライン起動の確認（開発時のみ）。
   使い方: node tools/sw-check.js <appDir> <outDir> [--from=<いま端末に入っている版のディレクトリ>] [--driver=old|new]

   他の道具は Service Worker を止めて動かす。これだけは実際に動かして、次を確かめる：
     1. （--from があれば）古い版を開いて SW を入れる → 配信を新しい版に差し替えて開き直す
        → 新しい SW が一式を取り込み、古いキャッシュを消し、ページが新しい版に切り替わる
     2. キャッシュに SHELL が全部入っている
     3. 通信を切って開き直しても起動し、ページエラーが無い（import を含む全ファイルがキャッシュから出る）
     4. 入れ替えの前後で IndexedDB（記録）が変わらない
   結果は <outDir>/sw-trace.json。どれかが崩れたら終了コード 1。 */
const fs=require('fs'), path=require('path');
const L=require('./lib.js');
const {buildSeed}=require('./seed.js');

const {pos,opt}=L.parseArgs(process.argv.slice(2));
const [appDir='.', outDir='out-sw']=pos;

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
  L.collectErrors(page, 'sw', errors);
  let lastNav=Date.now(), navs=0;
  page.on('framenavigated', f=>{ if(f===page.mainFrame()){ lastNav=Date.now(); navs++; } });
  const trace={app:path.resolve(appDir), from:opt.from?path.resolve(opt.from):null, steps:[]};
  const note=(name, data)=>{ trace.steps.push({name, ...data}); console.log('  '+name+' … '+JSON.stringify(data).slice(0,200)); };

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
  // ページの種類（どの入口の JS で動いているか）
  const entry=()=>page.evaluate(()=>[...document.scripts].map(s=>s.getAttribute('src')).filter(Boolean));
  const open=async(dir, drv)=>{
    const d=L.pickDriver(dir, drv).create(page);
    await d.waitReady();
    return d;
  };

  await L.seedPage(page, base, buildSeed(L.TODAY));
  const seeded=await L.dumpIDB(page);

  if(opt.from){
    const old=readSW(opt.from);
    await page.goto(base+'/index.html');
    await open(opt.from, 'old');
    await waitCache(old.cache);
    const before=await L.waitIdle(page);
    note('古い版を開いた（SW が入った）', {cache:Object.keys(await cacheState()), entry:await entry()});
    // 配信を新しい版へ。開き直すと、古い SW が古い画面を返しつつ、裏で新しい SW が入る。
    server.setRoot(appDir);
    await page.reload();
    // 新しい SW が有効になると、ページは自分で一度だけ読み直す。キャッシュが入れ替わり、読み直しが止むのを待つ。
    for(let i=0;;i++){
      if(i>150) throw new Error('新しい版に入れ替わらない');
      await page.waitForTimeout(200);
      const ok=await page.evaluate(async(name)=>{
        const ks=await caches.keys();
        return ks.length===1 && ks[0]===name && !!navigator.serviceWorker.controller && document.readyState==='complete';
      }, target.cache).catch(()=>false);
      if(ok && Date.now()-lastNav>2000) break;
    }
    await open(appDir, opt.driver);
    const after=await L.waitIdle(page);
    const df=L.diff(before, after, 300);
    note('新しい版に入れ替わった', {cache:Object.keys(await cacheState()), entry:await entry(), dataDiff:df});
    if(!(await entry()).includes('js/main.js') && fs.existsSync(path.join(appDir,'js','main.js'))) problems.push('ページが新しい版に切り替わっていない');
    if(df.length) problems.push('入れ替えの前後で IndexedDB が変わった: '+df.length+' 件');
    if(JSON.stringify(old.shell)===JSON.stringify(target.shell) && old.cache===target.cache) problems.push('--from と同じ版を渡している（入れ替えにならない）');
  } else {
    await page.goto(base+'/index.html');
    await open(appDir, opt.driver);
    await waitCache(target.cache);
    note('はじめて開いた（SW が入った）', {cache:Object.keys(await cacheState()), entry:await entry()});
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
  console.log((problems.length||errors.length)?'NG: sw-check':'OK: sw-check（'+target.cache+'・SHELL '+want.length+' 件がキャッシュにあり、オフラインで起動）');
  process.exit((problems.length||errors.length)?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
