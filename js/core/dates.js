/* 日付と相対ラベル（DOM にも Store にも触れない）。すべて端末のローカル時刻。 */
export const WD = ['日','月','火','水','木','金','土'];

/* ============ date helpers ============ */
export function fmtKey(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
export function jpDate(d){ return d.getFullYear()+'年'+(d.getMonth()+1)+'月'+d.getDate()+'日 ('+WD[d.getDay()]+')'; }
export function jpDateShort(ds){ const [y,m,day]=ds.split('-').map(Number); const dt=new Date(y,m-1,day); return m+'月'+day+'日 ('+WD[dt.getDay()]+')'; }
/* 「きょう」。この版では読み込み時に一度だけ決める（従来どおり）。
   取り込む側は today / todayKey をそのまま読めば、refreshToday() の後は新しい値が見える。 */
export let today = new Date();
export let todayKey = fmtKey(today);
export function refreshToday(){ today = new Date(); todayKey = fmtKey(today); return todayKey; }
export function dayOfYear(d){ const s=new Date(d.getFullYear(),0,0); return Math.floor((d-s)/86400000); }

// 選択日の表示名（きょう／きのう／◯月◯日 (曜)）
export function dayLabel(ds){
  if(ds===todayKey) return 'きょう';
  const y=new Date(today); y.setDate(y.getDate()-1);
  if(ds===fmtKey(y)) return 'きのう';
  const [yy,mm,dd]=ds.split('-').map(Number);
  const dt=new Date(yy,mm-1,dd);
  return mm+'月'+dd+'日 ('+WD[dt.getDay()]+')';
}

export function tomorrowKey(){ const d=new Date(today); d.setDate(d.getDate()+1); return fmtKey(d); }
export function nextDayKey(ds){ const [y,m,d]=ds.split('-').map(Number); return fmtKey(new Date(y,m-1,d+1)); }
export function jpMD(ds){ const [y,m,d]=ds.split('-').map(Number); return m+'月'+d+'日'; }
// 書いた日から見た「◯前のわたし」ラベル
export function agoLabel(fromDs){
  const a=new Date(fromDs+'T00:00:00'), b=new Date(todayKey+'T00:00:00');
  const d=Math.round((b-a)/86400000);
  if(d<=1) return 'きのう';
  if(d<7) return d+'日前';
  if(d<30) return Math.floor(d/7)+'週間前';
  if(d<365) return Math.floor(d/30)+'か月前';
  return Math.floor(d/365)+'年前';
}
// 今日から見た「◯後」ラベル（あて先表示用）
export function aheadLabel(toDs){
  const d=Math.round((new Date(toDs+'T00:00:00')-new Date(todayKey+'T00:00:00'))/86400000);
  if(d<=1) return 'あした';
  if(d<7) return d+'日後';
  if(d<30) return Math.floor(d/7)+'週間後';
  if(d<365) return Math.floor(d/30)+'か月後';
  return Math.floor(d/365)+'年後';
}

// 呟きの日から書いた日までの経過ラベル（その日/翌日/◯日後/◯週間後/◯か月後/◯年後）。
export function elapsedLabel(fromDs, toDs){
  const a=new Date(fromDs+'T00:00:00'), b=new Date(toDs+'T00:00:00');
  const d=Math.round((b-a)/86400000);
  if(d<=0) return 'その日';
  if(d===1) return '翌日';
  if(d<7) return d+'日後';
  if(d<30) return Math.floor(d/7)+'週間後';
  if(d<365) return Math.floor(d/30)+'か月後';
  return Math.floor(d/365)+'年後';
}
// 追伸/結果の書いた時刻（HH:MM）。古いデータで ts が無ければ空。
export function echoTime(e){
  if(!e.ts) return '';
  const d=new Date(e.ts);
  return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
}
