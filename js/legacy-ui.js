/* 画面（改修前の UI をそのまま 1 つのモジュールにまとめたもの）。
   データの読み書きは js/core/ に切り出してあり、ここは描画・配線・画面の状態だけを持つ。
   画面を作り直す段で js/ui/ 以下へ置き換えていく（置き換えが済んだらこのファイルは消える）。
   起動の順番は js/main.js を参照。 */
import {WD, fmtKey, jpDateShort, jpMD, today, todayKey, dayLabel, tomorrowKey, agoLabel, aheadLabel} from './core/dates.js';
import {escapeHtml, mdToHtml, mdStrip, msHighlight} from './core/markdown.js';
import {DEFAULT_PROMPTS, digestArr, draftContext, insightPrompt, enikkiRequest, shitaeRequest} from './core/ai.js';
import {getDay, echoMeta, timeValue,
  addMurmur, deleteMurmur, editMurmurTime, saveMurmurText, toggleKokoromi, saveResult, saveTsuishin, saveEchoText, deleteEcho,
  saveReflectionData, calcStreak, gatherPeriod, gatherRange, searchMurmurs, resetDays,
  LETTERS, loadLetters, arrivedLetter, markLetterRead, replyToLetter, relayLetter, untieLetter, pendingLetters,
  settings, loadSettingsData, saveSettings, setPrompt, resetPromptsToDefault, addAngle, removeAngle,
  getFubako, fubakoTitleOf, saveFubakoNote, newFubakoNote, deleteFubakoNote,
  insightKey, getInsight, saveInsight,
  getEnikki, getShitae, deleteEnikki, deleteShitae, keepShitaeWish, compressEnikkiImage, saveEnikkiImage} from './core/model.js';
import {absorbToTomorrow} from './core/merge.js';
import {buildExportMd, exportFileName, buildBackup, backupFileName, readBackup, restoreData} from './core/backup.js';
import {fb, syncBusy, syncToggleLogin} from './core/sync.js';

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

