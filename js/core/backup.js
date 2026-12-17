/* バックアップ（JSON）の書き出し・復元のデータ部、旧アプリのバックアップ変換、Markdown 書き出し。
   画面（確認ダイアログ・トースト・描き直し）は呼び出し側が持つ。 */
import {Store, dayKey} from './store.js';
import {WD, fmtKey, jpMD, elapsedLabel, echoTime} from './dates.js';
import {t as tr} from './i18n.js';
import {getDay, LETTERS} from './model.js';
import {mergeDay, mergeFubakoArr, stripSampleDay} from './merge.js';

/* ============ export ============ */
export async function buildExportMd(fromDs,toDs){
  const [fy,fm,fd]=fromDs.split('-').map(Number);
  const [ty,tm,td]=toDs.split('-').map(Number);
  let d=new Date(fy,fm-1,fd); const end=new Date(ty,tm-1,td);
  let out=`# YourFumi エクスポート\n\n期間: ${fromDs} 〜 ${toDs}\n`;
  let has=false;
  while(d<=end){
    const ds=fmtKey(d);
    const day=await getDay(ds);
    const sentL=LETTERS.filter(l=>l.from===ds && l.text).sort((a,b)=>a.to<b.to?-1:1);
    if((day.murmurs&&day.murmurs.length)||day.reflection||sentL.length){
      has=true;
      out+=`\n## ${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 (${WD[d.getDay()]})\n`;
      if(day.murmurs&&day.murmurs.length){
        out+=`\n### 呟き\n`;
        [...day.murmurs].sort((a,b)=>a.ts-b.ts).forEach(m=>{
          out+=`- ${m.time} ${m.kokoromi?'【こころみ】':''}${m.text}${m.source==='hand'?'（手書き）':''}\n`;
          (m.echoes||[]).forEach(e=>{
            const el=elapsedLabel(ds,e.day), t=echoTime(e);
            const inner=[el===tr('その日')?null:el, t].filter(Boolean).join(' ');
            out+=`  - ${e.result?'結果':'追伸'}${inner?'（'+inner+'）':''}: ${e.text}\n`;
          });
        });
      }
      if(day.reflection){
        out+=`\n### 振り返り${day.reflection.source==='hand'?'（手書き）':''}\n${day.reflection.text}\n`;
      }
      sentL.forEach(l=>{
        out+=`\n### ${jpMD(l.to)}のわたしへの${l.kokoromi?'こころみ':'伝言'}\n${l.text}\n`;
        if(l.reply&&l.reply.text) out+=`↩ ${l.kokoromi?'結果':'返事'}（${jpMD(l.reply.day)}）: ${l.reply.text}\n`;
      });
    }
    d.setDate(d.getDate()+1);
  }
  return {text:out, hasContent:has};
}
export const exportFileName=(from,to)=>`fumi_${from}_${to}.md`;

/* ============ JSON backup / restore（§8.5・最後の砦） ============
   Markdown（§6）＝読む・共有する用。JSON＝画像も含めて丸ごと戻す用。
   schemaVersion で将来の移行に備える。 */
export const SCHEMA_VERSION = 1;

export async function buildBackup(){
  const keys = (await Store.listAll()).filter(k=>k.startsWith('journal:'));
  const data = {};
  for(const k of keys){ data[k] = await Store.get(k); }
  return { app:'shiori', schemaVersion:SCHEMA_VERSION, exportedAt:Date.now(), data };
}
export const backupFileName=()=>`fumi_backup_${fmtKey(new Date())}.json`;

/* ============ 旧アプリ（感情記録版）バックアップの取り込み ============
   version/messages 形式（app:'shiori' ではない別アプリの書き出し）を、現行の
   栞バックアップ形状へ変換する。messages→呟き、dailyReflections→振り返り。
   感情・フラグ・睡眠・歩数（emotions/flags/dailyRecords）は現行アプリに置き場所が
   ないため取り込まない（睡眠・歩数の件数は確認画面で通知する）。変換後は通常の
   復元（マージ／上書き）フローにそのまま載る。id は元の値を残すので、同じファイルを
   再度取り込んでも mergeDay が重複を除く。 */
