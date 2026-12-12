/* 検証用の種データ（開発時のみ・アプリ本体からは読み込まない）。
   これまでのバージョンが保存してきたデータ形状を一通り含む：
   呟き（時刻つき／あとから／手書き由来／こころみ／追伸・結果）・振り返り・
   伝言（未読／既読／返事つき／こころみ／リレー／これから届く）・文箱・
   読み解きキャッシュ（きほん／角度つき／任意期間）・絵日記・下絵・設定。
   ブラウザでは window.buildSeed(todayKey)、Node では require して使う。
   時刻はローカルタイムゾーンで計算するので、Node では tools/lib.js を先に読み込み、
   ブラウザと同じタイムゾーン（Asia/Tokyo）にそろえてから使うこと。

   buildSeed(today)       … いまの版が書く形（画面の確認・操作シナリオの土台）
   buildLegacySeed(today) … 古い版が残した形（起動時の移行・掃除・補完の確認用）：
     旧 day.toTomorrow／サンプル id（s数字_数字）と定型文の振り返り／角度一覧の無い古い設定／
     source:'import'／画像の無い下絵／ts の無い追伸／空の日／日直下の未知フィールド など。 */
(function(root){
  function fmtKey(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
  function shift(base, n){ const [y,m,d]=base.split('-').map(Number); return fmtKey(new Date(y,m-1,d+n)); }
  function ts(ds, hh, mm){ const [y,m,d]=ds.split('-').map(Number); return new Date(y,m-1,d,hh,mm).getTime(); }
  // 1x1 の生成り色 PNG（画像つきデータの互換確認用）
  const PX='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/+N9PQAJewN6kbK9zQAAAABJRU5ErkJggg==';

  function buildSeed(today){
    const D=n=>shift(today,n);
    const data={};
    const day=(n,murmurs,reflection)=>{ data['journal:day:'+D(n)]={murmurs, reflection:reflection||null}; };
    const m=(n,i,hh,mm,text,extra)=>Object.assign({id:'m'+ts(D(n),hh,mm)+i, text, ts:ts(D(n),hh,mm), time:String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0')}, extra||{});

    day(0,[
      m(0,0,7,42,'起きたら窓が白かった。霜。'),
      m(0,1,9,15,'朝の会議、言いたいことの半分しか言えなかった。',{echoes:[{id:'e1',text:'半分言えたなら上出来だったと思う。',ts:ts(D(0),12,30),day:D(0)}]}),
      m(0,2,12,5,'昼休みに10分だけ外を歩いてみる。',{kokoromi:true}),
      m(0,3,15,48,'コーヒーを淹れなおしたら、すこし落ち着いた。')
    ]);
    day(-1,[
      m(-1,0,8,3,'電車で本を読めた。ひさしぶり。'),
      m(-1,1,13,20,'寝る前のスマホをやめてみる。',{kokoromi:true,echoes:[{id:'e2',text:'30分早く眠れた。朝がらくだった。',ts:ts(D(0),7,50),day:D(0),result:true}]}),
      m(-1,2,21,40,'母から電話。声が元気そうでよかった。')
    ],{text:'今日は電車で本を読めたのがうれしかった。\n小さなことだけど、自分の時間を取り戻した感じがする。\nあしたのわたしへ。会議の前に、言いたいことを一行だけ書いておいて。',savedAt:ts(D(-1),22,10)});
    day(-2,[
      m(-2,0,10,0,'雨。傘を忘れて、コンビニで買った。'),
      {id:'m'+ts(D(-2),12,0)+'L', text:'そういえば昼に食べた蕎麦がおいしかった。', ts:ts(D(-2),12,0), time:'✎', late:true}
    ],{text:'雨の一日。予定はずれたけれど、蕎麦屋に入れたのはよかった。',savedAt:ts(D(-2),21,30)});
    day(-3,[
      m(-3,0,9,30,'ノートに書いたものを写した。',{source:'hand',img:PX}),
      m(-3,1,18,12,'夕焼けがきれいで、立ち止まった。')
    ],{text:'手書きで振り返った日。',savedAt:ts(D(-3),22,0),source:'hand',img:PX});
    day(-5,[m(-5,0,11,11,'同僚に「助かった」と言われた。'),m(-5,1,19,0,'走った。3キロ。'),m(-5,2,22,30,'眠い。')]);
    day(-6,[m(-6,0,8,45,'朝ごはんをちゃんと食べた。')],{text:'淡々とした日。それでいい。',savedAt:ts(D(-6),21,0)});
    day(-9,[m(-9,0,14,0,'企画が通った。'),m(-9,1,14,5,'うれしいより先に、ほっとした。'),m(-9,2,20,0,'祝杯。'),m(-9,3,23,10,'飲みすぎた。'),m(-9,4,23,50,'でも、いい日。')],{text:'企画が通った日。ほっとした、がいちばん近い。',savedAt:ts(D(-9),23,55)});
    day(-12,[m(-12,0,7,0,'早起き成功。')]);
    day(-20,[m(-20,0,12,0,'ひと月前のわたしは、なにを考えていたっけ。')],{text:'月のはじめ。今月はゆっくり歩くことにする。',savedAt:ts(D(-20),21,0)});
    day(-34,[m(-34,0,9,0,'先月の記録。月送りの確認用。')],{text:'先月の振り返り。',savedAt:ts(D(-34),21,0)});

    data['journal:letters']=[
      // きょう届く・未読
      {from:D(-1), to:D(0), text:'会議の前に、言いたいことを一行だけ書いておいて。\nそれだけで、たぶん違う。', ts:ts(D(-1),22,10)},
      // きのう届いて既読・返事つき
      {from:D(-2), to:D(-1), text:'傘を持って出ること。', ts:ts(D(-2),21,30), readAt:ts(D(-1),7,30), reply:{text:'持って出た。降らなかったけど、安心して歩けた。',ts:ts(D(-1),20,0),day:D(-1)}},
      // こころみ・結果つき・リレー済み
      {from:D(-9), to:D(-6), text:'週に一度、だれかに「ありがとう」を言葉にして伝えてみる。', ts:ts(D(-9),23,55), kokoromi:true, readAt:ts(D(-6),8,0), reply:{text:'同僚に言えた。照れたけど、言ってよかった。',ts:ts(D(-6),21,0),day:D(-6)}, relayTo:D(1)},
      // これから届く（あした・リレー）
      {from:D(-6), to:D(1), text:'週に一度、だれかに「ありがとう」を言葉にして伝えてみる。', ts:ts(D(-6),21,1), kokoromi:true},
      // これから届く（10日後）
      {from:D(-3), to:D(10), text:'この頃のわたしは、夕焼けに立ち止まれていました。そっちはどう？', ts:ts(D(-3),22,0)},
      // おととい届いたまま未読のこころみ（きょうの文をたたむと、続けて届く。結果→つづきを結ぶ の確認用）
      {from:D(-5), to:D(-2), text:'朝、5分だけ机の上を片づけてみる。気分は変わるかな?', ts:ts(D(-5),22,35), kokoromi:true}
    ];

    data['journal:fubako']=[
      {id:'f1', title:'今週の読み解き', from:'うつろい・今週', text:'# 今週の読み解き\n\n今週は **小さな回復** がいくつも見えました。\n\n- 電車で本を読めたこと\n- 外を歩いてみる、というこころみ\n\n> 半分言えたなら上出来だったと思う。\n\nこの追伸に、いまのあなたの優しさが出ています。', ts:ts(D(-1),22,30)},
      {id:'f2', title:'問いだけ返す', from:'うつろい・今月・問いだけ返す', text:'1. 「ほっとした」の手前には、どんな緊張がありましたか。\n2. 夕焼けに立ち止まれた日は、ほかの日と何が違いましたか。\n3. 「それでいい」と書けたのは、なぜでしょう。', ts:ts(D(-8),21,0)},
      {id:'f3', text:'貼り付けて仕舞った便り。題なし・出典なしの形。\n二行目。', ts:ts(D(-15),10,0)}
    ];

    data['journal:insight:week:'+today]={text:'## 今週の流れ\n\n週の前半は雨と会議で **すこし重たく**、後半は本や散歩で息を整えていました。\n\n- 前の週より、呟きの数が増えています\n- 「ほっとした」「落ち着いた」という言葉が目立ちます', at:ts(D(0),8,0)};
    data['journal:insight:month:'+today+':a:d8']={text:'1. 「ほっとした」の手前には、どんな緊張がありましたか。\n2. 夕焼けに立ち止まれた日は、何が違いましたか。', at:ts(D(0),8,5)};
    data['journal:insight:custom:'+D(-9)+':'+D(-3)]={text:'この期間は、企画が通った日を境に言葉がやわらいでいます。', at:ts(D(-2),9,0)};

    const ym=ds=>ds.slice(0,7);
    data['journal:enikki:'+ym(D(-34))]={img:PX, ts:ts(D(-3),20,0)};
    data['journal:shitae:'+ym(D(0))]={img:PX, wish:'ゆっくり歩く。よく眠る。', ts:ts(D(-20),20,0)};

    data['journal:settings']={rem:true, remTime:'21:30',
      promptDraft:'（編集済み）今日の呟きから振り返りを3文で。',
      promptWeek:'（編集済み）今週を読み解いて。',
      promptMonth:'（編集済み）今月を読み解いて。',
      promptCustom:'（編集済み）この期間を読み解いて。',
      anglePrompts:[{id:'d1',name:'感情の波',text:'気持ちが動いた瞬間を拾って。'},{id:'d8',name:'問いだけ返す',text:'問いを3つだけ返して。'},{id:'u1',name:'自作の角度',text:'自作のお願い。'}]};
    return data;
  }

  function buildLegacySeed(today){
    const D=n=>shift(today,n);
    const data={};
    const key=n=>'journal:day:'+D(n);
    const hm=(hh,mm)=>String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0');
    const m=(n,i,hh,mm,text,extra)=>Object.assign({id:'m'+ts(D(n),hh,mm)+i, text, ts:ts(D(n),hh,mm), time:hm(hh,mm)}, extra||{});

    // 旧形式の伝言（day.toTomorrow）。起動時に journal:letters へ吸収され、日からは消える。
    data[key(-3)]={murmurs:[m(-3,0,9,0,'旧形式の伝言を持つ日。')], reflection:{text:'あしたへの伝言が日に入っていた頃。',savedAt:ts(D(-3),22,0)},
      toTomorrow:{text:'旧・あしたへの伝言（ts と readAt つき）', ts:1234, readAt:5678}};
    // text が空の toTomorrow は吸収されず、そのまま残る。
    data[key(-5)]={murmurs:[m(-5,0,10,0,'空の旧伝言を持つ日。')], reflection:null, toTomorrow:{text:'', ts:99}};
    // 宛先日（D-6）にすでに文がある → 旧伝言は捨てられ、日からは消える。
    data[key(-7)]={murmurs:[m(-7,0,11,0,'宛先がかぶる旧伝言を持つ日。')], reflection:null, toTomorrow:{text:'捨てられる旧伝言', ts:5}};
    // ts の無い toTomorrow → ts:0 で吸収。呟きも振り返りも無い日。
    data[key(-8)]={murmurs:[], reflection:null, toTomorrow:{text:'ts の無い旧伝言'}};
    // サンプル（id が s数字_数字・定型文の振り返り）と本物が混じる日 → 本物だけ残る。
    data[key(-10)]={murmurs:[{id:'s3_1',text:'サンプルの呟き',ts:ts(D(-10),9,0),time:'09:00'}, m(-10,0,12,0,'本物の呟き。サンプルと同じ日にある。'), {id:'s3_2',text:'サンプルの呟き2',ts:ts(D(-10),13,0),time:'13:00'}],
      reflection:{text:'急がなくていい日だった。',savedAt:ts(D(-10),21,0)}};
    // サンプルだけの日 → キーごと消える。
    data[key(-11)]={murmurs:[{id:'s4_1',text:'サンプルだけの日',ts:ts(D(-11),9,0),time:'09:00'},{id:'s4_12',text:'サンプルだけの日2',ts:ts(D(-11),10,0),time:'10:00'}],
      reflection:{text:'静かに過ごせた。悪くない一日。',savedAt:ts(D(-11),21,0)}};
    // 定型文と同じ本文でも source つきの振り返りは残る。
    data[key(-12)]={murmurs:[], reflection:{text:'なんでもない日を、大切にしたい。',savedAt:ts(D(-12),21,0),source:'hand',img:null}};
    // 旧アプリのバックアップ変換由来（source:'import'。id は元の値、または leg{ts}-{連番}。savedAt は 0 のこともある）。
    data[key(-14)]={murmurs:[{id:'101',text:'旧アプリの呟き',ts:ts(D(-14),8,7),time:'08:07',source:'import'},{id:'leg'+ts(D(-14),23,59)+'-1',text:'id の無かった呟き',ts:ts(D(-14),23,59),time:'23:59',source:'import'}],
      reflection:{text:'よかったこと\nできた\n\n気づき\n気づいた',savedAt:0,source:'import'}};
    // ts の無い追伸（古いデータ）と、結果つきのこころみ。
    data[key(-15)]={murmurs:[
      m(-15,0,9,0,'追伸に時刻が無かった頃の呟き。',{echoes:[{id:'e1',text:'時刻の無い追伸。',day:D(-14)}]}),
      m(-15,1,10,0,'階段を使ってみる。',{kokoromi:true,echoes:[{id:'e2',text:'三日つづいた。',day:D(-12),result:true}]})
    ], reflection:null};
    // 空の日（呟きを全部消したあとに残る形）。
    data[key(-16)]={murmurs:[], reflection:null};
    // 日直下の未知フィールド・呟きの未知フィールド（起動では落とさない）。
    data[key(-17)]={murmurs:[m(-17,0,9,0,'未知の項目を持つ呟き。',{img:null,futureField:{a:1}})], reflection:null, extraTop:'x'};
    // 「あとから」の呟きと振り返り。
    data[key(-18)]={murmurs:[{id:'m'+ts(D(-18),12,0)+'L',text:'あとから書いた。',ts:ts(D(-18),12,0),time:'✎',late:true}], reflection:{text:'あとから挟んだ振り返り。',savedAt:ts(D(-10),20,0),late:true}};

    // 伝言：追加項目（readAt・reply・relayTo・kokoromi）を持たない古い形。
    data['journal:letters']=[
      {from:D(-20), to:D(-6), text:'すでに結ばれている文（D-6 宛）。', ts:10},
      {from:D(-2), to:D(3), text:'これから届く、古い形の文。', ts:20}
    ];
    // 文箱は無し（キーが無い状態から始まる）。

    // 読み解きキャッシュ：過去の日付のキー（誰も消さないので残り続ける）。
    data['journal:insight:week:'+D(-30)]={text:'ひと月前に読み解いた今週。', at:ts(D(-30),8,0)};
    data['journal:insight:custom:'+D(-40)+':'+D(-33)+':a:d2']={text:'角度つきの任意期間。', at:ts(D(-30),8,5)};

    // 絵日記・下絵：画像の無い下絵（願いだけ控えた状態）。
    const ym=ds=>ds.slice(0,7);
    data['journal:enikki:'+ym(D(-34))]={img:PX, ts:ts(D(-3),20,0)};
    data['journal:shitae:'+ym(D(25))]={wish:'願いだけ控えた下絵。', ts:ts(D(-1),20,0)};
    data['journal:shitae:'+ym(D(0))]={wish:'', ts:ts(D(-20),20,0)};

    // 古い設定：角度一覧（anglePrompts）も台帳（angleSeeded）も無く、プロンプトが空、未知の項目つき。
    data['journal:settings']={rem:false, remTime:'20:15', promptDraft:'', unknownSetting:'x'};

    // journal: 以外のキー（アプリは触らない）。
    data['other:key']={a:1};
    return data;
  }
  root.buildSeed=buildSeed;
  root.buildLegacySeed=buildLegacySeed;
  if(typeof module!=='undefined') module.exports={buildSeed, buildLegacySeed};
})(typeof window!=='undefined'?window:globalThis);
