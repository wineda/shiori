/* 検証用ハーネス（開発時のみ）。時刻は固定（tools/lib.js）。実日付には依存しない。
   使い方:
     node tools/harness.js dump  <appDir> <outDir> [--seed=<dump.json>] [--driver=old|new]
     node tools/harness.js shots <appDir> <outDir> [--views=phone,tablet,pc] [--schemes=light,dark] [--motion=reduce] [--driver=old|new]

   dump : IndexedDB に種データを直接書いてからアプリを起動し、アプリ自身の移行・掃除・補完が
          走った後の IndexedDB 全内容を書き出す。
            <outDir>/dump.json        … いまの形の種（seed.js の buildSeed）
            <outDir>/dump-legacy.json … 古い形の種（buildLegacySeed）
          --seed を付けると、そのファイル（キー→値の JSON）だけを種にして <outDir>/dump.json を書く
          （新版で操作した後の dump を旧版に読ませる「前方互換」の確認に使う）。
   shots: スマホ 390x844(dsf2)・タブレット 768x1024・PC 1280x800 × 明/暗 で、全タブ＋主要シートを撮る。
          画面の操作はドライバ（tools/drivers/）経由。

   どちらも pageerror と console.error（gstatic 由来は除く）を集め、1件でもあれば終了コード 1。 */
const fs=require('fs'), path=require('path');
const L=require('./lib.js');
const {buildSeed, buildLegacySeed}=require('./seed.js');

const {pos,opt}=L.parseArgs(process.argv.slice(2));
const [mode='shots', appDir='.', outDir='shots']=pos;

async function runDump(browser, base, driver, errors){
  const jobs=opt.seed
    ? [{file:'dump.json', seed:JSON.parse(fs.readFileSync(opt.seed,'utf8')), label:'seed-file'}]
    : [{file:'dump.json', seed:buildSeed(L.TODAY), label:'standard'}, {file:'dump-legacy.json', seed:buildLegacySeed(L.TODAY), label:'legacy'}];
  for(const j of jobs){
    const ctx=await L.newContext(browser,{view:'phone',dsf:1});
    const page=await ctx.newPage();
    L.collectErrors(page, j.label, errors);
    await L.seedPage(page, base, j.seed);
    await page.goto(base+'/index.html');
    await driver.create(page).waitReady();
    const dump=await L.waitIdle(page);
    fs.writeFileSync(path.join(outDir,j.file), JSON.stringify(dump,null,1)+'\n');
    console.log(j.label+': '+Object.keys(dump).length+' keys -> '+path.join(outDir,j.file));
    await ctx.close();
  }
}

async function runShots(browser, base, driver, errors){
  const views=(opt.views||'phone,tablet,pc').split(',');
  const schemes=(opt.schemes||'light,dark').split(',');
  const seed=buildSeed(L.TODAY);
  const D=n=>L.shiftDay(L.TODAY,n);
  // 今日のいちばん新しい呟き（種データから求める。UI には依らない）
  const todayMurmurs=[...seed['journal:day:'+L.TODAY].murmurs].sort((a,b)=>b.ts-a.ts);
  for(const view of views) for(const scheme of schemes){
    const tag=view+'-'+scheme;
    const ctx=await L.newContext(browser,{view, colorScheme:scheme, reducedMotion:opt.motion==='reduce'?'reduce':'no-preference'});
    const page=await ctx.newPage();
    L.collectErrors(page, tag, errors);
    await L.seedPage(page, base, seed);
    await page.goto(base+'/index.html');
    const d=driver.create(page);
    await d.waitReady();
    const shot=async(n)=>{ await d.settle(); await page.screenshot({path:path.join(outDir,`${tag}-${n}.png`), animations:'disabled', caret:'hide'}); };
    const step=async(n,fn)=>{ try{ await fn(); await shot(n); }catch(e){ errors.push(tag+': '+n+': '+String(e&&e.message||e).split('\n')[0]); } };

    await step('01-murmur', async()=>{});
    await step('02-letter-open', async()=>{ await d.openLetter(); });
    await step('03-murmur-selected', async()=>{ await d.selectMurmur(todayMurmurs[0].id); });
    await step('04-reflect', async()=>{ await d.gotoScreen('reflect'); });
    await step('05-reflect-bottom', async()=>{ await d.scrollToBottom(); });
    await step('06-history', async()=>{ await d.gotoScreen('history'); });
    await step('07-history-detail', async()=>{ await d.openDayDetail(D(-1)); });
    await step('08-enikki', async()=>{ await d.closeSheets(); await d.openEnikki(); });
    await step('09-utsuroi', async()=>{ await d.closeSheets(); await d.gotoScreen('utsuroi'); });
    await step('10-ai-share', async()=>{ await d.openInsightBridge(); });
    await step('11-fubako', async()=>{ await d.closeSheets(); await d.gotoScreen('fubako'); });
    await step('12-fubako-note', async()=>{ await d.openFubako('f1'); });
    await step('13-settings', async()=>{ await d.closeSheets(); await d.openSettings(); });
    console.log(tag+': done');
    await ctx.close();
  }
}

(async()=>{
  fs.mkdirSync(outDir,{recursive:true});
  const server=await L.serve(appDir);
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await L.launch();
  const driver=L.pickDriver(appDir, opt.driver);
  const errors=[];
  console.log('mode='+mode+' app='+path.resolve(appDir)+' driver='+driver.name+' now='+L.FIXED_ISO+' tz='+L.TIMEZONE);
  try{
    if(mode==='dump') await runDump(browser, base, driver, errors);
    else if(mode==='shots') await runShots(browser, base, driver, errors);
    else throw new Error('unknown mode: '+mode);
  } finally { await browser.close(); server.close(); }
  if(errors.length){ console.log('ERRORS ('+errors.length+'):\n'+errors.join('\n')); process.exitCode=1; }
  else console.log('no page errors');
  console.log('done:', mode, '->', outDir);
})().catch(e=>{ console.error(e); process.exit(1); });
