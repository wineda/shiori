/* 振り返り：集めた呟き → 本文（便箋）→ 未来のわたしへの伝言（きょうだけ）→ 結ばれている文。下端に保存バー。
   見た目は css/screens.css の「振り返り」、マークアップの枠は index.html（#screen-reflect）。
   データの読み書きは js/core/model.js（saveReflectionData・LETTERS など。書き込みの形は変えない）。
   届いた文（水引・返事・つづき）は呟きの画面の持ち物で、ここは「書いて出す側」だけを持つ。

   ■ 保存（「あしたへ文を出す」／過去日は「この日から文を出す」）
     - 保存先は、押した瞬間に映している日。過去日は late が付く（core）。手書き由来の source は残る（core）。
     - 本文が空でも、伝言だけで出せる。どちらも空なら何もしない。
   ■ 伝言の書き換え規則（データの意味を守る）
     保存のときに伝言（journal:letters）へ手を付けるのは、**伝言欄の中身が、そのあて先に結ばれている文と違うとき**だけ：
       ・あて先に文が無く、欄に文面がある            → 結ぶ
       ・あて先に文があり、文面かこころみの印が違う  → 上書き（宛先日ごとに 1 通）
       ・あて先に文があり、欄を空にした              → 取り消し
     欄に触れていない／触れたが結ばれている文と同じに戻した ときは dengon を渡さない（null）＝既存の伝言
     （from・ts・readAt・reply・relayTo）はそのまま残る。あて先は「書いた日より後の、実在する日付」だけ（isDateKey）。
     「触れた」は、欄へ読み込んだときの値（dgBase）から利用者が変えたかで見る。読み込んだままの欄は、
     結ばれている文があとから変わっても（解いた・同期で書き直された）書きかけにせず、描き直しで読み直す。
     結びを解いたあて先が欄のあて先なら、欄と控えも空にする（「もとに戻す」で欄・控えも戻る）。
     過ぎた日あての控えは「あした」あてへ移すが、あしたにすでに文が結ばれているときは、その先の空いている日あてへ移す
     （結ばれている文を、古い控えで黙って置き換えない）。
   ■ 書きかけ（kit.draft。端末の中だけ）
     本文 'reflect:<日>'／伝言 'dengon:<あて先>'／こころみの印 'dengonkk:<あて先>'（'1'＝つける／'0'＝外す）。
     日付移動・タブ移動・再読み込み・同期の受信で消えない。出したら消える。
     描き直し（passive）は、書きかけ・入力中の欄を上書きしない。
     本文の控えより新しい「出した文」（savedAt が控えた時刻より後）が届いていたら（同期・上書きの復元）、欄には出した文を出し、
     控えは 'reflectold:<日>' へ移して #rfStale で「書きかけに戻す／捨てる」を選ばせる（古い控えで、届いた文を黙って隠さない・上書きしない）。
     打っている最中に届いたときは欄はそのままにして、「出した文を見る」（いまの欄を前の書きかけとして控え、出した文を出す）を置く。
   ■ 出したときの知らせ
     その日に出した伝言（from がその日の文）があるときだけ「文を出しました」。伝言が無ければ「振り返りをのこしました」
     （本文だけでは、あしたの朝に何も届かないので）。下端の状態も同じ（「21:10 に出しました」／「21:10 にのこしました」）。
     伝言が畳まれていて空のときは、見出しの添え書きに「書くと、あしたの朝に届きます」。
   ■ 日付またぎ（heldDay）
     「きょう」を書いている途中で 0 時を過ぎたら、その日を映している間は書き始めたときのまま保つ
     （伝言の欄・あて先・控え）。出す・ほかの日へ移る・さらに 1 日進む、で解ける。
     下端の状態（「書きかけ」「◯:◯◯ に出しました」）は、いつも「映している日の記録」から作り直す。
   ■ 連絡（kit.bus）
     受ける：'screen:changed'・'day:changed'・'today:changed'・'data:changed'（同期の受信・復元）・'days:changed'・'letters:changed'
     出す　：'days:changed'（日の記録を書いた）・'letters:changed'（伝言を結んだ・解いた・取り消した）
   ■ 下端の保存バー
     画面（スクロールする器）の下端に sticky。高さを --bar-h に入れ、トーストはその上に出る（css/shell.css の --toast-bottom）。 */
import * as kit from './kit.js';
import * as shell from './shell.js';
import {openBridge} from './share.js';
import {fmtKey, jpMD, todayKey, dayLabel, tomorrowKey, nextDayKey, aheadLabel, hhmm} from '../core/dates.js';
import {DEFAULT_PROMPTS, draftContext} from '../core/ai.js';
import {t, isJa} from '../core/i18n.js';
import {getDay, echoMeta, saveReflectionData, LETTERS, untieLetter, pendingLetters, settings,
  snapshotLetter, restoreLetter} from '../core/model.js';

const {html, toast, bus, draft}=kit;
const $=id=>document.getElementById(id);
const G_HEAD=5;                       // 集めた呟き：多い日に、はじめに見せる件数
const FOLD_KEY='fumi:gatheredFolded'; // 集めた呟きを畳んでいるか（端末の中だけの好み）

