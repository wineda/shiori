/* UI の道具箱（画面に依らない部品の動き）。見た目は css/components.css。
   画面のモジュール（js/ui/*.js）はここから取り込む。kit は画面も core も取り込まない（例外は表示言語の core/i18n.js だけ）。
   既定の文言（やめる・もとに戻す など）は t('…') を通す。呼び出し側が渡す文言は、呼び出し側で t を通してから渡す。

   ■ テンプレート
     html`<p>${text}</p>`      補間は既定でエスケープ（null / false は空）。配列は連結。
     raw(str)                  信頼できる HTML をそのまま入れる（mdToHtml の結果・アイコンの SVG など）。
     esc(str)                  文字列を 1 つエスケープ（属性にも使える。' も置換する）。
     el.innerHTML=html`…`      そのまま代入できる。利用者の文字列は必ず html`` か textContent を通す。
     highlight(text, q)        text の中の q（大文字小文字は区別しない）を <mark> で囲む。文字はすべてエスケープ（検索の一致の印）。
     excerpt(text, q, max, {lead, near, tail})  長い文から、q に一致した所の前後を max 文字ほど抜き出す（先頭から遠いときは「…」を前に付ける）。
                               lead＝一致の前に残す文字数（既定 max/4）、near＝一致がこれより前なら先頭から（既定 lead）、tail:false＝末尾に「…」を付けない。
     cssEsc(str)               属性セレクタに入れる値のエスケープ（querySelector('[data-id="'+cssEsc(id)+'"]')）。
   ■ イベント
     actions(root, {name(el, ev){…}})   root の中の [data-action="name"] のクリックを 1 か所で受ける。
     on(root, type, selector, fn)        委譲。
     safely('説明', fn)                  配線を 1 つずつ包む（1 つ失敗しても残りが生きる）。
     role="button" や data-kbd を付けた要素（button でないもの）は Enter / Space で click になる。
   ■ 状態と連絡
     createStore(初期値) → {get(key), set(patch), subscribe(fn)}
     bus.on(名前, fn) / bus.emit(名前, 値)    画面どうしは import し合わず、bus で知らせる。
       シェルが出す知らせの一覧と値の形は js/ui/shell.js の冒頭（ここには重ねて書かない）。
   ■ シート・ダイアログ（<dialog>.showModal）
     openSheet(el または id, {focus, onClose})   同時に開くシートは 1 枚（別のシートは先に閉じる）。
     closeSheet() → Promise                       Esc・背面タップ・[data-sheet-close]・下スワイプ（スマホ）でも閉じる。
     sheetOpen(id?)                               開いているか。閉じると、開いた要素へフォーカスが戻る。
     focusLost()                                  フォーカスが行き場を失っているか（body・消えた要素・閉じたシートの中・押して消えるお知らせの中）。
                                                  開いた要素を描き直しで入れ替えた画面は、onClose や描き直しのあとにこれを見て、同じ役目の要素へ戻す。
     confirmDialog({title, body, note, actions:[{label, value, kind, run}], cancelLabel}) → Promise<value | null>
                                                  不可逆で稀な操作だけ。ボタン名は結果を具体的に。Esc・背面・やめる＝null。
                                                  run を持つボタンは閉じずに run({setNote}) を呼ぶ（注記の差し替え用）。
                                                  確認は 1 枚だけ。開いている間の次の呼び出しは開かずに null を返す（二度押しで重ならない）。
                                                  copyText を渡すと、選んでコピーできる読むだけの欄を出す（コピーできない環境の代わり。初期フォーカスは欄）。
     openViewer(src, alt)                         画像を画面いっぱいに（背面は不透明）。alt は画像の代替文と、ビューアの読み上げ名になる。
     openViewer(src, alt, {pager})                pager＝{count, index, load(i)→Promise<{src, alt, caption}>} を渡すと、前後へめくれる
                                                  （左右に払う・← →・‹ › ボタン）。端では止まる（回り込まない）。画像の外を押すと閉じる。
   ■ お知らせと取り消し
     toast('のこしました')                        2.5 秒。重ねない。「自動保存しました」の類には使わない。
     toast('消しました', {action:{label:'もとに戻す', run}})   7 秒。Ctrl/⌘+Z でも押せる（action.noUndoKey:true で外す）。＋次の操作まで（Tab・Shift などの移動・修飾キーは「次の操作」に数えない）。
                                                  出ている間は、文字の欄の外で Ctrl/⌘+Z を押すとその操作を押したことになる（キーボードでも直接戻せる）。
     dismissToast(msg?)                           お知らせを消す。msg を渡すと、その文言のお知らせが出ているときだけ消す。
     toastShowing()                               出ているお知らせの文言（無ければ ''）。
     undoable(消す関数, 戻す関数, '呟きを消しました')        すぐ消して、トーストから戻せるようにする。
                                                  戻す関数は「消した値そのもの（id・ts を変えない）」を Store に書き戻すこと。
     saving(fn, '保存できませんでした。書いた文は欄に残っています')   書き込みを包む。中で保存庫への書き込みが失敗したら、
                                                  この文言で知らせる（main.js が core/store.js の setFailHook から writeFailed を呼ぶ）。
                                                  失敗は投げ直すので、呼び出し側の「済んだあと」の処理（欄を空にする等）は走らない。
     writeFailed(err)                             保存庫の書き込みの失敗を知らせる（容量不足なら一言添える）。saving の中なら、その文言で。
   ■ 下書き（端末の中だけ。localStorage の fumi:draft:*。同期・バックアップには流れない）
     draft.get(key) / draft.set(key, text) / draft.clear(key) / draft.at(key)（控えた時刻。無ければ 0）
     draft.bind(textarea, key または ()=>key, {base:()=>保存済みの値})  入力のたびに控える。base と同じ・空なら消す。
       → {restore()：控えがあれば欄に戻す（戻したら true）, clear(), key()}
     保存・投稿したら clear()。描き直しで欄を上書きする前に、必ず控えを確かめること。
   ■ 小物
     autoGrow(textarea)        中身に合わせて伸ばす（field-sizing が使えない環境の代わり）。値を入れ替えたら返り値の関数を呼ぶ。
     swipe(el, {onSwipe(dir), canStart(ev)})   横スワイプ。dir は +1（左へ＝次）／-1（右へ＝前）。入力欄・横スクロール・[data-noswipe] からは始まらない。
                               成立は、横に幅の 25%（96〜160px）以上・横が縦の 2 倍以上・450ms 以内（ゆっくり引いた・短い動きではめくらない）。
     transition(更新する関数, 名前)   View Transition で包む（非対応・動きを減らす設定なら素直に実行）。名前は html[data-vt] に入る。
                                     何を動かすかは CSS で名前ごとに決める（html[data-vt="名前"] 器{view-transition-name:…}）。
                                     ページ全体は取り込まない（取り込んだ要素は動きの間 押せなくなる）。css/shell.css の「画面の切り替え」を参照。
     canReadClipboard() / pasteInto(textarea)   クリップボードの文字を、欄のカーソル位置へ差し込む（「貼り付ける」ボタン用）。
                                     読めた → true。読めない・許可されない・空 → false（「欄を長押しして貼り付け」を促す）。
     isTextField(el) */

