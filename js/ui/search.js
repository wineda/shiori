/* ことばで探す（横断検索）。呟き（追伸・結果も）・振り返り・文（伝言と返事）・文箱の便りを、ひとつの欄から探す。
   見た目は css/screens.css の「ことばで探す」、枠は index.html（#searchSheet。スマホは全画面、600px〜 は中央の窓）。
   探すのは js/core/model.js の searchAll（読むだけ。大文字小文字は区別しない。新しい順に 100 件まで）。

   ■ 入口：ヘッダーの虫めがね・「/」キー（シェルの 'search:open'）。文箱の画面では文箱の検索欄が受けるので、ここは開かない。
   ■ 結果：種類の印（呟き／振り返り／文／文箱）つきで新しい順。一致した所に印。種類のチップでしぼれる。
     押すと、そのシートを閉じて
       呟き   → 呟きの画面のその日へ。該当の呟きを一瞬光らせる（'murmur:reveal' {ds, id}）
       振り返り → 振り返りの画面のその日へ
       文     → 履歴の、その文を書いた日の詳細へ（'history:open-day' {ds}）
       文箱   → 文箱のその便りへ（'fubako:open' {id}）
   ■ キー：入力欄で ↓＝結果の 1 件目へ／結果で ↑ ↓＝前後の結果（1 件目で ↑＝入力欄へ）／Esc＝とじる。
   ■ 閉じても探したことばは残る（開き直すと同じ結果から。もう一度探し直すので、中身は新しい）。入力は少し待ってから探す。 */
import * as kit from './kit.js';
import * as shell from './shell.js';
import {jpDateShort, jpMD, today} from '../core/dates.js';
import {mdStrip} from '../core/markdown.js';
import {searchAll, fubakoTitleOf} from '../core/model.js';

const {html, bus}=kit;
const $=id=>document.getElementById(id);
const LIMIT=100, WAIT=140;
const KINDS=[['murmur','呟き'],['reflect','振り返り'],['letter','文'],['fubako','文箱']];
const KIND_LABEL=Object.fromEntries(KINDS);

let query='';        // 探していることば
let kind='all';      // しぼっている種類
let found={q:'', hits:[], more:false};
let seq=0, timer=0;

const isOpen=()=>kit.sheetOpen('searchSheet');
const dateLabel=ds=>/^\d{4}-\d{2}-\d{2}$/.test(ds||'')?((Number(ds.slice(0,4))===today.getFullYear()?'':ds.slice(0,4)+'年')+jpDateShort(ds)):'';
const hl=(text, q, max)=>kit.highlight(kit.excerpt(String(text||'').replace(/\s*\n\s*/g,' '), q, max||140), q);
const hasQ=(s,q)=>typeof s==='string'&&s.toLowerCase().includes(q.toLowerCase());

/* ============ 結果の 1 行 ============ */
function row(h, i, q){
  let meta='', text='', subs=[];
  if(h.kind==='murmur'){
    meta=html`${h.m.kokoromi?html`<span class="badge badge--accent">こころみ</span>`:''}<span class="s-date num">${dateLabel(h.ds)}　${h.m.time||''}</span>`;
    text=hl(h.m.text, q);
    subs=h.echoHits.map(e=>html`<span class="s-sub">${e.result?'結果':'追伸'}：${hl(e.text, q, 100)}</span>`);
  } else if(h.kind==='reflect'){
    meta=html`<span class="s-date num">${dateLabel(h.ds)}</span>`;
    text=hl(h.text, q);
  } else if(h.kind==='letter'){
    const l=h.letter;
    meta=html`${l.kokoromi?html`<span class="badge badge--accent">こころみ</span>`:''}<span class="s-date num">${dateLabel(h.ds)} → ${jpMD(l.to)}のわたしへ</span>`;
    text=hl(l.text, q);
    if(h.inReply) subs=[html`<span class="s-sub">${l.kokoromi?'結果':'返事'}：${hl(l.reply.text, q, 100)}</span>`];
  } else {
    const n=h.note, title=n.title||fubakoTitleOf(n.text);
    meta=html`<span class="s-date num">${dateLabel(h.ds)}</span>`;
    text=html`<span class="s-title">${kit.highlight(title, q)}</span>`;
    const plain=mdStrip(n.text||'');
    if(hasQ(plain, q)) subs=[html`<span class="s-sub">${hl(plain, q, 100)}</span>`];
    else if(hasQ(n.from, q)) subs=[html`<span class="s-sub">${kit.highlight(n.from, q)}</span>`];
  }
  return html`<li><button type="button" class="list-row s-item" data-action="s-go" data-i="${i}" data-kind="${h.kind}">
    <span class="list-row-main">
      <span class="s-meta"><span class="badge s-kind">${KIND_LABEL[h.kind]}</span>${meta}</span>
      <span class="s-text${h.kind==='murmur'?'':' s-text--pen'}">${text}</span>
      ${subs}
    </span>
  </button></li>`;
}

