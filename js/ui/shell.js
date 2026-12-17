/* シェル：画面の枠の動き（ナビ・ヘッダー・選択日・「きょう」・キー操作・ビューポート・見た目の切替・表示言語）。
   見た目は css/shell.css、マークアップは index.html。画面の中身は持たない（画面へは kit.bus で知らせる）。

   ■ 状態（kit のストア。ここが唯一の持ち主）
     getScreen()   表示中の画面：'murmur' | 'reflect' | 'history' | 'utsuroi' | 'fubako'
     getDay()      選択日 'YYYY-MM-DD'（呟き・振り返りで共有。ヘッダーの日付ナビに常に出る）
     「きょう」は core/dates.js の todayKey。起動時に固定せず checkToday() で数え直す。
   ■ 操作
     switchScreen(name)            画面を切り替える（→ 'screen:changed'）。同じ画面なら先頭へスクロール。
     setDay(ds, {dir, force})      選択日を変える（未来は「きょう」に丸める → 'day:changed'）。dir は めくる向き（+1 次／-1 前）。
     shiftDay(n) / gotoToday()
     checkToday({force})           日付をまたいでいたら「きょう」を更新（→ 'today:changed'、つづけて 'day:changed'）。
                                   「きょう」を見ていたら新しい「きょう」へ追従する。書きかけ（guards.isEditing）が
                                   あるときは追従せず、トーストで知らせる。保存の直前にも呼ぶこと（押した瞬間の日付で判定）。
     openSettings(section)         設定シートを開く（section があれば、そのまとまりまで送る。雲のボタンは 'keep'）。
     settled()                     進行中の切り替え（描き直し・View Transition の更新）が済むと解決する Promise。
     resumeToday()                 書きかけのために追従しなかったあと、書きかけが片づいたら画面側が呼ぶ（まだその日を映していて、
                                   誰も書きかけを持っていなければ、新しい「きょう」へ追従する）。
     setGuards({canFlipDay, canSwipeDay, isEditing})   画面側が「いま日をめくってよいか」「指で払ってめくってよいか」「書きかけがあるか」を答える関数を預ける。
                                   画面ごとに呼んでよい（足される）：めくれるのは全画面がよいと答えたとき、書きかけは 1 画面でもあると答えたとき。
                                   canSwipeDay は払いだけに効く（書きかけの文がある・呟きを選んでいる間は、うっかりの払いで日を変えない。← → と ‹ › は効く）。
     setSyncBadge(state, title, show)     ヘッダーの雲（同期）。show が true のときだけ見せる。
     singleKeys() / setSingleKeys(on)     一文字のキー操作（N・/）を使うか（端末の中だけの好み：localStorage の fumi:singleKeys。既定は使う）。
                                   切ると N・/ は効かず、レールの手引きからも消える（音声入力などで思わず画面が移らないように）。
     setPaneHint(on)                      ← → の手引きを、その画面で一時的に効かないときに外す（履歴の右の欄が絵日記のあいだ）。
   ■ 知らせ（kit.bus）
     'screen:changed' {screen, prev}      画面が切り替わった（受け手は自分の画面なら描く。Promise を返せば待つ）
     'day:changed'    {day, prev, dir, passive}   選択日が変わった／描き直しが要る（passive＝日は同じ）
     'today:changed'  {today, prev, follow}       「きょう」が変わった（'day:changed' の前に届く）
     'search:open'                        ヘッダーの虫めがね・「/」キー（ことばで探す＝js/ui/search.js。文箱では文箱の検索欄）
     'key:arrow' {dir}                    日付ナビの無い画面での ← →
     'key:escape'                         Esc（シートが開いていないとき。検索を閉じる・選択を解く）
   ■ フォーカス
     日付ナビで押したボタンが、押した結果で無効（›＝きょうに着いた）・非表示（きょうへ）になったら、日付のボタンへ移す（body に落とさない）。
   ■ マークアップの約束
     ナビ：<button class="nav-item" data-action="nav" data-screen="…">。選択中は aria-current="page"。
     画面：<section class="screen" id="screen-…">。日付ナビを使う画面は .screen--day。
     主ボタン：data-primary を付けると Ctrl/⌘+Enter で押される（入力欄から近い順に探す。
               シート・確認ダイアログが開いている間は、その dialog の中だけを探す）。 */