import {t} from '../core/i18n.js';

/* ============ テンプレート ============ */
const RAW=Symbol('raw');
const ESC={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
export function esc(v){
  if(v===null||v===undefined||v===false) return '';
  return String(v).replace(/[&<>"']/g,c=>ESC[c]);
}
export function raw(s){ return {[RAW]:true, s:(s===null||s===undefined)?'':String(s), toString(){ return this.s; }}; }
function renderValue(v){
  if(v===null||v===undefined||v===false||v===true) return '';
  if(Array.isArray(v)) return v.map(renderValue).join('');
  if(v[RAW]) return v.s;
  return esc(v);
}
export function html(strings,...vals){
  let out='';
  for(let i=0;i<strings.length;i++){ out+=strings[i]; if(i<vals.length) out+=renderValue(vals[i]); }
  return raw(out);
}

// 検索の一致に印を付ける（text・q とも利用者の文字列。エスケープしてから <mark> で囲む）
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function highlight(text, q){
  text=(text===null||text===undefined)?'':String(text);
  if(!q) return html`${text}`;
  const out=[]; let i=0;
  for(const m of text.matchAll(new RegExp(reEsc(String(q)),'gi'))){
    if(!m[0]) break;
    out.push(html`${text.slice(i,m.index)}<mark>${m[0]}</mark>`);
    i=m.index+m[0].length;
  }
  out.push(html`${text.slice(i)}`);
  return html`${out}`;
}
export function excerpt(text, q, max, o){
  text=(text===null||text===undefined)?'':String(text); max=max||160; o=o||{};
  const i=q?text.toLowerCase().indexOf(String(q).toLowerCase()):-1;
  const lead=o.lead!==undefined?o.lead:Math.floor(max/4), near=o.near!==undefined?o.near:lead+1, tail=o.tail!==false;
  if(i<near) return text.length>max?text.slice(0,max)+(tail?'…':''):text;
  const cut=text.slice(i-lead, i-lead+max);
  // 先頭の「…」は次の文字から離さない（長い英数字が続くと「…」だけが行に残るため、U+2060 でつなぐ）
  return '…\u2060'+cut+(tail&&i-lead+max<text.length?'…':'');
}
export const cssEsc=v=>(window.CSS&&CSS.escape)?CSS.escape(String(v)):String(v).replace(/["\\]/g,'\\$&');

/* ============ イベント ============ */
export function safely(label, fn){
  try{
    const r=fn();
    if(r&&typeof r.then==='function') return r.catch(e=>console.warn('[fumi] '+label+':',e));
    return r;
  }catch(e){ console.warn('[fumi] '+label+':',e); }
}
export function on(root, type, selector, fn, opts){
  const h=e=>{
    const t=e.target&&e.target.closest?e.target.closest(selector):null;
    if(t&&root.contains(t)) fn(t,e);
  };
  root.addEventListener(type,h,opts);
  return ()=>root.removeEventListener(type,h,opts);
}
export function actions(root, map){
  return on(root,'click','[data-action]',(el,e)=>{
    if(el.disabled||el.getAttribute('aria-disabled')==='true') return;
    const fn=map[el.dataset.action];
    if(fn) safely('action '+el.dataset.action, ()=>fn(el,e));
  });
}
export function isTextField(el){
  if(!el) return false;
  if(el.isContentEditable) return true;
  if(el.tagName==='TEXTAREA') return true;
  if(el.tagName==='INPUT'){
    const skip=['button','checkbox','radio','file','submit','reset','date','time','color','range'];
    return !skip.includes((el.type||'text').toLowerCase());
  }
  return false;
}
// button でない「押せる要素」を Enter / Space で押せるように
document.addEventListener('keydown',e=>{
  if(e.key!=='Enter'&&e.key!==' ') return;
  if(e.isComposing||e.keyCode===229) return;
  const t=e.target;
  if(!t||!t.matches||!t.matches('[role="button"],[data-kbd]')||t.tagName==='BUTTON') return;
  e.preventDefault();
  t.click();
});

/* ============ 状態と連絡 ============ */
export function createBus(){
  const m=new Map();
  return {
    on(type, fn){ if(!m.has(type)) m.set(type,new Set()); m.get(type).add(fn); return ()=>m.get(type).delete(fn); },
    emit(type, data){
      const out=[];
      for(const fn of [...(m.get(type)||[])]){
        try{ out.push(fn(data)); }catch(e){ console.warn('[fumi] bus '+type+':',e); }
      }
      // 受け手が Promise を返したら、全部が済むのを待てる（失敗は握って知らせるだけ）
      return Promise.all(out.map(p=>(p&&typeof p.then==='function')?p.catch(e=>console.warn('[fumi] bus '+type+':',e)):p));
    }
  };
}
export const bus=createBus();
export function createStore(initial){
  let state={...initial};
  const subs=new Set();
  return {
    get(key){ return key===undefined?state:state[key]; },
    set(patch){
      const prev=state;
      const changed=Object.keys(patch).filter(k=>prev[k]!==patch[k]);
      if(!changed.length) return false;
      state={...state,...patch};
      for(const fn of [...subs]){ try{ fn(state,prev,changed); }catch(e){ console.warn('[fumi] store:',e); } }
      return true;
    },
    subscribe(fn){ subs.add(fn); return ()=>subs.delete(fn); }
  };
}

/* ============ 動き ============ */
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let vtSeq=0;
export function transition(update, name){
  const run=()=>Promise.resolve().then(update);
  if(typeof document.startViewTransition!=='function'||reducedMotion()||document.visibilityState!=='visible') return run().then(()=>false);
  const root=document.documentElement;
  const seq=++vtSeq;
  let vt;
  try{
    if(name) root.dataset.vt=name; else delete root.dataset.vt;
    vt=document.startViewTransition(()=>update());
  }catch(e){ delete root.dataset.vt; return run().then(()=>false); }
  // 片づけるのは最後に始めた切り替えだけ（続けて切り替えたとき、前の終わりが次の名前を消さないように）
  const clear=()=>{ if(seq===vtSeq) delete root.dataset.vt; };
  vt.finished.then(clear,clear);
  vt.ready.catch(()=>{});   // 途中で次の切り替えが来たときの中断は正常
  return vt.updateCallbackDone.then(()=>true);
}
// アニメーション（または遷移）が終わるのを待つ。終わりの知らせが来ない環境に備えて上限つき。
function motionEnd(el, ms){
  if(reducedMotion()) return Promise.resolve();
  return new Promise(res=>{
    let done=false;
    const fin=e=>{ if(done||(e&&e.target!==el)) return; done=true; el.removeEventListener('animationend',fin); el.removeEventListener('transitionend',fin); res(); };
    el.addEventListener('animationend',fin);
    el.addEventListener('transitionend',fin);
    setTimeout(()=>fin(),ms);
  });
}

/* ============ シート・ダイアログ ============ */
const modalStack=[];   // 開いている <dialog>（古い順）
const topModal=()=>modalStack[modalStack.length-1]||null;
function pushModal(el){ const i=modalStack.indexOf(el); if(i>=0) modalStack.splice(i,1); modalStack.push(el); }
function popModal(el){ const i=modalStack.indexOf(el); if(i>=0) modalStack.splice(i,1); rehostToast(); }
export function anyModalOpen(){ return modalStack.length>0; }
function focusBack(el){
  if(el&&el.isConnected&&typeof el.focus==='function'&&el.getClientRects().length){
    try{ el.focus({preventScroll:true}); }catch(e){}
  }
}
// フォーカスが行き場を失っているか。閉じた直後の <dialog> の中の要素は、まだ activeElement のままなので見えているかで判断する。
export function focusLost(){
  const a=document.activeElement;
  if(!a||a===document.body||!a.isConnected) return true;
  if(a.closest('.toast')) return true;   // 押すと消えるお知らせのボタン
  if(typeof a.checkVisibility==='function') return !a.checkVisibility({visibilityProperty:true});
  return !a.getClientRects().length;
}
// 背面（::backdrop）を押したか。dialog 自身の余白を押したときと区別する。
function onBackdrop(el, e){
  if(e.target!==el) return false;
  const r=el.getBoundingClientRect();
  return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;
}

let sheet=null;        // {el, opener, onClose}
const wired=new WeakSet();
const asEl=x=>typeof x==='string'?document.getElementById(x):x;
export function sheetOpen(id){ return !!sheet&&(!id||sheet.el.id===id); }
export function openSheet(target, opts){
  const el=asEl(target); opts=opts||{};
  if(!el) return null;
  if(sheet&&(sheet.el!==el||sheet.closing)) finishClose(sheet, true);   // シートの上にシートを重ねない（閉じかけなら閉じ切ってから開き直す）
  let fresh=false;
  if(!sheet){
    fresh=true;
    const active=document.activeElement;
    sheet={el, opener:opts.opener||((active&&active!==document.body)?active:null), onClose:opts.onClose||null};
    el.classList.remove('is-closing','is-dragging','is-settling','is-out'); el.style.translate='';
    if(!el.open) el.showModal();
    pushModal(el);
    wireSheet(el);
    bus.emit('sheet:open',{id:el.id});
  } else if(opts.onClose){ sheet.onClose=opts.onClose; }
  // フォーカスは開いたときだけ動かす（開いたまま中身を差し替えるときは、指定があるときだけ）
  if(fresh||opts.focus){
    const f=opts.focus?asEl(opts.focus):(el.querySelector('[data-autofocus]')||el.querySelector('.sheet-title'));
    if(f) try{ f.focus({preventScroll:true}); }catch(e){}
  }
  rehostToast();
  return el;
}
function finishClose(s, quiet){
  const {el}=s;
  if(sheet===s) sheet=null;
  el.classList.remove('is-closing','is-dragging','is-settling','is-out'); el.style.translate='';
  if(el.open) el.close();
  popModal(el);
  if(!quiet) focusBack(s.opener);
  if(s.onClose) safely('sheet onClose', ()=>s.onClose());
  bus.emit('sheet:close',{id:el.id});
}
export async function closeSheet(){
  const s=sheet;
  if(!s||s.closing) return;
  s.closing=true;
  s.el.classList.add('is-closing');
  await motionEnd(s.el, 360);
  if(sheet===s) finishClose(s);
}
function wireSheet(el){
  if(wired.has(el)) return; wired.add(el);
  el.addEventListener('cancel',e=>{ e.preventDefault(); closeSheet(); });          // Esc
  // ほかの経路で閉じられたとき。close イベントは閉じた次の描画で届くので、その間に開き直されていたら（el.open）古い知らせとして捨てる
  el.addEventListener('close',()=>{ if(sheet&&sheet.el===el&&!el.open) finishClose(sheet); });
  el.addEventListener('click',e=>{
    if(onBackdrop(el,e)||(e.target.closest&&e.target.closest('[data-sheet-close]'))) closeSheet();
  });
  // 下へ引いて閉じる（スマホの幅だけ。つまみと見出しから。本文のスクロールとは競合しない）
  const head=el.querySelector('.sheet-head'), grip=el.querySelector('.sheet-grip');
  let drag=null;
  const start=e=>{
    if(!matchMedia('(max-width:599px)').matches||el.classList.contains('sheet--full')) return;
    if(e.pointerType==='mouse'&&e.button!==0) return;
    if(e.target.closest('button,a,input,textarea,select')) return;
    drag={id:e.pointerId, y:e.clientY, t:e.timeStamp, dy:0, target:e.currentTarget};
    try{ e.currentTarget.setPointerCapture(e.pointerId); }catch(err){}
  };
  const move=e=>{
    if(!drag||e.pointerId!==drag.id) return;
    drag.dy=Math.max(0,e.clientY-drag.y);
    if(drag.dy>4){ el.classList.add('is-dragging'); el.style.translate='0 '+drag.dy+'px'; }
  };
  const end=async e=>{
    if(!drag||e.pointerId!==drag.id) return;
    const d=drag; drag=null;
    if(!el.classList.contains('is-dragging')) return;
    const fast=d.dy/Math.max(1,e.timeStamp-d.t)>0.6;
    const close=e.type!=='pointercancel'&&(d.dy>Math.min(140,el.offsetHeight*0.3)||(fast&&d.dy>40));
    el.classList.remove('is-dragging'); el.classList.add('is-settling');
    if(close){
      const s=sheet;
      if(s&&s.el===el) s.closing=true;
      el.classList.add('is-out'); el.style.translate='0 100%';
      await motionEnd(el, 300);
      if(s&&sheet===s) finishClose(s);
    } else {
      el.style.translate='0 0';
      await motionEnd(el, 300);
      el.classList.remove('is-settling'); el.style.translate='';
    }
  };
  for(const h of [head,grip]){
    if(!h) continue;
    h.addEventListener('pointerdown',start);
    h.addEventListener('pointermove',move);
    h.addEventListener('pointerup',end);
    h.addEventListener('pointercancel',end);
  }
}

/* 確認ダイアログ。actions:[{label, value, kind:'primary'|'secondary'|'quiet', run}]
   run を持つボタンは押してもダイアログを閉じない（例：「先にバックアップを書き出す」）。
   run には {setNote(文)} が渡る（済んだことを注記に反映する。注記は aria-live で読まれる）。 */
let confirming=false;
export function confirmDialog(opts){
  if(confirming) return Promise.resolve(null);   // 確認は 1 枚だけ（開いている間の二度目は、やめた扱い）
  confirming=true;
  return new Promise(resolve=>{
    const opener=document.activeElement;
    const d=document.createElement('dialog');
    d.className='dialog';
    d.setAttribute('role','alertdialog');
    const uid='dlg'+Math.random().toString(36).slice(2,8);
    d.setAttribute('aria-labelledby',uid+'t');
    if(opts.body) d.setAttribute('aria-describedby',uid+'b');
    d.innerHTML=html`
      <h2 class="dialog-title" id="${uid}t">${opts.title||''}</h2>
      ${opts.body?html`<p class="dialog-body" id="${uid}b">${opts.body}</p>`:''}
      ${opts.copyText?html`<textarea class="field dialog-copy" readonly rows="6" aria-label="${opts.copyLabel||t('コピーする文')}">${opts.copyText}</textarea>`:''}
      <p class="dialog-note" aria-live="polite" ${opts.note?'':raw('hidden')}>${opts.note||''}</p>
      <div class="dialog-actions">
        ${(opts.actions||[]).map((a,i)=>html`<button type="button" class="btn btn--${a.kind||'secondary'}" data-i="${i}">${a.label}</button>`)}
        <button type="button" class="btn btn--quiet" data-cancel>${opts.cancelLabel||t('やめる')}</button>
      </div>`;
    let settled=false;
    const finish=async(value)=>{
      if(settled) return; settled=true;
      d.classList.add('is-closing');
      await motionEnd(d, 200);
      if(d.open) d.close();
      popModal(d);
      d.remove();
      focusBack(opener);
      confirming=false;
      resolve(value);
    };
    d.addEventListener('cancel',e=>{ e.preventDefault(); finish(null); });
    d.addEventListener('click',e=>{
      if(onBackdrop(d,e)) return finish(null);
      const b=e.target.closest&&e.target.closest('button'); if(!b) return;
      if(b.hasAttribute('data-cancel')) return finish(null);
      const a=(opts.actions||[])[Number(b.dataset.i)]; if(!a) return;
      if(typeof a.run==='function'){
        const setNote=t=>{ const n=d.querySelector('.dialog-note'); if(n){ n.textContent=t||''; n.hidden=!t; } };
        safely('confirm action', ()=>a.run({setNote}));
        return;
      }
      finish(a.value===undefined?true:a.value);
    });
    (topModal()||document.body).appendChild(d);
    d.showModal();
    pushModal(d);
    // 取り返しのつかない操作なので、最初のフォーカスは「やめる」に置く（コピー用の欄があるときは、欄を選んだ状態で）
    const cp=d.querySelector('.dialog-copy');
    if(cp){ cp.focus(); try{ cp.select(); }catch(e){} }
    else { const c=d.querySelector('[data-cancel]'); if(c) c.focus(); }
    rehostToast();
  });
}

/* 画像ビューア（pager を渡すと、前後へめくれる） */
let viewer=null;
function viewerLabel(alt, caption){ viewer.setAttribute('aria-label', alt||t('画像')); viewer.querySelector('.viewer-cap').textContent=caption||''; }
function viewerNavState(){
  const p=viewer._pager, many=!!p&&p.count>1;
  viewer.classList.toggle('has-pager', many);
  viewer.querySelector('[data-viewer-nav="-1"]').disabled=!many||p.index<=0;
  viewer.querySelector('[data-viewer-nav="1"]').disabled=!many||p.index>=p.count-1;
}
// めくる。dir は +1（次）／-1（前）。読み込みが追い越されたら、あとから来た方だけを出す。
async function viewerTurn(dir){
  const p=viewer&&viewer.open&&viewer._pager;
  if(!p||p.count<2) return;
  const i=p.index+dir;
  if(i<0||i>=p.count) return;
  p.index=i; const my=++p.seq;
  const held=document.activeElement;
  viewerNavState();
  // 押していたボタンが端で押せなくなったら、とじるへ（押せないボタンからはフォーカスが外れ、← → が効かなくなる）
  if(held&&held.disabled) viewer.querySelector('.viewer-close').focus();
  let v=null;
  try{ v=await p.load(i); }catch(e){ console.warn('[fumi] viewer load failed:', e); }
  if(my!==p.seq||!viewer.open||viewer._pager!==p) return;
  const img=viewer.querySelector('img');
  img.hidden=!(v&&v.src);
  if(v&&v.src){ img.src=v.src; img.alt=v.alt||''; }
  viewerLabel(v&&v.alt, v?v.caption:t('この頁は見つかりませんでした'));
  img.classList.remove('is-turn-next','is-turn-prev'); void img.offsetWidth;
  img.classList.add(dir>0?'is-turn-next':'is-turn-prev');
}
export function openViewer(src, alt, opts){
  if(!viewer){
    viewer=document.createElement('dialog');
    viewer.className='viewer';
    viewer.innerHTML=html`<img alt="">
      <button type="button" class="icon-btn viewer-close" aria-label="${t('とじる')}"><svg class="ico" aria-hidden="true"><use href="#i-close"/></svg></button>
      <button type="button" class="icon-btn viewer-nav viewer-nav--prev" data-viewer-nav="-1" aria-label="${t('前へ')}"><svg class="ico" aria-hidden="true"><use href="#i-prev"/></svg></button>
      <button type="button" class="icon-btn viewer-nav viewer-nav--next" data-viewer-nav="1" aria-label="${t('次へ')}"><svg class="ico" aria-hidden="true"><use href="#i-next"/></svg></button>
      <p class="viewer-cap num" aria-live="polite"></p>`;
    const close=async()=>{
      if(!viewer.open||viewer.classList.contains('is-closing')) return;
      viewer.classList.add('is-closing');
      await motionEnd(viewer, 200);
      viewer.classList.remove('is-closing');
      if(viewer.open) viewer.close();
      popModal(viewer);
      focusBack(viewer._opener);
      viewer._pager=null;
      viewer.remove();
    };
    viewer.addEventListener('cancel',e=>{ e.preventDefault(); close(); });
    viewer.addEventListener('click',e=>{
      const nav=e.target.closest&&e.target.closest('[data-viewer-nav]');
      if(nav){ viewerTurn(Number(nav.dataset.viewerNav)); return; }
      if(e.target.closest&&e.target.closest('.viewer-cap')) return;
      close();
    });
    viewer.addEventListener('keydown',e=>{
      if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight') return;
      if(e.altKey||e.ctrlKey||e.metaKey) return;
      e.preventDefault();
      viewerTurn(e.key==='ArrowLeft'?-1:1);
    });
    swipe(viewer, {onSwipe:dir=>viewerTurn(dir), canStart:()=>!!(viewer._pager&&viewer._pager.count>1)});
  }
  viewer._opener=document.activeElement;
  const p=opts&&opts.pager;
  viewer._pager=p?{count:p.count, index:Math.max(0,Math.min(p.count-1,p.index||0)), load:p.load, seq:0}:null;
  const img=viewer.querySelector('img');
  img.hidden=false; img.classList.remove('is-turn-next','is-turn-prev');
  img.src=src; img.alt=alt||'';
  viewerLabel(alt, p?(opts.caption||''):'');   // 読み上げ名は、渡された名前（無ければ「画像」）
  viewerNavState();
  (topModal()||document.body).appendChild(viewer);
  if(!viewer.open) viewer.showModal();
  pushModal(viewer);
  viewer.querySelector('.viewer-close').focus();
}

/* ============ トーストと取り消し ============ */
const TOAST_MS=2500, TOAST_ACTION_MS=7000;
const MOD_KEYS=new Set(['Shift','Control','Alt','Meta','CapsLock','AltGraph']);
let toastEl=null, toastTimer=0, toastOff=null, toastSeq=0;
// 文字の欄の外の Ctrl/⌘+Z（お知らせの操作を押すキー）
const isUndoKey=e=>(e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&(e.key==='z'||e.key==='Z')&&!e.isComposing&&!isTextField(document.activeElement);
function ensureToast(){
  if(toastEl) return toastEl;
  toastEl=document.createElement('div');
  toastEl.className='toast';
  toastEl.id='toast';
  toastEl.setAttribute('role','status');
  toastEl.setAttribute('aria-live','polite');
  toastEl.setAttribute('aria-atomic','true');
  document.body.appendChild(toastEl);
  return toastEl;
}
// 開いているダイアログがあれば、その中へ移す（背面は操作できなくなるので。閉じたら body へ戻す）
function rehostToast(){
  if(!toastEl) return;
  const host=topModal()||document.body;
  if(toastEl.parentNode!==host) host.appendChild(toastEl);
}
export function toastShowing(){ return (toastEl&&toastEl.classList.contains('is-on')&&toastEl.dataset.msg)||''; }
export function dismissToast(msg){
  if(msg!==undefined&&toastShowing()!==msg) return;
  clearTimeout(toastTimer);
  if(toastOff){ toastOff(); toastOff=null; }
  if(toastEl){ toastEl.classList.remove('is-on'); toastEl.dataset.msg=''; }
}
export function toast(msg, opts){
  opts=opts||{};
  const el=ensureToast();
  dismissToast();
  rehostToast();
  const seq=++toastSeq;
  const action=opts.action;
  el.innerHTML=html`<span class="toast-msg">${msg}</span>${action?(action.noUndoKey?html`<button type="button" class="toast-action">${action.label}</button>`:html`<button type="button" class="toast-action" aria-keyshortcuts="Control+Z Meta+Z">${action.label}</button>`):''}`;
  el.dataset.undoKey=action&&!action.noUndoKey?'1':'';
  el.classList.toggle('has-action',!!action);
  el.dataset.msg=String(msg);
  el.classList.add('is-on');
  if(action){
    el.querySelector('.toast-action').addEventListener('click',()=>{
      if(seq!==toastSeq) return;
      dismissToast();
      safely('toast action', ()=>action.run());
    });
    // 7 秒は必ず出しておき、そのあとは次の操作（トーストの外）で消す。
    // Tab・Shift+Tab・修飾キーだけの押下は「次の操作」に数えない（キーボードでお知らせのボタンまで移れるように）
    toastTimer=setTimeout(()=>{
      const bye=e=>{
        if(e&&el.contains(e.target)) return;
        if(e&&e.type==='keydown'&&(e.key==='Tab'||MOD_KEYS.has(e.key)||isUndoKey(e))) return;
        if(seq===toastSeq) dismissToast();
      };
      document.addEventListener('pointerdown',bye,true);
      document.addEventListener('keydown',bye,true);
      toastOff=()=>{ document.removeEventListener('pointerdown',bye,true); document.removeEventListener('keydown',bye,true); };
    }, opts.duration||TOAST_ACTION_MS);
  } else {
    toastTimer=setTimeout(()=>{ if(seq===toastSeq) dismissToast(); }, opts.duration||TOAST_MS);
  }
}
// お知らせの操作（「もとに戻す」など）を、文字の欄の外の Ctrl/⌘+Z でも押せるように（欄の中の Ctrl+Z は文字の取り消しのまま）
document.addEventListener('keydown',e=>{
  if(!isUndoKey(e)) return;
  const b=toastEl&&toastEl.classList.contains('is-on')&&toastEl.dataset.undoKey==='1'&&toastEl.querySelector('.toast-action');
  if(!b) return;
  e.preventDefault();
  b.click();
});

/* ============ 書き込みの失敗 ============ */
let failNote=null;
export async function saving(fn, note){
  const prev=failNote; failNote=note||null;
  try{ return await fn(); }
  finally{ failNote=prev; }
}
export function writeFailed(err){
  const quota=!!err&&(err.name==='QuotaExceededError'||/quota/i.test(String(err.message||'')));
  toast((failNote||t('保存できませんでした'))+(quota?t('（端末の空き容量が足りないかもしれません）'):''), {duration:6000});
}

/* すぐ消して、トーストから戻せるようにする。
   run：消す（Store への書き込みを済ませる）。undo：消した値そのものを Store に書き戻す。
   opts.after：消したあと・戻したあとの描き直し。 */
export async function undoable(run, undo, message, opts){
  opts=opts||{};
  const r=await saving(run, opts.runFailed||t('消せませんでした'));
  if(r===false) return false;   // 消すものが無かった
  if(opts.after) await opts.after();
  toast(message,{action:{label:opts.undoLabel||t('もとに戻す'), run:async()=>{
    const ok=await saving(undo, t('もとに戻せませんでした'));
    if(opts.after) await opts.after();
    toast(ok===false?(opts.failedMessage||t('もとに戻せませんでした')):(opts.undoneMessage||t('もとに戻しました')));
  }}});
  return true;
}

/* ============ 下書き ============ */
const DRAFT='fumi:draft:';
const DRAFT_MAX_AGE=60*86400000;
export const draft={
  get(key){
    try{
      const s=localStorage.getItem(DRAFT+key); if(s===null) return null;
      const o=JSON.parse(s);
      return (o&&typeof o.v==='string'&&o.v)?o.v:null;
    }catch(e){ return null; }
  },
  // 控えた時刻（無い・読めないときは 0）
  at(key){
    try{ const o=JSON.parse(localStorage.getItem(DRAFT+key)); return (o&&typeof o.v==='string'&&o.v&&Number(o.at))||0; }catch(e){ return 0; }
  },
  set(key, text){
    if(!text||!String(text).trim()) return draft.clear(key);
    try{ localStorage.setItem(DRAFT+key, JSON.stringify({v:String(text), at:Date.now()})); }catch(e){}
  },
  clear(key){ try{ localStorage.removeItem(DRAFT+key); }catch(e){} },
  keys(){
    const out=[];
    try{ for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k&&k.startsWith(DRAFT)) out.push(k.slice(DRAFT.length)); } }catch(e){}
    return out;
  },
  // 控えを別のキーへ移す（「きょう」が日付をまたいだときの、呟きの書きかけ）
  move(from, to){ const v=draft.get(from); if(v!==null){ draft.set(to,v); draft.clear(from); } },
  // 古い控え（60 日より前）を片づける
  prune(){
    for(const k of draft.keys()){
      try{ const o=JSON.parse(localStorage.getItem(DRAFT+k)); if(!o||!o.at||Date.now()-o.at>DRAFT_MAX_AGE) localStorage.removeItem(DRAFT+k); }
      catch(e){ try{ localStorage.removeItem(DRAFT+k); }catch(e2){} }
    }
  },
  bind(el, key, opts){
    opts=opts||{};
    const k=()=>typeof key==='function'?key():key;
    const save=()=>{
      const kk=k(); if(!kk) return;
      const base=opts.base?opts.base():'';
      if(!el.value.trim()||el.value===base) draft.clear(kk); else draft.set(kk, el.value);
    };
    el.addEventListener('input',save);
    return {
      key:k, save,
      clear(){ const kk=k(); if(kk) draft.clear(kk); },
      restore(){
        const kk=k(); if(!kk) return false;
        const v=draft.get(kk);
        if(v===null||v===el.value) return false;
        el.value=v;
        return true;
      }
    };
  }
};

/* ============ 小物 ============ */
const FIELD_SIZING=typeof CSS!=='undefined'&&CSS.supports&&CSS.supports('field-sizing','content');
export function autoGrow(el, opts){
  opts=opts||{};
  const grow=()=>{
    if(FIELD_SIZING){ el.style.height=''; return; }   // CSS（field-sizing:content）に任せる
    el.style.height='auto';
    const h=opts.max?Math.min(el.scrollHeight,opts.max):el.scrollHeight;
    el.style.height=h+'px';
  };
  el.addEventListener('input',grow);
  grow();
  return grow;
}

/* クリップボードの文字を欄へ差し込む（選んでいる範囲があれば置き換える）。欄の input も起こすので、控え・ボタンの有効無効が追従する。 */
export function canReadClipboard(){ return !!(navigator.clipboard&&typeof navigator.clipboard.readText==='function'); }
export async function pasteInto(el){
  let text='';
  try{ text=await navigator.clipboard.readText(); }catch(e){ return false; }
  if(!text) return false;
  const len=el.value.length;
  const s=typeof el.selectionStart==='number'?el.selectionStart:len, e=typeof el.selectionEnd==='number'?el.selectionEnd:len;
  el.setRangeText(text, s, e, 'end');
  el.dispatchEvent(new Event('input',{bubbles:true}));
  return true;
}

/* 横スワイプ。誤爆しにくいように：横の動きが明確に優勢・十分な距離・短い時間・
   入力欄や横スクロールできる所、[data-noswipe] からは始まらない。 */
const SWIPE_MIN=96, SWIPE_MAX=160, SWIPE_MS=450;
export function swipe(el, opts){
  let s=null;
  const blocked=t=>{
    for(let n=t; n&&n!==el&&n.nodeType===1; n=n.parentElement){
      // 文字を打つ欄・つまみを横に動かす欄からは始めない（時刻・日付の欄は横の動きを使わないので妨げない）
      if(n.matches('input:not([type="time"],[type="date"],[type="month"],[type="checkbox"],[type="radio"],[type="button"],[type="file"]),textarea,select,[contenteditable=""],[contenteditable="true"],[data-noswipe]')) return true;
      if(n.scrollWidth>n.clientWidth+1){ const o=getComputedStyle(n).overflowX; if(o==='auto'||o==='scroll') return true; }
    }
    return false;
  };
  el.addEventListener('touchstart',e=>{
    s=null;
    if(e.touches.length!==1||blocked(e.target)||(opts.canStart&&!opts.canStart(e))) return;
    s={x:e.touches[0].clientX, y:e.touches[0].clientY, t:performance.now()};
  },{passive:true});
  el.addEventListener('touchmove',e=>{ if(s&&e.touches.length!==1) s=null; },{passive:true});
  el.addEventListener('touchcancel',()=>{ s=null; },{passive:true});
  el.addEventListener('touchend',e=>{
    const st=s; s=null;
    if(!st) return;
    const t=e.changedTouches[0], dx=t.clientX-st.x, dy=t.clientY-st.y;
    const need=Math.max(SWIPE_MIN, Math.min(SWIPE_MAX, el.clientWidth*0.25));
    if(Math.abs(dx)<need||Math.abs(dx)<Math.abs(dy)*2||performance.now()-st.t>SWIPE_MS) return;
    if(opts.canStart&&!opts.canStart(e)) return;
    opts.onSwipe(dx<0?1:-1);
  },{passive:true});
}
