/* 呟き：入力欄（のこす）と、その日の一覧（追伸・こころみ・結果・なおす・時刻・消す）。
   見た目は css/screens.css の「呟き」、マークアップの枠は index.html（#screen-murmur）。
   データの読み書きは js/core/model.js（addMurmur・saveTsuishin など。書き込みの形は変えない）。
   届いた文（水引・返事・つづき）は js/ui/letter.js。

   ■ 入力欄（#composeDock）
     スマホ（〜599px）は画面の下端（下タブの直上）に貼り付き、600px 以上は一覧の上に貼り付く（どちらも CSS だけで決める）。
     1 行の細い欄で、フォーカス・入力で伸びる。「のこす」は欄の右（data-primary＝Ctrl/⌘+Enter。Enter は改行）。
     のこしたあともフォーカスは欄に残る（続けて書ける。キーボードで「のこす」を押したときも、無効になったボタンから欄へ戻す）。
     保存先は「押した瞬間」の日（きょうを見ていて日付をまたいでいたら新しいきょう）。
     書き込みに失敗したら、欄の文はそのままで「保存できませんでした。書いた文は欄に残っています」（kit.saving）。
     過去の日を映しているときは、その日に書き足す（core が late を付ける）。書きかけは日ごとに控える（'murmur:<日>'）。
     スマホでは欄の高さを --dock-h に入れる（お知らせはその上に出る。css/shell.css の --toast-bottom）。
   ■ 一覧（#murmurFeed。新しい順）
     行（.murmur[data-id]）の本文を押す／Enter・Space → 選ぶ（もう一度で解く。Esc でも解ける）。
     選ぶと行の下に操作列：「追伸」「こころみ」「なおす」「時刻」＋右端に離して「消す」（すぐ消して、お知らせから戻せる）。
     追伸・結果も同じ（押して選ぶ →「なおす」「消す」）。こころみで結果がまだの行には「どうだった?」。
     時刻は、時刻そのものを押す（透明の time 入力を重ねてある。Tab では止まらない）か、操作列の「時刻」から。
   ■ 行内の入力欄（なおす・追伸・結果・追伸をなおす）
     開けるのは 1 つだけ。開いている間は、ほかの行の操作と日めくり（払う・← →）を受け付けない。
     日めくりは、入力欄に書きかけの呟きがあるとき・行を選んでいるときも受け付けない（指の払いで書きかけや操作列が見えなくならないように）。
     保存先の日は、開いたときの日。書きかけは控える（'feed:<edit|tsn|result|echo>:<日>:<呟きid>[:<追伸id>]'）。
     「やめる」で控えを捨てる。再読み込み・日付移動のあとは、控えのある欄を黙って開き直す（フォーカスは奪わない）。
     保存しようとした呟き・追伸が、ほかの端末で消されていたら、欄と控えを残して知らせる（書いた文を写し取れるように）。
     欄を開いている間に 0 時をまたいだら、欄を閉じたところで新しい「きょう」へ追従する（shell.resumeToday）。
     同期の受信などの描き直し（passive）は、欄が開いている間は行わない（入力中の文字・変換を壊さない）。
   ■ 描き直しとフォーカス
     一覧は状態（選んでいる行・開いている欄）から毎回組み立てる。描き直しの前にフォーカスの在りかを覚え、同じ役目の要素へ戻す。
     行が消えたとき（消す）は、同じ位置の行 → 見出しへ。
   ■ 連絡（kit.bus）
     受ける：'day:changed'・'today:changed'・'data:changed'（同期の受信・復元・まっさらに）・'compose:focus'（N キー）・
             'key:escape'・'murmur:reveal' {ds, id}（ことばで探すから。その呟きへ送って一瞬光らせる）・'screen:changed'
     出す　：'days:changed'（日の記録を書き換えた） */
import * as kit from './kit.js';
import * as shell from './shell.js';
import {todayKey, dayLabel} from '../core/dates.js';
import {t, isJa} from '../core/i18n.js';
import {getDay, echoMeta, timeValue,
  addMurmur, deleteMurmur, editMurmurTime, saveMurmurText, toggleKokoromi, saveResult, saveTsuishin, saveEchoText, deleteEcho,
  snapshotMurmur, restoreMurmur, snapshotEcho, restoreEcho} from '../core/model.js';

const {html, toast, bus, draft}=kit;
const $=id=>document.getElementById(id);
const {cssEsc}=kit;
const day=()=>shell.getDay();
const onScreen=()=>shell.getScreen()==='murmur';
const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

