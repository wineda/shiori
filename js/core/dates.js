/* 日付と相対ラベル（DOM にも Store にも触れない）。すべて端末のローカル時刻。
   表示言語（core/i18n.js）が英語のときは、同じ関数が英語の表記を返す（Dec 12 (Sat)・Today・3 days ago など）。
   日本語のときの返り値は変えない。ラベルどうしを比べるときは t('きのう') のように同じ関数を通した値と比べる。 */
import {t, isJa} from './i18n.js';
export const WD = ['日','月','火','水','木','金','土'];
const WD_EN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MON_EN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const enMD=(m,d)=>MON_EN[m-1]+' '+d;
// 英語の「n 単位 前／後」（1 のときは単数）
const enSpan=(n, unit, tail)=>n+' '+unit+(n===1?'':'s')+' '+tail;

/* ============ date helpers ============ */
export function fmtKey(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
export function jpDateShort(ds){ const [y,m,day]=ds.split('-').map(Number); const dt=new Date(y,m-1,day); if(!isJa) return enMD(m,day)+' ('+WD_EN[dt.getDay()]+')'; return m+'月'+day+'日 ('+WD[dt.getDay()]+')'; }
/* 「きょう」。起動時に決め、js/ui/shell.js の checkToday() が refreshToday() で数え直す
   （戻ってきたとき・フォーカス・15 秒ごと。日付をまたいでいたら 'today:changed' を出す）。
   取り込む側は today / todayKey をそのまま読めば（生きた束縛）、refreshToday() の後は新しい値が見える。 */
export let today = new Date();
export let todayKey = fmtKey(today);
export function refreshToday(){ today = new Date(); todayKey = fmtKey(today); return todayKey; }

// 選択日の表示名（きょう／きのう／◯月◯日 (曜)）
export function dayLabel(ds){
  if(ds===todayKey) return t('きょう');
  const y=new Date(today); y.setDate(y.getDate()-1);
  if(ds===fmtKey(y)) return t('きのう');
  const [yy,mm,dd]=ds.split('-').map(Number);
  const dt=new Date(yy,mm-1,dd);
  if(!isJa) return enMD(mm,dd)+' ('+WD_EN[dt.getDay()]+')';
  return mm+'月'+dd+'日 ('+WD[dt.getDay()]+')';
}

export function tomorrowKey(){ const d=new Date(today); d.setDate(d.getDate()+1); return fmtKey(d); }
export function nextDayKey(ds){ const [y,m,d]=ds.split('-').map(Number); return fmtKey(new Date(y,m-1,d+1)); }
export function jpMD(ds){ const [y,m,d]=ds.split('-').map(Number); if(!isJa) return enMD(m,d); return m+'月'+d+'日'; }
// 書いた日から見た「◯前のわたし」ラベル
export function agoLabel(fromDs){
  const a=new Date(fromDs+'T00:00:00'), b=new Date(todayKey+'T00:00:00');
  const d=Math.round((b-a)/86400000);
  if(d<=1) return t('きのう');
  if(!isJa) return d<7?enSpan(d,'day','ago'):d<30?enSpan(Math.floor(d/7),'week','ago'):d<365?enSpan(Math.floor(d/30),'month','ago'):enSpan(Math.floor(d/365),'year','ago');
  if(d<7) return d+'日前';
  if(d<30) return Math.floor(d/7)+'週間前';
  if(d<365) return Math.floor(d/30)+'か月前';
  return Math.floor(d/365)+'年前';
}
// 今日から見た「◯後」ラベル（あて先表示用）
export function aheadLabel(toDs){
  const d=Math.round((new Date(toDs+'T00:00:00')-new Date(todayKey+'T00:00:00'))/86400000);
  if(d<=1) return t('あした');
  if(!isJa) return 'in '+(d<7?enSpan(d,'day',''):d<30?enSpan(Math.floor(d/7),'week',''):d<365?enSpan(Math.floor(d/30),'month',''):enSpan(Math.floor(d/365),'year','')).trim();
  if(d<7) return d+'日後';
  if(d<30) return Math.floor(d/7)+'週間後';
  if(d<365) return Math.floor(d/30)+'か月後';
  return Math.floor(d/365)+'年後';
}

// 呟きの日から書いた日までの経過ラベル（その日/翌日/◯日後/◯週間後/◯か月後/◯年後）。
export function elapsedLabel(fromDs, toDs){
  const a=new Date(fromDs+'T00:00:00'), b=new Date(toDs+'T00:00:00');
  const d=Math.round((b-a)/86400000);
  if(d<=0) return t('その日');
  if(d===1) return t('翌日');
  if(!isJa) return (d<7?enSpan(d,'day','later'):d<30?enSpan(Math.floor(d/7),'week','later'):d<365?enSpan(Math.floor(d/30),'month','later'):enSpan(Math.floor(d/365),'year','later'));
  if(d<7) return d+'日後';
  if(d<30) return Math.floor(d/7)+'週間後';
  if(d<365) return Math.floor(d/30)+'か月後';
  return Math.floor(d/365)+'年後';
}
// 時刻の表記（HH:MM・0 埋め）。画面の時刻はすべてこれで書く。
export function hhmm(ts){ const d=new Date(ts); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }
// 追伸/結果の書いた時刻（HH:MM）。古いデータで ts が無ければ空。
export function echoTime(e){
  if(!e.ts) return '';
  return hhmm(e.ts);
}