let heldDay=null;          // 日付をまたいでも書きつづけている日
let dengonDest='tomorrow'; // 書く側のあて先（'tomorrow' | 'YYYY-MM-DD'）
let dengonKokoromi=false;  // 書く側の「こころみ」の印
let dengonOpen=false;      // 伝言の欄をひらいているか
let reflectSaved='';       // 映している日の、保存済みの本文
let savedAt=null;          // 同・保存した時刻
let savedMeta=[];          // 同・印（あとから・手書き）
let gAll=false;            // 集めた呟きを全部見せているか（日が変わると戻る）
let gFolded=false;
let saving=false;
let dgBase=null;           // 伝言の欄へ読み込んだときの値 {to, text, kk, fromDraft}（利用者が変えたかを見る元）
let growReflect=()=>{}, growDengon=()=>{};

const day=()=>shell.getDay();
const onScreen=()=>shell.getScreen()==='reflect';
const isDateKey=s=>{
  if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y,m,d]=s.split('-').map(Number);
  return fmtKey(new Date(y,m-1,d))===s;
};
const isWritingDay=()=>day()===todayKey||(!!heldDay&&day()===heldDay);
const isHeld=()=>!!heldDay&&day()===heldDay;
// 書く側から見た「あした」（書きつづけている日があれば、その翌日＝書き始めたときの「あした」）
const writeTomorrowKey=()=>isHeld()?nextDayKey(heldDay):tomorrowKey();
const destKey=()=>dengonDest==='tomorrow'?writeTomorrowKey():dengonDest;
const letterTo=to=>LETTERS.find(l=>l.to===to)||null;
const hasDengonDraft=to=>draft.get('dengon:'+to)!==null||draft.get('dengonkk:'+to)!==null;
// その日に出した伝言があるか（あれば「文を出しました」、無ければ「振り返りをのこしました」）
const sentFrom=ds=>LETTERS.some(l=>l.from===ds);
const oldKey=ds=>'reflectold:'+ds;

/* ============ 書きかけの伝言 ============ */
// 欄の中身が、あて先に結ばれている文と違うか（＝保存で伝言に手を付けるか）
function dengonDirty(){
  if(!isWritingDay()) return false;
  const el=$('dengonInput'), to=destKey();
  if(!el||!isDateKey(to)||to<=day()) return false;
  // 読み込んだままの欄（利用者が変えていない・控えも無い）は、結ばれている文があとから変わっていても「触れていない」
  if(dgBase&&dgBase.to===to&&!dgBase.fromDraft&&el.value===dgBase.text&&dengonKokoromi===dgBase.kk&&!hasDengonDraft(to)) return false;
  const ex=letterTo(to), txt=el.value.trim();
  if(!ex) return !!txt;
  if(el.value===ex.text||txt===String(ex.text||'').trim()) return dengonKokoromi!==!!ex.kokoromi;
  return true;
}
// 控える：文面が結ばれている文と違えば文面を、印が違えば印を。空にした（取り消しの意思）は控えない。
function saveDengonDraft(){
  const el=$('dengonInput'), k=destKey(); if(!el||!isDateKey(k)) return;
  const ex=letterTo(k), txt=el.value.trim();
  if(!txt){ draft.clear('dengon:'+k); draft.clear('dengonkk:'+k); return; }
  const sameText=!!ex&&(el.value===ex.text||txt===String(ex.text||'').trim());
  if(sameText) draft.clear('dengon:'+k); else draft.set('dengon:'+k, el.value);
  if(dengonKokoromi!==!!(ex&&ex.kokoromi)||!sameText) draft.set('dengonkk:'+k, dengonKokoromi?'1':'0');
  else draft.clear('dengonkk:'+k);
}
/* 過ぎた日あてになった書きかけの伝言を片づける。文面は捨てず、「あした」あての書きかけが無ければそこへ移す
   （いちばん新しいあて先のものを 1 つ。こころみの印も一緒に）。
   あしたにすでに文が結ばれているときは、その先で「文も控えも無い」いちばん近い日あてへ移す
   （結ばれている文を、古い控えで置き換えない。欄にはその日あての書きかけとして出る）。 */
function carryStaleDengonDrafts(){
  const limit=isHeld()?heldDay:todayKey;
  const stale=draft.keys().filter(k=>k.startsWith('dengon:')&&isDateKey(k.slice(7))&&k.slice(7)<=limit).sort();
  let t=writeTomorrowKey();
  let keep=stale.length&&draft.get('dengon:'+t)===null ? stale[stale.length-1].slice(7) : null;
  if(keep&&letterTo(t)){
    let free=null, k=t;
    for(let i=0;i<60&&!free;i++){ k=nextDayKey(k); if(!letterTo(k)&&!hasDengonDraft(k)) free=k; }
    if(free) t=free; else keep=null;
  }
  if(keep){ draft.move('dengon:'+keep, 'dengon:'+t); draft.move('dengonkk:'+keep, 'dengonkk:'+t); }
  draft.keys().filter(k=>/^dengon(kk)?:/.test(k)&&(k.slice(k.indexOf(':')+1)<=limit||!isDateKey(k.slice(k.indexOf(':')+1)))).forEach(k=>draft.clear(k));
}
function releaseHold(){
  if(!heldDay) return;
  heldDay=null;
  carryStaleDengonDrafts();
  if(dengonDest!=='tomorrow'&&dengonDest<=todayKey) dengonDest='tomorrow';
  setDateLimits();
}
function setDateLimits(){ const d=$('destDate'); if(d) d.min=writeTomorrowKey(); }

