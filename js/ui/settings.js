/* 設定（スマホ＝全画面、600px 以上＝中央の窓）と、同期の表示。
   枠は index.html の <dialog id="settingsSheet">（マークアップは作り置き。#syncLoginBtn は起動より前に配線するので、後から組み立てない）。
   見た目は css/screens.css の「設定」。開くのは shell.openSettings(section)。

   ■ まとまり（上から。data-section の名前で呼べる）
     daily   日々          リマインド（rem / remTime を控えるだけ。通知はまだ届かない、と書いてある）
     look    見た目と操作  明るい／暗い（保存は localStorage の fumi:theme。切り替えは shell）・一文字のキー操作 N・/ の入切（fumi:singleKeys。shell）
     ai      AIへのお願い   お願いの文 6 つ・読み解きの角度（欄を離れたとき＝change で保存。お知らせは出さず、欄の下に「保存しました」）
     keep    記録を守る    同期の状態とログイン／バックアップの保存と復元（最後に保存した日＝fumi:lastBackupAt）／Markdown の書き出し
     danger  あぶない操作  日々の記録（journal:day:*）をすべて消す。消す範囲はこれだけ（届いた文・文箱・読み解き・絵日記・設定は残る）
   ■ 守り
     - 保存の契機は欄の change（フォーカスが外れたとき・シートを閉じたとき）。空のお願いは既定の文に戻る（core の setPrompt）。
     - 打っている途中の文は kit.draft に控える（prompt:<項目>／angle:<id>:name｜text）。保存したら消す。
       保存の前に読み直した（再読み込み）ときは、次に設定をひらいたときに欄へ戻すだけ（ひらいただけでは保存しない。
       同期で届いた新しい値を、古い書きかけで黙って上書きしないため）。戻した欄は、触れて離れたときに保存する
       （打ち直さなくても、欄を離れたとき＝focusout に、保存済みの値と違えば保存する）。
     - 同期の受信・復元の描き直し（refresh）は、フォーカスのある欄と、書きかけ（控え）を映している欄に触れない。
       角度の一覧は、並びが同じなら欄を作り直さず中身だけ合わせる。並びが変わったときは、書いている途中なら作り直さず、
       欄を離れて保存したあとに作り直す。
     - 角度の保存は、一覧の並び順で設定を引き、id が合うことを確かめてから書く（同じ id が 2 つあっても、書いた行に入る）。
       書いていた角度が、ほかの端末で消されていたら知らせる。「角度を足す」の連打は 1 回にまとめる。
     - 「プロンプトを既定に戻す」は確認 → 実行 → お知らせから「もとに戻す」。「日々の記録をすべて消す」は確認（件数・最後のバックアップ・先に保存）。
       既定に戻したあとに、お願いの文・角度を書き換えたら（足す・消すも）、そのお知らせは閉じる（「もとに戻す」で、あとの編集まで消さない）。
       それでも戻すときは、戻した直後の値から変わっていないことを確かめてから戻す（変わっていたら「もとに戻せませんでした」）。
     - 先頭のチップの列（.st-jump）から、各まとまりへ送れる（gotoSection と同じ）。
     - 消した行などでフォーカスを移すときは、移した先が見えるところまで送る（focusSeen）。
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
  const sk=$('singleKeyToggle'); if(sk) sk.setAttribute('aria-checked', shell.singleKeys()?'true':'false');
  $('remTimeRow').hidden=!settings.rem;
  // フォーカスのある欄は、描き直しで上書きしない
  const put=(el,v)=>{ if(el&&document.activeElement!==el&&el.value!==v) el.value=v; };
  put($('remTime'), settings.remTime);
  // 書きかけ（控え）を映している欄も、上書きしない
  for(const [id,key] of PROMPTS){ const el=$(id), dv=draft.get('prompt:'+key); if(!(el&&dv!==null&&el.value===dv)) put(el, settings[key]); }
  renderAngles();
}

/* ---- 読み解きの角度 ---- */
const angleById=id=>(settings.anglePrompts||[]).find(x=>x.id===id);
const angleFolds=()=>[...document.querySelectorAll('#angleList .angle-item')];
// 行（fold）に当たる角度：一覧の並び順で引き、id が合うことを確かめる（同じ id が 2 つあっても取り違えない）。
// 並びがずれていたら（同期で入れ替わった）、id が 1 つだけ合うものを引く。無ければ null。
function angleOfFold(fold){
  const list=settings.anglePrompts||[], i=angleFolds().indexOf(fold);
  if(i>=0&&list[i]&&list[i].id===fold.dataset.id) return list[i];
  const same=list.filter(x=>x.id===fold.dataset.id);
  return same.length===1?same[0]:null;
}
// 欄に、いまの設定の値を映す。フォーカスのある欄と、控え（書きかけ）のある欄は、控えのほうを保つ
function fillAngleFields(){
  const list=settings.anglePrompts||[], seen=new Set();
  angleFolds().forEach((d,i)=>{
    const a=list[i]; if(!a||a.id!==d.dataset.id) return;
    const first=!seen.has(a.id); seen.add(a.id);   // 控えは id ごと。同じ id が並んでいたら先頭の行にだけ映す
    d.querySelector('.a-title').textContent=a.name;
    for(const f of ['name','text']){
      const el=d.querySelector('[data-angle="'+f+'"]'); if(document.activeElement===el) continue;
      const dv=first?draft.get('angle:'+a.id+':'+f):null;
      const v=dv!==null?dv:a[f];
      if(el.value!==v) el.value=v;
    }
  });
}
function renderAngles(){
  const wrap=$('angleList'); if(!wrap) return;
  const list=settings.anglePrompts||[];
  $('angleCount').textContent=list.length?list.length+' 件':'';
  // 並びが同じなら、作り直さず中身だけ合わせる（フォーカス・ひらいた行・入力位置を保つ）
  const folds=angleFolds();
  if(folds.length===list.length&&folds.every((d,i)=>d.dataset.id===list[i].id)){ wrap.hidden=!list.length; fillAngleFields(); return; }
  // 名前・お願いを書いている途中は、作り直さない（欄を離れて保存したあとに作り直す）
  if(wrap.contains(document.activeElement)&&kit.isTextField(document.activeElement)) return;
  const hadFocus=wrap.contains(document.activeElement)?document.activeElement.closest('.angle-item'):null;
  const focusId=hadFocus?hadFocus.dataset.id:null;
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
  fillAngleFields();
  // 作り直しで消えたフォーカスは、同じ角度の行（無ければ「角度を足す」）へ
  if(focusId!==null&&kit.focusLost()){
    const t=angleFolds().find(d=>d.dataset.id===focusId);
    focusSeen(t?t.querySelector('summary'):$('addAngle'));
  }
}

