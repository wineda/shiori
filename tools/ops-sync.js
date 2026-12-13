/* 「書き込みは必ず同期に流れる」ことの確認（開発時のみ）。実際の Firebase には繋がない。
   使い方: node tools/ops-sync.js <appDir> <outDir> [--driver=old|new]

   操作シナリオ（tools/ops.js）を、はじめからログイン済みの状態（偽の Firebase）でそのまま流し、
     ・IndexedDB（ストア kv）への journal:* の書き込み（put / delete）の列
     ・Firestore への送信（setDoc / deleteDoc）の列
   を記録して突き合わせる。ログインが済んだあとは、2 つの列が順番・キー・中身（長さ＋ハッシュ）とも 1 対 1 で一致すること。
   ログインが済む前（起動時の移行など）の書き込みは、初回マージの一括送信（writeBatch）に含まれること。

   未ログインの ops では「どのキーを控えたか」（fumi:pendingPush）しか見えないので、同じキーに別の書き込みがあると、
   同期フックを通らない書き込み（rawStore や IndexedDB への直書き）を見逃す。ここは書き込み 1 回ごとに確かめる。
   出力: <outDir>/fb-log.json（画面＝ブラウザのコンテキストごとの記録）と、ops.js の出力一式（golden とは比べない）。
   列が食い違えば終了コード 1。 */
const fs=require('fs'), path=require('path');
const L=require('./lib.js');
const {pos}=L.parseArgs(process.argv.slice(2));
const [appDir='.', outDir='out-ops-sync']=pos;

const FAKE_APP=`export function initializeApp(cfg){ return {name:'app'}; }`;
const FAKE_AUTH=`const F=window.__ff;
export function getAuth(app){ return {}; }
export function getRedirectResult(auth){ return Promise.resolve(null); }
export function onAuthStateChanged(auth, cb){ Promise.resolve().then(()=>cb(F.user)); return ()=>{}; }
export async function signOut(auth){}
export class GoogleAuthProvider{ setCustomParameters(p){} }
export async function signInWithPopup(){} export async function signInWithRedirect(){}`;
const FAKE_FS=`const F=window.__ff;
export function persistentLocalCache(){ return {}; }
export function initializeFirestore(app,opts){ return 'DB'; }
export function getFirestore(){ return 'DB'; }
export const doc=(db,...p)=>({path:p.join('/'), id:p[p.length-1]});
export const collection=(db,...p)=>({path:p.join('/')});
export async function setDoc(ref,data){ F.rec(['setDoc',ref.id,F.sig(data&&data.v)]); }
export async function deleteDoc(ref){ F.rec(['deleteDoc',ref.id]); }
export async function getDocs(col){ F.rec(['getDocs']); return {forEach(fn){}}; }
export function writeBatch(db){ const ops=[]; return {set(ref,data){ ops.push(ref.id); }, async commit(){ F.rec(['batch',ops]); }}; }
export function onSnapshot(col,cb,err){ F.rec(['onSnapshot']); return ()=>{}; }`;

// 画面（コンテキスト）ごとの記録
const sessions=[];
const origNew=L.newContext;
L.newContext=async(browser,opts)=>{
  const ctx=await origNew(browser,opts);
  const log=[]; sessions.push(log);
  await ctx.route(/^https:\/\/www\.gstatic\.com\/firebasejs\//, r=>{
    const u=r.request().url();
    const body=/firebase-app\.js/.test(u)?FAKE_APP:/firebase-auth\.js/.test(u)?FAKE_AUTH:/firebase-firestore\.js/.test(u)?FAKE_FS:null;
    if(body===null) return r.abort();
    return r.fulfill({status:200, contentType:'text/javascript; charset=utf-8', headers:{'Access-Control-Allow-Origin':'*'}, body});
  });
  await ctx.exposeBinding('__ffRec', (src, entry)=>{ log.push(JSON.parse(entry)); });
  await ctx.addInitScript(()=>{
    if(!/index\.html$|\/$/.test(location.pathname)) return;   // 種を入れるページ（manifest）では記録しない
    const F=window.__ff={user:{uid:'UID',email:'x@example.com'}};
    F.rec=e=>{ window.__ffRec(JSON.stringify(e)); };
    // 中身の見分け：キー順に依らない JSON の長さ＋ハッシュ（画像などの長い値もそのまま比べられる）
    const stable=x=>Array.isArray(x)?'['+x.map(stable).join(',')+']':(x&&typeof x==='object')?'{'+Object.keys(x).sort().filter(k=>x[k]!==undefined).map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}':JSON.stringify(x===undefined?null:x);
    F.sig=v=>{ const s=stable(v); let h=5381; for(let i=0;i<s.length;i++) h=((h*33)^s.charCodeAt(i))>>>0; return s.length+':'+h.toString(16); };
    const put=IDBObjectStore.prototype.put, del=IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.put=function(v,k){ if(this.name==='kv') F.rec(['idb.put',k,F.sig(v)]); return put.apply(this,arguments); };
    IDBObjectStore.prototype.delete=function(k){ if(this.name==='kv') F.rec(['idb.delete',k]); return del.apply(this,arguments); };
  });
  return ctx;
};
// 起動の待ち方だけ差し替える：同期の準備が済み、ログイン済みになるまで
const origPick=L.pickDriver;
L.pickDriver=(dir,name)=>{
  const p=origPick(dir,name);
  return {name:p.name, create:(page)=>{
    const d=p.create(page);
    d.waitReady=async()=>{
      await d.waitSyncReady();
      await page.waitForFunction(()=>{ const b=document.querySelector('#syncLoginBtn'); return b && b.textContent.trim()==='ログアウト'; }, null, {timeout:15000});
      await page.waitForTimeout(300);
    };
    return d;
  }};
};

