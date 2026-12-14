/* 同期まわりの確認（開発時のみ）。実際の Firebase には繋がない。
   使い方: node tools/sync-check.js <appDir> <outDir> [--driver=old|new]

   www.gstatic.com から読み込む Firebase の3つのモジュール（app / auth / firestore）を、
   ブラウザ内の偽物（下の FAKE_*）に差し替えて、アプリ側の同期ロジックだけを動かす。
   確かめること：
     - 未ログイン中の書き込みは localStorage の fumi:pendingPush に控えられ、クラウドへは出ない
     - ログイン（初回マージ）：getDocs → 統合 → 手元へ書き込み・クラウドへ一括送信 → fumi:merged:{uid}・控えの消去 → 画面の描き直し
     - ログイン中の Store.set → setDoc('users/{uid}/journal/{キー}', {v, at})、Store.del → deleteDoc
     - 受信（onSnapshot）：手元への反映と画面の描き直し／自分の書き込みのエコーは無視／removed は削除／
       サンプルの混じった日は掃除して送り返す／journal: 以外は無視
     - 受信した伝言が読み直されて画面（届いた文・結ばれている文）に出ること、そのあと手元で返事・伝言を書いても
       受信した文が IndexedDB と setDoc の中身に残ること
     - ログアウト
   出力: <outDir>/sync-trace.json（tools/golden/sync-trace.json と tools/compat.js で比べる）。
   時刻は固定なので、毎回同じ内容になる。pageerror・console.error があれば終了コード 1。 */
const fs=require('fs'), path=require('path');
const L=require('./lib.js');
const {buildSeed}=require('./seed.js');

const {pos,opt}=L.parseArgs(process.argv.slice(2));
const [appDir='.', outDir='out-sync']=pos;
const T=L.TODAY, D=n=>L.shiftDay(T,n);

const FAKE_APP=`const F=window.__fakeFirebase;
export function initializeApp(cfg){ F.log.push(['initializeApp',cfg.projectId]); return {name:'app'}; }`;
const FAKE_AUTH=`const F=window.__fakeFirebase;
export function getAuth(app){ return F.auth; }
export function getRedirectResult(auth){ return Promise.resolve(null); }
export function onAuthStateChanged(auth, cb){ F.authCb=cb; Promise.resolve().then(()=>cb(F.user)); return ()=>{}; }
export async function signOut(auth){ F.log.push(['signOut']); F.user=null; F.lastAuth=F.authCb(null); }
export class GoogleAuthProvider{ setCustomParameters(p){ F.log.push(['GoogleAuthProvider.setCustomParameters',p]); } }
export async function signInWithPopup(auth,prov){ F.log.push(['signInWithPopup']); F.user={uid:'UID',email:'x@example.com'}; F.lastAuth=F.authCb(F.user); return {user:F.user}; }
export async function signInWithRedirect(auth,prov){ F.log.push(['signInWithRedirect']); }`;
const FAKE_FS=`const F=window.__fakeFirebase; const clone=x=>JSON.parse(JSON.stringify(x));
export function persistentLocalCache(){ return {kind:'persistent'}; }
export function initializeFirestore(app,opts){ F.log.push(['initializeFirestore',!!(opts&&opts.localCache)]); return 'DB'; }
export function getFirestore(){ return 'DB'; }
export const doc=(db,...p)=>({path:p.join('/'), id:p[p.length-1]});
export const collection=(db,...p)=>({path:p.join('/')});
export async function setDoc(ref,data){ F.log.push(['setDoc',ref.path,clone(data)]); F.remote[ref.id]=clone(data); }
export async function deleteDoc(ref){ F.log.push(['deleteDoc',ref.path]); delete F.remote[ref.id]; }
export async function getDocs(col){ F.log.push(['getDocs',col.path]); const ids=Object.keys(F.remote); return {forEach(fn){ ids.forEach(id=>fn({id, data:()=>clone(F.remote[id])})); }}; }
export function writeBatch(db){ const ops=[]; return {set(ref,data){ ops.push([ref,clone(data)]); }, async commit(){ F.log.push(['writeBatch.commit',ops.map(([r,d])=>[r.path,d])]); for(const [r,d] of ops) F.remote[r.id]=d; }}; }
export function onSnapshot(col,cb,err){ F.log.push(['onSnapshot',col.path]); F.snapCb=cb; return ()=>{ F.log.push(['unsubscribe']); F.snapCb=null; }; }`;