let shown=null;      // 描いてある日 {ds, day}
let sel=null;        // 選んでいる行 {mid, eid（追伸を選んでいるとき）}
let editor=null;     // 開いている行内の入力欄 {kind:'edit'|'tsn'|'result'|'echo', ds, mid, eid, dr}
let fresh=null;      // のこした直後の呟き（一度だけ、静かに現れる）
let found=null;      // ことばで探すから来た呟き（一瞬光らせる）
let posting=false, saving=false;
let growCompose=()=>{};
let feed=null;

const feedDraftKey=(kind, ds, mid, eid)=>'feed:'+kind+':'+ds+':'+encodeURIComponent(mid)+(eid?':'+encodeURIComponent(eid):'');
const murmurOf=mid=>shown?shown.day.murmurs.find(x=>x.id===mid):null;
const echoOf=(m, eid)=>m?(m.echoes||[]).find(x=>x.id===eid):null;
const liOf=mid=>feed.querySelector('.murmur[data-id="'+cssEsc(mid)+'"]');
const changed=()=>bus.emit('days:changed');

/* ============ 入力欄 ============ */
function updatePostBtn(){ $('postBtn').disabled=!$('murmurInput').value.trim().length; }
const KEEP_NOTE=t('保存できませんでした。書いた文は欄に残っています');
async function post(){
  const inp=$('murmurInput');
  const txt=inp.value.trim();
  if(!txt||posting) return;
  posting=true;
  // キーボードで「のこす」を押した：のこすとボタンは無効になるので、フォーカスを欄へ戻す（body に落とさない）
  const fromBtn=document.activeElement===$('postBtn');
  try{ await kit.saving(()=>postNow(inp, txt, fromBtn), KEEP_NOTE); }
  finally { posting=false; }
}
async function postNow(inp, txt, fromBtn){
    // 保存先は「押した瞬間」の日付で決める：きょうを見ていて日付をまたいでいたら、新しい「きょう」へ
    if(day()===todayKey) await shell.checkToday({force:true});
    const ds=day();
    const isToday=ds===todayKey;
    const entry=await addMurmur(ds, txt);
    draft.clear('murmur:'+ds);
    if(ds===day()){ inp.value=''; growCompose(); }
    updatePostBtn();
    if(ds===day()&&(fromBtn||kit.focusLost())) try{ inp.focus({preventScroll:true}); }catch(e){}
    fresh=entry&&entry.id;
    await renderFeed();
    fresh=null;
    changed();
    // 一番上に現れた呟きが見えるように（入力欄や見出しに隠れていたら、器の中ほどへ）
    const sc=$('screen-murmur'), li=entry&&ds===day()?liOf(entry.id):null;
    if(sc&&li){
      const r=li.getBoundingClientRect(), box=sc.getBoundingClientRect(), dock=$('composeDock').getBoundingClientRect();
      const docked=getComputedStyle($('composeDock')).getPropertyValue('--mm-docked').trim()==='1';
      const top=docked?box.top:dock.bottom, bottom=docked?dock.top:box.bottom;
      if(r.top<top||r.bottom>bottom){
        // 遠いとき（件数の多い日の下のほうから）は、なめらかに送らず一度で移る（画面の外の行は大きさが見積もりなので、2 度合わせる）
        const far=Math.abs(r.top-top)>sc.clientHeight*1.5;
        if(far) scrollIntoContainer(sc, li, false);
        scrollIntoContainer(sc, li, !far&&!reduceMotion());
      }
    }
    toast(isToday?t('呟きをのこしました'):t('{day}に呟きをのこしました',{day:dayLabel(ds)}));
}

/* ============ 一覧の組み立て ============ */
const editorActions=label=>html`<div class="mm-editor-actions">
  <button class="btn btn--quiet btn--sm" type="button" data-action="mm-cancel">${t('やめる')}</button>
  <button class="btn btn--primary btn--sm" type="button" data-action="mm-save" data-primary>${label}</button></div>`;
