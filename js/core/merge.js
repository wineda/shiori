/* マージ・サンプル除去・旧形式（day.toTomorrow）の吸収。互換の核心なので、規則を変えないこと。 */
import {Store} from './store.js';
import {fmtKey} from './dates.js';
import {LETTERS, saveLetters} from './model.js';

// 日ごとの記録を非破壊にマージ：呟きは id で重複を除いて合算、振り返りは新しい方を採用。
export function mergeDay(a, b){
  const ids=new Set((a.murmurs||[]).map(m=>m.id));
  const murmurs=[...(a.murmurs||[])];
  for(const m of (b.murmurs||[])){ if(!ids.has(m.id)){ murmurs.push(m); ids.add(m.id); } }
  murmurs.sort((x,y)=>x.ts-y.ts);
  let reflection=a.reflection||null;
  if(b.reflection){
    if(!reflection || (b.reflection.savedAt||0)>(reflection.savedAt||0)) reflection=b.reflection;
  }
  // あしたへの伝言も新しい方を採用
  let toTomorrow=a.toTomorrow||null;
  if(b.toTomorrow){
    if(!toTomorrow || (b.toTomorrow.ts||0)>(toTomorrow.ts||0)) toTomorrow=b.toTomorrow;
  }
  const out={murmurs, reflection};
  if(toTomorrow) out.toTomorrow=toTomorrow;
  return out;
}

// 伝言リストのマージ（宛先日ごとに新しい方）。復元マージと同じ規則。
export function mergeLettersArr(a,b){
  const map=new Map((a||[]).map(l=>[l.to,l]));
  for(const l of (b||[])){
    const e=map.get(l.to);
    if(!e||(l.ts||0)>(e.ts||0)) map.set(l.to,l);
  }
  return [...map.values()];
}
export function mergeKeyValue(k, lv, rv){
  if(lv==null) return rv;
  if(rv==null) return lv;
  if(k.startsWith('journal:day:')) return stripSampleDay(mergeDay(lv,rv)).day;
  if(k==='journal:letters') return mergeLettersArr(lv,rv);
  if(k==='journal:fubako') return mergeFubakoArr(lv,rv);
  return lv;   // 設定・読み解きキャッシュ等はこの端末を優先
}
// 文箱のマージ（id ごとに新しい方）。伝言と同じ規則。
export function mergeFubakoArr(a,b){
  const map=new Map((a||[]).map(n=>[n.id,n]));
  for(const n of (b||[])){
    const e=map.get(n.id);
    if(!e||(n.ts||0)>(e.ts||0)) map.set(n.id,n);
  }
  return [...map.values()];
}

// 値の同一判定。Firestore はオブジェクトのキー順を並べ替えて返すため、
// JSON.stringify の素の比較では「同じ内容なのに違う」と誤判定する。キーを揃えて比べる。
export function stableStr(x){
  if(x==null) return 'null';
  if(Array.isArray(x)) return '['+x.map(stableStr).join(',')+']';
  if(typeof x==='object') return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stableStr(x[k])).join(',')+'}';
  return JSON.stringify(x);
}
export const sameVal=(a,b)=>stableStr(a===undefined?null:a)===stableStr(b===undefined?null:b);

/* ============ サンプルデータの掃除（種まきは v36 で廃止） ============
   かつての初回種まき（呟き id が s◯_◯、振り返りが下記の定型文）が、
   同期のマージでクラウドに混入し得たため、あらゆる入口で恒久的に取り除く：
   起動時の全日掃除／同期マージ／リモート受信／バックアップ復元。 */
export const SAMPLE_R_TEXTS=[
  '急がなくていい日だった。','うまくいかないこともあったけど、まあいい。','小さな幸せに、いくつか気づけた。',
  '静かに過ごせた。悪くない一日。','疲れたけれど、前に進んだ気がする。','人のやさしさに助けられた日。',
  'なんでもない日を、大切にしたい。'
];
export function isSampleMurmur(m){ return !!m && typeof m.id==='string' && /^s\d+_\d+$/.test(m.id); }
export function stripSampleDay(day){
  if(!day) return {changed:false, day};
  let changed=false;
  const murmurs=(day.murmurs||[]).filter(m=>{ if(isSampleMurmur(m)){ changed=true; return false; } return true; });
  let reflection=day.reflection||null;
  if(reflection && !reflection.source && SAMPLE_R_TEXTS.includes(reflection.text)){ reflection=null; changed=true; }
  return {changed, day:{...day, murmurs, reflection}};
}
// 起動のたびにローカル全日を掃除（同期ログイン中なら Store フック経由でクラウドにも反映）
export async function cleanSampleData(){
  const keys=await Store.listDays();
  for(const k of keys){
    const {changed, day}=stripSampleDay(await Store.get(k));
    if(!changed) continue;
    if(!day.murmurs.length && !day.reflection) await Store.del(k);
    else await Store.set(k, day);
  }
}

// 旧形式（day.toTomorrow）を journal:letters へ吸収する（初回・復元後）。
export async function absorbToTomorrow(){
  const keys=await Store.listDays();
  let changed=false;
  for(const k of keys){
    const day=await Store.get(k);
    if(day && day.toTomorrow && day.toTomorrow.text){
      const ds=k.slice('journal:day:'.length);
      const [y,m,d]=ds.split('-').map(Number);
      const to=fmtKey(new Date(y,m-1,d+1));
      if(!LETTERS.some(l=>l.to===to)){
        const e={from:ds, to, text:day.toTomorrow.text, ts:day.toTomorrow.ts||0};
        if(day.toTomorrow.readAt) e.readAt=day.toTomorrow.readAt;
        LETTERS.push(e);
      }
      delete day.toTomorrow;
      await Store.set(k,day);
      changed=true;
    }
  }
  if(changed) await saveLetters();
}