/* ---- 保存の合図（お知らせは出さず、欄の下に短く） ---- */
const stateTimers=new WeakMap();
function flashState(fold, text, stay){
  const el=fold&&fold.querySelector('.st-state'); if(!el) return;
  el.textContent=text; el.classList.add('is-on');
  clearTimeout(stateTimers.get(el));
  // stay＝消さずに出しておく（戻した書きかけ：まだ保存していないことが分かるように。保存の合図で置き換わる）
  if(!stay) stateTimers.set(el, setTimeout(()=>{ el.classList.remove('is-on'); el.textContent=''; }, 4000));
}
const RECOVERED='書きかけを戻しました。欄を離れると保存します';
const RESET_DONE='プロンプトを既定に戻しました';
// お願いの文・角度を書き換えた：既定に戻したときの「もとに戻す」は、もう出さない（戻すと、この編集まで消えるため）
const edited=()=>kit.dismissToast(RESET_DONE);
// フォーカスを移し、シートの本文の見える範囲に無ければ送る
function focusSeen(el){
  if(!el) return;
  try{ el.focus({preventScroll:true}); }catch(e){ return; }
  const box=$('settingsBody'); if(!box) return;
  const r=el.getBoundingClientRect(), b=box.getBoundingClientRect();
  if(r.top<b.top+8||r.bottom>b.bottom-8) scrollTo(el);
}