function spokenTime(t){
  const m=/^(\d{2}):(\d{2})$/.exec(t||'');
  return m?(isJa?Number(m[1])+'時'+Number(m[2])+'分。':m[1]+':'+m[2]+'. '):'';
}
function rowHTML(m, ds){
  const ed=editor&&editor.ds===ds&&editor.mid===m.id?editor:null;
  const isSel=!ed&&!!sel&&sel.mid===m.id;
  const selRow=isSel&&!sel.eid;
  const hasResult=(m.echoes||[]).some(e=>e.result);
  const cls=['murmur', selRow?'is-selected':'', ed?'is-editing':'', fresh===m.id?'is-new':'', found===m.id?'found':''].filter(Boolean).join(' ');
  const badges=html`${m.source==='hand'?html`<span class="badge mm-badge">${t('✎ 手書き')}</span>`:''}${m.late?html`<span class="badge mm-badge">${t('あとから')}</span>`:''}`;
  const text=ed&&ed.kind==='edit'
    ? html`<div class="mm-editor" data-editor="edit"><textarea class="field mm-input" aria-label="${t('呟きをなおす')}"></textarea>${editorActions(t('なおす'))}</div>`
    : html`<div class="mm-text" role="button" tabindex="0" data-action="mm-select" aria-expanded="${selRow?'true':'false'}"><span class="visually-hidden">${spokenTime(m.time)}${m.kokoromi?t('こころみ。'):''}</span>${m.text}${badges}</div>`;
  const echoes=(m.echoes||[]).map(e=>{
    const eSel=isSel&&sel.eid===e.id;
    const what=e.result?t('結果'):t('追伸');
    if(ed&&ed.kind==='echo'&&ed.eid===e.id){
      return html`<div class="mm-echo is-editing" data-eid="${e.id}"><p class="mm-echo-meta">${echoMeta(e, ds)}</p>
        <div class="mm-editor" data-editor="echo"><textarea class="field mm-input mm-input--pen" aria-label="${t('{what}をなおす',{what})}"></textarea>${editorActions(t('なおす'))}</div></div>`;
    }
    return html`<div class="mm-echo${eSel?' is-selected':''}" data-eid="${e.id}">
      <div class="mm-echo-main" role="button" tabindex="0" data-action="mm-echo-select" aria-expanded="${eSel?'true':'false'}"><span class="mm-echo-meta">${echoMeta(e, ds)}</span><span class="mm-echo-text">${e.text}</span></div>
      ${eSel?html`<div class="mm-acts" role="group" aria-label="${t('この{what}の操作',{what})}">
        <button class="btn btn--secondary btn--sm mm-act" type="button" data-action="mm-echo-edit">${t('なおす')}</button>
        <button class="btn btn--quiet btn--sm mm-act mm-act--del" type="button" data-action="mm-echo-del">${t('消す')}</button></div>`:''}
    </div>`;
  });
  let box='';
  if(ed&&ed.kind==='tsn') box=html`<div class="mm-editor mm-editor--box" data-editor="tsn"><p class="mm-editor-cap">${t('時間を置いて、いま思うこと')}</p>
    <textarea class="field mm-input mm-input--pen" aria-label="${t('追伸を書く')}" placeholder="${t('あの時のことを、いまどう思う?')}"></textarea>${editorActions(t('追伸をのこす'))}</div>`;
  if(ed&&ed.kind==='result') box=html`<div class="mm-editor mm-editor--box" data-editor="result"><p class="mm-editor-cap">${t('やってみて、どうだった?')}</p>
    <textarea class="field mm-input mm-input--pen" aria-label="${t('結果を書く')}" placeholder="${t('できたこと、できなかったこと。気づいたこと')}"></textarea>${editorActions(t('結果をのこす'))}</div>`;
  // こころみで結果がまだなら「どうだった?」の促し
  const ask=(m.kokoromi&&!hasResult&&!ed)?html`<button class="btn btn--sm mm-ask" type="button" data-action="mm-result">${t('どうだった?')}</button>`:'';
  const acts=selRow?html`<div class="mm-acts" role="group" aria-label="${t('この呟きの操作')}">
      <button class="btn btn--secondary btn--sm mm-act" type="button" data-action="mm-tsn" aria-label="${t('追伸を書く')}">${t('追伸')}</button>
      <button class="btn btn--secondary btn--sm mm-act mm-act--kk" type="button" data-action="mm-kk" aria-pressed="${m.kokoromi?'true':'false'}" aria-label="${t('こころみの印')}">${t('こころみ')}</button>
      <button class="btn btn--secondary btn--sm mm-act" type="button" data-action="mm-edit">${t('なおす')}</button>
      <button class="btn btn--secondary btn--sm mm-act" type="button" data-action="mm-time" aria-label="${t('時刻を変える')}">${t('時刻')}</button>
      <button class="btn btn--quiet btn--sm mm-act mm-act--del" type="button" data-action="mm-del">${t('消す')}</button></div>`:'';
  // 時刻は押して変えられる：実体の time 入力を透明で重ね、どの環境でもネイティブの時刻ピッカーが開くようにする
  return html`<li class="${cls}" data-id="${m.id}">
    <div class="mm-time"><span class="mm-time-text num" aria-hidden="true">${m.time}</span><input type="time" class="mm-time-input" value="${timeValue(m)}" tabindex="-1" aria-label="${isJa?(spokenTime(m.time).replace(/。$/,'')||'この')+'の呟きの時刻を変える':'Change the time of this note'+(m.time?' ('+m.time+')':'')}"></div>
    <div class="mm-track" aria-hidden="true"><span class="mm-mark"><svg class="ico"><use href="${m.kokoromi?'#i-bulb':'#i-murmur'}"/></svg></span></div>
    <div class="mm-main">${text}${echoes.length?html`<div class="mm-echoes">${echoes}</div>`:''}${ask}${box}</div>${acts}
  </li>`;
}

