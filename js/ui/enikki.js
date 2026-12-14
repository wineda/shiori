/* 月の絵日記・下絵（履歴の中の 1 枚）。
   1 か月の記録を AI に渡して絵日記の画像を作ってもらい、その画像を月の頁として貼っておく（journal:enikki:YYYY-MM＝{img, ts}）。
   下絵は「この月をどう過ごしたいか」の絵（journal:shitae:YYYY-MM＝{img?, wish?, ts}）。月が過ぎたら 2 枚をならべて見比べる。
   見た目は css/screens.css の「月の絵日記・下絵」、枠は index.html（#enikkiSheet・履歴の右の欄 #histDetail・#enikkiFile）。
   データの読み書きは js/core/model.js（保存の形は変えない）。画像の縮小（canvas を使う）はここ（compressEnikkiImage。中身は改修前のまま）。

   ■ 入口（js/ui/history.js が呼ぶ）
     show(ym, 'sheet' | 'pane')   その月の頁を出す。'sheet'＝#enikkiSheet（スマホは下から、600px〜 は窓）／'pane'＝履歴の右の欄（1100px〜）。
     entryLabel(ym)               履歴の入口の行に出すひとこと（「この月の頁があります」など）。
     leavePane()                  右の欄が日の詳細に替わった（絵日記の表示をやめた）。
     変わったら bus 'enikki:changed' {ym}（取り込んだ・消した・戻した）。
   ■ 表示
     未来の月＝下絵だけ。今月・すんだ月＝下絵があるか今月ならセグメントで切り替え（ならべて見る｜絵日記｜下絵）。
     画像を押すと画面いっぱいに（kit.openViewer）。絵日記は、貼ってある月どうしを古い順に前後へめくれる
     （左右に払う・← →・‹ ›。空の月は飛ばす。下絵はその月の 1 枚だけ）。
   ■ 守り
     - 取り込み先の月と種類は「画像を取り込む／差し替える」を押した時点で決める（ファイルを選んでいる間に月を送っても、押したときの月へ入る）。
     - 消す＝kit.undoable（消した値をそのまま戻せる）。
     - 下絵の願いの書きかけは月ごとに kit.draft（'wish:<年月>'）。共有・取り込みで保存されたら消える。
     - 同期の受信（'data:changed'）：出している頁を描き直す。願いを書いている途中は描き直さない。
   ■ AI へ渡す：shareText（js/ui/share.js）。文面は js/core/ai.js の enikkiRequest / shitaeRequest（変えない）。 */
import * as kit from './kit.js';
import {shareText, canShare} from './share.js';
import {fmtKey, jpMD, todayKey} from '../core/dates.js';
import {digestArr, enikkiRequest, shitaeRequest} from '../core/ai.js';
import {LETTERS, settings, gatherRange, getEnikki, getShitae, listEnikkiMonths, deleteEnikki, deleteShitae, keepShitaeWish,
  saveEnikkiImage, snapshotMonthImage, restoreMonthImage} from '../core/model.js';

const {html, toast, bus}=kit;
const $=id=>document.getElementById(id);
const MONTHS=['一','二','三','四','五','六','七','八','九','十','十一','十二'];
const KIND={enikki:'絵日記', shitae:'下絵'};

let cur=null;        // 出している頁：{ym, where:'sheet'|'pane'}
let tab='auto';      // 'duo' | 'enikki' | 'shitae'（'auto'＝中身に合わせる）
let pending=null;    // ファイルを選んでいる取り込み：{ym, kind}（押した時点で決める）
let seq=0;

const where=w=>w==='pane'
  ? {title:$('histDate'), sub:$('histSub'), actions:$('histActions'), body:$('histBody')}
  : {title:$('enikkiTitle'), sub:$('enikkiMeta'), actions:null, body:$('enikkiBody')};
const lettersTo=ym=>LETTERS.filter(l=>l.to&&l.to.startsWith(ym)&&l.text);
const stamp=v=>jpMD(fmtKey(new Date((v&&v.ts)||Date.now())));

