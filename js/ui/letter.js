/* 届いた文（過去のわたしから）：水引で結ばれたカード → ひらいた便箋（返事・つづきを結ぶ）→ 畳んだ一行。
   呟きの画面（#screen-murmur）の一覧の先頭、きょうを映しているときだけ出る。見た目は css/screens.css の「届いた文」。
   データは journal:letters（js/core/model.js の LETTERS・arrivedLetter・markLetterRead・replyToLetter・relayLetter。書き込みの形は変えない）。
   書いて出す側（未来のわたしへの伝言・結ばれている文）は js/ui/reflect.js。

   ■ どの文を出すか（core の arrivedLetter）
     宛先日が来た未読の文（複数あれば宛先の新しい順に 1 通ずつ）→ 水引のカード。無ければ、きょう読んだ文 → 畳んだ一行。
     読んだ文のうち、返事の書きかけ（控え 'henji:<あて先>'）がある文は、畳んだ一行に優先して出す
     （きょう 2 通以上ひらいた・読んだのがきのう（書いている途中で 0 時をまたいだ）でも、書きかけへ辿れる）。
   ■ 開封（readAt）
     既読の時刻を付けるのは、利用者が水引のカードを押してひらいたときだけ（markLetterRead）。
     畳んだ一行からの読み返し・描き直し・同期の受信では書き込まない。自動ではひらかない。
     ほどける動きは CSS だけで決める（.lt[data-fresh]。JS は状態を 1 度切り替えるだけで、時間を数えない）。
   ■ 返事（こころみの文なら「結果」）
     宛先日ごとに 1 つ。書き直しは上書き（replyToLetter）。書きかけは 'henji:<あて先>' に控える
     （「やめる」で捨てる。畳む・日付移動・再読み込みでは残り、便箋をひらくと欄が開き直る）。
     同期の受信などの描き直し（keep）は、返事を書いている途中の便箋に触れない。ひらいて読んでいる文は、ひらいたまま。
     「同じ日を映している」は、きょうかどうかではなく、便箋を出したときの選択日（cur.day）で見る
     （返事の途中で 0 時をまたいでも、便箋は消えない。片づいたら shell.resumeToday() で新しいきょうへ）。
   ■ つづきを結ぶ（こころみの文に結果を書いたあと）
     3 日後・1 週間後・1 か月後のわたしへ、同じ文をもう一度（relayLetter）。日数は決まった 3 つだけ
     （壊れた日付を to・relayTo に書かない）。その日にすでに文があれば結ばない。
   ■ 連絡（kit.bus）
     受ける：'day:changed'・'data:changed'（同期の受信・復元）・'letters:changed'（振り返りで結んだ・解いた）
     出す　：'letters:changed'（つづきを結んだ。振り返りの「結ばれている文」へ） */
import * as kit from './kit.js';
import * as shell from './shell.js';
import {jpMD, todayKey, agoLabel} from '../core/dates.js';
import {t, isJa} from '../core/i18n.js';
import {LETTERS, arrivedLetter, markLetterRead, replyToLetter, relayLetter} from '../core/model.js';

const {html, toast, bus, draft}=kit;
const $=id=>document.getElementById(id);
const RELAY=[[3,t('3日後')],[7,t('1週間後')],[30,t('1か月後')]];

let cur=null;        // 出している文 {to, view:'closed'|'open'|'folded', day:出したときの選択日}
let replyTo=null;    // 返事の欄を開いている文（宛先日）
let fresh=false;     // いま結びをほどいた（ほどける動きを 1 度だけ見せる）
let busyWrite=false;   // 返事・つづきの二度押しを防ぐ
// 書き込みは 1 つずつ順に（ひらいた直後の既読の保存が済む前に返事を出しても、取りこぼさない）
let chain=Promise.resolve();
const serial=fn=>{ const p=chain.then(fn, fn); chain=p.catch(()=>{}); return p; };

const letterOf=to=>LETTERS.find(l=>l.to===to)||null;
const current=()=>cur?letterOf(cur.to):null;
const onToday=()=>shell.getDay()===todayKey;
const YESTERDAY=t('きのう');
const whoOf=l=>{ const ago=agoLabel(l.from); return t('{day}のわたし',{day:ago===YESTERDAY?YESTERDAY:jpMD(l.from)}); };
const whatOf=l=>l.kokoromi?t('結果'):t('返事');
const hasReply=l=>!!(l&&l.reply&&l.reply.text);
// 結びの上の一行（この区画の見出しにもなる）
// （英語は語順が違うので、文ごと出し分ける）
const capOf=l=>isJa?html`<span>${whoOf(l)}から、</span><span>${l.kokoromi?html`<b class="lt-kk">こころみ</b>の`:''}文が届いています</span>`
  :html`<span>${l.kokoromi?html`An <b class="lt-kk">experiment</b>`:'A letter'} has arrived</span> <span>from ${whoOf(l)}</span>`;