/* ============ フォーカスの在りかを覚える・戻す ============ */
function captureFocus(){
  const a=document.activeElement;
  if(!a||!feed.contains(a)) return null;
  const li=a.closest('.murmur'); if(!li) return null;
  const ec=a.closest('.mm-echo'), act=a.closest('[data-action]');
  return {mid:li.dataset.id, eid:ec?ec.dataset.eid:null, action:act?act.dataset.action:null,
    idx:[...feed.children].indexOf(li), inEditor:!!a.closest('.mm-editor')};
}
function focusEl(el){ if(!el) return false; try{ el.focus({preventScroll:true}); }catch(e){} return true; }
function focusIn(mid, eid, action){
  const li=liOf(mid); if(!li) return false;
  const scope=(eid&&li.querySelector('.mm-echo[data-eid="'+cssEsc(eid)+'"]'))||li;
  const t=(action&&scope.querySelector('[data-action="'+action+'"]'))
    ||scope.querySelector('[data-action="mm-echo-select"],[data-action="mm-select"]')
    ||li.querySelector('[data-action="mm-select"]')||li.querySelector('.mm-editor textarea');
  return focusEl(t);
}
function restoreFocus(f){
  if(!f) return;
  if(f.inEditor&&editor&&editor.mid===f.mid){ const li=liOf(f.mid), ta=li&&li.querySelector('.mm-editor textarea'); if(focusEl(ta)) return; }
  if(focusIn(f.mid, f.eid, f.action)) return;
  // 行が消えた：同じ位置の行 → 見出し
  const rows=feed.querySelectorAll('.murmur');
  const t=rows.length?rows[Math.min(Math.max(f.idx,0), rows.length-1)].querySelector('[data-action="mm-select"]'):null;
  focusEl(t||$('feedLabel'));
}

