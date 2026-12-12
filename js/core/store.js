/* IndexedDB（保存の正）。DB 名・バージョン・ストア名・キー体系は不変。
   Store はオブジェクトのまま公開する：同期（sync.js）が Store.set / Store.del を差し替えて
   クラウドへ流すので、呼び出し側は必ず `Store.set(...)` の形で呼ぶこと
   （`const set=Store.set` のように関数を取り出すと、差し替え前の方を掴んで同期に流れなくなる）。 */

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
    await idbReq('readwrite', os=>os.put(v, k));
  },
  async del(k){
    await idbReq('readwrite', os=>os.delete(k));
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