/* ============ 組み立て ============ */
// 水引のカード。ghost＝ほどいた直後に便箋の上へ重ねて見せる写し（押せない・id を持たない）
function closedHTML(l, ghost){
  const kk=!!l.kokoromi;
  // 水引：結び目から左右へ 2 本（ほどけるとき、結び目の側から線が引かれていく）
  const inner=html`<svg class="lt-mizuhiki" viewBox="0 0 300 30" aria-hidden="true">
      <path class="lt-knot lt-knot--l" pathLength="1" d="M146 15 C132 15 130 25 143 25 C158 25 158 5 143 5 C130 5 132 15 118 15 H0"/>
      <path class="lt-knot lt-knot--r" pathLength="1" d="M146 15 C160 15 158 5 171 5 C186 5 186 25 171 25 C158 25 160 15 174 15 H300"/>
    </svg>
    <span class="lt-cap">${capOf(l)}</span>
    <span class="lt-sub">${t('結びをほどいて、ひらく')}</span>`;
  return ghost?html`<div class="card lt-closed lt-untie" aria-hidden="true" inert>${inner}</div>`
    :html`<button class="card lt-closed" id="dgClosed" type="button" data-action="lt-open">${inner}</button>`;
}
function noteHTML(l){
  const kk=!!l.kokoromi, ago=agoLabel(l.from), has=hasReply(l);
  const replying=replyTo===l.to;
  const relayedTo=(l.relayTo&&LETTERS.some(x=>x.to===l.relayTo))?l.relayTo:null;
  const what=whatOf(l);
  return html`<article class="card lt-note" id="dgNote" tabindex="-1" aria-labelledby="dgFrom">
    <p class="lt-meta" id="dgFrom"><span class="lt-meta-who"><span>${t('{who}から',{who:whoOf(l)})}</span>${ago===YESTERDAY?'':html`${isJa?'':' '}<span>${t('（{ago}）',{ago})}</span>`}</span>${kk?html`<span class="badge badge--accent">${t('こころみ')}</span>`:''}</p>
    <p class="lt-text" id="dgText">${l.text}</p>
    ${has&&!replying?html`<div class="lt-reply" id="henjiView">
      <p class="lt-reply-meta" id="henjiMeta">${t('{day}のわたしより、{what}',{day:l.reply.day===todayKey?t('きょう'):jpMD(l.reply.day), what})}</p>
      <p class="lt-reply-text" id="henjiText">${l.reply.text}</p></div>`:''}
    ${replying?html`<div class="lt-replybox" id="henjiBox">
      <label class="lt-reply-cap" id="henjiCap" for="henjiInput">${kk?t('やってみて、どうだった?'):t('{who}へ、返事',{who:whoOf(l)})}</label>
      <textarea class="field lt-input" id="henjiInput" placeholder="${kk?t('できたこと、できなかったこと。気づいたこと'):t('この文をくれたわたしに、いま伝えたいこと')}"></textarea>
      <div class="lt-actions">
        <button class="btn btn--quiet btn--sm" id="henjiCancel" type="button" data-action="lt-reply-cancel">${t('やめる')}</button>
        <button class="btn btn--primary btn--sm" id="henjiSave" type="button" data-action="lt-reply-save" data-primary>${t('{what}をのこす',{what})}</button>
      </div></div>`:''}
    ${has&&kk&&!relayedTo&&!replying?html`<div class="lt-relay" id="relayRow" role="group" aria-labelledby="relayCap">
      <span class="lt-relay-cap" id="relayCap">${t('つづきを結ぶ？')}</span>
      ${RELAY.map(([d,label])=>html`<button class="chip relay-chip" type="button" data-action="lt-relay" data-d="${d}">${label}</button>`)}</div>`:''}
    ${relayedTo?html`<p class="lt-relay-done" id="relayDone"><svg class="ico" aria-hidden="true"><use href="#i-knot"/></svg>${t('つづき：{day}のわたしへ結ばれています',{day:jpMD(relayedTo)})}</p>`:''}
    <div class="lt-foot">
      ${replying?'':has
        ? html`<button class="btn btn--quiet btn--sm" id="henjiEditBtn" type="button" data-action="lt-reply-open" aria-label="${t('{what}をなおす',{what})}">${t('{what}をなおす',{what})}</button>`
        : html`<button class="btn btn--secondary btn--sm lt-reply-btn" id="henjiBtn" type="button" data-action="lt-reply-open">${t('{what}を書く',{what})}</button>`}
      <span class="lt-foot-gap"></span>
      <button class="btn btn--quiet btn--sm" id="dgFold" type="button" data-action="lt-fold">${t('たたむ')}</button>
    </div>
  </article>`;
}
function miniHTML(l){
  const note=draft.get('henji:'+l.to)!==null?(l.kokoromi?t('（書きかけの結果）'):t('（書きかけの返事）')):hasReply(l)?(l.kokoromi?t('（結果あり）'):t('（返事あり）')):'';
  return html`<button class="list-row lt-mini" id="dgMini" type="button" data-action="lt-reopen">
    <span class="lt-dot" aria-hidden="true"></span>
    <span class="list-row-main lt-mini-label" id="dgMiniLabel">${t('{who}から',{who:whoOf(l)})}${note}</span>
    <span class="lt-mini-go">${t('読み返す')}</span></button>`;
}
function paint(){
  const wrap=$('dengonLetter'); if(!wrap) return;
  const l=current();
  if(!cur||!l){ wrap.hidden=true; wrap.innerHTML=''; delete wrap.dataset.state; delete wrap.dataset.fresh; return; }
  wrap.dataset.state=cur.view;
  if(fresh) wrap.dataset.fresh='1'; else delete wrap.dataset.fresh;
  wrap.innerHTML=html`<h2 class="visually-hidden" id="ltHead">${capOf(l)}</h2>${
    cur.view==='closed'?closedHTML(l)
    :cur.view==='folded'?miniHTML(l)
    // ほどいた直後だけ、結ばれたカードを便箋の上に重ねて残す（ほどける動きのため。押せない・読み上げない）
    :html`${fresh?closedHTML(l, true):''}${noteHTML(l)}`}`;
  wrap.hidden=false;
  // 返事の欄：控え → 無ければ保存済みの返事
  const ta=$('henjiInput');
  if(ta&&cur.view==='open'){
    const dv=draft.get('henji:'+l.to);
    ta.value=dv!==null?dv:((l.reply&&l.reply.text)||'');
    draft.bind(ta, 'henji:'+l.to, {base:()=>{ const x=letterOf(l.to); return (x&&x.reply&&x.reply.text)||''; }});
    kit.autoGrow(ta);
  }
}
const focusId=(...ids)=>{ for(const id of ids){ const el=$(id); if(el&&el.getClientRects().length){ try{ el.focus({preventScroll:true}); }catch(e){} return true; } } return false; };