/* ============ 見出し・ボタンの文言（映している日に合わせる） ============ */
function updateDayUI(){
  const isToday=day()===todayKey;
  const lb=isToday?'きょう':dayLabel(day());
  $('gTitle').textContent=isJa?lb+(/\)$/.test(lb)?' に':'')+'集めた呟き':(isToday?t('きょう集めた呟き'):'Whispers from '+lb);
  $('saveReflect').textContent=isToday?t('あしたへ文を出す'):t('この日から文を出す');
  // 伝言と、結ばれている文は「書いている日」だけ（過去日には出さない）
  $('dengonWrap').hidden=!isWritingDay();
  if(!isWritingDay()) $('pendingWrap').hidden=true;
}

/* ============ 集めた呟き ============ */
// 本文欄の下の添え書き：AI の下書きを入れた知らせ（data-ai）か、下書きを頼めない理由
function setAiNote(reset){
  const n=$('aiNote');
  if(reset) delete n.dataset.ai;
  if(n.dataset.ai) return;
  n.textContent=$('aiDraftBtn').disabled?t('呟きがあると、AIに下書きを頼めます。'):'';
}
let gSeq=0;
async function renderGathered(opts){
  const ds=day(), seq=++gSeq;
  const d=await getDay(ds);
  if(ds!==day()||seq!==gSeq) return;   // 待っている間に日が変わった・次の描画が始まった
  const list=$('gList'), more=$('gMore'), n=d.murmurs.length;
  $('gCount').textContent=t('{n} 件',{n});
  const ai=$('aiDraftBtn');
  ai.disabled=!n;
  setAiNote();
  $('gToggle').setAttribute('aria-expanded', gFolded?'false':'true');
  $('gBody').hidden=gFolded;
  if(!n){
    list.innerHTML=html`<li class="rf-g-empty">${ds===todayKey?t('きょうはまだ呟きがありません。'):t('この日の呟きはありません。')}</li>`;
    more.hidden=true;
    return;
  }
  const sorted=[...d.murmurs].sort((a,b)=>a.ts-b.ts);
  const cut=(!gAll&&n>G_HEAD+1)?G_HEAD:n;
  list.innerHTML=html`${sorted.slice(0,cut).map((m,i)=>{
    // 追伸・結果も内省の素材として、呟きの下に添える。結果がまだのこころみには、そっと印を残す
    const hasResult=(m.echoes||[]).some(e=>e.result);
    return html`<li class="rf-g-item" ${opts&&opts.focusAt===i?kit.raw('tabindex="-1"'):''}>
      <svg class="ico rf-g-ico" aria-hidden="true"><use href="${m.kokoromi?'#i-bulb':'#i-murmur'}"/></svg>
      <div class="rf-g-main">${m.kokoromi?html`<span class="visually-hidden">${t('こころみ：')}</span>`:''}<p class="rf-g-text">${m.text}</p>
        ${(m.echoes||[]).map(e=>html`<p class="rf-g-echo"><span class="rf-g-echo-meta">${echoMeta(e, ds)}</span>${e.text}</p>`)}
        ${(m.kokoromi&&!hasResult)?html`<p class="rf-g-ask">${t('どうだった?（まだ結果がありません）')}</p>`:''}
      </div></li>`;
  })}`;
  more.hidden=cut>=n;
  if(cut<n) more.textContent=t('すべて見る（あと {n} 件）',{n:n-cut});
  if(opts&&opts.focusAt!==undefined){
    const li=list.querySelector('[tabindex="-1"]');
    if(li) try{ li.focus({preventScroll:true}); }catch(e){}
  }
}

/* ============ 下端の状態・保存ボタン ============ */
function clockOf(ts){
  if(typeof ts!=='number'||!isFinite(ts)||ts<=0) return '';
  const d=new Date(ts);
  if(isNaN(d.getTime())||d.getFullYear()<2000||d.getFullYear()>2200) return '';
  const k=fmtKey(d);
  return k===todayKey?hhmm(ts):jpMD(k);
}
function updateStatus(){
  const inp=$('reflectInput'), note=$('savedNote'), btn=$('saveReflect');
  const txt=inp.value.trim();
  const dgDirty=dengonDirty();
  const dgTxt=dgDirty?$('dengonInput').value.trim():'';
  btn.disabled=!txt&&!dgTxt;
  // 書きかけ＝出していない変更がある（本文が保存済みと違う／伝言が結ばれている文と違う）
  const pendingText=!!txt&&txt!==reflectSaved.trim();
  let s='', tail='';
  const DRAFT=t('書きかけ');
  if(pendingText||dgDirty) s=DRAFT;
  else if(reflectSaved){
    const c=clockOf(savedAt), sent=sentFrom(day());
    const verb=sent?'出しました':'のこしました';
    // 英語は「Sent at 21:10」「Sent on Dec 11」（時刻は at、日付は on）
    if(!isJa) s=c?(sent?'Sent ':'Kept ')+(/:/.test(c)?'at ':'on ')+c:(sent?'Sent':'Kept');
    else s=(c?(/月/.test(c)?c+'に'+verb:c+' に'+verb):(sent?'出してあります':'のこしてあります'));
    if(savedMeta.length) tail=t('（{list}）',{list:savedMeta.join(t('・'))});
  }
  // 括弧の印（あとから・手書き）は、語の途中で折らない（ひとかたまりで次の行へ）
  if(note.textContent!==s+tail) note.innerHTML=html`${s}${tail?html`<span class="rf-bar-meta">${tail}</span>`:''}`;
  note.classList.toggle('is-draft', s===DRAFT);
  // 出していない変更があるときだけ、主ボタンを紅に（出したあとは落ち着いた見た目。押せば出し直せる）
  const calm=!btn.disabled&&s!==DRAFT;
  btn.classList.toggle('btn--primary', !calm);
  btn.classList.toggle('btn--secondary', calm);
  // 伝言の見出しの添え書き（畳んでいても、書いてあることが分かるように）
  const meta=$('dengonMeta');
  if(meta){
    const has=!!$('dengonInput').value.trim();
    meta.textContent=dgDirty?DRAFT:(has&&!dengonOpen?t('結んであります'):(!has&&!dengonOpen?t('書くと、あしたの朝に届きます'):''));
  }
}

