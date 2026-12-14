/* 検証用ハーネス（開発時のみ）。時刻は固定（tools/lib.js）。実日付には依存しない。
   使い方:
     node tools/harness.js dump  <appDir> <outDir> [--seed=<dump.json>] [--driver=old|new]
     node tools/harness.js shots <appDir> <outDir> [--views=phone,tablet,pc] [--schemes=light,dark] [--motion=reduce] [--driver=old|new]
                                                  [--only=<場面の名の先頭,…>] [--set=edge]

   dump : IndexedDB に種データを直接書いてからアプリを起動し、アプリ自身の移行・掃除・補完が
          走った後の IndexedDB 全内容を書き出す。
            <outDir>/dump.json        … いまの形の種（seed.js の buildSeed）
            <outDir>/dump-legacy.json … 古い形の種（buildLegacySeed）
          --seed を付けると、そのファイル（キー→値の JSON）だけを種にして <outDir>/dump.json を書く
          （新版で操作した後の dump を旧版に読ませる「前方互換」の確認に使う）。
   shots: スマホ 390x844(dsf2)・タブレット 768x1024・PC 1280x800 × 明/暗 で、全タブ＋主要シートを撮る。
          画面の操作はドライバ（tools/drivers/）経由。--views には small（320x568）・land（844x390）・wide（1440x900）も使える。
          --only=09,10 のように場面の名の先頭で絞れる。英字つきの場面（09b など）は作り直した画面の状態で、new ドライバのときだけ撮る。
          --set=edge は、崩れやすい中身の種（文箱 50 通・長文・長い英数字・表、きょうの読み解きが無い、まったくの空）で
          作り直した画面だけを撮る（e1〜e9 ほか。設定は s1〜s5）。

   どちらも pageerror と console.error（gstatic 由来は除く）を集め、1件でもあれば終了コード 1。 */
const fs=require('fs'), path=require('path');
const L=require('./lib.js');
const {buildSeed, buildLegacySeed}=require('./seed.js');

const {pos,opt}=L.parseArgs(process.argv.slice(2));
const [mode='shots', appDir='.', outDir='shots']=pos;