/* ============ murmur day bar ============ */
function murmurDayLabel(){ return dayLabel(murmurDay); }
// 選択日を表す2つの日付バー（呟き画面・振り返り画面）を同じ日にそろえる。
function syncDaybar(labelId, nextId, pickerId){
  const lbl=document.getElementById(labelId);
  if(lbl){ lbl.textContent=murmurDayLabel(); lbl.classList.toggle('past', murmurDay!==todayKey); }
  const nx=document.getElementById(nextId); if(nx) nx.disabled=(murmurDay===todayKey);
  const pk=document.getElementById(pickerId); if(pk) pk.value=murmurDay;
}
// 日付バーの下の内容（両画面）をフェードインさせる。クラスを付け直して再生する。
function replayDayFade(){
  ['murmurBody','reflectBody'].forEach(id=>{
    const el=document.getElementById(id); if(!el) return;
    el.classList.remove('fade');
    void el.offsetWidth;   // リフローを挟んでアニメーションを最初から再生
    el.classList.add('fade');
  });
}
function setMurmurDay(ds){
  if(ds>todayKey) ds=todayKey;
  const changed=ds!==murmurDay;
  murmurDay=ds;
  const isToday=murmurDay===todayKey;
  // 呟き画面の日付バー
  syncDaybar('dayLabel','dayNext','dayPicker');
  document.getElementById('feedLabel').textContent=(isToday?'きょう':murmurDayLabel())+'の呟き';
  document.getElementById('murmurInput').placeholder = isToday ? 'いま、なにを思ってる?' : 'この日のことを、おもいだして。';
  // 振り返り画面の日付バー（呟きと同じ日を共有）
  syncDaybar('dayLabelR','dayNextR','dayPickerR');
  updateReflectDayUI();
  renderFeed();
  renderDengon();
  // 振り返りタブを開いていれば、その日の内容に更新する
  if(document.getElementById('screen-reflect').classList.contains('active')){ renderGathered(); loadReflection(); }
  // 日付が変わったときだけ、日付バーの下の内容をフェードイン
  if(changed) replayDayFade();
}
// 振り返り画面の見出し・保存ボタンを、選択日に合わせて更新する。
function updateReflectDayUI(){
  const isToday=murmurDay===todayKey;
  const gt=document.getElementById('gTitle');
  if(gt) gt.textContent=(isToday?'きょう':murmurDayLabel())+'集めた呟き';
  const sb=document.getElementById('saveReflect');
  if(sb) sb.textContent=isToday?'あしたへ文を出す':'この日から文を出す';
  // あしたへの伝言は今日だけ（過去日には出さない）
  const dgWrap=document.getElementById('dengonWrap');
  if(dgWrap) dgWrap.style.display=isToday?'block':'none';
}
function shiftMurmurDay(n){
  const [y,m,d]=murmurDay.split('-').map(Number);
  const dt=new Date(y,m-1,d); dt.setDate(dt.getDate()+n);
  setMurmurDay(fmtKey(dt));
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
async function renderFeed(){
  const day = await getDay(murmurDay);
  const feed = document.getElementById('murmurFeed');
  feed.innerHTML='';
  if(!day.murmurs.length){
    feed.innerHTML = murmurDay===todayKey
      ? '<div class="empty"><span class="big">まだ、しずかです</span>ひとことの呟きから、今日をはじめましょう。</div>'
      : '<div class="empty"><span class="big">この日の呟きはありません</span>おもいだしたことを、あとからでも残せます。</div>';
    return;
  }
  const sorted=[...day.murmurs].sort((a,b)=>b.ts-a.ts);
  sorted.forEach(m=>{
    const el=document.createElement('div');
    el.className='murmur';
    el.dataset.id=m.id;   // 検索からの移動先ハイライトに使う
    const badge=m.source==='hand'?'<span class="badge-hand">✎ 手書き</span>':'';
    const late=m.late?'<span class="badge-hand">あとから</span>':'';
    const tv=timeValue(m);   // 時刻ピッカーの初期値（HH:MM）
    // 追伸（時間を置いてからの一言）と結果。呟きの下に連なる。タップで編集。
    const echoes=(m.echoes||[]).map(e=>`
      <div class="echo" data-eid="${e.id}"><div class="echo-meta">${echoMeta(e, murmurDay)}</div><div class="echo-text">${escapeHtml(e.text)}</div>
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
      <span class="time time-wrap"><span class="time-text">${m.time}</span><input type="time" class="time-picker" value="${tv}" aria-label="時刻を変更"></span>
      <div class="track"><span class="mark-wrap">${m.kokoromi?ICO_BULB:ICO_BUBBLE}</span></div>
      <div class="body">${escapeHtml(m.text)}${badge}${late}${echoes?`<div class="echoes">${echoes}</div>`:''}${ask}
        <div class="actions">
          <button class="act kk${m.kokoromi?' on':''}" type="button" aria-label="こころみの印" title="こころみ">${ICO_BULB_TOGGLE}</button>
          <button class="act tsn" type="button" aria-label="追伸を書く" title="追伸">${ICO_TSN}</button>
          <button class="act edit" type="button" aria-label="なおす" title="なおす">${ICO_EDIT}</button>
          <button class="act del" type="button" aria-label="消す" title="消す">${ICO_DEL}</button>
        </div>
      </div>`;
    const tpick=el.querySelector('.time-picker');
    tpick.onchange=()=>editMurmurTimeUI(m.id, tpick.value);
    el.querySelector('.act.kk').onclick=(e)=>{
      e.stopPropagation();
      toggleKokoromiUI(m.id);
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
        if(await deleteEcho(murmurDay, m.id, echo.id)) toast('追伸を消しました');
        renderFeed();
        if(murmurDay===todayKey) renderGathered();
      };
    });
    el.querySelector('.edit').onclick=(e)=>{
      e.stopPropagation();
      startEditMurmur(m, el);
    };
    el.querySelector('.del').onclick=async(e)=>{
      e.stopPropagation();
      await deleteMurmur(murmurDay, m.id);
      renderFeed(); refreshMeta();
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
}
// 登録済みの呟きの時刻を変更（表示時刻と並び順の ts を更新）。
async function editMurmurTimeUI(id, value){
  if(!(await editMurmurTime(murmurDay, id, value))) return;
  renderFeed();
  if(murmurDay===todayKey) renderGathered();
  toast('時刻を変更しました');
}

// 登録済みの呟きの本文を、その場で編集する（インライン編集）。
function startEditMurmur(m, el){
  if(el.classList.contains('editing')||feedEditingElsewhere(el)) return;
  clearFeedSelection();
  el.classList.add('editing');
  const body=el.querySelector('.body');
  body.innerHTML=`
    <textarea class="edit-input" aria-label="呟きを編集"></textarea>
    <div class="edit-actions">
      <button class="edit-cancel" type="button">やめる</button>
      <button class="edit-save" type="button">保存</button>
    </div>`;
  const ta=body.querySelector('.edit-input');
  ta.value=m.text;
  const grow=()=>{ ta.style.height='auto'; ta.style.height=ta.scrollHeight+'px'; };
  ta.addEventListener('input',grow);
  // 編集領域のタップで選択が解除されないように、内部のクリックは伝播させない。
  body.addEventListener('click',e=>e.stopPropagation());
  const finish=()=>{ el.classList.remove('editing'); renderFeed(); };
  body.querySelector('.edit-cancel').onclick=finish;
  body.querySelector('.edit-save').onclick=async()=>{
    const val=ta.value.trim();
    if(!val){ ta.focus(); return; }   // 空にはできない
    await saveMurmurTextUI(m.id, val);
    finish();
  };
  grow();
  ta.focus();
  ta.setSelectionRange(ta.value.length, ta.value.length);
}
// 呟きの本文を保存する（本文のみ更新。時刻・並び順は変えない）。
async function saveMurmurTextUI(id, text){
  if(!(await saveMurmurText(murmurDay, id, text))) return;
  if(murmurDay===todayKey) renderGathered();
  refreshMeta();
  toast('呟きをなおしました');
}

/* ============ こころみ（1日内の行動とフィードバック） ============ */
// 呟きのこころみ印をつけ外しする
async function toggleKokoromiUI(id){
  const on=await toggleKokoromi(murmurDay, id);
  if(on===null) return;
  renderFeed();
  if(murmurDay===todayKey) renderGathered();
  toast(on?'こころみの印をつけました':'こころみの印を外しました');
}
// 「どうだった?」→ その場で結果をのこす（追伸と同じ入力欄・見出しだけ変える）
function startResult(m, el){
  if(el.querySelector('.tsn-box')||el.classList.contains('editing')||feedEditingElsewhere(el)) return;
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
      <button class="edit-save" type="button">結果をのこす</button>
    </div>`;
  const ask=el.querySelector('.ask-row'); if(ask) ask.style.display='none';
  body.insertBefore(box, el.querySelector('.actions'));
  const ta=box.querySelector('.tsn-input');
  const grow=()=>{ ta.style.height='auto'; ta.style.height=ta.scrollHeight+'px'; };
  ta.addEventListener('input',grow);
  box.addEventListener('click',e=>e.stopPropagation());
  const finish=()=>{ el.classList.remove('tsn-editing'); renderFeed(); };
  box.querySelector('.edit-cancel').onclick=finish;
  box.querySelector('.edit-save').onclick=async()=>{
    const val=ta.value.trim();
    if(!val){ ta.focus(); return; }
    if(await saveResult(murmurDay, m.id, val)){
      toast('こころみの結果をのこしました');
    }
    finish();
    if(murmurDay===todayKey) renderGathered();
  };
  grow();
  ta.focus();
}

// 呟きの下に追伸の入力欄（明朝）を開く。
function startTsuishin(m, el){
  if(el.querySelector('.tsn-box')||el.classList.contains('editing')||feedEditingElsewhere(el)) return;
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
      <button class="edit-save" type="button">追伸をのこす</button>
    </div>`;
  body.insertBefore(box, el.querySelector('.actions'));
  const ta=box.querySelector('.tsn-input');
  const grow=()=>{ ta.style.height='auto'; ta.style.height=ta.scrollHeight+'px'; };
  ta.addEventListener('input',grow);
  // 入力中のタップで選択が解除されないように、内部のクリックは伝播させない。
  box.addEventListener('click',e=>e.stopPropagation());
  const finish=()=>{ el.classList.remove('tsn-editing'); renderFeed(); };
  box.querySelector('.edit-cancel').onclick=finish;
  box.querySelector('.edit-save').onclick=async()=>{
    const val=ta.value.trim();
    if(!val){ ta.focus(); return; }
    if(await saveTsuishin(murmurDay, m.id, val)) toast('追伸をのこしました');
    finish();
  };
  grow();
  ta.focus();
}
// 追伸をその場で編集する（保存・消すも可）。親の呟きの編集とは独立。
function startEditEcho(m, echo, murmurEl, echoEl){
  if(murmurEl.classList.contains('editing')||murmurEl.querySelector('.tsn-box')||echoEl.classList.contains('editing')||feedEditingElsewhere(murmurEl)) return;
  clearFeedSelection();
  murmurEl.classList.add('tsn-editing');   // 編集中は下部ボタンを隠す（追伸入力時と同じ）
  echoEl.classList.add('editing');
  const body=echoEl.querySelector('.echo-text');
  body.innerHTML=`
    <textarea class="tsn-input" aria-label="追伸を編集"></textarea>
    <div class="edit-actions">
      <button class="edit-cancel" type="button">やめる</button>
      <button class="edit-save" type="button">保存</button>
    </div>`;
  const ta=body.querySelector('.tsn-input');
  ta.value=echo.text;
  const grow=()=>{ ta.style.height='auto'; ta.style.height=ta.scrollHeight+'px'; };
  ta.addEventListener('input',grow);
  const finish=()=>{ murmurEl.classList.remove('tsn-editing'); renderFeed(); };
  body.querySelector('.edit-cancel').onclick=(e)=>{ e.stopPropagation(); finish(); };
  body.querySelector('.edit-save').onclick=async(e)=>{
    e.stopPropagation();
    const val=ta.value.trim();
    if(!val){ ta.focus(); return; }   // 空にはできない（消したいときはゴミ箱から）
    if(await saveEchoText(murmurDay, m.id, echo.id, val)) toast('追伸をなおしました');
    finish();
  };
  grow();
  ta.focus();
  ta.setSelectionRange(ta.value.length, ta.value.length);
}
/* ============ post murmur ============ */
async function postMurmur(){
  const inp=document.getElementById('murmurInput');
  const txt=inp.value.trim();
  if(!txt) return;
  const isToday=murmurDay===todayKey;
  await addMurmur(murmurDay, txt);
  inp.value=''; inp.style.height='auto';
  updatePostBtn();
  renderFeed(); refreshMeta(); renderGathered();
  toast(isToday?'呟きをのこしました':murmurDayLabel()+'に呟きをのこしました');
}

/* ============ 伝言（未来のわたしへ／過去のわたしから） ============
   宛先の日付を選んで文を結べる。保存は journal:letters（宛先日ごとに1通）：
   [{from:'YYYY-MM-DD', to:'YYYY-MM-DD', text, ts, readAt?}] */
let dengonState=null;      // 表示中の伝言 { to }
let dengonDest='tomorrow'; // 書く側のあて先（'tomorrow' | 'YYYY-MM-DD'）
let dengonKokoromi=false;  // 書く側の「こころみ」印（やってみることを託す文）
function destKey(){ return dengonDest==='tomorrow'?tomorrowKey():dengonDest; }
// 呟き画面（今日）の伝言カードを描画。
// 宛先日が来た未読の文（複数あれば宛先の新しい順に1通ずつ）→ 水引。今日読んだ文 → 畳んだ一行。
function renderDengon(){
  const wrap=document.getElementById('dengonLetter');
  if(!wrap) return;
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
  if(folded) wrap.classList.add('folded');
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
  ta.value=(l.reply&&l.reply.text)||'';
  ta.style.height='auto'; ta.style.height=Math.max(52,ta.scrollHeight)+'px';
  ta.focus();
}
async function saveHenji(){
  const l=currentDengonLetter();
  if(!l) return;
  const val=document.getElementById('henjiInput').value.trim();
  if(!val){ document.getElementById('henjiInput').focus(); return; }
  await replyToLetter(l, val);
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
function setDengonDest(v){
  dengonDest=v;
  const chipT=document.getElementById('destTomorrow');
  const chipP=document.getElementById('destPick');
  const note=document.getElementById('destNote');
  const isT=v==='tomorrow';
  chipT.classList.toggle('sel',isT);
  chipP.classList.toggle('sel',!isT);
  chipP.firstChild.textContent=isT?'日付をえらぶ':jpMD(v);
  if(isT){ note.style.display='none'; }
  else { note.textContent=jpMD(v)+'（'+aheadLabel(v)+'）のわたしへ'; note.style.display='block'; }
  // あて先の日に結ばれている文があれば呼び出す（こころみの印も一緒に戻す）
  const dgEl=document.getElementById('dengonInput');
  if(dgEl){
    const ex=LETTERS.find(l=>l.to===destKey());
    dgEl.value=ex?ex.text:'';
    dgEl.style.height='auto'; dgEl.style.height=dgEl.scrollHeight+'px';
    // 既にその日へ結んだ文があればその印を、無ければ書きかけの意思をそのまま残す
    setDengonKokoromi(ex?!!ex.kokoromi:dengonKokoromi);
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
        <div class="p-to">${jpMD(l.to)}（${aheadLabel(l.to)}）のわたしへ${l.kokoromi?' <span class="badge-k">こころみ</span>':''}</div>
        <div class="p-text"></div>
      </div>
      <button class="p-undo" type="button">解く</button>`;
    el.querySelector('.p-text').textContent=l.text;
    el.querySelector('.p-undo').onclick=async()=>{
      await untieLetter(l.to);
      renderPending(); setDengonDest(dengonDest);
      renderDengon();   // 呟き画面の便箋（つづきの表示など）も最新に
      toast('結びを解きました');
    };
    list.appendChild(el);
  });
}

/* ============ reflection ============ */
function updateSaveBtn(){
  const txt=document.getElementById('reflectInput').value.trim();
  // 今日なら「あしたへの伝言」だけでも文を出せる
  const dgEl=document.getElementById('dengonInput');
  const dgTxt=(murmurDay===todayKey && dgEl)?dgEl.value.trim():'';
  document.getElementById('saveReflect').disabled=!txt.length && !dgTxt.length;
}
async function renderGathered(){
  const day=await getDay(murmurDay);
  const list=document.getElementById('gList');
  document.getElementById('gCount').textContent=day.murmurs.length+' 件';
  const adb=document.getElementById('aiDraftBtn'); if(adb) adb.disabled=!day.murmurs.length;
  if(!day.murmurs.length){ list.innerHTML='<div class="g-empty">'+(murmurDay===todayKey?'今日はまだ呟きがありません。':'この日の呟きはありません。')+'</div>'; return; }
  list.innerHTML='';
  [...day.murmurs].sort((a,b)=>a.ts-b.ts).forEach(m=>{
    const el=document.createElement('div');
    el.className='g-item';
    // 追伸・結果も内省の素材として、呟きの下に添える
    const ech=(m.echoes||[]).map(e=>`<div class="g-echo"><span class="g-echo-meta">${echoMeta(e, murmurDay)}</span>${escapeHtml(e.text)}</div>`).join('');
    // 結果がまだのこころみには、そっと印を残す
    const hasResult=(m.echoes||[]).some(e=>e.result);
    const askNote=(m.kokoromi&&!hasResult)?'<div class="g-ask">— どうだった?（まだ結果がありません）</div>':'';
    el.innerHTML=`<span class="gd">${m.kokoromi?ICO_BULB:ICO_BUBBLE}</span><span>${escapeHtml(m.text)}${ech}${askNote}</span>`;
    list.appendChild(el);
  });
}
async function loadReflection(){
  const day=await getDay(murmurDay);
  const inp=document.getElementById('reflectInput');
  const note=document.getElementById('savedNote');
  const aiNote=document.getElementById('aiNote'); if(aiNote) aiNote.textContent='';
  if(day.reflection){
    inp.value=day.reflection.text;
    note.textContent='保存済み — いつでも書き直せます';
  } else {
    inp.value=''; note.textContent='';
  }
  // 伝言のあて先を「あした」に戻し、結ばれている文を読み込む
  // 画面に入るたび、あて先と印はまっさらから（結んだ文を選べば復元される）
  if(murmurDay===todayKey && document.getElementById('dengonInput')){ dengonKokoromi=false; setDengonDest('tomorrow'); renderPending(); }
  updateSaveBtn();
}
async function saveReflection(){
  const txt=document.getElementById('reflectInput').value.trim();
  const isToday=murmurDay===todayKey;
  const dgEl=document.getElementById('dengonInput');
  const dgTxt=(isToday && dgEl)?dgEl.value.trim():'';
  if(!txt && !dgTxt) return;
  // 未来のわたしへの伝言（今日のみ・宛先日ごとに1通・上書き。空にして保存すると取り消し）
  const to=destKey(), kk=dengonKokoromi;
  await saveReflectionData(murmurDay, txt, (isToday && dgEl)?{to, text:dgTxt, kokoromi:kk}:null);
  let dgToast='';
  if(isToday && dgEl){
    if(dgTxt){
      dgToast = kk ? jpMD(to)+'のわたしへ、こころみを結びました'
              : to===tomorrowKey() ? 'あしたへ伝言を結びました'
              : jpMD(to)+'のわたしへ、文を結びました';
    }
    renderPending();
  }
  if(txt) document.getElementById('savedNote').textContent='保存済み — いつでも書き直せます';
  refreshMeta();
  toast(txt ? (isToday?'あしたへ文を出しました':murmurDayLabel()+'から文を出しました') : dgToast||'あしたへ文を出しました');
}

/* ============ ai reflection draft (share bridge) ============ */
async function draftReflection(){
  const day=await getDay(murmurDay);
  if(!day.murmurs.length) return;
  openBridge({
    title:'呟きからAI下書き',
    sub:'呟きをAIに送って、下書きを貼り付け',
    prompt:(settings.promptDraft||DEFAULT_PROMPTS.draft),
    contextText:draftContext(day, murmurDay===todayKey?'今日':murmurDayLabel()),
    confirmLabel:'下書きに反映',
    placeholder:'AIが書いた振り返りを貼り付け',
    onResult:(text)=>{
      document.getElementById('reflectInput').value=text;
      updateSaveBtn();
      const note=document.getElementById('aiNote'); if(note) note.textContent='AIの下書きを貼り付けました。直してから保存できます。';
    }
  });
}

async function refreshMeta(){
  document.getElementById('streakNum').textContent=await calcStreak();
}

/* ============ history calendar ============ */
async function renderCalendar(){
  const y=calMonth.getFullYear(), m=calMonth.getMonth();
  document.getElementById('calTitle').textContent=y+'年 '+(m+1)+'月';
  const grid=document.getElementById('calGrid');
  grid.innerHTML='';
  const first=new Date(y,m,1).getDay();
  const days=new Date(y,m+1,0).getDate();
  for(let i=0;i<first;i++){ const c=document.createElement('div'); c.className='cell blank'; grid.appendChild(c); }
  for(let dnum=1;dnum<=days;dnum++){
    const ds=fmtKey(new Date(y,m,dnum));
    const day=await getDay(ds);
    const count=(day.murmurs?day.murmurs.length:0)+(day.reflection?1:0);
    const lv = count===0?0 : count<=1?1 : count<=3?2 : count<=5?3 : 4;
    const cell=document.createElement('div');
    cell.className='cell'+(count?' has lv'+lv:'')+(ds===todayKey?' today':'')+(ds===detailDay?' sel':'');
    cell.dataset.ds=ds;
    if(count) cell.style.background=heatColor(lv);
    cell.innerHTML=`<div class="num">${dnum}</div>`;
    if(count) cell.onclick=()=>openDetail(ds);
    grid.appendChild(cell);
  }
  const leg=document.getElementById('calLegend');
  if(leg && !leg.dataset.built){
    leg.innerHTML='<span>少ない</span><div class="cl-cells">'+[0,1,2,3,4].map(l=>`<i style="background:${l?heatColor(l):'transparent'}"></i>`).join('')+'</div><span>多い</span>';
    leg.dataset.built='1';
  }
  await updateEnikkiEntry();
  // PCの2分割：絵日記表示中はその月の絵日記を、そうでなければ選択中の日（初期値は今日）を右側に
  if(matchMedia('(min-width:900px)').matches && document.getElementById('screen-history').classList.contains('active')){
    if(enikkiMode){ renderEnikkiInto('histDate','histSub','histBody', calYMKey()); }
    else { if(!detailDay) detailDay=todayKey; openDetail(detailDay); }
  }
}
function heatColor(lv){
  // 記録件数に応じて栞紅を濃く（ヒートマップ風グラデーション）
  return ['transparent','#EDE3E3','#D9BFC1','#B98A8E','#8A4348'][lv];
}

/* ============ detail sheet ============ */
// 日の詳細。スマホでは下からのシート、PC（900px以上）の履歴では右側の欄に出す。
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
    const mt=html?' style="margin-top:22px"':'';
    html+=`<div class="sb-section-label"${mt}>伝言</div>`;
    sentLetters.forEach(l=>{
      const rep=(l.reply&&l.reply.text)?`<div class="sb-henji"><span class="sb-henji-meta">↩ ${jpMD(l.reply.day)}のわたしより、${l.kokoromi?'結果':'返事'}</span>${escapeHtml(l.reply.text)}</div>`:'';
      const kk=l.kokoromi?' <span class="badge-k">こころみ</span>':'';
      html+=`<div class="sb-dengon"><span class="sb-dengon-to">${jpMD(l.to)}のわたしへ${kk}</span>${escapeHtml(l.text)}${rep}</div>`;
    });
  }
  if(day.murmurs.length){
    const mt=html?' style="margin-top:22px"':'';
    html+=`<div class="sb-section-label"${mt}>呟き</div>`;
    [...day.murmurs].sort((a,b)=>a.ts-b.ts).forEach(m=>{
      const badge=m.source==='hand'?'<span class="badge-hand">✎ 手書き</span>':'';
      const ech=(m.echoes||[]).map(e=>`<div class="sb-echo"><span class="sb-echo-meta">${echoMeta(e, ds)}</span>${escapeHtml(e.text)}</div>`).join('');
      html+=`<div class="sb-murmur"><span class="t">${m.time}</span><span class="d">${m.kokoromi?ICO_BULB:ICO_BUBBLE}</span><span>${escapeHtml(m.text)}${badge}${ech}</span></div>`;
    });
  }
  if(!day.murmurs.length && !day.reflection && !sentLetters.length){ html='<div class="sb-empty">この日の記録はありません。</div>'; }
  // PCの履歴：右側の詳細欄へ（シートは開かない）。日付を選んだら絵日記表示は解く
  if(matchMedia('(min-width:900px)').matches && document.getElementById('screen-history').classList.contains('active')){
    enikkiMode=false;
    document.getElementById('histDate').textContent=jpDateShort(ds);
    document.getElementById('histSub').textContent=sub;
    const hb=document.getElementById('histBody');
    hb.innerHTML=html; hb.scrollTop=0;
    document.querySelectorAll('#calGrid .cell.sel').forEach(c=>c.classList.remove('sel'));
    const cell=document.querySelector(`#calGrid .cell[data-ds="${ds}"]`);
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
  document.getElementById('overlay').classList.add('show');
  document.getElementById('detailSheet').classList.add('show');
}
// 詳細シートを左右スワイプで前後の日に切り替える（未来日は表示しない）。
function shiftDetailDay(n){
  if(!detailDay) return;
  const [y,m,d]=detailDay.split('-').map(Number);
  const dt=new Date(y,m-1,d); dt.setDate(dt.getDate()+n);
  const ds=fmtKey(dt);
  if(ds>todayKey) return;
  // PCの履歴で月をまたいだら、カレンダーもその月へ（再描画の最後に openDetail が呼ばれる）
  if(matchMedia('(min-width:900px)').matches && document.getElementById('screen-history').classList.contains('active')){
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
function closeSheets(){
  document.getElementById('overlay').classList.remove('show');
  document.getElementById('detailSheet').classList.remove('show');
  document.getElementById('settingsSheet').classList.remove('show');
  document.getElementById('importSheet').classList.remove('show');
  document.getElementById('fubakoSheet').classList.remove('show');
}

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
function wireEkImg(img,src){ img.src=src; img.onclick=()=>openImg(src); }
// 絵日記（すごした月の本描き）の頁
function renderEnikkiView(el,ym,e){
  el.innerHTML=`<img class="ek-img" alt="この月の絵日記">
    <div class="ek-foot"><span>${jpMD(fmtKey(new Date(e.ts||Date.now())))}に取り込み</span><span class="sp"></span>
    <button class="ek-act" data-a="rep" type="button">差し替える</button>
    <button class="ek-act warn" data-a="del" type="button">消す</button></div>`;
  wireEkImg(el.querySelector('.ek-img'), e.img);
  el.querySelector('[data-a="rep"]').onclick=()=>pickEnikkiFile('enikki');
  el.querySelector('[data-a="del"]').onclick=async()=>{ await deleteEnikki(ym); toast('絵日記を消しました'); refreshEnikkiUI(); };
}
function renderEnikkiEmpty(el,ym,m){
  el.innerHTML=`<div class="ek-empty">
    <div class="big">${ENIKKI_M[m-1]}月の絵日記は、まだ白紙です</div>
    <div class="note">この月の記録から絵日記の画像を作って、ここに貼れます。<br>① この月をAIへ → ② 画像を作って保存 → ③ 取り込む</div>
    <button class="ex-btn" id="ekShare" type="button">この月をAIへ（共有）</button>
    <button class="ex-btn" id="ekImport" type="button" style="background:var(--surface-2);color:var(--ink);border:1px solid var(--hairline-strong)">画像を取り込む</button>
    <div class="ek-hint">画像が作れるAI（ChatGPT など）に共有し、できた絵日記画像を保存してから「画像を取り込む」で選んでください。取り込んだ画像は自動で軽く圧縮され、同期・バックアップにも含まれます。お願い文は設定の「AIへのお願い」で調整できます。</div>
  </div>`;
  el.querySelector('#ekShare').onclick=()=>shareEnikki(ym);
  el.querySelector('#ekImport').onclick=()=>pickEnikkiFile('enikki');
}
// 下絵（未来の月へのイメージ）の頁
function renderShitaeView(el,ym,s){
  el.innerHTML=`<img class="ek-img" alt="この月の下絵">
    <div class="ek-foot"><span>${jpMD(fmtKey(new Date(s.ts||Date.now())))}にえがいた${s.wish?'　願い：'+escapeHtml(s.wish):''}</span><span class="sp"></span>
    <button class="ek-act" data-a="rep" type="button">差し替える</button>
    <button class="ek-act warn" data-a="del" type="button">消す</button></div>`;
  wireEkImg(el.querySelector('.ek-img'), s.img);
  el.querySelector('[data-a="rep"]').onclick=()=>pickEnikkiFile('shitae');
  el.querySelector('[data-a="del"]').onclick=async()=>{ await deleteShitae(ym); toast('下絵を消しました'); refreshEnikkiUI(); };
}
function renderShitaeEmpty(el,ym,s,m){
  const letters=LETTERS.filter(l=>l.to&&l.to.startsWith(ym)&&l.text);
  const mats=letters.map(l=>`・${jpMD(l.to)}へ${l.kokoromi?'（こころみ）':''}：${escapeHtml(l.text)}`).join('<br>');
  el.innerHTML=`<div class="ek-empty">
    <div class="big">${ENIKKI_M[m-1]}月の下絵は、まだ白紙です</div>
    <div class="note">この月をどう過ごしたいか、絵にして貼っておけます。<br>月が過ぎたら、絵日記とならべて見比べられます。</div>
    ${mats?`<div class="ek-mat">いっしょにAIへ渡す、この月宛の文<br>${mats}</div>`:''}
    <textarea class="ek-wish-input" id="ekWish" placeholder="ひとことでいい。この月をどう過ごしたい?"></textarea>
    <button class="ex-btn" id="skShare" type="button">この願いをAIへ（共有）</button>
    <button class="ex-btn" id="skImport" type="button" style="background:var(--surface-2);color:var(--ink);border:1px solid var(--hairline-strong)">画像を取り込む</button>
    <div class="ek-hint">画像が作れるAIに共有し、できた下絵の画像を保存してから「画像を取り込む」で選んでください。願いのひとことは画像といっしょに保存されます。</div>
  </div>`;
  const w=el.querySelector('#ekWish'); w.value=(s&&s.wish)||'';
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
    html=`<div class="ek-tabs">`+defs.map(d=>`<button type="button" class="ek-tab${d[0]===tab?' on':''}" data-tab="${d[0]}">${d[1]}</button>`).join('')+`</div>`;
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
  if(matchMedia('(min-width:900px)').matches){
    enikkiMode=true;
    document.querySelectorAll('#calGrid .cell.sel').forEach(c=>c.classList.remove('sel'));
    await renderEnikkiInto('histDate','histSub','histBody', ym);
  } else {
    await renderEnikkiInto('detailDate','detailSub','detailBody', ym);
    document.getElementById('overlay').classList.add('show');
    document.getElementById('detailSheet').classList.add('show');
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
  remTog.classList.toggle('on',settings.rem);
  remTog.setAttribute('aria-checked', settings.rem?'true':'false');
  document.getElementById('remTime').value=settings.remTime;
  document.getElementById('remTimeRow').style.opacity=settings.rem?'1':'.4';
  document.getElementById('setPromptDraft').value=settings.promptDraft;
  document.getElementById('setPromptWeek').value=settings.promptWeek;
  document.getElementById('setPromptMonth').value=settings.promptMonth;
  document.getElementById('setPromptCustom').value=settings.promptCustom;
  document.getElementById('setPromptEnikki').value=settings.promptEnikki;
  document.getElementById('setPromptShitae').value=settings.promptShitae;
}

// 設定：読み解きの角度（プロンプト集）の一覧を組み立てる。名前・本文は変更確定時に保存。
function renderAngleList(){
  const wrap=document.getElementById('angleList');
  if(!wrap) return;
  wrap.innerHTML='';
  const sub=document.getElementById('accAngleSub');
  if(sub) sub.textContent=(settings.anglePrompts||[]).length? (settings.anglePrompts.length+'件') : '';
  (settings.anglePrompts||[]).forEach(a=>{
    const div=document.createElement('details');
    div.className='angle-acc angle-item';
    div.innerHTML=`
      <summary><span class="a-title"></span></summary>
      <div class="a-body">
        <input class="pf-name" placeholder="角度の名前" aria-label="角度の名前">
        <textarea class="pf-input" rows="4" placeholder="AIへのお願いを書く"></textarea>
        <button class="angle-del" type="button">削除</button>
      </div>`;
    const nameEl=div.querySelector('.pf-name'), textEl=div.querySelector('.pf-input');
    const title=div.querySelector('.a-title');
    title.textContent=a.name;
    nameEl.value=a.name;
    textEl.value=a.text;
    nameEl.addEventListener('change',async()=>{ a.name=nameEl.value.trim()||a.name; nameEl.value=a.name; title.textContent=a.name; await saveSettings(); toast('角度を保存しました'); });
    textEl.addEventListener('change',async()=>{ a.text=textEl.value.trim(); await saveSettings(); toast('角度を保存しました'); });
    div.querySelector('.angle-del').onclick=async()=>{
      if(utsuroiAngle===a.id) utsuroiAngle='base';
      await removeAngle(a.id);
      renderAngleList();
      toast('角度を削除しました');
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
    toast('バックアップを保存しました');
  }catch(e){
    try{ await navigator.clipboard.writeText(json); toast('保存できない環境のためコピーしました'); }
    catch(e2){ toast('バックアップに失敗しました'); }
  }
}
let pendingRestore=null;
async function onRestoreFile(file){
  let raw;
  try{ raw=await file.text(); }
  catch(e){ toast('JSON を読み取れませんでした'); return; }
  const r=readBackup(raw);
  if(r.error==='json'){ toast('JSON を読み取れませんでした'); return; }
  if(r.error==='notfumi'){ toast('文のバックアップではないようです'); return; }
  if(r.error==='newer'){ toast('新しいバージョンのバックアップです。アプリを更新してください'); return; }
  const obj=r.obj, legacy=r.legacy;
  pendingRestore=obj;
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
  document.getElementById('restoreDesc').textContent=desc;
  document.getElementById('confirmOverlay').hidden=false;
}
function hideRestoreConfirm(){ document.getElementById('confirmOverlay').hidden=true; pendingRestore=null; }
async function applyRestore(mode){
  const obj=pendingRestore;
  if(!obj){ hideRestoreConfirm(); return; }
  await restoreData(obj, mode);
  hideRestoreConfirm();
  closeSheets();
  // 画面を作り直す（伝言は旧形式の吸収も含めて読み直す）
  await loadLetters();
  await absorbToTomorrow();
  await loadSettings();
  setMurmurDay(murmurDay);
  await refreshMeta();
  const active=document.querySelector('.screen.active');
  if(active){
    if(active.id==='screen-history') renderCalendar();
    if(active.id==='screen-reflect'){ renderGathered(); loadReflection(); }
    if(active.id==='screen-utsuroi') renderUtsuroi();
  }
  toast(mode==='overwrite'?'上書きで復元しました':'マージして復元しました');
}

function openSettings(){
  document.getElementById('overlay').classList.add('show');
  document.getElementById('settingsSheet').classList.add('show');
}

/* ============ toast ============ */
let toastT;
function toast(msg){
  const t=document.getElementById('toast');
  t.textContent=msg; t.classList.add('show');
  clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('show'),1900);
}

/* ============ handwriting import ============ */
function openImportSheet(){
  document.getElementById('overlay').classList.add('show');
  document.getElementById('importSheet').classList.add('show');
}
let bridgeCb=null;
function openBridge(opts){
  bridgeCb=opts.onResult||null;
  document.getElementById('impTitle').textContent=opts.title||'AIに送る';
  document.getElementById('impSub').textContent=opts.sub||'AIアプリに送って、結果を貼り付け';
  const canShare=!!navigator.share;
  const ctx=opts.contextText||'';
  document.getElementById('importBody').innerHTML=`
    <div class="imp-label">AIへのお願い（編集できます）</div>
    <textarea class="imp-textarea" id="bridgePrompt" style="font-family:var(--sans);font-size:14px;min-height:80px">${escapeHtml(opts.prompt||'')}</textarea>
    ${ctx?`<div class="imp-label">いっしょに送る内容</div><div class="bridge-context">${escapeHtml(ctx)}</div>`:''}
    <div class="share-row">
      <button class="r-action" id="bShare">${canShare?'AIアプリに共有':'まとめてコピー'}</button>
      <button class="r-action" id="bCopy">まとめてコピー</button>
    </div>
    <div class="ai-note">共有先のAIアプリ（Claude / ChatGPT / Gemini など）で実行し、返ってきた文章をコピーして戻ってきてください。</div>
    <div class="imp-divider">結果を貼り付け</div>
    <textarea class="imp-textarea" id="bPaste" placeholder="${opts.placeholder||'ここにAIの文章を貼り付け'}"></textarea>
    <button class="imp-confirm" id="bConfirm" disabled>${opts.confirmLabel||'反映する'}</button>`;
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
  const upd=()=>conf.disabled=!paste.value.trim(); paste.addEventListener('input',upd); upd();
  conf.onclick=()=>{ const t=paste.value.trim(); if(!t) return; const cb=bridgeCb; bridgeCb=null; closeSheets(); if(cb) cb(t); };
  openImportSheet();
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
    <div class="ms-item" data-ds="${h.ds}" data-id="${h.m.id}" role="button" tabindex="0">
      <div class="ms-meta">${jpDateShort(h.ds)}　${h.m.time||''}${h.m.kokoromi?'　<span class="ms-kk">こころみ</span>':''}</div>
      <div class="ms-text">${msHighlight(h.m.text,q)}</div>
      ${h.echoHits.map(e=>`<div class="ms-echo">${e.result?'結果':'追伸'}：${msHighlight(e.text,q)}</div>`).join('')}
    </div>`).join('');
  box.querySelectorAll('.ms-item').forEach(it=>{
    const go=()=>jumpToMurmur(it.dataset.ds, it.dataset.id);
    it.onclick=go;
    it.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); go(); } });
  });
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
function jumpToMurmur(ds,id){
  toggleMurmurSearch(false);
  setMurmurDay(ds);
  // 描画が落ち着いてから該当の呟きへスクロールし、一瞬光らせる
  setTimeout(()=>{
    const el=document.querySelector(`#murmurFeed .murmur[data-id="${id}"]`);
    scrollIntoContainer(document.getElementById('screen-murmur'), el, true);
    if(el){
      el.classList.add('found');
      setTimeout(()=>el.classList.remove('found'),1800);
    }
    // 万一外枠がずれていたら戻す（過去に scrollIntoView でずれた状態の保険）
    const app=document.querySelector('.app'); if(app) app.scrollTop=0;
    document.documentElement.scrollTop=0;
  },450);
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
    <div class="fb-card" data-id="${n.id}" role="button" tabindex="0">
      <div class="fb-top"><span class="fb-title">${escapeHtml(n.title||fubakoTitleOf(n.text))}</span><span class="fb-date">${jpMD(fmtKey(new Date(n.ts||Date.now())))}</span></div>
      ${n.from?`<span class="fb-from">${escapeHtml(n.from)}</span>`:''}
      <div class="fb-body">${escapeHtml(mdStrip(n.text||''))}</div>
    </div>`).join('');
  list.querySelectorAll('.fb-card').forEach(c=>{
    c.onclick=()=>openFubakoNote(c.dataset.id);
    c.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openFubakoNote(c.dataset.id); } });
  });
}
function openFubakoSheet(){
  document.getElementById('overlay').classList.add('show');
  document.getElementById('fubakoSheet').classList.add('show');
}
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
    await deleteFubakoNote(id);
    toast('便りを消しました'); closeSheets(); renderFubako();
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
    <input class="fb-title-input" id="fbTitleIn" placeholder="題" style="${isNew?'display:none':''}">
    <textarea class="fb-edit" id="fbText" placeholder="AIの解析をここに貼り付け"></textarea>
    ${isNew?'<div class="pf-hint" style="margin:8px 2px 14px">1行目が題になります（あとで直せます）</div>':'<div style="height:12px"></div>'}
    <button class="ex-btn" id="fbSave" type="button">仕舞う</button>`;
  const ti=body.querySelector('#fbTitleIn'), tx=body.querySelector('#fbText');
  if(n){ ti.value=n.title||''; tx.value=n.text||''; }
  body.querySelector('#fbSave').onclick=async()=>{
    const text=tx.value.trim();
    if(!text){ toast('本文が空です'); return; }
    const title=ti.value.trim()||fubakoTitleOf(text);
    const note=n?{...n, title, text}:newFubakoNote(title, text, '');
    await saveFubakoNote(note);
    toast('文箱に仕舞いました'); closeSheets(); renderFubako();
  };
  openFubakoSheet();
  if(isNew) setTimeout(()=>tx.focus(),350);
}
// うつろいから1タップで仕舞う（出典＝期間・角度の名前つき）
async function keepInsightToFubako(text){
  const angle=currentAngle();
  const from='うつろい・'+periodLabel()+(angle?'（'+angle.name+'）':'');
  await saveFubakoNote(newFubakoNote(fubakoTitleOf(text), text, from));
  toast('文箱に仕舞いました');
}
/* ============ image viewer ============ */
function openImg(src){
  document.getElementById('imgFull').src=src;
  document.getElementById('imgViewer').classList.add('show');
}
function closeImg(){ document.getElementById('imgViewer').classList.remove('show'); }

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
    <span>${lbl}</span></button>
    <div class="ai-note" style="margin-top:12px;text-align:center">記録をAIアプリに送り、返ってきた読み解きを貼り付けて保存します。</div>`;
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
    list.map(a=>`<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
  sel.value=utsuroiAngle;
}
async function renderUtsuroi(){
  const seg=document.getElementById('uSeg');
  [...seg.children].forEach(b=>b.classList.toggle('sel',b.dataset.p===utsuroiPeriod));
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

/* ============ navigation ============ */
const titles={murmur:'呟き',reflect:'振り返り',history:'履歴',utsuroi:'うつろい',fubako:'文箱'};
function switchScreen(name){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  document.getElementById('screen-'+name).classList.add('active');
  document.querySelectorAll('.nav button').forEach(b=>{
    const on=b.dataset.screen===name;
    b.classList.toggle('active',on);
    if(on) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current');
  });
  document.getElementById('screenTitle').textContent=titles[name];
  if(name==='reflect'){ renderGathered(); loadReflection(); }
  if(name==='history'){ renderCalendar(); }
  if(name==='utsuroi'){ renderUtsuroi(); }
  if(name==='fubako'){ renderFubako(); }
  document.querySelector('.screen.active').scrollTop=0;
}
// PC（900px以上）：← → で日をめくる（履歴では詳細の日を移動）、N で呟き入力へ。
// 入力中・シートや確認を開いている間は何もしない
document.addEventListener('keydown',(e)=>{
  if(!matchMedia('(min-width:900px)').matches) return;
  const onMurmur=document.getElementById('screen-murmur').classList.contains('active');
  const onReflect=document.getElementById('screen-reflect').classList.contains('active');
  const onHistory=document.getElementById('screen-history').classList.contains('active');
  if(!onMurmur&&!onReflect&&!onHistory) return;
  if(isTextField(document.activeElement)) return;
  if(msearchOpen) return;   // 呟きの検索中は日めくりしない
  if(document.querySelector('.sheet.show')) return;
  if(document.getElementById('imgViewer').classList.contains('show')) return;
  const co=document.getElementById('confirmOverlay'); if(co&&!co.hidden) return;
  if(e.key==='ArrowLeft'){ e.preventDefault(); onHistory?shiftDetailDay(-1):shiftMurmurDay(-1); }
  else if(e.key==='ArrowRight'){ e.preventDefault(); onHistory?shiftDetailDay(1):shiftMurmurDay(1); }
  else if(e.key==='n'||e.key==='N'){ e.preventDefault(); if(!onMurmur) switchScreen('murmur'); document.getElementById('murmurInput').focus(); }
});

/* ============ mount（画面の取り付け） ============
   main.js が Store.init → サンプル掃除 → 伝言の読込 → 旧形式の吸収 を済ませてから呼ぶ。 */
export async function mount(){
  // 年は狭い画面ではCSSで省略する（8月14日 (金) だけで収まるように）
  document.getElementById('todayDate').innerHTML=
    '<span class="dy">'+today.getFullYear()+'年</span>'+(today.getMonth()+1)+'月'+today.getDate()+'日 ('+WD[today.getDay()]+')';
  await loadSettings();
  await renderFeed();
  await refreshMeta();

  // compose input
  const inp=document.getElementById('murmurInput');
  inp.addEventListener('input',()=>{ inp.style.height='auto'; inp.style.height=Math.min(inp.scrollHeight,160)+'px'; updatePostBtn(); });
  document.getElementById('postBtn').onclick=postMurmur;

  // day bar (past-day murmurs)
  // 日付ピッカーを開く／閉じるときの pointer-events 制御を共通化する。
  // 開いた後に auto のままだと、透明の input が日付バー全体を覆って
  // 前後ボタンのタップを奪ってしまうため、閉じたら必ず none に戻す。
  function wirePicker(labelId, pickerId){
    const pk=document.getElementById(pickerId);
    pk.max=todayKey;
    const arm=()=>{ pk.style.pointerEvents='none'; };
    document.getElementById(labelId).onclick=()=>{ pk.style.pointerEvents='auto'; pk.showPicker?pk.showPicker():pk.click(); };
    pk.onchange=e=>{ arm(); if(e.target.value) setMurmurDay(e.target.value); };
    pk.oncancel=arm;   // ピッカーを選ばず閉じたとき
    pk.onblur=arm;     // フォーカスが外れたとき
  }
  document.getElementById('dayPrev').onclick=()=>shiftMurmurDay(-1);
  document.getElementById('dayNext').onclick=()=>shiftMurmurDay(1);
  wirePicker('dayLabel','dayPicker');

  // 振り返り画面の日付バー（呟きと同じ選択日を操作する）
  document.getElementById('dayPrevR').onclick=()=>shiftMurmurDay(-1);
  document.getElementById('dayNextR').onclick=()=>shiftMurmurDay(1);
  wirePicker('dayLabelR','dayPickerR');

  setMurmurDay(todayKey);

  // reflect
  document.getElementById('reflectInput').addEventListener('input',updateSaveBtn);
  document.getElementById('saveReflect').onclick=saveReflection;
  document.getElementById('aiDraftBtn').onclick=draftReflection;

  // 伝言（未来のわたしへ／過去のわたしから）
  const dgIn=document.getElementById('dengonInput');
  dgIn.addEventListener('input',()=>{ dgIn.style.height='auto'; dgIn.style.height=dgIn.scrollHeight+'px'; updateSaveBtn(); });
  // あて先の選択（あした／日付をえらぶ）
  document.getElementById('destTomorrow').onclick=()=>setDengonDest('tomorrow');
  const destDate=document.getElementById('destDate');
  const dMin=new Date(today); dMin.setDate(dMin.getDate()+1);
  destDate.min=fmtKey(dMin);
  document.getElementById('destPick').onclick=()=>{ destDate.showPicker?destDate.showPicker():destDate.click(); };
  destDate.onchange=()=>{ if(destDate.value && destDate.value>todayKey) setDengonDest(destDate.value); };
  // こころみの印
  document.getElementById('destKokoromi').onclick=()=>setDengonKokoromi(!dengonKokoromi);
  // こころみのリレー（つづきを結ぶ）
  document.querySelectorAll('#relayRow .relay-chip').forEach(b=>{
    b.onclick=()=>relayKokoromi(parseInt(b.dataset.d,10));
  });
  document.getElementById('dgClosed').onclick=openDengon;
  document.getElementById('dgClosed').addEventListener('keydown',e=>{ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); openDengon(); } });
  // たたむ→再描画（次の未読の文があれば、続けて水引で届く）
  document.getElementById('dgFold').onclick=()=>renderDengon();
  // 返事（往復書簡）
  document.getElementById('henjiBtn').onclick=openHenjiBox;
  document.getElementById('henjiEditBtn').onclick=openHenjiBox;
  document.getElementById('henjiCancel').onclick=()=>refreshHenji(currentDengonLetter());
  document.getElementById('henjiSave').onclick=saveHenji;
  const hjIn=document.getElementById('henjiInput');
  hjIn.addEventListener('input',()=>{ hjIn.style.height='auto'; hjIn.style.height=hjIn.scrollHeight+'px'; });
  document.getElementById('dgMini').onclick=()=>{ const w=document.getElementById('dengonLetter'); w.classList.remove('folded'); w.classList.add('open'); };

  // nav
  document.querySelectorAll('.nav button').forEach(b=>b.onclick=()=>switchScreen(b.dataset.screen));

  // calendar nav
  document.getElementById('prevMonth').onclick=()=>{ calMonth.setMonth(calMonth.getMonth()-1); renderCalendar(); };
  document.getElementById('nextMonth').onclick=()=>{ calMonth.setMonth(calMonth.getMonth()+1); renderCalendar(); };

  // 月の絵日記：入口と画像の取り込み
  document.getElementById('enikkiEntry').onclick=openEnikki;
  const ekFile=document.getElementById('enikkiFile');
  ekFile.onchange=async()=>{ const f=ekFile.files[0]; ekFile.value=''; if(f) await importEnikkiFile(f); };

  // 文箱：＋で仕舞う・ことば検索
  document.getElementById('fbAdd').onclick=()=>openFubakoEditor(null);
  document.getElementById('fbSearch').addEventListener('input',e=>{ fubakoQuery=e.target.value; renderFubako(); });

  // 呟きの横断検索
  document.getElementById('murmurSearchBtn').onclick=()=>toggleMurmurSearch(!msearchOpen);
  document.getElementById('msearchClose').onclick=()=>toggleMurmurSearch(false);
  const msi=document.getElementById('msearchInput');
  msi.addEventListener('input',renderMurmurSearch);
  msi.addEventListener('keydown',e=>{ if(e.key==='Escape') toggleMurmurSearch(false); });

  // 左右スワイプで前後の日へ（縦スクロールは邪魔しない）。fn に +1/-1 を渡す。
  // skip が true を返すタッチは無視する（テキスト入力中など）。
  function wireSwipeNav(el, fn, skip){
    let sx=0, sy=0, tracking=false;
    el.addEventListener('touchstart',e=>{
      if(e.touches.length!==1 || (skip&&skip(e))){ tracking=false; return; }
      sx=e.touches[0].clientX; sy=e.touches[0].clientY; tracking=true;
    },{passive:true});
    el.addEventListener('touchend',e=>{
      if(!tracking) return; tracking=false;
      if(skip&&skip(e)) return;
      const t=e.changedTouches[0];
      const dx=t.clientX-sx, dy=t.clientY-sy;
      if(Math.abs(dx)<45 || Math.abs(dx)<Math.abs(dy)*1.4) return;  // 横方向が明確なときだけ
      fn(dx<0?1:-1);   // 左へスワイプ=次の日、右へスワイプ=前の日
    },{passive:true});
  }
  // 詳細シート
  wireSwipeNav(document.getElementById('detailSheet'), shiftDetailDay);
  // 呟き・振り返り画面（同じ選択日を共有）。入力欄の上や、呟きの編集・追伸の
  // 入力中は反応させない（書きかけを守る）。
  const daySwipeSkip=e=>
    msearchOpen ||   // 検索中は日めくりしない（結果一覧のスクロール操作を守る）
    !!(e.target.closest && e.target.closest('textarea,input')) ||
    !!document.querySelector('.murmur.editing,.murmur.tsn-editing');
  wireSwipeNav(document.getElementById('screen-murmur'), shiftMurmurDay, daySwipeSkip);
  wireSwipeNav(document.getElementById('screen-reflect'), shiftMurmurDay, daySwipeSkip);
  // 履歴のカレンダー：左右スワイプで前後の月へ
  wireSwipeNav(document.querySelector('.hist-cal'), (n)=>{ calMonth.setMonth(calMonth.getMonth()+n); renderCalendar(); });

  // utsuroi period toggle
  [...document.getElementById('uSeg').children].forEach(b=>b.onclick=()=>{ utsuroiPeriod=b.dataset.p; renderUtsuroi(); });
  const uAgo=new Date(today); uAgo.setDate(uAgo.getDate()-6);
  document.getElementById('uFrom').value=fmtKey(uAgo);
  document.getElementById('uTo').value=todayKey;
  document.getElementById('uFrom').max=todayKey;
  document.getElementById('uTo').max=todayKey;
  document.getElementById('uFrom').onchange=renderUtsuroi;
  document.getElementById('uTo').onchange=renderUtsuroi;

  // sheets
  document.getElementById('overlay').onclick=closeSheets;
  document.getElementById('openSettings').onclick=openSettings;

  // image viewer
  document.getElementById('imgViewer').onclick=closeImg;

  // settings interactions
  const remTog=document.getElementById('remToggle');
  const toggleRem=async()=>{
    settings.rem=!settings.rem;
    remTog.classList.toggle('on',settings.rem);
    remTog.setAttribute('aria-checked', settings.rem?'true':'false');
    document.getElementById('remTimeRow').style.opacity=settings.rem?'1':'.4';
    await saveSettings();
  };
  remTog.onclick=toggleRem;
  remTog.addEventListener('keydown',e=>{ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); toggleRem(); } });
  document.getElementById('remTime').onchange=async(e)=>{ settings.remTime=e.target.value; await saveSettings(); toast('リマインドを '+settings.remTime+' に設定'); };

  // プロンプト編集（変更確定時に保存）
  const bindPrompt=(id,key)=>{
    const el=document.getElementById(id);
    el.addEventListener('change', async()=>{ el.value=setPrompt(key, el.value); await saveSettings(); toast('プロンプトを保存しました'); });
  };
  bindPrompt('setPromptDraft','promptDraft');
  bindPrompt('setPromptWeek','promptWeek');
  bindPrompt('setPromptMonth','promptMonth');
  bindPrompt('setPromptCustom','promptCustom');
  bindPrompt('setPromptEnikki','promptEnikki');
  bindPrompt('setPromptShitae','promptShitae');
  document.getElementById('resetPrompts').onclick=async()=>{
    resetPromptsToDefault();
    document.getElementById('setPromptDraft').value=settings.promptDraft;
    document.getElementById('setPromptWeek').value=settings.promptWeek;
    document.getElementById('setPromptMonth').value=settings.promptMonth;
    document.getElementById('setPromptCustom').value=settings.promptCustom;
    document.getElementById('setPromptEnikki').value=settings.promptEnikki;
    document.getElementById('setPromptShitae').value=settings.promptShitae;
    renderAngleList();
    await saveSettings(); toast('プロンプトを既定に戻しました');
  };

  // 読み解きの角度（プロンプト集）：追加
  document.getElementById('addAngle').onclick=async()=>{
    await addAngle();
    renderAngleList();
    const items=document.querySelectorAll('#angleList .angle-item');
    const last=items[items.length-1];
    if(last){ last.open=true; scrollIntoContainer(last.closest('.sheet-body'), last); last.querySelector('.pf-name').focus(); }
  };
  // うつろいの角度セレクト
  document.getElementById('uAngle').onchange=e=>{ utsuroiAngle=e.target.value; renderUtsuroi(); };

  document.getElementById('resetData').onclick=async()=>{
    await resetDays();
    await renderFeed(); await refreshMeta(); closeSheets();
    if(document.getElementById('screen-history').classList.contains('active')) renderCalendar();
    toast('まっさらにしました');
  };

  // export
  const ago=new Date(today); ago.setDate(ago.getDate()-29);
  document.getElementById('exFrom').value=fmtKey(ago);
  document.getElementById('exTo').value=todayKey;
  document.getElementById('exFrom').max=todayKey;
  document.getElementById('exTo').max=todayKey;
  document.getElementById('exportBtn').onclick=exportRange;

  // backup / restore（JSON・丸ごと）
  document.getElementById('backupBtn').onclick=saveBackup;
  const restoreFile=document.getElementById('restoreFile');
  document.getElementById('restoreBtn').onclick=()=>restoreFile.click();
  restoreFile.onchange=e=>{ const f=e.target.files[0]; e.target.value=''; if(f) onRestoreFile(f); };
  document.getElementById('restoreMerge').onclick=()=>applyRestore('merge');
  document.getElementById('restoreOverwrite').onclick=()=>applyRestore('overwrite');
  document.getElementById('restoreCancel').onclick=hideRestoreConfirm;
  document.getElementById('confirmBackdrop').onclick=hideRestoreConfirm;

  // PWA: インストール導線（初回のみ・控えめ）
  setupInstallHint();
}

/* ============ PWA: install hint（ホーム画面に追加） ============ */
function isStandalone(){
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone===true;
}
function setupInstallHint(){
  const hint=document.getElementById('installHint');
  const addBtn=document.getElementById('installAdd');
  const closeBtn=document.getElementById('installClose');
  const textEl=document.getElementById('installHintText');
  const SEEN='shiori:installHintSeen';   // 再表示しないための UI フラグ（記録データではない）
  let deferredPrompt=null, shown=false;

  const dismiss=()=>{ hint.hidden=true; try{ localStorage.setItem(SEEN,'1'); }catch(e){} };
  const seen=()=>{ try{ return !!localStorage.getItem(SEEN); }catch(e){ return false; } };
  closeBtn.onclick=dismiss;

  if(isStandalone() || seen()) return;   // インストール済み or 既に案内済みなら出さない

  // 落ち着いたタイミングで一度だけ、そっと出す
  const showSoon=()=>{ if(shown) return; shown=true; setTimeout(()=>{ if(!isStandalone() && !seen()) hint.hidden=false; }, 4000); };

  // Android / Chrome 系：beforeinstallprompt を捕まえてボタンで実行
  window.addEventListener('beforeinstallprompt',(e)=>{
    e.preventDefault(); deferredPrompt=e;
    addBtn.style.display='';
    textEl.textContent='ホーム画面に追加すると、文をアプリのように開けます。';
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
  const isIOS=/iphone|ipad|ipod/i.test(ua) || (/(macintosh)/i.test(ua) && 'ontouchend' in document);
  const isSafari=isIOS && !/crios|fxios|edgios/i.test(ua);
  if(isIOS && isSafari){
    addBtn.style.display='none';
    textEl.innerHTML='ホーム画面に追加すると、文をアプリのように開けます。<br>共有 <span aria-hidden="true">⬆︎</span> から「ホーム画面に追加」を選んでください。';
    showSoon();
  }
}

/* ============ 可視ビューポート高さを反映（インストール時の下タブ見切れ対策） ============
   standalone PWA では 100vh/100dvh が実際の可視高さと一致しない端末があり、
   下タブ（position:absolute; bottom:0）が画面外へ押し出されることがある。
   実測の window.innerHeight を --app-h に入れて確実に収める。 */
function setAppHeight(){
  const h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
  if(h) document.documentElement.style.setProperty('--app-h', Math.round(h) + 'px');
}
setAppHeight();
window.addEventListener('resize', setAppHeight);
window.addEventListener('orientationchange', ()=>setTimeout(setAppHeight, 200));
if(window.visualViewport) window.visualViewport.addEventListener('resize', setAppHeight);

/* ============ 入力中は下タブを畳む（入力欄がキーボードに隠れる対策） ============
   下タブ（.nav）は position:absolute で本文の上に重なる。画面下部の入力欄に
   フォーカスするとキーボードの上に下タブが残り、入力欄を覆ってしまう。
   文字入力欄にフォーカスしている間だけ .kb-open を付けて下タブを隠す。
   日付ピッカーやボタンはキーボードを出さないので対象外。 */
function isTextField(el){
  if(!el) return false;
  if(el.tagName === 'TEXTAREA') return true;
  if(el.tagName === 'INPUT'){
    const skip = ['button','checkbox','radio','file','submit','reset','date','time','color','range'];
    return !skip.includes((el.type||'text').toLowerCase());
  }
  return false;
}
document.addEventListener('focusin', (e)=>{
  if(isTextField(e.target)) document.querySelector('.app').classList.add('kb-open');
});
document.addEventListener('focusout', (e)=>{
  if(isTextField(e.target)) document.querySelector('.app').classList.remove('kb-open');
});

/* ============ PWA: service worker 登録 ============ */
if('serviceWorker' in navigator){
  // モジュールは読み込みが遅れて実行されるので、load を過ぎていたらその場で登録する。
  const registerSW=()=>{
    navigator.serviceWorker.register('service-worker.js', {updateViaCache:'none'})
      .then(reg=>console.log('[shiori] SW registered:', reg.scope))
      .catch(err=>console.warn('[shiori] SW register failed:', err));
  };
  if(document.readyState==='complete') registerSW(); else window.addEventListener('load', registerSW);
  // 新しいSWが有効になったら一度だけ再読み込みして、その場で新版に切り替える。
  // （初回インストール時は再読み込みしない）
  let hadController=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(!hadController){ hadController=true; return; }
    location.reload();
  });
}

/* ============ 同期（Firebase・任意）の表示 ============
   同期そのものは core/sync.js。ここは状態の表示（雲アイコン・設定の同期欄）と、
   他の端末の変更を受けたときの描き直しだけを持つ。 */
// 他端末の変更を受けて画面を作り直す
async function syncRefreshUI(){
  await loadLetters();
  await loadSettings();
  await refreshMeta();
  setMurmurDay(murmurDay);
  const act=document.querySelector('.screen.active');
  if(act&&act.id==='screen-history') renderCalendar();
  if(act&&act.id==='screen-utsuroi') renderUtsuroi();
  if(act&&act.id==='screen-fubako') renderFubako();
}
// ヘッダーの雲アイコン：
// 'on'=同期完了（栞紅＋チェック）/'syncing'=同期中（脈動）/'off'=未同期（斜線）/'wait'=準備中
function setSyncBadge(state, title){
  const b=document.getElementById('syncBadge');
  if(!b) return;
  b.classList.toggle('on', state==='on');
  b.classList.toggle('off', state==='off');
  b.classList.toggle('syncing', state==='syncing');
  b.title=title||'同期';
  b.setAttribute('aria-label', title||'同期の状態');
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
  // ヘッダーの雲 → 設定（同期セクションのある画面）へ
  const badge=document.getElementById('syncBadge');
  if(badge) badge.onclick=()=>openSettings();
  const btn=document.getElementById('syncLoginBtn');
  if(!btn) return;
  btn.onclick=()=>syncToggleLogin();
}

/* ============ 検証・デバッグ用の公開口（main.js が window.__fumi に載せる） ============ */
export function getState(){
  return {murmurDay, calMonth, detailDay, utsuroiPeriod, utsuroiAngle, dengonState, dengonDest, dengonKokoromi,
    enikkiMode, enikkiTarget, enikkiTab, enikkiImportKind, msearchOpen, fubakoQuery};
}
export {setMurmurDay, switchScreen, renderFeed, renderDengon, renderGathered, loadReflection, renderCalendar, renderUtsuroi, renderFubako,
  loadSettings, refreshMeta, syncRefreshUI, closeSheets, toast};