/* ============ 伝言（書く側）：あて先・こころみ・欄 ============ */
function setDengonOpen(on){
  dengonOpen=!!on;
  $('dengonToggle').setAttribute('aria-expanded', dengonOpen?'true':'false');
  $('dengonBody').hidden=!dengonOpen;
  if(dengonOpen) growDengon();
  updateStatus();
}
// こころみ（やってみることを託す文）の印。見出し・書き出しの促しが変わる。
function setDengonKokoromi(on){
  dengonKokoromi=!!on;
  $('destKokoromi').setAttribute('aria-pressed', dengonKokoromi?'true':'false');
  const input=$('dengonInput'), hint=$('dengonHint');
  if(dengonKokoromi){
    $('dengonLabel').textContent=t('未来のわたしへ、こころみの文');
    input.placeholder=t('やってみること。そして、確かめたいこと');
    hint.innerHTML=html`${t('えらんだ日の朝、届きます。その日の返事が、そのまま結果になります。')}<br>${t('例）')}<span class="rf-eg">${t('今週は夜11時に寝てみる。朝がラクになったかな?')}</span>`;
  }else{
    $('dengonLabel').textContent=t('未来のわたしへ、ひとこと');
    input.placeholder=t('その日のわたしに、伝えておきたいこと');
    hint.textContent=t('えらんだ日の朝、呟き画面に結んで届きます。書かなければ、振り返りだけをのこします。');
  }
}
/* あて先を決め、その日の書きかけ → 無ければ、その日に結ばれている文を欄に呼び出す（こころみの印も一緒に）。
   passive＝描き直し：利用者が変えた欄（読み込んだときの値 dgBase と違う中身）は上書きしない。
   読み込んだままの欄は、いまの記録から読み直す（解いた・同期で書き直された文を、古い文面のまま残さない）。 */
function setDengonDest(v, opts){
  const passive=!!(opts&&opts.passive);
  const el=$('dengonInput');
  const prevTo=destKey();
  const userChanged=!!dgBase&&dgBase.to===prevTo&&(el.value!==dgBase.text||dengonKokoromi!==dgBase.kk);
  if(v!=='tomorrow'&&(!isDateKey(v)||v<writeTomorrowKey())) v='tomorrow';   // 過ぎた日・壊れた日付は あした に丸める
  dengonDest=v;
  const isT=v==='tomorrow', to=destKey();
  $('destTomorrow').setAttribute('aria-pressed', isT?'true':'false');
  const pick=$('destPick');
  pick.setAttribute('aria-pressed', isT?'false':'true');
  pick.textContent=isT?t('日付をえらぶ'):jpMD(v);
  pick.setAttribute('aria-label', isT?t('あて先の日付をえらぶ'):t('あて先 {day}（日付をえらび直す）',{day:jpMD(v)}));
  const dd=$('destDate'); dd.value=isT?'':v;
  const note=$('destNote');
  if(isHeld()){ note.textContent=t('{day}のわたしへ（日付が変わったので、{when}届きます）',{day:jpMD(to), when:to===todayKey?t('きょう'):aheadLabel(to)}); note.hidden=false; }
  else if(isT){ note.textContent=''; note.hidden=true; }
  else { note.textContent=t('{day}（{ahead}）のわたしへ',{day:jpMD(v), ahead:aheadLabel(v)}); note.hidden=false; }
  const ex=letterTo(to);
  const dv=draft.get('dengon:'+to), dk=draft.get('dengonkk:'+to);
  const val=dv!==null?dv:(ex?ex.text:'');
  // 保つのは、利用者が変えた欄だけ：打っている最中（控えと同じ中身でも、入力位置を動かさない）と、
  // 控えに残らない変更（空にした＝取り消しの意思・結ばれている文と同じ文面に打ち直した）
  const keep=passive&&to===prevTo&&userChanged&&(document.activeElement===el||(dv===null&&dk===null));
  if(!keep){
    if(el.value!==val){ el.value=val; growDengon(); }
    // 控えた印があればそれを、結んだ文があればその印を、無ければ書きかけの意思をそのまま残す
    // （読み込んでいた文が無くなった＝解かれたときは、その文の印を引きずらない）
    const gone=passive&&!ex&&!!dgBase&&dgBase.to===to&&dgBase.hadLetter;
    setDengonKokoromi(dk!==null ? dk==='1' : (ex?!!ex.kokoromi:(dv!==null||gone?false:dengonKokoromi)));
    dgBase={to, text:el.value, kk:dengonKokoromi, fromDraft:dv!==null||dk!==null, hadLetter:!!ex};
  }
  updateStatus();
}
function pickDate(){
  const dd=$('destDate');
  dd.min=writeTomorrowKey();
  try{ if(dd.showPicker) dd.showPicker(); else { dd.focus(); dd.click(); } }
  catch(e){ try{ dd.focus(); dd.click(); }catch(e2){} }
}

