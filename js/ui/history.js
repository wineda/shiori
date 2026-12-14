/* 履歴：月のカレンダー（ヒートマップ）と、日の詳細。
   見た目は css/screens.css の「履歴」、枠は index.html（#screen-history・#detailSheet）。月の絵日記・下絵は js/ui/enikki.js。
   データは読むだけ（js/core/model.js の getDay・LETTERS・calcStreak）。書き込みはしない。

   ■ カレンダー
     - 日は <button class="cal-day">。濃さ 4 段階（.lv1〜.lv4）は「呟きの数＋振り返り 1」で決まる（段階の境は改修前と同じ）。
       数字の色は段階ごとに決めてあり、どの段階でも 4.5:1 以上（css/screens.css の表）。振り返りのある日は数字の下に点。
     - 読み上げ名は「12月7日 (月)、呟き3件・振り返りあり」。きょう＝aria-current="date"（墨の輪）、えらんだ日＝aria-pressed="true"（紅の輪）。
     - 記録の無い過去の日も開ける。未来の日は押せない（disabled）。
     - キー：Tab で届くのは 1 日ぶんだけ（えらんだ日 → きょう → 月の最後の日）。そこから ← → ↑ ↓ で日を、Home / End で週の端へ、
       PageUp / PageDown で前後の月へ。Enter / Space でひらく。広い画面（2 分割）では、矢印で移るたびに右の欄も付いてくる。
     - 月送りを続けて押しても、最後の 1 回だけが描く（描画の途中で次が来たら、前のぶんは捨てる）。
   ■ 日の詳細：スマホ〜1099px＝#detailSheet（下からのシート／600px〜 は窓）、1100px 以上＝右の欄（#histDetail）。
     振り返り → この日に出した文（返事つき）→ この日に届いた文 → 呟き（追伸・結果・こころみ・手書き・あとから・原本の画像）。
     下端（右の欄では見出しの右）に ‹ 前の日 / 次の日 ›（指で払っても、← → でも）と「この日をひらく」（＝呟き画面のその日へ。
     記録の無い日は「この日に書き足す」）。振り返りの見出しの右の「ひらく」は、振り返り画面のその日へ。
     移った先では、呟き＝一覧の見出し（#feedLabel）、振り返り＝最初の見出し（#gHead）へフォーカスを置く（body に落とさない）。
     右の欄が絵日記のあいだは ← → で日を送らない（絵日記が日の詳細に置き換わらない。レールの手引きからも外す）。
   ■ ほかの画面からの入口：bus.emit('history:open-day', {ds})（履歴へ移ってから呼ぶ）。
   ■ 知らせ：'days:changed'（日の記録が変わった＝つづけて◯日を数え直し、出ていれば描き直す）／'data:changed'（同期の受信・復元）／
             'today:changed'／'enikki:changed'（入口の行のひとこと）。 */
import * as kit from './kit.js';
import * as shell from './shell.js';
import * as enikki from './enikki.js';
import {fmtKey, jpDateShort, jpMD, today, todayKey} from '../core/dates.js';
import {getDay, echoMeta, calcStreak, LETTERS} from '../core/model.js';

const {html, bus}=kit;
const $=id=>document.getElementById(id);
const {cssEsc}=kit;
// 2 分割にする幅（css/screens.css の同じ値と対）
const WIDE='(min-width:1100px)';
const isWide=()=>matchMedia(WIDE).matches;
const visible=()=>shell.getScreen()==='history';
const paneActive=()=>isWide()&&visible();

let month=new Date(today.getFullYear(), today.getMonth(), 1);   // 表示中の月
let sel=null;          // えらんでいる日（シートか右の欄に出している日）
let paneMode='day';    // 右の欄の中身：'day' | 'enikki'
// 右の欄の中身を変える。絵日記のあいだは ← → の日送りが効かないので、レールの手引きからも外す
function setPane(m){ paneMode=m; shell.setPaneHint(m==='enikki'&&visible()); }
let calSeq=0, daySeq=0;

