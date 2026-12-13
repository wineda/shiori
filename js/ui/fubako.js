/* 文箱（ふばこ）：AI からもらった読み解き・解析を「届いた便り」として仕舞っておく。
   見た目は css/screens.css の「文箱」、マークアップの枠は index.html（#screen-fubako・#fubakoSheet）。
   データの読み書きは js/core/model.js（journal:fubako＝配列 [{id, title?, text, from?, ts}]。ts は仕舞った時刻で、なおしても変えない）。

   ■ 一覧：新しい順のカード（題・日付・出典・冒頭）。検索はこの一覧だけを絞る（題・本文・出典。大文字小文字は区別しない）。
            本文に一致したときは、一致した所の前後を冒頭の代わりに見せる。
   ■ ＋ 仕舞う：貼り付けて仕舞う（1 行目が題になる）。同じ本文があっても、手で仕舞うぶんは止めない。
   ■ 便りを開く＝#fubakoSheet（スマホは下から、600px 以上は中央の窓）。下端に「消す｜なおす」。
     なおす＝同じシートの中で題と本文を書き換える（下端は「やめる｜なおして仕舞う」）。
   ■ 守り
     - 書きかけは便りごとに kit.draft（'fubako:<id または new>'・題は ':title'）。×・Esc・背面で閉じても残り、開き直すと戻る。
       「やめる」は書きかけを捨てる（お知らせから戻せる）。仕舞ったら消える。
     - 消す＝kit.undoable（消した便りを同じ位置へ戻せる）。
     - 同期の受信（'data:changed'）：一覧は描き直す。読んでいる便りは新しい中身に差し替え、書いている途中の欄には触れない。
   ■ ほかの画面からの入口：bus.emit('fubako:open', {id})（文箱へ移ってから呼ぶ）。
   ■ キー：「/」＝検索欄へ／Esc＝探すことばを消す／Ctrl・⌘+Enter＝仕舞う。 */
import * as kit from './kit.js';
import * as shell from './shell.js';
import {fmtKey, jpMD, today} from '../core/dates.js';
import {mdToHtml, mdStrip} from '../core/markdown.js';
import {getFubako, fubakoTitleOf, saveFubakoNote, newFubakoNote, deleteFubakoNote, snapshotFubakoNote, restoreFubakoNote} from '../core/model.js';