/* ============ 結ばれている文（今日より後に届く文） ============ */
function renderPending(){
  const wrap=$('pendingWrap'), list=$('pendingList');
  const pend=isWritingDay()?pendingLetters():[];
  wrap.hidden=!pend.length;
  list.innerHTML=html`${pend.map(l=>!isDateKey(l.to)
    // あて先が日付として読めない文（壊れた記録）：開いて直すことはできないので、解くだけ。記録は書き換えない
    ? html`<li class="list-row rf-p-item" data-to="${l.to}">
    <svg class="ico rf-p-knot" aria-hidden="true"><use href="#i-knot"/></svg>
    <div class="list-row-main rf-p-main rf-p-main--plain">
      <span class="rf-p-to p-to">${t('あて先が読めない文')}</span>
      <span class="rf-p-line">${l.kokoromi?html`<span class="badge badge--accent">${t('こころみ')}</span>`:''}<span class="rf-p-text p-text">${l.text}</span></span>
    </div>
    <button class="btn btn--quiet btn--sm rf-p-undo" type="button" data-action="rf-p-untie" data-to="${l.to}" aria-label="${t('あて先が読めない文の結びを解く')}">${t('解く')}</button>
  </li>`
    : html`<li class="list-row rf-p-item" data-to="${l.to}">
    <svg class="ico rf-p-knot" aria-hidden="true"><use href="#i-knot"/></svg>
    <button class="list-row-main rf-p-main" type="button" data-action="rf-p-edit" data-to="${l.to}" aria-label="${t('{day}あての文をなおす',{day:jpMD(l.to)})}">
      <span class="rf-p-to p-to">${t('{day}（{ahead}）のわたしへ',{day:jpMD(l.to), ahead:aheadLabel(l.to)})}</span>
      <span class="rf-p-line">${l.kokoromi?html`<span class="badge badge--accent">${t('こころみ')}</span>`:''}<span class="rf-p-text p-text">${l.text}</span></span>
    </button>
    <button class="btn btn--quiet btn--sm rf-p-undo" type="button" data-action="rf-p-untie" data-to="${l.to}" aria-label="${t('{day}あての結びを解く',{day:jpMD(l.to)})}">${t('解く')}</button>
  </li>`)}`;
}
async function untie(to, el){
  const snap=snapshotLetter(to);
  if(!snap) return;
  const idx=[...$('pendingList').children].indexOf(el.closest('li'));
  // 解いたあて先が、欄のあて先でもあるとき：欄と控えも空にする（解いた文や、その書き直しかけが残って、出すと結び直されないように）。
  // 「もとに戻す」では、欄と控えも解く前に戻す。
  const shown=isWritingDay()&&destKey()===to;
  const held={dv:draft.get('dengon:'+to), dk:draft.get('dengonkk:'+to), val:$('dengonInput').value, kk:dengonKokoromi};
  let undone=false;
  const after=()=>{
    if(shown&&isWritingDay()&&destKey()===to){
      if(!undone){
        draft.clear('dengon:'+to); draft.clear('dengonkk:'+to);
        dengonKokoromi=false;
        setDengonDest(dengonDest);
      } else if((x=>!!x&&x.ts===snap.item.ts&&x.text===snap.item.text)(letterTo(to))){   // 戻せたときだけ
        if(held.dv!==null) draft.set('dengon:'+to, held.dv);
        if(held.dk!==null) draft.set('dengonkk:'+to, held.dk);
        setDengonDest(dengonDest);
        // 控えに残らない変更（空にしていた・印だけ）も、解く前の欄に戻す
        const inp=$('dengonInput');
        if(inp.value!==held.val){ inp.value=held.val; growDengon(); }
        if(dengonKokoromi!==held.kk) setDengonKokoromi(held.kk);
        updateStatus();
      }
    }
    undone=true;   // 次に呼ばれるのは「もとに戻す」のあと
    refreshLetters();
    bus.emit('letters:changed');   // 呟きの画面の便箋（つづきの表示など）も最新に
    // 押したボタンは消える：同じ位置の「解く」→ 無ければ伝言の見出しへ
    if(kit.focusLost()&&onScreen()){
      const b=$('pendingList').querySelectorAll('[data-action="rf-p-untie"]');
      const t=b[Math.min(idx, b.length-1)]||$('dengonToggle');
      if(t) try{ t.focus({preventScroll:true}); }catch(e){}
    }
  };
  await kit.undoable(()=>untieLetter(to), ()=>restoreLetter(snap), t('結びを解きました'),
    {after, failedMessage:t('その日にはもう別の文が結ばれているため、戻せませんでした')});
}
// 結ばれている文を押す → その日あての欄をひらく（書き直せる）
function editPending(to){
  if(!isWritingDay()||!isDateKey(to)) return;
  saveDengonDraft();
  setDengonDest(to===writeTomorrowKey()?'tomorrow':to);
  setDengonOpen(true);
  const el=$('dengonInput');
  el.focus(); el.setSelectionRange(el.value.length, el.value.length);
}
// 伝言まわりを、いまの LETTERS に合わせて描き直す（書きかけは保つ）
function refreshLetters(){
  if(!isWritingDay()){ $('pendingWrap').hidden=true; return; }
  setDengonDest(dengonDest, {passive:true});
  renderPending();
}