/* ============ 日付の小さな道具 ============ */
const parse=ds=>{ const [y,m,d]=ds.split('-').map(Number); return new Date(y,m-1,d); };
const addDays=(ds,n)=>{ const d=parse(ds); d.setDate(d.getDate()+n); return fmtKey(d); };
const ymOf=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
const monthKey=()=>ymOf(month);
const isDayKey=ds=>/^\d{4}-\d{2}-\d{2}$/.test(ds||'');
const lettersFrom=ds=>LETTERS.filter(l=>l.from===ds&&l.text).sort((a,b)=>a.to<b.to?-1:1);
const lettersTo=ds=>ds<=todayKey?LETTERS.filter(l=>l.to===ds&&l.text):[];

/* ============ カレンダー ============ */
// 濃さの段階：記録の件数（呟きの数＋振り返り 1）から。境は改修前と同じ
const levelOf=n=>n===0?0:n<=1?1:n<=3?2:n<=5?3:4;
function dayLabel(ds, day){
  const n=day.murmurs?day.murmurs.length:0, parts=[];
  if(n) parts.push('呟き'+n+'件');
  if(day.reflection) parts.push('振り返りあり');
  if(lettersFrom(ds).length) parts.push('文を出した日');
  return jpDateShort(ds)+(ds===todayKey?'・きょう':'')+'、'+(ds>todayKey?'まだ来ていない日':parts.length?parts.join('・'):'記録なし');
}
function cellHtml(ds, day){
  const n=(day.murmurs?day.murmurs.length:0)+(day.reflection?1:0), lv=levelOf(n), future=ds>todayKey;
  const label=dayLabel(ds, day);
  return html`<button type="button" class="cal-day lv${lv}${ds===todayKey?' is-today':''}" data-action="cal-day" data-ds="${ds}" tabindex="-1"
    aria-label="${label}" title="${label}" ${ds===todayKey?kit.raw('aria-current="date"'):''} ${future?kit.raw('disabled'):''}>
    <span class="cal-day-box"><span class="cal-num num">${Number(ds.slice(8))}</span>${day.reflection?html`<span class="cal-dot" aria-hidden="true"></span>`:''}</span>
  </button>`;
}
const cellOf=ds=>ds?$('calGrid').querySelector('.cal-day[data-ds="'+cssEsc(ds)+'"]'):null;
// えらんだ日の印と、Tab で届く 1 日（えらんだ日 → きょう → 押せる最後の日）
function markCells(){
  const grid=$('calGrid'), shown=(paneMode==='day'||!paneActive())?sel:null;
  const cells=[...grid.querySelectorAll('.cal-day')];
  cells.forEach(c=>{
    const on=c.dataset.ds===shown;
    c.classList.toggle('is-sel', on);
    c.setAttribute('aria-pressed', on?'true':'false');
    c.tabIndex=-1;
  });
  const ok=cells.filter(c=>!c.disabled), a=document.activeElement;
  const stop=(a&&ok.includes(a)&&a)||ok.find(c=>c.classList.contains('is-sel'))||ok.find(c=>c.dataset.ds===todayKey)||ok[ok.length-1];
  if(stop) stop.tabIndex=0;
}
/* カレンダーだけを描く（右の欄は触らない）。続けて呼ばれたら、最後の 1 回だけが描く。 */
async function renderGrid(){
  const my=++calSeq;
  const y=month.getFullYear(), m=month.getMonth(), ym=monthKey();
  const lead=new Date(y,m,1).getDay(), n=new Date(y,m+1,0).getDate();
  const keys=Array.from({length:n},(_,i)=>fmtKey(new Date(y,m,i+1)));
  const [days, entry]=await Promise.all([Promise.all(keys.map(getDay)), enikki.entryLabel(ym)]);
  if(my!==calSeq) return false;
  const grid=$('calGrid'), a=document.activeElement, holdDs=(a&&grid.contains(a))?a.dataset.ds:null;
  $('calTitle').textContent=y+'年 '+(m+1)+'月';
  $('calBack').hidden=ym===todayKey.slice(0,7);
  grid.innerHTML=html`${Array.from({length:lead},()=>html`<span class="cal-blank" aria-hidden="true"></span>`)}${keys.map((ds,i)=>cellHtml(ds, days[i]))}`;
  $('enikkiSub').textContent=entry;
  markCells();
  if(holdDs){ const c=cellOf(holdDs); if(c&&!c.disabled) focusCell(c); }
  return true;
}
function focusCell(c){
  if(!c) return false;
  $('calGrid').querySelectorAll('.cal-day[tabindex="0"]').forEach(x=>{ x.tabIndex=-1; });
  c.tabIndex=0;
  try{ c.focus({preventScroll:true}); }catch(e){}
  return true;
}
/* カレンダーと、広い画面なら右の欄も（えらんだ日。絵日記を出していたら、その月の絵日記） */
export async function render(){
  if(!(await renderGrid())) return;
  if(!paneActive()) return;
  if(paneMode==='enikki') await enikki.show(monthKey(), 'pane');
  else await showDay(sel||todayKey, {keepScroll:true});
}
async function setMonth(d){
  month=new Date(d.getFullYear(), d.getMonth(), 1);
  await render();
}
const shiftMonth=n=>setMonth(new Date(month.getFullYear(), month.getMonth()+n, 1));

