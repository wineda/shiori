/* 検証用ハーネス（開発時のみ）。
   使い方: node tools/harness.js <shots|dump> <appDir> <outDir>
   - appDir を静的配信し、IndexedDB に種データを直接書き込んでからアプリを起動する。
   - shots: スマホ／PCの各画面のスクリーンショットを outDir に保存。
   - dump : 起動後（アプリ自身の移行・正規化が走った後）の IndexedDB 全内容を
            outDir/dump.json に保存。旧版と新版で突き合わせれば互換性を確かめられる。 */
const http=require('http'), fs=require('fs'), path=require('path');
const {chromium}=require('playwright');
const {buildSeed}=require('./seed.js');

const [,, mode='shots', appDir='.', outDir='shots']=process.argv;
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml'};

function serve(dir){
  return new Promise(res=>{
    const s=http.createServer((req,rsp)=>{
      let p=decodeURIComponent(req.url.split('?')[0]); if(p.endsWith('/')) p+='index.html';
      const f=path.join(dir,p);
      if(!f.startsWith(path.resolve(dir))||!fs.existsSync(f)||fs.statSync(f).isDirectory()){ rsp.writeHead(404); rsp.end('nf'); return; }
      rsp.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});
      fs.createReadStream(f).pipe(rsp);
    }).listen(0,'127.0.0.1',()=>res(s));
  });
}
function fmtKey(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }

async function seedPage(page, base, seed){
  // アプリを起動させずに同一オリジンへ入り、IndexedDB に直接書く（アプリのコードを経由しない）
  await page.goto(base+'/manifest.webmanifest');
  await page.evaluate(async(seed)=>{
    await new Promise((res,rej)=>{ const r=indexedDB.deleteDatabase('shiori'); r.onsuccess=res; r.onerror=rej; r.onblocked=res; });
    const db=await new Promise((res,rej)=>{ const r=indexedDB.open('shiori',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
    await new Promise((res,rej)=>{ const tx=db.transaction('kv','readwrite'); const os=tx.objectStore('kv'); for(const k in seed) os.put(seed[k],k); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); });
    db.close();
    try{ localStorage.setItem('shiori:installHintSeen','1'); }catch(e){}
  }, seed);
}
async function dumpIDB(page){
  return page.evaluate(async()=>{
    const db=await new Promise((res,rej)=>{ const r=indexedDB.open('shiori'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
    const out={};
    await new Promise((res,rej)=>{ const tx=db.transaction('kv','readonly'); const os=tx.objectStore('kv'); const rq=os.openCursor(); rq.onsuccess=()=>{ const c=rq.result; if(c){ out[c.key]=c.value; c.continue(); } }; tx.oncomplete=res; tx.onerror=()=>rej(tx.error); });
    db.close(); return out;
  });
}
async function boot(page, base){
  await page.goto(base+'/index.html');
  await page.waitForFunction(()=>document.querySelector('#todayDate') && document.querySelector('#todayDate').textContent.trim()!=='—', null, {timeout:15000}).catch(()=>{});
  await page.evaluate(()=>document.fonts && document.fonts.ready);
  await page.waitForTimeout(600);
}

(async()=>{
  fs.mkdirSync(outDir,{recursive:true});
  const server=await serve(path.resolve(appDir));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch();
  const seed=buildSeed(fmtKey(new Date()));
  const errors=[];
  const VIEWS=mode==='dump' ? [{name:'m',viewport:{width:390,height:844},dsf:1,mobile:true}]
    : [{name:'m',viewport:{width:390,height:844},dsf:2,mobile:true},{name:'pc',viewport:{width:1280,height:800},dsf:1,mobile:false}];
  for(const v of VIEWS){
    const ctx=await browser.newContext({viewport:v.viewport, deviceScaleFactor:v.dsf, isMobile:v.mobile, hasTouch:v.mobile, serviceWorkers:'block', locale:'ja-JP'});
    const page=await ctx.newPage();
    page.on('pageerror',e=>errors.push(v.name+': '+e.message));
    page.on('console',msg=>{ if(msg.type()==='error' && !/gstatic|ERR_|Failed to load resource/.test(msg.text())) errors.push(v.name+' console: '+msg.text()); });
    await seedPage(page, base, seed);
    await boot(page, base);
    if(mode==='dump'){
      fs.writeFileSync(path.join(outDir,'dump.json'), JSON.stringify(await dumpIDB(page),null,1));
    } else {
      const shot=async(n)=>{ await page.waitForTimeout(450); await page.screenshot({path:path.join(outDir,`${v.name}-${n}.png`)}); };
      const nav=async(s)=>{ await page.click(`.nav button[data-screen="${s}"]`); };
      await shot('01-murmur');
      const closed=page.locator('#dgClosed'); if(await closed.isVisible().catch(()=>false)){ await closed.click(); await shot('02-murmur-letter-open'); }
      const item=page.locator('#murmurFeed .m-item, #murmurFeed [data-id]').first();
      if(await item.count()){ await item.click().catch(()=>{}); await shot('03-murmur-selected'); await page.keyboard.press('Escape').catch(()=>{}); }
      await nav('reflect'); await shot('04-reflect');
      await page.evaluate(()=>{ const s=document.querySelector('#screen-reflect'); if(s) s.scrollTop=s.scrollHeight; window.scrollTo(0,document.body.scrollHeight); }); await shot('05-reflect-bottom');
      await nav('history'); await shot('06-history');
      if(v.mobile){ const cell=page.locator('#calGrid .has, #calGrid [data-ds]').first(); if(await cell.count()){ await cell.click().catch(()=>{}); await shot('07-history-detail'); await page.locator('#overlay').click({position:{x:10,y:10}}).catch(()=>{}); await page.waitForTimeout(300); } }
      await nav('utsuroi'); await shot('08-utsuroi');
      await nav('fubako'); await shot('09-fubako');
      const card=page.locator('#fbList .fb-card').first(); if(await card.count()){ await card.click(); await shot('10-fubako-note'); await page.locator('#overlay').click({position:{x:10,y:10}}).catch(()=>{}); await page.waitForTimeout(300); }
      await page.click('#openSettings').catch(()=>{}); await shot('11-settings');
    }
    await ctx.close();
  }
  await browser.close(); server.close();
  if(errors.length){ console.log('ERRORS:\n'+errors.join('\n')); } else console.log('no page errors');
  console.log('done:', mode, '->', outDir);
})().catch(e=>{ console.error(e); process.exit(1); });
