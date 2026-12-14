/* 検証をまとめて回す（開発時のみ）。
   使い方: node tools/verify.js [appDir] [outDir] [--baseline=<改修前の版のディレクトリ>] [--driver=old|new] [--skip=shell,dump,ops,toasts,opsync,nav,sync,forward,sw,ui]

   1. check-shell          … SW の SHELL と配信ファイルの突き合わせ
   2. harness dump + compat … 起動時の移行・掃除・補完が golden（改修前の版）と同じ
   3. ops + compat          … 操作シナリオ後の IndexedDB と手順ごとの差分が golden と同じ
                              AI へ渡す文面（ops-ai.json）と、お知らせ（トースト）の文言も比べる。
                              お知らせの文言を意図して変えた段は --skip=toasts
   4. ops-sync              … 同じ操作シナリオをログイン済み（偽の Firebase）で流し、journal:* への書き込み 1 回ごとに
                              同じキー・同じ中身の送信が同じ順で出ている（同期フックを通らない書き込みが無い）
   5. nav + compat          … 移動の導線（検索・日めくり・キー操作・履歴の日送り・画像ビューア）と
                              「断る／何もしない」分岐の、手順ごとの状態・お知らせ・IndexedDB の差分が golden と同じ
   6. sync-check + compat   … 偽の Firebase での同期の流れ（受信した伝言が画面に出て、次の保存でも残ることを含む）が golden と同じ
   7. validate-dump         … 形の検査（ERROR 0）
   8. forward（--baseline を付けたとき）… この版で操作した後の dump を改修前の版に読ませて起動し、値が変わらない
   9. sw-check              … Service Worker を実際に動かし、キャッシュに SHELL が揃い、オフラインで起動する
                              （--baseline を付けたときは、改修前の版からの入れ替えと、
                                index.html / service-worker.js の新旧がずれた 2 状態も）
  10. ui-check（新しい UI のみ）… Tab でずれない・0時またぎ・消す→もとに戻す・書きかけ・キー操作・キーボード表示中の下端・見た目の切替
   どれかが失敗したら終了コード 1（最後まで回してから知らせる）。 */
