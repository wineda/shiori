/* AI 共有シート（#importSheet）。振り返りの下書き・うつろいの読み解きで共通。絵日記・下絵は shareText だけを使う。
   AI は自動では保存しない：お願いを AI アプリへ渡し、返ってきた文章を自分で貼り、確かめてから反映する。
   マークアップは index.html（手順 1・2 は本文、手順 3 の主ボタンはいつも見える下端）。見た目は css/screens.css の「AI 共有シート」。

   ■ 入口（どの画面からも同じ形で呼ぶ）
     openBridge({title, sub, prompt, contextText, confirmLabel, placeholder, draftKey, onResult})
       prompt        AI へのお願い（シートの中で書き換えられる。書き換えは渡す文面にだけ効き、設定は変えない）
       contextText   いっしょに送る記録（読むだけ）。渡す文面は「お願い＋空行＋記録」。この並びは変えないこと（tools/golden/ops-ai.json）。
       draftKey      貼り付け欄の控えの名前（kit.draft）。閉じても残り、同じ名前で開き直すと戻る。反映したら消える。
       onResult(text) 「反映」を押したときに 1 度だけ呼ぶ。保存先は呼び出し側が、シートを開く時点で決めて閉じ込めておくこと
                      （開いている間に期間・角度・日付が変わっても、開いたときの行き先へ入る）。
     shareText(text)  文面を共有（保険でクリップボードにも）。共有できない環境ではコピーして知らせる。
                      コピーもできなかったときは「コピーできませんでした」と、文面を選んでコピーできる窓を出す（成功と言わない）。
     canShare()       共有（navigator.share）が使えるか。使えない環境では、ボタン名に「（共有）」を付けない。
     渡し方は 1 つの道具（handOver）にまとめてある：クリップボードへ写し → 共有があれば共有。結果は
       'shared'（共有した）｜'copied'（共有は無いか失敗したが、写せた）｜'cancelled'（共有をやめた）｜'failed'（どちらもできない）。
   ■ 動き
     - 共有できない環境では「AIアプリに共有」を出さない（コピーが 2 つ並ばない）。
     - 渡したら手順 1 に済みの印を付け、手順 2（貼り付け欄）を見える位置へ送る。貼ると手順 2 にも印が付き、手順 3 が押せる。
     - Ctrl / ⌘ + Enter で反映（data-primary）。 */
import * as kit from './kit.js';

const {toast}=kit;
const $=id=>document.getElementById(id);

let cur=null;          // 開いているお願い：{ctx, draftKey, onResult}
let wired=false;
let growPrompt=()=>{}, growPaste=()=>{};

export const canShare=()=>typeof navigator.share==='function';
// 渡す：クリップボードへ写し（共有先が文を落としても貼れるように）、共有があれば共有する
async function handOver(text, share){
  let copied=false;
  try{ await navigator.clipboard.writeText(text); copied=true; }catch(e){}
  if(share&&canShare()){
    try{ await navigator.share({text}); return 'shared'; }
    catch(e){ if(e&&e.name==='AbortError') return 'cancelled'; }
  }
  return copied?'copied':'failed';
}
// コピーもできなかったとき：文面を選んでコピーできる窓
function showCopyFallback(text){
  return kit.confirmDialog({title:'コピーできませんでした', body:'下の文を長押し（または選んで）コピーし、AIアプリに貼り付けてください。',
    copyText:text, copyLabel:'AIへのお願い文', actions:[], cancelLabel:'とじる'});
}
// 絵日記・下絵のお願い文を AI アプリへ
export async function shareText(text){
  const r=await handOver(text, true);
  if(r==='copied') toast('お願い文をコピーしました。AIアプリに貼り付けてください');
  else if(r==='failed'){ toast('コピーできませんでした'); await showCopyFallback(text); }
  return r;
}