const {html, raw, toast, bus}=kit;
const $=id=>document.getElementById(id);
const cssEsc=v=>(window.CSS&&CSS.escape)?CSS.escape(String(v)):String(v).replace(/["\\]/g,'\\$&');

let query='';
let view=null;      // シートの中身：{mode:'read'|'edit'|'new', id}
let lastId=null;    // さいごに開いた便り（閉じたあと、その札へフォーカスを戻す）
let seq=0;

/* ============ 小さな道具 ============ */
const titleOf=n=>n.title||fubakoTitleOf(n.text);
function dateOf(n){
  const d=new Date(n.ts||Date.now());
  return (d.getFullYear()===today.getFullYear()?'':d.getFullYear()+'年')+jpMD(fmtKey(d));
}
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// 一致した所を <mark> で囲む（文字はすべてエスケープ）
function mark(text, q){
  text=text||'';
  if(!q) return html`${text}`;
  const out=[]; let i=0;
  for(const m of text.matchAll(new RegExp(reEsc(q),'gi'))){
    if(!m[0]) break;
    out.push(html`${text.slice(i,m.index)}<mark>${m[0]}</mark>`);
    i=m.index+m[0].length;
  }
  out.push(html`${text.slice(i)}`);
  return html`${out}`;
}
const has=(s,q)=>(s||'').toLowerCase().includes(q.toLowerCase());
// 札の冒頭。題が本文の 1 行目から来ているときは、同じ行を繰り返さない。本文の先のほうに一致があるときは、その前後を見せる
function excerpt(n, q){
  let plain=mdStrip(n.text||'');
  const nl=plain.indexOf('\n'), first=(nl<0?plain:plain.slice(0,nl)).trim();
  if(first===titleOf(n)) plain=nl<0?'':plain.slice(nl+1);
  if(!q) return plain.slice(0,400);
  const i=plain.toLowerCase().indexOf(q.toLowerCase());
  if(i<60) return plain.slice(0,400);
  return '…'+plain.slice(i-40, i+360);
}
const draftKey=id=>'fubako:'+(id||'new');
const hasDraft=id=>kit.draft.get(draftKey(id))!==null||kit.draft.get(draftKey(id)+':title')!==null;

/* ============ 一覧 ============ */
export async function render(){
  const my=++seq;
  const list=$('fbList'); if(!list) return;
  const all=[...await getFubako()].sort((a,b)=>(b.ts||0)-(a.ts||0));
  if(my!==seq) return;
  const q=query.trim();
  const arr=q?all.filter(n=>has(n.title,q)||has(n.text,q)||has(n.from,q)):all;
  $('fbSearchClear').hidden=!query;
  $('fbCount').textContent=q?`「${q}」を含む便り ${arr.length} 通（全 ${all.length} 通）`:(all.length?`便り ${all.length} 通`:'');
  const a=document.activeElement;
  const holdId=(a&&list.contains(a)&&a.dataset.id)||null;
  if(!all.length){
    list.innerHTML=html`<div class="empty">
      <p class="empty-title">文箱は、まだ空です</p>
      <p>うつろいの読み解きを「文箱に仕舞う」か、AI にもらった文章を貼り付けて仕舞えます。</p>
      <div class="empty-actions"><button class="btn btn--secondary" type="button" data-action="fb-add"><svg class="ico" aria-hidden="true"><use href="#i-paste"/></svg>貼り付けて仕舞う</button></div>
    </div>`;
    return;
  }
  if(!arr.length){
    list.innerHTML=html`<div class="empty">
      <p class="empty-title">見つかりませんでした</p>
      <p>「${q}」を含む便りはありません。</p>
      <div class="empty-actions"><button class="btn btn--secondary" type="button" data-action="fb-clear">探すことばを消す</button></div>
    </div>`;
    return;
  }
  list.innerHTML=html`<ul class="fb-list">${arr.map(n=>html`
    <li><button class="card fb-card" type="button" data-action="fb-open" data-id="${n.id}">
      <span class="fb-top"><span class="fb-title">${mark(titleOf(n), q)}</span><span class="fb-date num">${dateOf(n)}</span></span>
      ${n.from?html`<span class="fb-from"><span class="badge">${mark(n.from, q)}</span></span>`:''}
      <span class="fb-body">${mark(excerpt(n, q), q)}</span>
    </button></li>`)}</ul>`;
  if(holdId) focusCard(holdId);
}
function focusCard(id){
  const c=id&&$('fbList').querySelector('.fb-card[data-id="'+cssEsc(id)+'"]');
  if(c) try{ c.focus({preventScroll:true}); }catch(e){}
  return !!c;
}
// フォーカスが行き場を失っていたら、便りの札（無ければ「仕舞う」）へ。入力欄には置かない（キーボードを出さない）
function refocus(...ids){
  if(!kit.focusLost()) return;
  if(ids.some(id=>focusCard(id))) return;
  try{ $('fbAdd').focus({preventScroll:true}); }catch(e){}
}
function setQuery(v){
  query=v;
  const inp=$('fbSearch');
  if(inp.value!==v) inp.value=v;
  return render();
}

/* ============ 便りのシート ============ */
function openSheet(focus){
  kit.openSheet('fubakoSheet', {focus, onClose:()=>{
    const id=lastId; view=null;
    // 開いた札は描き直しで入れ替わっているので、同じ便りの札へ戻す
    if(visible()&&!kit.anyModalOpen()) refocus(id);
  }});
}
// 便りをひらく（全文。下端に 消す｜なおす）
async function openNote(id, opts){
  const n=(await getFubako()).find(x=>x.id===id);
  if(!n){ if(kit.sheetOpen('fubakoSheet')) kit.closeSheet(); return false; }
  view={mode:'read', id}; lastId=id;
  const act=document.activeElement, holdId=(act&&$('fbFoot').contains(act))?act.id:'';
  $('fbTitle').textContent=titleOf(n);
  $('fbMeta').textContent=[n.from, dateOf(n)+'に仕舞った'].filter(Boolean).join(' ・ ');
  $('fbBody').innerHTML=html`
    ${hasDraft(id)?html`<p class="fb-note">書きかけのなおしがあります。「なおす」でつづきを書けます。</p>`:''}
    <div class="md">${raw(mdToHtml(n.text||''))}</div>`;
  $('fbFoot').innerHTML=html`<div class="sheet-actions">
    <button class="btn btn--quiet" type="button" id="fbDel" data-action="fb-del">消す</button>
    <span class="sheet-actions-gap"></span>
    <button class="btn btn--secondary" type="button" id="fbEdit" data-action="fb-edit">なおす</button>
  </div>`;
  openSheet((opts&&opts.focus)||(holdId&&$(holdId)?holdId:undefined));
  if(!(opts&&opts.keepScroll)) $('fbBody').scrollTop=0;
  return true;
}
// 仕舞う（あたらしく：貼り付け。題は 1 行目から）／なおす（題と本文を書き換える）
function openEditor(n){
  const isNew=!n, id=n?n.id:null;
  view={mode:isNew?'new':'edit', id, note:n}; lastId=id;
  $('fbTitle').textContent=isNew?'文箱に仕舞う':'便りをなおす';
  $('fbMeta').textContent=(n&&n.from)||'';
  const body=$('fbBody');
  body.innerHTML=html`
    <div class="fb-form">
      <div ${isNew?raw('hidden'):''}>
        <label class="field-label" for="fbTitleIn">題</label>
        <input class="field" id="fbTitleIn" type="text" autocomplete="off" enterkeyhint="next">
      </div>
      <div>
        <label class="field-label" for="fbText">${isNew?'仕舞う文章':'本文'}</label>
        <textarea class="field fb-text" id="fbText" placeholder="AI にもらった文章を、ここに貼り付け"></textarea>
        ${isNew?html`<p class="field-hint">1 行目が題になります（あとでなおせます）。</p>`:''}
      </div>
      ${isNew&&kit.canReadClipboard()?html`<button class="btn btn--quiet btn--sm fb-paste" type="button" data-action="fb-paste"><svg class="ico" aria-hidden="true"><use href="#i-paste"/></svg>クリップボードから貼り付ける</button>`:''}
    </div>`;
  $('fbFoot').innerHTML=html`<div class="sheet-actions">
    <button class="btn btn--quiet" type="button" data-action="fb-cancel">やめる</button>
    <span class="sheet-actions-gap"></span>
    <button class="btn btn--primary" type="button" id="fbSave" data-action="fb-save" data-primary>${isNew?'仕舞う':'なおして仕舞う'}</button>
  </div>`;
  const ti=$('fbTitleIn'), tx=$('fbText');
  if(n){ ti.value=n.title||''; tx.value=n.text||''; }
  // 書きかけは便りごとに控える（シートを閉じても消えない。仕舞ったら消す）
  const dk=draftKey(id);
  const dv=kit.draft.get(dk); if(dv!==null) tx.value=dv;
  const tv=kit.draft.get(dk+':title'); if(tv!==null) ti.value=tv;
  kit.draft.bind(tx, dk, {base:()=>(n&&n.text)||''});
  kit.draft.bind(ti, dk+':title', {base:()=>(n&&n.title)||''});
  kit.autoGrow(tx);
  ti.addEventListener('keydown',e=>{ if(e.key==='Enter'&&!e.isComposing&&!e.ctrlKey&&!e.metaKey){ e.preventDefault(); tx.focus(); } });
  openSheet(tx);
  try{ tx.setSelectionRange(tx.value.length, tx.value.length); }catch(e){}
  body.scrollTop=0;
}
async function save(){
  if(!view||view.mode==='read') return;
  const ti=$('fbTitleIn'), tx=$('fbText'), n=view.note, dk=draftKey(view.id);
  const text=tx.value.trim();
  if(!text){ toast('本文が空です'); tx.focus(); return; }
  const title=ti.value.trim()||fubakoTitleOf(text);
  const note=n?{...n, title, text}:newFubakoNote(title, text, '');
  await saveFubakoNote(note);
  kit.draft.clear(dk); kit.draft.clear(dk+':title');
  lastId=note.id;
  toast(n?'便りをなおしました':'文箱に仕舞いました');
  kit.closeSheet();
  if(!n&&query) await setQuery('');   // 仕舞ったばかりの便りが、絞り込みで隠れないように
  else await render();
}
// やめる：書きかけを捨てて、読む側へ戻る（あたらしい便りなら閉じる）。捨てたものは、お知らせから戻せる。
async function cancel(){
  if(!view||view.mode==='read') return;
  const {id, note}=view, dk=draftKey(id);
  const kept={text:kit.draft.get(dk), title:kit.draft.get(dk+':title')};
  kit.draft.clear(dk); kit.draft.clear(dk+':title');
  if(note){ if(!(await openNote(id, {focus:'fbEdit'}))) return; }
  else await kit.closeSheet();
  if(kept.text!==null||kept.title!==null){
    toast('書きかけを捨てました', {action:{label:'もとに戻す', run:async()=>{
      if(kept.text!==null) kit.draft.set(dk, kept.text);
      if(kept.title!==null) kit.draft.set(dk+':title', kept.title);
      if(shell.getScreen()!=='fubako') await shell.switchScreen('fubako');
      if(note){ const cur=(await getFubako()).find(x=>x.id===id); if(cur) openEditor(cur); }
      else openEditor(null);
    }}});
  }
}
async function remove(){
  if(!view||view.mode!=='read') return;
  const id=view.id;
  const snap=await snapshotFubakoNote(id);
  if(!snap) return;
  // 消したあとは隣の札へ（戻したら、その札へ）
  const cards=[...$('fbList').querySelectorAll('.fb-card')], i=cards.findIndex(c=>c.dataset.id===id);
  const near=i<0?null:((cards[i+1]||cards[i-1]||{}).dataset||{}).id;
  await kit.closeSheet();
  await kit.undoable(()=>deleteFubakoNote(id), ()=>restoreFubakoNote(snap), '便りを消しました',
    {after:async()=>{ await render(); if(visible()&&!kit.anyModalOpen()) refocus(id, near); }});
}

/* ============ 取り付け ============ */
const visible=()=>shell.getScreen()==='fubako';
export function mount(){
  const handlers={
    'fb-add':()=>openEditor(null),
    'fb-open':el=>openNote(el.dataset.id),
    'fb-clear':()=>{ setQuery(''); $('fbSearch').focus(); },
    'fb-edit':async()=>{
      // なおす直前に読み直す（開いている間に、ほかの端末でなおされているかもしれない）
      const n=view&&(await getFubako()).find(x=>x.id===view.id);
      if(n) openEditor(n); else { toast('この便りは、もうありません'); kit.closeSheet(); render(); }
    },
    'fb-del':()=>remove(),
    'fb-save':()=>save(),
    'fb-cancel':()=>cancel(),
    'fb-paste':async()=>{
      const tx=$('fbText');
      if(!(await kit.pasteInto(tx))){ toast('貼り付けられませんでした。欄を長押しして貼り付けてください'); }
      tx.focus();
    }
  };
  kit.actions($('screen-fubako'), handlers);
  kit.actions($('fubakoSheet'), handlers);
  const inp=$('fbSearch');
  inp.addEventListener('input', e=>{ query=e.target.value; render(); });
  inp.addEventListener('keydown', e=>{
    if(e.key==='Escape'&&!e.isComposing&&query){ e.stopPropagation(); setQuery(''); }
  });

  bus.on('screen:changed', ({screen})=>{ if(screen==='fubako') return render(); });
  bus.on('data:changed', async()=>{
    if(!visible()) return;
    await render();
    // 読んでいる便りは新しい中身に（消えていたら閉じる）。書いている途中の欄には触れない
    if(view&&view.mode==='read'&&kit.sheetOpen('fubakoSheet')) await openNote(view.id, {keepScroll:true});
  });
  // 「/」：この画面では、文箱の検索欄へ（呟きの横断検索は呟き・履歴から）
  bus.on('search:open', ()=>{ if(visible()){ inp.focus(); inp.select(); } });
  bus.on('key:escape', ()=>{ if(visible()&&query) setQuery(''); });
  // ほかの画面から便りを開く
  bus.on('fubako:open', async({id})=>{ if(visible()){ await render(); await openNote(id); } });
}

/* 検証・デバッグ用 */
export function getState(){ return {fubakoQuery:query}; }
