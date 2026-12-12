/* データ契約の形チェック（開発時のみ）。
   使い方: node validate-dump.js <dump.json または バックアップJSON>
   - tools/harness.js の dump（キー→値のオブジェクト）でも、バックアップJSON（{app,schemaVersion,exportedAt,data}）でも可。
   - data-contract.md の「値の形」に反するものを ERROR、契約にない追加フィールドなどを WARN として列挙する。
   - ERROR が1件でもあれば終了コード 1。 */
const fs=require('fs');
const raw=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const data=(raw&&raw.app==='shiori'&&raw.data)?raw.data:raw;
const E=[],W=[];
const isDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(new Date(s+'T00:00:00').getTime());
const isNum=n=>typeof n==='number'&&Number.isFinite(n);
const isStr=s=>typeof s==='string';
const isObj=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const only=(p,o,allowed)=>{ for(const k of Object.keys(o)) if(!allowed.includes(k)) W.push(`${p}: 契約にないフィールド "${k}"`); };
const trueOnly=(p,o,k)=>{ if(k in o && o[k]!==true) E.push(`${p}.${k} は true か「無し」のどちらか（実際: ${JSON.stringify(o[k])}）`); };

function vEcho(p,e){
  if(!isObj(e)){ E.push(p+' がオブジェクトでない'); return; }
  only(p,e,['id','text','ts','day','result']);
  if(!isStr(e.id)||!e.id) E.push(p+'.id が文字列でない');
  if(!isStr(e.text)) E.push(p+'.text が文字列でない');
  if(!isDate(e.day)) E.push(p+'.day が YYYY-MM-DD でない');
  if('ts' in e && !isNum(e.ts)) E.push(p+'.ts が数値でない'); if(!('ts' in e)) W.push(p+'.ts なし（旧データなら可）');
  trueOnly(p,e,'result');
}
function vMurmur(p,m,ids){
  if(!isObj(m)){ E.push(p+' がオブジェクトでない'); return; }
  only(p,m,['id','text','ts','time','late','kokoromi','source','img','echoes']);
  if(!isStr(m.id)||!m.id) E.push(p+'.id が文字列でない');
  else { if(/^s\d+_\d+$/.test(m.id)) E.push(p+`.id "${m.id}" はサンプル署名（起動時に消される）`); if(ids.has(m.id)) E.push(p+`.id "${m.id}" が同じ日の中で重複`); ids.add(m.id); }
  if(!isStr(m.text)) E.push(p+'.text が文字列でない');
  if(!isNum(m.ts)) E.push(p+'.ts が有限の数値でない（並び替えが壊れる）');
  if(!isStr(m.time)) E.push(p+'.time が文字列でない'); else if(!/^\d{2}:\d{2}$/.test(m.time)&&m.time!=='✎') W.push(p+`.time "${m.time}" は HH:MM でも ✎ でもない`);
  trueOnly(p,m,'late'); trueOnly(p,m,'kokoromi');
  if('source' in m && !['hand','import'].includes(m.source)) W.push(p+`.source "${m.source}" は未知の値`);
  if('img' in m && m.img!==null && !isStr(m.img)) E.push(p+'.img が文字列/null でない');
  if('echoes' in m){ if(!Array.isArray(m.echoes)) E.push(p+'.echoes が配列でない'); else m.echoes.forEach((e,i)=>vEcho(p+`.echoes[${i}]`,e)); }
}
function vDay(k,d){
  if(!isDate(k.slice('journal:day:'.length))) E.push(k+': キーの日付が YYYY-MM-DD でない');
  if(!isObj(d)){ E.push(k+' がオブジェクトでない'); return; }
  only(k,d,['murmurs','reflection','toTomorrow']);
  if(!Array.isArray(d.murmurs)) E.push(k+'.murmurs が配列でない（描画が例外になる）');
  else { const ids=new Set(); d.murmurs.forEach((m,i)=>vMurmur(k+`.murmurs[${i}]`,m,ids)); }
  const r=d.reflection;
  if(r!=null){
    if(!isObj(r)) E.push(k+'.reflection がオブジェクト/null でない');
    else { only(k+'.reflection',r,['text','savedAt','late','source','img']);
      if(!isStr(r.text)) E.push(k+'.reflection.text が文字列でない');
      if(!isNum(r.savedAt)) E.push(k+'.reflection.savedAt が数値でない');
      trueOnly(k+'.reflection',r,'late');
      if('source' in r && !['hand','import'].includes(r.source)) W.push(k+`.reflection.source "${r.source}" は未知の値`); }
  }
  if('toTomorrow' in d) W.push(k+'.toTomorrow（旧形式）が残っている。text があれば次の起動で journal:letters に吸収される');
}
function vLetters(k,a){
  if(!Array.isArray(a)){ E.push(k+' が配列でない'); return; }
  const tos=new Set();
  a.forEach((l,i)=>{ const p=`${k}[${i}]`;
    if(!isObj(l)){ E.push(p+' がオブジェクトでない'); return; }
    only(p,l,['from','to','text','ts','readAt','reply','relayTo','kokoromi']);
    if(!isDate(l.from)) E.push(p+'.from が YYYY-MM-DD でない');
    if(!isDate(l.to)) E.push(p+`.to が YYYY-MM-DD でない（${JSON.stringify(l.to)}）`);
    else { if(tos.has(l.to)) E.push(p+`.to "${l.to}" が重複（宛先日ごとに1通）`); tos.add(l.to); }
    if(!isStr(l.text)) E.push(p+'.text が文字列でない');
    if(!isNum(l.ts)) E.push(p+'.ts が数値でない');
    if('readAt' in l && !isNum(l.readAt)) E.push(p+'.readAt が数値でない');
    if('relayTo' in l && !isDate(l.relayTo)) E.push(p+`.relayTo が YYYY-MM-DD でない（${JSON.stringify(l.relayTo)}）`);
    trueOnly(p,l,'kokoromi');
    if('reply' in l){ const r=l.reply; if(!isObj(r)) E.push(p+'.reply がオブジェクトでない'); else { only(p+'.reply',r,['text','ts','day']); if(!isStr(r.text)) E.push(p+'.reply.text が文字列でない'); if(!isNum(r.ts)) E.push(p+'.reply.ts が数値でない'); if(!isDate(r.day)) E.push(p+'.reply.day が YYYY-MM-DD でない'); } }
  });
}
function vFubako(k,a){
  if(!Array.isArray(a)){ E.push(k+' が配列でない'); return; }
  const ids=new Set();
  a.forEach((n,i)=>{ const p=`${k}[${i}]`;
    if(!isObj(n)){ E.push(p+' がオブジェクトでない'); return; }
    only(p,n,['id','title','text','from','ts']);
    if(!isStr(n.id)||!n.id) E.push(p+'.id が文字列でない'); else { if(ids.has(n.id)) E.push(p+`.id "${n.id}" が重複`); ids.add(n.id); }
    if(!isStr(n.text)) E.push(p+'.text が文字列でない');
    if(!isNum(n.ts)) E.push(p+'.ts が数値でない');
    for(const f of ['title','from']) if(f in n && !isStr(n[f])) E.push(p+'.'+f+' が文字列でない');
  });
}
function vSettings(k,s){
  if(!isObj(s)){ E.push(k+' がオブジェクトでない'); return; }
  only(k,s,['rem','remTime','promptDraft','promptWeek','promptMonth','promptCustom','promptEnikki','promptShitae','anglePrompts','angleSeeded']);
  if('rem' in s && typeof s.rem!=='boolean') E.push(k+'.rem が真偽値でない');
  if('remTime' in s && !(isStr(s.remTime)&&/^\d{2}:\d{2}$/.test(s.remTime))) E.push(k+'.remTime が HH:MM でない');
  for(const f of ['promptDraft','promptWeek','promptMonth','promptCustom','promptEnikki','promptShitae']) if(f in s && !isStr(s[f])) E.push(k+'.'+f+' が文字列でない');
  if('anglePrompts' in s){ if(!Array.isArray(s.anglePrompts)) E.push(k+'.anglePrompts が配列でない'); else { const ids=new Set(); s.anglePrompts.forEach((a,i)=>{ const p=`${k}.anglePrompts[${i}]`; if(!isObj(a)){ E.push(p+' がオブジェクトでない'); return; } only(p,a,['id','name','text']); for(const f of ['id','name','text']) if(!isStr(a[f])) E.push(p+'.'+f+' が文字列でない'); if(ids.has(a.id)) E.push(p+`.id "${a.id}" が重複`); ids.add(a.id); if(isStr(a.id)&&a.id.includes(':')) W.push(p+'.id に ":" が含まれる（キャッシュキーの区切りと衝突）'); }); } }
  if('angleSeeded' in s && !(Array.isArray(s.angleSeeded)&&s.angleSeeded.every(isStr))) E.push(k+'.angleSeeded が文字列配列でない');
}
for(const k of Object.keys(data)){
  const v=data[k];
  if(!k.startsWith('journal:')){ W.push(k+': journal: で始まらないキー（同期・バックアップの対象外）'); continue; }
  if(k.startsWith('journal:day:')) vDay(k,v);
  else if(k==='journal:letters') vLetters(k,v);
  else if(k==='journal:fubako') vFubako(k,v);
  else if(k==='journal:settings') vSettings(k,v);
  else if(k.startsWith('journal:insight:')){
    if(!/^journal:insight:(week|month):\d{4}-\d{2}-\d{2}(:a:.+)?$/.test(k) && !/^journal:insight:custom:\d{4}-\d{2}-\d{2}:\d{4}-\d{2}-\d{2}(:a:.+)?$/.test(k)) E.push(k+': 読み解きキャッシュのキー形式でない');
    if(!isObj(v)||!isStr(v.text)||!isNum(v.at)) E.push(k+' が {text:string, at:number} でない'); else only(k,v,['text','at']);
  }
  else if(/^journal:(enikki|shitae):/.test(k)){
    const kind=k.split(':')[1];
    if(!/^journal:(enikki|shitae):\d{4}-\d{2}$/.test(k)) E.push(k+': キーが YYYY-MM でない');
    if(!isObj(v)){ E.push(k+' がオブジェクトでない'); continue; }
    only(k,v,kind==='enikki'?['img','ts']:['img','wish','ts']);
    if('img' in v && !(isStr(v.img)&&v.img.startsWith('data:image/'))) E.push(k+'.img が data:image/ の文字列でない');
    if(kind==='enikki' && !('img' in v)) E.push(k+'.img がない');
    if(!isNum(v.ts)) E.push(k+'.ts が数値でない');
    if('wish' in v && !isStr(v.wish)) E.push(k+'.wish が文字列でない');
    if(isStr(v.img) && v.img.length>1000000) E.push(k+`.img が大きすぎる（${v.img.length} 文字。Firestore の1ドキュメント上限に収まらない）`);
  }
  else W.push(k+': 契約にないキー種別');
}
console.log(`keys: ${Object.keys(data).length} / ERROR: ${E.length} / WARN: ${W.length}`);
E.forEach(x=>console.log('ERROR '+x)); W.forEach(x=>console.log('WARN  '+x));
process.exit(E.length?1:0);
