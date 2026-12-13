/* うつろい：期間（今週・今月・期間指定）と角度をえらび、AI の読み解きを読む・のこす・文箱に仕舞う。
   見た目は css/screens.css の「うつろい」、マークアップの枠は index.html（#screen-utsuroi・#insightSheet）。
   AI とのやりとりは js/ui/share.js（AI 共有シート）。データの読み書きは js/core/model.js。

   ■ 保存（形は変えない）
     保存キーは model.insightKey(期間, 角度, 範囲)：journal:insight:{week|month}:{きょう}[:a:{角度id}] ／ custom:{開始}:{終了}[:a:{角度id}]。
     値は {text, at}。キーは **AI 共有シートを開いた時点**の期間・角度・日付で決めて閉じ込める（開いている間に切り替えても行き先は変わらない）。
   ■ 表示
     1. いま選んでいる期間・角度のキーに読み解きがあれば、それを便箋で（読み解いた日時・対象の期間・角度つき）。
     2. 無ければ「AIに読み解いてもらう」＋ 同じ期間種別の直近の読み解きを「◯月◯日に読み解いたもの」として（角度が同じものを優先）。
     3. その下に「これまでの読み解き」（journal:insight:* を読むだけ。押すと #insightSheet で全文）。
   ■ 文箱に仕舞う：同じ本文の便りが既にあれば作らない（「もう仕舞ってあります」）。仕舞ってあるものはボタンの代わりに印を出す。
   ■ 描き直し：画面を開いたとき・期間や角度を変えたとき・保存したあと・同期の受信（'data:changed'）・設定を閉じたとき・日付をまたいだとき。
     読んでいる位置（フォーカス）は保つ。AI 共有シートの中身には触れない。 */
import * as kit from './kit.js';
import * as shell from './shell.js';
import {fmtKey, jpMD, today, todayKey} from '../core/dates.js';
import {mdToHtml, mdStrip} from '../core/markdown.js';
import {digestArr, insightPrompt} from '../core/ai.js';
import {LETTERS, settings, gatherPeriod, gatherRange, insightKey, getInsight, saveInsight, restoreInsight, listInsights,
  getFubako, fubakoTitleOf, newFubakoNote, saveFubakoNote} from '../core/model.js';
import {openBridge} from './share.js';

