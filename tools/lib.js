/* 検証ツールの共通部品（開発時のみ・アプリ本体からは読み込まない）。
   - 時刻は Playwright の clock で固定する（実日付に依存しない）。タイムゾーンも固定。
   - 種データは「固定した今日」からの相対日付で作る（tools/seed.js）。
   - www.gstatic.com（Firebase）は必ず遮断する。同期は「準備できません」になるのが正常。 */
const http=require('http'), fs=require('fs'), path=require('path'), zlib=require('zlib'), crypto=require('crypto');
const {chromium}=require('playwright');

// 固定する「いま」。2026-12-12（土）21:10 日本時間。種データの時刻（〜15:48）より後。
const TIMEZONE='Asia/Tokyo';
// Node 側（種データの時刻計算）もブラウザと同じタイムゾーンにそろえる。seed.js より先に読み込むこと。
process.env.TZ=TIMEZONE;
const FIXED_ISO='2026-12-12T21:10:00+09:00';
const FIXED_NOW=new Date(FIXED_ISO).getTime();
const TODAY='2026-12-12';

const VIEWS={
  phone:  {name:'phone',  viewport:{width:390,height:844},  deviceScaleFactor:2, isMobile:true,  hasTouch:true},
  tablet: {name:'tablet', viewport:{width:768,height:1024}, deviceScaleFactor:1, isMobile:true,  hasTouch:true},
  pc:     {name:'pc',     viewport:{width:1280,height:800}, deviceScaleFactor:1, isMobile:false, hasTouch:false},
  // 崩れやすい幅の確認用（既定の撮影には入れない。harness shots --views=small,land）
  small:  {name:'small',  viewport:{width:320,height:568},  deviceScaleFactor:2, isMobile:true,  hasTouch:true},
  land:   {name:'land',   viewport:{width:844,height:390},  deviceScaleFactor:2, isMobile:true,  hasTouch:true},
  wide:   {name:'wide',   viewport:{width:1440,height:900}, deviceScaleFactor:1, isMobile:false, hasTouch:false},
};

const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.md':'text/markdown; charset=utf-8'};

// 静的サーバー。返り値の server で、配信の中身を途中で変えられる（版の入れ替えの確認用）：
//   server.setRoot(dir)        配信するディレクトリを差し替える
//   server.setOverride(fn)     fn(パス) がディレクトリを返したら、そのファイルだけそこから出す（index.html だけ古い、など）
//   server.hits                受けたリクエストのパス（順に）
function serve(dir){
  let root=path.resolve(dir), override=null;
  return new Promise(res=>{
    const s=http.createServer((req,rsp)=>{
      let p=decodeURIComponent(req.url.split('?')[0]); if(p.endsWith('/')) p+='index.html';
      s.hits.push(p);
      const alt=override?override(p):null;
      const base=alt?path.resolve(alt):root;
      const f=path.join(base,p);
      if(!f.startsWith(base)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){ rsp.writeHead(404); rsp.end('nf'); return; }
      rsp.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});
      fs.createReadStream(f).pipe(rsp);
    }).listen(0,'127.0.0.1',()=>res(s));
    s.hits=[];
    s.setRoot=d=>{ root=path.resolve(d); };
    s.setOverride=fn=>{ override=fn||null; };
  });
}

/* ブラウザの起動。--disable-partial-raster は撮影を決定的にするため：
   部分ラスタ（タイルの一部だけ描き直す）が有効だと、スクロールやアニメーションの後に
   縁のアンチエイリアスが ±1 階調ぶれ、同じ版を2回撮っても画素が一致しないことがある（実測）。 */
function launch(){ return chromium.launch({args:['--disable-partial-raster']}); }