import * as kit from './kit.js';
import {fmtKey, todayKey, refreshToday, jpDateShort, agoLabel} from '../core/dates.js';
import {t, has, lang, setLang} from '../core/i18n.js';

const {bus}=kit;
const SCREENS=['murmur','reflect','history','utsuroi','fubako'];
const TITLES={murmur:t('呟き'),reflect:t('振り返り'),history:t('履歴'),utsuroi:t('うつろい'),fubako:t('文箱')};
const DAY_SCREENS=new Set(['murmur','reflect']);
const SEARCH_SCREENS=new Set(['murmur','history']);
/* レールの下に出すキー操作の手引き。その画面で実際に効くものだけを書く（[キー, 効きめ, 出す条件のクラス]）。
   ← →：呟き・振り返り＝日をめくる／履歴＝右の欄の日を前後へ（2 分割の幅のときだけ）。
   /：呟き・振り返り・履歴・うつろい＝ことばで探す（横断検索のシート。js/ui/search.js）／文箱＝文箱の検索欄。N：どの画面からでも呟きの入力欄へ。
   履歴のカレンダーの中では、矢印キーは日の移動（js/ui/history.js。手引きには書かない＝フォーカスが中にあるときだけ効くので）。 */
const K_DAY=[['←','→'],t('日をめくる'),'nav-key--arrows'], K_NEW=[['N'],t('呟く'),'nav-key--single'], K_FIND=[['/'],t('探す'),'nav-key--single'];
const KEY_HINTS={
  murmur:[K_DAY, K_NEW, K_FIND],
  reflect:[K_DAY, K_NEW, K_FIND],
  history:[[['←','→'],t('前後の日'),'nav-key--wide nav-key--arrows'], K_NEW, K_FIND],
  utsuroi:[K_NEW, K_FIND],
  fubako:[K_NEW, [['/'],t('文箱を探す'),'nav-key--single']]
};
const SINGLE_KEY='fumi:singleKeys';
export function singleKeys(){ try{ return localStorage.getItem(SINGLE_KEY)!=='0'; }catch(e){ return true; } }
export function setSingleKeys(on){
  try{ if(on) localStorage.removeItem(SINGLE_KEY); else localStorage.setItem(SINGLE_KEY,'0'); }catch(e){}
  applySingleKeys();
}
function applySingleKeys(){ const a=$('app'); if(a) a.classList.toggle('no-single-keys', !singleKeys()); }
export function setPaneHint(off){ const a=$('app'); if(a) a.classList.toggle('arrows-off', !!off); }
const $=id=>document.getElementById(id);

const app=kit.createStore({screen:'murmur', day:todayKey});
export const getScreen=()=>app.get('screen');
export const getDay=()=>app.get('day');

// 画面ごとに預かる（呼ぶたびに足される）。日をめくってよいのは全員がよいと言ったとき、書きかけは誰か 1 人でもあると言ったとき。
const guardSets=[];
const guards={
  canFlipDay:()=>guardSets.every(g=>!g.canFlipDay||g.canFlipDay()),
  canSwipeDay:()=>guards.canFlipDay()&&guardSets.every(g=>!g.canSwipeDay||g.canSwipeDay()),
  isEditing:()=>guardSets.some(g=>!!g.isEditing&&g.isEditing())
};
export function setGuards(g){ if(g) guardSets.push(g); }

/* 切り替えは 1 つずつ順に（描き直しが重ならないように） */
let queue=Promise.resolve();
const enqueue=fn=>{ const p=queue.then(fn); queue=p.catch(e=>console.warn('[fumi] shell:',e)); return p; };
export function settled(){ return queue; }

