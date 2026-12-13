/* 設定（スマホ＝全画面、600px 以上＝中央の窓）と、同期の表示。
   枠は index.html の <dialog id="settingsSheet">（マークアップは作り置き。#syncLoginBtn は起動より前に配線するので、後から組み立てない）。
   見た目は css/screens.css の「設定」。開くのは shell.openSettings(section)。

   ■ まとまり（上から。data-section の名前で呼べる）
     daily   日々          リマインド（rem / remTime を控えるだけ。通知はまだ届かない、と書いてある）
     look    見た目        明るい／暗い（保存は localStorage の fumi:theme。切り替えは shell）
     ai      AIへのお願い   お願いの文 6 つ・読み解きの角度（欄を離れたとき＝change で保存。お知らせは出さず、欄の下に「保存しました」）
     keep    記録を守る    同期の状態とログイン／バックアップの保存と復元（最後に保存した日＝fumi:lastBackupAt）／Markdown の書き出し
     danger  あぶない操作  日々の記録（journal:day:*）をすべて消す。消す範囲はこれだけ（届いた文・文箱・読み解き・絵日記・設定は残る）
   ■ 守り
     - 保存の契機は欄の change（フォーカスが外れたとき・シートを閉じたとき）。空のお願いは既定の文に戻る（core の setPrompt）。
     - 打っている途中の文は kit.draft に控える（prompt:<項目>／angle:<id>:name｜text）。保存したら消す。
       保存の前に読み直した（再読み込み）ときは、次に設定をひらいたときに欄へ戻して、そのまま保存する。
     - 同期の受信・復元の描き直し（refresh）は、フォーカスのある欄と、書いている途中の角度の一覧に触れない。
     - 「プロンプトを既定に戻す」は確認 → 実行 → お知らせから「もとに戻す」。「日々の記録をすべて消す」は確認（件数・最後のバックアップ・先に保存）。
   ■ 知らせ（kit.bus）
     出す：'data:changed'（同期の受信・復元・既定に戻した・まっさらにした。各画面が自分で描き直す）／'days:changed'（日の記録が消えた）
     受ける：'settings:goto' {section}（そのまとまりへ送る）／'sheet:open'／'today:changed'
   ■ 同期の表示
     同期そのものは core/sync.js。ここは雲（ヘッダー）と設定の同期欄（#syncStatus・#syncDetail・#syncLoginBtn）の表示だけ。
     main.js が、起動より前に syncHandlers を core/sync.js へ渡し、wireSyncUI() でログインボタンを配線する。 */
import * as kit from './kit.js';
import * as shell from './shell.js';
import {fmtKey, jpDateShort, today, todayKey} from '../core/dates.js';
import {resetDays, loadLetters,
  settings, loadSettingsData, saveSettings, setPrompt, resetPromptsToDefault, addAngle, removeAngle,
  countDays, snapshotAngle, restoreAngle, snapshotPrompts, restorePrompts} from '../core/model.js';
import {absorbToTomorrow} from '../core/merge.js';
import {buildExportMd, exportFileName, buildBackup, backupFileName, readBackup, restoreData} from '../core/backup.js';
import {fb, syncBusy, syncToggleLogin} from '../core/sync.js';

const {html, bus, toast, draft}=kit;
const $=id=>document.getElementById(id);
const PROMPTS=[
  ['setPromptDraft','promptDraft'], ['setPromptWeek','promptWeek'], ['setPromptMonth','promptMonth'],
  ['setPromptCustom','promptCustom'], ['setPromptEnikki','promptEnikki'], ['setPromptShitae','promptShitae']
];
const LAST_BACKUP='fumi:lastBackupAt';   // 最後にバックアップを保存した時刻（端末の中だけの控え）
const SYNC_QUIET='fumi:syncQuiet';       // 自分でログアウトした端末では、雲を出さない（端末の中だけの控え）

/* ============ 読み込みと、欄への反映 ============ */
// 設定を読み直して、欄に映す（起動・同期の受信・復元・既定に戻したあと）
export async function loadSettings(){
  await loadSettingsData();
  renderFields();
}
function renderFields(){
  $('remToggle').setAttribute('aria-checked', settings.rem?'true':'false');
  $('remTimeRow').hidden=!settings.rem;
  // フォーカスのある欄は、描き直しで上書きしない
  const put=(el,v)=>{ if(el&&document.activeElement!==el&&el.value!==v) el.value=v; };
  put($('remTime'), settings.remTime);
  for(const [id,key] of PROMPTS) put($(id), settings[key]);
  renderAngles();
}