/* ============ 描く ============ */
function paint(){
  const body=$('searchBody'), q=found.q, kindsEl=$('searchKinds'), count=$('searchCount');
  $('searchClear').hidden=!$('searchInput').value;
  if(!q){
    kindsEl.hidden=true; count.textContent='';
    body.innerHTML=html`<div class="empty"><p class="empty-title">ことばで探す</p><p>呟き・追伸・振り返り・届いた文と返事・文箱の便りから、まとめて探します。</p></div>`;
    return;
  }
  const counts={}; for(const h of found.hits) counts[h.kind]=(counts[h.kind]||0)+1;
  const present=KINDS.filter(([k])=>counts[k]);
  if(kind!=='all'&&!counts[kind]) kind='all';
  const list=found.hits.map((h,i)=>[h,i]).filter(([h])=>kind==='all'||h.kind===kind);
  kindsEl.hidden=present.length<2;
  // 押していたチップに、描き直しのあともフォーカスを残す
  const a=document.activeElement, holdKind=(a&&kindsEl.contains(a))?a.dataset.kind:null;
  kindsEl.innerHTML=present.length<2?'':html`
    <button type="button" class="chip" data-action="s-kind" data-kind="all" aria-pressed="${kind==='all'?'true':'false'}">すべて <span class="num">${found.hits.length}</span></button>
    ${present.map(([k,label])=>html`<button type="button" class="chip" data-action="s-kind" data-kind="${k}" aria-pressed="${kind===k?'true':'false'}">${label} <span class="num">${counts[k]}</span></button>`)}`;
  if(holdKind){ const b=kindsEl.querySelector('[data-kind="'+holdKind+'"]')||kindsEl.querySelector('.chip'); if(b) try{ b.focus({preventScroll:true}); }catch(e){} }
  if(!found.hits.length){
    count.textContent='0 件';
    body.innerHTML=html`<div class="empty"><p class="empty-title">見つかりませんでした</p><p class="s-none">「${q}」を含む記録はありません。</p></div>`;
    return;
  }
  count.textContent=list.length+' 件'+(found.more?'（新しい方から '+LIMIT+' 件まで）':'');
  body.innerHTML=html`<ul class="s-list">${list.map(([h,i])=>row(h, i, q))}</ul>`;
  body.scrollTop=0;
}
async function run(){
  const my=++seq, q=query.trim();
  const r=q?await searchAll(q, LIMIT):{hits:[], more:false};
  if(my!==seq) return;
  found={q, hits:r.hits, more:r.more};
  paint();
}
function onInput(){
  query=$('searchInput').value;
  $('searchClear').hidden=!query;
  clearTimeout(timer);
  timer=setTimeout(()=>kit.safely('search', run), WAIT);   // 打っている間は待つ
}

/* ============ ひらく・とぶ ============ */
export async function open(){
  if(isOpen()) return;
  const inp=$('searchInput');
  if(inp.value!==query) inp.value=query;
  kit.openSheet('searchSheet', {focus:inp});
  try{ inp.select(); }catch(e){}
  clearTimeout(timer);
  await run();
}
async function go(i){
  const h=found.hits[i];
  if(!h) return;
  await kit.closeSheet();
  if(h.kind==='murmur'){
    await shell.switchScreen('murmur');
    await bus.emit('murmur:reveal', {ds:h.ds, id:h.m.id});
  } else if(h.kind==='reflect'){
    await shell.setDay(h.ds);
    await shell.switchScreen('reflect');
  } else if(h.kind==='letter'){
    await shell.switchScreen('history');
    await bus.emit('history:open-day', {ds:h.ds});
  } else {
    await shell.switchScreen('fubako');
    await bus.emit('fubako:open', {id:h.note.id});
  }
}

/* ============ 取り付け ============ */
export function mount(){
  const sheet=$('searchSheet'), inp=$('searchInput');
  kit.actions(sheet, {
    's-go':el=>go(Number(el.dataset.i)),
    's-kind':el=>{ kind=el.dataset.kind; paint(); },
    's-clear':()=>{ inp.value=''; onInput(); inp.focus(); }
  });
  inp.addEventListener('input', onInput);
  // ↑ ↓ で入力欄と結果を行き来する
  sheet.addEventListener('keydown', e=>{
    if(e.isComposing||e.keyCode===229||(e.key!=='ArrowDown'&&e.key!=='ArrowUp')) return;
    const items=[...$('searchBody').querySelectorAll('.s-item')], a=document.activeElement, i=items.indexOf(a);
    if(a===inp&&e.key==='ArrowDown'&&items.length){ e.preventDefault(); items[0].focus(); }
    else if(i>=0){
      e.preventDefault();
      const to=e.key==='ArrowDown'?items[i+1]:(i===0?inp:items[i-1]);
      if(to) to.focus();
    }
  });
  bus.on('search:open', ()=>{ if(shell.getScreen()!=='fubako') return open(); });
  // 開いている間に記録が変わったら（同期の受信など）、同じことばで探し直す
  bus.on('data:changed', ()=>{ if(isOpen()) return run(); });
}

/* 検証・デバッグ用 */
export function getState(){ return {msearchOpen:isOpen(), searchQuery:query, searchKind:kind}; }