/* ============ 画面の切り替え ============ */
function renderChrome(){
  const name=app.get('screen'), isDay=DAY_SCREENS.has(name);
  document.querySelectorAll('.nav-item[data-screen]').forEach(b=>{
    if(b.dataset.screen===name) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current');
  });
  const title=$('screenTitle');
  title.textContent=TITLES[name];
  title.classList.toggle('visually-hidden', isDay);   // 見出しは読み上げ用に残す
  $('dayNav').hidden=!isDay;
  $('murmurSearchBtn').hidden=!SEARCH_SCREENS.has(name);
  $('app').dataset.screen=name;
  if(name!=='history') setPaneHint(false);
  const foot=$('navFoot');
  if(foot) foot.innerHTML=kit.html`${(KEY_HINTS[name]||[]).map(([keys,label,cls])=>kit.html`<span class="nav-key ${cls||''}">${keys.map(k=>kit.html`<kbd>${k}</kbd>`)}${label}</span>`)}`;
  renderDayNav();
  updateScrolled();
}
export function switchScreen(name){
  if(!SCREENS.includes(name)) return Promise.resolve();
  return enqueue(async()=>{
    const prev=app.get('screen');
    if(prev===name){
      const s=$('screen-'+name);
      if(s) s.scrollTo({top:0, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
      return;
    }
    await kit.transition(async()=>{
      app.set({screen:name});
      document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active', s.id==='screen-'+name));
      renderChrome();
      await bus.emit('screen:changed',{screen:name, prev});
      const s=$('screen-'+name); if(s) s.scrollTop=0;
      updateScrolled();
    }, 'tab');
  });
}

/* ============ 選択日 ============ */
function parseKey(ds){ const [y,m,d]=ds.split('-').map(Number); return new Date(y,m-1,d); }
function renderDayNav(){
  const day=app.get('day'), isToday=day===todayKey;
  $('dayDate').textContent=jpDateShort(day);
  const rel=isToday?t('きょう'):agoLabel(day);
  $('dayRel').textContent=rel;
  $('dayLabel').setAttribute('aria-label',t('日付をえらぶ（いま {date}・{rel}）',{date:jpDateShort(day), rel}));
  $('dayNav').classList.toggle('is-past', !isToday);
  // 押したボタンが、この結果で無効・非表示になるなら、フォーカスは日付のボタンへ（body に落とさない）
  const a=document.activeElement, lost=isToday&&(a===$('dayNext')||a===$('dayToday'));
  $('dayNext').disabled=isToday;
  $('dayToday').hidden=isToday;
  if(lost) try{ $('dayLabel').focus({preventScroll:true}); }catch(e){}
  const pk=$('dayPicker'); pk.max=todayKey; pk.value=day;
  $('app').classList.toggle('is-past', !isToday && DAY_SCREENS.has(app.get('screen')));
}
function replayFade(dir){
  document.querySelectorAll('.day-body').forEach(el=>{
    el.classList.remove('fade','fade-next','fade-prev');
    void el.offsetWidth;   // クラスを付け直して最初から再生する
    el.classList.add(dir>0?'fade-next':dir<0?'fade-prev':'fade');
  });
}
export function setDay(ds, opts){
  opts=opts||{};
  return enqueue(async()=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(ds||'')) return;
    if(ds>todayKey) ds=todayKey;
    const prev=app.get('day');
    if(ds===prev&&!opts.force) return;
    if(ds!==prev) stayed=null;   // 自分で日を移った
    const dir=opts.dir!==undefined?opts.dir:(ds>prev?1:ds<prev?-1:0);
    const update=async()=>{
      app.set({day:ds});
      renderDayNav();
      await bus.emit('day:changed',{day:ds, prev, dir, passive:ds===prev});
    };
    if(ds===prev){ await update(); return; }
    const usedVT=await kit.transition(update, dir>0?'day-next':'day-prev');
    if(!usedVT) replayFade(dir);
  });
}
export function shiftDay(n){
  const dt=parseKey(app.get('day')); dt.setDate(dt.getDate()+n);
  return setDay(fmtKey(dt), {dir:n});
}
export function gotoToday(){ return setDay(todayKey); }