/* ============ 入口の行のひとこと ============ */
export async function entryLabel(ym){
  const [e,s]=await Promise.all([getEnikki(ym), getShitae(ym)]);
  const hasE=!!(e&&e.img), hasS=!!(s&&s.img);
  const m=Number(ym.slice(5))+'月';
  if(ym>todayKey.slice(0,7)) return hasS?'下絵があります':m+'（未来）— 下絵はまだ白紙です';
  return hasE&&hasS?'下絵と絵日記があります':hasE?'この月の頁があります':hasS?'下絵があります・絵日記はまだ':m+'はまだ白紙です';
}

/* ============ 頁 ============ */
const imgButton=(kind)=>html`<button type="button" class="ek-img" data-action="ek-view" data-kind="${kind}" aria-label="この月の${KIND[kind]}を大きく見る"><img alt="この月の${KIND[kind]}" data-img="${kind}"></button>`;
const footActions=(kind)=>html`
  <button class="btn btn--quiet btn--sm" type="button" data-action="ek-import" data-kind="${kind}">差し替える</button>
  <button class="btn btn--quiet btn--sm" type="button" data-action="ek-del" data-kind="${kind}">消す</button>`;
function enikkiPage(e){
  return html`${imgButton('enikki')}
    <div class="ek-foot"><p class="ek-meta">${stamp(e)}に取り込み</p><span class="ek-gap"></span>${footActions('enikki')}</div>`;
}
function shitaePage(s){
  return html`${imgButton('shitae')}
    ${s.wish?html`<p class="ek-wish"><span class="ek-wish-label">願い</span>${s.wish}</p>`:''}
    <div class="ek-foot"><p class="ek-meta">${stamp(s)}にえがいた</p><span class="ek-gap"></span>${footActions('shitae')}</div>`;
}
function enikkiEmpty(m){
  return html`<div class="card card--dashed ek-empty">
    <h3 class="empty-title">${MONTHS[m-1]}月の絵日記は、まだ白紙です</h3>
    <p class="ek-note">この月の記録から絵日記の画像を作って、ここに貼れます。</p>
    <ol class="ek-flow"><li>この月を AI へ</li><li>画像を作って保存</li><li>取り込む</li></ol>
    <div class="ek-actions">
      <button class="btn btn--primary btn--block" id="ekShare" type="button" data-action="ek-share"><svg class="ico" aria-hidden="true"><use href="#i-share"/></svg>この月をAIへ${canShare()?'（共有）':''}</button>
      <button class="btn btn--secondary btn--block" id="ekImport" type="button" data-action="ek-import" data-kind="enikki"><svg class="ico" aria-hidden="true"><use href="#i-image"/></svg>画像を取り込む</button>
    </div>
    <p class="field-hint">画像が作れる AI（ChatGPT など）に共有し、できた絵日記の画像を保存してから「画像を取り込む」で選んでください。取り込んだ画像は自動で軽く圧縮され、同期・バックアップにも含まれます。お願い文は設定の「AIへのお願い」で調整できます。</p>
  </div>`;
}
function shitaeEmpty(ym, m){
  const letters=lettersTo(ym);
  return html`<div class="card card--dashed ek-empty">
    <h3 class="empty-title">${MONTHS[m-1]}月の下絵は、まだ白紙です</h3>
    <p class="ek-note">この月をどう過ごしたいか、絵にして貼っておけます。月が過ぎたら、絵日記とならべて見比べられます。</p>
    ${letters.length?html`<div class="ek-mat">
      <p class="ek-mat-label">いっしょに AI へ渡す、この月あての文</p>
      <ul>${letters.map(l=>html`<li><span class="ek-mat-to">${jpMD(l.to)}へ${l.kokoromi?'（こころみ）':''}</span>${l.text}</li>`)}</ul>
    </div>`:''}
    <label class="field-label" for="ekWish">この月への願い</label>
    <textarea class="field ek-wish-input" id="ekWish" placeholder="ひとことでいい。この月をどう過ごしたい?"></textarea>
    <div class="ek-actions">
      <button class="btn btn--primary btn--block" id="skShare" type="button" data-action="sk-share"><svg class="ico" aria-hidden="true"><use href="#i-share"/></svg>この願いをAIへ${canShare()?'（共有）':''}</button>
      <button class="btn btn--secondary btn--block" id="skImport" type="button" data-action="ek-import" data-kind="shitae"><svg class="ico" aria-hidden="true"><use href="#i-image"/></svg>画像を取り込む</button>
    </div>
    <p class="field-hint">画像が作れる AI に共有し、できた下絵の画像を保存してから「画像を取り込む」で選んでください。願いのひとことは画像といっしょに保存されます。</p>
  </div>`;
}
// すんだ月の答え合わせ：えがいた下絵と、すごした月をならべる
function duoPage(s){
  return html`<div class="ek-duo">
    <figure><figcaption class="section-label" data-rule>えがいていた下絵</figcaption>${imgButton('shitae')}</figure>
    <figure><figcaption class="section-label" data-rule>すごした月の絵日記</figcaption>${imgButton('enikki')}</figure>
  </div>
  ${s.wish?html`<p class="ek-wish"><span class="ek-wish-label">下絵の願い</span>${s.wish}</p>`:''}`;
}

