/* IndexedDB（保存の正）と、書き込みの知らせ（同期フック）。DB 名・バージョン・ストア名・キー体系は不変。
   Store はオブジェクトのまま公開する。Store.set / Store.del は、IndexedDB への書き込みが済んでから
   書き込みフック（setWriteHook で差し込まれた関数＝同期の送信）を呼ぶ。フックの設置は import の順番に依らない：
   sync.js が読み込み時に差し込み、差し込まれないまま書き込むと console.error で知らせる。
   書き込みは必ず Store.set / Store.del を通すこと。rawStore（フックを通さない）は同期の受信専用。
   書き込みに失敗したら（容量不足・取引の中断など）、setFailHook で差し込まれた関数（UI の知らせ）を呼んでから投げ直す。 */

/* ============ storage (IndexedDB) ============
   保存の正はここ一つ。キー体系は不変（journal:day:* / journal:settings /
   journal:insight:*）。値はオブジェクトのまま structured clone で保存する
   ので、画像(base64)を含む記録もそのまま入る。呼び出し側は get/set/del/
   listDays の4メソッドだけを使い、Step 1 以前から変更していない。 */
const DB_NAME = 'shiori';
const DB_VERSION = 1;
const STORE = 'kv';
let _db = null;

function openDB(){
  return new Promise((resolve, reject)=>{
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = ()=>{
      const db = req.result;
      if(!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = ()=>resolve(req.result);
    req.onerror = ()=>reject(req.error);
  });
}
function idbReq(mode, fn){
  return new Promise((resolve, reject)=>{
    const tx = _db.transaction(STORE, mode);
    const os = tx.objectStore(STORE);
    let out;
    const r = fn(os);
    if(r) r.onsuccess = ()=>{ out = r.result; };
    tx.oncomplete = ()=>resolve(out);
    tx.onerror = ()=>reject(tx.error);
    tx.onabort = ()=>reject(tx.error);
  });
}

/* 書き込みフック：Store.set / Store.del のたびに hook(k, v)（消したときは v=null）を呼ぶ。書き込みの完了後に呼び、待たない。
   同期を使わない確認用のページでは setWriteHook(()=>{}) と明示する（黙ってフック無しで書き込まないため）。 */
let writeHook=null, warnedNoHook=false;
export function setWriteHook(fn){ writeHook=(typeof fn==='function')?fn:null; }
export function hasWriteHook(){ return !!writeHook; }
function notifyWrite(k,v){
  if(!writeHook){
    if(!warnedNoHook){ warnedNoHook=true; console.error('[fumi] 同期フックが掛かる前に書き込みました（core/sync.js が読み込まれていません）: '+k); }
    return;
  }
  try{ writeHook(k,v); }catch(e){ console.warn('[fumi] write hook failed:',k,e); }
}
/* 書き込みの失敗の知らせ：Store.set / Store.del が失敗したとき fail(err, k) を呼ぶ（UI が利用者に知らせる）。失敗はそのあと投げ直す。 */
let failHook=null;
export function setFailHook(fn){ failHook=(typeof fn==='function')?fn:null; }
function failed(k, e){
  const err=e||new Error('write aborted: '+k);   // 取引を中断したときは error が null のことがある
  if(failHook){ try{ failHook(err, k); }catch(x){} }
  return err;
}
/* フックを通さない書き込み。同期の受信専用（他の端末から受けたものを送り返さない）。画面・model からは使わない。 */
export const rawStore = {
  async set(k,v){ await idbReq('readwrite', os=>os.put(v, k)); },
  async del(k){ await idbReq('readwrite', os=>os.delete(k)); }
};

export const Store = {
  async init(){
    _db = await openDB();
    // 永続化を要求（自動削除の対象外にしてもらう）。結果はログに残す。
    try{
      if(navigator.storage && navigator.storage.persist){
        const already = await navigator.storage.persisted();
        const granted = already ? true : await navigator.storage.persist();
        console.log('[shiori] storage.persisted():', already, '-> persist granted:', granted);
        if(navigator.storage.estimate){
          const est = await navigator.storage.estimate();
          console.log('[shiori] storage.estimate():', est);
        }
      } else {
        console.log('[shiori] StorageManager API 非対応（永続化は要求できません）');
      }
    }catch(e){ console.warn('[shiori] persist request failed:', e); }
  },
  async get(k){
    const v = await idbReq('readonly', os=>os.get(k));
    return v===undefined ? null : v;
  },
  async set(k,v){
    try{ await idbReq('readwrite', os=>os.put(v, k)); }catch(e){ throw failed(k, e); }
    notifyWrite(k,v);
  },
  async del(k){
    try{ await idbReq('readwrite', os=>os.delete(k)); }catch(e){ throw failed(k, e); }
    notifyWrite(k,null);
  },
  async listDays(){
    const keys = await idbReq('readonly', os=>os.getAllKeys());
    return (keys||[]).filter(k=>typeof k==='string' && k.startsWith('journal:day:'));
  },
  async listAll(){
    const keys = await idbReq('readonly', os=>os.getAllKeys());
    return (keys||[]).filter(k=>typeof k==='string');
  }
};
export const dayKey = ds => 'journal:day:'+ds;