/* ============ 「きょう」の数え直し ============ */
let stayed=null;   // 書きかけのために追従しなかった日（またぐ前の「きょう」）。その日を映している間だけ覚えておく
export function checkToday(opts){
  opts=opts||{};
  if(fmtKey(new Date())===todayKey) return queue;
  return enqueue(async()=>{
    const prev=todayKey, now=fmtKey(new Date());
    if(now===prev) return;
    refreshToday();
    const onToday=app.get('day')===prev;
    const follow=onToday&&(opts.force||!guards.isEditing());
    stayed=(onToday&&!follow)?prev:(stayed&&app.get('day')===stayed?stayed:null);
    await bus.emit('today:changed',{today:now, prev, follow});
    if(follow){
      app.set({day:now});
      renderDayNav();
      await bus.emit('day:changed',{day:now, prev, dir:1, passive:false});
      replayFade(1);
    } else {
      renderDayNav();
      await bus.emit('day:changed',{day:app.get('day'), prev:app.get('day'), dir:0, passive:true});
      if(onToday) kit.toast(t('日付が変わりました'),{action:{label:t('きょうへ'), noUndoKey:true, run:()=>gotoToday()}});
    }
  });
}

/* 書きかけのために「きょう」へ追従しなかったあと、その書きかけが片づいたら（保存した・やめた）画面側が呼ぶ。
   またぐ前のきょうを映したままで、もう誰も書きかけを持っていなければ、新しい「きょう」へ追従する
   （'today:changed' {follow:true, resumed:true} → 'day:changed'）。それ以外は何もしない。 */
export function resumeToday(){
  if(!stayed) return queue;
  return enqueue(async()=>{
    const prev=stayed;
    if(!prev||app.get('day')!==prev){ stayed=null; return; }
    if(guards.isEditing()) return;
    stayed=null;
    const tEl=document.getElementById('toast');
    if(tEl&&tEl.dataset.msg===t('日付が変わりました')) kit.dismissToast();   // 「きょうへ」の知らせは役目を終えた
    await bus.emit('today:changed',{today:todayKey, prev, follow:true, resumed:true});
    app.set({day:todayKey});
    renderDayNav();
    await bus.emit('day:changed',{day:todayKey, prev, dir:1, passive:false});
    replayFade(1);
  });
}

/* ============ 設定 ============ */
// section を渡すと、そのまとまり（'daily' | 'look' | 'ai' | 'keep' | 'danger'。js/ui/settings.js）まで送る
export function openSettings(section){ kit.openSheet('settingsSheet'); if(section) bus.emit('settings:goto',{section}); }

/* ============ 見た目（明るい／暗い） ============ */
const THEME_KEY='fumi:theme';
const THEME_COLOR={light:'#F7F5F0', dark:'#1F1E1C'};   // css/tokens.css の --paper と同じ値
export function getTheme(){
  try{ const t=localStorage.getItem(THEME_KEY); return (t==='light'||t==='dark')?t:'auto'; }catch(e){ return 'auto'; }
}
function applyTheme(t){
  const root=document.documentElement;
  if(t==='light'||t==='dark') root.dataset.theme=t; else delete root.dataset.theme;
  // アドレスバー／ステータスバーの色も合わせる
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>{
    const own=/dark/.test(m.getAttribute('media')||'')?'dark':'light';
    m.setAttribute('content', THEME_COLOR[t==='auto'?own:t]);
  });
  document.querySelectorAll('[data-action="set-theme"]').forEach(b=>b.setAttribute('aria-pressed', b.dataset.themeValue===t?'true':'false'));
}
export function setTheme(t){
  try{ if(t==='light'||t==='dark') localStorage.setItem(THEME_KEY,t); else localStorage.removeItem(THEME_KEY); }catch(e){}
  applyTheme(getTheme());
}

/* ============ ことば（表示言語） ============
   index.html に書いてある文言を、英語のときだけ辞書（js/i18n/en.js）で差し替える。日本語のときは何もしない。
   対象は、起動時に index.html にある文字（利用者の文はまだ 1 つも描かれていない）と、読み上げ名・placeholder・title。
   辞書に無い文は日本語のまま残る。画面が自分で描く文言は、各モジュールが t('…') で出す。 */
