/* 操作シナリオ（開発時のみ）。UI を実際に操作して書き込みを起こし、IndexedDB を突き合わせる。
   使い方: node tools/ops.js <appDir> <outDir> [--driver=old|new] [--view=phone|tablet|pc]

   - ここにあるのは「シナリオ」（何をどの順でするか）。UI の触り方は tools/drivers/ にある。
   - 時刻は固定。手順ごとに時計を 1 分ずつ進めるので、id（'m'+Date.now() など）と ts は毎回同じになる。
   - 出力：
       <outDir>/ops-dump.json   … 一通り操作した後の IndexedDB 全内容（tools/golden/ops-dump.json と比べる）
       <outDir>/ops-trace.json  … 手順ごとの差分・書き出したバックアップと Markdown・復元・「まっさらに」の結果
       <outDir>/ops-toasts.json … 手順ごとに出たお知らせ（トースト）の文言
       <outDir>/ops-ai.json     … AI へ渡す文面（下書き・読み解き・絵日記・下絵のお願い文。クリップボードに出たもの）
       <outDir>/ops-backup.json / ops-export.md … 書き出されたファイルそのもの（目で見る用）
   - pageerror・console.error が1件でもあれば終了コード 1。 */
const fs=require('fs'), path=require('path');
const L=require('./lib.js');
const {buildSeed}=require('./seed.js');

const {pos,opt}=L.parseArgs(process.argv.slice(2));
const [appDir='.', outDir='out-ops']=pos;
const T=L.TODAY, D=n=>L.shiftDay(T,n), YM=ds=>ds.slice(0,7);
const STEP_MS=60000;
const BRIEF=600;

