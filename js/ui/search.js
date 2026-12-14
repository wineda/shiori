/* ことばで探す（横断検索）。呟き（追伸・結果も）・振り返り・文（伝言と返事）・文箱の便りを、ひとつの欄から探す。
   見た目は css/screens.css の「ことばで探す」、枠は index.html（#searchSheet。スマホは全画面、600px〜 は中央の窓）。
   探すのは js/core/model.js の searchAll（読むだけ。大文字小文字は区別しない。新しい順に 100 件まで）。
   種類のチップを選ぶと、その種類だけで 100 件まで探し直す（よく使うことばでも、古い文や便りに届く）。チップの数は一致の総数。

   ■ 入口：ヘッダーの虫めがね・「/」キー（シェルの 'search:open'）。文箱の画面では文箱の検索欄が受けるので、ここは開かない。
   ■ 結果：種類の印（呟き／振り返り／文／文箱）つきで新しい順。一致した所に印。種類のチップでしぼれる。
     届いていて、まだひらいていない文は、本文を出さない（日の詳細の「この日に届いた文」と同じ扱い）。
     押すと、そのシートを閉じて
       呟き   → 呟きの画面のその日へ。該当の呟きを一瞬光らせる（'murmur:reveal' {ds, id}）
       振り返り → 振り返りの画面のその日へ（フォーカスは画面の最初の見出しへ）
       文     → 履歴の、その文を書いた日の詳細へ（'history:open-day' {ds}）。書いた日が壊れていれば、届いたあて先の日へ（それも無ければ知らせる）
       文箱   → 文箱のその便りへ（'fubako:open' {id}）
   ■ キー：入力欄で ↓＝結果の 1 件目へ／結果で ↑ ↓＝前後の結果（1 件目で ↑＝入力欄へ）／Esc＝とじる。
   ■ 閉じても探したことばは残る（開き直すと同じ結果から。もう一度探し直すので、中身は新しい）。入力は少し待ってから探す。 */
import * as kit from './kit.js';
import * as shell from './shell.js';
import {jpDateShort, jpMD, today, todayKey} from '../core/dates.js';
import {mdPlain} from '../core/markdown.js';
import {searchAll, fubakoTitleOf} from '../core/model.js';

const {html, bus}=kit;
const $=id=>document.getElementById(id);
const LIMIT=100, WAIT=140;
const KINDS=[['murmur','呟き'],['reflect','振り返り'],['letter','文'],['fubako','文箱']];
const KIND_LABEL=Object.fromEntries(KINDS);

let query='';        // 探していることば
let kind='all';      // しぼっている種類
let found={q:'', hits:[], more:false, counts:{}};
let seq=0, timer=0;

const isOpen=()=>kit.sheetOpen('searchSheet');
const isDs=ds=>/^\d{4}-\d{2}-\d{2}$/.test(ds||'')&&!isNaN(new Date(ds+'T00:00:00').getTime());
// 届いていて、まだひらいていない文（本文は、ひらくまで見せない）
const unread=l=>isDs(l.to)&&l.to<=todayKey&&!l.readAt;
const dateLabel=ds=>isDs(ds)?((Number(ds.slice(0,4))===today.getFullYear()?'':ds.slice(0,4)+'年')+jpDateShort(ds)):'';
const hl=(text, q, max)=>kit.highlight(kit.excerpt(String(text||'').replace(/\s*\n\s*/g,' '), q, max||140), q);
const hasQ=(s,q)=>typeof s==='string'&&s.toLowerCase().includes(q.toLowerCase());