/* ---- 読み解きの角度 ---- */
const angleById=id=>(settings.anglePrompts||[]).find(x=>x.id===id);
function renderAngles(){
  const wrap=$('angleList'); if(!wrap) return;
  const list=settings.anglePrompts||[];
  $('angleCount').textContent=list.length?list.length+' 件':'';
  // 名前・お願いを書いている途中は、描き直しで上書きしない
  if(wrap.contains(document.activeElement)&&kit.isTextField(document.activeElement)) return;
  const open=new Set([...wrap.querySelectorAll('details[open]')].map(d=>d.dataset.id));
  wrap.hidden=!list.length;
  wrap.innerHTML=html`${list.map((a,i)=>html`
    <details class="st-fold angle-item" data-id="${a.id}" ${open.has(a.id)?'open':''}>
      <summary><span class="st-fold-main"><span class="st-fold-title a-title">${a.name}</span></span></summary>
      <div class="st-fold-body">
        <label class="field-label" for="angleName${i}">角度の名前</label>
        <input class="field" id="angleName${i}" data-angle="name" autocomplete="off" enterkeyhint="done">
        <label class="field-label" for="angleText${i}">AIへのお願い</label>
        <textarea class="field st-prompt" id="angleText${i}" data-angle="text" rows="4" placeholder="AIへのお願いを書く"></textarea>
        <div class="st-fold-foot">
          <span class="st-state" role="status"></span>
          <button class="btn btn--quiet btn--sm" type="button" data-action="st-angle-del">この角度を消す</button>
        </div>
      </div>
    </details>`)}`;
  wrap.querySelectorAll('.angle-item').forEach(d=>{
    const a=angleById(d.dataset.id); if(!a) return;
    d.querySelector('[data-angle="name"]').value=a.name;
    d.querySelector('[data-angle="text"]').value=a.text;
  });
}

/* ---- 保存の合図（お知らせは出さず、欄の下に短く） ---- */
const stateTimers=new WeakMap();
function flashState(fold, text){
  const el=fold&&fold.querySelector('.st-state'); if(!el) return;
  el.textContent=text; el.classList.add('is-on');
  clearTimeout(stateTimers.get(el));
  stateTimers.set(el, setTimeout(()=>{ el.classList.remove('is-on'); el.textContent=''; }, 4000));
}

/* ---- お願いの文・角度の保存（欄の change） ---- */
async function commitPrompt(el){
  const key=el.dataset.prompt;
  const emptied=!el.value.trim();
  el.value=setPrompt(key, el.value);   // 空なら既定の文に戻る
  draft.clear('prompt:'+key);
  await saveSettings();
  flashState(el.closest('.st-fold'), emptied?'空だったので、はじめの文に戻しました':'保存しました');
}
async function commitAngle(el){
  const fold=el.closest('.angle-item'), a=fold&&angleById(fold.dataset.id);
  // 保存のときは、いまの設定から id で引き直す（同期の受信で設定が入れ替わっていても、書いた内容を落とさない）
  if(!a) return;
  if(el.dataset.angle==='name'){
    a.name=el.value.trim()||a.name; el.value=a.name;
    fold.querySelector('.a-title').textContent=a.name;
  } else a.text=el.value.trim();
  draft.clear('angle:'+a.id+':'+el.dataset.angle);
  await saveSettings();
  flashState(fold, '保存しました');
}
// 保存の前に読み直して残った書きかけを、欄へ戻してそのまま保存する（設定をひらいたとき）
async function recoverDrafts(){
  let dirty=false, first=null;
  for(const [id,key] of PROMPTS){
    const v=draft.get('prompt:'+key); if(v===null) continue;
    draft.clear('prompt:'+key);
    if(v===settings[key]) continue;
    const el=$(id); el.value=setPrompt(key, v); dirty=true;
    const fold=el.closest('.st-fold'); fold.open=true; flashState(fold,'書きかけを保存しました'); first=first||fold;
  }
  for(const k of draft.keys()){
    const m=/^angle:(.+):(name|text)$/.exec(k); if(!m) continue;
    const v=draft.get(k); draft.clear(k);
    const a=angleById(m[1]); if(!a||v===null||v.trim()===a[m[2]]) continue;
    a[m[2]]=v.trim(); dirty=true;
    renderAngles();
    const fold=[...document.querySelectorAll('#angleList .angle-item')].find(d=>d.dataset.id===m[1]);
    if(fold){ fold.open=true; flashState(fold,'書きかけを保存しました'); first=first||fold; }
  }
  if(dirty){ await saveSettings(); if(first) scrollTo(first); }
}