/* ---- お願いの文・角度の保存（欄の change） ---- */
async function commitPrompt(el){
  const key=el.dataset.prompt;
  const emptied=!el.value.trim();
  el.value=setPrompt(key, el.value);   // 空なら既定の文に戻る
  draft.clear('prompt:'+key);
  edited();
  await saveSettings();
  flashState(el.closest('.st-fold'), emptied?'空だったので、はじめの文に戻しました':'保存しました');
}
async function commitAngle(el){
  const fold=el.closest('.angle-item'); if(!fold) return;
  const field=el.dataset.angle, id=fold.dataset.id;
  // 保存のときは、いまの設定から引き直す（同期の受信で設定が入れ替わっていても、書いた内容を落とさない）
  const a=angleOfFold(fold);
  if(!a){
    // 書いていた角度が、もう無い（ほかの端末で消された）：控えを片づけ、一覧を合わせて知らせる
    if(!angleById(id)){ draft.clear('angle:'+id+':name'); draft.clear('angle:'+id+':text'); toast('この角度は、ほかの端末で消されています'); }
    if(el.blur&&document.activeElement===el) el.blur();
    renderAngles();
    return;
  }
  const i=(settings.anglePrompts||[]).indexOf(a);
  if(field==='name'){ a.name=el.value.trim()||a.name; el.value=a.name; }
  else a.text=el.value.trim();
  draft.clear('angle:'+a.id+':'+field);
  edited();
  await saveSettings();
  renderAngles();   // 書いている間に届いていた変更（ほかの角度の改名・増減）を、一覧に映す
  flashState(angleFolds()[i]||fold, '保存しました');
}
/* 欄を離れたとき（focusout）。change が来ない場合の受け皿：
   - 控え（書きかけ）がある欄＝利用者が書いた文（戻した書きかけに触れずに離れた、など）→ 保存済みの値と違えば保存する。
   - 控えが無い欄＝利用者は変えていない → 保存しない。フォーカスの間に届いた新しい値（同期）を、ここで欄に映す。 */
function commitIfChanged(el){
  if(el.dataset.prompt){
    const key=el.dataset.prompt;
    if(draft.get('prompt:'+key)!==null){ if(el.value!==settings[key]) return commitPrompt(el); draft.clear('prompt:'+key); return; }
    if(el.value!==settings[key]) el.value=settings[key];
    return;
  }
  const fold=el.closest('.angle-item'); if(!fold) return;
  const a=angleOfFold(fold), f=el.dataset.angle;
  if(!a) return commitAngle(el);   // 角度が無くなっている：知らせて一覧を合わせる
  if(draft.get('angle:'+a.id+':'+f)!==null){
    if(f==='name'?(!!el.value.trim()&&el.value.trim()!==a.name):(el.value.trim()!==a.text)) return commitAngle(el);
    draft.clear('angle:'+a.id+':'+f);
  }
  if(el.value!==a[f]) el.value=a[f];
  renderAngles();
}
// 保存の前に読み直して残った書きかけを、欄へ戻す（設定をひらいたとき）。ここでは保存しない
function recoverDrafts(){
  let first=null;
  for(const [id,key] of PROMPTS){
    const v=draft.get('prompt:'+key); if(v===null) continue;
    if(v===settings[key]){ draft.clear('prompt:'+key); continue; }
    const el=$(id);
    if(document.activeElement!==el&&el.value!==v) el.value=v;
    const fold=el.closest('.st-fold'); fold.open=true; flashState(fold, RECOVERED, true); first=first||fold;
  }
  let any=false;
  for(const k of draft.keys()){
    const m=/^angle:(.+):(name|text)$/.exec(k); if(!m) continue;
    const v=draft.get(k), a=angleById(m[1]);
    if(!a||v===null||v.trim()===a[m[2]]){ draft.clear(k); continue; }
    any=true;
  }
  if(any){
    renderAngles();   // 控えを欄に映す（fillAngleFields）
    const seen=new Set();
    for(const fold of angleFolds()){
      const id=fold.dataset.id; if(seen.has(id)) continue; seen.add(id);
      if(draft.get('angle:'+id+':name')===null&&draft.get('angle:'+id+':text')===null) continue;
      fold.open=true; flashState(fold, RECOVERED, true); first=first||fold;
    }
  }
  if(first) scrollTo(first);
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
  // 上書きは「全部消してから書く」ので、途中で止まると半端になる。そのときは、もう一度復元するよう知らせる
  await kit.saving(()=>restoreData(obj, mode), mode==='overwrite'?'復元が途中で止まりました。バックアップのファイルから、もう一度復元してください':'復元が途中で止まりました。もう一度復元してください');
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
  toast('日々の記録を消しました');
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
  let reset=null;   // 既定に戻した直後の値（戻すときに、そのあと変わっていないことを確かめる）
  const after=async()=>{ await loadSettings(); await bus.emit('data:changed'); };
  await kit.undoable(async()=>{ resetPromptsToDefault(); await saveSettings(); reset=snapshotPrompts(); }, ()=>restorePrompts(snap, reset), RESET_DONE,
    {after, failedMessage:'既定に戻したあとに書き換えたため、もとに戻せませんでした'});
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
  const sec=document.querySelector('#settingsSheet .st-group[data-section="'+name+'"]'); if(!sec) return;
  scrollTo(sec,'top');
  const h=sec.querySelector('.st-head');
  if(h){ h.tabIndex=-1; try{ h.focus({preventScroll:true}); }catch(e){} }
}
// 日付に上限のある入力欄を、いまの「きょう」に合わせる
function setDateLimits(){ $('exFrom').max=$('exTo').max=todayKey; }