function fmtKey(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function shiftDay(base,n){ const [y,m,d]=base.split('-').map(Number); return fmtKey(new Date(y,m-1,d+n)); }

/* 時刻・タイムゾーン・言語を固定したコンテキストを作る。
   opts: {view:'phone'|'tablet'|'pc', colorScheme:'light'|'dark', reducedMotion:'reduce'|'no-preference', dsf:数値（省略時は VIEWS の値）,
          serviceWorkers:'allow'（省略時は 'block'。Service Worker を動かすのは sw-check だけ）} */
async function newContext(browser, opts){
  opts=opts||{};
  const v=VIEWS[opts.view||'phone'];
  const ctx=await browser.newContext({
    viewport:v.viewport, deviceScaleFactor:opts.dsf||v.deviceScaleFactor, isMobile:v.isMobile, hasTouch:v.hasTouch,
    serviceWorkers:opts.serviceWorkers||'block', locale:'ja-JP', timezoneId:TIMEZONE, colorScheme:opts.colorScheme||'light',
    reducedMotion:opts.reducedMotion||'no-preference',
    acceptDownloads:true
  });
  // Firebase（gstatic）は即座に失敗させる。環境のネットワーク事情で結果や所要時間がぶれないように。
  await ctx.route(/^https:\/\/www\.gstatic\.com\//, r=>r.abort());
  await ctx.clock.setFixedTime(FIXED_NOW);
  ctx.__now=FIXED_NOW;
  return ctx;
}
// 固定時刻を ms だけ進める（タイマーは実時間で流れ続ける。Date.now() だけが決まった値になる）。
async function advance(ctx, ms){ ctx.__now+=ms; await ctx.clock.setFixedTime(ctx.__now); return ctx.__now; }

// クリップボードへ書かれた文面（AI へ渡すお願い文など）を cb へ渡す。navigator.share は無いものとする。ページを開く前に呼ぶ。
async function watchClipboard(page, cb){
  await page.exposeFunction('__clipSeen', cb);
  await page.addInitScript(()=>{
    const clip={writeText:async(t)=>{ await window.__clipSeen(String(t)); }, readText:async()=>''};
    try{ Object.defineProperty(navigator,'clipboard',{configurable:true, get:()=>clip}); }catch(e){}
    try{ Object.defineProperty(navigator,'share',{configurable:true, value:undefined}); }catch(e){}
  });
}

/* pageerror・console.error・同一オリジンの 4xx / 5xx を集める。
   数えないのは www.gstatic.com（Firebase。必ず遮断している）の読み込み失敗だけ。
   自分のファイル（フォント・アイコン・JS で組み立てた URL）の 404 は、ここで失敗になる。 */
const GSTATIC=/^https:\/\/www\.gstatic\.com\//;
function collectErrors(page, label, errors){
  page.on('pageerror',e=>errors.push(label+': pageerror: '+e.message));
  page.on('console',msg=>{
    if(msg.type()!=='error') return;
    const t=msg.text(), url=(msg.location()||{}).url||'';
    if(GSTATIC.test(url)||/www\.gstatic\.com/.test(t)) return;
    errors.push(label+': console.error: '+t+(url?' ('+url+')':''));
  });
  page.on('response',r=>{
    if(r.status()<400) return;
    let same=false;
    try{ same=new URL(r.url()).origin===new URL(page.url()).origin; }catch(e){}
    if(same) errors.push(label+': HTTP '+r.status()+': '+r.url());
  });
}

/* アプリを起動させずに同一オリジンへ入り、IndexedDB に直接書く（アプリのコードを経由しない）。
   localStorage も空にし、インストール案内を出さない印だけ立てる。
   環境変数 FUMI_LANG=en を付けると、表示言語を英語にして起動する（撮影用。例：FUMI_LANG=en node tools/harness.js shots . out --only=03,05）。
   verify・ops などの golden は日本語の文言で比べるので、付けずに回す。 */
async function seedPage(page, base, seed, ls){
  if(process.env.FUMI_LANG==='en') ls=Object.assign({'fumi:lang':'en'}, ls||{});
  await page.goto(base+'/manifest.webmanifest');
  await page.evaluate(async({seed,ls})=>{
    await new Promise((res,rej)=>{ const r=indexedDB.deleteDatabase('shiori'); r.onsuccess=res; r.onerror=rej; r.onblocked=res; });
    const db=await new Promise((res,rej)=>{ const r=indexedDB.open('shiori',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
    await new Promise((res,rej)=>{ const tx=db.transaction('kv','readwrite'); const os=tx.objectStore('kv'); for(const k in seed) os.put(seed[k],k); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); });
    db.close();
    localStorage.clear();
    localStorage.setItem('shiori:installHintSeen','1');
    for(const k in (ls||{})) localStorage.setItem(k, ls[k]);
  }, {seed:seed||{}, ls:ls||{}});
}
async function dumpIDB(page){
  return page.evaluate(async()=>{
    const db=await new Promise((res,rej)=>{ const r=indexedDB.open('shiori'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
    const out={};
    await new Promise((res,rej)=>{ const tx=db.transaction('kv','readonly'); const os=tx.objectStore('kv'); const rq=os.openCursor(); rq.onsuccess=()=>{ const c=rq.result; if(c){ out[c.key]=c.value; c.continue(); } }; tx.oncomplete=res; tx.onerror=()=>rej(tx.error); });
    db.close(); return out;
  });
}
async function dumpLS(page){
  return page.evaluate(()=>{ const o={}; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); o[k]=localStorage.getItem(k); } return o; });
}

// キー順に依らない文字列化と差分（compat.js・ops.js で共用）。
function stable(x){
  if(Array.isArray(x)) return '['+x.map(stable).join(',')+']';
  if(x&&typeof x==='object') return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';
  return JSON.stringify(x);
}
// 長い値（画像の data URL など）は先頭＋長さ＋ハッシュにして、差分を読める大きさに保つ。
function brief(x, max){
  const s=stable(x); max=max||160;
  return s.length>max ? s.slice(0,max)+'…（全'+s.length+'文字 sha1:'+crypto.createHash('sha1').update(s).digest('hex').slice(0,12)+'）' : s;
}
function diff(A, B, max){
  const out=[];
  (function walk(p,x,y){
    if(stable(x)===stable(y)) return;
    if(x&&y&&typeof x==='object'&&typeof y==='object'&&Array.isArray(x)===Array.isArray(y)){
      for(const k of new Set([...Object.keys(x),...Object.keys(y)])){
        if(!(k in x)) out.push('+ '+p+'.'+k+' = '+brief(y[k],max));
        else if(!(k in y)) out.push('- '+p+'.'+k+' (was '+brief(x[k],max)+')');
        else walk(p+'.'+k, x[k], y[k]);
      }
    } else out.push('~ '+p+': '+brief(x,max)+' -> '+brief(y,max));
  })('',A,B);
  return out;
}

/* IndexedDB の内容が落ち着くまで待つ（非同期の保存が終わったことを、UI に依らず確かめる）。
   150ms おきに全内容を取り、2回続けて同じなら落ち着いたとみなす。 */
async function waitIdle(page, minMs){
  await page.waitForTimeout(minMs||150);
  let prev=stable(await dumpIDB(page));
  for(let i=0;i<40;i++){
    await page.waitForTimeout(150);
    const cur=stable(await dumpIDB(page));
    if(cur===prev) return JSON.parse(cur);
    prev=cur;
  }
  throw new Error('IndexedDB が落ち着きません');
}

// 単色の小さな PNG を作る（画像取り込みの確認用）。{name,mimeType,buffer} を返す。
function makePng(w,h,rgb,name){
  const chunk=(type,data)=>{ const len=Buffer.alloc(4); len.writeUInt32BE(data.length); const td=Buffer.concat([Buffer.from(type,'ascii'),data]); const crc=Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td)>>>0); return Buffer.concat([len,td,crc]); };
  const ihdr=Buffer.alloc(13); ihdr.writeUInt32BE(w,0); ihdr.writeUInt32BE(h,4); ihdr[8]=8; ihdr[9]=2;
  const line=Buffer.concat([Buffer.from([0]), Buffer.concat(Array.from({length:w},()=>Buffer.from(rgb)))]);
  const raw=Buffer.concat(Array.from({length:h},()=>line));
  const buffer=Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]), chunk('IHDR',ihdr), chunk('IDAT',zlib.deflateSync(raw)), chunk('IEND',Buffer.alloc(0))]);
  return {name:name||'image.png', mimeType:'image/png', buffer};
}
const jsonFile=(name,obj)=>({name, mimeType:'application/json', buffer:Buffer.from(typeof obj==='string'?obj:JSON.stringify(obj),'utf8')});

// ドライバ（UI を操作する関数群）を選ぶ。既定：js/main.js があれば new、無ければ old（＝改修前の版）。
function pickDriver(appDir, name){
  if(!name) name=fs.existsSync(path.join(appDir,'js','main.js'))?'new':'old';
  return {name, create:require('./drivers/'+name+'.js')};
}

// 引数の解釈：位置引数と --key=value / --flag。
function parseArgs(argv){
  const pos=[], opt={};
  for(const a of argv){
    const m=a.match(/^--([^=]+)(?:=(.*))?$/);
    if(m) opt[m[1]]=m[2]===undefined?true:m[2]; else pos.push(a);
  }
  return {pos,opt};
}

module.exports={chromium, launch, TIMEZONE, FIXED_ISO, FIXED_NOW, TODAY, VIEWS, serve, fmtKey, shiftDay, newContext, advance, collectErrors, watchClipboard, seedPage, dumpIDB, dumpLS, stable, brief, diff, waitIdle, makePng, jsonFile, pickDriver, parseArgs};