const LANG_ATTRS=['aria-label','placeholder','title','alt'];
function applyStaticLang(){
  document.querySelectorAll('[data-action="set-lang"]').forEach(b=>b.setAttribute('aria-pressed', b.dataset.langValue===lang?'true':'false'));
  if(lang==='ja') return;
  document.documentElement.lang=lang;
  if(has(document.title)) document.title=t(document.title);
  const walker=document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes=[];
  while(walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(n=>{
    const p=n.parentElement;
    if(!p||p.closest('script,style,textarea')) return;
    const src=n.nodeValue.trim();
    if(src&&has(src)) n.nodeValue=n.nodeValue.replace(src, t(src));
  });
  document.querySelectorAll(LANG_ATTRS.map(a=>'['+a+']').join(',')).forEach(el=>LANG_ATTRS.forEach(a=>{
    const v=el.getAttribute(a);
    if(v&&has(v)) el.setAttribute(a, t(v));
  }));
}

/* ============ 同期の雲（異常時・同期中だけ見せる） ============ */
export function setSyncBadge(state, title, show){
  const b=$('syncBadge'); if(!b) return;
  b.classList.toggle('on', state==='on');
  b.classList.toggle('off', state==='off');
  b.classList.toggle('syncing', state==='syncing');
  b.title=title||t('同期');
  b.setAttribute('aria-label', t('{state}（設定をひらく）',{state:title||t('同期の状態')}));
  b.hidden=!show;
}

/* ============ ヘッダーの罫（本文をスクロールしたときだけ） ============ */
function updateScrolled(){
  const s=document.querySelector('.screen.active');
  $('topbar').classList.toggle('is-scrolled', !!s&&s.scrollTop>4);
}

/* ============ ビューポート ============
   --app-h：実測の可視高さ（インストール版で 100dvh がずれる端末・iOS のキーボード対策）。
   ピンチで拡大している間は触らない（拡大中の値を入れると枠が縮んで壊れる）。
   .kb-open：ソフトキーボードが出ている間だけ（タッチ端末で、文字の入力欄にフォーカスがあり、可視高さが大きく縮んだとき）。
             欄からフォーカスが外れても、押している最中は外さない（指が離れて少し経ってから。下端の主ボタンを下タブに奪わせない）。 */
let baseH=0, baseW=0;
function measureViewport(){
  const vv=window.visualViewport;
  if(vv&&vv.scale>1.01) return;
  const h=Math.round((vv&&vv.height)||window.innerHeight);
  const w=Math.round((vv&&vv.width)||window.innerWidth);
  if(!h) return;
  document.documentElement.style.setProperty('--app-h', h+'px');
  if(w!==baseW){ baseW=w; baseH=h; }       // 向きが変わったら測り直す
  else if(h>baseH) baseH=h;
  updateKeyboard(h);
}
let kbTimer=0, pressing=false;
function updateKeyboard(h, lazy){
  const el=$('app'); if(!el) return;
  clearTimeout(kbTimer);
  const vv=window.visualViewport;
  // ピンチで拡大している間は付けない（可視高さが縮むのは拡大のせいで、キーボードではない）
  if(vv&&vv.scale>1.01){ el.classList.remove('kb-open'); return; }
  const touch=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches;
  const typing=kit.isTextField(document.activeElement);
  let open=false;
  if(touch&&typing){
    if(vv) open=(baseH-(h||Math.round(vv.height)))>120;
    else open=true;   // 可視高さを測れない古い環境では、入力中は畳む（従来どおり）
  }
  /* フォーカスが動いただけ（lazy）では、すぐには下タブを戻さない。画面の下端にある主ボタンを押すと、
     押している最中に欄からフォーカスが外れて下タブが割り込み、押したものを奪うため。
     指が離れて少し経ってから戻す（キーボードが下りて可視高さが戻れば、resize ですぐ戻る）。 */
  if(!open&&lazy&&el.classList.contains('kb-open')){
    const later=()=>{ if(pressing) kbTimer=setTimeout(later, 150); else updateKeyboard(); };
    kbTimer=setTimeout(later, 350);
    return;
  }
  el.classList.toggle('kb-open', open);
}
measureViewport();
window.addEventListener('resize', measureViewport);
window.addEventListener('orientationchange', ()=>setTimeout(measureViewport, 200));
if(window.visualViewport) window.visualViewport.addEventListener('resize', measureViewport);
document.addEventListener('focusin', ()=>updateKeyboard(0, true));
document.addEventListener('focusout', ()=>setTimeout(()=>updateKeyboard(0, true), 0));
document.addEventListener('pointerdown', ()=>{ pressing=true; }, true);
['pointerup','pointercancel'].forEach(t=>document.addEventListener(t, ()=>{ pressing=false; }, true));

/* ============ キー操作 ============
   ← →：日をめくる（入力中・シートが開いている間は無効）／N：呟き入力へ／/：ことばで探す（N・/ は設定で切れる）／
   Esc：検索を閉じる・選択を解く（シートは <dialog> が閉じる）／Ctrl・⌘+Enter：近くの主ボタン（data-primary）を押す。 */
function pressPrimary(from){
  // シート・確認ダイアログが開いている間は、その中だけを探す（背面の画面の主ボタンを押さない）
  const modal=kit.anyModalOpen();
  const scope=from.closest('dialog[open]');
  if(modal&&!scope) return false;
  const stop=scope?scope.parentElement:document.documentElement;
  for(let n=from; n&&n!==stop; n=n.parentElement){
    const b=[...n.querySelectorAll('[data-primary]')].find(x=>!x.disabled&&x.getClientRects().length);
    if(b){ b.click(); return true; }
  }
  return false;
}
function onKeydown(e){
  if(e.defaultPrevented||e.isComposing||e.keyCode===229) return;   // IME の変換中は何もしない
  const active=document.activeElement;
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){
    if(active&&active!==document.body&&pressPrimary(active)) e.preventDefault();
    return;
  }
  if(e.ctrlKey||e.metaKey||e.altKey) return;
  if(kit.anyModalOpen()) return;
  if(e.key==='Escape'){ bus.emit('key:escape'); return; }
  if(active&&active.matches&&active.matches('input,textarea,select,[contenteditable=""],[contenteditable="true"]')) return;
  const name=app.get('screen');
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    const dir=e.key==='ArrowLeft'?-1:1;
    if(DAY_SCREENS.has(name)){ if(!guards.canFlipDay()) return; e.preventDefault(); shiftDay(dir); }
    else { e.preventDefault(); bus.emit('key:arrow',{dir}); }
  } else if((e.key==='n'||e.key==='N')&&singleKeys()){
    e.preventDefault();
    switchScreen('murmur').then(()=>bus.emit('compose:focus'));
  } else if(e.key==='/'&&singleKeys()){
    e.preventDefault();
    bus.emit('search:open');
  }
}