// 送りの動き（scrollTo の smooth など）が止まるまで待つ。お知らせを出したまま撮る場面（stepKeep）は settle を通らないので、
// 400ms の固定の待ちだけでは、のこした直後の送りの途中で撮ることがあった（03i）。送り位置が 4 回続けて変わらなければ止まったとみる（上限 1.5 秒）
async function scrollCalm(page){
  await page.evaluate(()=>new Promise(res=>{
    const pos=()=>[...document.querySelectorAll('.screen.active, dialog[open] *')].filter(e=>e.scrollHeight>e.clientHeight).map(e=>e.scrollTop).join(',');
    let last=pos(), same=0; const t0=performance.now();
    const tick=()=>{ const p=pos(); same=(p===last)?same+1:0; last=p; if(same>=4||performance.now()-t0>1500) res(); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }));
}

async function runDump(browser, base, driver, errors){
  const jobs=opt.seed
    ? [{file:'dump.json', seed:JSON.parse(fs.readFileSync(opt.seed,'utf8')), label:'seed-file'}]
    : [{file:'dump.json', seed:buildSeed(L.TODAY), label:'standard'}, {file:'dump-legacy.json', seed:buildLegacySeed(L.TODAY), label:'legacy'}];
  for(const j of jobs){
    const ctx=await L.newContext(browser,{view:'phone',dsf:1});
    const page=await ctx.newPage();
    L.collectErrors(page, j.label, errors);
    await L.seedPage(page, base, j.seed);
    await page.goto(base+'/index.html');
    await driver.create(page).waitReady();
    const dump=await L.waitIdle(page);
    fs.writeFileSync(path.join(outDir,j.file), JSON.stringify(dump,null,1)+'\n');
    console.log(j.label+': '+Object.keys(dump).length+' keys -> '+path.join(outDir,j.file));
    await ctx.close();
  }
}

async function runShots(browser, base, driver, errors){
  const views=(opt.views||'phone,tablet,pc').split(',');
  const schemes=(opt.schemes||'light,dark').split(',');
  const seed=buildSeed(L.TODAY);
  const D=n=>L.shiftDay(L.TODAY,n);
  // 今日のいちばん新しい呟き（種データから求める。UI には依らない）
  const todayMurmurs=[...seed['journal:day:'+L.TODAY].murmurs].sort((a,b)=>b.ts-a.ts);
  for(const view of views) for(const scheme of schemes){
    const tag=view+'-'+scheme;
    const ctx=await L.newContext(browser,{view, colorScheme:scheme, reducedMotion:opt.motion==='reduce'?'reduce':'no-preference'});
    const page=await ctx.newPage();
    L.collectErrors(page, tag, errors);
    await L.seedPage(page, base, seed);
    await page.goto(base+'/index.html');
    const d=driver.create(page);
    await d.waitReady();
    const shot=async(n)=>{ await d.settle(); await page.screenshot({path:path.join(outDir,`${tag}-${n}.png`), animations:'disabled', caret:'hide'}); };
    // 絞り込み（--only）で撮らない場面も、次の場面の前提になる操作は行う
    const step=async(n,fn)=>{ try{ await fn(); if(wanted(n)) await shot(n); }catch(e){ errors.push(tag+': '+n+': '+String(e&&e.message||e).split('\n')[0]); } };
    const isNew=driver.name==='new';
    // お知らせ（トースト）を出したまま撮る場面用（settle はお知らせを片づけるので使わない）
    const stepKeep=async(n,fn)=>{ try{ await fn(); if(wanted(n)){ await page.waitForTimeout(400); await scrollCalm(page); await page.screenshot({path:path.join(outDir,`${tag}-${n}.png`), animations:'disabled', caret:'hide'}); } }catch(e){ errors.push(tag+': '+n+': '+String(e&&e.message||e).split('\n')[0]); } };

    await step('01-murmur', async()=>{});
    await step('02-letter-open', async()=>{ await d.openLetter(); });
    await step('03-murmur-selected', async()=>{ await d.selectMurmur(todayMurmurs[0].id); });
    await step('04-reflect', async()=>{ await d.gotoScreen('reflect'); });
    await step('05-reflect-bottom', async()=>{ await d.scrollToBottom(); });
    await step('06-history', async()=>{ await d.gotoScreen('history'); });
    await step('07-history-detail', async()=>{ await d.openDayDetail(D(-1)); });
    if(isNew){
      // 記録のない過去の日／前の月（絵日記あり）／次の月（未来＝押せない日・下絵の入口）
      await step('07b-history-detail-norecord', async()=>{ await d.closeSheets(); await d.openDayDetail(D(-4)); });
      await step('07c-history-prev-month', async()=>{ await d.closeSheets(); await d.gotoMonth(D(-34).slice(0,7)); });
      await step('07d-enikki-prev-month', async()=>{ await d.openEnikki(); });
      await step('07e-history-next-month', async()=>{ await d.closeSheets(); await d.gotoMonth(D(25).slice(0,7)); });
      await step('07f-shitae-next-month', async()=>{ await d.openEnikki(); });
      await d.closeSheets(); await d.gotoMonth(L.TODAY.slice(0,7));
    }
    await step('08-enikki', async()=>{ await d.closeSheets(); await d.openEnikki(); });
    if(isNew){
      await step('08b-enikki-tab', async()=>{ await d.selectEnikkiTab('enikki'); });
      // ことばで探す：開いた直後／結果／種類でしぼる／0 件／長い語
      await step('08c-search', async()=>{ await d.closeSheets(); await d.openSearch(); });
      await step('08d-search-results', async()=>{ await d.typeSearch('た'); });
      await step('08e-search-kind', async()=>{ await d.filterSearch('letter'); });
      await step('08f-search-one', async()=>{ await d.filterSearch('all'); await d.typeSearch('ほっとした'); });
      await step('08g-search-nohit', async()=>{ await d.typeSearch('みつからないことば'); });
      await step('08h-search-longword', async()=>{ await d.typeSearch('abcdefghij'.repeat(12)+'とても長い語をそのまま入れたときに欄と結果が崩れないこと'); });
    }
    await step('09-utsuroi', async()=>{ await d.closeSheets(); await d.gotoScreen('utsuroi'); });
    if(isNew){
      await step('09b-utsuroi-bottom', async()=>{ await d.scrollToBottom(); });
      await step('09c-utsuroi-past-sheet', async()=>{ await d.openPastInsight(0); });
      // 今月×きほん：きょうの読み解きは無い → 「読み解いてもらう」＋さいごの読み解き
      await step('09d-utsuroi-month', async()=>{ await d.closeSheets(); await d.setPeriod('month'); });
      await step('09e-utsuroi-custom', async()=>{ await d.setPeriod('custom',{from:D(-9),to:D(-3)}); });
      await step('09f-utsuroi-norecord', async()=>{ await d.setPeriod('custom',{from:'2020-01-01',to:'2020-01-07'}); });
      await d.setPeriod('custom',{from:D(-6),to:D(0)});
      await d.setPeriod('week');
    }
    await step('10-ai-share', async()=>{ await d.openInsightBridge(); });
    if(isNew){
      await step('10b-ai-share-pasted', async()=>{ await d.copyBridge(); await d.fillBridgePaste('## 貼り付けた読み解き\n\n今週は、後半にかけて言葉がやわらいでいます。\n\n- 朝の呟きが増えました\n- 「ほっとした」が 3 回'); });
      await d.fillBridgePaste('');
    }
    await step('11-fubako', async()=>{ await d.closeSheets(); await d.gotoScreen('fubako'); });
    if(isNew){
      await step('11b-fubako-search', async()=>{ await d.searchFubako('回復'); });
      await step('11c-fubako-nohit', async()=>{ await d.searchFubako('みつからないことば'); });
      await d.searchFubako('');
    }
    await step('12-fubako-note', async()=>{ await d.openFubako('f1'); });
    if(isNew){
      await step('12b-fubako-edit', async()=>{ await d.closeSheets(); await d.openFubakoEditor('f1'); });
      await step('12c-fubako-new', async()=>{ await d.closeSheets(); await d.openFubakoNew(); });
    }
    await step('13-settings', async()=>{ await d.closeSheets(); await d.openSettings(); });
    if(isNew){
      // 設定の各まとまり（記録は書き換えない）：AIへのお願い（行をひらく・保存の合図）／角度／記録を守る／あぶない操作／確認 3 種
      await step('13b-settings-ai', async()=>{ await d.settingsGoto('ai'); await d.openSettingsFold('#setPromptWeek'); await page.evaluate(()=>{ document.querySelector('#setPromptWeek').dispatchEvent(new Event('change',{bubbles:true})); }); });
      await step('13c-settings-angles', async()=>{ await d.openSettingsFold('#setPromptWeek', false); await d.openSettingsFold('#angleList .angle-item [data-angle="name"]'); await d.settingsScrollTo('#angleList'); });
      await step('13d-settings-keep', async()=>{ await d.settingsGoto('keep'); });
      await step('13e-settings-danger', async()=>{ await d.settingsGoto('danger'); });
      await step('13f-settings-confirm-reset', async()=>{ await page.locator('#resetData').click(); await page.waitForSelector('dialog.dialog[open]'); });
      await step('13g-settings-confirm-prompts', async()=>{ await d.cancelConfirm(); await page.locator('#resetPrompts').click(); await page.waitForSelector('dialog.dialog[open]'); });
      await step('13h-settings-confirm-restore', async()=>{ await d.cancelConfirm(); const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.locator('#restoreBtn').click()]);
        await fc.setFiles(L.jsonFile('backup.json',{app:'shiori', schemaVersion:1, exportedAt:L.FIXED_NOW-86400000*3, data:seed})); await page.waitForSelector('dialog.dialog[open]'); });
      await d.cancelConfirm();
    }
    if(isNew){
      // 振り返りの各状態（記録を書き換えるので、ほかの場面のあと＝最後に撮る）：
      // 畳んだ／書きかけ／あて先を日付で／出した直後（お知らせは保存バーの上）／AI 共有シート／下書きで置き換え（もとに戻す）／過去日（手書き由来・あとから書く）
      await step('05b-reflect-folded', async()=>{ await d.closeSheets(); await d.gotoScreen('reflect'); await d.toggleGathered(); await d.toggleDengon(); });
      await step('05c-reflect-writing', async()=>{ await d.toggleGathered(); await d.toggleDengon();
        await d.writeReflection('朝は霜で、窓が白かった。\n会議では言いたいことの半分しか言えなかったけれど、半分は言えた。\n\n昼に少し歩いたら、午後は落ち着いて過ごせた。あしたは、言いたいことを一行だけ先に書いてから臨む。');
        await page.evaluate(()=>{ document.querySelector('#screen-reflect').scrollTop=0; document.activeElement&&document.activeElement.blur(); }); });
      await step('05d-reflect-dest-date', async()=>{ await d.setDengonDest(D(9)); await d.setDengonKokoromi(false); await d.writeDengon('年の瀬のわたしへ。ことしも、よく書きました。'); await page.evaluate(()=>document.activeElement&&document.activeElement.blur()); await d.scrollToBottom(); });
      await stepKeep('05e-reflect-saved', async()=>{ await d.saveReflection(); await page.waitForSelector('.toast.is-on'); await page.evaluate(()=>{ const s=document.querySelector('#screen-reflect'); s.scrollTop=s.scrollHeight; }); });
      await step('05f-reflect-ai-sheet', async()=>{ await d.openDraftBridge(); });
      await stepKeep('05g-reflect-ai-replaced', async()=>{ await d.fillBridgePaste('（AIの下書き）霜の朝からはじまった一日。会議では半分だけ言えた。それでも、半分は届いた。'); await page.locator('#bConfirm').click(); await page.waitForSelector('.toast.is-on'); await page.evaluate(()=>{ document.querySelector('#screen-reflect').scrollTop=0; }); });
      await step('05h-reflect-past-hand', async()=>{ await d.undo(); await d.gotoDay(D(-3)); });
      await step('05i-reflect-past-writing', async()=>{ await d.gotoDay(D(-5)); await d.writeReflection('あとから思い出して書く。走った日のこと。'); await page.evaluate(()=>document.activeElement&&document.activeElement.blur()); });
      await d.writeReflection('');
      await d.gotoDay(L.TODAY);
      // 呟き・届いた文の各状態（ほかの画面の場面を変えないよう、最後に撮る）。この時点で、きょうの文は 02 でひらいてあり、
      // まだひらいていないこころみの文（2 日前あて）が結ばれたカードで届いている
      const cancel=async()=>{ const b=page.locator('#murmurFeed [data-action="mm-cancel"]'); if(await b.count()) await b.click(); };
      await step('03b-murmur-kokoromi-letter', async()=>{ await d.gotoScreen('murmur'); await page.evaluate(()=>{ document.querySelector('#screen-murmur').scrollTop=0; }); });
      await step('03c-murmur-tsn-editor', async()=>{ await d.openMurmurEditor(todayMurmurs[0].id,'tsn'); await page.locator('#murmurFeed .mm-editor .mm-input').fill('あとから読むと、あれは休みたかっただけだと思う。\nそれでいい。'); });
      await step('03d-murmur-edit-editor', async()=>{ await cancel(); await d.openMurmurEditor(todayMurmurs[2].id,'edit'); });
      await step('03e-murmur-result-editor', async()=>{ await cancel(); await d.openMurmurEditor(todayMurmurs[1].id,'result'); await page.locator('#murmurFeed .mm-editor .mm-input').fill('歩けた。空が高かった。'); });
      await step('03f-murmur-echo-selected', async()=>{ await cancel(); await page.locator(`#murmurFeed .murmur[data-id="${todayMurmurs[2].id}"] .mm-echo-main`).click(); await page.evaluate(()=>document.activeElement&&document.activeElement.blur()); });
      await step('03g-murmur-kokoromi-selected', async()=>{ await d.selectMurmur(todayMurmurs[1].id); await page.evaluate(()=>document.activeElement&&document.activeElement.blur()); });
      await step('03h-murmur-compose-long', async()=>{ await page.keyboard.press('Escape'); await page.locator('#murmurInput').fill('書きはじめると、欄が伸びる。\n二行目。三行目まで書いても、のこすボタンは欄の右下にある。\n'+'長く書いても、欄の中で送れる。'.repeat(6)); });
      await stepKeep('03i-murmur-posted', async()=>{ await page.locator('#murmurInput').fill('のこした直後。一番上に現れる。');
        // 長い文から短い文へ替えると入力欄が縮み、送り位置が描画しだいで変わる。落ち着いてから、送り位置をそろえて押す
        await scrollCalm(page); await page.evaluate(()=>{ document.querySelector('#screen-murmur').scrollTop=0; }); await scrollCalm(page);
        await page.locator('#postBtn').click(); await page.waitForSelector('.toast.is-on'); await page.evaluate(()=>document.activeElement&&document.activeElement.blur()); });
      await step('03j-letter-kokoromi-open', async()=>{ await d.openLetter(); });
      await step('03k-letter-reply-box', async()=>{ await page.locator('#henjiBtn').click(); await page.locator('#henjiInput').fill('三日つづけて片づけた。机が広いと、朝の気分がすこし違う。'); });
      await step('03l-letter-relay-offer', async()=>{ await page.locator('#henjiSave').click(); await page.waitForSelector('#relayRow'); await page.evaluate(()=>document.activeElement&&document.activeElement.blur()); });
      await stepKeep('03m-letter-relayed', async()=>{ await d.relayLetter(7); await page.waitForSelector('#relayDone'); await page.evaluate(()=>document.activeElement&&document.activeElement.blur()); });
      await step('03n-letter-folded', async()=>{ await d.foldLetter(); await page.evaluate(()=>document.activeElement&&document.activeElement.blur()); });
      await step('03o-murmur-past', async()=>{ await d.gotoDay(D(-1)); });
      await step('03p-murmur-past-norecord', async()=>{ await d.gotoDay(D(-4)); });
      await d.gotoDay(L.TODAY);
    }
    console.log(tag+': done');
    await ctx.close();
  }
}

