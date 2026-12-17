/* 起動の順番を決める入口。
   1. core/sync.js の読み込み（保存庫の書き込みフックに同期の送信を掛ける。最初の書き込みより前。掛かっていることをここで確かめる）
   2. シェルの取り付け（ナビ・日付ナビ・キー操作・見た目。データに依らない）
   3. 同期の表示とボタンの配線（起動の成否に関わらず）
   4. 保存庫を開く → サンプルの掃除 → 伝言の読込 → 旧形式の伝言の吸収 → 画面の取り付け
      （画面 js/ui/*.js を 1 つずつ守って取り付ける。設定＝settings.js は設定の読み込みを兼ねるので最後）
   5. 同期の初期化（4 のどこかで転けても、同期だけは生かす）
   画面の取り付けが済むと <html data-ready="1">（検証の道具が待つ目印）。
   保存庫を開けない（4 の前半で転けた）ときは、空の日記を見せずに知らせる（#bootFail の文言を差し替え、画面は隠す＝書けない）。
   書き込みの失敗は core/store.js の setFailHook → kit.writeFailed（お知らせ）。 */
import * as sync from './core/sync.js';
import * as store from './core/store.js';
import * as dates from './core/dates.js';
import * as i18n from './core/i18n.js';
import * as model from './core/model.js';
import * as merge from './core/merge.js';
import * as backup from './core/backup.js';
import * as ai from './core/ai.js';
import * as markdown from './core/markdown.js';
import * as kit from './ui/kit.js';
import * as shell from './ui/shell.js';
import * as share from './ui/share.js';
import * as utsuroi from './ui/utsuroi.js';
import * as fubako from './ui/fubako.js';
import * as enikki from './ui/enikki.js';
import * as history from './ui/history.js';
import * as search from './ui/search.js';
import * as reflect from './ui/reflect.js';
import * as letter from './ui/letter.js';
import * as murmur from './ui/murmur.js';
import * as settings from './ui/settings.js';

const {Store}=store;
// 書き込みが同期に流れる状態になっていること（掛かっていなければ、書き込む前に知らせる）
if(!store.hasWriteHook()) console.error('[fumi] 同期フックが掛かっていません（core/sync.js の読み込みを確かめてください）');

store.setFailHook(err=>kit.writeFailed(err));
let storeReady=false;   // 保存庫を開いて、記録を読み終えたか
async function boot(){
  await Store.init();
  await merge.cleanSampleData();
  await model.loadLetters();
  await merge.absorbToTomorrow();   // 旧形式（day.toTomorrow）を journal:letters へ
  storeReady=true;
  kit.safely('share', ()=>share.mount());
  kit.safely('utsuroi', ()=>utsuroi.mount());
  kit.safely('fubako', ()=>fubako.mount());
  kit.safely('enikki', ()=>enikki.mount());
  await kit.safely('history', ()=>history.mount());
  kit.safely('search', ()=>search.mount());
  kit.safely('reflect', ()=>reflect.mount());
  kit.safely('letter', ()=>letter.mount());
  await kit.safely('murmur', ()=>murmur.mount());
  await kit.safely('settings', ()=>settings.mount());
  document.documentElement.dataset.ready='1';
}

// 検証・デバッグ用の公開口。画面からは使わない。
window.__fumi={
  Store, dates, i18n, model, merge, backup, ai, markdown, sync, kit, shell, settingsUi:settings, share, utsuroi, fubako, enikki, history, search, reflect, letter, murmur,
  get state(){ return {...settings.getState(), ...utsuroi.getState(), ...fubako.getState(), ...enikki.getState(), ...history.getState(), ...search.getState(), ...reflect.getState(), ...letter.getState(), ...murmur.getState()}; },
  get settings(){ return model.settings; },
  get LETTERS(){ return model.LETTERS; },
  get todayKey(){ return dates.todayKey; },
  get fb(){ return sync.fb; }
};

// 「うまく開けませんでした」の知らせ（index.html）が先に出ていたら、引っ込める（読み込みが遅かっただけのとき）
kit.safely('boot notice', ()=>{
  const b=document.getElementById('bootFail'), a=document.getElementById('app');
  if(b) b.hidden=true;
  if(a) a.style.display='';
});
kit.safely('shell', ()=>shell.init());
sync.setSyncUI(settings.syncHandlers);
// ログインボタンの配線と同期の初期化は、アプリ初期化の成否に関わらず必ず走らせる
settings.wireSyncUI();
// 保存庫を開けなかった：空の画面（記録が消えたように見える）を出さず、知らせて止める
function storeFailed(e){
  const b=document.getElementById('bootFail'), a=document.getElementById('app');
  const h=document.getElementById('bootFailTitle'), x=document.getElementById('bootFailText');
  if(h) h.textContent=i18n.t('記録を開けませんでした');
  if(x) x.textContent=i18n.t('ほかのタブやウィンドウで文を開いていたら、それを閉じてから開き直してください。記録は消えていません。');
  if(b){ b.hidden=false; b.dataset.reason='store'; }
  if(a) a.style.display='none';
  document.documentElement.dataset.bootFailed='store';
}
boot()
  .catch(e=>{ console.warn('[fumi] init error:',e); if(!storeReady) kit.safely('store failed', ()=>storeFailed(e)); })
  .finally(()=>{ sync.initSync(); });