export function isLegacyBackup(obj){
  return !!obj && obj.app!=='shiori' && Array.isArray(obj.messages);
}
export const LEGACY_REFLECT_FIELDS=[
  ['wins','よかったこと'],
  ['difficulties','難しかったこと'],
  ['insights','気づき'],
  ['tomorrowFirstAction','明日の最初の一歩'],
  ['summary','まとめ'],
];
export function composeLegacyReflection(r){
  const parts=[];
  for(const [key,label] of LEGACY_REFLECT_FIELDS){
    const v=((r&&r[key])||'').trim();
    if(v) parts.push(label+'\n'+v);
  }
  return parts.join('\n\n');
}
export function convertLegacyBackup(obj){
  const data={};
  const dayOf=ds=>{ const k=dayKey(ds); if(!data[k]) data[k]={murmurs:[], reflection:null}; return data[k]; };
  // messages → 呟き（日付はタイムスタンプのローカル日で振り分ける）
  let mCount=0;
  (obj.messages||[]).forEach((m,i)=>{
    const text=((m&&m.text)||'').trim();
    if(!text) return;
    const ts=Number(m&&m.timestamp)||Date.now();
    const dt=new Date(ts);
    const time=String(dt.getHours()).padStart(2,'0')+':'+String(dt.getMinutes()).padStart(2,'0');
    const id=(m&&m.id!=null)?String(m.id):('leg'+ts+'-'+i);
    dayOf(fmtKey(dt)).murmurs.push({id, text, ts, time, source:'import'});
    mCount++;
  });
  for(const k of Object.keys(data)) data[k].murmurs.sort((a,b)=>a.ts-b.ts);
  // dailyReflections → 振り返り
  let rCount=0;
  (obj.dailyReflections||[]).forEach(r=>{
    const ds=r&&r.date;
    if(!ds || !/^\d{4}-\d{2}-\d{2}$/.test(ds)) return;
    const text=composeLegacyReflection(r);
    if(!text) return;
    dayOf(ds).reflection={text, savedAt:Number(r.updatedAt)||0, source:'import'};
    rCount++;
  });
  return {
    app:'shiori', schemaVersion:SCHEMA_VERSION, exportedAt:obj.exportedAt||Date.now(),
    data,
    _legacy:{messages:mCount, reflections:rCount, skippedRecords:Array.isArray(obj.dailyRecords)?obj.dailyRecords.length:0}
  };
}

/* バックアップファイルの中身（文字列）を検査して、復元できる形にする。
   返り値：{obj, legacy}（legacy は旧アプリから変換したときの件数）か、{error:'json'|'notfumi'|'newer'}。 */
export function readBackup(text){
  let obj;
  try{ obj=JSON.parse(text); }
  catch(e){ return {error:'json'}; }
  let legacy=null;
  if(isLegacyBackup(obj)){ obj=convertLegacyBackup(obj); legacy=obj._legacy; }
  if(!obj || obj.app!=='shiori' || !obj.data || typeof obj.data!=='object') return {error:'notfumi'};
  if(typeof obj.schemaVersion==='number' && obj.schemaVersion>SCHEMA_VERSION) return {error:'newer'};
  return {obj, legacy};
}
/* 復元（データ部）。mode は 'overwrite'（journal:* を全部消してから書く）か、それ以外＝マージ（非破壊）。
   このあと呼び出し側で loadLetters → absorbToTomorrow → loadSettings をやり直してから描き直すこと。 */
export async function restoreData(obj, mode){
  const data=obj.data;
  if(mode==='overwrite'){
    const existing=(await Store.listAll()).filter(k=>k.startsWith('journal:'));
    for(const k of existing) await Store.del(k);
    for(const k of Object.keys(data)){
      const v=k.startsWith('journal:day:')?stripSampleDay(data[k]).day:data[k];
      await Store.set(k, v);
    }
  } else { // merge（非破壊）
    for(const k of Object.keys(data)){
      if(k.startsWith('journal:day:')){
        const cur=await Store.get(k);
        await Store.set(k, stripSampleDay(cur?mergeDay(cur,data[k]):data[k]).day);
      } else if(k==='journal:letters'){
        // 伝言は宛先日ごとに新しい方を採用
        const cur=(await Store.get(k))||[];
        const map=new Map(cur.map(l=>[l.to,l]));
        for(const l of (data[k]||[])){
          const e=map.get(l.to);
          if(!e || (l.ts||0)>(e.ts||0)) map.set(l.to,l);
        }
        await Store.set(k,[...map.values()]);
      } else if(k==='journal:fubako'){
        // 文箱は id ごとに新しい方を採用（非破壊）
        await Store.set(k, mergeFubakoArr((await Store.get(k))||[], data[k]||[]));
      } else {
        const cur=await Store.get(k);           // 設定・読み解きキャッシュは既存を尊重
        if(cur==null) await Store.set(k, data[k]);
      }
    }
  }
}
