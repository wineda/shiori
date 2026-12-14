/* Service Worker の事前キャッシュ一覧（SHELL）と、実際に配信・参照されるファイルの突き合わせ（開発時のみ）。
   使い方: node tools/check-shell.js [appDir]     （省略時はリポジトリ直下）

   index.html から辿れるローカルファイル（link/script/img、CSS の url()・@import、
   JS の import / export … from / import('…')、manifest の icons）を集め、SHELL と比べる。
     ERROR 404   … 参照されているのにファイルが無い／SHELL にあるのにファイルが無い（SW の install が失敗する）
     ERROR 漏れ  … 参照されているのに SHELL に無い（オフラインで読めず白画面になる）
     ERROR 余り  … SHELL にあるのに、どこからも参照されていない（消し忘れ）
     ERROR 重複  … SHELL に同じものが2回ある
     ERROR 版    … service-worker.js の indexMatches（index.html がこの版のものかの判定）が、この index.html を通さない
     WARN        … js/・css/ にあるのに、どこからも参照されていないファイル
   ERROR が1件でもあれば終了コード 1。 */
const fs=require('fs'), path=require('path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const rel=p=>path.relative(root,p).split(path.sep).join('/');
const exists=p=>fs.existsSync(p)&&fs.statSync(p).isFile();
const isLocal=u=>!!u && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u);
const clean=u=>u.split('#')[0].split('?')[0];

const errors=[], warns=[];