/* ============ 書き出し（Markdown） ============ */
function saveFile(text, type, name){
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=document.createElement('a');
  a.href=url; a.download=name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function exportRange(){
  let from=$('exFrom').value, to=$('exTo').value;
  if(!from||!to){ toast('期間を選んでください'); return; }
  if(from>to){ const t=from; from=to; to=t; }
  const res=await buildExportMd(from,to);
  if(!res.hasContent){ toast('この期間に記録がありません'); return; }
  try{
    saveFile(res.text, 'text/markdown;charset=utf-8', exportFileName(from,to));
    toast('書き出しました');
  }catch(e){
    try{ await navigator.clipboard.writeText(res.text); toast('保存できない環境のためコピーしました'); }
    catch(e2){ toast('書き出しに失敗しました'); }
  }
}

/* ============ バックアップ（JSON・丸ごと）と復元 ============ */
function lastBackupLabel(){
  try{ const t=Number(localStorage.getItem(LAST_BACKUP)); if(t) return jpDateShort(fmtKey(new Date(t))); }catch(e){}
  return '';
}
function renderLastBackup(){
  const el=$('lastBackup'); if(!el) return;
  const last=lastBackupLabel();
  el.textContent=last?('この端末で最後に保存した日：'+last):'この端末では、まだ保存していません';
}
async function saveBackup(){
  const backup=await buildBackup();
  if(!Object.keys(backup.data).length){ toast('バックアップする記録がありません'); return; }
  const json=JSON.stringify(backup);
  try{
    saveFile(json, 'application/json', backupFileName());
    try{ localStorage.setItem(LAST_BACKUP, String(Date.now())); }catch(e){}
    renderLastBackup();
    toast('バックアップを保存しました');
    return true;
  }catch(e){
    try{ await navigator.clipboard.writeText(json); toast('保存できない環境のためコピーしました'); }
    catch(e2){ toast('バックアップに失敗しました'); }
  }
}
async function onRestoreFile(file){
  let rawText;
  try{ rawText=await file.text(); }
  catch(e){ toast('JSON を読み取れませんでした'); return; }
  const r=readBackup(rawText);
  if(r.error==='json'){ toast('JSON を読み取れませんでした'); return; }
  if(r.error==='notfumi'){ toast('文のバックアップではないようです'); return; }
  if(r.error==='newer'){ toast('新しいバージョンのバックアップです。アプリを更新してください'); return; }
  const obj=r.obj, legacy=r.legacy;
  const days=Object.keys(obj.data).filter(k=>k.startsWith('journal:day:')).length;
  const when=obj.exportedAt?('（'+jpDateShort(fmtKey(new Date(obj.exportedAt)))+' 書き出し）'):'';
  let desc;
  if(legacy){
    desc=`別アプリのバックアップを変換して、${days} 日分（呟き ${legacy.messages} 件・振り返り ${legacy.reflections} 件）${when}を取り込みます。`;
    if(legacy.skippedRecords) desc+=` 睡眠・歩数の記録 ${legacy.skippedRecords} 件は対応する項目がないため取り込みません。`;
  } else {
    desc=`${days} 日分の記録${when}を取り込みます。`;
  }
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
  await kit.closeSheet();
  // 画面を作り直す（伝言は旧形式の吸収も含めて読み直す）
  await loadLetters();
  await absorbToTomorrow();
  await loadSettings();
  await bus.emit('data:changed');
  toast(mode==='overwrite'?'上書きで復元しました':'マージして復元しました');
}

/* ============ あぶない操作 ============ */
// 日々の記録をすべて消す：不可逆で稀な操作なので、消える量を見せて確認する。消すのは journal:day:* だけ。
async function confirmResetData(){
  const n=await countDays();
  if(!n){ toast('消す日々の記録は、ありません'); return; }
  const last=lastBackupLabel();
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
  await kit.closeSheet();
  await bus.emit('data:changed'); await bus.emit('days:changed');
  toast('まっさらにしました');
}
// プロンプトを既定に戻す：書き換えた文と、自分で足した角度が消えるので確認し、戻したあとも取り消せるようにする
async function confirmResetPrompts(){
  const own=(settings.anglePrompts||[]).filter(a=>!/^d\d+$/.test(a.id)).length;
  const ok=await kit.confirmDialog({
    title:'プロンプトを既定に戻しますか',
    body:'AIへのお願い 6 つと、読み解きの角度の一覧が、はじめの内容に戻ります。\n書き換えた文は消え、角度の一覧も置き換わります'
      +(own?'（自分で足した角度 '+own+' 件も、一覧から無くなります）':'（自分で足した角度があれば、それも一覧から無くなります）')+'。',
    note:'戻したあと、お知らせの「もとに戻す」で取り消せます。',
    actions:[{label:'既定に戻す', value:'reset', kind:'secondary'}]
  });
  if(ok!=='reset') return;
  const snap=snapshotPrompts();
  const after=async()=>{ await loadSettings(); await bus.emit('data:changed'); };
  await kit.undoable(async()=>{ resetPromptsToDefault(); await saveSettings(); }, ()=>restorePrompts(snap), 'プロンプトを既定に戻しました', {after});
}

/* ============ シートの中の移動 ============ */
// シートの本文の中だけで、要素を見える所へ送る（祖先を巻き込まない）
function scrollTo(el, align){
  const box=$('settingsBody'); if(!box||!el) return;
  const top=el.getBoundingClientRect().top-box.getBoundingClientRect().top+box.scrollTop
    -(align==='top'?12:Math.max(12,(box.clientHeight-el.offsetHeight)/2));
  box.scrollTo({top:Math.max(0,top), behavior:'auto'});
}
function gotoSection(name){
  const sec=document.querySelector('#settingsSheet [data-section="'+name+'"]'); if(!sec) return;
  scrollTo(sec,'top');
  const h=sec.querySelector('.st-head');
  if(h){ h.tabIndex=-1; try{ h.focus({preventScroll:true}); }catch(e){} }
}
// 日付に上限のある入力欄を、いまの「きょう」に合わせる
function setDateLimits(){ $('exFrom').max=$('exTo').max=todayKey; }

/* ============ mount（main.js が、保存庫の準備と各画面の取り付けのあとに呼ぶ） ============ */
export async function mount(){
  const root=$('settingsSheet');
  await loadSettings();
  renderLastBackup();

  kit.actions(root, {
    'st-rem':async el=>{
      settings.rem=!settings.rem;
      el.setAttribute('aria-checked', settings.rem?'true':'false');
      $('remTimeRow').hidden=!settings.rem;
      await saveSettings();
    },
    'st-angle-add':async()=>{
      const a=await addAngle();
      const active=document.activeElement; if(active&&active.blur) active.blur();
      renderAngles();
      const fold=[...root.querySelectorAll('#angleList .angle-item')].find(d=>d.dataset.id===a.id);
      if(fold){ fold.open=true; scrollTo(fold); const n=fold.querySelector('[data-angle="name"]'); n.focus({preventScroll:true}); n.select(); }
    },
    'st-angle-del':async el=>{
      const fold=el.closest('.angle-item'), id=fold.dataset.id;
      const snap=snapshotAngle(id);
      if(!snap) return;
      draft.clear('angle:'+id+':name'); draft.clear('angle:'+id+':text');
      const i=[...root.querySelectorAll('#angleList .angle-item')].indexOf(fold);
      await kit.undoable(()=>removeAngle(id), ()=>restoreAngle(snap), '角度を消しました', {after:()=>{
        const active=document.activeElement; if(active&&fold.contains(active)&&active.blur) active.blur();
        renderAngles();
        // 消した行にあったフォーカスは、同じ位置の角度（無ければ「角度を足す」）へ
        if(kit.focusLost()&&kit.sheetOpen('settingsSheet')){
          const items=[...root.querySelectorAll('#angleList .angle-item > summary')];
          const t=items[Math.min(i,items.length-1)]||$('addAngle');
          try{ t.focus({preventScroll:true}); }catch(e){}
        }
      }});
    },
    'st-reset-prompts':()=>confirmResetPrompts(),
    'st-export':()=>exportRange(),
    'st-backup':()=>saveBackup(),
    'st-restore':()=>$('restoreFile').click(),
    'st-reset-data':()=>confirmResetData()
  });

  // 欄を離れたら保存（change）。打っている途中は控える（input）
  kit.on(root,'change','#remTime', async el=>{ settings.remTime=el.value; await saveSettings(); });
  kit.on(root,'change','[data-prompt]', el=>commitPrompt(el));
  kit.on(root,'change','[data-angle]', el=>commitAngle(el));
  kit.on(root,'input','[data-prompt]', el=>{
    const key=el.dataset.prompt;
    if(el.value===settings[key]) draft.clear('prompt:'+key); else draft.set('prompt:'+key, el.value);
  });
  kit.on(root,'input','[data-angle]', el=>{
    const fold=el.closest('.angle-item'), a=fold&&angleById(fold.dataset.id); if(!a) return;
    const k='angle:'+a.id+':'+el.dataset.angle;
    if(el.value===a[el.dataset.angle]) draft.clear(k); else draft.set(k, el.value);
  });
  // 角度の名前の欄で Enter：保存して、お願いの欄へ（IME の変換中は何もしない）
  kit.on(root,'keydown','[data-angle="name"]', (el,e)=>{
    if(e.key!=='Enter'||e.isComposing||e.keyCode===229) return;
    e.preventDefault();
    const t=el.closest('.angle-item').querySelector('[data-angle="text"]'); if(t) t.focus();
  });
  $('restoreFile').addEventListener('change', e=>{ const f=e.target.files[0]; e.target.value=''; if(f) onRestoreFile(f); });

  // Markdown の書き出し：はじめは「きょうまでの 30 日」
  const ago=new Date(today); ago.setDate(ago.getDate()-29);
  $('exFrom').value=fmtKey(ago);
  $('exTo').value=todayKey;
  setDateLimits();
  bus.on('today:changed', ()=>setDateLimits());

  bus.on('sheet:open', ({id})=>{ if(id==='settingsSheet'){ renderLastBackup(); return recoverDrafts(); } });
  bus.on('settings:goto', ({section})=>gotoSection(section));
}

/* ============ 同期（Firebase・任意）の表示 ============ */
// ほかの端末の変更を受けて、読み直す（各画面は 'data:changed' を聞いて自分で描き直す。入力中・書きかけの欄は各画面が守る）
export async function syncRefreshUI(){
  await loadLetters();
  await loadSettings();
  await bus.emit('data:changed');
}
/* ヘッダーの雲：'on'=同期済み／'syncing'=同期中／'off'=未同期／'wait'=準備中。
   見せるのは、同期中と「同期していたはずなのに、いまは同期できていない」ときだけ（ふだんは出さない）。 */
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
  const st=$('syncStatus'), dt=$('syncDetail'), btn=$('syncLoginBtn');
  if(!st||!dt||!btn) return;
  const on=!!(fb&&fb.user);
  st.textContent=on?'ログイン中':'未ログイン';
  st.classList.toggle('badge--accent', on);
  dt.textContent=on?(fb.user.email||'ログイン済み'):'この端末のみに保存';
  btn.textContent=on?'ログアウト':'Googleでログイン';
  refreshSyncBadge();
}
// core/sync.js からの知らせを受けて表示を更新する（main.js が setSyncUI に渡す）
export const syncHandlers={
  refresh:()=>syncRefreshUI(),
  activity:()=>refreshSyncBadge(),
  toast:(msg)=>toast(msg),
  state(kind, e){
    const btn=$('syncLoginBtn'), dt=$('syncDetail');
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
// ログインボタンの配線（main.js が、起動の成否に関わらず最初に呼ぶ。この時点で #syncLoginBtn が index.html にあること）
export function wireSyncUI(){
  const btn=$('syncLoginBtn');
  if(!btn) return;
  btn.onclick=()=>{
    // 自分でログアウトした端末では雲を出さない／ログインし直したら、また異常を知らせる
    try{ if(fb&&fb.user) localStorage.setItem(SYNC_QUIET,'1'); else localStorage.removeItem(SYNC_QUIET); }catch(e){}
    syncToggleLogin();
  };
}

/* ============ 検証・デバッグ用の公開口（main.js が window.__fumi に載せる） ============ */
export function getState(){ return {}; }