/* ============ インストール案内（初回のみ・控えめ） ============ */
function isStandalone(){
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone===true;
}
function setupInstallHint(){
  const hint=$('installHint'), addBtn=$('installAdd'), closeBtn=$('installClose'), textEl=$('installHintText');
  if(!hint) return;
  const SEEN='shiori:installHintSeen';   // 再表示しないための UI フラグ（記録データではない）
  let deferredPrompt=null, shown=false;
  const dismiss=()=>{ hint.hidden=true; try{ localStorage.setItem(SEEN,'1'); }catch(e){} };
  const seen=()=>{ try{ return !!localStorage.getItem(SEEN); }catch(e){ return false; } };
  closeBtn.onclick=dismiss;
  if(isStandalone()||seen()) return;   // インストール済み or 既に案内済みなら出さない
  // 落ち着いたタイミングで一度だけ、そっと出す
  const showSoon=()=>{ if(shown) return; shown=true; setTimeout(()=>{ if(!isStandalone()&&!seen()) hint.hidden=false; }, 4000); };
  // Android / Chrome 系：beforeinstallprompt を捕まえてボタンで実行
  window.addEventListener('beforeinstallprompt',e=>{
    e.preventDefault(); deferredPrompt=e;
    addBtn.hidden=false;
    textEl.textContent=t('ホーム画面に追加すると、文をアプリのように開けます。');
    showSoon();
  });
  addBtn.onclick=async()=>{
    if(!deferredPrompt){ dismiss(); return; }
    deferredPrompt.prompt();
    try{ await deferredPrompt.userChoice; }catch(e){}
    deferredPrompt=null; dismiss();
  };
  // iOS Safari：beforeinstallprompt が無いので、共有シート経由の手順をそっと案内
  const ua=navigator.userAgent||'';
  const isIOS=/iphone|ipad|ipod/i.test(ua)||(/(macintosh)/i.test(ua)&&'ontouchend' in document);
  const isSafari=isIOS&&!/crios|fxios|edgios/i.test(ua);
  if(isIOS&&isSafari){
    addBtn.hidden=true;
    textEl.innerHTML=t('ホーム画面に追加すると、文をアプリのように開けます。<br>共有 <span aria-hidden="true">⬆︎</span> から「ホーム画面に追加」を選んでください。');
    showSoon();
  }
}