/* ============ 前の書きかけ（控えより新しい出した文が届いたとき） ============ */
// typingNewer＝打っている最中に、控えより新しい出した文が届いた（欄はそのまま。「出した文を見る」を置く）
function renderStale(typingNewer){
  const box=$('rfStale'); if(!box) return;
  const ds=day(), old=draft.get(oldKey(ds));
  const when=c=>c?(isJa?(/月/.test(c)?c+'に':c+' に'):(/:/.test(c)?'at ':'on ')+c):'';
  if(typingNewer){
    box.innerHTML=html`<p class="rf-stale-text">${t('この日の文が、ほかの端末で{when}出されています。',{when:when(clockOf(savedAt))})}</p>
      <div class="rf-stale-acts"><button class="btn btn--secondary btn--sm" type="button" data-action="rf-stale-show">${t('出した文を見る')}</button></div>`;
    box.hidden=false; return;
  }
  if(old===null){ box.hidden=true; box.textContent=''; return; }
  box.innerHTML=html`<p class="rf-stale-text">${t('前の書きかけがあります（{when}書いたもの）。欄には、あとから出された文を出しています。',{when:when(clockOf(draft.at(oldKey(ds))))})}</p>
    <div class="rf-stale-acts"><button class="btn btn--quiet btn--sm" type="button" data-action="rf-stale-drop">${t('書きかけを捨てる')}</button>
    <button class="btn btn--secondary btn--sm" type="button" data-action="rf-stale-back">${t('書きかけに戻す')}</button></div>`;
  box.hidden=false;
}
function staleAction(kind){
  const ds=day(), inp=$('reflectInput'), box=$('rfStale');
  const had=box.contains(document.activeElement);
  if(kind==='show'){
    // いまの欄を前の書きかけとして控え、出した文を出す
    if(inp.value.trim()&&inp.value.trim()!==reflectSaved.trim()) draft.set(oldKey(ds), inp.value);
    draft.clear('reflect:'+ds);
    inp.value=reflectSaved; growReflect();
  } else if(kind==='back'){
    const old=draft.get(oldKey(ds)); if(old===null) return renderStale(false);
    draft.set('reflect:'+ds, old); draft.clear(oldKey(ds));
    inp.value=old; growReflect();
  } else draft.clear(oldKey(ds));
  renderStale(false);
  updateStatus();
  if(had&&kit.focusLost()) try{ inp.focus({preventScroll:true}); }catch(e){}
  if(kind==='drop') toast(t('前の書きかけを捨てました'));
}

/* ============ 本文 ============ */
/* 振り返りの欄を、映している日の内容にする。
   enter＝画面に入った・日が変わった（それ以外は passive：入力中の欄・書きかけを上書きしない）。 */
let rSeq=0;
async function loadReflection(opts){
  const enter=!!(opts&&opts.enter);
  const ds=day(), seq=++rSeq;
  const d=await getDay(ds);
  if(ds!==day()||seq!==rSeq) return;
  const inp=$('reflectInput');
  if(enter) setAiNote(true);
  const ref=d.reflection;
  reflectSaved=ref&&typeof ref.text==='string'?ref.text:'';
  savedAt=ref?ref.savedAt:null;
  savedMeta=ref?[ref.late?t('あとから'):'', ref.source==='hand'?t('手書き'):''].filter(Boolean):[];
  // 書きかけ（まだ出していない文）があればそれを、無ければ保存済みの文を。
  // ただし控えより新しい「出した文」が届いていたら（同期・復元）、出した文を出し、控えは「前の書きかけ」として選ばせる
  let dv=draft.get('reflect:'+ds);
  const typing=!enter&&document.activeElement===inp;
  const newer=dv!==null&&!!reflectSaved&&typeof savedAt==='number'&&savedAt>draft.at('reflect:'+ds)&&dv.trim()!==reflectSaved.trim();
  if(newer&&!typing){ draft.set(oldKey(ds), dv); draft.clear('reflect:'+ds); dv=null; }
  else if(dv!==null&&dv.trim()===reflectSaved.trim()&&!typing){ draft.clear('reflect:'+ds); dv=null; }   // 同じ文が出されていた
  const val=dv!==null?dv:reflectSaved;
  if(inp.value!==val && (enter||document.activeElement!==inp)){ inp.value=val; growReflect(); }
  renderStale(newer&&typing);
  if(isWritingDay()){
    if(enter){
      // 過ぎた日あての書きかけは片づける（文面は「あした」あてへ移して残す）
      carryStaleDengonDrafts();
      // 画面に入るたび、あて先と印はまっさらから（結んだ文を選べば復元される）。
      // ただし書きかけの伝言があれば、そのあて先をひらく。
      if(draft.get('dengon:'+destKey())===null&&draft.get('dengonkk:'+destKey())===null){
        const pend=draft.keys().filter(k=>/^dengon(kk)?:/.test(k)).map(k=>k.slice(k.indexOf(':')+1)).filter(k=>isDateKey(k)&&k>=writeTomorrowKey()).sort()[0];
        if(pend) dengonDest=(pend===writeTomorrowKey())?'tomorrow':pend;
        else { dengonKokoromi=false; dengonDest='tomorrow'; }
      }
    }
    setDengonDest(dengonDest, {passive:!enter});
    renderPending();
    // 書いてあれば（結んだ文・書きかけ）ひらいて見せる。描き直しでは開閉を変えない
    if(enter) setDengonOpen(!!$('dengonInput').value.trim()||dengonDirty());
  }
  updateStatus();
}

