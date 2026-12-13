/* 画面（まだ作り直していない旧画面を 1 つのモジュールにまとめたもの）。
   枠（ナビ・ヘッダー・選択日・キー操作）は js/ui/shell.js、部品の動き（シート・トースト・取り消し・下書き）は js/ui/kit.js。
   ここは各画面の中身の描画と配線だけを持つ。データの読み書きは js/core/。
   画面を作り直す段で js/ui/ 以下へ置き換えていく（置き換えが済んだらこのファイルは消える）。
   起動の順番は js/main.js を参照。

   この段で入れた守り（画面を作り直すときも保つこと）：
   - 消す操作はすべて kit.undoable（消した値そのものを控えて、同じ位置へ書き戻す）。
   - 書きかけは kit.draft に控える（呟き＝日ごと／振り返り＝日ごと／伝言＝あて先ごと／返事／行内の入力欄／文箱／AI の貼り付け欄／下絵の願い）。
   - 描き直し（同期の受信・復元・日付またぎ）は、入力中の欄を上書きしない。
   - 保存先の日は、編集を始めたときの日（行内の入力欄は開いたときの ds を持つ）。 */
import * as kit from './ui/kit.js';
import * as shell from './ui/shell.js';
import {fmtKey, jpDateShort, jpMD, today, todayKey, dayLabel, tomorrowKey, nextDayKey, agoLabel, aheadLabel} from './core/dates.js';
import {escapeHtml, mdToHtml, mdStrip, msHighlight} from './core/markdown.js';
import {DEFAULT_PROMPTS, digestArr, draftContext, insightPrompt, enikkiRequest, shitaeRequest} from './core/ai.js';
import {getDay, echoMeta, timeValue,
  addMurmur, deleteMurmur, editMurmurTime, saveMurmurText, toggleKokoromi, saveResult, saveTsuishin, saveEchoText, deleteEcho,
  saveReflectionData, calcStreak, gatherPeriod, gatherRange, searchMurmurs, resetDays,
  LETTERS, loadLetters, arrivedLetter, markLetterRead, replyToLetter, relayLetter, untieLetter, pendingLetters,
  settings, loadSettingsData, saveSettings, setPrompt, resetPromptsToDefault, addAngle, removeAngle,
  getFubako, fubakoTitleOf, saveFubakoNote, newFubakoNote, deleteFubakoNote,
  insightKey, getInsight, saveInsight,
  getEnikki, getShitae, deleteEnikki, deleteShitae, keepShitaeWish, compressEnikkiImage, saveEnikkiImage,
  countDays, snapshotMurmur, restoreMurmur, snapshotEcho, restoreEcho, snapshotLetter, restoreLetter,
  snapshotFubakoNote, restoreFubakoNote, snapshotMonthImage, restoreMonthImage, snapshotAngle, restoreAngle,
  snapshotPrompts, restorePrompts} from './core/model.js';
import {absorbToTomorrow} from './core/merge.js';
import {buildExportMd, exportFileName, buildBackup, backupFileName, readBackup, restoreData} from './core/backup.js';
import {fb, syncBusy, syncToggleLogin} from './core/sync.js';