function analyse(){
  const problems=[]; let writes=0, sends=0, early=0;
  sessions.forEach((log,si)=>{
    const at=log.findIndex(e=>e[0]==='onSnapshot');
    if(at<0){ if(log.some(e=>/^idb\./.test(e[0]))) problems.push('画面 '+(si+1)+': ログインが済まないまま書き込みがある（onSnapshot が無い）'); return; }
    const isJ=k=>typeof k==='string'&&k.startsWith('journal:');
    // ログインが済む前：書き込んだキーは、初回マージの一括送信に含まれること
    const before=log.slice(0,at), batched=new Set(before.filter(e=>e[0]==='batch').flatMap(e=>e[1]));
    for(const e of before){
      if(e[0]==='idb.put'&&isJ(e[1])){ early++; if(!batched.has(e[1])) problems.push('画面 '+(si+1)+': ログイン前の書き込み '+e[1]+' が、初回マージの送信に入っていない'); }
      if(e[0]==='setDoc'||e[0]==='deleteDoc') problems.push('画面 '+(si+1)+': ログインが済む前に '+e[0]+' '+e[1]);
    }
    // ログインが済んだあと：書き込みの列と送信の列が 1 対 1
    const after=log.slice(at+1);
    const w=after.filter(e=>(e[0]==='idb.put'||e[0]==='idb.delete')&&isJ(e[1])).map(e=>e[0]==='idb.put'?'set '+e[1]+' '+e[2]:'del '+e[1]);
    const s=after.filter(e=>e[0]==='setDoc'||e[0]==='deleteDoc').map(e=>e[0]==='setDoc'?'set '+e[1]+' '+e[2]:'del '+e[1]);
    writes+=w.length; sends+=s.length;
    const n=Math.max(w.length,s.length);
    for(let i=0;i<n;i++){
      if(w[i]!==s[i]){
        problems.push('画面 '+(si+1)+': '+(i+1)+' 番目が食い違う。書き込み='+(w[i]||'（なし）')+' / 送信='+(s[i]||'（なし）')+'（書き込み '+w.length+' 回・送信 '+s.length+' 回）');
        break;
      }
    }
  });
  return {problems, writes, sends, early};
}

process.on('exit',()=>{
  try{
    fs.mkdirSync(outDir,{recursive:true});
    fs.writeFileSync(path.join(outDir,'fb-log.json'), JSON.stringify(sessions)+'\n');
    const r=analyse();
    for(const p of r.problems) console.log('NG: '+p);
    if(!sessions.length||!r.writes){ console.log('NG: 記録が取れていない（画面 '+sessions.length+'・書き込み '+r.writes+' 回）'); process.exitCode=1; }
    else if(r.problems.length){ console.log('NG: ops-sync（同期に流れていない書き込みがある）'); process.exitCode=1; }
    else console.log('OK: ops-sync（画面 '+sessions.length+'・ログイン後の書き込み '+r.writes+' 回 = 送信 '+r.sends+' 回、順番・キー・中身とも一致／ログイン前の書き込み '+r.early+' 回は初回マージの送信に含まれる）');
  }catch(e){ console.error(e); process.exitCode=1; }
});

// ops.js をそのまま流す（引数は同じ）
process.argv=[process.argv[0], path.join(__dirname,'ops.js'), ...process.argv.slice(2)];
require('./ops.js');
