/* 設定まわり（まだ作り直していない残り）を 1 つのモジュールにまとめたもの。
   枠（ナビ・ヘッダー・選択日・キー操作）は js/ui/shell.js、部品の動き（シート・トースト・取り消し・下書き）は js/ui/kit.js、
   各画面は js/ui/*.js（呟き＝murmur.js・届いた文＝letter.js・振り返り＝reflect.js・うつろい＝utsuroi.js・文箱＝fubako.js・
   履歴＝history.js・絵日記＝enikki.js・ことばで探す＝search.js・AI 共有シート＝share.js）。
   ここに残っているのは：設定シートの中身（リマインド・プロンプト・読み解きの角度・書き出し・バックアップと復元・まっさらに）と、
   同期の表示（雲・設定の同期欄）、同期の受信・復元のあとの描き直しの合図。
   各画面へは、同期の受信・復元・設定の変更を kit.bus の 'data:changed' で、日の記録を書き換えたことを 'days:changed' で知らせる
   （各画面が自分で描き直す。入力中・書きかけの欄は各画面が守る）。
   起動の順番は js/main.js を参照。 */
import * as kit from './ui/kit.js';
import * as shell from './ui/shell.js';
import {fmtKey, jpDateShort, today, todayKey} from './core/dates.js';
import {resetDays, loadLetters,
  settings, loadSettingsData, saveSettings, setPrompt, resetPromptsToDefault, addAngle, removeAngle,
  countDays,
  snapshotAngle, restoreAngle,
  snapshotPrompts, restorePrompts} from './core/model.js';
import {absorbToTomorrow} from './core/merge.js';
import {buildExportMd, exportFileName, buildBackup, backupFileName, readBackup, restoreData} from './core/backup.js';
import {fb, syncBusy, syncToggleLogin} from './core/sync.js';

const {toast}=kit;
const $id=id=>document.getElementById(id);

// 日の記録を書き換えたことを知らせる（履歴＝js/ui/history.js が「つづけて◯日」とカレンダーを数え直す）
function refreshMeta(){ return kit.bus.emit('days:changed'); }
function closeSheets(){ return kit.closeSheet(); }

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
      await kit.undoable(()=>removeAngle(a.id),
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
  await kit.bus.emit('data:changed');   // 各画面（js/ui/*.js）は、これを聞いて描き直す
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
  await kit.bus.emit('data:changed'); await refreshMeta();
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
  const after=async()=>{ await loadSettings(); await kit.bus.emit('data:changed'); };
  await kit.undoable(async()=>{ resetPromptsToDefault(); await saveSettings(); }, ()=>restorePrompts(snap), 'プロンプトを既定に戻しました', {after});
}

// 祖先を巻き込まず、指定のスクロール容器の中だけで要素を中ほどに出す（設定シートの中で使う）
function scrollIntoContainer(container, el){
  if(!container||!el) return;
  const top=el.getBoundingClientRect().top - container.getBoundingClientRect().top
    + container.scrollTop - (container.clientHeight - el.clientHeight)/2;
  container.scrollTo({top:Math.max(0,top), behavior:'auto'});
}

/* ============ シェルからの知らせ（js/ui/shell.js） ============ */
// 「きょう」が変わった（日付をまたいだ）：日付に上限のある入力欄を合わせ直す
kit.bus.on('today:changed', ()=>setDateLimits());
// 日付に上限・下限のある入力欄を、いまの「きょう」に合わせる
function setDateLimits(){
  ['exFrom','exTo'].forEach(id=>{ $id(id).max=todayKey; });
}

/* ============ mount（画面の取り付け） ============
   main.js が Store.init → サンプル掃除 → 伝言の読込 → 旧形式の吸収 を済ませてから呼ぶ。
   配線は 1 つずつ守って行う（どれかが失敗しても、残りと同期は生きる）。 */
export async function mount(){
  await loadSettings();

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

}

/* ============ 同期（Firebase・任意）の表示 ============
   同期そのものは core/sync.js。ここは状態の表示（雲アイコン・設定の同期欄）と、
   他の端末の変更を受けたときの描き直しだけを持つ。 */
// 他端末の変更を受けて画面を作り直す（入力中の欄は上書きしない）
async function syncRefreshUI(){
  await loadLetters();
  await loadSettings();
  await kit.bus.emit('data:changed');   // 各画面（js/ui/*.js）は、これを聞いて描き直す（入力中・書きかけの欄は各画面が守る）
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
export function getState(){ return {}; }
export {loadSettings, refreshMeta, syncRefreshUI, closeSheets, toast};
