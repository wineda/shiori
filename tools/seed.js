/* 検証用の種データ（開発時のみ・アプリ本体からは読み込まない）。
   これまでのバージョンが保存してきたデータ形状を一通り含む：
   呟き（時刻つき／あとから／手書き由来／こころみ／追伸・結果）・振り返り・
   伝言（未読／既読／返事つき／こころみ／リレー／これから届く）・文箱・
   読み解きキャッシュ（きほん／角度つき／任意期間）・絵日記・下絵・設定。
   ブラウザでは window.buildSeed(todayKey)、Node では require して使う。 */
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
      {from:D(-3), to:D(10), text:'この頃のわたしは、夕焼けに立ち止まれていました。そっちはどう？', ts:ts(D(-3),22,0)}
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
  root.buildSeed=buildSeed;
  if(typeof module!=='undefined') module.exports={buildSeed};
})(typeof window!=='undefined'?window:globalThis);