// ---- SHELL と CACHE 名を service-worker.js から読む ----
const swPath=path.join(root,'service-worker.js');
if(!exists(swPath)){ console.log('ERROR service-worker.js が無い'); process.exit(1); }
const sw=fs.readFileSync(swPath,'utf8');
const mShell=sw.match(/const\s+SHELL\s*=\s*\[([\s\S]*?)\];/);
if(!mShell){ console.log('ERROR service-worker.js から SHELL を読み取れない'); process.exit(1); }
const shellRaw=[...mShell[1].matchAll(/['"]([^'"]+)['"]/g)].map(m=>m[1]);
const cacheName=(sw.match(/const\s+CACHE\s*=\s*['"]([^'"]+)['"]/)||[])[1]||'(不明)';
const shell=new Map();   // 正規化したパス → 書かれていた綴り
for(const s of shellRaw){
  const n=s==='./'?'./':path.posix.normalize(s.replace(/^\.\//,''));
  if(shell.has(n)) errors.push('重複  SHELL に2回ある: '+s);
  shell.set(n,s);
}

// ---- index.html から辿る ----
const reach=new Map();   // パス → 参照元（最初の1つ）
const queue=[];
function add(from, url){
  if(!isLocal(url)) return;
  const p=path.posix.normalize(path.posix.join(path.posix.dirname(from), clean(url)));
  if(p.startsWith('..')){ errors.push('404   '+from+' がリポジトリの外を参照: '+url); return; }
  if(reach.has(p)) return;
  reach.set(p, from);
  if(!exists(path.join(root,p))){ errors.push('404   '+from+' が参照する '+p+' が無い'); return; }
  queue.push(p);
}
reach.set('index.html','(入口)'); queue.push('index.html');
if(!exists(path.join(root,'index.html'))) errors.push('404   index.html が無い');
while(queue.length){
  const f=queue.shift(), ext=path.extname(f).toLowerCase();
  if(!['.html','.css','.js','.mjs','.webmanifest','.json'].includes(ext)) continue;
  const src=fs.readFileSync(path.join(root,f),'utf8');
  if(ext==='.html'){
    for(const m of src.matchAll(/<(link|script|img|source|video|audio|iframe)\b[^>]*?\s(?:href|src)\s*=\s*["']([^"']+)["']/gi)) add(f,m[2]);
    for(const m of src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) for(const u of m[1].matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) add(f,u[1]);
    for(const m of src.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi)) scanJs(f,m[1]);
  } else if(ext==='.css'){
    for(const m of src.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) add(f,m[1]);
    for(const m of src.matchAll(/@import\s+['"]([^'"]+)['"]/g)) add(f,m[1]);
  } else if(ext==='.js'||ext==='.mjs'){
    scanJs(f,src);
  } else if(ext==='.webmanifest'||ext==='.json'){
    try{
      const j=JSON.parse(src);
      for(const i of (j.icons||[])) add(f,i.src);
      for(const s of (j.screenshots||[])) add(f,s.src);
      for(const s of (j.shortcuts||[])) for(const i of (s.icons||[])) add(f,i.src);
    }catch(e){ errors.push('404   '+f+' を JSON として読めない'); }
  }
}
function scanJs(f, src){
  // 静的 import / export … from（複数行にまたがるものも）と、文字列リテラルの import('…')
  for(const m of src.matchAll(/(?:^|[\n;])[ \t]*(?:import|export)\s+(?:[^'"`;]*?\sfrom\s*)?['"]([^'"]+)['"]/g)) add(f,m[1]);
  for(const m of src.matchAll(/(?:^|[\n;])[ \t]*import\s*['"]([^'"]+)['"]/g)) add(f,m[1]);
  for(const m of src.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) add(f,m[1]);
}

// ---- 突き合わせ ----
for(const [n,s] of shell){
  if(n==='./') continue;
  if(!exists(path.join(root,n))) errors.push('404   SHELL の '+s+' が無い（install が失敗する）');
  else if(!reach.has(n)) errors.push('余り  SHELL の '+s+' は、どこからも参照されていない');
}
if(!shell.has('./')) errors.push("漏れ  SHELL に './' が無い");
for(const [p,from] of reach){
  if(!exists(path.join(root,p))) continue;
  if(!shell.has(p)) errors.push('漏れ  '+p+'（'+from+' が参照）が SHELL に無い');
}
// js/・css/ にあるのに辿れないファイル
(function walk(dir){
  const abs=path.join(root,dir);
  if(!fs.existsSync(abs)) return;
  for(const e of fs.readdirSync(abs,{withFileTypes:true})){
    const p=dir+'/'+e.name;
    if(e.isDirectory()) walk(p);
    else if(!reach.has(p)) warns.push('WARN  '+p+' は index.html から辿れない（配信はされるがキャッシュされない）');
  }
})('js'), (function(){ const abs=path.join(root,'css'); if(fs.existsSync(abs)) for(const e of fs.readdirSync(abs)) if(!reach.has('css/'+e)) warns.push('WARN  css/'+e+' は index.html から辿れない'); })();

// ---- Service Worker 自身の「index.html がこの版のものか」の判定（indexMatches）が、この index.html を通すこと ----
// （通らないと、新しい Service Worker の取り込みが毎回やめになり、利用者の端末が永久に更新されない）
if(/function\s+indexMatches\s*\(/.test(sw)){
  try{
    const stub={addEventListener(){}, location:{origin:'http://x'}, skipWaiting(){}, clients:{claim(){}}};
    const api=new Function('self','caches', sw+'\n;return {indexMatches};')(stub,{});
    if(!api.indexMatches(fs.readFileSync(path.join(root,'index.html'),'utf8'))) errors.push('版    service-worker.js の indexMatches が index.html を「この版のものではない」と判定する（install が毎回失敗する）');
    if(api.indexMatches('<!doctype html><title>x</title>')) errors.push('版    service-worker.js の indexMatches が、JS を読まないページまで通してしまう');
  }catch(e){ errors.push('版    service-worker.js の indexMatches を確かめられない: '+e.message); }
}

console.log('check-shell: '+rel(swPath)+'  CACHE='+cacheName+'  SHELL '+shell.size+' 件 / index.html から辿れるファイル '+reach.size+' 件');
for(const w of warns) console.log(w);
if(errors.length){ for(const e of errors) console.log('ERROR '+e); console.log('NG: '+errors.length+' 件'); process.exit(1); }
console.log('OK: SHELL と配信ファイルは一致');