const {spawnSync}=require('child_process'), path=require('path'), fs=require('fs');
const L=require('./lib.js');
const {pos,opt}=L.parseArgs(process.argv.slice(2));
const appDir=path.resolve(pos[0]||path.join(__dirname,'..'));
const outDir=path.resolve(pos[1]||'out-verify');
const skip=new Set(String(opt.skip||'').split(',').filter(Boolean));
const T=f=>path.join(__dirname,f), G=f=>path.join(__dirname,'golden',f), O=(...f)=>path.join(outDir,...f);
const drv=opt.driver?['--driver='+opt.driver]:[];
const driverName=L.pickDriver(appDir, opt.driver).name;
// 意図した差は tools/ops-expected-diff.md に理由つきで書く（改修前の版＝old ドライバを確かめるときは台帳を使わない）
const exp=f=>(driverName==='old')?[]:['--expected='+T('ops-expected-diff.md'),'--section='+f];
const results=[];
function run(label, args){
  const r=spawnSync(process.execPath, args, {encoding:'utf8', maxBuffer:64*1024*1024});
  const out=((r.stdout||'')+(r.stderr||'')).trim().split('\n');
  const ok=r.status===0;
  console.log((ok?'[ OK ] ':'[FAIL] ')+label);
  for(const l of (ok?out.slice(-2):out.slice(-40))) console.log('       '+l);
  results.push([label,ok]);
  return ok;
}
fs.mkdirSync(outDir,{recursive:true});
if(!skip.has('shell')) run('check-shell', [T('check-shell.js'), appDir]);
if(!skip.has('dump')){
  if(run('harness dump', [T('harness.js'),'dump',appDir,O('dump'),...drv])){
    run('compat dump.json（いまの形の種）', [T('compat.js'), G('dump.json'), O('dump','dump.json'), ...exp('dump.json')]);
    run('compat dump-legacy.json（古い形の種）', [T('compat.js'), G('dump-legacy.json'), O('dump','dump-legacy.json')]);
    run('validate dump.json', [T('validate-dump.js'), O('dump','dump.json')]);
    run('validate dump-legacy.json', [T('validate-dump.js'), O('dump','dump-legacy.json')]);
  }
}
if(!skip.has('ops')){
  if(run('ops（操作シナリオ）', [T('ops.js'),appDir,O('ops'),...drv])){
    run('compat ops-dump.json', [T('compat.js'), G('ops-dump.json'), O('ops','ops-dump.json'), ...exp('ops-dump.json')]);
    run('compat ops-trace.json（手順ごとの差分・書き出し・復元・まっさらに）', [T('compat.js'), G('ops-trace.json'), O('ops','ops-trace.json'), ...exp('ops-trace.json')]);
    if(!skip.has('toasts')) run('compat ops-toasts.json（手順ごとに出たお知らせの文言）', [T('compat.js'), G('ops-toasts.json'), O('ops','ops-toasts.json'), ...exp('ops-toasts.json')]);
    run('compat ops-ai.json（AI へ渡す文面）', [T('compat.js'), G('ops-ai.json'), O('ops','ops-ai.json'), ...exp('ops-ai.json')]);
    run('validate ops-dump.json', [T('validate-dump.js'), O('ops','ops-dump.json')]);
    run('validate ops-backup.json', [T('validate-dump.js'), O('ops','ops-backup.json')]);
    if(opt.baseline && !skip.has('forward')){
      if(run('forward: 改修前の版にこの版の dump を読ませて起動', [T('harness.js'),'dump',path.resolve(opt.baseline),O('forward'),'--seed='+O('ops','ops-dump.json'),'--driver=old']))
        run('forward: 改修前の版が値を変えない', [T('compat.js'), O('ops','ops-dump.json'), O('forward','dump.json')]);
    }
  }
}
if(!skip.has('opsync')) run('ops-sync（書き込みが 1 回ずつ同期に流れる）', [T('ops-sync.js'),appDir,O('ops-sync'),...drv]);
if(!skip.has('nav')){
  if(run('nav（移動の導線と、断る分岐）', [T('nav.js'),appDir,O('nav'),...drv]))
    run('compat nav-trace.json（手順ごとの状態・お知らせ・差分）', [T('compat.js'), G('nav-trace.json'), O('nav','nav-trace.json'), ...exp('nav-trace.json')]);
}
if(!skip.has('sync')){
  if(run('sync-check（偽の Firebase）', [T('sync-check.js'),appDir,O('sync'),...drv]))
    run('compat sync-trace.json', [T('compat.js'), G('sync-trace.json'), O('sync','sync-trace.json'), ...exp('sync-trace.json')]);
}
if(!skip.has('sw')){
  run('sw-check（はじめて開く → オフライン）', [T('sw-check.js'),appDir,O('sw'),...drv]);
  if(opt.baseline){
    const from='--from='+path.resolve(opt.baseline);
    run('sw-check（改修前の版から入れ替え → オフライン）', [T('sw-check.js'),appDir,O('sw-upgrade'),from,...drv]);
    // 配信の途中で index.html と service-worker.js の新旧がずれた 2 状態（新しい UI のみ。入口の知らせは index.html にある）
    if(driverName!=='old'){
      run('sw-check（service-worker.js だけ古いまま届く）', [T('sw-check.js'),appDir,O('sw-stale-sw'),from,'--case=stale-sw',...drv]);
      run('sw-check（index.html だけ古いまま届く）', [T('sw-check.js'),appDir,O('sw-stale-index'),from,'--case=stale-index',...drv]);
    }
  }
}
if(!skip.has('ui') && driverName!=='old') run('ui-check（枠と守り）', [T('ui-check.js'),appDir,O('ui')]);
const bad=results.filter(r=>!r[1]);
console.log('\n'+(bad.length?'NG: '+bad.length+' / '+results.length+' 件が失敗（'+bad.map(r=>r[0]).join('、')+'）':'ALL OK: '+results.length+' 件'));
process.exit(bad.length?1:0);