(async()=>{
  fs.mkdirSync(outDir,{recursive:true});
  const server=await L.serve(appDir);
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await L.launch();
  const driver=L.pickDriver(appDir, opt.driver);
  const errors=[], trace={app:'fumi sync check', now:L.FIXED_ISO, timezone:L.TIMEZONE, steps:[]};
  console.log('sync-check: app='+path.resolve(appDir)+' driver='+driver.name+' now='+L.FIXED_ISO);

  const seed=buildSeed(T);
  const kToday='journal:day:'+T, kYest='journal:day:'+D(-1);
  // クラウドに最初からあるもの：同じ日の別の呟き（統合される）／新しい伝言／文箱の新旧／手元に無い日（サンプル混じり）／読み解き／journal: 以外
  const remote0={
    [kToday]:{v:{murmurs:[{...seed[kToday].murmurs[0], text:'クラウド側で書き換えた本文（同じ id は手元が勝つ）'}, {id:'mREMOTE1', text:'別の端末で書いた呟き', ts:new Date(T+'T10:00:00+09:00').getTime(), time:'10:00'}], reflection:{text:'クラウド側の振り返り（新しい）', savedAt:9e15}}, at:1},
    'journal:letters':{v:[{from:D(-1),to:D(0),text:'クラウド側の新しい文',ts:9e15},{from:D(-3),to:D(40),text:'クラウドだけにある文',ts:5}], at:1},
    'journal:fubako':{v:[{id:'f1',title:'クラウドの f1（新しい）',text:'新しい',ts:9e15},{id:'fR',title:'クラウドだけの便り',text:'本文',from:'',ts:7}], at:1},
    ['journal:day:'+D(-50)]:{v:{murmurs:[{id:'s1_1',text:'サンプル',ts:1,time:'00:00'},{id:'mR50',text:'手元に無い日の呟き',ts:2,time:'00:01'}], reflection:null}, at:1},
    'journal:settings':{v:{rem:false, remTime:'05:00'}, at:1},
    'journal:insight:week:2020-01-01':{v:{text:'クラウドだけの読み解き', at:3}, at:1},
    'other:doc':{v:{x:1}, at:1}
  };

  const ctx=await L.newContext(browser,{view:'phone', dsf:1});
  // 偽物の Firebase（あとから登録した route が優先される＝lib.js の遮断より先に当たる）
  await ctx.route(/^https:\/\/www\.gstatic\.com\/firebasejs\//, r=>{
    const u=r.request().url();
    const body=/firebase-app\.js/.test(u)?FAKE_APP:/firebase-auth\.js/.test(u)?FAKE_AUTH:/firebase-firestore\.js/.test(u)?FAKE_FS:null;
    if(body===null) return r.abort();
    return r.fulfill({status:200, contentType:'text/javascript; charset=utf-8', headers:{'Access-Control-Allow-Origin':'*'}, body});
  });
  await ctx.addInitScript(remote=>{
    const F=window.__fakeFirebase={log:[], remote:JSON.parse(JSON.stringify(remote)), user:null, auth:{}, authCb:null, snapCb:null, lastAuth:null};
    // 受信を起こす：changes=[{type:'added'|'modified'|'removed', id, v, pending}]
    F.emit=async(changes)=>{
      for(const c of changes){ if(c.type==='removed') delete F.remote[c.id]; else if(!c.pending) F.remote[c.id]={v:c.v, at:2}; }
      await F.snapCb({docChanges:()=>changes.map(c=>({type:c.type, doc:{id:c.id, metadata:{hasPendingWrites:!!c.pending}, data:()=>({v:JSON.parse(JSON.stringify(c.v===undefined?null:c.v)), at:2})}}))});
    };
  }, remote0);
  const page=await ctx.newPage();
  page.setDefaultTimeout(8000);
  L.collectErrors(page, 'sync', errors);
  await L.seedPage(page, base, seed);
  await page.goto(base+'/index.html');
  const d=driver.create(page);
  await d.waitSyncReady();

  let prev=await L.waitIdle(page), logAt=0;
  const fake=fn=>page.evaluate(fn);
  const step=async(name, fn)=>{
    await L.advance(ctx, 60000);
    let result;
    try{ result=await fn(); }
    catch(e){ const msg='「'+name+'」で失敗: '+String(e&&e.message||e).split('\n').slice(0,4).join(' / '); errors.push(msg); console.log('  !! '+msg); }
    const cur=await L.waitIdle(page);
    const log=await fake(()=>window.__fakeFirebase.log);
    const rec={name, idbChanges:L.diff(prev,cur,400), firebaseCalls:log.slice(logAt).map(c=>L.brief(c,1200)), localStorage:await L.dumpLS(page), ui:await d.syncUi()};
    if(result!==undefined) rec.result=result;
    trace.steps.push(rec); prev=cur; logAt=log.length;
    console.log('  '+name+' … IndexedDB '+rec.idbChanges.length+' 件の差分・Firebase 呼び出し '+rec.firebaseCalls.length+' 件');
  };
  // 受信を起こし、描き直し（受信の処理とは別に非同期で走る）が終わるのを待つ
  const emit=async(changes)=>{ await page.evaluate(ch=>window.__fakeFirebase.emit(ch), changes); await page.waitForTimeout(500); };

  await step('起動（未ログイン）', async()=>({feed:await d.feedTexts()}));
  await step('未ログインで呟きをのこす（控えに入る。クラウドへは出ない）', ()=>d.postMurmur('sync：未ログイン中の呟き'));
  await step('ログイン（初回マージ）', async()=>{
    await d.clickSyncLogin();
    await page.waitForFunction(()=>!!window.__fakeFirebase.lastAuth);
    await fake(()=>window.__fakeFirebase.lastAuth);
    await page.waitForTimeout(500);
    return {feed:await d.feedTexts(), streak:await d.streakText()};
  });
  await step('ログイン中に呟きをのこす（Store.set → setDoc）', ()=>d.postMurmur('sync：ログイン中の呟き'));
  await step('受信：自分の書き込みのエコー（hasPendingWrites）は無視', ()=>emit([{type:'modified', id:kToday, v:{murmurs:[], reflection:null}, pending:true}]));
  await step('受信：手元と同じ内容は何もしない', async()=>emit([{type:'modified', id:'journal:fubako', v:(await L.dumpIDB(page))['journal:fubako']}]));
  await step('受信：別の端末で書いた日（呟き画面が描き直される）', async()=>{
    await emit([{type:'modified', id:kYest, v:{murmurs:[{id:'mR2', text:'受信した呟き', ts:5, time:'00:05'}], reflection:{text:'受信した振り返り', savedAt:6}}}]);
    await d.gotoDay(D(-1)); await page.waitForTimeout(300);
    const feedYesterday=await d.feedTexts();
    await d.gotoDay(T);
    await emit([{type:'modified', id:kToday, v:{murmurs:[{id:'mR3', text:'きょうを丸ごと置き換える受信', ts:7, time:'00:07'}], reflection:null}}]);
    return {feedYesterday, feedTodayAfter:await d.feedTexts(), streak:await d.streakText()};
  });
  await step('受信：振り返り画面を開いているとき（本文が読み直される）', async()=>{
    await d.gotoScreen('reflect');
    await emit([{type:'modified', id:kToday, v:{murmurs:[{id:'mR3', text:'きょうを丸ごと置き換える受信', ts:7, time:'00:07'}], reflection:{text:'受信した今日の振り返り', savedAt:8}}}]);
    return {reflection:await d.reflectionValue()};
  });
  await step('受信：文箱（文箱の画面が描き直される）・伝言・設定', async()=>{
    await d.gotoScreen('fubako');
    await emit([
      {type:'modified', id:'journal:fubako', v:[{id:'fX', title:'受信した便り', text:'本文', from:'', ts:9}]},
      {type:'modified', id:'journal:letters', v:[{from:D(-1), to:D(2), text:'受信した文', ts:10}, {from:D(-2), to:D(0), text:'受信した、きょう届く文', ts:11}]},
      {type:'modified', id:'journal:settings', v:{rem:true, remTime:'07:07', promptWeek:'受信した今週のお願い'}}
    ]);
    return {fubako:await d.fubakoIds()};
  });
  // 受信した伝言が、読み直されて画面に出ること・そのあとの手元の書き込みで失われないこと
  // （受信後に伝言を読み直さない作りだと、次の保存が古い一覧で上書きし、受信した文が消える）
  await step('受信した伝言が画面に出る（届いた文・結ばれている文）', async()=>{
    await d.gotoScreen('murmur');
    const arrived=await d.arrivedLetter();
    await d.gotoScreen('reflect');
    return {arrived, pending:await d.pendingLetters()};
  });
  await step('受信のあと、手元で返事と伝言を書く（受信した文が手元とクラウドに残る）', async()=>{
    await d.gotoScreen('murmur');
    await d.openLetter();
    await d.replyLetter('sync：受信した文への返事');
    await L.waitIdle(page);
    await d.gotoScreen('reflect');
    await d.writeDengon('sync：受信のあとに書いた伝言');
    await d.saveReflection();
    await L.waitIdle(page);
    return {arrived:await d.arrivedLetter(), pending:await d.pendingLetters(), letters:(await L.dumpIDB(page))['journal:letters']};
  });
  await step('受信：サンプルの混じった日（掃除して手元へ・掃除した値を送り返す）', ()=>emit([{type:'added', id:'journal:day:'+D(-60), v:{murmurs:[{id:'s2_3', text:'サンプル', ts:1, time:'00:00'},{id:'mKeep', text:'残る呟き', ts:2, time:'00:01'}], reflection:{text:'急がなくていい日だった。', savedAt:3}}}]));
  await step('受信：サンプルだけの日（手元から消し、クラウドからも消す）', ()=>emit([{type:'added', id:'journal:day:'+D(-61), v:{murmurs:[{id:'s2_4', text:'サンプル', ts:1, time:'00:00'}], reflection:null}}]));
  await step('受信：removed（手元からも消える）と journal: 以外（無視）', ()=>emit([{type:'removed', id:'journal:insight:week:2020-01-01'}, {type:'removed', id:'journal:insight:nonexistent'}, {type:'added', id:'other:new', v:{y:1}}]));
  await step('ログイン中の設定変更（丸ごと setDoc）と「まっさらに」（Store.del → deleteDoc）', async()=>{ await d.openSettings(); await d.toggleReminder(); await d.resetData(); });
  await step('ログアウト（購読を止める）', async()=>{ await d.clickSyncLogin(); await page.waitForFunction(()=>window.__fakeFirebase.user===null); await fake(()=>window.__fakeFirebase.lastAuth); });
  await step('ログアウト後の書き込み（ふたたび控えに入る）', async()=>{ await d.gotoScreen('murmur'); await d.postMurmur('sync：ログアウト後の呟き'); });

  trace.finalRemote=JSON.parse(L.stable(await fake(()=>window.__fakeFirebase.remote)));
  trace.finalIDB=prev;
  fs.writeFileSync(path.join(outDir,'sync-trace.json'), JSON.stringify(trace,null,1)+'\n');
  await browser.close(); server.close();
  if(errors.length){ console.log('ERRORS ('+errors.length+'):\n'+errors.join('\n')); process.exitCode=1; }
  else console.log('no page errors');
  console.log('done: sync-check ->', path.join(outDir,'sync-trace.json'));
})().catch(e=>{ console.error(e); process.exit(1); });