const {toast}=kit;
const $id=id=>document.getElementById(id);
const cssEsc=v=>(window.CSS&&CSS.escape)?CSS.escape(String(v)):String(v).replace(/["\\]/g,'\\$&');
// 履歴を「カレンダー＋日の詳細」の 2 分割にする幅（css/legacy.css の同じ値と対）
const WIDE='(min-width:1100px)';
const isWide=()=>matchMedia(WIDE).matches;

/* ============ state ============ */
let murmurDay = todayKey;   // 呟き画面で表示・入力する日付
let calMonth = new Date(today.getFullYear(), today.getMonth(), 1);
let detailDay = null;       // 履歴の詳細シートで表示中の日付
let utsuroiPeriod = 'week';
let utsuroiAngle = 'base';   // うつろいで選んだ読み解きの角度（'base'=期間の既定プロンプト）
function updatePostBtn(){
  const txt=document.getElementById('murmurInput').value.trim();
  document.getElementById('postBtn').disabled = !txt.length;
}

/* ============ 選択日（持ち主は js/ui/shell.js。ここは写しを持ち、変わったら描き直す） ============ */
function murmurDayLabel(){ return dayLabel(murmurDay); }
const composeDraftKey=()=>'murmur:'+murmurDay;
let growCompose=()=>{}, growReflect=()=>{}, growDengon=()=>{}, growHenji=()=>{};
// 選択日に合わせて、呟き・振り返りの中身を描き直す。
// passive＝日は同じ（同期の受信・復元・日付またぎのあとの描き直し）。入力中の欄は上書きしない。
async function renderDay(passive){
  murmurDay=shell.getDay();
  if(heldDay&&murmurDay!==heldDay) releaseHold();   // 書きつづけていた日を離れた
  const isToday=murmurDay===todayKey;
  $id('feedLabel').textContent=(isToday?'きょう':murmurDayLabel())+'の呟き';
  const inp=$id('murmurInput');
  inp.placeholder = isToday ? 'いま、なにを思ってる?' : 'この日のことを、おもいだして。';
  // 書きかけの呟きは日ごとに控えてある（日をめくっても、別の日に紛れない）
  const dv=kit.draft.get(composeDraftKey())||'';
  if(inp.value!==dv && !(passive&&document.activeElement===inp)){ inp.value=dv; growCompose(); }
  updatePostBtn();
  updateReflectDayUI();
  await renderFeed({passive});
  renderDengon({keep:passive});
  if(shell.getScreen()==='reflect'){ await renderGathered(); await loadReflection({enter:!passive}); }
}
function setMurmurDay(ds){ return shell.setDay(ds); }
// 振り返り画面の見出し・保存ボタンを、選択日に合わせて更新する。
function updateReflectDayUI(){
  const isToday=murmurDay===todayKey;
  const gt=$id('gTitle');
  if(gt) gt.textContent=(isToday?'きょう':murmurDayLabel())+'集めた呟き';
  const sb=$id('saveReflect');
  if(sb) sb.textContent=isToday?'あしたへ文を出す':'この日から文を出す';
  // あしたへの伝言は今日だけ（過去日には出さない。日付をまたいでも書きつづけている日は別）
  const dgWrap=$id('dengonWrap');
  if(dgWrap) dgWrap.style.display=isWritingDay()?'block':'none';
}
// 日の記録を書き換えたあと、その日を映している所を描き直す
async function refreshDayViews(ds){
  if(ds===murmurDay){ await renderFeed(); await renderGathered(); }
  await refreshMeta();
  if(shell.getScreen()==='history') await renderCalendar();
}

/* ============ render: murmur feed ============ */
// タイムラインの印と操作アイコン（線画）。呟き=フキダシ、こころみ=電球。
const ICO_BUBBLE='<svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>';
const ICO_BULB='<svg viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0-3.6 10.8c.8.6 1.1 1.4 1.1 2.2h5c0-.8.3-1.6 1.1-2.2A6 6 0 0 0 12 3z"/><path d="M9.8 19.5h4.4"/><path d="M10.6 22h2.8"/></svg>';
const ICO_BULB_TOGGLE='<svg viewBox="0 0 24 24"><path d="M12 5a5 5 0 0 0-3 9c.7.5.9 1.1.9 1.8h4.2c0-.7.2-1.3.9-1.8a5 5 0 0 0-3-9z"/><path d="M10.2 18.6h3.6"/><path d="M10.9 21h2.2"/><g class="rays"><path d="M12 1.2v1.6"/><path d="M4.6 4.6l1.2 1.2"/><path d="M19.4 4.6l-1.2 1.2"/><path d="M2.6 11h1.6"/><path d="M19.8 11h1.6"/></g></svg>';
const ICO_TSN='<svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/><path d="M12 8.6v5.8M9.1 11.5h5.8"/></svg>';
const ICO_EDIT='<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
const ICO_DEL='<svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M6 6l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13"/><path d="M10 11v6M14 11v6"/></svg>';
// フィード内で別の呟きが編集中（なおす・追伸・結果の入力中）なら、その要素を返す。
// アクティブな呟きは常に1つ：編集中は他の呟きへの操作を受け付けない。
function feedEditingElsewhere(el){
  const f=document.getElementById('murmurFeed');
  const o=f && f.querySelector('.murmur.editing, .murmur.tsn-editing');
  return (o && o!==el) ? o : null;
}
// 編集を始めるとき、呟き・追伸の選択をすべて解除する
function clearFeedSelection(){
  document.querySelectorAll('#murmurFeed .murmur.selected').forEach(x=>x.classList.remove('selected'));
  document.querySelectorAll('#murmurFeed .echo.selected').forEach(x=>x.classList.remove('selected'));
}
// 行内の入力欄（なおす・追伸・結果・追伸をなおす）の書きかけを控える鍵
const feedDraftKey=(kind, ds, mid, eid)=>'feed:'+kind+':'+ds+':'+encodeURIComponent(mid)+(eid?':'+encodeURIComponent(eid):'');
async function renderFeed(opts){
  const ds=murmurDay;   // この描画が映す日（各操作の保存先）
  const feed = $id('murmurFeed');
  // 書いている途中の欄は、同期の受信などの描き直しで上書きしない（書き終えたら描き直される）
  if(opts&&opts.passive&&feed.querySelector('.murmur.editing, .murmur.tsn-editing')) return;
  const day = await getDay(ds);
  if(ds!==murmurDay) return;   // 待っている間に日が変わった
  feed.innerHTML='';
  if(!day.murmurs.length){
    feed.innerHTML = ds===todayKey
      ? '<div class="empty"><span class="big">まだ、しずかです</span>ひとことの呟きから、今日をはじめましょう。</div>'
      : '<div class="empty"><span class="big">この日の呟きはありません</span>おもいだしたことを、あとからでも残せます。</div>';
    return;
  }
  const sorted=[...day.murmurs].sort((a,b)=>b.ts-a.ts);
  sorted.forEach(m=>{
    const el=document.createElement('div');
    el.className='murmur';
    el.dataset.id=m.id;   // 検索からの移動先ハイライトに使う
    el.tabIndex=0; el.setAttribute('data-kbd','');   // Tab で届き、Enter / Space で選べる
    const badge=m.source==='hand'?'<span class="badge-hand">✎ 手書き</span>':'';
    const late=m.late?'<span class="badge-hand">あとから</span>':'';
    const tv=timeValue(m);   // 時刻ピッカーの初期値（HH:MM）
    // 追伸（時間を置いてからの一言）と結果。呟きの下に連なる。タップで編集。
    const echoes=(m.echoes||[]).map(e=>`
      <div class="echo" data-eid="${escapeHtml(e.id)}" tabindex="0" data-kbd><div class="echo-meta">${escapeHtml(echoMeta(e, ds))}</div><div class="echo-text">${escapeHtml(e.text)}</div>
        <div class="echo-actions">
          <button class="act e-edit" type="button" aria-label="なおす" title="なおす">${ICO_EDIT}</button>
          <button class="act e-del" type="button" aria-label="消す" title="消す">${ICO_DEL}</button>
        </div>
      </div>`).join('');
    // こころみで結果がまだなら「どうだった?」の促し
    const hasResult=(m.echoes||[]).some(e=>e.result);
    const ask=(m.kokoromi&&!hasResult)?'<div class="ask-row"><button class="ask-btn" type="button">どうだった?</button></div>':'';
    // 時刻はタップで変更可。実体の time input を透明で重ね、どの環境でも
    // ネイティブの時刻ピッカーが開くようにする（iOS Safari 含む）。
    el.innerHTML=`
      <span class="time time-wrap"><span class="time-text">${escapeHtml(m.time)}</span><input type="time" class="time-picker" value="${escapeHtml(tv)}" aria-label="時刻を変更"></span>
      <div class="track"><span class="mark-wrap">${m.kokoromi?ICO_BULB:ICO_BUBBLE}</span></div>
      <div class="body">${escapeHtml(m.text)}${badge}${late}${echoes?`<div class="echoes">${echoes}</div>`:''}${ask}
        <div class="actions">
          <button class="act kk${m.kokoromi?' on':''}" type="button" aria-label="こころみの印" aria-pressed="${m.kokoromi?'true':'false'}" title="こころみ">${ICO_BULB_TOGGLE}</button>
          <button class="act tsn" type="button" aria-label="追伸を書く" title="追伸">${ICO_TSN}</button>
          <button class="act edit" type="button" aria-label="なおす" title="なおす">${ICO_EDIT}</button>
          <button class="act del" type="button" aria-label="消す" title="消す">${ICO_DEL}</button>
        </div>
      </div>`;
    const tpick=el.querySelector('.time-picker');
    tpick.onchange=()=>editMurmurTimeUI(ds, m.id, tpick.value);
    el.querySelector('.act.kk').onclick=(e)=>{
      e.stopPropagation();
      toggleKokoromiUI(ds, m.id);
    };
    const askBtn=el.querySelector('.ask-btn');
    if(askBtn) askBtn.onclick=(e)=>{ e.stopPropagation(); startResult(m, el); };
    el.querySelector('.tsn').onclick=(e)=>{
      e.stopPropagation();
      startTsuishin(m, el);
    };
    // 追伸・結果のタップ→まず選択（ペン・ゴミ箱のアイコンを出すだけ）。編集はペンから。
    el.querySelectorAll('.echo').forEach(eEl=>{
      const echoOf=()=> (m.echoes||[]).find(x=>x.id===eEl.dataset.eid);
      eEl.addEventListener('click',(ev)=>{
        ev.stopPropagation();
        if(ev.target.closest('.echo-actions')||eEl.classList.contains('editing')) return;
        if(el.classList.contains('editing')||el.classList.contains('tsn-editing')||feedEditingElsewhere(el)) return;
        const was=eEl.classList.contains('selected');
        clearFeedSelection();
        if(!was) eEl.classList.add('selected');
      });
      eEl.querySelector('.e-edit').onclick=(ev)=>{
        ev.stopPropagation();
        const echo=echoOf();
        if(echo) startEditEcho(m, echo, el, eEl);
      };
      eEl.querySelector('.e-del').onclick=async(ev)=>{
        ev.stopPropagation();
        const echo=echoOf();
        if(!echo) return;
        const snap=await snapshotEcho(ds, m.id, echo.id);
        if(!snap) return;
        await kit.undoable(()=>deleteEcho(ds, m.id, echo.id), ()=>restoreEcho(ds, m.id, snap), '追伸を消しました', {after:()=>refreshDayViews(ds)});
      };
    });
    el.querySelector('.edit').onclick=(e)=>{
      e.stopPropagation();
      startEditMurmur(m, el);
    };
    el.querySelector('.del').onclick=async(e)=>{
      e.stopPropagation();
      const snap=await snapshotMurmur(ds, m.id);
      if(!snap) return;
      await kit.undoable(()=>deleteMurmur(ds, m.id), ()=>restoreMurmur(ds, snap), '呟きを消しました', {after:()=>refreshDayViews(ds)});
    };
    // タップで選択（ハイライト）→操作アイコンが現れる。時刻・ボタン・入力欄のタップは除外。
    // 別の呟きが編集中の間は選択を受け付けない（書きかけを守り、アクティブを1つに保つ）。
    el.addEventListener('click',(e)=>{
      if(e.target.closest('.time-wrap')||e.target.closest('.actions')||e.target.closest('.ask-btn')||e.target.closest('.tsn-box')||el.classList.contains('editing')||el.classList.contains('tsn-editing')||feedEditingElsewhere(el)) return;
      const wasSel=el.classList.contains('selected');
      clearFeedSelection();   // 呟き・追伸の選択をひとつに保つ
      if(!wasSel) el.classList.add('selected');
    });
    feed.appendChild(el);
  });
  reopenFeedDraft(ds, day, feed);
}
// 行内の入力欄に書きかけが控えてあれば、その欄を開き直す（再読み込み・日めくりのあと）。開く欄は常に 1 つ。
function reopenFeedDraft(ds, day, feed){
  for(const k of kit.draft.keys()){
    if(!k.startsWith('feed:')) continue;
    const [,kind,kds,mid,eid]=k.split(':');
    if(kds!==ds) continue;
    const m=day.murmurs.find(x=>x.id===decodeURIComponent(mid||''));
    const el=m&&feed.querySelector('.murmur[data-id="'+cssEsc(m.id)+'"]');
    if(!el){ kit.draft.clear(k); continue; }
    const quiet={quiet:true};   // フォーカスは奪わない（勝手にキーボードを出さない）
    if(kind==='edit') startEditMurmur(m, el, quiet);
    else if(kind==='tsn') startTsuishin(m, el, quiet);
    else if(kind==='result') startResult(m, el, quiet);
    else if(kind==='echo'){
      const echo=(m.echoes||[]).find(x=>x.id===decodeURIComponent(eid||''));
      const eEl=echo&&el.querySelector('.echo[data-eid="'+cssEsc(echo.id)+'"]');
      if(!eEl){ kit.draft.clear(k); continue; }
      startEditEcho(m, echo, el, eEl, quiet);
    } else { kit.draft.clear(k); continue; }
    return;
  }
}
// 登録済みの呟きの時刻を変更（表示時刻と並び順の ts を更新）。
async function editMurmurTimeUI(ds, id, value){
  if(!(await editMurmurTime(ds, id, value))) return;
  if(ds===murmurDay){ renderFeed(); renderGathered(); }
  toast('時刻を変更しました');
}

/* 行内の入力欄の共通部分：書きかけを控える・伸びる・Ctrl/⌘+Enter の主ボタン。
   ds は編集を始めたときの日（保存先はここで決まる。途中で日付をまたいでも変わらない）。 */
function wireInlineEditor(ta, key, base, o){
  const dv=kit.draft.get(key);
  ta.value=dv!==null?dv:base;
  const dr=kit.draft.bind(ta, key, {base:()=>base});
  kit.autoGrow(ta);
  if(!(o&&o.quiet)){ ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
  return dr;
}
// 登録済みの呟きの本文を、その場で編集する（インライン編集）。
function startEditMurmur(m, el, o){
  if(el.classList.contains('editing')||feedEditingElsewhere(el)) return;
  const ds=murmurDay;
  clearFeedSelection();
  el.classList.add('editing');
  const body=el.querySelector('.body');
  body.innerHTML=`
    <textarea class="edit-input" aria-label="呟きを編集"></textarea>
    <div class="edit-actions">
      <button class="edit-cancel" type="button">やめる</button>
      <button class="edit-save" type="button" data-primary>保存</button>
    </div>`;
  const ta=body.querySelector('.edit-input');
  // 編集領域のタップで選択が解除されないように、内部のクリックは伝播させない。
  body.addEventListener('click',e=>e.stopPropagation());
  const dr=wireInlineEditor(ta, feedDraftKey('edit',ds,m.id), m.text, o);
  const finish=()=>{ dr.clear(); el.classList.remove('editing'); if(ds===murmurDay) renderFeed(); };
  body.querySelector('.edit-cancel').onclick=finish;
  body.querySelector('.edit-save').onclick=async()=>{
    const val=ta.value.trim();
    if(!val){ ta.focus(); return; }   // 空にはできない
    await saveMurmurTextUI(ds, m.id, val);
    finish();
  };
}
// 呟きの本文を保存する（本文のみ更新。時刻・並び順は変えない）。
async function saveMurmurTextUI(ds, id, text){
  if(!(await saveMurmurText(ds, id, text))) return;
  if(ds===murmurDay) renderGathered();
  refreshMeta();
  toast('呟きをなおしました');
}

/* ============ こころみ（1日内の行動とフィードバック） ============ */
// 呟きのこころみ印をつけ外しする
async function toggleKokoromiUI(ds, id){
  const on=await toggleKokoromi(ds, id);
  if(on===null) return;
  if(ds===murmurDay){ renderFeed(); renderGathered(); }
  toast(on?'こころみの印をつけました':'こころみの印を外しました');
}
// 「どうだった?」→ その場で結果をのこす（追伸と同じ入力欄・見出しだけ変える）
function startResult(m, el, o){
  if(el.querySelector('.tsn-box')||el.classList.contains('editing')||feedEditingElsewhere(el)) return;
  const ds=murmurDay;
  clearFeedSelection();
  el.classList.add('tsn-editing');
  const body=el.querySelector('.body');
  const box=document.createElement('div');
  box.className='tsn-box';
  box.innerHTML=`
    <div class="tsn-cap">やってみて、どうだった?</div>
    <textarea class="tsn-input" aria-label="結果を書く" placeholder="できたこと、できなかったこと。気づいたこと"></textarea>
    <div class="edit-actions">
      <button class="edit-cancel" type="button">やめる</button>
      <button class="edit-save" type="button" data-primary>結果をのこす</button>
    </div>`;
  const ask=el.querySelector('.ask-row'); if(ask) ask.style.display='none';
  body.insertBefore(box, el.querySelector('.actions'));
  const ta=box.querySelector('.tsn-input');
  box.addEventListener('click',e=>e.stopPropagation());
  const dr=wireInlineEditor(ta, feedDraftKey('result',ds,m.id), '', o);
  const finish=()=>{ dr.clear(); el.classList.remove('tsn-editing'); if(ds===murmurDay) renderFeed(); };
  box.querySelector('.edit-cancel').onclick=finish;
  box.querySelector('.edit-save').onclick=async()=>{
    const val=ta.value.trim();
    if(!val){ ta.focus(); return; }
    if(await saveResult(ds, m.id, val)){
      toast('こころみの結果をのこしました');
    }
    finish();
    if(ds===murmurDay) renderGathered();
  };
}

// 呟きの下に追伸の入力欄（明朝）を開く。
function startTsuishin(m, el, o){
  if(el.querySelector('.tsn-box')||el.classList.contains('editing')||feedEditingElsewhere(el)) return;
  const ds=murmurDay;
  clearFeedSelection();
  el.classList.add('tsn-editing');
  const body=el.querySelector('.body');
  const box=document.createElement('div');
  box.className='tsn-box';
  box.innerHTML=`
    <div class="tsn-cap">時間を置いて、いま思うこと</div>
    <textarea class="tsn-input" aria-label="追伸を書く" placeholder="あの時のことを、いまどう思う?"></textarea>
    <div class="edit-actions">
      <button class="edit-cancel" type="button">やめる</button>
      <button class="edit-save" type="button" data-primary>追伸をのこす</button>
    </div>`;
  body.insertBefore(box, el.querySelector('.actions'));
  const ta=box.querySelector('.tsn-input');
  // 入力中のタップで選択が解除されないように、内部のクリックは伝播させない。
  box.addEventListener('click',e=>e.stopPropagation());
  const dr=wireInlineEditor(ta, feedDraftKey('tsn',ds,m.id), '', o);
  const finish=()=>{ dr.clear(); el.classList.remove('tsn-editing'); if(ds===murmurDay) renderFeed(); };
  box.querySelector('.edit-cancel').onclick=finish;
  box.querySelector('.edit-save').onclick=async()=>{
    const val=ta.value.trim();
    if(!val){ ta.focus(); return; }
    if(await saveTsuishin(ds, m.id, val)) toast('追伸をのこしました');
    finish();
  };
}
// 追伸をその場で編集する（保存・消すも可）。親の呟きの編集とは独立。
function startEditEcho(m, echo, murmurEl, echoEl, o){
  if(murmurEl.classList.contains('editing')||murmurEl.querySelector('.tsn-box')||echoEl.classList.contains('editing')||feedEditingElsewhere(murmurEl)) return;
  const ds=murmurDay;
  clearFeedSelection();
  murmurEl.classList.add('tsn-editing');   // 編集中は下部ボタンを隠す（追伸入力時と同じ）
  echoEl.classList.add('editing');
  const body=echoEl.querySelector('.echo-text');
  body.innerHTML=`
    <textarea class="tsn-input" aria-label="追伸を編集"></textarea>
    <div class="edit-actions">
      <button class="edit-cancel" type="button">やめる</button>
      <button class="edit-save" type="button" data-primary>保存</button>
    </div>`;
  const ta=body.querySelector('.tsn-input');
  const dr=wireInlineEditor(ta, feedDraftKey('echo',ds,m.id,echo.id), echo.text, o);
  const finish=()=>{ dr.clear(); murmurEl.classList.remove('tsn-editing'); if(ds===murmurDay) renderFeed(); };
  body.querySelector('.edit-cancel').onclick=(e)=>{ e.stopPropagation(); finish(); };
  body.querySelector('.edit-save').onclick=async(e)=>{
    e.stopPropagation();
    const val=ta.value.trim();
    if(!val){ ta.focus(); return; }   // 空にはできない（消したいときはゴミ箱から）
    if(await saveEchoText(ds, m.id, echo.id, val)) toast('追伸をなおしました');
    finish();
  };
}
/* ============ post murmur ============ */
let posting=false;
async function postMurmur(){
  const inp=$id('murmurInput');
  const txt=inp.value.trim();
  if(!txt||posting) return;
  posting=true;
  try{
    // 保存先は「押した瞬間」の日付で決める：きょうを見ていて日付をまたいでいたら、新しい「きょう」へ
    if(murmurDay===todayKey) await shell.checkToday({force:true});
    const ds=murmurDay;
    const isToday=ds===todayKey;
    await addMurmur(ds, txt);
    kit.draft.clear('murmur:'+ds);
    if(ds===murmurDay){ inp.value=''; growCompose(); }
    updatePostBtn();
    await renderFeed(); refreshMeta(); renderGathered();
    toast(isToday?'呟きをのこしました':dayLabel(ds)+'に呟きをのこしました');
  } finally { posting=false; }
}

/* ============ 伝言（未来のわたしへ／過去のわたしから） ============
   宛先の日付を選んで文を結べる。保存は journal:letters（宛先日ごとに1通）：
   [{from:'YYYY-MM-DD', to:'YYYY-MM-DD', text, ts, readAt?}] */
let dengonState=null;      // 表示中の伝言 { to }
let dengonDest='tomorrow'; // 書く側のあて先（'tomorrow' | 'YYYY-MM-DD'）
let dengonKokoromi=false;  // 書く側の「こころみ」印（やってみることを託す文）
let henjiOpenTo=null;      // 返事の入力欄を開いている文（宛先日）。書きかけは kit.draft の 'henji:'+宛先日
let reflectSaved='';       // 表示中の日の、保存済みの振り返り（書きかけとの見分けに使う）
/* 日付をまたいでも書きつづけている日（＝またぐ前の「きょう」）。書きかけがあって「きょう」へ追従しなかったとき、
   この日を映している間は、振り返りの画面を書き始めたときのまま保つ（伝言の欄・あて先・保存先）。
   文を出す・ほかの日へ移る・さらに日が進む、で解ける。 */
let heldDay=null;
const isWritingDay=()=>murmurDay===todayKey||(!!heldDay&&murmurDay===heldDay);
// 書く側から見た「あした」（書きつづけている日があれば、その翌日＝書き始めたときの「あした」）
const writeTomorrowKey=()=>(heldDay&&murmurDay===heldDay)?nextDayKey(heldDay):tomorrowKey();
function destKey(){ return dengonDest==='tomorrow'?writeTomorrowKey():dengonDest; }
/* 過ぎた日あてになった書きかけの伝言を片づける。文面は捨てず、「あした」あての書きかけが無ければそこへ移す
   （いちばん新しいあて先のものを 1 つ。こころみの印も一緒に）。 */
function carryStaleDengonDrafts(){
  const limit=(heldDay&&murmurDay===heldDay)?heldDay:todayKey;
  const stale=kit.draft.keys().filter(k=>k.startsWith('dengon:')&&k.slice(7)<=limit).sort();
  const t=writeTomorrowKey();
  const keep=stale.length&&kit.draft.get('dengon:'+t)===null ? stale[stale.length-1].slice(7) : null;
  if(keep){ kit.draft.move('dengon:'+keep, 'dengon:'+t); kit.draft.move('dengonkk:'+keep, 'dengonkk:'+t); }
  kit.draft.keys().filter(k=>/^dengon(kk)?:/.test(k)&&k.slice(k.indexOf(':')+1)<=limit).forEach(k=>kit.draft.clear(k));
}
function releaseHold(){
  if(!heldDay) return;
  heldDay=null;
  carryStaleDengonDrafts();
  if(dengonDest!=='tomorrow'&&dengonDest<=todayKey) dengonDest='tomorrow';
  setDateLimits();
}
// 呟き画面（今日）の伝言カードを描画。
// 宛先日が来た未読の文（複数あれば宛先の新しい順に1通ずつ）→ 水引。今日読んだ文 → 畳んだ一行。
function renderDengon(opts){
  const wrap=document.getElementById('dengonLetter');
  if(!wrap) return;
  const keep=!!(opts&&opts.keep);
  // 返事を書いている途中は、描き直し（同期の受信など）で閉じない
  if(keep&&henjiOpenTo&&dengonState&&dengonState.to===henjiOpenTo&&murmurDay===todayKey&&LETTERS.some(l=>l.to===henjiOpenTo)) return;
  // ひらいて読んでいる文は、描き直してもひらいたまま
  const wasOpenTo=(keep&&dengonState&&wrap.classList.contains('open'))?dengonState.to:null;
  henjiOpenTo=null;
  wrap.style.display='none';
  wrap.classList.remove('open','folded','opening');
  dengonState=null;
  if(murmurDay!==todayKey) return;
  const got=arrivedLetter();
  if(!got) return;
  const t=got.letter, folded=got.folded;
  dengonState={to:t.to};
  const ago=agoLabel(t.from);
  const who=(ago==='きのう'?'きのう':jpMD(t.from))+'のわたしから';
  const kk=!!t.kokoromi;
  document.getElementById('dgCap').innerHTML=escapeHtml(who)+'、'+(kk?'<b class="dg-kk">こころみ</b>の':'')+'文が届いています';
  document.getElementById('dgFrom').innerHTML='<span>'+escapeHtml(who+(ago==='きのう'?'':'（'+ago+'）'))+'</span>'+(kk?'<span class="badge-k">こころみ</span>':'');
  document.getElementById('dgMiniLabel').textContent=who+(t.reply&&t.reply.text?(kk?'（結果あり）':'（返事あり）'):'')+' — タップで読み返す';
  document.getElementById('dgText').textContent=t.text;
  refreshHenji(t);
  if(wasOpenTo===t.to) wrap.classList.add('open');
  else if(folded) wrap.classList.add('folded');
  wrap.style.display='block';
}
/* --- 返事（往復書簡） --- */
// 表示中の伝言（届いた文）を取り出す
function currentDengonLetter(){
  return dengonState ? LETTERS.find(l=>l.to===dengonState.to) : null;
}
// 便箋の返事まわり（表示・ボタン）を今の状態に合わせる
function refreshHenji(l){
  const view=document.getElementById('henjiView');
  const box=document.getElementById('henjiBox');
  const btn=document.getElementById('henjiBtn');
  const edit=document.getElementById('henjiEditBtn');
  if(!view) return;
  box.style.display='none';
  const has=!!(l && l.reply && l.reply.text);
  const kk=!!(l && l.kokoromi);
  view.style.display=has?'block':'none';
  if(has){
    document.getElementById('henjiMeta').textContent=(l.reply.day===todayKey?'きょう':jpMD(l.reply.day))+'のわたしより、'+(kk?'結果':'返事');
    document.getElementById('henjiText').textContent=l.reply.text;
  }
  // こころみの文には「結果」を訊く
  btn.textContent=kk?'結果を書く':'返事を書く';
  btn.style.display=has?'none':'inline-block';
  edit.style.display=has?'inline-block':'none';
  // こころみのリレー：結果を書いたあと、まだ結んでいなければ「つづきを結ぶ？」
  const relayRow=document.getElementById('relayRow');
  const relayDone=document.getElementById('relayDone');
  if(relayRow&&relayDone){
    const relayedTo=(l&&l.relayTo&&LETTERS.some(x=>x.to===l.relayTo))?l.relayTo:null;
    relayRow.style.display=(has&&kk&&!relayedTo)?'flex':'none';
    relayDone.style.display=relayedTo?'block':'none';
    if(relayedTo) relayDone.textContent='つづき：'+jpMD(relayedTo)+'のわたしへ結ばれています';
  }
}
// つづきを結ぶ：同じこころみの文を、n日後のわたしへもう一度
async function relayKokoromi(days){
  const l=currentDengonLetter();
  const r=await relayLetter(l, days);
  if(!r) return;
  const to=r.to;
  if(!r.ok){ toast(jpMD(to)+'には、すでに文が結ばれています'); return; }
  refreshHenji(l);
  renderPending();
  toast(jpMD(to)+'のわたしへ、つづきを結びました');
}
// 返事の入力欄をひらく（書き直しにも使う）
function openHenjiBox(){
  const l=currentDengonLetter();
  if(!l) return;
  const ago=agoLabel(l.from);
  const kk=!!l.kokoromi;
  document.getElementById('henjiCap').textContent=kk?'やってみて、どうだった?':(ago==='きのう'?'きのう':jpMD(l.from))+'のわたしへ、返事';
  document.getElementById('henjiInput').placeholder=kk?'できたこと、できなかったこと。気づいたこと':'この文をくれたわたしに、いま伝えたいこと';
  document.getElementById('henjiSave').textContent=kk?'結果をのこす':'返事をのこす';
  document.getElementById('henjiView').style.display='none';
  document.getElementById('henjiBtn').style.display='none';
  document.getElementById('henjiEditBtn').style.display='none';
  const box=document.getElementById('henjiBox');
  box.style.display='block';
  const ta=document.getElementById('henjiInput');
  henjiOpenTo=l.to;
  const dv=kit.draft.get('henji:'+l.to);
  ta.value=dv!==null?dv:((l.reply&&l.reply.text)||'');
  growHenji();
  ta.focus();
}
function closeHenjiBox(){
  if(henjiOpenTo) kit.draft.clear('henji:'+henjiOpenTo);
  henjiOpenTo=null;
  refreshHenji(currentDengonLetter());
}
async function saveHenji(){
  const l=currentDengonLetter();
  if(!l) return;
  const val=document.getElementById('henjiInput').value.trim();
  if(!val){ document.getElementById('henjiInput').focus(); return; }
  await replyToLetter(l, val);
  kit.draft.clear('henji:'+l.to);
  henjiOpenTo=null;
  refreshHenji(l);
  const ago=agoLabel(l.from);
  const who=(ago==='きのう'?'きのう':jpMD(l.from))+'のわたし';
  document.getElementById('dgMiniLabel').textContent=who+'から（'+(l.kokoromi?'結果':'返事')+'あり） — タップで読み返す';
  toast(l.kokoromi?'こころみの結果をのこしました':who+'へ、返事をのこしました');
}
// 開封：水引がほどける → 便箋。既読を保存。
async function openDengon(){
  const wrap=document.getElementById('dengonLetter');
  if(!wrap||wrap.classList.contains('opening')||wrap.classList.contains('open')) return;
  wrap.classList.add('opening');
  setTimeout(()=>{ wrap.classList.remove('opening'); wrap.classList.add('open'); }, 680);
  if(dengonState) await markLetterRead(dengonState.to);
}
/* --- 書く側（振り返り画面）：あて先と結ばれている文 --- */
// 書きかけの伝言は、あて先の日ごとに控える（'dengon:'+宛先日。こころみの印は 'dengonkk:'+宛先日）
function saveDengonDraft(){
  const k=destKey(), el=$id('dengonInput'); if(!el) return;
  const ex=LETTERS.find(l=>l.to===k);
  if(!el.value.trim()||el.value===(ex?ex.text:'')){ kit.draft.clear('dengon:'+k); kit.draft.clear('dengonkk:'+k); }
  else { kit.draft.set('dengon:'+k, el.value); if(dengonKokoromi) kit.draft.set('dengonkk:'+k,'1'); else kit.draft.clear('dengonkk:'+k); }
}
function setDengonDest(v, opts){
  dengonDest=v;
  const chipT=document.getElementById('destTomorrow');
  const chipP=document.getElementById('destPick');
  const note=document.getElementById('destNote');
  const isT=v==='tomorrow';
  chipT.classList.toggle('sel',isT); chipT.setAttribute('aria-pressed',isT?'true':'false');
  chipP.classList.toggle('sel',!isT); chipP.setAttribute('aria-pressed',isT?'false':'true');
  chipP.firstChild.textContent=isT?'日付をえらぶ':jpMD(v);
  const held=!!heldDay&&murmurDay===heldDay;
  if(held){ const to=destKey(); note.textContent=jpMD(to)+'のわたしへ（日付が変わったので、'+(to===todayKey?'きょう':aheadLabel(to))+'届きます）'; note.style.display='block'; }
  else if(isT){ note.style.display='none'; }
  else { note.textContent=jpMD(v)+'（'+aheadLabel(v)+'）のわたしへ'; note.style.display='block'; }
  // あて先の日の書きかけ → 無ければ、その日に結ばれている文を呼び出す（こころみの印も一緒に戻す）
  const dgEl=document.getElementById('dengonInput');
  if(dgEl){
    const ex=LETTERS.find(l=>l.to===destKey());
    const dv=kit.draft.get('dengon:'+destKey());
    const val=dv!==null?dv:(ex?ex.text:'');
    // 入力中の欄は、描き直し（同期の受信など）で上書きしない
    if(dgEl.value!==val && !(opts&&opts.passive&&document.activeElement===dgEl)){ dgEl.value=val; growDengon(); }
    // 書きかけがあればその印を、結んだ文があればその印を、無ければ書きかけの意思をそのまま残す
    setDengonKokoromi(dv!==null ? kit.draft.get('dengonkk:'+destKey())==='1' : (ex?!!ex.kokoromi:dengonKokoromi));
  }
  updateSaveBtn();
}
// こころみ（やってみることを託す文）の印。見出し・書き出しの促しが変わる。
function setDengonKokoromi(on){
  dengonKokoromi=!!on;
  const chip=document.getElementById('destKokoromi');
  const label=document.getElementById('dengonLabel');
  const input=document.getElementById('dengonInput');
  const hint=document.getElementById('dengonHint');
  if(!chip) return;
  chip.classList.toggle('sel',dengonKokoromi);
  chip.setAttribute('aria-pressed',dengonKokoromi?'true':'false');
  if(dengonKokoromi){
    label.textContent='未来のわたしへ、こころみの文';
    input.placeholder='やってみること。そして、確かめたいこと';
    hint.innerHTML='えらんだ日の朝、届きます。その日の返事が、そのまま結果になります。<br>例）<em>今週は夜11時に寝てみる。朝がラクになったかな?</em>';
  }else{
    label.textContent='未来のわたしへ、ひとこと';
    input.placeholder='その日のわたしに、伝えておきたいこと';
    hint.innerHTML='えらんだ日の朝、呟き画面に結んで届きます。書かなくても文は出せます。';
  }
}
// 結ばれている文（今日以降に届く文）の一覧
function renderPending(){
  const wrap=document.getElementById('pendingWrap'), list=document.getElementById('pendingList');
  if(!wrap||!list) return;
  const pend=pendingLetters();
  wrap.style.display=pend.length?'block':'none';
  list.innerHTML='';
  pend.forEach(l=>{
    const el=document.createElement('div');
    el.className='p-item';
    el.innerHTML=`
      <svg class="p-knot" viewBox="0 0 22 14" aria-hidden="true"><path d="M1 7 H6 C8 7 8 3 11 3 C14 3 14 11 11 11 C8 11 8 7 10 7 H21"/></svg>
      <div class="p-body">
        <div class="p-to">${escapeHtml(jpMD(l.to))}（${escapeHtml(aheadLabel(l.to))}）のわたしへ${l.kokoromi?' <span class="badge-k">こころみ</span>':''}</div>
        <div class="p-text"></div>
      </div>
      <button class="p-undo" type="button">解く</button>`;
    el.querySelector('.p-text').textContent=l.text;
    el.querySelector('.p-undo').onclick=async()=>{
      const snap=snapshotLetter(l.to);
      if(!snap) return;
      const after=()=>{
        renderPending(); setDengonDest(dengonDest, {passive:true});
        renderDengon({keep:true});   // 呟き画面の便箋（つづきの表示など）も最新に
      };
      await kit.undoable(()=>untieLetter(l.to), ()=>restoreLetter(snap), '結びを解きました',
        {after, failedMessage:'その日にはもう別の文が結ばれているため、戻せませんでした'});
    };
    list.appendChild(el);
  });
}

/* ============ reflection ============ */
function updateSaveBtn(){
  const txt=document.getElementById('reflectInput').value.trim();
  // 今日なら「あしたへの伝言」だけでも文を出せる
  const dgEl=document.getElementById('dengonInput');
  const dgTxt=(isWritingDay() && dgEl)?dgEl.value.trim():'';
  document.getElementById('saveReflect').disabled=!txt.length && !dgTxt.length;
}
async function renderGathered(){
  const ds=murmurDay;
  const day=await getDay(ds);
  if(ds!==murmurDay) return;
  const list=document.getElementById('gList');
  document.getElementById('gCount').textContent=day.murmurs.length+' 件';
  const adb=document.getElementById('aiDraftBtn'); if(adb) adb.disabled=!day.murmurs.length;
  if(!day.murmurs.length){ list.innerHTML='<div class="g-empty">'+(ds===todayKey?'今日はまだ呟きがありません。':'この日の呟きはありません。')+'</div>'; return; }
  list.innerHTML='';
  [...day.murmurs].sort((a,b)=>a.ts-b.ts).forEach(m=>{
    const el=document.createElement('div');
    el.className='g-item';
    // 追伸・結果も内省の素材として、呟きの下に添える
    const ech=(m.echoes||[]).map(e=>`<div class="g-echo"><span class="g-echo-meta">${escapeHtml(echoMeta(e, ds))}</span>${escapeHtml(e.text)}</div>`).join('');
    // 結果がまだのこころみには、そっと印を残す
    const hasResult=(m.echoes||[]).some(e=>e.result);
    const askNote=(m.kokoromi&&!hasResult)?'<div class="g-ask">— どうだった?（まだ結果がありません）</div>':'';
    el.innerHTML=`<span class="gd">${m.kokoromi?ICO_BULB:ICO_BUBBLE}</span><span>${escapeHtml(m.text)}${ech}${askNote}</span>`;
    list.appendChild(el);
  });
}
// 振り返りの欄を、選択日の内容にする。enter＝画面に入った・日が変わった（それ以外は、入力中の欄を上書きしない描き直し）。
async function loadReflection(opts){
  const enter=!!(opts&&opts.enter);
  const ds=murmurDay;
  const day=await getDay(ds);
  if(ds!==murmurDay) return;
  const inp=document.getElementById('reflectInput');
  const note=document.getElementById('savedNote');
  const aiNote=document.getElementById('aiNote'); if(aiNote&&enter) aiNote.textContent='';
  reflectSaved=day.reflection?day.reflection.text:'';
  // 書きかけ（まだ出していない文）があればそれを、無ければ保存済みの文を
  const dv=kit.draft.get('reflect:'+ds);
  const val=dv!==null?dv:reflectSaved;
  if(inp.value!==val && (enter||document.activeElement!==inp)){ inp.value=val; growReflect(); }
  note.textContent=(dv!==null&&dv!==reflectSaved)?'書きかけがあります — まだ出していません':(day.reflection?'保存済み — いつでも書き直せます':'');
  if(isWritingDay() && document.getElementById('dengonInput')){
    if(enter){
      // 過ぎた日あての書きかけは片づける（文面は「あした」あてへ移して残す）
      carryStaleDengonDrafts();
      // 画面に入るたび、あて先と印はまっさらから（結んだ文を選べば復元される）。
      // ただし書きかけの伝言があれば、そのあて先をひらく。
      if(!kit.draft.get('dengon:'+destKey())){
        const pend=kit.draft.keys().filter(k=>k.startsWith('dengon:')).map(k=>k.slice(7)).sort()[0];
        if(pend) dengonDest=(pend===writeTomorrowKey())?'tomorrow':pend;
        else { dengonKokoromi=false; dengonDest='tomorrow'; }
      }
    }
    setDengonDest(dengonDest, {passive:!enter});
    renderPending();
  }
  updateSaveBtn();
}
async function saveReflection(){
  const ds=murmurDay;   // 保存先は、いま映している日
  const txt=document.getElementById('reflectInput').value.trim();
  const held=!!heldDay&&ds===heldDay;   // 日付をまたいでも書きつづけていた日（書き始めたときのあて先へ出す）
  const isToday=ds===todayKey;
  const writing=isToday||held;
  const dgEl=document.getElementById('dengonInput');
  const dgTxt=(writing && dgEl)?dgEl.value.trim():'';
  if(!txt && !dgTxt) return;
  // 未来のわたしへの伝言（今日のみ・宛先日ごとに1通・上書き。空にして保存すると取り消し）
  const to=destKey(), kk=dengonKokoromi;
  await saveReflectionData(ds, txt, (writing && dgEl)?{to, text:dgTxt, kokoromi:kk}:null, {held});
  kit.draft.clear('reflect:'+ds);
  if(txt) reflectSaved=txt;
  let dgToast='';
  if(writing && dgEl){
    kit.draft.clear('dengon:'+to); kit.draft.clear('dengonkk:'+to);
    if(dgTxt){
      dgToast = kk ? jpMD(to)+'のわたしへ、こころみを結びました'
              : (!held && to===tomorrowKey()) ? 'あしたへ伝言を結びました'
              : jpMD(to)+'のわたしへ、文を結びました';
    }
    renderPending();
  }
  if(txt) document.getElementById('savedNote').textContent='保存済み — いつでも書き直せます';
  refreshMeta();
  toast(txt ? (isToday?'あしたへ文を出しました':dayLabel(ds)+'から文を出しました') : dgToast||'あしたへ文を出しました');
  if(held){
    // 出し終えたら、この日はふつうの過去日に戻る
    releaseHold();
    updateReflectDayUI();
    await loadReflection({enter:true});
    renderDengon({keep:true});
  }
}

/* ============ ai reflection draft (share bridge) ============ */
async function draftReflection(){
  const ds=murmurDay;
  const day=await getDay(ds);
  if(!day.murmurs.length) return;
  openBridge({
    title:'呟きからAI下書き',
    sub:'呟きをAIに送って、下書きを貼り付け',
    prompt:(settings.promptDraft||DEFAULT_PROMPTS.draft),
    contextText:draftContext(day, ds===todayKey?'今日':dayLabel(ds)),
    confirmLabel:'下書きに反映',
    placeholder:'AIが書いた振り返りを貼り付け',
    draftKey:'bridge:draft:'+ds,
    onResult:(text)=>{
      // 貼り付けた下書きは「書きかけ」として控える（保存するまで、描き直しで消えない）
      kit.draft.set('reflect:'+ds, text);
      if(ds!==murmurDay) return;
      const inp=document.getElementById('reflectInput');
      inp.value=text; growReflect();
      updateSaveBtn();
      const note=document.getElementById('aiNote'); if(note) note.textContent='AIの下書きを貼り付けました。直してから保存できます。';
    }
  });
}

// 「つづけて◯日」（履歴のカレンダーの脇。0 日のあいだは出さない）
async function refreshMeta(){
  const n=await calcStreak();
  document.getElementById('streakNum').textContent=n;
  const cs=document.getElementById('calStreak'); if(cs) cs.hidden=!(n>0);
}

/* ============ history calendar ============ */
let calToken=0;
async function renderCalendar(){
  const token=++calToken;   // 月送りを続けて押しても、最後の 1 回だけが描く
  const y=calMonth.getFullYear(), m=calMonth.getMonth();
  document.getElementById('calTitle').textContent=y+'年 '+(m+1)+'月';
  const frag=document.createDocumentFragment();
  const first=new Date(y,m,1).getDay();
  const days=new Date(y,m+1,0).getDate();
  for(let i=0;i<first;i++){ const c=document.createElement('div'); c.className='cell blank'; frag.appendChild(c); }
  for(let dnum=1;dnum<=days;dnum++){
    const ds=fmtKey(new Date(y,m,dnum));
    const day=await getDay(ds);
    const count=(day.murmurs?day.murmurs.length:0)+(day.reflection?1:0);
    // 記録の件数に応じて栞紅を濃く（色は css の .cell.lv1〜lv4）
    const lv = count===0?0 : count<=1?1 : count<=3?2 : count<=5?3 : 4;
    const cell=document.createElement('div');
    cell.className='cell'+(count?' has lv'+lv:'')+(ds===todayKey?' today':'')+(ds===detailDay?' sel':'');
    cell.dataset.ds=ds;
    cell.innerHTML=`<div class="num">${dnum}</div>`;
    if(ds===todayKey) cell.setAttribute('aria-current','date');
    if(count){
      // 記録のある日は Tab で届き、Enter / Space でひらける
      cell.setAttribute('role','button'); cell.tabIndex=0;
      cell.setAttribute('aria-label', jpDateShort(ds)+(ds===todayKey?'・きょう':'')+'、記録 '+count+' 件');
      cell.onclick=()=>openDetail(ds);
    }
    frag.appendChild(cell);
  }
  if(token!==calToken) return;
  document.getElementById('calGrid').replaceChildren(frag);
  const leg=document.getElementById('calLegend');
  if(leg && !leg.dataset.built){
    leg.innerHTML='<span>少ない</span><div class="cl-cells" aria-hidden="true">'+[0,1,2,3,4].map(l=>`<i class="l${l}"></i>`).join('')+'</div><span>多い</span>';
    leg.dataset.built='1';
  }
  await updateEnikkiEntry();
  // 広い画面の 2 分割：絵日記表示中はその月の絵日記を、そうでなければ選択中の日（初期値は今日）を右側に
  if(isWide() && shell.getScreen()==='history'){
    if(enikkiMode){ renderEnikkiInto('histDate','histSub','histBody', calYMKey()); }
    else { if(!detailDay) detailDay=todayKey; openDetail(detailDay); }
  }
}

/* ============ detail sheet ============ */
// 日の詳細。ふだんは kit のシート、広い画面（1100px〜）の履歴では右側の欄に出す。
let detailKind='day';   // 詳細シートの中身：'day'（日の記録）か 'enikki'（月の絵日記・下絵）
async function openDetail(ds){
  detailDay=ds;
  const day=await getDay(ds);
  const sub=(day.murmurs.length)+' 件の呟き'+(day.reflection?' ・ 振り返りあり':'');
  let html='';
  // 振り返りを上、呟きを下に表示する。
  if(day.reflection){
    const rbadge=day.reflection.source==='hand'?'<span class="badge-hand">✎ 手書き</span>':'';
    const rlate=day.reflection.late?'<span class="badge-hand">あとから</span>':'';
    html+=`<div class="sb-section-label">振り返り${rbadge}${rlate}</div>`;
    html+=`<div class="sb-reflect">${escapeHtml(day.reflection.text)}</div>`;
  }
  const sentLetters=LETTERS.filter(l=>l.from===ds && l.text).sort((a,b)=>a.to<b.to?-1:1);
  if(sentLetters.length){
    html+=`<div class="sb-section-label${html?' sb-section-label--next':''}">伝言</div>`;
    sentLetters.forEach(l=>{
      const rep=(l.reply&&l.reply.text)?`<div class="sb-henji"><span class="sb-henji-meta">↩ ${escapeHtml(jpMD(l.reply.day||ds))}のわたしより、${l.kokoromi?'結果':'返事'}</span>${escapeHtml(l.reply.text)}</div>`:'';
      const kk=l.kokoromi?' <span class="badge-k">こころみ</span>':'';
      html+=`<div class="sb-dengon"><span class="sb-dengon-to">${escapeHtml(jpMD(l.to))}のわたしへ${kk}</span>${escapeHtml(l.text)}${rep}</div>`;
    });
  }
  if(day.murmurs.length){
    html+=`<div class="sb-section-label${html?' sb-section-label--next':''}">呟き</div>`;
    [...day.murmurs].sort((a,b)=>a.ts-b.ts).forEach(m=>{
      const badge=m.source==='hand'?'<span class="badge-hand">✎ 手書き</span>':'';
      const ech=(m.echoes||[]).map(e=>`<div class="sb-echo"><span class="sb-echo-meta">${escapeHtml(echoMeta(e, ds))}</span>${escapeHtml(e.text)}</div>`).join('');
      html+=`<div class="sb-murmur"><span class="t">${escapeHtml(m.time)}</span><span class="d">${m.kokoromi?ICO_BULB:ICO_BUBBLE}</span><span>${escapeHtml(m.text)}${badge}${ech}</span></div>`;
    });
  }
  if(!day.murmurs.length && !day.reflection && !sentLetters.length){ html='<div class="sb-empty">この日の記録はありません。</div>'; }
  // 広い画面の履歴：右側の詳細欄へ（シートは開かない）。日付を選んだら絵日記表示は解く
  if(isWide() && shell.getScreen()==='history'){
    enikkiMode=false;
    document.getElementById('histDate').textContent=jpDateShort(ds);
    document.getElementById('histSub').textContent=sub;
    const hb=document.getElementById('histBody');
    hb.innerHTML=html; hb.scrollTop=0;
    document.querySelectorAll('#calGrid .cell.sel').forEach(c=>c.classList.remove('sel'));
    const cell=document.querySelector('#calGrid .cell[data-ds="'+cssEsc(ds)+'"]');
    if(cell) cell.classList.add('sel');
    // 表示中の月の外の日はここではカレンダーを動かさない（月送りの閲覧を邪魔しないため）。
    // 矢印キーで月をまたいだときの追従は shiftDetailDay 側で行う。
    return;
  }
  document.getElementById('detailDate').textContent=jpDateShort(ds);
  document.getElementById('detailSub').textContent=sub;
  const body=document.getElementById('detailBody');
  body.innerHTML=html;
  body.scrollTop=0;
  detailKind='day';
  kit.openSheet('detailSheet');
}
// 詳細シートを左右スワイプで前後の日に切り替える（未来日は表示しない）。
function shiftDetailDay(n){
  if(!detailDay) return;
  const [y,m,d]=detailDay.split('-').map(Number);
  const dt=new Date(y,m-1,d); dt.setDate(dt.getDate()+n);
  const ds=fmtKey(dt);
  if(ds>todayKey) return;
  // 広い画面の履歴で月をまたいだら、カレンダーもその月へ（再描画の最後に openDetail が呼ばれる）
  if(isWide() && shell.getScreen()==='history'){
    const [yy,mm]=ds.split('-').map(Number);
    if(calMonth.getFullYear()!==yy || calMonth.getMonth()!==mm-1){
      detailDay=ds; enikkiMode=false;
      calMonth=new Date(yy,mm-1,1);
      renderCalendar();
      return;
    }
  }
  openDetail(ds);
}
function closeSheets(){ return kit.closeSheet(); }

/* ============ 月の絵日記 ============
   1ヶ月の記録をAIに渡して絵日記の画像を作ってもらい（共有→画像生成）、
   その画像を月の頁として貼っておく。保存は journal:enikki:YYYY-MM（月1枚）。
   クラウド同期の1ドキュメント1MB上限に収まるよう、取り込み時に縮小・JPEG化する。 */
const ENIKKI_M=['一','二','三','四','五','六','七','八','九','十','十一','十二'];
let enikkiMode=false;        // PCの履歴右欄が絵日記表示になっているか
let enikkiTarget=null;       // 再描画用 {dateId,subId,bodyId,ym}
let enikkiTab='auto';        // 今月・すんだ月のタブ：'duo'|'enikki'|'shitae'（'auto'=中身に合わせる）
let enikkiImportKind='enikki';   // 画像取り込みの宛先：絵日記か下絵か
function calYMKey(){ return calMonth.getFullYear()+'-'+String(calMonth.getMonth()+1).padStart(2,'0'); }
function pickEnikkiFile(kind){ enikkiImportKind=kind; document.getElementById('enikkiFile').click(); }
async function updateEnikkiEntry(){
  const es=document.getElementById('enikkiSub'); if(!es) return;
  const ym=calYMKey();
  const e=await getEnikki(ym);
  const s=await getShitae(ym);
  const hasE=!!(e&&e.img), hasS=!!(s&&s.img);
  const mLabel=(calMonth.getMonth()+1)+'月';
  if(ym>todayKey.slice(0,7)){
    es.textContent=hasS ? '下絵があります' : mLabel+'（未来）— 下絵はまだ白紙です';
  } else {
    es.textContent = hasE&&hasS ? '下絵と絵日記があります'
      : hasE ? 'この月の頁があります'
      : hasS ? '下絵があります・絵日記はまだ'
      : mLabel+'はまだ白紙です';
  }
}
// 画像＋全画面ビューアの配線
function wireEkImg(img,src){
  img.src=src; img.onclick=()=>openImg(src, img.alt);
  img.tabIndex=0; img.setAttribute('role','button'); img.setAttribute('aria-label', img.alt+'を大きく見る');
}
// 絵日記（すごした月の本描き）の頁
function renderEnikkiView(el,ym,e){
  el.innerHTML=`<img class="ek-img" alt="この月の絵日記">
    <div class="ek-foot"><span>${escapeHtml(jpMD(fmtKey(new Date(e.ts||Date.now()))))}に取り込み</span><span class="sp"></span>
    <button class="ek-act" data-a="rep" type="button">差し替える</button>
    <button class="ek-act warn" data-a="del" type="button">消す</button></div>`;
  wireEkImg(el.querySelector('.ek-img'), e.img);
  el.querySelector('[data-a="rep"]').onclick=()=>pickEnikkiFile('enikki');
  el.querySelector('[data-a="del"]').onclick=async()=>{
    const snap=await snapshotMonthImage('enikki', ym);
    if(!snap) return;
    await kit.undoable(()=>deleteEnikki(ym), ()=>restoreMonthImage('enikki', ym, snap), '絵日記を消しました', {after:refreshEnikkiUI});
  };
}
function renderEnikkiEmpty(el,ym,m){
  el.innerHTML=`<div class="ek-empty">
    <div class="big">${ENIKKI_M[m-1]}月の絵日記は、まだ白紙です</div>
    <div class="note">この月の記録から絵日記の画像を作って、ここに貼れます。<br>① この月をAIへ → ② 画像を作って保存 → ③ 取り込む</div>
    <button class="btn btn--primary btn--block" id="ekShare" type="button">この月をAIへ（共有）</button>
    <button class="btn btn--secondary btn--block" id="ekImport" type="button">画像を取り込む</button>
    <div class="ek-hint">画像が作れるAI（ChatGPT など）に共有し、できた絵日記画像を保存してから「画像を取り込む」で選んでください。取り込んだ画像は自動で軽く圧縮され、同期・バックアップにも含まれます。お願い文は設定の「AIへのお願い」で調整できます。</div>
  </div>`;
  el.querySelector('#ekShare').onclick=()=>shareEnikki(ym);
  el.querySelector('#ekImport').onclick=()=>pickEnikkiFile('enikki');
}
// 下絵（未来の月へのイメージ）の頁
function renderShitaeView(el,ym,s){
  el.innerHTML=`<img class="ek-img" alt="この月の下絵">
    <div class="ek-foot"><span>${escapeHtml(jpMD(fmtKey(new Date(s.ts||Date.now()))))}にえがいた${s.wish?'　願い：'+escapeHtml(s.wish):''}</span><span class="sp"></span>
    <button class="ek-act" data-a="rep" type="button">差し替える</button>
    <button class="ek-act warn" data-a="del" type="button">消す</button></div>`;
  wireEkImg(el.querySelector('.ek-img'), s.img);
  el.querySelector('[data-a="rep"]').onclick=()=>pickEnikkiFile('shitae');
  el.querySelector('[data-a="del"]').onclick=async()=>{
    const snap=await snapshotMonthImage('shitae', ym);
    if(!snap) return;
    await kit.undoable(()=>deleteShitae(ym), ()=>restoreMonthImage('shitae', ym, snap), '下絵を消しました', {after:refreshEnikkiUI});
  };
}
function renderShitaeEmpty(el,ym,s,m){
  const letters=LETTERS.filter(l=>l.to&&l.to.startsWith(ym)&&l.text);
  const mats=letters.map(l=>`・${escapeHtml(jpMD(l.to))}へ${l.kokoromi?'（こころみ）':''}：${escapeHtml(l.text)}`).join('<br>');
  el.innerHTML=`<div class="ek-empty">
    <div class="big">${ENIKKI_M[m-1]}月の下絵は、まだ白紙です</div>
    <div class="note">この月をどう過ごしたいか、絵にして貼っておけます。<br>月が過ぎたら、絵日記とならべて見比べられます。</div>
    ${mats?`<div class="ek-mat">いっしょにAIへ渡す、この月宛の文<br>${mats}</div>`:''}
    <textarea class="ek-wish-input" id="ekWish" placeholder="ひとことでいい。この月をどう過ごしたい?" aria-label="この月への願い"></textarea>
    <button class="btn btn--primary btn--block" id="skShare" type="button">この願いをAIへ（共有）</button>
    <button class="btn btn--secondary btn--block" id="skImport" type="button">画像を取り込む</button>
    <div class="ek-hint">画像が作れるAIに共有し、できた下絵の画像を保存してから「画像を取り込む」で選んでください。願いのひとことは画像といっしょに保存されます。</div>
  </div>`;
  // 願いの書きかけは月ごとに控える（共有・取り込みで保存されたら消す）
  const w=el.querySelector('#ekWish');
  const wdv=kit.draft.get('wish:'+ym);
  w.value=wdv!==null?wdv:((s&&s.wish)||'');
  kit.draft.bind(w, 'wish:'+ym, {base:()=>(s&&s.wish)||''});
  el.querySelector('#skShare').onclick=()=>shareShitae(ym, w.value.trim());
  el.querySelector('#skImport').onclick=()=>pickEnikkiFile('shitae');
}
// すんだ月の答え合わせ：えがいた下絵とすごした月をならべる
function renderEnikkiDuo(el,ym,s,e){
  el.innerHTML=`<div class="ek-duo">
    <div><div class="ek-lbl">えがいていた下絵</div><img class="ek-img" data-k="s" alt="この月の下絵"></div>
    <div><div class="ek-lbl">すごした月の絵日記</div><img class="ek-img" data-k="e" alt="この月の絵日記"></div>
  </div>
  ${s.wish?`<div class="ek-foot"><span>下絵の願い：${escapeHtml(s.wish)}</span></div>`:''}`;
  wireEkImg(el.querySelector('[data-k="s"]'), s.img);
  wireEkImg(el.querySelector('[data-k="e"]'), e.img);
}
async function renderEnikkiInto(dateId,subId,bodyId,ym){
  if(enikkiTarget&&enikkiTarget.ym!==ym) enikkiTab='auto';   // 月が変わったらタブは中身に合わせ直す
  enikkiTarget={dateId,subId,bodyId,ym};
  const [y,m]=ym.split('-').map(Number);
  const last=new Date(y,m,0).getDate();
  const curYM=todayKey.slice(0,7);
  const e=await getEnikki(ym);
  const s=await getShitae(ym);
  const hasE=!!(e&&e.img), hasS=!!(s&&s.img);
  const dateEl=document.getElementById(dateId);
  const body=document.getElementById(bodyId);
  document.getElementById(subId).textContent=`${y}.${m}.1 – ${m}.${last}`;
  // 未来の月：下絵だけ
  if(ym>curYM){
    dateEl.textContent=ENIKKI_M[m-1]+'月の下絵';
    if(hasS) renderShitaeView(body,ym,s); else renderShitaeEmpty(body,ym,s,m);
    body.scrollTop=0; return;
  }
  // 今月・すんだ月：下絵があるか今月ならタブで切り替え
  const showTabs=hasS||ym===curYM;
  dateEl.textContent=ENIKKI_M[m-1]+'月'+(showTabs?'':'の絵日記');
  let tab=enikkiTab;
  if(tab==='auto'||(tab==='duo'&&!(hasS&&hasE))) tab=(hasS&&hasE)?'duo':(hasS?'shitae':'enikki');
  let html='';
  if(showTabs){
    const defs=[];
    if(hasS&&hasE) defs.push(['duo','ならべて見る']);
    defs.push(['enikki', hasS&&hasE?'絵日記だけ':'絵日記']);
    defs.push(['shitae', hasS&&hasE?'下絵だけ':'下絵']);
    html=`<div class="ek-tabs" role="group" aria-label="見るもの">`+defs.map(d=>`<button type="button" class="ek-tab${d[0]===tab?' on':''}" aria-pressed="${d[0]===tab?'true':'false'}" data-tab="${d[0]}">${d[1]}</button>`).join('')+`</div>`;
  }
  body.innerHTML=html+'<div id="ekInner"></div>';
  body.querySelectorAll('.ek-tab').forEach(b=>b.onclick=()=>{ enikkiTab=b.dataset.tab; renderEnikkiInto(dateId,subId,bodyId,ym); });
  const inner=body.querySelector('#ekInner');
  if(tab==='duo') renderEnikkiDuo(inner,ym,s,e);
  else if(tab==='shitae'){ hasS?renderShitaeView(inner,ym,s):renderShitaeEmpty(inner,ym,s,m); }
  else { hasE?renderEnikkiView(inner,ym,e):renderEnikkiEmpty(inner,ym,m); }
  body.scrollTop=0;
}
async function refreshEnikkiUI(){
  if(enikkiTarget) await renderEnikkiInto(enikkiTarget.dateId,enikkiTarget.subId,enikkiTarget.bodyId,enikkiTarget.ym);
  await updateEnikkiEntry();
}
async function openEnikki(){
  const ym=calYMKey();
  if(isWide()){
    enikkiMode=true;
    document.querySelectorAll('#calGrid .cell.sel').forEach(c=>c.classList.remove('sel'));
    await renderEnikkiInto('histDate','histSub','histBody', ym);
  } else {
    await renderEnikkiInto('detailDate','detailSub','detailBody', ym);
    detailKind='enikki';
    kit.openSheet('detailSheet');
  }
}
// 1ヶ月の記録＋お願い文をAIアプリへ（うつろいと同じ共有→保険でコピーも）
async function shareEnikki(ym){
  const [y,m]=ym.split('-').map(Number);
  const arr=await gatherRange(`${ym}-01`, fmtKey(new Date(y,m,0)));
  const dn=digestArr(arr, LETTERS);
  if(!dn.trim()){ toast('この月に記録がありません'); return; }
  const text=enikkiRequest(settings, ym, dn);
  await shareText(text);
}
// 下絵：願いのひとこと＋その月宛の文をAIへ。願いは控えておき、画像取り込み時に一緒に保存する
async function shareShitae(ym,wish){
  const letters=LETTERS.filter(l=>l.to&&l.to.startsWith(ym)&&l.text);
  if(!wish&&!letters.length){ toast('願いをひとこと書いてください'); return; }
  await keepShitaeWish(ym, wish);
  kit.draft.clear('wish:'+ym);
  const text=shitaeRequest(settings, ym, wish, letters);
  await shareText(text);
}
// 共有（保険でクリップボードにも）
async function shareText(text){
  try{ await navigator.clipboard.writeText(text); }catch(e){}
  try{
    if(navigator.share) await navigator.share({text});
    else toast('お願い文をコピーしました。AIアプリに貼り付けてください');
  }catch(e){}
}
async function importEnikkiFile(file){
  const ym=(enikkiTarget&&enikkiTarget.ym)||calYMKey();
  try{
    toast('取り込んでいます…');
    const img=await compressEnikkiImage(file);
    if(enikkiImportKind==='shitae'){
      const wEl=document.getElementById('ekWish');
      await saveEnikkiImage(ym, 'shitae', img, wEl&&wEl.value.trim());
      kit.draft.clear('wish:'+ym);
      toast('下絵を貼りました');
    } else {
      await saveEnikkiImage(ym, 'enikki', img);
      toast('絵日記を貼りました');
    }
    await refreshEnikkiUI();
  }catch(e){ console.warn('[fumi] enikki import failed:',e); toast('画像を読み込めませんでした'); }
}

/* ============ settings ============ */
async function loadSettings(){
  await loadSettingsData();
  renderAngleList();
  const remTog=document.getElementById('remToggle');
  remTog.setAttribute('aria-checked', settings.rem?'true':'false');
  // 入力中の欄は、描き直し（同期の受信など）で上書きしない
  const put=(id,v)=>{ const el=document.getElementById(id); if(el&&document.activeElement!==el&&el.value!==v) el.value=v; };
  put('remTime', settings.remTime);
  document.getElementById('remTimeRow').hidden=!settings.rem;
  put('setPromptDraft', settings.promptDraft);
  put('setPromptWeek', settings.promptWeek);
  put('setPromptMonth', settings.promptMonth);
  put('setPromptCustom', settings.promptCustom);
  put('setPromptEnikki', settings.promptEnikki);
  put('setPromptShitae', settings.promptShitae);
}

// 設定：読み解きの角度（プロンプト集）の一覧を組み立てる。名前・本文は変更確定時に保存。
function renderAngleList(){
  const wrap=document.getElementById('angleList');
  if(!wrap) return;
  const sub=document.getElementById('accAngleSub');
  if(sub) sub.textContent=(settings.anglePrompts||[]).length? (settings.anglePrompts.length+'件') : '';
  // 名前・本文を書いている途中は、描き直し（同期の受信など）で上書きしない
  if(wrap.contains(document.activeElement)&&kit.isTextField(document.activeElement)) return;
  const openIds=new Set([...wrap.querySelectorAll('details[open]')].map(d=>d.dataset.id));
  wrap.innerHTML='';
  (settings.anglePrompts||[]).forEach(a=>{
    const div=document.createElement('details');
    div.className='angle-acc angle-item';
    div.dataset.id=a.id;
    if(openIds.has(a.id)) div.open=true;
    div.innerHTML=`
      <summary><span class="a-title"></span></summary>
      <div class="a-body">
        <input class="pf-name" placeholder="角度の名前" aria-label="角度の名前">
        <textarea class="pf-input" rows="4" placeholder="AIへのお願いを書く" aria-label="AIへのお願い"></textarea>
        <button class="angle-del" type="button">消す</button>
      </div>`;
    const nameEl=div.querySelector('.pf-name'), textEl=div.querySelector('.pf-input');
    const title=div.querySelector('.a-title');
    title.textContent=a.name;
    nameEl.value=a.name;
    textEl.value=a.text;
    // 保存のときは、いまの設定から id で引き直す（同期の受信で設定が入れ替わっていても、書いた内容を落とさない）
    const cur=()=>(settings.anglePrompts||[]).find(x=>x.id===a.id);
    nameEl.addEventListener('change',async()=>{ const c=cur(); if(!c) return; c.name=nameEl.value.trim()||c.name; nameEl.value=c.name; title.textContent=c.name; await saveSettings(); toast('角度を保存しました'); });
    textEl.addEventListener('change',async()=>{ const c=cur(); if(!c) return; c.text=textEl.value.trim(); await saveSettings(); toast('角度を保存しました'); });
    div.querySelector('.angle-del').onclick=async()=>{
      const snap=snapshotAngle(a.id);
      if(!snap) return;
      await kit.undoable(async()=>{ if(utsuroiAngle===a.id) utsuroiAngle='base'; await removeAngle(a.id); },
        ()=>restoreAngle(snap), '角度を消しました', {after:()=>renderAngleList()});
    };
    wrap.appendChild(div);
  });
}

async function exportRange(){
  let from=document.getElementById('exFrom').value, to=document.getElementById('exTo').value;
  if(!from||!to){ toast('期間を選んでください'); return; }
  if(from>to){ const t=from; from=to; to=t; }
  const res=await buildExportMd(from,to);
  if(!res.hasContent){ toast('この期間に記録がありません'); return; }
  try{
    const blob=new Blob([res.text],{type:'text/markdown;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url; a.download=exportFileName(from,to);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    toast('書き出しました');
  }catch(e){
    try{ await navigator.clipboard.writeText(res.text); toast('保存できない環境のためコピーしました'); }
    catch(e2){ toast('書き出しに失敗しました'); }
  }
}

/* ============ JSON backup / restore（§8.5・最後の砦） ============ */
async function saveBackup(){
  const backup = await buildBackup();
  if(!Object.keys(backup.data).length){ toast('バックアップする記録がありません'); return; }
  const json = JSON.stringify(backup);
  const fname = backupFileName();
  try{
    const blob=new Blob([json],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=url; a.download=fname;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    try{ localStorage.setItem('fumi:lastBackupAt', String(Date.now())); }catch(e){}   // 「まっさらに」の確認で見せる（端末の中だけの控え）
    toast('バックアップを保存しました');
    return true;
  }catch(e){
    try{ await navigator.clipboard.writeText(json); toast('保存できない環境のためコピーしました'); }
    catch(e2){ toast('バックアップに失敗しました'); }
  }
}
async function onRestoreFile(file){
  let raw;
  try{ raw=await file.text(); }
  catch(e){ toast('JSON を読み取れませんでした'); return; }
  const r=readBackup(raw);
  if(r.error==='json'){ toast('JSON を読み取れませんでした'); return; }
  if(r.error==='notfumi'){ toast('文のバックアップではないようです'); return; }
  if(r.error==='newer'){ toast('新しいバージョンのバックアップです。アプリを更新してください'); return; }
  const obj=r.obj, legacy=r.legacy;
  const keys=Object.keys(obj.data);
  const days=keys.filter(k=>k.startsWith('journal:day:')).length;
  const when=obj.exportedAt?('（'+jpDateShort(fmtKey(new Date(obj.exportedAt)))+' 書き出し）'):'';
  let desc;
  if(legacy){
    desc=`別アプリのバックアップを変換して、${days} 日分（呟き ${legacy.messages} 件・振り返り ${legacy.reflections} 件）${when}を取り込みます。`;
    if(legacy.skippedRecords) desc+=` 睡眠・歩数の記録 ${legacy.skippedRecords} 件は対応する項目がないため取り込みません。`;
  } else {
    desc=`${days} 日分の記録${when}を取り込みます。`;
  }
  // 危険な操作なので確認を挟む（結果を具体的に書いたボタン。Esc・背面・「やめる」で何もしない）
  const mode=await kit.confirmDialog({
    title:'バックアップから復元',
    body:desc,
    note:'「上書き」は今ある記録をすべて置き換えます。取り消せません。',
    actions:[
      {label:'マージして取り込む（おすすめ）', value:'merge', kind:'primary'},
      {label:'全部を上書きする', value:'overwrite', kind:'secondary'}
    ]
  });
  if(mode) await applyRestore(obj, mode);
}
async function applyRestore(obj, mode){
  await restoreData(obj, mode);
  await closeSheets();
  // 画面を作り直す（伝言は旧形式の吸収も含めて読み直す）
  await loadLetters();
  await absorbToTomorrow();
  await loadSettings();
  await renderDay(true);
  await refreshMeta();
  const s=shell.getScreen();
  if(s==='history') renderCalendar();
  if(s==='utsuroi') renderUtsuroi();
  if(s==='fubako') renderFubako();
  toast(mode==='overwrite'?'上書きで復元しました':'マージして復元しました');
}
// 「まっさらに」：不可逆で稀な操作なので、消える量を見せて確認する
async function confirmResetData(){
  const n=await countDays();
  let last='';
  try{ const t=Number(localStorage.getItem('fumi:lastBackupAt')); if(t) last=jpDateShort(fmtKey(new Date(t))); }catch(e){}
  const ok=await kit.confirmDialog({
    title:'日々の記録を、すべて消しますか',
    body:n+' 日分の呟きと振り返りが消えます。もとに戻せません。\n届いた文・文箱・読み解き・絵日記・設定は残ります。',
    note:last?('この端末で最後にバックアップを保存したのは '+last+' です。'):'この端末では、まだバックアップを保存していません。',
    actions:[
      {label:'先にバックアップを保存する', kind:'secondary', run:async({setNote})=>{ if(await saveBackup()) setNote('いま、バックアップを保存しました。'); }},
      {label:n+' 日分をすべて消す', value:'reset', kind:'secondary'}
    ]
  });
  if(ok!=='reset') return;
  await resetDays();
  await closeSheets();
  await renderDay(true); await refreshMeta();
  if(shell.getScreen()==='history') renderCalendar();
  toast('まっさらにしました');
}
// 「プロンプトを既定に戻す」：書き換えた内容が消えるので確認し、戻したあとも取り消せるようにする
async function confirmResetPrompts(){
  const ok=await kit.confirmDialog({
    title:'プロンプトを既定に戻しますか',
    body:'AIへのお願い 6 つと、読み解きの角度の一覧が、はじめの内容に戻ります。書き換えた文や足した角度は消えます。',
    actions:[{label:'既定に戻す', value:'reset', kind:'secondary'}]
  });
  if(ok!=='reset') return;
  const snap=snapshotPrompts();
  const after=async()=>{ await loadSettings(); if(shell.getScreen()==='utsuroi') renderUtsuroi(); };
  await kit.undoable(async()=>{ resetPromptsToDefault(); await saveSettings(); }, ()=>restorePrompts(snap), 'プロンプトを既定に戻しました', {after});
}

/* ============ AI 共有シート ============ */
let bridgeCb=null;
function openBridge(opts){
  bridgeCb=opts.onResult||null;
  document.getElementById('impTitle').textContent=opts.title||'AIに送る';
  document.getElementById('impSub').textContent=opts.sub||'AIアプリに送って、結果を貼り付け';
  const canShare=!!navigator.share;
  const ctx=opts.contextText||'';
  document.getElementById('importBody').innerHTML=`
    <div class="imp-label">AIへのお願い（編集できます）</div>
    <textarea class="imp-textarea imp-textarea--prompt" id="bridgePrompt" aria-label="AIへのお願い">${escapeHtml(opts.prompt||'')}</textarea>
    ${ctx?`<div class="imp-label">いっしょに送る内容</div><div class="bridge-context">${escapeHtml(ctx)}</div>`:''}
    <div class="share-row">
      <button class="r-action" id="bShare" type="button"${canShare?'':' hidden'}>AIアプリに共有</button>
      <button class="r-action" id="bCopy" type="button">まとめてコピー</button>
    </div>
    <div class="ai-note">共有先のAIアプリ（Claude / ChatGPT / Gemini など）で実行し、返ってきた文章をコピーして戻ってきてください。</div>
    <div class="imp-divider">結果を貼り付け</div>
    <textarea class="imp-textarea" id="bPaste" placeholder="${escapeHtml(opts.placeholder||'ここにAIの文章を貼り付け')}" aria-label="AIの文章を貼り付け"></textarea>
    <button class="imp-confirm" id="bConfirm" type="button" data-primary disabled>${escapeHtml(opts.confirmLabel||'反映する')}</button>`;
  const payload=()=>document.getElementById('bridgePrompt').value + (ctx?('\n\n'+ctx):'');
  document.getElementById('bShare').onclick=async()=>{
    const text=payload();
    // §6: 共有時もお願いは常にクリップボードへ（共有先がテキストを落としても貼れるように）
    try{ await navigator.clipboard.writeText(text); }catch(e){}
    try{ if(navigator.share){ await navigator.share({text}); } else { toast('まとめてコピーしました'); } }catch(e){}
  };
  document.getElementById('bCopy').onclick=async()=>{
    try{ await navigator.clipboard.writeText(payload()); toast('まとめてコピーしました'); }catch(e){ toast('コピーできませんでした'); }
  };
  const paste=document.getElementById('bPaste'), conf=document.getElementById('bConfirm');
  // 貼り付けた文は、反映するまで控えておく（シートを閉じても消えない）
  const dkey=opts.draftKey||null;
  if(dkey){ const dv=kit.draft.get(dkey); if(dv!==null) paste.value=dv; kit.draft.bind(paste, dkey); }
  const upd=()=>conf.disabled=!paste.value.trim(); paste.addEventListener('input',upd); upd();
  conf.onclick=()=>{ const t=paste.value.trim(); if(!t) return; const cb=bridgeCb; bridgeCb=null; if(dkey) kit.draft.clear(dkey); closeSheets(); if(cb) cb(t); };
  kit.openSheet('importSheet');
  document.getElementById('importBody').scrollTop=0;
}
function insightHTML(text){
  return `<div class="u-review"><div class="u-insight md">${mdToHtml(text)}</div>
    <div class="u-actrow">
      <button class="u-regen" id="uRegen">AIに送り直す</button>
      <button class="u-keep" id="uKeep" type="button"><svg viewBox="0 0 24 24"><path d="M3 8l9-4.5L21 8v9.5A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z"/><path d="M3 8h18"/></svg>文箱に仕舞う</button>
    </div></div>`;
}

/* ============ 呟きの横断検索 ============
   呟き画面の日付バーの虫めがねから。すべての日の呟き（追伸・結果も含む）を
   ことばで探し、結果をタップするとその日へ移動して該当の呟きを一瞬光らせる。 */
let msearchOpen=false;
function toggleMurmurSearch(open){
  msearchOpen=open;
  document.getElementById('msearchRow').style.display=open?'flex':'none';
  document.getElementById('msearchResults').style.display=open?'block':'none';
  document.getElementById('murmurBody').style.display=open?'none':'block';
  document.getElementById('murmurSearchBtn').setAttribute('aria-pressed', open?'true':'false');
  if(open){ renderMurmurSearch(); document.getElementById('msearchInput').focus(); }
  else { document.getElementById('msearchInput').value=''; document.getElementById('msearchInput').blur(); }
}
async function renderMurmurSearch(){
  const box=document.getElementById('msearchResults');
  const q=document.getElementById('msearchInput').value.trim();
  if(!q){ box.innerHTML='<div class="fb-empty">ことばを入れると、すべての日の呟きから探します。</div>'; return; }
  const LIMIT=100;
  const hits=await searchMurmurs(q, LIMIT);
  if(!hits.length){ box.innerHTML='<div class="fb-empty">見つかりませんでした。</div>'; return; }
  box.innerHTML=`<div class="ms-count">${hits.length}件${hits.length>=LIMIT?'（新しい方から'+LIMIT+'件まで）':''}</div>`+
    hits.map(h=>`
    <div class="ms-item" data-ds="${escapeHtml(h.ds)}" data-id="${escapeHtml(h.m.id)}" role="button" tabindex="0">
      <div class="ms-meta">${escapeHtml(jpDateShort(h.ds))}　${escapeHtml(h.m.time||'')}${h.m.kokoromi?'　<span class="ms-kk">こころみ</span>':''}</div>
      <div class="ms-text">${msHighlight(h.m.text,q)}</div>
      ${h.echoHits.map(e=>`<div class="ms-echo">${e.result?'結果':'追伸'}：${msHighlight(e.text,q)}</div>`).join('')}
    </div>`).join('');
  // Enter / Space は kit が click に変える（role="button"）
  box.querySelectorAll('.ms-item').forEach(it=>{ it.onclick=()=>jumpToMurmur(it.dataset.ds, it.dataset.id); });
}
// 祖先を巻き込まず、指定のスクロール容器の中だけで要素を中央に出す。
// scrollIntoView はスクロール可能な祖先すべて（overflow:hidden の .app 枠まで）を
// 動かしてしまい、上のバーが消えて画面外のシートが覗く崩れを起こすため使わない。
function scrollIntoContainer(container, el, smooth){
  if(!container||!el) return;
  const top=el.getBoundingClientRect().top - container.getBoundingClientRect().top
    + container.scrollTop - (container.clientHeight - el.clientHeight)/2;
  container.scrollTo({top:Math.max(0,top), behavior:smooth?'smooth':'auto'});
}
async function jumpToMurmur(ds,id){
  toggleMurmurSearch(false);
  await shell.setDay(ds);
  await shell.settled();
  // その日の描画が済んでから、該当の呟きへスクロールして一瞬光らせる
  const el=document.querySelector('#murmurFeed .murmur[data-id="'+cssEsc(id)+'"]');
  scrollIntoContainer(document.getElementById('screen-murmur'), el, !matchMedia('(prefers-reduced-motion: reduce)').matches);
  if(el){
    el.classList.add('found');
    setTimeout(()=>el.classList.remove('found'),1800);
  }
}

/* ============ 文箱（ふばこ） ============
   AIからもらった読み解き・解析を「届いた便り」として仕舞う5つ目のタブ。
   うつろいの読み解きは期間キャッシュで流れて消えるため、残したいものをここへ。
   保存は journal:fubako（配列・同期とバックアップの対象）。 */
let fubakoQuery='';
async function renderFubako(){
  const list=document.getElementById('fbList'); if(!list) return;
  let arr=[...await getFubako()].sort((a,b)=>(b.ts||0)-(a.ts||0));
  const q=fubakoQuery.trim();
  if(q) arr=arr.filter(n=>((n.title||'')+'\n'+(n.text||'')+'\n'+(n.from||'')).includes(q));
  if(!arr.length){
    list.innerHTML=`<div class="fb-empty">${q?'見つかりませんでした。':'文箱は、まだ空です。<br>うつろいの読み解きの下の「文箱に仕舞う」か、<br>右上の＋から貼り付けて仕舞えます。'}</div>`;
    return;
  }
  list.innerHTML=arr.map(n=>`
    <div class="fb-card" data-id="${escapeHtml(n.id)}" role="button" tabindex="0">
      <div class="fb-top"><span class="fb-title">${escapeHtml(n.title||fubakoTitleOf(n.text))}</span><span class="fb-date">${escapeHtml(jpMD(fmtKey(new Date(n.ts||Date.now()))))}</span></div>
      ${n.from?`<span class="fb-from">${escapeHtml(n.from)}</span>`:''}
      <div class="fb-body">${escapeHtml(mdStrip(n.text||''))}</div>
    </div>`).join('');
  // Enter / Space は kit が click に変える（role="button"）
  list.querySelectorAll('.fb-card').forEach(c=>{ c.onclick=()=>openFubakoNote(c.dataset.id); });
}
function openFubakoSheet(opts){ kit.openSheet('fubakoSheet', opts); }
// 便りをひらく（全文＋なおす・消す）
async function openFubakoNote(id){
  const n=(await getFubako()).find(x=>x.id===id); if(!n) return;
  document.getElementById('fbTitle').textContent=n.title||fubakoTitleOf(n.text);
  document.getElementById('fbMeta').textContent=[n.from, jpMD(fmtKey(new Date(n.ts||Date.now())))+'に仕舞った'].filter(Boolean).join(' ・ ');
  const body=document.getElementById('fbBody');
  body.innerHTML=`<div class="fb-full md">${mdToHtml(n.text||'')}</div>
    <div class="fb-acts">
      <button class="ek-act" id="fbEdit" type="button">なおす</button>
      <button class="ek-act warn" id="fbDel" type="button">消す</button>
    </div>`;
  body.querySelector('#fbEdit').onclick=()=>openFubakoEditor(n);
  body.querySelector('#fbDel').onclick=async()=>{
    const snap=await snapshotFubakoNote(id);
    if(!snap) return;
    await closeSheets();
    await kit.undoable(()=>deleteFubakoNote(id), ()=>restoreFubakoNote(snap), '便りを消しました', {after:()=>renderFubako()});
  };
  openFubakoSheet();
  body.scrollTop=0;
}
// 仕舞う（新規=貼り付け・題は1行目から）／なおす（題と本文を編集）
function openFubakoEditor(n){
  const isNew=!n;
  document.getElementById('fbTitle').textContent=isNew?'文箱に仕舞う':'便りをなおす';
  document.getElementById('fbMeta').textContent=(n&&n.from)||'';
  const body=document.getElementById('fbBody');
  body.innerHTML=`
    <input class="fb-title-input" id="fbTitleIn" placeholder="題" aria-label="題" ${isNew?'hidden':''}>
    <textarea class="fb-edit" id="fbText" placeholder="AIの解析をここに貼り付け" aria-label="本文"></textarea>
    ${isNew?'<div class="pf-hint fb-edit-hint">1行目が題になります（あとで直せます）</div>':''}
    <button class="btn btn--primary btn--block fb-save" id="fbSave" type="button" data-primary>仕舞う</button>`;
  const ti=body.querySelector('#fbTitleIn'), tx=body.querySelector('#fbText');
  if(n){ ti.value=n.title||''; tx.value=n.text||''; }
  // 書きかけは便りごとに控える（シートを閉じても消えない。仕舞ったら消す）
  const dk='fubako:'+(n?n.id:'new');
  const dv=kit.draft.get(dk); if(dv!==null) tx.value=dv;
  const tv=kit.draft.get(dk+':title'); if(tv!==null) ti.value=tv;
  kit.draft.bind(tx, dk, {base:()=>(n&&n.text)||''});
  kit.draft.bind(ti, dk+':title', {base:()=>(n&&n.title)||''});
  body.querySelector('#fbSave').onclick=async()=>{
    const text=tx.value.trim();
    if(!text){ toast('本文が空です'); return; }
    const title=ti.value.trim()||fubakoTitleOf(text);
    const note=n?{...n, title, text}:newFubakoNote(title, text, '');
    await saveFubakoNote(note);
    kit.draft.clear(dk); kit.draft.clear(dk+':title');
    toast('文箱に仕舞いました'); closeSheets(); renderFubako();
  };
  openFubakoSheet(isNew?{focus:tx}:undefined);
}
// うつろいから1タップで仕舞う（出典＝期間・角度の名前つき）
async function keepInsightToFubako(text){
  const angle=currentAngle();
  const from='うつろい・'+periodLabel()+(angle?'（'+angle.name+'）':'');
  await saveFubakoNote(newFubakoNote(fubakoTitleOf(text), text, from));
  toast('文箱に仕舞いました');
}
/* ============ image viewer ============ */
function openImg(src, alt){ kit.openViewer(src, alt); }

/* ============ utsuroi (insights) ============ */
function customRange(){
  let from=document.getElementById('uFrom').value, to=document.getElementById('uTo').value;
  if(!from||!to) return null;
  if(from>to){ const t=from; from=to; to=t; }
  return {from,to};
}
// 選択中の角度（'base' のときは null）。削除済みの角度が残っていたら base に戻す。
function currentAngle(){
  if(utsuroiAngle==='base') return null;
  const a=(settings.anglePrompts||[]).find(x=>x.id===utsuroiAngle);
  if(!a) utsuroiAngle='base';
  return a||null;
}
function cacheKey(){
  return insightKey(utsuroiPeriod, utsuroiAngle, utsuroiPeriod==='custom'?customRange():null);
}
function periodLabel(){
  if(utsuroiPeriod==='week') return '今週';
  if(utsuroiPeriod==='month') return '今月';
  const r=customRange();
  return r?`${r.from.replaceAll('-','/')} 〜 ${r.to.replaceAll('-','/')}`:'この期間';
}
function genButtonHTML(){
  const lbl=(utsuroiPeriod==='custom'?'この期間':periodLabel())+'をAIに読み解いてもらう';
  return `<button class="u-gen" id="uGen">
    <svg class="sp" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>
    <span>${escapeHtml(lbl)}</span></button>
    <div class="ai-note ai-note--center">記録をAIアプリに送り、返ってきた読み解きを貼り付けて保存します。</div>`;
}
async function generateUtsuroi(){
  let arrNow, ctxPrev='', label=periodLabel();
  if(utsuroiPeriod==='custom'){
    const r=customRange();
    if(!r){ toast('期間を選んでください'); return; }
    arrNow=await gatherRange(r.from,r.to);
  }else{
    const days=utsuroiPeriod==='week'?7:30;
    arrNow=await gatherPeriod(days,0);
    const prev=await gatherPeriod(days,days);
    const dp=digestArr(prev, LETTERS);
    const plabel=utsuroiPeriod==='week'?'1週間':'1か月';
    ctxPrev=`\n\n【その前の${plabel}】\n${dp||'（記録なし）'}`;
  }
  const dn=digestArr(arrNow, LETTERS);
  if(!dn.trim()){ toast('この期間に記録がありません'); return; }
  // 角度が選ばれていればそのプロンプト、きほんは期間ごとの既定プロンプト
  const angle=currentAngle();
  if(angle && !angle.text.trim()){ toast('この角度のプロンプトが空です。設定で書いてください'); return; }
  const promptText = insightPrompt(settings, utsuroiPeriod, angle);
  openBridge({
    title:label+'の読み解き'+(angle?'（'+angle.name+'）':''),
    sub:'記録をAIに送って、読み解きを貼り付け',
    prompt:promptText,
    contextText:`【${label}の記録】\n${dn}${ctxPrev}`,
    confirmLabel:'読み解きを保存',
    placeholder:'AIの読み解きを貼り付け',
    draftKey:'bridge:insight:'+(cacheKey()||''),
    onResult:async(text)=>{
      const k=cacheKey();
      await saveInsight(k, text);
      renderUtsuroi();
    }
  });
}
// 「読み解きの角度」セレクトを組み立てる。角度が未登録なら行ごと隠す。
function renderAngleSelect(){
  const row=document.getElementById('uAngleRow'), sel=document.getElementById('uAngle');
  if(!row||!sel) return;
  const list=settings.anglePrompts||[];
  if(!list.length){ row.style.display='none'; utsuroiAngle='base'; return; }
  row.style.display='flex';
  currentAngle();   // 削除済みの角度なら base に戻す
  sel.innerHTML='<option value="base">きほんの読み解き</option>'+
    list.map(a=>`<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)}</option>`).join('');
  sel.value=utsuroiAngle;
}
async function renderUtsuroi(){
  const seg=document.getElementById('uSeg');
  [...seg.children].forEach(b=>{ const on=b.dataset.p===utsuroiPeriod; b.classList.toggle('sel',on); b.setAttribute('aria-pressed',on?'true':'false'); });
  document.getElementById('uRange').style.display = utsuroiPeriod==='custom' ? 'flex' : 'none';
  renderAngleSelect();
  const area=document.getElementById('uReviewArea');
  let arr;
  if(utsuroiPeriod==='custom'){
    const r=customRange();
    if(!r){ area.innerHTML='<div class="u-empty"><span class="big">期間を選んでください</span>開始日と終了日を選ぶと、読み解けます。</div>'; return; }
    arr=await gatherRange(r.from,r.to);
  }else{
    arr=await gatherPeriod(utsuroiPeriod==='week'?7:30,0);
  }
  const hasData=arr.some(o=>o.day.murmurs.length||o.day.reflection);
  if(!hasData){
    area.innerHTML='<div class="u-empty"><span class="big">この期間に記録がありません</span>呟きや振り返りがたまると、ここでAIに読み解いてもらえます。</div>';
    return;
  }
  const k=cacheKey();
  const cached=await getInsight(k);
  if(cached && cached.text!==undefined){
    area.innerHTML=insightHTML(cached.text);
    const rg=document.getElementById('uRegen'); if(rg) rg.onclick=generateUtsuroi;
    const kp=document.getElementById('uKeep'); if(kp) kp.onclick=()=>keepInsightToFubako(cached.text);
  }
  else { area.innerHTML=genButtonHTML(); document.getElementById('uGen').onclick=generateUtsuroi; }
}

/* ============ シェルからの知らせ（js/ui/shell.js） ============ */
// 画面が切り替わった：その画面の中身を描く
kit.bus.on('screen:changed', async({screen})=>{
  if(screen==='reflect'){ await renderGathered(); await loadReflection({enter:true}); }
  if(screen==='history'){ await renderCalendar(); }
  if(screen==='utsuroi'){ await renderUtsuroi(); }
  if(screen==='fubako'){ await renderFubako(); }
});
// 選択日が変わった（passive＝日は同じで、描き直しだけ）
kit.bus.on('day:changed', ({passive})=>renderDay(!!passive));
// 「きょう」が変わった（日付をまたいだ）。このあと 'day:changed' が届く。
kit.bus.on('today:changed', async({today:now, prev, follow})=>{
  // 書きかけの呟きは「きょう」に付いていく（保存は押した瞬間の日付）
  if(follow) kit.draft.move('murmur:'+prev, 'murmur:'+now);
  if(heldDay&&nextDayKey(heldDay)<now) releaseHold();   // 書きつづけている間に、さらに日が進んだ
  if(!follow&&!heldDay&&murmurDay===prev&&shell.getDay()===prev){
    // 「きょう」を書いている途中で日付が変わった：この日を映している間は、書き始めたときのまま保つ
    // （伝言の欄・あて先・控えを付け替えない。文を出せば、この日から、書いたときのあて先へ出る）
    heldDay=prev;
  } else if(!heldDay){
    // 書きかけの伝言のうち、過ぎた日あてになったものは、新しい「あした」あてへ
    carryStaleDengonDrafts();
    if(dengonDest!=='tomorrow'&&dengonDest<=todayKey) dengonDest='tomorrow';
  }
  setDateLimits();
  await refreshMeta();
  if(shell.getScreen()==='history') await renderCalendar();
});
// ヘッダーの虫めがね・「/」キー：呟きの横断検索（ほかの画面からは呟き画面へ移ってひらく）
kit.bus.on('search:open', async()=>{
  if(shell.getScreen()!=='murmur'){ await shell.switchScreen('murmur'); toggleMurmurSearch(true); }
  else toggleMurmurSearch(!msearchOpen);
});
// N キー：呟きの入力欄へ
kit.bus.on('compose:focus', ()=>{ if(msearchOpen) toggleMurmurSearch(false); $id('murmurInput').focus(); });
// Esc：検索を閉じる → 行内の選択を解く
kit.bus.on('key:escape', ()=>{
  if(msearchOpen){ toggleMurmurSearch(false); return; }
  clearFeedSelection();
});
// ← →（履歴）：広い画面では右の欄の日を前後へ
kit.bus.on('key:arrow', ({dir})=>{ if(shell.getScreen()==='history'&&isWide()) shiftDetailDay(dir); });
// 日付に上限・下限のある入力欄を、いまの「きょう」に合わせる
function setDateLimits(){
  $id('destDate').min=writeTomorrowKey();
  ['uFrom','uTo','exFrom','exTo'].forEach(id=>{ $id(id).max=todayKey; });
}
// 書きかけがあるか（日付をまたいだとき、「きょう」へ自動で追従してよいかの判断に使う）
function isEditing(){
  if(document.querySelector('#murmurFeed .murmur.editing, #murmurFeed .murmur.tsn-editing')) return true;
  if(henjiOpenTo) return true;
  const a=document.activeElement;
  if(a&&(a.id==='reflectInput'||a.id==='dengonInput')&&a.value.trim()) return true;
  if(kit.draft.get('reflect:'+murmurDay)!==null) return true;
  if(kit.draft.keys().some(k=>k.startsWith('dengon:'))) return true;
  return false;
}

/* ============ mount（画面の取り付け） ============
   main.js が Store.init → サンプル掃除 → 伝言の読込 → 旧形式の吸収 を済ませてから呼ぶ。
   配線は 1 つずつ守って行う（どれかが失敗しても、残りと同期は生きる）。 */
export async function mount(){
  shell.setGuards({
    // 日めくり（スワイプ・← →）は、検索中と行内の入力中は受け付けない
    canFlipDay:()=>!msearchOpen && !document.querySelector('#murmurFeed .murmur.editing, #murmurFeed .murmur.tsn-editing'),
    isEditing
  });
  await loadSettings();
  await refreshMeta();

  // compose input（書きかけは日ごとに控える）
  const inp=$id('murmurInput');
  growCompose=kit.autoGrow(inp, {max:160});
  kit.draft.bind(inp, composeDraftKey);
  inp.addEventListener('input', updatePostBtn);
  $id('postBtn').onclick=postMurmur;

  // reflect（書きかけは日ごとに控える）
  const rIn=$id('reflectInput');
  growReflect=kit.autoGrow(rIn);
  kit.draft.bind(rIn, ()=>'reflect:'+murmurDay, {base:()=>reflectSaved});
  rIn.addEventListener('input',updateSaveBtn);
  $id('saveReflect').onclick=saveReflection;
  $id('aiDraftBtn').onclick=draftReflection;

  // 伝言（未来のわたしへ／過去のわたしから）
  const dgIn=$id('dengonInput');
  growDengon=kit.autoGrow(dgIn);
  dgIn.addEventListener('input',()=>{ saveDengonDraft(); updateSaveBtn(); });
  // あて先の選択（あした／日付をえらぶ）
  $id('destTomorrow').onclick=()=>setDengonDest('tomorrow');
  const destDate=$id('destDate');
  $id('destPick').onclick=()=>{ try{ destDate.showPicker?destDate.showPicker():destDate.click(); }catch(e){ destDate.click(); } };
  destDate.onchange=()=>{ if(destDate.value && destDate.value>=writeTomorrowKey()) setDengonDest(destDate.value); };
  // こころみの印
  $id('destKokoromi').onclick=()=>{ setDengonKokoromi(!dengonKokoromi); saveDengonDraft(); };
  // こころみのリレー（つづきを結ぶ）
  document.querySelectorAll('#relayRow .relay-chip').forEach(b=>{
    b.onclick=()=>relayKokoromi(parseInt(b.dataset.d,10));
  });
  $id('dgClosed').onclick=openDengon;   // Enter / Space は kit が click に変える（role="button"）
  // たたむ→再描画（次の未読の文があれば、続けて水引で届く）
  $id('dgFold').onclick=()=>{ if(henjiOpenTo) closeHenjiBox(); renderDengon(); };
  // 返事（往復書簡）
  $id('henjiBtn').onclick=openHenjiBox;
  $id('henjiEditBtn').onclick=openHenjiBox;
  $id('henjiCancel').onclick=closeHenjiBox;
  $id('henjiSave').onclick=saveHenji;
  const hjIn=$id('henjiInput');
  growHenji=kit.autoGrow(hjIn);
  kit.draft.bind(hjIn, ()=>henjiOpenTo?'henji:'+henjiOpenTo:null, {base:()=>{ const l=currentDengonLetter(); return (l&&l.reply&&l.reply.text)||''; }});
  $id('dgMini').onclick=()=>{ const w=$id('dengonLetter'); w.classList.remove('folded'); w.classList.add('open'); };

  // calendar nav
  $id('prevMonth').onclick=()=>{ calMonth.setMonth(calMonth.getMonth()-1); renderCalendar(); };
  $id('nextMonth').onclick=()=>{ calMonth.setMonth(calMonth.getMonth()+1); renderCalendar(); };
  // 幅が 2 分割の境をまたいだら、詳細の出し先（シート／右の欄）を合わせ直す
  matchMedia(WIDE).addEventListener('change', ()=>{
    if(shell.getScreen()!=='history') return;
    if(isWide()&&kit.sheetOpen('detailSheet')) closeSheets();
    renderCalendar();
  });

  // 月の絵日記：入口と画像の取り込み
  $id('enikkiEntry').onclick=openEnikki;
  const ekFile=$id('enikkiFile');
  ekFile.onchange=async()=>{ const f=ekFile.files[0]; ekFile.value=''; if(f) await importEnikkiFile(f); };

  // 文箱：＋で仕舞う・ことば検索
  $id('fbAdd').onclick=()=>openFubakoEditor(null);
  $id('fbSearch').addEventListener('input',e=>{ fubakoQuery=e.target.value; renderFubako(); });

  // 呟きの横断検索（ひらくのはヘッダーの虫めがね＝シェルの 'search:open'）
  $id('msearchClose').onclick=()=>toggleMurmurSearch(false);
  const msi=$id('msearchInput');
  msi.addEventListener('input',renderMurmurSearch);
  msi.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!e.isComposing){ e.stopPropagation(); toggleMurmurSearch(false); $id('murmurSearchBtn').focus(); } });

  // 詳細シート：左右スワイプ・← → で前後の日へ（絵日記の表示中は動かさない）
  const detail=$id('detailSheet');
  kit.swipe(detail, {canStart:()=>detailKind==='day', onSwipe:shiftDetailDay});
  detail.addEventListener('keydown',e=>{
    if(detailKind!=='day'||e.isComposing||kit.isTextField(e.target)) return;
    if(e.key==='ArrowLeft'){ e.preventDefault(); shiftDetailDay(-1); }
    else if(e.key==='ArrowRight'){ e.preventDefault(); shiftDetailDay(1); }
  });
  // 履歴のカレンダー：左右スワイプで前後の月へ
  kit.swipe(document.querySelector('.hist-cal'), {onSwipe:n=>{ calMonth.setMonth(calMonth.getMonth()+n); renderCalendar(); }});

  // utsuroi period toggle
  [...$id('uSeg').children].forEach(b=>{ b.type='button'; b.onclick=()=>{ utsuroiPeriod=b.dataset.p; renderUtsuroi(); }; });
  const uAgo=new Date(today); uAgo.setDate(uAgo.getDate()-6);
  $id('uFrom').value=fmtKey(uAgo);
  $id('uTo').value=todayKey;
  $id('uFrom').onchange=renderUtsuroi;
  $id('uTo').onchange=renderUtsuroi;

  // settings interactions
  const remTog=$id('remToggle');
  remTog.onclick=async()=>{
    settings.rem=!settings.rem;
    remTog.setAttribute('aria-checked', settings.rem?'true':'false');
    $id('remTimeRow').hidden=!settings.rem;
    await saveSettings();
  };
  $id('remTime').onchange=async(e)=>{ settings.remTime=e.target.value; await saveSettings(); toast('リマインドを '+settings.remTime+' に設定'); };

  // プロンプト編集（変更確定時に保存）
  const bindPrompt=(id,key)=>{
    const el=$id(id);
    el.addEventListener('change', async()=>{ el.value=setPrompt(key, el.value); await saveSettings(); toast('プロンプトを保存しました'); });
  };
  bindPrompt('setPromptDraft','promptDraft');
  bindPrompt('setPromptWeek','promptWeek');
  bindPrompt('setPromptMonth','promptMonth');
  bindPrompt('setPromptCustom','promptCustom');
  bindPrompt('setPromptEnikki','promptEnikki');
  bindPrompt('setPromptShitae','promptShitae');
  $id('resetPrompts').onclick=confirmResetPrompts;

  // 読み解きの角度（プロンプト集）：追加
  $id('addAngle').onclick=async()=>{
    const a=await addAngle();
    const active=document.activeElement; if(active&&active.blur) active.blur();
    renderAngleList();
    const last=[...document.querySelectorAll('#angleList .angle-item')].find(d=>d.dataset.id===a.id);
    if(last){ last.open=true; scrollIntoContainer(last.closest('.sheet-body'), last); last.querySelector('.pf-name').focus(); }
  };
  // うつろいの角度セレクト
  $id('uAngle').onchange=e=>{ utsuroiAngle=e.target.value; renderUtsuroi(); };

  $id('resetData').onclick=confirmResetData;

  // export
  const ago=new Date(today); ago.setDate(ago.getDate()-29);
  $id('exFrom').value=fmtKey(ago);
  $id('exTo').value=todayKey;
  $id('exportBtn').onclick=exportRange;
  setDateLimits();

  // backup / restore（JSON・丸ごと）
  $id('backupBtn').onclick=saveBackup;
  const restoreFile=$id('restoreFile');
  $id('restoreBtn').onclick=()=>restoreFile.click();
  restoreFile.onchange=e=>{ const f=e.target.files[0]; e.target.value=''; if(f) onRestoreFile(f); };

  // 最初の描画（選択日＝きょう）
  await renderDay(false);
}

/* ============ 同期（Firebase・任意）の表示 ============
   同期そのものは core/sync.js。ここは状態の表示（雲アイコン・設定の同期欄）と、
   他の端末の変更を受けたときの描き直しだけを持つ。 */
// 他端末の変更を受けて画面を作り直す（入力中の欄は上書きしない）
async function syncRefreshUI(){
  await loadLetters();
  await loadSettings();
  await refreshMeta();
  await renderDay(true);
  const s=shell.getScreen();
  if(s==='history') renderCalendar();
  if(s==='utsuroi') renderUtsuroi();
  if(s==='fubako') renderFubako();
}
// ヘッダーの雲アイコン：
// 'on'=同期完了/'syncing'=同期中（脈動）/'off'=未同期（斜線）/'wait'=準備中
// 見せるのは、同期中と「同期していたはずなのに、いまは同期できていない」ときだけ（ふだんは出さない）。
const SYNC_QUIET='fumi:syncQuiet';   // 自分でログアウトした端末では、雲を出さない（端末の中だけの控え）
function syncExpected(){
  try{
    if(localStorage.getItem(SYNC_QUIET)) return false;
    for(let i=0;i<localStorage.length;i++){ if((localStorage.key(i)||'').startsWith('fumi:merged:')) return true; }
  }catch(e){}
  return false;
}
function setSyncBadge(state, title){
  shell.setSyncBadge(state, title, state==='syncing'||(state==='off'&&syncExpected()));
}
function refreshSyncBadge(){
  if(!fb){ setSyncBadge('wait','同期の準備中…'); return; }
  if(!fb.user){ setSyncBadge('off','未同期（この端末のみに保存）'); return; }
  if(syncBusy>0) setSyncBadge('syncing','同期中…');
  else setSyncBadge('on','同期済み：'+(fb.user.email||''));
}
function updateSyncUI(){
  const st=document.getElementById('syncStatus');
  const dt=document.getElementById('syncDetail');
  const btn=document.getElementById('syncLoginBtn');
  if(!st||!dt||!btn) return;
  if(fb&&fb.user){
    st.textContent='ログイン中';
    dt.textContent=fb.user.email||'ログイン済み';
    btn.textContent='ログアウト';
    const sub=document.getElementById('accSyncSub'); if(sub) sub.textContent='同期中';
  } else {
    st.textContent='未ログイン';
    dt.textContent='この端末のみに保存';
    btn.textContent='Googleでログイン';
    const sub=document.getElementById('accSyncSub'); if(sub) sub.textContent='';
  }
  refreshSyncBadge();
}
// core/sync.js からの知らせを受けて表示を更新する（main.js が setSyncUI に渡す）
export const syncHandlers={
  refresh:()=>syncRefreshUI(),
  activity:()=>refreshSyncBadge(),
  toast:(msg)=>toast(msg),
  state(kind, e){
    const btn=document.getElementById('syncLoginBtn');
    const dt=document.getElementById('syncDetail');
    if(kind==='preparing'){
      if(dt) dt.textContent='同期の準備中…';
      setSyncBadge('wait','同期の準備中…');
    } else if(kind==='auth'){
      updateSyncUI();
    } else if(kind==='unavailable'){
      if(btn){ btn.disabled=true; btn.textContent='同期を準備できません'; }
      if(dt) dt.textContent='読み込みに失敗：'+String(e&&e.message||e).slice(0,80);
      setSyncBadge('off','同期を準備できません');
    }
  }
};
export function wireSyncUI(){
  // ヘッダーの雲 → 設定（index.html の data-action="open-settings"。配線はシェル）
  const btn=document.getElementById('syncLoginBtn');
  if(!btn) return;
  btn.onclick=()=>{
    // 自分でログアウトした端末では雲を出さない／ログインし直したら、また異常を知らせる
    try{ if(fb&&fb.user) localStorage.setItem(SYNC_QUIET,'1'); else localStorage.removeItem(SYNC_QUIET); }catch(e){}
    syncToggleLogin();
  };
}

/* ============ 検証・デバッグ用の公開口（main.js が window.__fumi に載せる） ============ */
export function getState(){
  return {murmurDay, heldDay, calMonth, detailDay, utsuroiPeriod, utsuroiAngle, dengonState, dengonDest, dengonKokoromi,
    enikkiMode, enikkiTarget, enikkiTab, enikkiImportKind, msearchOpen, fubakoQuery};
}
export {setMurmurDay, renderDay, renderFeed, renderDengon, renderGathered, loadReflection, renderCalendar, renderUtsuroi, renderFubako,
  loadSettings, refreshMeta, syncRefreshUI, closeSheets, toast};