/* 頁を描く。opts.passive＝同期の受信などの描き直し（願いを書いている途中なら何もしない） */
async function render(opts){
  if(!cur) return;
  const my=++seq, {ym}=cur, t=where(cur.where);
  if(opts&&opts.passive&&t.body.contains(document.activeElement)&&kit.isTextField(document.activeElement)) return;
  const [y,m]=ym.split('-').map(Number);
  const [e,s]=await Promise.all([getEnikki(ym), getShitae(ym)]);
  if(my!==seq||!cur||cur.ym!==ym) return;
  const hasE=!!(e&&e.img), hasS=!!(s&&s.img), curYM=todayKey.slice(0,7), future=ym>curYM;
  const showTabs=!future&&(hasS||ym===curYM);
  let now=tab;
  if(future) now='shitae';
  else if(!showTabs) now='enikki';
  else if(now==='auto'||(now==='duo'&&!(hasS&&hasE))) now=(hasS&&hasE)?'duo':(hasS?'shitae':'enikki');
  // 押していたボタンと同じ役目のものへ、描き直しのあとでフォーカスを戻す
  const a=document.activeElement, hold=(a&&t.body.contains(a))?{action:a.dataset.action, kind:a.dataset.kind, tab:a.dataset.tab}:null;
  t.title.textContent=MONTHS[m-1]+'月'+(future?'の下絵':showTabs?'':'の絵日記');
  t.sub.textContent=`${y}.${m}.1 – ${m}.${new Date(y,m,0).getDate()}`;
  if(t.actions) t.actions.innerHTML='';
  const defs=[];
  if(showTabs){
    if(hasS&&hasE) defs.push(['duo','ならべて見る']);
    defs.push(['enikki', hasS&&hasE?'絵日記だけ':'絵日記'], ['shitae', hasS&&hasE?'下絵だけ':'下絵']);
  }
  t.body.innerHTML=html`<div class="ek" data-ym="${ym}" data-tab="${now}">
    ${defs.length?html`<div class="segmented segmented--fit ek-tabs" role="group" aria-label="見るもの">${defs.map(d=>html`<button type="button" data-action="ek-tab" data-tab="${d[0]}" aria-pressed="${d[0]===now?'true':'false'}">${d[1]}</button>`)}</div>`:''}
    ${now==='duo'?duoPage(s):now==='shitae'?(hasS?shitaePage(s):shitaeEmpty(ym,m)):(hasE?enikkiPage(e):enikkiEmpty(m))}
  </div>`;
  // 画像は属性ではなくプロパティで入れる（大きな data URL を HTML として解釈させない）
  t.body.querySelectorAll('img[data-img]').forEach(img=>{ const v=img.dataset.img==='shitae'?s:e; if(v&&v.img) img.src=v.img; });
  // 願いの書きかけは月ごとに控える（共有・取り込みで保存されたら消す）
  const w=t.body.querySelector('#ekWish');
  if(w){
    const base=(s&&s.wish)||'', dv=kit.draft.get('wish:'+ym);
    w.value=dv!==null?dv:base;
    kit.draft.bind(w, 'wish:'+ym, {base:()=>base});
    kit.autoGrow(w);
  }
  if(!(opts&&opts.keepScroll)) t.body.scrollTop=0;
  if(hold&&kit.focusLost()){
    const q=hold.tab?`[data-action="ek-tab"][data-tab="${hold.tab}"]`:`[data-action="${hold.action}"]`+(hold.kind?`[data-kind="${hold.kind}"]`:'');
    const f=t.body.querySelector(q)||t.body.querySelector('[data-action="ek-tab"][aria-pressed="true"]')||t.body.querySelector('button:not(:disabled)')||t.title;
    try{ f.focus({preventScroll:true}); }catch(err){}
  }
}
export async function show(ym, w, opts){
  if(!cur||cur.ym!==ym) tab='auto';   // 月が変わったら、見るものは中身に合わせ直す
  cur={ym, where:w==='pane'?'pane':'sheet'};
  await render();
  if(cur&&cur.where==='sheet') kit.openSheet('enikkiSheet', {opener:opts&&opts.opener, onClose:()=>{ if(cur&&cur.where==='sheet') cur=null; }});
}
export function leavePane(){ if(cur&&cur.where==='pane') cur=null; }