async function save(){
  if(saving) return;
  const ds=day();   // 保存先は、いま映している日
  const txt=$('reflectInput').value.trim();
  const held=isHeld();   // 日付をまたいでも書きつづけていた日（書き始めたときのあて先へ出す）
  const isToday=ds===todayKey;
  // 伝言（書いている日だけ・宛先日ごとに 1 通・上書き。空にして出すと取り消し）。欄が結ばれている文と同じなら手を付けない
  const touched=dengonDirty();
  const to=destKey(), kk=dengonKokoromi;
  const dgTxt=touched?$('dengonInput').value.trim():'';
  if(!txt && !dgTxt) return;
  saving=true;
  try{
    await kit.saving(()=>saveReflectionData(ds, txt, touched?{to, text:dgTxt, kokoromi:kk}:null, {held}), t('保存できませんでした。書いた文は欄に残っています'));
    draft.clear('reflect:'+ds);
    let dgToast='';
    if(touched){
      draft.clear('dengon:'+to); draft.clear('dengonkk:'+to);
      if(dgTxt){
        dgToast = kk ? t('{day}のわたしへ、こころみを結びました',{day:jpMD(to)})
                : (!held && to===tomorrowKey()) ? t('あしたへ伝言を結びました')
                : t('{day}のわたしへ、文を結びました',{day:jpMD(to)});
      }
    }
    bus.emit('days:changed');
    // 伝言（その日から出した文）が無ければ、あしたの朝に届くものは無い：「振り返りをのこしました」と正直に
    toast(txt ? (!sentFrom(ds)?t('振り返りをのこしました'):isToday?t('あしたへ文を出しました'):t('{day}から文を出しました',{day:dayLabel(ds)})) : dgToast||t('あしたへ文を出しました'));
    if(held){
      // 出し終えたら、この日はふつうの過去日に戻る
      releaseHold();
      updateDayUI();
    }
    if(ds===day()) await loadReflection({enter:held});
    if(touched||held) bus.emit('letters:changed');
  } finally { saving=false; }
}

/* ============ 呟きからAI下書き（AI 共有シート） ============ */
async function draftReflection(){
  const ds=day();   // 行き先の日は、押した時点で決める
  const d=await getDay(ds);
  if(!d.murmurs.length) return;
  openBridge({
    title:t('呟きからAI下書き'),
    sub:t('呟きをAIに送って、下書きを貼り付け'),
    prompt:(settings.promptDraft||DEFAULT_PROMPTS.draft),
    contextText:draftContext(d, ds===todayKey?'今日':dayLabel(ds)),
    confirmLabel:t('下書きに反映'),
    placeholder:t('AIが書いた振り返りを貼り付け'),
    draftKey:'bridge:draft:'+ds,
    onResult:(text)=>applyDraft(ds, text)
  });
}
/* 貼り付けた下書きは「書きかけ」として控える（出すまで、描き直しで消えない）。
   本文があったときは置き換えになるので、お知らせから置き換え前の本文に戻せる。 */
function applyDraft(ds, text){
  const inp=$('reflectInput');
  const shown=ds===day();
  const prevDraft=draft.get('reflect:'+ds);
  const prevVal=shown?inp.value:(prevDraft!==null?prevDraft:null);   // 置き換え前に欄にあった文（別の日を映しているときは控え）
  draft.set('reflect:'+ds, text);
  const put=(v)=>{
    if(ds!==day()) return;
    inp.value=v; growReflect(); updateStatus();
  };
  put(text);
  const replaced=!!(prevVal&&prevVal.trim()&&prevVal!==text);
  // 置き換えたときは、お知らせ（「本文を下書きに置き換えました」）が同じことを言うので、添え書きは 1 行に収まる短さに
  if(shown){ const n=$('aiNote'); n.dataset.ai='1'; n.textContent=replaced?t('AIの下書きです。'):t('AIの下書きを入れました。直してから出せます。'); }
  if(replaced){
    toast(t('本文を下書きに置き換えました'), {action:{label:t('もとに戻す'), run:async()=>{
      if(prevDraft!==null) draft.set('reflect:'+ds, prevDraft); else draft.clear('reflect:'+ds);
      if(ds===day()){
        if(shown) put(prevVal); else await loadReflection({enter:true});
        setAiNote(true);
        if(kit.focusLost()&&onScreen()) inp.focus({preventScroll:true});   // 押した「もとに戻す」は消える。戻した本文へ
      }
      toast(t('もとの本文に戻しました'));
    }}});
  }
}

/* ============ 書きかけがあるか（日付をまたいだとき、「きょう」へ自動で追従してよいかの判断） ============ */
function isEditing(){
  const a=document.activeElement;
  if(a&&(a.id==='reflectInput'||a.id==='dengonInput')&&a.value.trim()) return true;
  if(draft.get('reflect:'+day())!==null) return true;
  if(draft.keys().some(k=>/^dengon(kk)?:/.test(k))) return true;
  return false;
}

/* ============ 下端の保存バーの高さ（トーストをその上に出す） ============ */
function syncBarHeight(){
  const root=document.documentElement, bar=$('reflectBar');
  if(onScreen()&&bar&&bar.getClientRects().length) root.style.setProperty('--bar-h', Math.round(bar.getBoundingClientRect().height)+'px');
  else root.style.removeProperty('--bar-h');
}