/* ============ 描画 ============ */
// 控えのある行内の入力欄（再読み込み・日めくりのあとに開き直す）。開く欄は常に 1 つ。
function draftEditorFor(ds, d){
  for(const k of draft.keys()){
    if(!k.startsWith('feed:')) continue;
    const [,kind,kds,mid,eid]=k.split(':');
    if(kds!==ds) continue;
    const m=d.murmurs.find(x=>x.id===decodeURIComponent(mid||''));
    if(!m){ draft.clear(k); continue; }
    if(kind==='edit'||kind==='tsn'||kind==='result') return {kind, ds, mid:m.id, eid:null};
    if(kind==='echo'){
      const e=echoOf(m, decodeURIComponent(eid||''));
      if(e) return {kind, ds, mid:m.id, eid:e.id};
    }
    draft.clear(k);
  }
  return null;
}
// 開いている欄に、控え（無ければ保存済みの文）を入れて配線する
function wireEditor(o){
  if(!editor) return;
  const li=liOf(editor.mid), ta=li&&li.querySelector('.mm-editor textarea');
  const m=murmurOf(editor.mid), e=editor.kind==='echo'?echoOf(m, editor.eid):null;
  if(!ta||!m||(editor.kind==='echo'&&!e)){ editor=null; return; }
  const base=editor.kind==='edit'?m.text:editor.kind==='echo'?e.text:'';
  const key=feedDraftKey(editor.kind, editor.ds, editor.mid, editor.eid);
  const dv=draft.get(key);
  ta.value=dv!==null?dv:base;
  editor.dr=draft.bind(ta, key, {base:()=>base});
  kit.autoGrow(ta);
  // 書いて欄が伸びても、「保存」が入力欄や画面の端に隠れないように
  ta.addEventListener('input', ()=>ensureSeen(ta.closest('.mm-editor')));
  if(!(o&&o.quiet)){ ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
}
let seq=0;
/* 一覧を、映している日の内容にする。
   passive＝日は同じで描き直しだけ（同期の受信・復元）。欄が開いている間は行わない。 */
async function renderFeed(opts){
  const passive=!!(opts&&opts.passive);
  const ds=day(), my=++seq;
  if(passive&&editor&&editor.ds===ds) return;
  const d=await getDay(ds);
  if(ds!==day()||my!==seq) return;   // 待っている間に日が変わった・次の描画が始まった
  if(passive&&editor&&editor.ds===ds) return;
  const f=captureFocus();
  if(!shown||shown.ds!==ds){ sel=null; found=found&&d.murmurs.some(m=>m.id===found)?found:null; }
  shown={ds, day:d};
  if(sel){
    const m=murmurOf(sel.mid);
    if(!m||(sel.eid&&!echoOf(m, sel.eid))) sel=null;
  }
  if(editor){
    const m=editor.ds===ds?murmurOf(editor.mid):null;
    if(!m||(editor.kind==='echo'&&!echoOf(m, editor.eid))) editor=null;
  }
  const reopened=!editor;
  if(!editor) editor=draftEditorFor(ds, d);
  if(editor) sel=null;
  if(!d.murmurs.length){
    feed.innerHTML=html`<li class="mm-none"><div class="empty">${ds===todayKey
      ? html`<p class="empty-title">${t('まだ、しずかです')}</p><p>${t('ひとことの呟きから、きょうをはじめましょう。')}</p>`
      : html`<p class="empty-title">${t('この日の呟きはありません')}</p><p>${t('おもいだしたことを、あとからでも残せます。')}</p>`}</div></li>`;
  } else {
    const sorted=[...d.murmurs].sort((a,b)=>b.ts-a.ts);
    feed.innerHTML=html`${sorted.map(m=>rowHTML(m, ds))}`;
  }
  // 開き直した欄はフォーカスを奪わない（勝手にキーボードを出さない）
  if(editor) wireEditor({quiet:reopened||!(f&&f.inEditor)});
  restoreFocus(f);
}
// 1 行だけ描き直す（選ぶ・解く・欄を開く。記録は読み直さない）
function repaintRow(mid){
  const m=murmurOf(mid), li=liOf(mid);
  if(!m||!li) return;
  li.outerHTML=rowHTML(m, shown.ds);
}
// 選択日に合わせて、入力欄と一覧を描き直す
async function renderDay(passive){
  const ds=day(), isToday=ds===todayKey;
  $('feedLabel').textContent=t('{day}の呟き',{day:isToday?t('きょう'):dayLabel(ds)});
  const inp=$('murmurInput');
  inp.placeholder=isToday?t('いま、なにを思ってる?'):t('この日、なにを思った?');
  // 書きかけの呟きは日ごとに控えてある（日をめくっても、別の日に紛れない）
  const dv=draft.get('murmur:'+ds)||'';
  if(inp.value!==dv&&!(passive&&document.activeElement===inp)){ inp.value=dv; growCompose(); }
  updatePostBtn();
  await renderFeed({passive});
}

/* 見える範囲（器の上端・下端。入力欄が貼り付いている側はその内側）に、要素が入るだけ送る。
   選んだ行の操作列や、開いた欄の「保存」が、入力欄や画面の端に隠れないように。 */
function ensureSeen(el){
  const sc=$('screen-murmur'), dock=$('composeDock');
  if(!sc||!el||!el.getClientRects().length) return;
  const box=sc.getBoundingClientRect(), dk=dock.getBoundingClientRect();
  const docked=getComputedStyle(dock).getPropertyValue('--mm-docked').trim()==='1';
  const top=(docked?box.top:dk.bottom)+8, bottom=(docked?dk.top:box.bottom)-8;
  const r=el.getBoundingClientRect();
  if(r.bottom>bottom) sc.scrollTop+=Math.min(r.bottom-bottom, Math.max(0, r.top-top));
  else if(r.top<top) sc.scrollTop-=top-r.top;
}

/* ============ 選ぶ・解く ============ */
// 別の欄が開いている間は、ほかの行の操作を受け付けない（書きかけを守る）。そのことを短く知らせる
function busy(mid){
  if(!editor) return false;
  if(editor.mid!==mid){
    toast(t('書きかけの欄を、先に終えてください'));
    const li=liOf(editor.mid), ta=li&&li.querySelector('.mm-editor textarea');
    if(ta){ try{ ta.focus(); }catch(e){} }
  }
  return true;
}
function select(mid, eid){
  if(busy(mid)) return;
  eid=eid||null;
  const f=captureFocus();
  const prev=sel;
  sel=(prev&&prev.mid===mid&&(prev.eid||null)===eid)?null:{mid, eid};
  if(prev&&prev.mid!==mid) repaintRow(prev.mid);
  repaintRow(mid);
  if(f) restoreFocus(f); else focusIn(mid, eid, eid?'mm-echo-select':'mm-select');
  if(sel){ const li=liOf(mid); ensureSeen(li&&li.querySelector(eid?'.mm-echo.is-selected':':scope > .mm-acts')); }
}
function clearSelection(){
  if(!sel) return;
  const f=captureFocus(), prev=sel;
  sel=null;
  repaintRow(prev.mid);
  // 操作列のボタンにいたなら、行へ戻す
  if(f) focusIn(f.mid, f.eid, f.eid?'mm-echo-select':'mm-select');
}

/* ============ 行内の入力欄 ============ */
function openEditor(kind, mid, eid){
  if(editor){ busy(mid); return; }
  if(!shown||!murmurOf(mid)) return;
  const prev=sel;
  sel=null;
  editor={kind, ds:shown.ds, mid, eid:eid||null};
  if(prev&&prev.mid!==mid) repaintRow(prev.mid);
  repaintRow(mid);
  wireEditor();
  const li=liOf(mid); ensureSeen(li&&li.querySelector('.mm-editor'));
}
async function closeEditor(){
  const ed=editor; if(!ed) return;
  editor=null;
  if(ed.dr) ed.dr.clear();
  if(ed.ds===day()){
    await renderFeed();
    if(kit.focusLost()||!feed.contains(document.activeElement)) focusIn(ed.mid, ed.eid);
  }
  // 欄を開いている間に 0 時をまたいでいたら、新しい「きょう」へ（シェルが、まだその日を映しているときだけ動かす）
  const before=day(), had=feed.contains(document.activeElement);
  await shell.resumeToday();
  if(day()!==before&&onScreen()&&(had||kit.focusLost())) focusEl($('feedLabel'));
}
async function saveEditor(){
  const ed=editor; if(!ed||saving) return;
  const li=liOf(ed.mid), ta=li&&li.querySelector('.mm-editor textarea');
  if(!ta) return;
  const val=ta.value.trim();
  if(!val){ ta.focus(); return; }   // 空にはできない（消したいときは「消す」から）
  saving=true;
  try{
    // 保存先は、欄を開いたときの日（ed.ds）
    let ok=false;
    await kit.saving(async()=>{
    if(ed.kind==='edit'){ if((ok=await saveMurmurText(ed.ds, ed.mid, val))){ changed(); toast(t('呟きをなおしました')); } }
    else if(ed.kind==='tsn'){ if((ok=await saveTsuishin(ed.ds, ed.mid, val))){ changed(); toast(t('追伸をのこしました')); } }
    else if(ed.kind==='result'){ if((ok=await saveResult(ed.ds, ed.mid, val))){ changed(); toast(t('こころみの結果をのこしました')); } }
    else if(ed.kind==='echo'){ if((ok=await saveEchoText(ed.ds, ed.mid, ed.eid, val))){ changed(); toast(t('追伸をなおしました')); } }
    }, KEEP_NOTE);
    if(!ok){
      // 書き込まれなかった：文が同じだった（そのまま閉じる）か、元の呟き・追伸がもう無い（同期でほかの端末から消された）。
      // 無くなっていたら、欄と控えを残して知らせる（書いた文を黙って捨てない。「やめる」で閉じられる）
      const d=await getDay(ed.ds), m=d.murmurs.find(x=>x.id===ed.mid);
      const goneEcho=!!m&&ed.kind==='echo'&&!echoOf(m, ed.eid);
      if(!m||goneEcho){
        toast(goneEcho?t('この追伸は、ほかの端末で消されています。書いた文は欄に残してあります'):t('この呟きは、ほかの端末で消されています。書いた文は欄に残してあります'), {duration:6000});
        if(editor===ed&&ta.isConnected) try{ ta.focus({preventScroll:true}); }catch(e){}
        return;
      }
    }
    await closeEditor();
  } finally { saving=false; }
}

/* ============ こころみ・時刻・消す ============ */
async function toggleKk(mid){
  if(busy(mid)||!shown) return;
  const ds=shown.ds;
  const on=await toggleKokoromi(ds, mid);
  if(on===null) return;
  if(ds===day()) await renderFeed();
  changed();
  toast(on?t('こころみの印をつけました'):t('こころみの印を外しました'));
}
// 時刻ピッカーを開く（時刻そのもの・操作列の「時刻」）
function openTimePicker(input){
  if(!input) return;
  try{ if(input.showPicker){ input.showPicker(); return; } }catch(e){}
  try{ input.focus(); }catch(e){}
}
// 登録済みの呟きの時刻を変える（表示時刻と並び順の ts。core が HH:MM だけを受け取る）
let resortTimer=0;
async function changeTime(input){
  const li=input.closest('.murmur'); if(!li||!shown) return;
  const ds=shown.ds, mid=li.dataset.id;
  if(!(await editMurmurTime(ds, mid, input.value))) return;
  changed();
  toast(t('時刻を変えました'));
  if(ds!==day()) return;
  clearTimeout(resortTimer);
  if(document.activeElement===input){
    // ピッカーで選んでいる途中（時・分を順に選ぶと、そのたびに change が来る）：表示だけ直し、並べ直しは選び終えてから
    const t=li.querySelector('.mm-time-text'); if(t) t.textContent=input.value;
    const m=murmurOf(mid); if(m) m.time=input.value;
    const again=()=>{ clearTimeout(resortTimer); if(shown&&shown.ds===ds&&ds===day()) renderFeed(); };
    input.addEventListener('blur', again, {once:true});
    resortTimer=setTimeout(again, 4000);
  } else await renderFeed();
}
async function removeMurmur(mid){
  if(busy(mid)||!shown) return;
  const ds=shown.ds;
  const snap=await snapshotMurmur(ds, mid);
  if(!snap) return;
  const after=async()=>{
    if(ds===day()) await renderFeed();
    await changed();
    if(ds===day()&&onScreen()&&kit.focusLost()) focusIn(mid)||focusEl($('feedLabel'));   // 「もとに戻す」は消える。戻した行へ
  };
  await kit.undoable(()=>deleteMurmur(ds, mid), ()=>restoreMurmur(ds, snap), t('呟きを消しました'), {after});
}
async function removeEcho(mid, eid){
  if(busy(mid)||!shown) return;
  const ds=shown.ds;
  const snap=await snapshotEcho(ds, mid, eid);
  if(!snap) return;
  const after=async()=>{
    if(ds===day()) await renderFeed();
    await changed();
    if(ds===day()&&onScreen()&&kit.focusLost()) focusIn(mid, eid)||focusEl($('feedLabel'));
  };
  await kit.undoable(()=>deleteEcho(ds, mid, eid), ()=>restoreEcho(ds, mid, snap), t('追伸を消しました'), {after});
}

/* ============ ことばで探すからの移動 ============ */
// 祖先を巻き込まず、スクロールする器の中だけで要素を中ほどに出す
// （scrollIntoView は overflow:hidden の枠まで動かしてしまうので使わない）
function scrollIntoContainer(container, el, smooth){
  if(!container||!el) return;
  const top=el.getBoundingClientRect().top-container.getBoundingClientRect().top
    +container.scrollTop-(container.clientHeight-el.clientHeight)/2;
  container.scrollTo({top:Math.max(0,top), behavior:smooth?'smooth':'auto'});
}
// その日へ移り、該当の呟きを一瞬光らせる
async function reveal(ds, id){
  found=id;
  await shell.setDay(ds);
  await shell.settled();
  if(shown&&shown.ds===ds&&!liOf(id)) await renderFeed();
  let li=liOf(id);
  if(!li){ found=null; return; }
  if(!li.classList.contains('found')){ repaintRow(id); li=liOf(id); }
  const sc=$('screen-murmur');
  scrollIntoContainer(sc, li, false);   // 画面の外の行は大きさが見積もりなので、まず近くへ
  scrollIntoContainer(sc, li, !reduceMotion());
  focusIn(id);   // キーボードなら、そのまま Enter で選べる
  found=null;   // 光らせるのは一度だけ（このあとの描き直しでは付けない）
}

/* ============ 入力欄の高さ（スマホで下端に貼り付いているとき、お知らせをその上に出す） ============ */
function syncDock(){
  const root=document.documentElement, dock=$('composeDock');
  const docked=!!dock&&onScreen()&&dock.getClientRects().length>0&&getComputedStyle(dock).getPropertyValue('--mm-docked').trim()==='1';
  if(docked) root.style.setProperty('--dock-h', Math.round(dock.getBoundingClientRect().height)+'px');
  else root.style.removeProperty('--dock-h');
}

/* ============ 取り付け ============ */
export async function mount(){
  feed=$('murmurFeed');
  shell.setGuards({
    // 日めくりは、行内の入力中は受け付けない。指で払うのは、入力欄に書きかけがあるとき・行を選んでいるときも受け付けない（← → と ‹ › は効く）
    // （呟きの画面を映しているときだけ。振り返りの画面での日めくりは妨げない）
    canFlipDay:()=>!editor,
    canSwipeDay:()=>!(onScreen()&&(sel||$('murmurInput').value.trim())),
    // 書きかけ（行内の欄）があるあいだは、日付をまたいでも「きょう」へ自動で追従しない
    isEditing:()=>!!editor
  });

  const inp=$('murmurInput'), postBtn=$('postBtn');
  kit.safely('compose', ()=>{
    growCompose=kit.autoGrow(inp, {max:160});
    draft.bind(inp, ()=>'murmur:'+day());
    inp.addEventListener('input', updatePostBtn);
    // 「のこす」を押しても欄のフォーカスを保つ（キーボードを閉じない＝続けて書ける。押した瞬間に欄が縮んで的がずれることもない）
    postBtn.addEventListener('mousedown', e=>e.preventDefault());
    postBtn.addEventListener('click', ()=>kit.safely('post', post));
  });
  kit.safely('feed actions', ()=>{
    const ids=el=>{ const li=el.closest('.murmur'), ec=el.closest('.mm-echo'); return {mid:li?li.dataset.id:null, eid:ec?ec.dataset.eid:null}; };
    kit.actions(feed, {
      'mm-select':el=>select(ids(el).mid),
      'mm-echo-select':el=>{ const {mid,eid}=ids(el); select(mid, eid); },
      'mm-tsn':el=>openEditor('tsn', ids(el).mid),
      'mm-result':el=>openEditor('result', ids(el).mid),
      'mm-edit':el=>openEditor('edit', ids(el).mid),
      'mm-echo-edit':el=>{ const {mid,eid}=ids(el); openEditor('echo', mid, eid); },
      'mm-kk':el=>toggleKk(ids(el).mid),
      'mm-time':el=>{ const {mid}=ids(el); if(!busy(mid)) openTimePicker(el.closest('.murmur').querySelector('.mm-time-input')); },
      'mm-del':el=>removeMurmur(ids(el).mid),
      'mm-echo-del':el=>{ const {mid,eid}=ids(el); removeEcho(mid, eid); },
      'mm-save':()=>saveEditor(),
      'mm-cancel':()=>closeEditor()
    });
    // 行の余白（時刻の列・印のまわり）を押しても選べる
    feed.addEventListener('click', e=>{
      if(e.target.closest('[data-action],button,input,textarea,a,.mm-editor,.mm-time')) return;
      const li=e.target.closest('.murmur');
      if(li) select(li.dataset.id);
    });
    kit.on(feed, 'click', '.mm-time-input', el=>{ if(editor){ busy(el.closest('.murmur').dataset.id); return; } openTimePicker(el); });
    kit.on(feed, 'change', '.mm-time-input', el=>changeTime(el));
  });
  kit.safely('dock', ()=>{
    if(typeof ResizeObserver==='function') new ResizeObserver(syncDock).observe($('composeDock'));
    window.addEventListener('resize', syncDock);
  });

  // 選択日が変わった（passive＝日は同じで、描き直しだけ）
  bus.on('day:changed', ({passive})=>renderDay(!!passive));
  // 「きょう」が変わった（日付をまたいだ）。このあと 'day:changed' が届く。
  bus.on('today:changed', ({today:now, prev, follow})=>{
    // 書きかけの呟きは「きょう」に付いていく（保存は押した瞬間の日付）
    if(follow) draft.move('murmur:'+prev, 'murmur:'+now);
  });
  // 同期の受信・復元・まっさらに：入力中の欄は上書きしない
  bus.on('data:changed', ()=>renderDay(true));
  bus.on('screen:changed', ()=>syncDock());
  // ことばで探すの結果から：その日の、その呟きへ（呟きの画面へは、呼ぶ側が先に移っている）
  bus.on('murmur:reveal', ({ds, id})=>reveal(ds, id));
  // N キー：呟きの入力欄へ
  bus.on('compose:focus', ()=>{ inp.focus(); });
  // Esc：行の選択を解く
  bus.on('key:escape', ()=>{ if(!editor) clearSelection(); });

  syncDock();
  await renderDay(false);
}

/* ============ 検証・デバッグ用の公開口（main.js が window.__fumi に載せる） ============ */
export function getState(){
  return {murmurDay:day(), feedSelected:sel?{...sel}:null, feedEditor:editor?{kind:editor.kind, ds:editor.ds, mid:editor.mid, eid:editor.eid}:null};
}
export {renderDay, renderFeed};