/* 崩れやすい中身（作り直した画面だけ。new ドライバ用）。
   many ：文箱 50 通（長文・長い英数字・表・長い題・年またぎ）、読み解きは「きょう」のぶんが無く、過去のぶんが 14 件
   empty：何も無い（はじめて開いた状態） */
function edgeSeeds(){
  const D=n=>L.shiftDay(L.TODAY,n);
  const at=(ds,h,m)=>new Date(ds+'T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':00+09:00').getTime();
  const many=buildSeed(L.TODAY);
  const LONGWORD='https://example.com/a/very/long/path/'+'abcdefghij'.repeat(12)+'?query='+'0123456789'.repeat(6);
  const LONGTEXT=['# ながい便り：一年をふりかえって','',
    'この一年は、**小さな回復**をくり返した年でした。'+'言葉にすると短いけれど、その一つ一つに時間がかかっています。'.repeat(6),'',
    '## 季節ごとの流れ','','| 季節 | よく出たことば | 呟きの数 |','|---|---|---|','| 春 | はじまり・そわそわ | 48 |','| 夏 | 暑い・ねむい・海 | 61 |','| 秋 | 夕焼け・本・散歩 | 73 |','| 冬 | ほっとした・あたたかい | 39 |','',
    '### 気づいたこと','','1. 朝の呟きが増えた月は、振り返りも長い','2. 「できなかった」のあとには、たいてい「でも」がつづく','3. '+LONGWORD,'',
    '> 半分言えたなら上出来だったと思う。','','```','week 49: murmurs=21 reflections=6','week 50: murmurs=18 reflections=7 '+'x'.repeat(80),'```','','---','',
    ...Array.from({length:14},(_,i)=>'段落 '+(i+1)+'。'+'ゆっくり読み返すための、すこし長めの文章がここに入ります。'.repeat(3))].join('\n');
  const fb=[];
  for(let i=0;i<50;i++){
    const ds=D(-i*9), ts=at(ds,8,i%60);
    let n={id:'e'+i, title:'便り その'+(i+1), text:'便り '+(i+1)+' の本文。\n\n- 一つめ\n- 二つめ', from:i%3===0?'うつろい・今週':i%3===1?'うつろい・今月（問いだけ返す）':undefined, ts};
    if(i===0) n={id:'e0', title:'ながい便り：一年をふりかえって', text:LONGTEXT, from:'うつろい・'+D(-364).replaceAll('-','/')+' 〜 '+D(0).replaceAll('-','/')+'（感情の波を追う、とても長い名前の角度）', ts};
    if(i===1) n={id:'e1', title:LONGWORD, text:LONGWORD+'\n'+LONGWORD, from:'manual-'+'Z'.repeat(60), ts};
    if(i===2) n={id:'e2', text:'題も出典も無い、一行だけの便り。', ts};
    if(i===3) n={id:'e3', title:'とても長い題：'+'ながいながい'.repeat(14), text:'短い本文。', from:'うつろい・今週', ts};
    fb.push(n);
  }
  many['journal:fubako']=fb.reverse();   // 保存の並びは古い順（画面が新しい順に並べ直すこと）
  for(const k of Object.keys(many)) if(k.startsWith('journal:insight:')) delete many[k];
  for(let i=1;i<=12;i++){
    many['journal:insight:week:'+D(-i*7)+(i%3===0?':a:d1':'')]={text:'## '+i+' 週前の読み解き\n\n'+(i===1?LONGWORD+'\n\n':'')+'この週は、'+'静かな日がつづきました。'.repeat(i%4+1), at:at(D(-i*7),7,30)};
  }
  many['journal:insight:month:'+D(-400)]={text:'去年の読み解き。年が違う日付の出方を確かめる。', at:at(D(-400),9,0)};
  many['journal:insight:custom:'+D(-60)+':'+D(-31)+':a:gone']={text:'消した角度で読み解いたもの。', at:at(D(-20),9,0)};
  // 履歴：呟きの多い長文の日（追伸・こころみ・結果・手書き・あとから）、縦長の絵日記と下絵が両方ある月、毎日書いた月
  const SVG=(w,h,c1,c2,label)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${c1}"/><circle cx="${w*0.68}" cy="${h*0.3}" r="${w*0.16}" fill="${c2}"/><path d="M0 ${h*0.72} Q ${w*0.3} ${h*0.55} ${w*0.55} ${h*0.7} T ${w} ${h*0.62} V ${h} H 0 Z" fill="${c2}" opacity=".55"/><text x="${w/2}" y="${h*0.9}" font-size="${w*0.07}" text-anchor="middle" fill="#3a3530">${label}</text></svg>`);
  const busy=D(-1), ms=[];
  for(let i=0;i<28;i++){
    const hh=6+Math.floor(i*0.6), mm=(i*7)%60;
    const x={id:'mb'+i, text:i===3?LONGWORD:i%5===0?'長い呟き。'+'思いついたことを、そのまま長く書きつづけた日の記録です。'.repeat(4):'短い呟き その'+(i+1), ts:at(busy,hh,mm), time:String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0')};
    if(i%6===1) x.echoes=[{id:'eb'+i, text:'あとから読み返して書き足した追伸。'+(i===7?LONGWORD:''), ts:at(D(0),8,i), day:D(0)}];
    if(i%9===2){ x.kokoromi=true; x.echoes=[{id:'er'+i, text:'やってみた。思ったより楽だった。', ts:at(D(0),9,i), day:D(0), result:true}]; }
    if(i===4){ x.source='hand'; x.img=SVG(600,800,'#f3ead8','#c9b79a','手書きの原本'); }
    if(i===10){ x.late=true; x.time='✎'; }
    ms.push(x);
  }
  many['journal:day:'+busy]={murmurs:ms, reflection:{text:('一日をふりかえる長い文章。'+'今日はたくさん呟いた。読み返すと、朝と夜で言葉の調子がずいぶん違う。'.repeat(5)+'\n\n').repeat(3)+LONGWORD, savedAt:at(busy,22,40)}};
  for(let i=13;i<=45;i++){ const k='journal:day:'+D(-i); if(!many[k]) many[k]={murmurs:Array.from({length:(i*7)%9+1},(_,j)=>({id:'mf'+i+'_'+j, text:'毎日の呟き '+i+'-'+j, ts:at(D(-i),8+j,i%60), time:String(8+j).padStart(2,'0')+':'+String(i%60).padStart(2,'0')})), reflection:i%2?{text:'この日の振り返り。', savedAt:at(D(-i),22,0)}:null}; }
  many['journal:settings']={...many['journal:settings'], anglePrompts:[...many['journal:settings'].anglePrompts,
    {id:'u2', name:'とても長い名前の角度：'+'ながいながい'.repeat(8), text:'長いお願い。'+'この角度では、ことばの選び方の移り変わりを、時期ごとに分けて丁寧に読み解いてください。'.repeat(8)},
    {id:'u3', name:LONGWORD, text:LONGWORD}, {id:'u4', name:'空のお願い', text:''},
    ...Array.from({length:9},(_,i)=>({id:'u'+(10+i), name:'足した角度 '+(i+1), text:'お願い '+(i+1)}))]};
  many['journal:letters']=[...many['journal:letters'], {from:D(-2), to:busy, text:'長い文。'+'あしたのわたしへ、伝えておきたいことがいくつもあります。'.repeat(6)+LONGWORD, ts:at(D(-2),22,0), kokoromi:true, readAt:at(busy,7,0), reply:{text:'読んだ。'+'返事も長く書いた。'.repeat(8), ts:at(busy,21,0), day:busy}}];
  const ymNow=L.TODAY.slice(0,7);
  many['journal:enikki:'+ymNow]={img:SVG(768,1024,'#f5efe2','#d8b7a0','月の絵日記（縦長）'), ts:at(D(-1),20,0)};
  many['journal:shitae:'+ymNow]={img:SVG(1024,768,'#eef0e6','#a9bfa6','月の下絵（横長）'), wish:'ゆっくり歩く。よく眠る。'+'願いを長く書いたときの折り返しを確かめる。'.repeat(4), ts:at(D(-11),20,0)};
  // 修正の段の場面：あて先が読めない文（壊れた記録）が混じった種
  const fix=buildSeed(L.TODAY);
  fix['journal:letters']=[...fix['journal:letters'], {from:D(-1), to:'NaN-NaN-NaN', text:'あて先が壊れた文。'+'長い文面でも 1 行に切る。'.repeat(3), ts:7}, {from:D(-1), to:'2027-02-31', text:'実在しない日あての文', ts:6, kokoromi:true}];
  return {many, empty:{}, fix};
}
async function runEdgeShots(browser, base, driver, errors){
  const views=(opt.views||'phone,pc').split(',');
  const schemes=(opt.schemes||'light,dark').split(',');
  const seeds=edgeSeeds();
  for(const view of views) for(const scheme of schemes){
    const tag=view+'-'+scheme;
    for(const [set,seed] of Object.entries(seeds)){
      const ctx=await L.newContext(browser,{view, colorScheme:scheme, reducedMotion:opt.motion==='reduce'?'reduce':'no-preference'});
      const page=await ctx.newPage();
      L.collectErrors(page, tag+'-'+set, errors);
      // fix の種：過ぎた日あての伝言の控え（あしたには文が結ばれている）と、設定の書きかけ（お願いの文・角度）を残しておく
      const lsFix=set==='fix'?{['fumi:draft:dengon:'+L.shiftDay(L.TODAY,-11)]:JSON.stringify({v:'出しそびれていた伝言。過ぎた日あての控えです。', at:L.FIXED_NOW}),
        'fumi:draft:prompt:promptWeek':JSON.stringify({v:'書きかけの、今週のお願い。保存の前に閉じてしまった文。', at:L.FIXED_NOW}),
        'fumi:draft:angle:d8:text':JSON.stringify({v:'書きかけの角度のお願い。', at:L.FIXED_NOW})}:undefined;
      await L.seedPage(page, base, seed, lsFix);
      await page.goto(base+'/index.html');
      const d=driver.create(page);
      await d.waitReady();
      const shot=async(n)=>{ await d.settle(); await page.screenshot({path:path.join(outDir,`${tag}-${n}.png`), animations:'disabled', caret:'hide'}); };
      const step=async(n,fn)=>{ try{ await fn(); if(wanted(n)) await shot(n); }catch(e){ errors.push(tag+': '+n+': '+String(e&&e.message||e).split('\n')[0]); } };
      // お知らせが出ているうちに撮る（settle を待つと消える）
      const stepKeep=async(n,fn)=>{ try{ await fn(); if(wanted(n)){ await page.waitForTimeout(400); await scrollCalm(page); await page.screenshot({path:path.join(outDir,`${tag}-${n}.png`), animations:'disabled', caret:'hide'}); } }catch(e){ errors.push(tag+': '+n+': '+String(e&&e.message||e).split('\n')[0]); } };
      if(set==='many'){
        await step('e1-fubako-many', async()=>{ await d.gotoScreen('fubako'); });
        await step('e2-fubako-many-scrolled', async()=>{ await d.scrollToBottom(); });
        await step('e3-fubako-long-note', async()=>{ await d.openFubako('e0'); });
        await step('e4-fubako-long-note-bottom', async()=>{ await page.evaluate(()=>{ const b=document.querySelector('#fbBody'); b.scrollTop=b.scrollHeight; }); });
        await step('e5-fubako-longword-edit', async()=>{ await d.closeSheets(); await page.evaluate(()=>{ document.querySelector('#screen-fubako').scrollTop=0; }); await d.openFubakoEditor('e1'); });
        await step('e6-utsuroi-nocurrent', async()=>{ await d.closeSheets(); await d.gotoScreen('utsuroi'); });
        await step('e7-utsuroi-past', async()=>{ await d.scrollToBottom(); });
        await step('h1-history-many', async()=>{ await d.gotoScreen('history'); });
        await step('h2-detail-many', async()=>{ await d.openDayDetail(L.shiftDay(L.TODAY,-1)); });
        await step('h3-detail-many-bottom', async()=>{ await page.evaluate(()=>{ for(const b of document.querySelectorAll('#detailBody,#histBody,#screen-history')) b.scrollTop=b.scrollHeight; }); });
        await step('h4-enikki-duo', async()=>{ await d.closeSheets(); await page.evaluate(()=>{ document.querySelector('#screen-history').scrollTop=0; }); await d.openEnikki(); await d.selectEnikkiTab('duo'); });
        await step('h5-enikki-one', async()=>{ await d.selectEnikkiTab('enikki'); });
        await step('h6-shitae-one', async()=>{ await d.selectEnikkiTab('shitae'); });
        await step('h7-viewer', async()=>{ await d.openImage(); });
        await step('h8-search-many', async()=>{ await d.closeViewer(); await d.closeSheets(); await d.openSearch(); await d.typeSearch('呟き'); });
        await step('h9-search-many-bottom', async()=>{ await page.evaluate(()=>{ const b=document.querySelector('#searchBody'); b.scrollTop=b.scrollHeight; }); });
        await step('h10-search-longword', async()=>{ await d.typeSearch('abcdefghij'); });
        await step('h11-history-prev-full', async()=>{ await d.closeSheets(); await d.gotoMonth(L.shiftDay(L.TODAY,-34).slice(0,7)); });
        // 設定：角度が多い・長い名前と長い英数字・ログイン中の表示（見た目だけ。同期はこの環境では準備できないので、欄の文字を差し替える）
        await step('s1-settings-angles-many', async()=>{ await d.closeSheets(); await d.openSettings(); await d.openSettingsFold('#angleList .angle-item:nth-of-type(2) [data-angle="name"]'); await d.settingsScrollTo('#angleList'); });
        await step('s2-settings-angles-bottom', async()=>{ await d.settingsScrollTo('#resetPrompts'); });
        await step('s3-settings-sync-loggedin', async()=>{ await page.evaluate(()=>{ const $=s=>document.querySelector(s); $('#syncStatus').textContent='ログイン中'; $('#syncStatus').classList.add('badge--accent');
          $('#syncDetail').textContent='a-very-long-mail-address-for-layout-check.0123456789@example-domain-name.example.com'; const b=$('#syncLoginBtn'); b.disabled=false; b.textContent='ログアウト'; localStorage.setItem('fumi:lastBackupAt', String(Date.now()-86400000*40)); });
          await d.closeSheets(); await d.openSettings(); await d.settingsGoto('keep'); });
        await d.closeSheets();
        // 振り返り：呟き 28 件の日（冒頭だけ＋すべて見る）・長い本文と長い英数字・全部ひらいた下端
        // 呟き：28 件の日（長い英数字・長文・手書き・あとから・追伸・結果）。一番下まで送っても入力欄と日付ナビが残る
        await step('m1-murmur-many', async()=>{ await d.closeSheets(); await d.gotoScreen('murmur'); await d.gotoDay(L.shiftDay(L.TODAY,-1)); });
        await step('m2-murmur-many-bottom', async()=>{ await d.scrollToBottom(); });
        await step('m3-murmur-many-selected', async()=>{ await d.selectMurmur('mb3');
          // 選んだ行を本文の上から 140px に送る。行は content-visibility:auto で、画面に入った行から本当の高さに描き直されるので、
          // 1 回の送りでは位置が描画の進みしだいで変わる。位置が落ち着くまで、描画を 2 回待っては合わせ直す
          await page.evaluate(async()=>{ const a=document.activeElement; if(a&&a.blur) a.blur();
            const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
            const s=document.querySelector('#screen-murmur');
            for(let i=0;i<10;i++){ const li=document.querySelector('#murmurFeed .murmur.is-selected');
              const dy=Math.round(li.getBoundingClientRect().top-s.getBoundingClientRect().top-140);
              if(!dy&&i) break; s.scrollTop+=dy; await frame(); } });
          // 押した所にマウスが残ると、送ったあとにその下へ来た行が hover の面になる（押した位置は選ぶ前の送り位置しだいで変わる）。行の無い所へ逃がす
          await page.mouse.move(1,1); });
        await page.keyboard.press('Escape'); await d.gotoDay(L.TODAY);
        await step('r1-reflect-many', async()=>{ await d.gotoScreen('reflect'); await d.gotoDay(L.shiftDay(L.TODAY,-1)); });
        await step('r2-reflect-many-all', async()=>{ await d.showAllGathered(); });
        await step('r3-reflect-many-bottom', async()=>{ await d.scrollToBottom(); });
        // きょう：結ばれている文に長い文面（1 行に切る）
        await step('r4-reflect-today-bottom', async()=>{ await d.gotoDay(L.TODAY); await d.writeDengon('長い伝言。'+'あしたのわたしへ、伝えておきたいことがいくつもあります。'.repeat(4)+'https://example.com/'+'abcdefghij'.repeat(8)); await d.saveReflection(); await page.waitForTimeout(3200); await page.evaluate(()=>document.activeElement&&document.activeElement.blur()); await d.scrollToBottom(); });
      } else if(set==='fix'){
        // 振り返り：過ぎた日あての控えは、あしたに文があるので、あさってあての書きかけになる／あて先が読めない文は「解く」だけ
        await step('x1-reflect-stale-draft', async()=>{ await d.gotoScreen('reflect'); });
        await step('x2-reflect-bad-dest', async()=>{ await d.scrollToBottom(); });
        // 解いた直後：欄は空・書きかけにならない（お知らせから戻せる）
        await stepKeep('x3-reflect-untied', async()=>{ await d.setDengonDest('tomorrow'); await page.locator('#pendingList [data-action="rf-p-untie"]').first().click(); await page.waitForSelector('.toast.is-on .toast-action'); });
        // 呟き：書いている途中の呟きが、ほかの端末で消されていた（欄と文は残る）
        await stepKeep('x4-murmur-gone-on-save', async()=>{
          await d.gotoScreen('murmur');
          const id=await page.evaluate(()=>document.querySelector('#murmurFeed .murmur').dataset.id);
          await d.openMurmurEditor(id,'tsn'); await page.locator('#murmurFeed .mm-editor textarea').fill('消された呟きに書いていた追伸');
          await page.evaluate(async({key,id})=>{ const F=window.__fumi; const day=await F.Store.get(key); day.murmurs=day.murmurs.filter(m=>m.id!==id); await F.Store.set(key, day); await F.settingsUi.syncRefreshUI(); }, {key:'journal:day:'+L.TODAY, id});
          await page.locator('#murmurFeed .mm-editor [data-action="mm-save"]').click(); await page.waitForSelector('.toast.is-on');
        });
        await page.locator('#murmurFeed .mm-editor [data-action="mm-cancel"]').click().catch(()=>{});
        // 届いた文：返事を書いている途中で 0 時をまたいだ（便箋は残る。ヘッダーは「きのう」）
        await stepKeep('x5-letter-reply-midnight', async()=>{
          await d.openLetter(); await page.locator('#henjiBtn').click(); await page.locator('#henjiInput').fill('真夜中に書いている返事');
          await ctx.clock.setFixedTime(L.FIXED_NOW+3*3600*1000);
          await page.evaluate(()=>{ document.dispatchEvent(new Event('visibilitychange')); }); await page.evaluate(()=>window.__fumi.shell.settled());
        });
        await page.locator('#henjiCancel').click().catch(()=>{}); await page.evaluate(()=>window.__fumi.shell.settled());
        // 設定：残っていた書きかけを欄に戻したところ（まだ保存していない）
        await step('x6-settings-recovered', async()=>{ await d.openSettings(); });
        await step('x7-settings-recovered-angle', async()=>{ await d.settingsScrollTo('#angleList'); });
        // 幅が狭く背も低い表示（390 幅の 200% 相当）：設定の行と、確認の窓
        if(view==='phone'){
          await page.setViewportSize({width:195, height:422});
          await step('x8-settings-narrow-low', async()=>{ await d.settingsGoto('daily'); });
          await step('x9-confirm-narrow-low', async()=>{ await d.settingsGoto('danger'); await page.locator('#resetData').click(); await page.waitForSelector('dialog.dialog[open]'); });
          await d.cancelConfirm();
        }
        await d.closeSheets();
      } else {
        // 呟き：何も無い日（はじめて開いた状態）／書きはじめたところ
        await step('m4-murmur-empty', async()=>{});
        await step('m5-murmur-empty-typing', async()=>{ await page.locator('#murmurInput').fill('はじめての呟き'); });
        await page.locator('#murmurInput').fill('');
        await step('h12-history-empty', async()=>{ await d.gotoScreen('history'); });
        await step('h13-detail-empty-today', async()=>{ await d.openDayDetail(L.TODAY); });
        await step('h14-enikki-empty', async()=>{ await d.closeSheets(); await d.openEnikki(); });
        await step('h15-search-empty-db', async()=>{ await d.closeSheets(); await d.openSearch(); await d.typeSearch('なにか'); });
        // 設定：何も無い端末（バックアップは未保存・消す記録は 0 日分）
        await step('s4-settings-empty-keep', async()=>{ await d.closeSheets(); await d.openSettings(); await d.settingsGoto('keep'); });
        await stepKeep('s5-settings-empty-reset', async()=>{ await d.settingsGoto('danger'); await page.locator('#resetData').click(); await page.waitForSelector('.toast.is-on'); });
        await d.closeSheets();
        await step('e8-fubako-empty', async()=>{ await d.gotoScreen('fubako'); });
        await step('e9-utsuroi-empty', async()=>{ await d.gotoScreen('utsuroi'); });
        // 振り返り：何も無い日（呟きが無いので AI 下書きは頼めない・伝言は畳んである）／伝言をひらいてこころみに
        await step('r5-reflect-empty', async()=>{ await d.gotoScreen('reflect'); });
        await step('r6-reflect-empty-dengon', async()=>{ await d.setDengonKokoromi(true); });
      }
      await ctx.close();
    }
    console.log(tag+': done (edge)');
  }
}
const onlyShots=opt.only?String(opt.only).split(','):null;
const wanted=n=>!onlyShots||onlyShots.some(p=>n.startsWith(p));

(async()=>{
  fs.mkdirSync(outDir,{recursive:true});
  const server=await L.serve(appDir);
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await L.launch();
  const driver=L.pickDriver(appDir, opt.driver);
  const errors=[];
  console.log('mode='+mode+' app='+path.resolve(appDir)+' driver='+driver.name+' now='+L.FIXED_ISO+' tz='+L.TIMEZONE);
  try{
    if(mode==='dump') await runDump(browser, base, driver, errors);
    else if(mode==='shots'&&opt.set==='edge') await runEdgeShots(browser, base, driver, errors);
    else if(mode==='shots') await runShots(browser, base, driver, errors);
    else throw new Error('unknown mode: '+mode);
  } finally { await browser.close(); server.close(); }
  if(errors.length){ console.log('ERRORS ('+errors.length+'):\n'+errors.join('\n')); process.exitCode=1; }
  else console.log('no page errors');
  console.log('done:', mode, '->', outDir);
})().catch(e=>{ console.error(e); process.exit(1); });