/* ============ 結果の 1 行 ============ */
function row(h, i, q){
  let meta='', text='', subs=[];
  if(h.kind==='murmur'){
    meta=html`${h.m.kokoromi?html`<span class="badge badge--accent">こころみ</span>`:''}<span class="s-date num">${dateLabel(h.ds)}　${h.m.time||''}</span>`;
    text=hl(h.m.text, q);
    subs=h.echoHits.map(e=>html`<span class="s-sub"><span class="s-label">${e.result?'結果':'追伸'}：</span>${hl(e.text, q, 100)}</span>`);
  } else if(h.kind==='reflect'){
    meta=html`<span class="s-date num">${dateLabel(h.ds)}</span>`;
    text=hl(h.text, q);
  } else if(h.kind==='letter'){
    const l=h.letter;
    meta=html`${l.kokoromi?html`<span class="badge badge--accent">こころみ</span>`:''}<span class="s-date num">${dateLabel(h.ds)}${isDs(l.to)?html` → ${jpMD(l.to)}のわたしへ`:''}</span>`;
    text=unread(l)?html`<span class="s-unread">まだひらいていない文です</span>`:hl(l.text, q);
    if(h.inReply) subs=[html`<span class="s-sub"><span class="s-label">${l.kokoromi?'結果':'返事'}：</span>${hl(l.reply.text, q, 100)}</span>`];
  } else {
    const n=h.note, title=n.title||fubakoTitleOf(n.text);
    meta=html`<span class="s-date num">${dateLabel(h.ds)}</span>`;
    text=html`<span class="s-title">${kit.highlight(title, q)}</span>`;
    const plain=mdPlain(n.text||'');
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
  const counts=found.counts||{}, total=KINDS.reduce((n,[k])=>n+(counts[k]||0), 0);
  const present=KINDS.filter(([k])=>counts[k]);
  kindsEl.hidden=present.length<2;
  // 押していたチップに、描き直しのあともフォーカスを残す
  const a=document.activeElement, holdKind=(a&&kindsEl.contains(a))?a.dataset.kind:null;
  kindsEl.innerHTML=present.length<2?'':html`
    <button type="button" class="chip" data-action="s-kind" data-kind="all" aria-pressed="${kind==='all'?'true':'false'}">すべて <span class="num">${total}</span></button>
    ${present.map(([k,label])=>html`<button type="button" class="chip" data-action="s-kind" data-kind="${k}" aria-pressed="${kind===k?'true':'false'}">${label} <span class="num">${counts[k]}</span></button>`)}`;
  if(holdKind){ const b=kindsEl.querySelector('[data-kind="'+holdKind+'"]')||kindsEl.querySelector('.chip'); if(b) try{ b.focus({preventScroll:true}); }catch(e){} }
  if(!found.hits.length){
    count.textContent='0 件';
    body.innerHTML=html`<div class="empty"><p class="empty-title">見つかりませんでした</p><p class="s-none">「${q}」を含む記録はありません。</p></div>`;
    return;
  }
  // 打ち切ったのは、いま見ている種類の中で 100 件を超えたときだけ
  count.textContent=(found.more?(kind==='all'?total:counts[kind])+' 件のうち、新しい方から '+LIMIT+' 件まで':found.hits.length+' 件');
  body.innerHTML=html`<ul class="s-list">${found.hits.map((h,i)=>row(h, i, q))}</ul>`;
  body.scrollTop=0;
}
async function run(){
  const my=++seq, q=query.trim();
  let r=q?await searchAll(q, LIMIT, kind):{hits:[], more:false, counts:{}};
  if(my!==seq) return;
  // しぼっていた種類に一致が無くなったら（ことばを変えた・記録が変わった）、すべてへ戻して探し直す
  if(q&&kind!=='all'&&!r.counts[kind]){
    kind='all';
    r=await searchAll(q, LIMIT, kind);
    if(my!==seq) return;
  }
  found={q, hits:r.hits, more:r.more, counts:r.counts};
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
  // 文は書いた日の詳細へ。書いた日が日付でなければ（壊れた記録）、届いたあて先の日へ。どちらも開けなければ、閉じずに知らせる
  const ds=h.kind==='letter'?(isDs(h.ds)?h.ds:((isDs(h.letter.to)&&h.letter.to<=todayKey)?h.letter.to:null)):h.ds;
  if(h.kind==='letter'&&!ds){ kit.toast('この文の日付が分かりません'); return; }
  await kit.closeSheet();
  if(h.kind==='murmur'){
    await shell.switchScreen('murmur');
    await bus.emit('murmur:reveal', {ds:h.ds, id:h.m.id});
  } else if(h.kind==='reflect'){
    await shell.setDay(h.ds);
    await shell.switchScreen('reflect');
    // フォーカスを画面の外（body）に落とさない。入力欄には置かない（キーボードを出さない）ので、最初の見出しへ
    const head=document.querySelector('#screen-reflect h2');
    if(head){ head.tabIndex=-1; try{ head.focus({preventScroll:true}); }catch(e){} }
  } else if(h.kind==='letter'){
    await shell.switchScreen('history');
    await bus.emit('history:open-day', {ds});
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
    's-kind':el=>{
      if(kind===el.dataset.kind) return;
      kind=el.dataset.kind;
      sheet.querySelectorAll('#searchKinds .chip').forEach(c=>c.setAttribute('aria-pressed', c===el?'true':'false'));
      clearTimeout(timer);
      return run();   // その種類だけで探し直す（全種類まとめての 100 件から漏れた、古いものにも届く）
    },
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