/* ============ 描き直し ============ */
async function enter(){
  updateDayUI();
  await renderGathered();
  await loadReflection({enter:true});
  syncBarHeight();
}
async function refresh(){
  updateDayUI();
  if(!onScreen()) return;
  await renderGathered();
  await loadReflection({enter:false});
}

/* ============ 取り付け ============ */
export function mount(){
  try{ gFolded=localStorage.getItem(FOLD_KEY)==='1'; }catch(e){}
  // 指で払う日めくりは、振り返りの画面で本文・伝言を書きかけている間は受け付けない（うっかりの払いで書きかけが消えたように見えないように。← → と ‹ › は効く）
  shell.setGuards({isEditing, canSwipeDay:()=>!(onScreen()&&(draft.get('reflect:'+day())!==null||dengonDirty()))});

  const rIn=$('reflectInput'), dgIn=$('dengonInput');
  kit.safely('reflect input', ()=>{
    growReflect=kit.autoGrow(rIn);
    draft.bind(rIn, ()=>'reflect:'+day(), {base:()=>reflectSaved});
    rIn.addEventListener('input', updateStatus);
  });
  kit.safely('dengon input', ()=>{
    growDengon=kit.autoGrow(dgIn);
    dgIn.addEventListener('input', ()=>{ saveDengonDraft(); updateStatus(); });
    $('destDate').addEventListener('change', e=>{
      const v=e.target.value;
      if(isDateKey(v)&&v>=writeTomorrowKey()){ saveDengonDraft(); setDengonDest(v); }
      else setDengonDest(dengonDest, {passive:true});   // 壊れた値・過ぎた日は受け取らない（表示を戻す）
    });
  });
  kit.safely('reflect actions', ()=>kit.actions($('screen-reflect'), {
    'rf-save':()=>save(),
    'rf-ai':()=>draftReflection(),
    'rf-g-toggle':()=>{
      gFolded=!gFolded;
      try{ if(gFolded) localStorage.setItem(FOLD_KEY,'1'); else localStorage.removeItem(FOLD_KEY); }catch(e){}
      $('gToggle').setAttribute('aria-expanded', gFolded?'false':'true');
      $('gBody').hidden=gFolded;
    },
    'rf-g-more':()=>{ gAll=true; renderGathered({focusAt:G_HEAD}); },
    'rf-d-toggle':()=>setDengonOpen(!dengonOpen),
    'rf-dest-tomorrow':()=>{ saveDengonDraft(); setDengonDest('tomorrow'); },
    'rf-dest-pick':()=>pickDate(),
    'rf-kokoromi':()=>{ setDengonKokoromi(!dengonKokoromi); saveDengonDraft(); updateStatus(); },
    'rf-p-untie':el=>untie(el.dataset.to, el),
    'rf-stale-show':()=>staleAction('show'),
    'rf-stale-back':()=>staleAction('back'),
    'rf-stale-drop':()=>staleAction('drop'),
    'rf-p-edit':el=>editPending(el.dataset.to)
  }));
  kit.safely('reflect bar', ()=>{
    if(typeof ResizeObserver==='function') new ResizeObserver(syncBarHeight).observe($('reflectBar'));
    window.addEventListener('resize', syncBarHeight);
  });

  // 画面が切り替わった
  bus.on('screen:changed', ({screen})=>{
    if(screen==='reflect') return enter();
    syncBarHeight();
  });
  // 選択日が変わった（passive＝日は同じで、描き直しだけ）
  bus.on('day:changed', async({passive})=>{
    if(heldDay&&day()!==heldDay) releaseHold();   // 書きつづけていた日を離れた
    if(!passive) gAll=false;
    updateDayUI();
    if(!onScreen()) return;
    await renderGathered();
    await loadReflection({enter:!passive});
  });
  // 「きょう」が変わった（日付をまたいだ）。このあと 'day:changed' が届く。
  bus.on('today:changed', ({today:now, prev, follow})=>{
    if(heldDay&&nextDayKey(heldDay)<now) releaseHold();   // 書きつづけている間に、さらに日が進んだ
    if(!follow&&!heldDay&&day()===prev){
      // 「きょう」を書いている途中で日付が変わった：この日を映している間は、書き始めたときのまま保つ
      // （伝言の欄・あて先・控えを付け替えない。文を出せば、この日から、書いたときのあて先へ出る）
      heldDay=prev;
    } else if(!heldDay){
      // 書きかけの伝言のうち、過ぎた日あてになったものは、新しい「あした」あてへ
      carryStaleDengonDrafts();
      if(dengonDest!=='tomorrow'&&dengonDest<=todayKey) dengonDest='tomorrow';
    }
    setDateLimits();
  });
  bus.on('data:changed', refresh);       // 同期の受信・復元
  bus.on('days:changed', ()=>{ if(onScreen()&&!saving) return refresh(); });
  bus.on('letters:changed', ()=>{ if(onScreen()) refreshLetters(); });

  setDateLimits();
  updateDayUI();
  syncBarHeight();
}

/* ============ 検証・デバッグ用の公開口（main.js が window.__fumi に載せる） ============ */
export function getState(){ return {heldDay, dengonDest, dengonKokoromi, dengonOpen, gatheredFolded:gFolded}; }
export {renderGathered, loadReflection};