/* いまの記録に合わせて出し直す。
   keep＝描き直しだけ（同期の受信・復元・伝言の書き換え）：返事を書いている途中の便箋には触れず、ひらいて読んでいる文はひらいたまま。 */
// 出す文を選ぶ：未読（core の順）→ 読んだ文のうち返事の書きかけがある文（読んだ時刻の新しい順）→ きょう読んだ文
function pick(){
  const got=arrivedLetter();
  if(got&&!got.folded) return {to:got.letter.to, view:'closed'};
  const drafted=LETTERS.filter(l=>l.to<=todayKey&&l.text&&l.readAt&&draft.get('henji:'+l.to)!==null).sort((a,b)=>b.readAt-a.readAt)[0];
  if(drafted) return {to:drafted.to, view:'folded'};
  return got?{to:got.letter.to, view:'folded'}:null;
}
function render(opts){
  const keep=!!(opts&&opts.keep);
  const sameDay=!!cur&&shell.getDay()===cur.day;   // 便箋を出したときの日を、まだ映している（0 時をまたいでも変わらない）
  if(keep&&replyTo&&cur&&cur.to===replyTo&&sameDay&&letterOf(replyTo)) return;
  const wasOpen=(keep&&cur&&cur.view==='open'&&sameDay&&letterOf(cur.to))?{to:cur.to, view:'open', day:cur.day}:null;
  const hadFocus=!!document.activeElement&&$('dengonLetter').contains(document.activeElement);
  replyTo=null; fresh=false; cur=null;
  if(wasOpen) cur=wasOpen;
  else if(onToday()){
    const got=pick();
    if(got) cur={...got, day:shell.getDay()};
  }
  // ひらいた便箋に書きかけの返事があれば、欄を開き直す（フォーカスは奪わない）
  if(cur&&cur.view==='open'&&draft.get('henji:'+cur.to)!==null) replyTo=cur.to;
  paint();
  if(hadFocus&&kit.focusLost()) focusId('henjiEditBtn','henjiBtn','dgFold','dgClosed','dgMini');
}

