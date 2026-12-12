/* 同期（Firebase・任意）。UI には触れず、状態の変化を setSyncUI() で渡された関数へ知らせるだけ。
   このモジュールを読み込んだ時点で Store.set / Store.del を差し替える（下の「フック」）。
   最初の書き込みより前に読み込まれていること（main.js が起動の前に import する）。 */
import {Store} from './store.js';
import {mergeKeyValue, sameVal, stripSampleDay} from './merge.js';

/* UI への知らせ先（main.js が起動前に setSyncUI で差し込む）：
     refresh()        … 他の端末の変更で手元が変わった。LETTERS・settings を読み直して画面を描き直す（await される）
     activity()       … 同期の進行中カウント（syncBusy）が変わった
     state(kind, e)   … 'preparing'=準備をはじめた／'auth'=ログイン状態が変わった（fb.user を読む）／'unavailable'=準備できなかった（e が理由）
     toast(msg)       … 利用者へのひとこと */
const ui={ refresh:async()=>{}, activity:()=>{}, state:()=>{}, toast:()=>{} };
export function setSyncUI(handlers){ Object.assign(ui, handlers); }

/* ============ 同期（Firebase・任意） ============
   仕組み：保存の正は従来どおり端末の IndexedDB（Store）。Googleログイン中だけ
   - 書き込み：Store.set/del をフックして Firestore（users/{uid}/journal/{key}）へも送る
   - 受け取り：onSnapshot で他端末の変更を受け、Store に書き戻して画面を作り直す
   - 初回ログイン：ローカルとリモートを非破壊マージ（復元マージと同じ考え方）
   未ログインなら一切動かない（完全ローカル）。設定値は公開識別子で秘密ではない。 */
const FIREBASE_CONFIG={
  apiKey:"AIzaSyDkOZKSdQzEDsHeIpLuXf5XQeKsOqyFsgk",
  authDomain:"fumi-862e6.firebaseapp.com",
  projectId:"fumi-862e6",
  storageBucket:"fumi-862e6.firebasestorage.app",
  messagingSenderId:"674804307316",
  appId:"1:674804307316:web:be269cb9637a5c7489c821"
};
export let fb=null;                 // {auth, db, authM, fsM, user, unsub}
let applyingRemote=false;    // リモート→ローカル反映中は押し返さない
// フック：Store.set / Store.del を差し替えて、書き込みを同期へ流す。_storeSet / _storeDel（フックなし）は受信専用。
const _storeSet=Store.set.bind(Store);
const _storeDel=Store.del.bind(Store);
Store.set=async(k,v)=>{ await _storeSet(k,v); syncPush(k,v); };
Store.del=async(k)=>{ await _storeDel(k); syncPush(k,null); };

// 未ログイン（または同期を準備できない）間に編集したキーの控え。
// 次のログイン時にこのキーを含む全体マージで拾い、クラウドへ反映する。
export function syncPendingKeys(){ try{ return JSON.parse(localStorage.getItem('fumi:pendingPush')||'[]'); }catch(e){ return []; } }
export function syncAddPending(k){
  const s=new Set(syncPendingKeys());
  if(s.has(k)) return;
  s.add(k);
  try{ localStorage.setItem('fumi:pendingPush', JSON.stringify([...s])); }catch(e){}
}
export function syncClearPending(){ try{ localStorage.removeItem('fumi:pendingPush'); }catch(e){} }