/* ============ 「つづけて◯日」（カレンダーの脇に小さく。0 日のあいだは出さない） ============ */
export async function refreshStreak(){
  const n=await calcStreak();
  $('streakNum').textContent=n;
  $('calStreak').hidden=!(n>0);
}

/* ============ 日の詳細 ============ */
const ico=name=>html`<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const isImg=v=>typeof v==='string'&&v.startsWith('data:image/');
const original=(what, ds, i)=>html`<button type="button" class="hd-orig" data-action="hd-img" data-of="${what}" data-ds="${ds}" data-i="${i}" aria-label="手書きの原本を大きく見る">${ico('image')}<span>原本を見る</span></button>`;
const badges=x=>html`${x.source==='hand'?html`<span class="badge">✎ 手書き</span>`:''}${x.late?html`<span class="badge">あとから</span>`:''}`;
function replyHtml(l){
  if(!(l.reply&&l.reply.text)) return '';
  return html`<div class="hd-reply"><p class="hd-meta">↩ ${jpMD(l.reply.day||l.to)}のわたしより、${l.kokoromi?'結果':'返事'}</p><p class="hd-pen">${l.reply.text}</p></div>`;
}
function dayView(ds, day){
  const murmurs=[...(day.murmurs||[])].sort((a,b)=>a.ts-b.ts), ref=day.reflection;
  const sent=lettersFrom(ds), got=lettersTo(ds);
  const empty=!murmurs.length&&!ref&&!sent.length&&!got.length;
  const sub=empty?'記録はありません':([murmurs.length?murmurs.length+' 件の呟き':'', ref?'振り返りあり':''].filter(Boolean).join(' ・ ')||'文のやりとりのある日');
  const body=empty?html`<div class="empty hd-empty">
      <p class="empty-title">この日の記録はありません</p>
      <p>${ds===todayKey?'ひとことの呟きから、きょうをはじめましょう。':'おもいだしたことを、あとからでも残せます。'}</p>
    </div>`:html`
    ${ref?html`<section class="hd-sec">
      <div class="hd-sec-head"><h3 class="section-label" data-rule>振り返り${badges(ref)}</h3>
        <button class="btn btn--quiet btn--sm" type="button" data-action="hd-reflect" data-ds="${ds}" aria-label="この日の振り返りをひらく">ひらく</button></div>
      <p class="hd-pen hd-reflect">${ref.text}</p>
      ${isImg(ref.img)?original('reflect', ds, 0):''}
    </section>`:''}
    ${sent.length?html`<section class="hd-sec">
      <h3 class="section-label" data-rule>この日に出した文</h3>
      ${sent.map(l=>html`<div class="hd-letter">
        <p class="hd-meta">${jpMD(l.to)}のわたしへ${l.kokoromi?html` <span class="badge badge--accent">こころみ</span>`:''}</p>
        <p class="hd-pen">${l.text}</p>${replyHtml(l)}
      </div>`)}
    </section>`:''}
    ${got.length?html`<section class="hd-sec">
      <h3 class="section-label" data-rule>この日に届いた文</h3>
      ${got.map(l=>html`<div class="hd-letter">
        <p class="hd-meta">${jpMD(l.from)}のわたしから${l.kokoromi?html` <span class="badge badge--accent">こころみ</span>`:''}</p>
        ${l.readAt?html`<p class="hd-pen">${l.text}</p>${replyHtml(l)}`:html`<p class="hd-unread">まだひらいていません。呟きの画面で、結びをほどいて読めます。</p>`}
      </div>`)}
    </section>`:''}
    ${murmurs.length?html`<section class="hd-sec">
      <h3 class="section-label" data-rule>呟き</h3>
      <ul class="hd-murmurs">${murmurs.map((m,i)=>html`<li class="hd-murmur">
        <span class="hd-time num">${m.time}</span>
        <span class="hd-mark${m.kokoromi?' is-kokoromi':''}">${ico(m.kokoromi?'bulb':'murmur')}</span>
        <div class="hd-main">
          <p class="hd-text">${m.text}${m.kokoromi?html`<span class="visually-hidden">（こころみ）</span>`:''}${badges(m)}</p>
          ${isImg(m.img)?original('murmur', ds, i):''}
          ${(m.echoes||[]).map(e=>html`<div class="hd-echo"><p class="hd-meta">${echoMeta(e, ds)}</p><p class="hd-pen">${e.text}</p></div>`)}
        </div>
      </li>`)}</ul>
    </section>`:''}`;
  const isToday=ds===todayKey;
  const actions=html`
    <button class="icon-btn" type="button" data-action="hd-prev" aria-label="前の日" title="前の日 ( ← )">${ico('prev')}</button>
    <button class="icon-btn" type="button" data-action="hd-next" aria-label="次の日" title="次の日 ( → )" ${isToday?kit.raw('disabled'):''}>${ico('next')}</button>
    <span class="sheet-actions-gap"></span>
    <button class="btn btn--secondary" type="button" data-action="hd-open" data-ds="${ds}">${empty?'この日に書き足す':'この日をひらく'}</button>`;
  return {title:jpDateShort(ds), sub, body, actions};
}
/* 日の詳細を出す（広い画面の履歴＝右の欄、それ以外＝シート）。 */
async function showDay(ds, opts){
  opts=opts||{};
  if(!isDayKey(ds)||ds>todayKey) return false;
  const my=++daySeq;
  sel=ds;
  const day=await getDay(ds);
  if(my!==daySeq) return false;
  const v=dayView(ds, day), pane=paneActive();
  const t=pane?{title:$('histDate'), sub:$('histSub'), body:$('histBody'), actions:$('histActions')}
              :{title:$('detailDate'), sub:$('detailSub'), body:$('detailBody'), actions:$('detailFoot')};
  // ‹ › を押して（または ← → で）日を送ったあとも、同じ役目のボタンにフォーカスを残す
  const a=document.activeElement, holdAction=(a&&(t.actions.contains(a)||t.body.contains(a)))?(a.dataset.action||'hd-prev'):null;
  if(pane){ if(paneMode==='enikki') enikki.leavePane(); setPane('day'); }
  t.title.textContent=v.title;
  t.sub.textContent=v.sub;
  t.body.innerHTML=v.body;
  t.actions.innerHTML=pane?v.actions:html`<div class="sheet-actions hd-actions">${v.actions}</div>`;
  if(!opts.keepScroll) t.body.scrollTop=0;
  markCells();
  if(!pane){
    kit.openSheet('detailSheet', {opener:opts.opener, onClose:()=>{
      const last=sel; sel=null; markCells();
      // 払って日を送っていたら、開いたマスではなく、さいごに見ていた日のマスへ戻す
      if(visible()&&!kit.anyModalOpen()){ const c=cellOf(last); if(c&&!c.disabled) focusCell(c); }
    }});
  }
  if(holdAction&&kit.focusLost()){
    // 送った先に同じものが無ければ（振り返りの無い日の「ひらく」など）、見出しへ。フォーカスを画面の外へ落とさない
    const b=(holdAction==='hd-img'?null:t.body.querySelector('[data-action="'+holdAction+'"]'))||t.actions.querySelector('[data-action="'+holdAction+'"]:not(:disabled)')
      ||(t.actions.contains(a)?t.actions.querySelector('[data-action="hd-prev"]'):null)||t.title;
    if(b) try{ b.focus({preventScroll:true}); }catch(e){}
  }
  return true;
}
/* その日へ：表示中の月の外なら、カレンダーもその月へ送ってから出す */
async function gotoDay(ds, opts){
  if(!isDayKey(ds)||ds>todayKey) return false;
  const d=parse(ds);
  if(ymOf(d)!==monthKey()){
    month=new Date(d.getFullYear(), d.getMonth(), 1);
    sel=ds;
    if(paneMode==='enikki'&&paneActive()){ enikki.leavePane(); setPane('day'); }
    await renderGrid();
    // 描くのを待つあいだに、さらに先の日へ送られていたら（‹ › の連打）、古いほうは出さない
    if(sel!==ds) return false;
  }
  return showDay(ds, opts);
}
// 前後の日へ（未来へは行かない）
function shiftDay(n){
  const from=sel||todayKey, ds=addDays(from, n);
  if(ds>todayKey) return false;
  return gotoDay(ds);
}
async function openOriginal(el){
  const day=await getDay(el.dataset.ds);
  const x=el.dataset.of==='reflect'?day.reflection:[...(day.murmurs||[])].sort((a,b)=>a.ts-b.ts)[Number(el.dataset.i)];
  if(x&&isImg(x.img)) kit.openViewer(x.img, '手書きの原本');
}
// 呟き・振り返りの画面の、その日へ。押したボタンは画面ごと見えなくなるので、移った先の見出しへフォーカスを置く
// （ことばで探すからの移動と同じ：入力欄には置かない＝キーボードを出さない）
async function openInScreen(screen, ds){
  if(kit.sheetOpen('detailSheet')) await kit.closeSheet();
  await shell.setDay(ds);
  await shell.switchScreen(screen);
  await shell.settled();
  if(kit.focusLost()){
    const head=screen==='murmur'?$('feedLabel'):(document.getElementById('gHead')||document.querySelector('#screen-reflect h2'));
    if(head){ if(!head.hasAttribute('tabindex')) head.tabIndex=-1; try{ head.focus({preventScroll:true}); }catch(e){} }
  }
}

/* ============ 絵日記の入口 ============ */
async function openEnikki(el){
  if(paneActive()){
    setPane('enikki');
    markCells();
    await enikki.show(monthKey(), 'pane');
  } else await enikki.show(monthKey(), 'sheet', {opener:el});
}

/* ============ カレンダーのキー操作 ============ */
async function onGridKey(e){
  const b=e.target.closest&&e.target.closest('.cal-day');
  if(!b||e.isComposing||e.ctrlKey||e.metaKey||e.altKey) return;
  const ds=b.dataset.ds, d=parse(ds);
  let to=null;
  if(e.key==='ArrowLeft') to=addDays(ds,-1);
  else if(e.key==='ArrowRight') to=addDays(ds,1);
  else if(e.key==='ArrowUp') to=addDays(ds,-7);
  else if(e.key==='ArrowDown') to=addDays(ds,7);
  else if(e.key==='Home') to=addDays(ds,-d.getDay());
  else if(e.key==='End') to=addDays(ds,6-d.getDay());
  else if(e.key==='PageUp') to=fmtKey(new Date(d.getFullYear(), d.getMonth()-1, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth(), 0).getDate())));
  else if(e.key==='PageDown') to=fmtKey(new Date(d.getFullYear(), d.getMonth()+1, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth()+2, 0).getDate())));
  else return;
  e.preventDefault();   // シェルの ← →（右の欄の日送り）と二重に動かさない
  if(to>todayKey) to=todayKey;   // 未来へは行かない
  if(to===ds) return;
  const td=parse(to);
  if(ymOf(td)!==monthKey()){
    month=new Date(td.getFullYear(), td.getMonth(), 1);
    if(paneActive()){ sel=to; if(paneMode==='enikki'){ enikki.leavePane(); setPane('day'); } }
    await renderGrid();
  }
  focusCell(cellOf(to));
  if(paneActive()) await showDay(to);   // 2 分割では、右の欄も付いてくる
}

/* ============ 取り付け ============ */
export function mount(){
  const handlers={
    'cal-prev':()=>shiftMonth(-1),
    'cal-next':()=>shiftMonth(1),
    'cal-back':async()=>{ await setMonth(today); const c=cellOf(todayKey); if(c&&kit.focusLost()) focusCell(c); },
    'cal-day':el=>showDay(el.dataset.ds, {opener:el}),
    'enikki-open':el=>openEnikki(el),
    'hd-prev':()=>shiftDay(-1),
    'hd-next':()=>shiftDay(1),
    'hd-open':el=>openInScreen('murmur', el.dataset.ds),
    'hd-reflect':el=>openInScreen('reflect', el.dataset.ds),
    'hd-img':el=>openOriginal(el)
  };
  kit.actions($('screen-history'), handlers);
  kit.actions($('detailSheet'), handlers);
  const grid=$('calGrid');
  grid.addEventListener('keydown', e=>kit.safely('calendar key', ()=>onGridKey(e)));
  // 押した・移った日を、Tab で戻ってくる 1 日にする
  grid.addEventListener('focusin', e=>{ const c=e.target.closest('.cal-day'); if(c&&c.tabIndex!==0){ grid.querySelectorAll('.cal-day[tabindex="0"]').forEach(x=>{ x.tabIndex=-1; }); c.tabIndex=0; } });

  // 日の詳細（シート）：指で払う・← → で前後の日へ。絵日記は別のシートなので、ここには来ない
  const sheet=$('detailSheet');
  kit.swipe(sheet, {onSwipe:n=>{ shiftDay(n); }});
  sheet.addEventListener('keydown', e=>{
    if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey||kit.isTextField(e.target)) return;
    if(e.key==='ArrowLeft'){ e.preventDefault(); shiftDay(-1); }
    else if(e.key==='ArrowRight'){ e.preventDefault(); shiftDay(1); }
  });
  // カレンダー：指で払うと前後の月へ
  kit.swipe($('histCal'), {onSwipe:n=>{ shiftMonth(n); }});
  // 幅が 2 分割の境をまたいだら、出し先（シート／右の欄）を合わせ直す
  matchMedia(WIDE).addEventListener('change', async()=>{
    if(!visible()) return;
    if(isWide()){
      if(kit.sheetOpen('detailSheet')){ const keep=sel; await kit.closeSheet(); sel=keep; setPane('day'); }
      else if(kit.sheetOpen('enikkiSheet')){ await kit.closeSheet(); setPane('enikki'); }
    } else if(paneMode==='enikki'){ enikki.leavePane(); setPane('day'); }
    await render();
  });

  bus.on('screen:changed', ({screen})=>{ if(screen==='history'){ setPane(paneMode); return render(); } });
  // ← →（シェルから。カレンダーの外にフォーカスがあるとき）：広い画面では右の欄の日を前後へ
  // 右の欄が絵日記のあいだは日を送らない（絵日記が日の詳細に置き換わらないように。手引きからも外してある）
  bus.on('key:arrow', ({dir})=>{ if(paneActive()&&paneMode!=='enikki') shiftDay(dir); });
  // 日の記録が変わった（呟き・振り返りの保存、消す、まっさらに）
  bus.on('days:changed', async()=>{ await refreshStreak(); if(visible()) await refresh(); });
  // 同期の受信・復元：出ているものを新しい中身に（読んでいる位置はそのまま）
  bus.on('data:changed', async()=>{ await refreshStreak(); if(visible()) await refresh(); });
  bus.on('today:changed', async()=>{ await refreshStreak(); if(visible()) await refresh(); });
  bus.on('enikki:changed', async({ym})=>{ if(ym===monthKey()) $('enikkiSub').textContent=await enikki.entryLabel(ym); });
  // ほかの画面（ことばで探す）から、その日の詳細へ
  bus.on('history:open-day', async({ds})=>{
    if(!visible()||!isDayKey(ds)) return;
    await gotoDay(ds>todayKey?todayKey:ds, {opener:cellOf(ds)});
    if(paneActive()){ const c=cellOf(sel); if(c&&kit.focusLost()) focusCell(c); }
  });
  return refreshStreak();
}
// 出ているものを描き直す（カレンダー・右の欄・開いている日のシート）
async function refresh(){
  await renderGrid();
  if(paneActive()){
    if(paneMode==='day') await showDay(sel||todayKey, {keepScroll:true});
  } else if(sel&&kit.sheetOpen('detailSheet')) await showDay(sel, {keepScroll:true});
}

/* 検証・デバッグ用 */
export function getState(){ return {calMonth:new Date(month), detailDay:sel, histPane:paneMode}; }