/* ============ 操作 ============ */
// 開封：結びをほどいて便箋を出す。既読を保存（利用者がひらいたときだけ）。
async function open(){
  if(!cur||cur.view!=='closed') return;
  const to=cur.to;
  cur={to, view:'open', day:cur.day};
  fresh=true;
  if(draft.get('henji:'+to)!==null) replyTo=to;
  paint();
  fresh=false;
  focusId('dgNote');
  showTop();
  await serial(()=>markLetterRead(to));
}
// ひらいた便箋の頭が、器の上端に隠れていたら見える所へ（scrollIntoView は枠ごと動かすので使わない）
function showTop(){
  const sc=$('screen-murmur'), w=$('dengonLetter'); if(!sc||!w) return;
  const dock=$('composeDock');
  const docked=!!dock&&getComputedStyle(dock).getPropertyValue('--mm-docked').trim()==='1';
  const top=(dock&&!docked?dock.getBoundingClientRect().bottom:sc.getBoundingClientRect().top)+12;
  const d=w.getBoundingClientRect().top-top;
  if(d<0) sc.scrollTop+=d;
}
// 畳んだ一行から読み返す（書き込まない）
function reopen(){
  if(!cur||cur.view!=='folded') return;
  cur={to:cur.to, view:'open', day:cur.day};
  if(draft.get('henji:'+cur.to)!==null) replyTo=cur.to;
  paint();
  focusId('dgNote');
  showTop();
}
// たたむ → 出し直す（次の未読の文があれば、続けて水引で届く）。書きかけの返事は控えに残る
async function fold(){
  replyTo=null;
  render();
  focusId('dgClosed','dgMini')||focusId('feedLabel');
  await followToday();
}
// 返事の途中で 0 時をまたいでいたら、片づいたところで新しい「きょう」へ（シェルが、まだその日を映しているときだけ動かす）
async function followToday(){
  const had=!!document.activeElement&&$('dengonLetter').contains(document.activeElement);
  const before=shell.getDay();
  await shell.resumeToday();
  if(shell.getDay()!==before&&(had||kit.focusLost())) focusId('dgClosed','dgMini')||focusId('feedLabel');
}
function openReply(){
  const l=current(); if(!l||cur.view!=='open') return;
  replyTo=l.to;
  paint();
  const ta=$('henjiInput');
  if(ta){ ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
}
function cancelReply(){
  if(replyTo) draft.clear('henji:'+replyTo);
  replyTo=null;
  paint();
  focusId('henjiEditBtn','henjiBtn');
  return followToday();
}
async function saveReply(){
  const l=current(), ta=$('henjiInput');
  if(!l||!ta||busyWrite) return;
  const val=ta.value.trim();
  if(!val){ ta.focus(); return; }
  busyWrite=true;
  try{
    await serial(()=>replyToLetter(l, val));
    draft.clear('henji:'+l.to);
    replyTo=null;
    paint();
    focusId('henjiEditBtn','dgFold');
    toast(l.kokoromi?t('こころみの結果をのこしました'):t('{who}へ、返事をのこしました',{who:whoOf(l)}));
  } finally { busyWrite=false; }
  await followToday();
}
// つづきを結ぶ：同じこころみの文を、n 日後のわたしへもう一度
async function relay(days){
  const l=current();
  if(!l||busyWrite||!RELAY.some(([d])=>d===days)) return;   // 決まった日数だけ（壊れた日付を relayTo・to に書かない）
  busyWrite=true;
  try{
    const r=await serial(()=>relayLetter(l, days));
    if(!r) return;
    if(!r.ok){ toast(t('{day}には、すでに文が結ばれています',{day:jpMD(r.to)})); return; }
    paint();
    if(kit.focusLost()) focusId('henjiEditBtn','dgFold');
    bus.emit('letters:changed');   // 振り返りの「結ばれている文」へ
    toast(t('{day}のわたしへ、つづきを結びました',{day:jpMD(r.to)}));
  } finally { busyWrite=false; }
}

/* ============ 取り付け ============ */
export function mount(){
  // 返事を書いている途中は、日付をまたいでも「きょう」へ自動で追従しない
  shell.setGuards({isEditing:()=>!!replyTo});
  kit.safely('letter actions', ()=>kit.actions($('dengonLetter'), {
    'lt-open':()=>open(),
    'lt-reopen':()=>reopen(),
    'lt-fold':()=>fold(),
    'lt-reply-open':()=>openReply(),
    'lt-reply-cancel':()=>cancelReply(),
    'lt-reply-save':()=>saveReply(),
    'lt-relay':el=>relay(parseInt(el.dataset.d, 10))
  }));
  bus.on('day:changed', ({passive})=>render({keep:!!passive}));
  bus.on('data:changed', ()=>render({keep:true}));
  // 伝言が書き換わった（振り返りで結んだ・解いた・取り消した）：便箋（つづきの表示など）を最新に
  bus.on('letters:changed', ()=>render({keep:true}));
  render();
}

/* ============ 検証・デバッグ用の公開口（main.js が window.__fumi に載せる） ============ */
export function getState(){ return {dengonState:cur?{to:cur.to}:null, letterView:cur?cur.view:null, henjiOpenTo:replyTo}; }
export {render};