/* ============ mount（main.js が、保存庫の準備と各画面の取り付けのあとに呼ぶ） ============ */
let adding=false;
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
      // 続けて押されても 1 回にまとめる（同じ瞬間に足すと id（'u'+時刻）が重なる）
      if(adding) return;
      adding=true;
      try{
        edited();
        const a=await addAngle();
        const active=document.activeElement; if(active&&active.blur) active.blur();
        renderAngles();
        const fold=angleFolds()[(settings.anglePrompts||[]).indexOf(a)]||angleFolds().find(d=>d.dataset.id===a.id);
        if(fold){ fold.open=true; scrollTo(fold); const n=fold.querySelector('[data-angle="name"]'); n.focus({preventScroll:true}); n.select(); }
      } finally { adding=false; }
    },
    'st-angle-del':async el=>{
      const fold=el.closest('.angle-item'), id=fold.dataset.id;
      const snap=snapshotAngle(id);
      if(!snap) return;
      draft.clear('angle:'+id+':name'); draft.clear('angle:'+id+':text');
      edited();
      const i=[...root.querySelectorAll('#angleList .angle-item')].indexOf(fold);
      await kit.undoable(()=>removeAngle(id), ()=>restoreAngle(snap), '角度を消しました', {after:()=>{
        const active=document.activeElement; if(active&&fold.contains(active)&&active.blur) active.blur();
        renderAngles();
        // 消した行にあったフォーカスは、同じ位置の角度（無ければ「角度を足す」）へ
        if(kit.focusLost()&&kit.sheetOpen('settingsSheet')){
          const items=[...root.querySelectorAll('#angleList .angle-item > summary')];
          focusSeen(items[Math.min(i,items.length-1)]||$('addAngle'));
        }
      }});
    },
    'st-reset-prompts':()=>confirmResetPrompts(),
    'st-goto':el=>gotoSection(el.dataset.section),
    'st-single-keys':el=>{
      shell.setSingleKeys(!shell.singleKeys());
      el.setAttribute('aria-checked', shell.singleKeys()?'true':'false');
    },
    'st-export':()=>exportRange(),
    'st-backup':()=>saveBackup(),
    'st-restore':()=>$('restoreFile').click(),
    'st-reset-data':()=>confirmResetData()
  });

  // 欄を離れたら保存（change）。打っている途中は控える（input）
  kit.on(root,'change','#remTime', async el=>{ settings.remTime=el.value; await saveSettings(); });
  kit.on(root,'change','[data-prompt]', el=>commitPrompt(el));
  kit.on(root,'change','[data-angle]', el=>commitAngle(el));
  kit.on(root,'focusout','[data-prompt],[data-angle]', el=>commitIfChanged(el));
  kit.on(root,'input','[data-prompt]', el=>{
    const key=el.dataset.prompt;
    if(el.value===settings[key]) draft.clear('prompt:'+key); else draft.set('prompt:'+key, el.value);
  });
  kit.on(root,'input','[data-angle]', el=>{
    const fold=el.closest('.angle-item'), a=fold&&angleOfFold(fold); if(!a) return;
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

  bus.on('sheet:open', ({id})=>{ if(id==='settingsSheet'){ renderLastBackup(); $('singleKeyToggle').setAttribute('aria-checked', shell.singleKeys()?'true':'false'); return recoverDrafts(); } });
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