/* ============ 画像の縮小（DOM を使うので core ではなくここ） ============ */
// 取り込み画像の圧縮：長辺1600pxに縮小 → 品質→大きさの順で下げ、
// Firestoreの1ドキュメント1MB上限に収まるサイズ（約700KB）まで落とす
async function compressEnikkiImage(file){
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=url; });
    const draw=(sc)=>{
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(img.width*sc));
      c.height=Math.max(1,Math.round(img.height*sc));
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      return c;
    };
    let scale=Math.min(1, 1600/Math.max(img.width,img.height));
    let q=0.85;
    let canvas=draw(scale);
    let data=canvas.toDataURL('image/jpeg',q);
    while(data.length>700000 && q>0.55){ q-=0.1; data=canvas.toDataURL('image/jpeg',q); }
    while(data.length>700000 && canvas.width>500){ scale*=0.8; canvas=draw(scale); data=canvas.toDataURL('image/jpeg',Math.max(q,0.6)); }
    return data;
  } finally { URL.revokeObjectURL(url); }
}

/* ============ 操作 ============ */
// 1 か月の記録＋お願い文を AI アプリへ
async function shareEnikki(ym){
  const [y,m]=ym.split('-').map(Number);
  const arr=await gatherRange(`${ym}-01`, fmtKey(new Date(y,m,0)));
  const dn=digestArr(arr, LETTERS);
  if(!dn.trim()){ toast('この月に記録がありません'); return; }
  await shareText(enikkiRequest(settings, ym, dn));
}
// 下絵：願いのひとこと＋その月あての文を AI へ。願いは控えておき、画像の取り込みのときに一緒に保存する
async function shareShitae(ym){
  const w=$('ekWish'), wish=w?w.value.trim():'';
  const letters=lettersTo(ym);
  if(!wish&&!letters.length){ toast('願いをひとこと書いてください'); if(w) w.focus(); return; }
  await keepShitaeWish(ym, wish);
  kit.draft.clear('wish:'+ym);
  bus.emit('enikki:changed',{ym});
  await shareText(shitaeRequest(settings, ym, wish, letters));
}
// 取り込む月と種類は、ここ（押した時点）で決める
function pickFile(kind){
  if(!cur) return;
  pending={ym:cur.ym, kind:kind==='shitae'?'shitae':'enikki'};
  $('enikkiFile').click();
}
async function importFile(file){
  const job=pending; pending=null;
  if(!job||!file) return;
  const {ym, kind}=job;
  let img;
  try{
    toast('取り込んでいます…');
    img=await compressEnikkiImage(file);
  }catch(e){ console.warn('[fumi] enikki import failed:',e); toast('画像を読み込めませんでした'); return; }
  // 保存の失敗は kit.saving が知らせる（読み込めなかった、とは言わない）
  try{ await kit.saving(async()=>{
    if(kind==='shitae'){
      // 願い：その月の頁がまだ出ていれば欄の値、そうでなければ控え（どちらも無ければ、保存済みの願いが残る）
      const w=(cur&&cur.ym===ym)?where(cur.where).body.querySelector('#ekWish'):null;
      const wish=w?w.value.trim():(kit.draft.get('wish:'+ym)||'').trim();
      await saveEnikkiImage(ym, 'shitae', img, wish);
      kit.draft.clear('wish:'+ym);
      toast('下絵を貼りました');
    } else {
      await saveEnikkiImage(ym, 'enikki', img);
      toast('絵日記を貼りました');
    }
  }, '画像を保存できませんでした'); }catch(e){ console.warn('[fumi] enikki save failed:',e); return; }
  await changed(ym);
}
async function changed(ym){
  if(cur&&cur.ym===ym) await render({keepScroll:true});
  await bus.emit('enikki:changed',{ym});
}
async function remove(kind){
  if(!cur) return;
  const ym=cur.ym;
  const snap=await snapshotMonthImage(kind, ym);
  if(!snap) return;
  await kit.undoable(()=>kind==='shitae'?deleteShitae(ym):deleteEnikki(ym), ()=>restoreMonthImage(kind, ym, snap),
    KIND[kind]+'を消しました', {after:()=>changed(ym)});
}
const ymLabel=ym=>{ const [y,m]=ym.split('-').map(Number); return `${y}年${m}月`; };
async function view(kind){
  if(!cur) return;
  const ym=cur.ym;
  if(kind==='shitae'){
    const v=await getShitae(ym);
    if(v&&v.img) kit.openViewer(v.img, 'この月の下絵');
    return;
  }
  // 絵日記：貼ってある月どうしをめくれるように
  const [v, months]=await Promise.all([getEnikki(ym), listEnikkiMonths()]);
  if(!(v&&v.img)) return;
  const index=months.indexOf(ym);
  if(index<0){ kit.openViewer(v.img, 'この月の絵日記'); return; }
  const caption=i=>`${ymLabel(months[i])} · ${i+1} / ${months.length}`;
  kit.openViewer(v.img, 'この月の絵日記', {caption:caption(index), pager:{count:months.length, index,
    load:async i=>{ const e=await getEnikki(months[i]); return {src:e&&e.img, alt:ymLabel(months[i])+'の絵日記', caption:caption(i)}; }}});
}