(async()=>{
  fs.mkdirSync(outDir,{recursive:true});
  const server=await L.serve(appDir);
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await L.launch();
  const driver=L.pickDriver(appDir, opt.driver);
  const view=opt.view||'phone';
  const errors=[];
  console.log('ops: app='+path.resolve(appDir)+' driver='+driver.name+' view='+view+' now='+L.FIXED_ISO+' tz='+L.TIMEZONE);

  // 種を入れて起動したページと、手順を記録する関数をまとめて作る
  async function open(label, seed){
    const ctx=await L.newContext(browser,{view, dsf:1});
    const page=await ctx.newPage();
    page.setDefaultTimeout(8000);   // 操作が通らないときに長く待たない（失敗はすぐ表に出す）
    L.collectErrors(page, label, errors);
    const d=driver.create(page);
    const said=[];
    await d.watchToasts(t=>{ said.push(t); });
    await L.seedPage(page, base, seed);
    await page.goto(base+'/index.html');
    await d.waitReady();
    const S={ctx, page, d, label, steps:[], prev:await L.waitIdle(page)};
    if(said.length) toasts.push({session:label, step:'（起動）', toasts:said.splice(0)});
    S.booted=S.prev;
    // 手順：時計を1分進めて操作し、保存が落ち着いたら直前との差分を記録する
    S.step=async(name, fn)=>{
      const at=await L.advance(ctx, STEP_MS);
      let extra;
      try{ extra=await fn(); }
      catch(e){ const msg=label+': 「'+name+'」で失敗: '+String(e&&e.message||e).split('\n').slice(0,4).join(' / '); errors.push(msg); console.log('  !! '+msg); }
      const cur=await L.waitIdle(page);
      const rec={name, at, changes:L.diff(S.prev,cur,BRIEF)};
      if(extra!==undefined) rec.result=extra;
      S.steps.push(rec); S.prev=cur;
      toasts.push({session:label, step:name, toasts:said.splice(0)});
      console.log('  ['+label+'] '+name+' … '+rec.changes.length+' 件の差分');
    };
    S.db=()=>L.dumpIDB(page);
    return S;
  }
  // 呟きを本文の一部から探す（id は UI に依らず IndexedDB から求める）
  const murmurOf=async(S, ds, part)=>{
    const day=(await S.db())['journal:day:'+ds];
    const m=day&&day.murmurs.find(x=>x.text.includes(part));
    if(!m) throw new Error('呟きが見つからない: '+ds+' '+part);
    return m;
  };

  const trace={app:'fumi ops scenario', now:L.FIXED_ISO, timezone:L.TIMEZONE};
  const toasts=[];   // 手順ごとに出たお知らせの文言（ops-toasts.json）

  /* ================= A. ひととおりの操作 ================= */
  const A=await open('main', buildSeed(T));
  const {d}=A;

  // ---- 呟き（今日） ----
  await A.step('呟き：今日にのこす（前後の空白は削られる）', ()=>d.postMurmur('  ops：今日の呟き  '));
  const mNew=await murmurOf(A,T,'ops：今日の呟き');
  await A.step('呟き：なおす', ()=>d.editMurmur(mNew.id,'ops：今日の呟き（なおした）'));
  await A.step('呟き：時刻を 06:30 に変える', ()=>d.setMurmurTime(mNew.id,'06:30'));
  const mFrost=await murmurOf(A,T,'起きたら窓が白かった');
  await A.step('追伸：のこす', ()=>d.addTsuishin(mFrost.id,'ops：追伸'));
  const e1=(await murmurOf(A,T,'起きたら窓が白かった')).echoes.find(e=>e.text==='ops：追伸');
  await A.step('追伸：なおす', ()=>d.editEcho(mFrost.id,e1.id,'ops：追伸（なおした）'));
  await A.step('追伸：もう一つのこす', ()=>d.addTsuishin(mFrost.id,'ops：あとで消す追伸'));
  const e2=(await murmurOf(A,T,'起きたら窓が白かった')).echoes.find(e=>e.text==='ops：あとで消す追伸');
  await A.step('追伸：消す', ()=>d.deleteEcho(mFrost.id,e2.id));
  await A.step('こころみ：印をつける', ()=>d.toggleKokoromi(mNew.id));
  await A.step('こころみ：結果をのこす（どうだった?）', ()=>d.addResult(mNew.id,'ops：やってみた結果'));
  await A.step('こころみ：印を外す（kokoromi はフィールドごと消える）', ()=>d.toggleKokoromi(mNew.id));
  const mWalk=await murmurOf(A,T,'昼休みに10分だけ');
  await A.step('こころみ：種データのこころみに結果', ()=>d.addResult(mWalk.id,'ops：歩けた。'));
  const mCoffee=await murmurOf(A,T,'コーヒーを淹れなおしたら');
  await A.step('呟き：消す', ()=>d.deleteMurmur(mCoffee.id));

  // ---- 呟き（過去日） ----
  await d.gotoDay(D(-4));
  await A.step('呟き：過去日（記録の無い日）にのこす＝late・✎・正午', ()=>d.postMurmur('ops：過去日の呟き'));
  const mLate=await murmurOf(A,D(-4),'ops：過去日の呟き');
  await A.step('呟き：あとからの呟きの時刻を 08:05 に（late は残る）', ()=>d.setMurmurTime(mLate.id,'08:05'));
  await d.gotoDay(D(-3));
  const mHand=await murmurOf(A,D(-3),'ノートに書いたもの');
  await A.step('呟き：手書き由来（source・img つき）をなおす', ()=>d.editMurmur(mHand.id,'ops：手書き由来をなおした'));
  await A.step('追伸：過去日の呟きへ（day は書いた日＝今日）', ()=>d.addTsuishin(mHand.id,'ops：三日後の追伸'));
  await d.gotoDay(D(-12));
  const mEarly=await murmurOf(A,D(-12),'早起き成功');
  await A.step('呟き：その日の最後の1件を消す（キーは残る）', ()=>d.deleteMurmur(mEarly.id));

  // ---- 届いた文（開封・返事・つづきを結ぶ） ----
  await d.gotoDay(T);
  await A.step('届いた文：開封（readAt）', ()=>d.openLetter());
  await A.step('届いた文：返事をのこす', ()=>d.replyLetter('ops：返事'));
  await A.step('届いた文：返事をなおす', ()=>d.replyLetter('ops：返事（なおした）'));
  await A.step('届いた文：たたむ（書き込みは起きない。次の未読が届く）', ()=>d.foldLetter());
  await A.step('届いた文：次の未読（こころみ）を開封', ()=>d.openLetter());
  await A.step('届いた文：こころみの結果をのこす', ()=>d.replyLetter('ops：片づけたら落ち着いた'));
  await A.step('届いた文：つづきを結ぶ（7日後・relayTo）', ()=>d.relayLetter(7));
  await A.step('届いた文：すでに文のある日へはつづきを結べない（7日後をもう一度）', async()=>{
    // 一度結ぶと選択肢は消えるので、UI からは押せないことを確かめるだけ
    return {relayOffered:await A.page.evaluate(()=>{ const r=document.querySelector('#relayRow'); return !!r && getComputedStyle(r).display!=='none'; }).catch(()=>null)};
  });

  // ---- 振り返り（今日）と伝言 ----
  await d.gotoScreen('reflect');
  await A.step('振り返り：本文だけ書いて出す（伝言欄には触らない）', async()=>{ await d.writeReflection('ops：今日の振り返り'); await d.saveReflection(); });
  await A.step('振り返り：伝言を空にして出す（あした宛の文の取り消し）', async()=>{ await d.writeDengon(''); await d.saveReflection(); });
  await A.step('振り返り：あした宛の伝言つきで出す', async()=>{ await d.writeDengon('ops：あしたへの伝言'); await d.saveReflection(); });
  await A.step('振り返り：日付指定（10日後・既存の文あり）をこころみで上書き', async()=>{ await d.setDengonDest(D(10)); await d.setDengonKokoromi(true); await d.writeDengon('ops：10日後へ上書き'); await d.saveReflection(); });
  await A.step('振り返り：日付指定（5日後・新しい宛先）', async()=>{ await d.setDengonDest(D(5)); await d.setDengonKokoromi(false); await d.writeDengon('ops：5日後へ'); await d.saveReflection(); });
  await A.step('振り返り：本文を空にして伝言だけ出す（20日後・こころみ）', async()=>{ await d.writeReflection(''); await d.setDengonDest(D(20)); await d.setDengonKokoromi(true); await d.writeDengon('ops：伝言だけ'); await d.saveReflection(); });
  await A.step('結ばれた文：解く（5日後）', ()=>d.untieLetter(D(5)));
  await A.step('振り返り：AI下書きを反映して出す', async()=>{ await d.aiDraft('ops：AIが書いた下書き'); await d.saveReflection(); });

  // ---- 振り返り（過去日） ----
  await d.gotoDay(D(-3));
  await A.step('振り返り：過去日（手書き由来 source・img つき）を書き直す', async()=>{ await d.writeReflection('ops：手書きの日を書き直した'); await d.saveReflection(); });
  await d.gotoDay(D(-5));
  await A.step('振り返り：過去日（振り返りの無い日）にあとから書く＝late', async()=>{ await d.writeReflection('ops：あとから挟んだ振り返り'); await d.saveReflection(); });
  await d.gotoDay(T);

  // ---- うつろい（読み解きの貼り付け保存）と文箱に仕舞う ----
  await d.gotoScreen('utsuroi');
  await A.step('読み解き：今週×きほん（既にある）を送り直して保存', ()=>d.saveInsight('ops：今週の読み解き'));
  await A.step('読み解き：文箱に仕舞う（出典＝今週）', ()=>d.keepInsight());
  await d.setAngle('u1');
  await A.step('読み解き：今週×自作の角度 u1', ()=>d.saveInsight('# ops 角度つきの読み解き\n\n- 一つめ\n- 二つめ'));
  await A.step('読み解き：文箱に仕舞う（出典＝今週（角度名））', ()=>d.keepInsight());
  await d.setPeriod('month');
  await d.setAngle('d8');
  await A.step('読み解き：今月×角度 d8（既にある）を上書き', ()=>d.saveInsight('ops：今月の問い'));
  await d.setAngle('base');
  await A.step('読み解き：今月×きほん（新規）', ()=>d.saveInsight('ops：今月の読み解き'));
  await d.setPeriod('custom',{from:D(-9),to:D(-3)});
  await d.setAngle('d1');
  await A.step('読み解き：期間指定×角度 d1', ()=>d.saveInsight('ops：期間の読み解き（感情の波）'));
  await d.setAngle('base');
  await d.setPeriod('custom',{from:D(0),to:D(-6)});
  await A.step('読み解き：期間指定（開始と終了が逆でも、キーは早い日が先）', ()=>d.saveInsight('ops：逆順の期間'));
  await A.step('読み解き：文箱に仕舞う（出典＝期間）', ()=>d.keepInsight());
  await d.setPeriod('week');

  // ---- 文箱 ----
  await d.gotoScreen('fubako');
  await A.step('文箱：貼り付けて仕舞う（題は1行目から）', ()=>d.addFubako('# ops の便り\n\n貼り付けた本文。'));
  await A.step('文箱：なおす（題・出典の無い便り f3。ts は変わらない）', ()=>d.editFubako('f3',{text:'ops：f3 をなおした\n二行目。'}));
  await A.step('文箱：なおす（題だけ変える f1）', ()=>d.editFubako('f1',{title:'ops の新しい題'}));
  await A.step('文箱：消す（f2）', ()=>d.deleteFubako('f2'));

  // ---- 履歴：絵日記・下絵の取り込み ----
  const png=(rgb,name)=>L.makePng(8,12,rgb,name);
  await d.gotoScreen('history');
  await d.openEnikki();
  await A.step('絵日記：今月に取り込む', ()=>d.importImage('enikki', png([200,120,90],'enikki.png')));
  await A.step('下絵：今月の下絵を差し替える（願いは引き継ぐ）', ()=>d.importImage('shitae', png([120,160,200],'shitae.png')));
  await A.step('下絵：今月の下絵を消す', ()=>d.deleteImage('shitae'));
  await d.closeSheets();
  await d.gotoMonth(YM(D(25)));
  await d.openEnikki();
  await A.step('下絵：来月の願いだけ控える（共有の副作用）', ()=>d.shareShitaeWish('ops：来月はゆっくり'));
  await A.step('下絵：来月に取り込む（願いといっしょに）', ()=>d.importImage('shitae', png([90,140,110],'shitae2.png')));
  await d.closeSheets();
  await d.gotoMonth(YM(D(-34)));
  await d.openEnikki();
  await A.step('絵日記：先月の絵日記を消す', ()=>d.deleteImage('enikki'));
  await d.closeSheets();
  await d.gotoMonth(YM(T));

  // ---- 設定 ----
  await d.openSettings();
  await A.step('設定：リマインドを切る', ()=>d.toggleReminder());
  await A.step('設定：リマインド時刻を 22:15 に', ()=>d.setReminderTime('22:15'));
  await A.step('設定：プロンプト（今週）を編集', ()=>d.setPrompt('week','ops：今週のお願い'));
  await A.step('設定：プロンプト（下書き）を空に（＝既定に戻る）', ()=>d.setPrompt('draft','   '));
  await A.step('設定：角度を追加', ()=>d.addAngle());
  const added1=(await A.db())['journal:settings'].anglePrompts.slice(-1)[0];
  await A.step('設定：追加した角度の名前と本文を編集', ()=>d.editAngle(added1.id,{name:'ops の角度', text:'ops：この角度で読み解いて。'}));
  await A.step('設定：自作の角度 u1 を削除', ()=>d.deleteAngle('u1'));
  await A.step('設定：既定の角度 d1 を削除', ()=>d.deleteAngle('d1'));
  await A.step('設定：プロンプトを既定に戻す（角度一覧も既定に戻る）', ()=>d.resetPrompts());
  await A.step('設定：既定に戻したあと、プロンプト（今月）を編集', ()=>d.setPrompt('month','ops：今月のお願い'));
  await A.step('設定：既定の角度 d2 を削除（台帳 angleSeeded には残る）', ()=>d.deleteAngle('d2'));
  await A.step('設定：角度をもう一つ追加', ()=>d.addAngle());
  const added2=(await A.db())['journal:settings'].anglePrompts.slice(-1)[0];
  await A.step('設定：追加した角度の名前だけ編集', ()=>d.editAngle(added2.id,{name:'ops の角度その2'}));

  // ---- 書き出し（Markdown・バックアップ）。書き込みは起きない ----
  let md, bk;
  await A.step('設定：Markdown 書き出し（9日前〜今日）', async()=>{ md=await d.exportMarkdown(D(-9),T); return {file:md.name}; });
  await A.step('設定：バックアップを保存（JSON）', async()=>{ bk=await d.saveBackup(); return {file:bk.name}; });
  await d.closeSheets();

  // ---- 再読み込み（起動時の移行・掃除・補完で、何も変わらないこと） ----
  await A.step('再読み込み（起動時の処理で何も変わらない）', async()=>{ await A.page.reload(); await d.waitReady(); });

  const mainDump=A.prev;
  trace.steps=A.steps;
  trace.localStorage=await L.dumpLS(A.page);
  const backup=bk?JSON.parse(bk.text):null;
  trace.markdown=md?{file:md.name, text:md.text}:null;
  trace.backup=backup?{file:bk.name, topLevelKeys:Object.keys(backup), app:backup.app, schemaVersion:backup.schemaVersion, exportedAt:backup.exportedAt,
    dataDiffFromDump:L.diff(mainDump, backup.data, BRIEF)}:null;
  fs.writeFileSync(path.join(outDir,'ops-dump.json'), JSON.stringify(mainDump,null,1)+'\n');
  if(bk) fs.writeFileSync(path.join(outDir,'ops-backup.json'), bk.text);
  if(md) fs.writeFileSync(path.join(outDir,'ops-export.md'), md.text);
  await A.ctx.close();

  /* ================= B. 復元 ================= */
  trace.restore={};
  const restore=async(label, seed, file, mode)=>{
    const S=await open(label, seed);
    await S.d.openSettings();
    let res;
    await S.step(label, async()=>{ res=await S.d.restoreBackup(file, mode); return res; });
    const out={result:res, changes:S.steps[0].changes};
    await S.ctx.close();
    return {out, dump:S.prev};
  };
  // B1 自分で書き出したバックアップを、まっさらな端末に上書き復元 → 書き出した時点と同じになる
  if(bk){
    const r=await restore('復元：書き出したバックアップを空の端末へ上書き', {}, L.jsonFile(bk.name, bk.text), 'overwrite');
    trace.restore.ownBackupIntoEmpty={result:r.out.result, diffFromDump:L.diff(mainDump, r.dump, BRIEF)};
  }
  // B2/B3 手で作ったバックアップ（同じ id の呟き・新しい呟き・サンプル id・旧 toTomorrow・日直下の未知の項目・
  //       伝言と文箱の新旧・設定・読み解き・journal: 以外のキー）をマージ／上書き
  const seedNow=buildSeed(T);
  const k0='journal:day:'+T, m0=seedNow[k0].murmurs[0];
  const crafted={app:'shiori', schemaVersion:1, exportedAt:L.FIXED_NOW-86400000, data:{
    [k0]:{murmurs:[
        {...m0, text:'バックアップ側で書き換えた本文', echoes:[{id:'eX',text:'バックアップ側の追伸',ts:1,day:T}]},
        {id:'mNEW', text:'バックアップだけにある呟き', ts:5, time:'00:00'},
        {id:'s9_9', text:'サンプル', ts:6, time:'00:01'}],
      reflection:{text:'バックアップ側の振り返り（新しい）', savedAt:9e15}, extraTop:'x', toTomorrow:{text:'旧形式の伝言', ts:77}},
    ['journal:day:'+D(-1)]:{murmurs:[], reflection:{text:'古い振り返り', savedAt:1}},
    'journal:letters':[{from:D(-1),to:D(0),text:'新しい方（ts 大）',ts:9e15},{from:D(-9),to:D(-6),text:'古い方（ts 小）',ts:1},{from:D(-2),to:D(30),text:'新しい宛先',ts:3}],
    'journal:fubako':[{id:'f1',title:'新',text:'新しい f1',ts:9e15},{id:'f2',title:'旧',text:'古い f2',ts:1},{id:'fZ',text:'新規',ts:2}],
    'journal:settings':{rem:false, remTime:'06:00'},
    ['journal:insight:week:'+T]:{text:'バックアップ側', at:1},
    'journal:insight:week:2020-01-01':{text:'新しいキー', at:1},
    'foo:bar':{x:1}
  }};
  trace.restore.craftedMerge=(await restore('復元：手作りのバックアップをマージ', seedNow, L.jsonFile('crafted.json',crafted), 'merge')).out;
  trace.restore.craftedOverwrite=(await restore('復元：手作りのバックアップで上書き', seedNow, L.jsonFile('crafted.json',crafted), 'overwrite')).out;
  // B4 旧アプリ（感情記録版）のバックアップ
  const at=(ds,hm)=>new Date(ds+'T'+hm+':00+09:00').getTime();
  const legacyApp={version:3, exportedAt:1700000000000,
    messages:[{id:101,text:' 旧アプリの呟き ',timestamp:at(D(-2),'08:07'),emotions:['joy']},{text:'id なし',timestamp:at(D(-40),'23:59')},{id:'x',text:'   '}],
    dailyReflections:[{date:D(-40),wins:'できた',insights:'気づいた',updatedAt:123},{date:'bad',summary:'x'}],
    dailyRecords:[{},{}]};
  trace.restore.legacyAppMerge=(await restore('復元：旧アプリのバックアップをマージ', seedNow, L.jsonFile('legacy.json',legacyApp), 'merge')).out;
  // B5 受け付けないファイル
  trace.restore.rejected={};
  for(const [name,content] of [['schemaVersion が 2',{app:'shiori',schemaVersion:2,data:{}}],['app が無い',{data:{}}],['JSON でない','{こわれた']]){
    trace.restore.rejected[name]=(await restore('復元：受け付けない（'+name+'）', seedNow, L.jsonFile('bad.json',content), 'merge')).out;
  }
  // schemaVersion の無いバックアップは受け付ける
  trace.restore.noSchemaVersion=(await restore('復元：schemaVersion の無いバックアップをマージ', seedNow, L.jsonFile('noschema.json',{app:'shiori',data:{'journal:insight:week:1999-01-01':{text:'t',at:1}}}), 'merge')).out;

  /* ================= C. まっさらに（別の端末として） ================= */
  {
    const S=await open('まっさらに', buildSeed(T));
    await S.d.openSettings();
    await S.step('設定：まっさらに（消えるのは日の記録だけ）', ()=>S.d.resetData());
    trace.reset={changes:S.steps[0].changes, keysAfter:Object.keys(S.prev).sort(), localStorage:await L.dumpLS(S.page)};
    await S.ctx.close();
  }

  /* ================= D. AI へ渡す文面（別の端末として。書き込みは下絵の願いの控えだけ） ================= */
  const ai=[];
  {
    const ctx=await L.newContext(browser,{view, dsf:1});
    const page=await ctx.newPage();
    page.setDefaultTimeout(8000);
    L.collectErrors(page, 'AIへ渡す文面', errors);
    const clips=[];
    await L.watchClipboard(page, t=>{ clips.push(t); });
    await L.seedPage(page, base, buildSeed(T));
    await page.goto(base+'/index.html');
    const d=driver.create(page);
    await d.waitReady();
    const take=async(name, fn)=>{
      try{ await fn(); await page.waitForTimeout(300); }
      catch(e){ const msg='AIへ渡す文面: 「'+name+'」で失敗: '+String(e&&e.message||e).split('\n').slice(0,4).join(' / '); errors.push(msg); console.log('  !! '+msg); }
      ai.push({name, texts:clips.splice(0)});
      console.log('  [AIへ渡す文面] '+name+' … '+ai[ai.length-1].texts.length+' 件');
      await d.closeSheets();
    };
    await d.gotoScreen('reflect');
    await take('呟きからAI下書き（今日）', async()=>{ await d.openDraftBridge(); await d.copyBridge(); });
    await d.gotoDay(D(-1));
    await take('呟きからAI下書き（過去日）', async()=>{ await d.openDraftBridge(); await d.copyBridge(); });
    await d.gotoDay(T);
    await d.gotoScreen('utsuroi');
    await take('読み解き：今週×きほん', async()=>{ await d.openInsightBridge(); await d.copyBridge(); });
    await d.setAngle('d1');
    await take('読み解き：今週×角度 d1', async()=>{ await d.openInsightBridge(); await d.copyBridge(); });
    await d.setAngle('base');
    await d.setPeriod('month');
    await take('読み解き：今月×きほん', async()=>{ await d.openInsightBridge(); await d.copyBridge(); });
    await d.setPeriod('custom',{from:D(-9),to:D(-3)});
    await take('読み解き：期間指定×きほん', async()=>{ await d.openInsightBridge(); await d.copyBridge(); });
    await d.setPeriod('week');
    await d.gotoScreen('history');
    await d.openEnikki();
    await take('絵日記：この月をAIへ', ()=>d.shareEnikki());
    await d.openEnikki();
    await d.deleteImage('shitae');   // 今月の下絵を消すと、願いの欄が出る
    await take('下絵：この願いをAIへ（今月・その月宛の文つき）', ()=>d.shareShitaeWish('ops：今月の残りはゆっくり'));
    await d.gotoMonth(YM(D(25)));
    await d.openEnikki();
    await take('下絵：この願いをAIへ（来月・宛てた文なし）', ()=>d.shareShitaeWish('ops：来月はゆっくり'));
    await ctx.close();
  }
  fs.writeFileSync(path.join(outDir,'ops-ai.json'), JSON.stringify(ai,null,1)+'\n');

  fs.writeFileSync(path.join(outDir,'ops-trace.json'), JSON.stringify(trace,null,1)+'\n');
  fs.writeFileSync(path.join(outDir,'ops-toasts.json'), JSON.stringify(toasts,null,1)+'\n');
  await browser.close(); server.close();
  if(errors.length){ console.log('ERRORS ('+errors.length+'):\n'+errors.join('\n')); process.exitCode=1; }
  else console.log('no page errors');
  console.log('done: ops ->', outDir, '('+A.steps.length+' 手順)');
})().catch(e=>{ console.error(e); process.exit(1); });