const {html, raw, toast, bus}=kit;
const $=id=>document.getElementById(id);
const cssEsc=v=>(window.CSS&&CSS.escape)?CSS.escape(String(v)):String(v).replace(/["\\]/g,'\\$&');
const PAST_STEP=8;   // 「これまでの読み解き」を一度に見せる件数

let period='week';   // 'week' | 'month' | 'custom'
let angleId='base';  // 'base'（期間ごとの既定のお願い）か、角度の id
let pastShown=PAST_STEP;
let shown=new Map(); // 画面に出している読み解き：保存キー → {text, from}（文箱に仕舞うとき・シートを開くときに引く）
let sheetKey=null;   // #insightSheet で開いている読み解きのキー
let angleSig='';     // 角度の選択肢を作り直すかどうかの見比べ用
let seq=0;

/* ============ 期間・角度 ============ */
function customRange(){
  let from=$('uFrom').value, to=$('uTo').value;
  if(!from||!to) return null;
  if(from>to){ const t=from; from=to; to=t; }
  return {from,to};
}
const angles=()=>settings.anglePrompts||[];
// 選択中の角度（'base' のときは null）。消された角度が残っていたら base に戻す。
function currentAngle(){
  if(angleId==='base') return null;
  const a=angles().find(x=>x.id===angleId);
  if(!a) angleId='base';
  return a||null;
}
const currentKey=()=>insightKey(period, angleId, period==='custom'?customRange():null);
function periodLabel(){
  if(period==='week') return '今週';
  if(period==='month') return '今月';
  const r=customRange();
  return r?`${r.from.replaceAll('-','/')} 〜 ${r.to.replaceAll('-','/')}`:'この期間';
}
const angleName=id=>{
  if(id==='base') return 'きほんの読み解き';
  const a=angles().find(x=>x.id===id);
  return a?a.name:'いまは無い角度';
};

/* ============ 日付の言い方 ============ */
const parse=ds=>{ const [y,m,d]=ds.split('-').map(Number); return new Date(y,m-1,d); };
const shift=(ds,n)=>{ const d=parse(ds); d.setDate(d.getDate()+n); return fmtKey(d); };
const slash=ds=>{ const [y,m,d]=ds.split('-').map(Number); return (y===today.getFullYear()?'':y+'/')+m+'/'+d; };
// 「きょう」「12月9日」「2025年12月9日」
function dayText(ds){
  if(!ds) return '以前';
  if(ds===todayKey) return 'きょう';
  const y=Number(ds.slice(0,4));
  return (y===today.getFullYear()?'':y+'年')+jpMD(ds);
}
const hm=at=>{ const d=new Date(at); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); };
// 対象の期間：{kind:'1週間', span:'12/6〜12/12'}
function spanOf(it){
  if(it.period==='custom') return {kind:'えらんだ期間', span:slash(it.from)+'〜'+slash(it.to)};
  const days=it.period==='week'?7:30;
  return {kind:it.period==='week'?'1週間':'1か月', span:slash(shift(it.date,-(days-1)))+'〜'+slash(it.date)};
}
// 読み解いた日時の一行：「きょう 21:04 に読み解いたもの」「12月9日に読み解いたもの」
function whenText(it){
  const hasAt=it.at>1e11;
  if(it.day===todayKey) return (hasAt&&fmtKey(new Date(it.at))===todayKey)?'きょう '+hm(it.at)+' に読み解いたもの':'きょう読み解いたもの';
  return dayText(it.day)+'に読み解いたもの';
}
// 文箱に仕舞うときの出典。いま選んでいる期間のものは従来どおり（「うつろい・今週（角度名）」）。
function fromOfPast(it){
  const sp=spanOf(it);
  const base=it.period==='custom' ? `${it.from.replaceAll('-','/')} 〜 ${it.to.replaceAll('-','/')}` : `${slash(it.date)} までの${sp.kind}`;
  return 'うつろい・'+base+(it.angleId==='base'?'':'（'+angleName(it.angleId)+'）');
}

/* ============ AI に読み解いてもらう（AI 共有シート） ============ */
async function generate(){
  // 行き先（保存キー）と文面は、押した時点の期間・角度・日付で決める
  const p=period, range=p==='custom'?customRange():null, label=periodLabel();
  let arrNow, ctxPrev='';
  if(p==='custom'){
    if(!range){ toast('期間を選んでください'); return; }
    arrNow=await gatherRange(range.from, range.to);
  }else{
    const days=p==='week'?7:30;
    arrNow=await gatherPeriod(days,0);
    const prev=await gatherPeriod(days,days);
    const dp=digestArr(prev, LETTERS);
    const plabel=p==='week'?'1週間':'1か月';
    ctxPrev=`\n\n【その前の${plabel}】\n${dp||'（記録なし）'}`;
  }
  const dn=digestArr(arrNow, LETTERS);
  if(!dn.trim()){ toast('この期間に記録がありません'); return; }
  // 角度が選ばれていればそのプロンプト、きほんは期間ごとの既定プロンプト
  const angle=currentAngle();
  if(angle && !angle.text.trim()){ toast('この角度のプロンプトが空です。設定で書いてください'); return; }
  const key=insightKey(p, angle?angle.id:'base', range);
  if(!key) return;
  openBridge({
    title:label+'の読み解き'+(angle?'（'+angle.name+'）':''),
    sub:'記録をAIに送って、読み解きを貼り付け',
    prompt:insightPrompt(settings, p, angle),
    contextText:`【${label}の記録】\n${dn}${ctxPrev}`,
    confirmLabel:'読み解きをのこす',
    placeholder:'AIの読み解きを貼り付け',
    draftKey:'bridge:insight:'+key,
    onResult:async text=>{
      const prev=await getInsight(key);
      if(prev&&typeof prev.text==='string'){
        // 送り直し：前の読み解きと入れ替える（もとに戻せる）
        await kit.undoable(()=>saveInsight(key, text), ()=>restoreInsight(key, prev), '読み解きを入れ替えました', {after:()=>render()});
      } else {
        await saveInsight(key, text);
        await render();
        toast('読み解きをのこしました');
      }
    }
  });
}

/* ============ 文箱に仕舞う ============ */
let keeping=false;   // 仕舞っている最中（続けて押されても 1 回だけ）
async function keep(key){
  const it=shown.get(key); if(!it||keeping) return;
  keeping=true;
  try{
    if((await getFubako()).some(n=>n.text===it.text)){ toast('もう仕舞ってあります'); await refreshKept(); return; }
    await saveFubakoNote(newFubakoNote(fubakoTitleOf(it.text), it.text, it.from));
    toast('文箱に仕舞いました');
    await refreshKept();
  } finally { keeping=false; }
}
async function refreshKept(){
  await render();
  if(sheetKey&&kit.sheetOpen('insightSheet')) await fillSheet(sheetKey);
}
const keepHTML=(key, kept, id)=>kept
  ? html`<span class="u-kept" ${id?raw('id="'+id+'Done"'):''} tabindex="-1"><svg class="ico" aria-hidden="true"><use href="#i-check"/></svg>文箱に仕舞ってあります</span>`
  : html`<button class="btn btn--secondary btn--sm" type="button" ${id?raw('id="'+id+'"'):''} data-action="u-keep" data-key="${key}"><svg class="ico" aria-hidden="true"><use href="#i-fubako"/></svg>文箱に仕舞う</button>`;

/* ============ 描く ============ */
function renderControls(){
  [...$('uSeg').children].forEach(b=>b.setAttribute('aria-pressed', b.dataset.p===period?'true':'false'));
  $('uRange').hidden=period!=='custom';
  const row=$('uAngleRow'), sel=$('uAngle'), list=angles();
  if(!list.length){ row.hidden=true; angleId='base'; angleSig=''; return; }
  row.hidden=false;
  currentAngle();   // 消された角度なら base に戻す
  // 選択肢は、中身が変わったときだけ作り直す（開いている select を閉じさせない）
  const sig=JSON.stringify(list.map(a=>[a.id,a.name]));
  if(sig!==angleSig){
    angleSig=sig;
    sel.innerHTML=html`<option value="base">きほんの読み解き</option>${list.map(a=>html`<option value="${a.id}">${a.name}</option>`)}`;
  }
  if(sel.value!==angleId) sel.value=angleId;
}
// 便箋 1 枚ぶん
function letterHTML(it, o){
  const sp=spanOf(it);
  return html`
    <article class="card u-letter" aria-labelledby="${o.headId}">
      <header class="u-letter-head">
        <h2 class="u-letter-title" id="${o.headId}">${o.title}</h2>
        <p class="u-letter-meta"><span class="num">${sp.span}</span>・${angleName(it.angleId)}</p>
        <p class="u-letter-meta">${whenText(it)}</p>
      </header>
      <div class="md">${raw(mdToHtml(it.text))}</div>
      <footer class="u-letter-foot">
        ${o.regen?html`<button class="btn btn--quiet btn--sm" type="button" id="uRegen" data-action="u-gen">AIに送り直す</button>`:''}
        <span class="u-letter-gap"></span>
        ${keepHTML(it.key, o.kept, o.keepId)}
      </footer>
    </article>`;
}
const ctaHTML=()=>html`
  <div class="u-cta">
    <button class="btn btn--primary btn--block" type="button" id="uGen" data-action="u-gen"><svg class="ico" aria-hidden="true"><use href="#i-sparkle"/></svg><span>${period==='custom'?'この期間':periodLabel()}をAIに読み解いてもらう</span></button>
    <p class="field-hint">記録を AI アプリに渡し、返ってきた読み解きを貼り付けてのこします。AI が勝手に保存することはありません。</p>
  </div>`;
const emptyHTML=(title, body, action)=>html`<div class="empty"><p class="empty-title">${title}</p><p>${body}</p>${action||''}</div>`;

export async function render(){
  const my=++seq;
  renderControls();
  const area=$('uReviewArea'), pastArea=$('uPastArea');
  const range=period==='custom'?customRange():null;
  const key=currentKey();
  let hasData=false;
  if(period!=='custom'||range){
    const arr=period==='custom'?await gatherRange(range.from, range.to):await gatherPeriod(period==='week'?7:30, 0);
    hasData=arr.some(o=>o.day.murmurs.length||o.day.reflection);
  }
  const all=await listInsights();
  const keptTexts=new Set((await getFubako()).map(n=>n.text));
  if(my!==seq) return;   // 待っている間に、次の描き直しが始まった

  const cur=(hasData&&key)?all.find(it=>it.key===key):null;
  // 同じ期間種別の直近（角度が同じものを優先）
  const same=all.filter(it=>it.period===period&&it.key!==key);
  const last=cur?null:(same.find(it=>it.angleId===angleId)||same[0]||null);
  const rest=all.filter(it=>it!==cur&&it!==last);

  shown=new Map();
  const note=(it, from)=>shown.set(it.key, {text:it.text, from, item:it});
  let top;
  if(period==='custom'&&!range) top=emptyHTML('期間を選んでください','開始日と終了日を選ぶと、読み解けます。');
  else if(!hasData) top=emptyHTML('この期間に記録がありません','呟きや振り返りがたまると、ここでAIに読み解いてもらえます。',
    period==='custom'?'':html`<div class="empty-actions"><button class="btn btn--secondary" type="button" data-action="u-write">呟きをのこしにいく</button></div>`);
  else if(cur){
    const angle=currentAngle();
    note(cur, 'うつろい・'+periodLabel()+(angle?'（'+angle.name+'）':''));
    top=letterHTML(cur, {headId:'uNowTitle', title:(period==='custom'?'この期間':periodLabel())+'の読み解き', regen:true, kept:keptTexts.has(cur.text), keepId:'uKeep'});
  }
  else top=ctaHTML();
  let lastHTML='';
  if(last){
    note(last, fromOfPast(last));
    const sp=spanOf(last);
    lastHTML=html`
      <h2 class="section-label u-section" data-rule>さいごの読み解き</h2>
      ${letterHTML(last, {headId:'uLastTitle', title:sp.kind+'の読み解き', kept:keptTexts.has(last.text), keepId:'uKeepLast'})}`;
  }
  rest.forEach(it=>note(it, fromOfPast(it)));
  const visible=rest.slice(0, pastShown);
  const pastHTML=rest.length?html`
    <h2 class="section-label u-section" data-rule>これまでの読み解き</h2>
    <ul class="u-past">
      ${visible.map(it=>{ const sp=spanOf(it); return html`
        <li><button class="list-row" type="button" data-action="u-open" data-key="${it.key}">
          <span class="list-row-main">
            <span class="list-row-title"><span class="num">${dayText(it.day)}</span><span class="u-past-kind">${sp.kind}・${angleName(it.angleId)}</span></span>
            <span class="list-row-sub">${mdStrip(it.text).split('\n')[0]}</span>
          </span>
          <svg class="ico" aria-hidden="true"><use href="#i-next"/></svg>
        </button></li>`; })}
    </ul>
    ${rest.length>visible.length?html`<button class="btn btn--quiet btn--sm u-more" type="button" data-action="u-more">さらに見る（あと ${rest.length-visible.length} 件）</button>`:''}`:'';

  // 描き直しでフォーカスを落とさない（同じ役目の要素へ戻す）
  const screen=$('screen-utsuroi'), a=document.activeElement;
  const hold=(a&&(area.contains(a)||pastArea.contains(a)))?{id:a.id, key:a.dataset.key, action:a.dataset.action}:null;
  area.innerHTML=html`${top}${lastHTML}`;
  pastArea.innerHTML=pastHTML;
  if(hold){
    const back=(hold.id&&($(hold.id)||$(hold.id+'Done')))
      ||(hold.key&&screen.querySelector(`[data-action="${cssEsc(hold.action)}"][data-key="${cssEsc(hold.key)}"]`))
      ||(hold.action==='u-more'&&(screen.querySelector('[data-action="u-more"]')||screen.querySelector('.u-past li:last-child .list-row')))
      ||(hold.action==='u-gen'&&($('uGen')||$('uRegen')));
    if(back) try{ back.focus({preventScroll:true}); }catch(e){}
  }
}

/* ============ これまでの読み解きを開く（#insightSheet） ============ */
async function fillSheet(key){
  const rec=shown.get(key);
  if(!rec){ if(kit.sheetOpen('insightSheet')) kit.closeSheet(); return false; }
  const it=rec.item, sp=spanOf(it);
  $('insTitle').textContent=whenText(it);
  $('insMeta').textContent=[sp.kind+'（'+sp.span+'）', angleName(it.angleId)].join(' ・ ');
  $('insBody').innerHTML=html`<div class="md">${raw(mdToHtml(it.text))}</div>`;
  const kept=(await getFubako()).some(n=>n.text===it.text);
  const foot=$('insFoot'), had=foot.contains(document.activeElement);
  foot.innerHTML=html`<div class="sheet-actions"><span class="sheet-actions-gap"></span>${keepHTML(key, kept, 'insKeep')}</div>`;
  if(had){ const f=$('insKeep')||$('insKeepDone'); if(f) try{ f.focus({preventScroll:true}); }catch(e){} }
  return true;
}
async function openPast(key){
  if(!(await fillSheet(key))) return;
  sheetKey=key;
  kit.openSheet('insightSheet', {onClose:()=>{
    const k=sheetKey; sheetKey=null;
    // 開いた行は描き直しで入れ替わっていることがあるので、同じ読み解きの行へ戻す
    if(visible()&&!kit.anyModalOpen()&&lostFocus()){
      const row=$('uPastArea').querySelector('[data-action="u-open"][data-key="'+cssEsc(k)+'"]');
      if(row) try{ row.focus({preventScroll:true}); }catch(e){}
    }
  }});
  $('insBody').scrollTop=0;
}

/* ============ 取り付け ============ */
const visible=()=>shell.getScreen()==='utsuroi';
const lostFocus=()=>kit.focusLost();
export function mount(){
  // 期間指定の初期値：きょうまでの 7 日間
  const ago=new Date(today); ago.setDate(ago.getDate()-6);
  $('uFrom').value=fmtKey(ago);
  $('uTo').value=todayKey;
  $('uFrom').max=$('uTo').max=todayKey;
  const handlers={
    'u-period':el=>{ period=el.dataset.p; pastShown=PAST_STEP; render(); },
    'u-gen':()=>generate(),
    'u-keep':el=>keep(el.dataset.key),
    'u-open':el=>openPast(el.dataset.key),
    'u-more':()=>{ pastShown+=PAST_STEP*2; render(); },
    'u-write':()=>shell.switchScreen('murmur').then(()=>bus.emit('compose:focus'))
  };
  kit.actions($('screen-utsuroi'), handlers);
  kit.actions($('insightSheet'), handlers);
  $('uFrom').addEventListener('change', ()=>render());
  $('uTo').addEventListener('change', ()=>render());
  $('uAngle').addEventListener('change', e=>{ angleId=e.target.value; render(); });

  bus.on('screen:changed', ({screen})=>{ if(screen==='utsuroi'){ pastShown=PAST_STEP; return render(); } });
  // 同期の受信・復元・プロンプトを既定に戻した：中身が変わったかもしれない
  bus.on('data:changed', async()=>{ if(visible()){ await render(); if(sheetKey&&kit.sheetOpen('insightSheet')) await fillSheet(sheetKey); } });
  // 設定で角度を足した・消した・名前を変えた
  bus.on('sheet:close', ({id})=>{
    if(!visible()) return;
    if(id==='settingsSheet') render();
    // AI 共有シートを閉じた：押したボタンは描き直しで入れ替わっているので、同じ役目のボタンへ戻す
    if(id==='importSheet'&&!kit.anyModalOpen()&&lostFocus()){ const b=$('uRegen')||$('uGen'); if(b) try{ b.focus({preventScroll:true}); }catch(e){} }
  });
  // 日付をまたいだ：「今週」「今月」のキーが変わる
  bus.on('today:changed', ()=>{ $('uFrom').max=$('uTo').max=todayKey; if(visible()) return render(); });
}

/* 検証・デバッグ用 */
export function getState(){ return {utsuroiPeriod:period, utsuroiAngle:angleId}; }
