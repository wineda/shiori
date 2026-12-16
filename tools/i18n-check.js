/* 表示言語の辞書（js/i18n/en.js）と、コードの t('…') の突き合わせ。
   node tools/i18n-check.js [app]
   - コードで t('…')・tr('…')・i18n.t('…') に渡している文のうち、辞書に無いもの（英語のとき日本語のまま出る）→ 列挙して終了コード 1
   - 辞書にあるのに、コードにも index.html にも出てこない鍵（日本語の文を書き換えて、辞書が置き去りになった）→ 列挙して終了コード 1
   index.html の文言は「辞書にあれば差し替える」方式なので、未訳は失敗にしない（--html を付けると、まだ辞書に無い文を一覧する）。 */
const fs=require('fs'), path=require('path');
const args=process.argv.slice(2);
const appDir=path.resolve(args.find(a=>!a.startsWith('--'))||path.join(__dirname,'..'));
const listHtml=args.includes('--html');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const unq=s=>s.replace(/\\(['\\])/g,'$1');
const JA=/[\u3040-\u30ff\u4e00-\u9fff]/;

(async()=>{
  const {EN}=await import('file://'+path.join(appDir,'js/i18n/en.js'));
  const used=new Map();
  for(const f of walk(path.join(appDir,'js')).filter(f=>f.endsWith('.js')&&!f.includes(path.join('js','i18n')))){
    const src=fs.readFileSync(f,'utf8').replace(/\/\*[\s\S]*?\*\//g,'');   // 冒頭の規約コメントの中の例は数えない
    for(const m of src.matchAll(/\bt(?:r)?\('((?:[^'\\]|\\.)*)'/g)){
      const k=unq(m[1]);
      if(!used.has(k)) used.set(k, path.relative(appDir,f));
    }
  }
  const html=fs.readFileSync(path.join(appDir,'index.html'),'utf8').replace(/<!--[\s\S]*?-->/g,'').replace(/<script[\s\S]*?<\/script>/g,'');
  const htmlStrings=new Set();
  for(const m of html.matchAll(/>([^<>]+)</g)){ const s=m[1].trim(); if(s) htmlStrings.add(s); }
  for(const m of html.matchAll(/\b(?:aria-label|placeholder|title|alt)="([^"]+)"/g)) htmlStrings.add(m[1]);
  const title=/<title>([^<]+)<\/title>/.exec(html); if(title) htmlStrings.add(title[1]);

  const missing=[...used].filter(([k])=>JA.test(k)&&!Object.prototype.hasOwnProperty.call(EN,k));
  const stale=Object.keys(EN).filter(k=>!used.has(k)&&!htmlStrings.has(k));
  missing.forEach(([k,f])=>console.log('辞書に無い: '+JSON.stringify(k)+'  ('+f+')'));
  stale.forEach(k=>console.log('使われていない鍵: '+JSON.stringify(k)));
  if(listHtml){
    const todo=[...htmlStrings].filter(s=>JA.test(s)&&!Object.prototype.hasOwnProperty.call(EN,s));
    console.log('index.html の未訳 '+todo.length+' 件');
    todo.forEach(s=>console.log('  '+s));
  }
  console.log((missing.length||stale.length?'NG':'OK')+': コードの鍵 '+used.size+'・辞書 '+Object.keys(EN).length+'・辞書に無い '+missing.length+'・使われていない '+stale.length);
  process.exit(missing.length||stale.length?1:0);
})();