/* ============ 取り付け ============ */
export function mount(){
  const handlers={
    'ek-tab':el=>{ tab=el.dataset.tab; return render(); },
    'ek-view':el=>view(el.dataset.kind),
    'ek-import':el=>pickFile(el.dataset.kind),
    'ek-del':el=>remove(el.dataset.kind==='shitae'?'shitae':'enikki'),
    'ek-share':()=>cur&&shareEnikki(cur.ym),
    'sk-share':()=>cur&&shareShitae(cur.ym)
  };
  kit.actions($('enikkiSheet'), handlers);
  kit.actions($('histDetail'), handlers);
  const file=$('enikkiFile');
  file.addEventListener('change', ()=>{ const f=file.files[0]; file.value=''; return kit.safely('enikki import', ()=>importFile(f)); });
  // ファイルを選ばずに閉じたら、取り込みの予約は捨てる
  file.addEventListener('cancel', ()=>{ pending=null; });
  bus.on('data:changed', ()=>render({passive:true, keepScroll:true}));
  bus.on('today:changed', ()=>render({passive:true, keepScroll:true}));
}

/* 検証・デバッグ用 */
export function getState(){ return {enikkiTarget:cur?{...cur}:null, enikkiMode:!!(cur&&cur.where==='pane'), enikkiTab:tab, enikkiImportKind:pending?pending.kind:null}; }