/* ============ Service Worker の登録 ============ */
if('serviceWorker' in navigator){
  // モジュールは読み込みが遅れて実行されるので、load を過ぎていたらその場で登録する。
  const registerSW=()=>{
    navigator.serviceWorker.register('service-worker.js', {updateViaCache:'none'})
      // 登録を止められた環境（自動操作のブラウザなど）では reg が無いことがある
      .then(reg=>{ if(reg) console.log('[fumi] SW registered:', reg.scope); })
      .catch(err=>console.warn('[fumi] SW register failed:', err));
  };
  if(document.readyState==='complete') registerSW(); else window.addEventListener('load', registerSW);
  // 新しい SW が有効になったら一度だけ再読み込みして、その場で新版に切り替える（初回インストール時はしない）。
  let hadController=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(!hadController){ hadController=true; return; }
    location.reload();
  });
}

/* ============ 取り付け（main.js が、画面の取り付けより前に 1 度だけ呼ぶ） ============ */
let inited=false;
export function init(){
  if(inited) return; inited=true;
  kit.safely('lang', applyStaticLang);
  kit.safely('theme', ()=>applyTheme(getTheme()));
  kit.safely('single keys', applySingleKeys);
  kit.safely('chrome', renderChrome);
  kit.actions(document, {
    'nav':el=>switchScreen(el.dataset.screen),
    'day-prev':()=>shiftDay(-1),
    'day-next':()=>shiftDay(1),
    'day-today':()=>gotoToday(),
    'day-pick':()=>{
      const pk=$('dayPicker'); pk.max=todayKey; pk.value=app.get('day');
      try{ if(pk.showPicker) pk.showPicker(); else { pk.focus(); pk.click(); } }catch(e){ try{ pk.focus(); pk.click(); }catch(e2){} }
    },
    'open-settings':el=>openSettings(el.dataset.section),
    'search':()=>bus.emit('search:open'),
    'set-theme':el=>setTheme(el.dataset.themeValue),
    // ことば：同じ言語を押したら何もしない。変えたら、書きかけ（kit.draft が控えている）を残したまま再読み込み
    'set-lang':el=>{ const v=el.dataset.langValue==='en'?'en':'ja'; if(v===lang) return; setLang(v); location.reload(); }
  });
  kit.safely('day picker', ()=>{
    $('dayPicker').addEventListener('change',e=>{ if(e.target.value) setDay(e.target.value); });
  });
  document.addEventListener('keydown', onKeydown);
  kit.safely('scroll rule', ()=>$('main').addEventListener('scroll', updateScrolled, {capture:true, passive:true}));
  // 日めくりスワイプ（呟き・振り返り）。入力欄・横スクロールからは始まらない（kit.swipe）。編集中・検索中は画面側が断る。
  document.querySelectorAll('.screen--day').forEach(s=>kit.safely('day swipe', ()=>kit.swipe(s,{
    canStart:()=>guards.canSwipeDay(),
    onSwipe:n=>{ if(n>0&&app.get('day')===todayKey) return; shiftDay(n); }
  })));
  // 「きょう」の数え直し：戻ってきたとき・フォーカス・一定間隔
  const tick=()=>{ if(document.visibilityState==='visible') checkToday(); };
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('focus', tick);
  window.addEventListener('pageshow', tick);
  setInterval(tick, 15000);
  kit.safely('install hint', setupInstallHint);
  kit.safely('draft prune', ()=>kit.draft.prune());
}