// AI へ渡す文面：お願い＋（あれば）空行＋記録
function payload(){
  const ctx=cur?cur.ctx:'';
  return $('bridgePrompt').value + (ctx?('\n\n'+ctx):'');
}
function setStepDone(n, on){ $('bStep'+n).classList.toggle('is-done', !!on); }
function update(){
  const has=!!$('bPaste').value.trim();
  $('bConfirm').disabled=!has;
  setStepDone(2, has);
}
// 手順 2 を、本文の器の中だけで見える位置へ（祖先は動かさない）
function showStep2(){
  const body=$('importBody'), step=$('bStep2');
  const top=step.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 12;
  body.scrollTo({top:Math.max(0,top), behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
function handed(){ setStepDone(1, true); showStep2(); }

function wire(){
  if(wired) return; wired=true;
  const sheet=$('importSheet'), paste=$('bPaste');
  // 貼り付けた文は、反映するまで控えておく（シートを閉じても消えない）
  kit.draft.bind(paste, ()=>cur&&cur.draftKey);
  paste.addEventListener('input', update);
  growPrompt=kit.autoGrow($('bridgePrompt'), {max:200});
  growPaste=kit.autoGrow(paste, {max:280});
  kit.actions(sheet, {
    'b-share':async()=>{
      const r=await handOver(payload(), true);
      if(r==='shared') handed();
      else if(r==='copied'){ toast('まとめてコピーしました'); handed(); }
      else if(r==='failed') toast('コピーできませんでした。お願いの欄を選んでコピーしてください');
    },
    'b-copy':async()=>{
      const r=await handOver(payload(), false);
      if(r==='copied'){ toast('まとめてコピーしました'); handed(); }
      else toast('コピーできませんでした。お願いの欄を選んでコピーしてください');
    },
    'b-paste':async()=>{
      const ok=await kit.pasteInto(paste);
      if(ok){ growPaste(); showStep2(); }
      else { toast('貼り付けられませんでした。欄を長押しして貼り付けてください'); paste.focus(); }
    },
    'b-confirm':()=>{
      const t=paste.value.trim();
      if(!t||!cur) return;
      const c=cur; cur=null;
      kit.closeSheet();
      // 貼った文の控えは、反映が済んでから消す（保存に失敗したら残る＝開き直すと戻る）
      Promise.resolve().then(()=>c.onResult&&c.onResult(t))
        .then(()=>{ if(c.draftKey) kit.draft.clear(c.draftKey); }, e=>console.warn('[fumi] bridge result:',e));
    }
  });
}

export function openBridge(opts){
  opts=opts||{};
  wire();
  const sheet=$('importSheet'), paste=$('bPaste');
  delete sheet.dataset.ready;
  cur={ctx:opts.contextText||'', draftKey:opts.draftKey||null, onResult:opts.onResult||null};
  $('impTitle').textContent=opts.title||'AIに送る';
  $('impSub').textContent=opts.sub||'AIアプリに送って、結果を貼り付け';
  $('bridgePrompt').value=opts.prompt||'';
  const wrap=$('bContextWrap');
  wrap.hidden=!cur.ctx; wrap.open=false;
  $('bContext').textContent=cur.ctx;
  $('bShare').hidden=!canShare();
  $('bPasteBtn').hidden=!kit.canReadClipboard();
  paste.placeholder=opts.placeholder||'ここにAIの文章を貼り付け';
  const kept=cur.draftKey?kit.draft.get(cur.draftKey):null;
  paste.value=kept===null?'':kept;
  $('bConfirm').textContent=opts.confirmLabel||'反映する';
  setStepDone(1, false);
  update();
  kit.openSheet(sheet);
  growPrompt(); growPaste();
  // 貼りかけがあれば、つづき（手順 2）から
  if(kept!==null){ setStepDone(1, true); showStep2(); } else $('importBody').scrollTop=0;
  sheet.dataset.ready='1';   // 今回の中身で開いた印（検証の道具が待つ）
}

export function mount(){ wire(); }
