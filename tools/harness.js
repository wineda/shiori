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
          作り直した画面だけを撮る（e1〜e9）。

   どちらも pageerror と console.error（gstatic 由来は除く）を集め、1件でもあれば終了コード 1。 */
const fs=require('fs'), path=require('path');
const L=require('./lib.js');
const {buildSeed, buildLegacySeed}=require('./seed.js');

const {pos,opt}=L.parseArgs(process.argv.slice(2));
const [mode='shots', appDir='.', outDir='shots']=pos;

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

    await step('01-murmur', async()=>{});
    await step('02-letter-open', async()=>{ await d.openLetter(); });
    await step('03-murmur-selected', async()=>{ await d.selectMurmur(todayMurmurs[0].id); });
    await step('04-reflect', async()=>{ await d.gotoScreen('reflect'); });
    await step('05-reflect-bottom', async()=>{ await d.scrollToBottom(); });
    await step('06-history', async()=>{ await d.gotoScreen('history'); });
    await step('07-history-detail', async()=>{ await d.openDayDetail(D(-1)); });
    await step('08-enikki', async()=>{ await d.closeSheets(); await d.openEnikki(); });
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
  return {many, empty:{}};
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
      await L.seedPage(page, base, seed);
      await page.goto(base+'/index.html');
      const d=driver.create(page);
      await d.waitReady();
      const shot=async(n)=>{ await d.settle(); await page.screenshot({path:path.join(outDir,`${tag}-${n}.png`), animations:'disabled', caret:'hide'}); };
      const step=async(n,fn)=>{ try{ await fn(); if(wanted(n)) await shot(n); }catch(e){ errors.push(tag+': '+n+': '+String(e&&e.message||e).split('\n')[0]); } };
      if(set==='many'){
        await step('e1-fubako-many', async()=>{ await d.gotoScreen('fubako'); });
        await step('e2-fubako-many-scrolled', async()=>{ await d.scrollToBottom(); });
        await step('e3-fubako-long-note', async()=>{ await d.openFubako('e0'); });
        await step('e4-fubako-long-note-bottom', async()=>{ await page.evaluate(()=>{ const b=document.querySelector('#fbBody'); b.scrollTop=b.scrollHeight; }); });
        await step('e5-fubako-longword-edit', async()=>{ await d.closeSheets(); await page.evaluate(()=>{ document.querySelector('#screen-fubako').scrollTop=0; }); await d.openFubakoEditor('e1'); });
        await step('e6-utsuroi-nocurrent', async()=>{ await d.closeSheets(); await d.gotoScreen('utsuroi'); });
        await step('e7-utsuroi-past', async()=>{ await d.scrollToBottom(); });
      } else {
        await step('e8-fubako-empty', async()=>{ await d.gotoScreen('fubako'); });
        await step('e9-utsuroi-empty', async()=>{ await d.gotoScreen('utsuroi'); });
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