export async function syncPush(k,v){
  if(applyingRemote||!k.startsWith('journal:')) return;
  if(!fb||!fb.user){ syncAddPending(k); return; }
  syncActivity(1);
  try{
    const {fsM,db,user}=fb;
    const ref=fsM.doc(db,'users',user.uid,'journal',k);
    if(v==null) await fsM.deleteDoc(ref);
    else await fsM.setDoc(ref,{v:JSON.parse(JSON.stringify(v)), at:Date.now()});
  }catch(e){ console.warn('[fumi] sync push failed:',k,e); }
  finally{ syncActivity(-1); }
}
// 初回ログイン：リモート全件とローカル全件を非破壊マージし、差分だけを書き戻す。
// 2回目以降の起動では丸ごとスキップ（購読が差分を届けてくれる）。ただし
// 未ログイン中に編集した控え（pendingPush）が残っていれば、拾うために再実行する。
export async function syncFirstMerge(){
  const {fsM,db,user}=fb;
  const mergedFlag='fumi:merged:'+user.uid;
  if(localStorage.getItem(mergedFlag) && syncPendingKeys().length===0) return;
  syncActivity(1);
  try{
  const snap=await fsM.getDocs(fsM.collection(db,'users',user.uid,'journal'));
  const remote=new Map();
  snap.forEach(d=>{ if(d.id.startsWith('journal:')) remote.set(d.id,(d.data()||{}).v); });
  const localKeys=(await Store.listAll()).filter(k=>k.startsWith('journal:'));
  const keys=new Set([...remote.keys(), ...localKeys]);
  const toPush=[];        // クラウドと差があるキーだけ送る
  let changedLocal=false; // ローカルに差があったときだけ書き込み・再描画する
  applyingRemote=true;
  try{
    for(const k of keys){
      const lv=await Store.get(k);
      const rv=remote.has(k)?remote.get(k):null;
      const mv=mergeKeyValue(k, lv, rv);
      if(mv==null) continue;
      if(!sameVal(mv,lv)){ await _storeSet(k,mv); changedLocal=true; }
      if(!sameVal(mv,rv)) toPush.push([k,mv]);
    }
  } finally { applyingRemote=false; }
  // 1件ずつ順番に送ると往復回数ぶん待たされる（これが起動10秒の原因だった）。
  // 一括バッチで送る。上限500件/バッチのため400件ずつに区切る。
  for(let i=0;i<toPush.length;i+=400){
    const batch=fsM.writeBatch(db);
    for(const [k,v] of toPush.slice(i,i+400))
      batch.set(fsM.doc(db,'users',user.uid,'journal',k), {v:JSON.parse(JSON.stringify(v)), at:Date.now()});
    await batch.commit();
  }
  localStorage.setItem(mergedFlag,'1');
  syncClearPending();
  if(changedLocal) await ui.refresh();
  } finally { syncActivity(-1); }
}
export function syncWatch(){
  const {fsM,db,user}=fb;
  fb.unsub=fsM.onSnapshot(fsM.collection(db,'users',user.uid,'journal'), async(snap)=>{
    let changed=false;
    syncActivity(1);
    try{
    for(const ch of snap.docChanges()){
      if(ch.doc.metadata.hasPendingWrites) continue;   // 自分の書き込みのエコーは無視
      const k=ch.doc.id;
      if(!k.startsWith('journal:')) continue;
      let dirty=null;   // サンプル混入を受信したら、掃除した値でリモートも直す
      applyingRemote=true;
      try{
        if(ch.type==='removed'){
          if((await Store.get(k))!=null){ await _storeDel(k); changed=true; }
        } else {
          let v=(ch.doc.data()||{}).v;
          if(k.startsWith('journal:day:')){
            const r=stripSampleDay(v);
            if(r.changed){ v=r.day; dirty=(v.murmurs.length||v.reflection)?v:null;
              if(!dirty){ await _storeDel(k); applyingRemote=false; await syncPush(k,null); applyingRemote=true; changed=true; continue; } }
          }
          // 手元と同じ内容なら書き込みも再描画もしない
          // （起動直後の初回スナップショットは既知の全件が届くため、ここで素通しにする）
          if(!sameVal(await Store.get(k), v)){ await _storeSet(k,v); changed=true; }
        }
      } finally { applyingRemote=false; }
      if(dirty) await syncPush(k,dirty);
    }
    if(changed) await ui.refresh();
    } finally { syncActivity(-1); }
  }, e=>console.warn('[fumi] sync watch error:',e));
}
// 同期の進行中カウント。>0 の間は雲が脈動する。
export let syncBusy=0;
function syncActivity(d){
  syncBusy=Math.max(0, syncBusy+d);
  ui.activity();
}
export async function initSync(){
  ui.state('preparing');
  try{
    const V='10.12.2';
    const [appM,authM,fsM]=await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`)
    ]);
    const app=appM.initializeApp(FIREBASE_CONFIG);
    const auth=authM.getAuth(app);
    auth.languageCode='ja';
    let db;
    try{ db=fsM.initializeFirestore(app,{localCache:fsM.persistentLocalCache()}); }
    catch(e){ db=fsM.getFirestore(app); }   // プライベートモード等で永続キャッシュ不可なら通常モード
    fb={auth, db, authM, fsM, user:null, unsub:null};
    authM.getRedirectResult(auth).catch(e=>{
      console.warn('[fumi] redirect result:',e);
      ui.toast('ログインできませんでした。ブラウザ側の保護機能でブロックされた可能性があります');
    });
    authM.onAuthStateChanged(auth, async(user)=>{
      fb.user=user||null;
      if(fb.unsub){ fb.unsub(); fb.unsub=null; }
      ui.state('auth');
      if(user){
        try{
          // 進行の表現は雲アイコンの脈動だけ（トーストは出さない）
          await syncFirstMerge();
          syncWatch();
        }catch(e){ console.warn('[fumi] sync merge failed:',e); ui.toast('同期に失敗しました'); }
      }
    });
  }catch(e){
    console.warn('[fumi] sync unavailable:',e);
    ui.state('unavailable', e);
  }
}
// インストール版（スタンドアロン表示）かどうか。ポップアップが塞がれやすい環境。
function isStandaloneApp(){
  return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone===true;
}
// ログイン／ログアウト（設定のボタンから）
export async function syncToggleLogin(){
  if(!fb){ ui.toast('同期の準備ができていません。少し待つか、開き直してください'); initSync(); return; }
  if(fb.user){
    await fb.authM.signOut(fb.auth);
    ui.toast('ログアウトしました（記録はこの端末に残ります）');
    return;
  }
  const prov=new fb.authM.GoogleAuthProvider();
  prov.setCustomParameters({prompt:'select_account'});
  try{
    if(isStandaloneApp()){
      // インストール版はポップアップが開けないことが多い → 最初からリダイレクト
      ui.toast('Googleへ移動します…');
      await fb.authM.signInWithRedirect(fb.auth, prov);
    } else {
      try{ await fb.authM.signInWithPopup(fb.auth, prov); }
      catch(e){
        // ポップアップが塞がれたらリダイレクトで再挑戦
        ui.toast('Googleへ移動します…');
        await fb.authM.signInWithRedirect(fb.auth, prov);
      }
    }
  }catch(e2){
    console.warn('[fumi] login failed:',e2);
    ui.toast('ログインできませんでした。ブラウザで開いてお試しください');
  }
}
