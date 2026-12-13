/* 記録の読み書き（DOM に触れない）：day / letters / fubako / enikki・shitae / insight / settings。
   - 書き込みは必ず Store.set / Store.del を通す（同期のフックがそこに掛かっている）。
   - LETTERS と settings は「メモリ上の写し」。丸ごと 1 キーに書き戻すので、
     復元・同期の受信で値が変わったら、描く前に loadLetters() / loadSettingsData() で読み直すこと。
     loadLetters() より前に saveLetters() を呼ぶと、空の配列で全伝言を上書きする。
   - 値の形・id の採番・ts / time / late の付け方は互換の核心。変えないこと。 */
import {Store, dayKey} from './store.js';
import {fmtKey, today, todayKey, nextDayKey, elapsedLabel, echoTime} from './dates.js';
import {DEFAULT_PROMPTS, DEFAULT_ANGLES} from './ai.js';
import {mdStrip, mdPlain} from './markdown.js';

/* ============ 日（呟き・振り返り） ============ */
export async function getDay(ds){ return (await Store.get(dayKey(ds))) || {murmurs:[], reflection:null}; }
export async function setDay(ds,data){ await Store.set(dayKey(ds), data); }

// 追伸/結果のメタ表示。同日は「追伸・14:22」、後日は「追伸・3日後 14:22」。
export function echoMeta(e, baseDs){
  const head=e.result?'結果':'追伸';
  const el=elapsedLabel(baseDs, e.day);
  const t=echoTime(e);
  const parts=[el==='その日'?null:el, t].filter(Boolean);
  return head+(parts.length?'・'+parts.join(' '):'');
}

// 呟きの時刻ピッカー初期値（HH:MM）。既に HH:MM ならそれ、そうでなければ ts から。
export function timeValue(m){
  if(typeof m.time==='string' && /^\d{2}:\d{2}$/.test(m.time)) return m.time;
  const d=new Date(m.ts||Date.now());
  return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
}

/* --- 呟き ---  ds は呟きが属する日（'YYYY-MM-DD'）。 */
// 呟きをのこす。今日は time:'HH:MM'・ts:いま。過去日は time:'✎'・late:true・ts:その日の正午。
export async function addMurmur(ds, txt){
  const now=new Date();
  const day=await getDay(ds);
  const isToday=ds===todayKey;
  const entry={id:'m'+Date.now(), text:txt, ts:Date.now(), time:isToday?String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0'):'✎'};
  if(!isToday){ entry.late=true; entry.ts=new Date(ds+'T12:00:00').getTime(); }
  day.murmurs.push(entry);
  await setDay(ds,day);
  return entry;
}
// 呟きを消す（日のキーは残る）
export async function deleteMurmur(ds, id){
  const d=await getDay(ds);
  d.murmurs=d.murmurs.filter(x=>x.id!==id);
  await setDay(ds,d);
}
// 登録済みの呟きの時刻を変更（表示時刻と並び順の ts を更新）。変えたら true。
export async function editMurmurTime(ds, id, value){
  if(!/^\d{2}:\d{2}$/.test(value||'')) return false;
  const d=await getDay(ds);
  const it=(d.murmurs||[]).find(x=>x.id===id);
  if(!it) return false;
  if(it.time===value) return false;
  const [hh,mm]=value.split(':').map(Number);
  const base=new Date(ds+'T00:00:00'); base.setHours(hh,mm,0,0);
  it.time=value;
  it.ts=base.getTime();          // 並び順も新しい時刻に合わせる
  await setDay(ds,d);
  return true;
}
// 呟きの本文を保存する（本文のみ更新。時刻・並び順は変えない）。変えたら true。
export async function saveMurmurText(ds, id, text){
  const d=await getDay(ds);
  const it=(d.murmurs||[]).find(x=>x.id===id);
  if(!it) return false;
  if(it.text===text) return false;
  it.text=text;
  await setDay(ds,d);
  return true;
}
// 呟きのこころみ印をつけ外しする（外すときはフィールドごと消す）。返り値は付け外し後の状態（見つからなければ null）。
export async function toggleKokoromi(ds, id){
  const d=await getDay(ds);
  const it=(d.murmurs||[]).find(x=>x.id===id);
  if(!it) return null;
  if(it.kokoromi) delete it.kokoromi; else it.kokoromi=true;
  await setDay(ds,d);
  return !!it.kokoromi;
}
// こころみの結果をのこす（追伸と同じ場所に、result:true をつけて）。のこせたら true。
export async function saveResult(ds, id, val){
  const d=await getDay(ds);
  const it=(d.murmurs||[]).find(x=>x.id===id);
  if(!it) return false;
  if(!Array.isArray(it.echoes)) it.echoes=[];
  it.echoes.push({id:'e'+Date.now(), text:val, ts:Date.now(), day:todayKey, result:true});
  await setDay(ds,d);
  return true;
}
export async function saveEchoText(ds, mid, eid, text){
  const d=await getDay(ds);
  const it=(d.murmurs||[]).find(x=>x.id===mid); if(!it) return false;
  const ec=(it.echoes||[]).find(x=>x.id===eid); if(!ec) return false;
  if(ec.text===text) return false;
  ec.text=text;
  await setDay(ds,d);
  return true;
}
export async function deleteEcho(ds, mid, eid){
  const d=await getDay(ds);
  const it=(d.murmurs||[]).find(x=>x.id===mid); if(!it) return false;
  it.echoes=(it.echoes||[]).filter(x=>x.id!==eid);
  await setDay(ds,d);
  return true;
}

// 追伸を保存する（元の呟きが属する日の記録に紐づけ、書いた日を持つ）。
export async function saveTsuishin(ds, id, text){
  const d=await getDay(ds);
  const it=(d.murmurs||[]).find(x=>x.id===id);
  if(!it) return false;
  if(!Array.isArray(it.echoes)) it.echoes=[];
  it.echoes.push({id:'e'+Date.now(), text, ts:Date.now(), day:todayKey});
  await setDay(ds,d);
  return true;
}

/* --- 振り返り ---
   txt は本文（前後の空白を削ったもの）。dengon は「未来のわたしへの伝言」欄の内容
   {to:'YYYY-MM-DD', text, kokoromi} で、伝言欄が無いとき・今日以外は null。
   伝言の規則（今日のみ・宛先日ごとに1通・上書き。空にして保存すると取り消し）：
   dengon を渡すと、その宛先日 to の既存の文はいったん取り除かれ、text があれば
   {from:今日, to, text, ts:いま, kokoromi?} として作り直される。
   返り値：何もしなかったら null、そうでなければ {tied: 結んだ文 か null}。 */
export async function saveReflectionData(ds, txt, dengon, opts){
  /* 伝言を出せるのは「きょう」から。opts.held は、日付をまたいでも書きつづけていた日（ds が「きのう」のときだけ有効）：
     その日に書いたものとして扱う（late を付けない・伝言はその日から、書いたときのあて先へ出す）。 */
  const held=!!(opts&&opts.held)&&nextDayKey(ds)===todayKey;
  const isToday=ds===todayKey||held;
  const dgTxt=(isToday && dengon)?dengon.text:'';
  if(!txt && !dgTxt) return null;
  const day=await getDay(ds);
  if(txt){
    const prev=day.reflection||{};
    day.reflection={text:txt, savedAt:Date.now()};
    if(!isToday) day.reflection.late=true;   // 過去日にあとから挟んだ振り返り
    if(prev.source) day.reflection.source=prev.source;
  }
  await setDay(ds,day);
  let tied=null;
  // あて先は、書いた日より後の正しい日付だけ（それ以外は伝言に手を付けない）
  if(isToday && dengon && /^\d{4}-\d{2}-\d{2}$/.test(dengon.to||'') && dengon.to>ds){
    const to=dengon.to;
    const had=LETTERS.some(l=>l.to===to);
    LETTERS=LETTERS.filter(l=>l.to!==to);
    if(dgTxt){
      const entry={from:ds, to, text:dgTxt, ts:Date.now()};
      if(dengon.kokoromi) entry.kokoromi=true;
      LETTERS.push(entry);
      tied=entry;
    }
    if(dgTxt||had) await saveLetters();
  }
  return {tied};
}

/* ============ streak ============ */
export async function calcStreak(){
  let n=0; let d=new Date(today);
  for(let i=0;i<400;i++){
    const day=await getDay(fmtKey(d));
    const has=(day.murmurs&&day.murmurs.length)||day.reflection;
    if(has){ n++; d.setDate(d.getDate()-1); }
    else{
      // allow today to be empty without breaking streak
      if(i===0){ d.setDate(d.getDate()-1); continue; }
      break;
    }
  }
  return n;
}

// 期間の記録を集める（うつろい・絵日記・エクスポート用）
export async function gatherPeriod(days, offset){
  offset=offset||0;
  const arr=[];
  for(let i=days-1;i>=0;i--){
    const d=new Date(today); d.setDate(d.getDate()-i-offset);
    arr.push({ds:fmtKey(d), date:new Date(d), day:await getDay(fmtKey(d))});
  }
  return arr;
}
export async function gatherRange(fromDs,toDs){
  const [fy,fm,fd]=fromDs.split('-').map(Number);
  const [ty,tm,td]=toDs.split('-').map(Number);
  let d=new Date(fy,fm-1,fd); const end=new Date(ty,tm-1,td);
  const arr=[];
  while(d<=end){
    arr.push({ds:fmtKey(d), date:new Date(d), day:await getDay(fmtKey(d))});
    d.setDate(d.getDate()+1);
  }
  return arr;
}

/* 横断検索（読むだけ）：呟き（追伸・結果も）・振り返り・文（伝言。返事も）・文箱の便りから q を含むものを、新しい順に limit 件まで。
   大文字小文字は区別しない。kind（'murmur'|'reflect'|'letter'|'fubako'）を渡すと、その種類だけを limit 件まで（古いものにも届く）。
   文箱の本文は、記号を外した平文（mdPlain）で見る（画面に出す抜粋と同じ文。「**」や「#」だけでは当たらない）。
   返すもの：{hits:[…], more, counts}
     more＝返した種類の中で limit を超えて打ち切った／counts＝種類ごとの一致の総数（打ち切る前の数。kind を渡しても全種類ぶん）
     {kind:'murmur',  ds, ts, m, echoHits}      呟き（本文か、追伸・結果のどれかに一致）
     {kind:'reflect', ds, ts, text}             振り返り
     {kind:'letter',  ds, ts, letter, inText, inReply}   文。ds は書いた日（from）
     {kind:'fubako',  ds, ts, note}             文箱の便り。ds は仕舞った日 */
export async function searchAll(q, limit, kind){
  const needle=String(q||'').toLowerCase();
  const counts={murmur:0, reflect:0, letter:0, fubako:0};
  if(!needle) return {hits:[], more:false, counts};
  const only=(kind&&kind!=='all')?kind:null, want=k=>!only||only===k;
  const has=s=>typeof s==='string'&&s.toLowerCase().includes(needle);
  const hits=[];
  let n=0;
  const keys=(await Store.listDays()).sort().reverse();   // 新しい日から。limit 件たまったあとの古い日は、数えるだけ
  // 一致の総数を出すために全部の日を読むので、まとめて並べて読む（1 日ずつ待つより速い）
  const STEP=64;
  for(let i=0;i<keys.length;i+=STEP){
   const part=keys.slice(i, i+STEP), days=await Promise.all(part.map(k=>Store.get(k)));
   for(let j=0;j<part.length;j++){
    const k=part[j], day=days[j];
    if(!day) continue;
    const ds=k.slice('journal:day:'.length), keep=n<limit;
    if(day.reflection&&has(day.reflection.text)){
      counts.reflect++;
      if(keep&&want('reflect')){ hits.push({kind:'reflect', ds, ts:day.reflection.savedAt||0, text:day.reflection.text}); n++; }
    }
    for(const m of [...(day.murmurs||[])].sort((a,b)=>b.ts-a.ts)){
      const echoHits=(m.echoes||[]).filter(e=>has(e.text));
      if(has(m.text)||echoHits.length){
        counts.murmur++;
        if(keep&&want('murmur')){ hits.push({kind:'murmur', ds, ts:m.ts||0, m, echoHits}); n++; }
      }
    }
   }
  }
  for(const l of LETTERS){
    const inText=has(l.text), inReply=!!(l.reply&&has(l.reply.text));
    if(inText||inReply){
      counts.letter++;
      if(want('letter')) hits.push({kind:'letter', ds:l.from||'', ts:l.ts||0, letter:l, inText, inReply});
    }
  }
  for(const note of await getFubako()){
    if(has(note.title)||has(mdPlain(note.text))||has(note.from)){
      counts.fubako++;
      if(want('fubako')) hits.push({kind:'fubako', ds:fmtKey(new Date(note.ts||0)), ts:note.ts||0, note});
    }
  }
  // 新しい日から。同じ日の中は、振り返り → 新しい時刻の順
  const rank=h=>h.kind==='reflect'?1:0;
  hits.sort((a,b)=>a.ds<b.ds?1:a.ds>b.ds?-1:(rank(b)-rank(a))||(b.ts-a.ts));
  const total=only?counts[only]:counts.murmur+counts.reflect+counts.letter+counts.fubako;
  return {hits:hits.slice(0,limit), more:total>limit, counts};
}
// 「まっさらに」：日の記録（journal:day:*）だけをすべて消す。伝言・文箱・読み解き・絵日記・下絵・設定は残る。
export async function resetDays(){
  const keys=await Store.listDays();
  for(const k of keys){ await Store.del(k); }
}

/* ============ 伝言（未来のわたしへ／過去のわたしから） ============
   保存は journal:letters（宛先日 to ごとに1通）：
   [{from:'YYYY-MM-DD', to:'YYYY-MM-DD', text, ts, readAt?, reply?:{text,ts,day}, relayTo?, kokoromi?}] */
export let LETTERS=[];
export async function loadLetters(){ LETTERS=(await Store.get('journal:letters'))||[]; }
export async function saveLetters(){ await Store.set('journal:letters', LETTERS); }
// きょう呟き画面に出す文：宛先日が来た未読の文（複数あれば宛先の新しい順に1通ずつ）。
// 無ければ、今日読んだ文（畳んだ一行で出す＝folded）。どちらも無ければ null。
export function arrivedLetter(){
  const arrived=LETTERS.filter(l=>l.to<=todayKey && l.text);
  let t=arrived.filter(l=>!l.readAt).sort((a,b)=>a.to<b.to?1:-1)[0];
  let folded=false;
  if(!t){
    t=arrived.find(l=>l.readAt && fmtKey(new Date(l.readAt))===todayKey);
    folded=!!t;
  }
  return t?{letter:t, folded}:null;
}
// 開封：既読の時刻を付ける（未読のときだけ）。利用者が文を開いたときにだけ呼ぶこと。
export async function markLetterRead(to){
  const l=LETTERS.find(x=>x.to===to);
  if(l && !l.readAt){ l.readAt=Date.now(); await saveLetters(); }
}
// 返事（こころみなら結果）をのこす。書き直しは上書き。
export async function replyToLetter(l, val){
  l.reply={text:val, ts:Date.now(), day:todayKey};
  await saveLetters();
}
// つづきを結ぶ：同じこころみの文を、days 日後のわたしへもう一度。
// 返り値：結べないとき null、宛先日にすでに文があれば {ok:false,to}、結べたら {ok:true,to}。
export async function relayLetter(l, days){
  if(!l||!l.kokoromi||!l.reply) return null;
  const dt=new Date(today); dt.setDate(dt.getDate()+days);
  const to=fmtKey(dt);
  if(LETTERS.some(x=>x.to===to)) return {ok:false, to};
  LETTERS.push({from:todayKey, to, text:l.text, ts:Date.now(), kokoromi:true});
  l.relayTo=to;
  await saveLetters();
  return {ok:true, to};
}
// 結びを解く（宛先日 to の文を取り除く）
export async function untieLetter(to){
  LETTERS=LETTERS.filter(x=>x.to!==to);
  await saveLetters();
}
// 結ばれている文（今日より後に届く文）を、宛先の早い順に
export function pendingLetters(){
  return LETTERS.filter(l=>l.to>todayKey && l.text).sort((a,b)=>a.to<b.to?-1:1);
}

/* ============ 設定 ============ */
export let settings = {rem:true, remTime:'21:00', promptDraft:DEFAULT_PROMPTS.draft, promptWeek:DEFAULT_PROMPTS.week, promptMonth:DEFAULT_PROMPTS.month, promptCustom:DEFAULT_PROMPTS.custom};
// 設定を読み、古いデータに無い項目を補う（角度の種まきで増えたときだけ保存する）。
// 既定値ではなく「いまメモリにある値」に保存値を重ねる（従来どおり）。
export async function loadSettingsData(){
  const s=await Store.get('journal:settings');
  if(s) settings=Object.assign({}, settings, s);
  // 旧データにプロンプトが無ければ既定を補う
  if(!settings.promptDraft) settings.promptDraft=DEFAULT_PROMPTS.draft;
  if(!settings.promptWeek) settings.promptWeek=DEFAULT_PROMPTS.week;
  if(!settings.promptMonth) settings.promptMonth=DEFAULT_PROMPTS.month;
  if(!settings.promptCustom) settings.promptCustom=DEFAULT_PROMPTS.custom;
  if(!settings.promptEnikki) settings.promptEnikki=DEFAULT_PROMPTS.enikki;
  if(!settings.promptShitae) settings.promptShitae=DEFAULT_PROMPTS.shitae;
  // 角度プロンプト集が未導入の旧データには既定を種まき（全削除した場合は空のまま）
  if(!Array.isArray(settings.anglePrompts)){
    settings.anglePrompts=DEFAULT_ANGLES.map(a=>({...a}));
    settings.angleSeeded=DEFAULT_ANGLES.map(a=>a.id);
  }
  // どの既定角度を追加済みかを記録し、あとから増えた既定は既存ユーザーにも一度だけ
  // 追加する。追加済みリストにある id は（削除されていても）復活させない。
  // このリスト導入前のデータは d1〜d8 が追加済み。
  if(!Array.isArray(settings.angleSeeded)) settings.angleSeeded=['d1','d2','d3','d4','d5','d6','d7','d8'];
  let angleSeedChanged=false;
  for(const a of DEFAULT_ANGLES){
    if(!settings.angleSeeded.includes(a.id)){
      settings.anglePrompts.push({...a});
      settings.angleSeeded.push(a.id);
      angleSeedChanged=true;
    }
  }
  if(angleSeedChanged) await saveSettings();
}
export async function saveSettings(){ await Store.set('journal:settings',settings); }
// プロンプトを書き換える（空なら既定に戻す）。保存は呼び出し側で saveSettings()。
export function setPrompt(key, value){
  settings[key]=value.trim()||DEFAULT_PROMPTS[key.replace('prompt','').toLowerCase()];
  return settings[key];
}
// プロンプト6つと角度一覧を既定に戻す（利用者が足した角度も置き換わる）。保存は呼び出し側で saveSettings()。
export function resetPromptsToDefault(){
  settings.promptDraft=DEFAULT_PROMPTS.draft;
  settings.promptWeek=DEFAULT_PROMPTS.week;
  settings.promptMonth=DEFAULT_PROMPTS.month;
  settings.promptCustom=DEFAULT_PROMPTS.custom;
  settings.promptEnikki=DEFAULT_PROMPTS.enikki;
  settings.promptShitae=DEFAULT_PROMPTS.shitae;
  settings.anglePrompts=DEFAULT_ANGLES.map(a=>({...a}));
  settings.angleSeeded=DEFAULT_ANGLES.map(a=>a.id);
}
// 読み解きの角度を足す（id は 'u'+Date.now()）
export async function addAngle(){
  settings.anglePrompts=settings.anglePrompts||[];
  settings.anglePrompts.push({id:'u'+Date.now(), name:'あたらしい角度', text:''});
  await saveSettings();
  return settings.anglePrompts[settings.anglePrompts.length-1];
}
// 読み解きの角度を消す
export async function removeAngle(id){
  settings.anglePrompts=(settings.anglePrompts||[]).filter(x=>x.id!==id);
  await saveSettings();
}

/* ============ 文箱（ふばこ） ============
   保存は journal:fubako（配列）：[{id, title?, text, from?, ts}]。ts は仕舞った時刻で、なおしても変えない。 */
export async function getFubako(){ return (await Store.get('journal:fubako'))||[]; }
export function fubakoTitleOf(text){
  const t=mdStrip((text||'').trim().split('\n')[0]).trim();
  return t ? (t.length>40? t.slice(0,40)+'…' : t) : '便り';
}
export async function saveFubakoNote(note){
  const arr=await getFubako();
  const i=arr.findIndex(n=>n.id===note.id);
  if(i>=0) arr[i]=note; else arr.push(note);
  await Store.set('journal:fubako',arr);
}
// あたらしい便り（id は 'fb'+Date.now()）
export function newFubakoNote(title, text, from){
  return {id:'fb'+Date.now(), title, text, from, ts:Date.now()};
}
export async function deleteFubakoNote(id){
  await Store.set('journal:fubako',(await getFubako()).filter(x=>x.id!==id));
}

/* ============ うつろいの読み解き ============
   保存キー：journal:insight:{week|month}:{今日}[:a:{角度id}] ／ journal:insight:custom:{開始}:{終了}[:a:{角度id}]。
   period は 'week'|'month'|'custom'、angleId は 'base' か角度の id、range は custom のときの {from,to}（無ければ null を返す）。 */
export function insightKey(period, angleId, range){
  // 角度ごとに読み解きを別キャッシュにする（きほんは従来キーのまま＝後方互換）
  const a=angleId==='base'?'':`:a:${angleId}`;
  if(period==='custom'){
    const r=range;
    return r?`journal:insight:custom:${r.from}:${r.to}${a}`:null;
  }
  return `journal:insight:${period}:${todayKey}${a}`;
}
export async function getInsight(k){ return k?await Store.get(k):null; }
export async function saveInsight(k, text){ if(k) await Store.set(k, {text, at:Date.now()}); }
// 保存キーを読み解く（読むだけ）：{period, date}（week / month）か {period:'custom', from, to}。角度は angleId（きほんは 'base'）。形が違えば null。
export function parseInsightKey(k){
  let m=String(k).match(/^journal:insight:(week|month):(\d{4}-\d{2}-\d{2})(?::a:(.+))?$/);
  if(m) return {period:m[1], date:m[2], angleId:m[3]||'base'};
  m=String(k).match(/^journal:insight:custom:(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})(?::a:(.+))?$/);
  if(m) return {period:'custom', from:m[1], to:m[2], angleId:m[3]||'base'};
  return null;
}
/* これまでの読み解きの一覧（読むだけ。何も書かない・消さない）。
   [{key, text, at, period, date | from,to, angleId, day}]。day は読み解いた日：week / month はキーの日付、
   custom は保存時刻 at の日（at が無い・おかしいときは ''）。新しい順。 */
export async function listInsights(){
  const keys=(await Store.listAll()).filter(k=>k.startsWith('journal:insight:'));
  const vals=await Promise.all(keys.map(k=>Store.get(k)));
  const out=[];
  keys.forEach((k,i)=>{
    const v=vals[i], p=parseInsightKey(k);
    if(!p||!v||typeof v.text!=='string') return;
    const at=(typeof v.at==='number'&&isFinite(v.at))?v.at:0;
    const day=p.period==='custom' ? (at>1e11?fmtKey(new Date(at)):'') : p.date;
    out.push({key:k, text:v.text, at, day, ...p});
  });
  return out.sort((a,b)=>(a.day<b.day?1:a.day>b.day?-1:0)||(b.at-a.at)||(a.key<b.key?1:-1));
}

/* ============ 月の絵日記・下絵 ============
   保存は journal:enikki:YYYY-MM = {img, ts} ／ journal:shitae:YYYY-MM = {img?, wish?, ts}（月1枚）。 */
export async function getEnikki(ym){ return Store.get('journal:enikki:'+ym); }
export async function getShitae(ym){ return Store.get('journal:shitae:'+ym); }
export async function deleteEnikki(ym){ await Store.del('journal:enikki:'+ym); }
export async function deleteShitae(ym){ await Store.del('journal:shitae:'+ym); }
// 下絵の願いを控える（画像はまだ無くてもよい）。同じ願いなら何もしない。
export async function keepShitaeWish(ym, wish){
  const prev=await Store.get('journal:shitae:'+ym);
  if(wish&&(!prev||prev.wish!==wish)) await Store.set('journal:shitae:'+ym, {...(prev||{}), wish, ts:(prev&&prev.ts)||Date.now()});
}
// 取り込み画像の圧縮：長辺1600pxに縮小 → 品質→大きさの順で下げ、
// Firestoreの1ドキュメント1MB上限に収まるサイズ（約700KB）まで落とす
export async function compressEnikkiImage(file){
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=url; });
    const draw=(sc)=>{
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(img.width*sc));
      c.height=Math.max(1,Math.round(img.height*sc));
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      return c;
    };
    let scale=Math.min(1, 1600/Math.max(img.width,img.height));
    let q=0.85;
    let canvas=draw(scale);
    let data=canvas.toDataURL('image/jpeg',q);
    while(data.length>700000 && q>0.55){ q-=0.1; data=canvas.toDataURL('image/jpeg',q); }
    while(data.length>700000 && canvas.width>500){ scale*=0.8; canvas=draw(scale); data=canvas.toDataURL('image/jpeg',Math.max(q,0.6)); }
    return data;
  } finally { URL.revokeObjectURL(url); }
}
// 圧縮済みの画像（data URL）を月の頁として貼る。kind は 'enikki' か 'shitae'。
// 下絵の願いは、wishInput（入力欄の値）→ 既存の願い → '' の順で決める。
export async function saveEnikkiImage(ym, kind, img, wishInput){
  if(kind==='shitae'){
    const prev=await Store.get('journal:shitae:'+ym);
    const wish=(wishInput)||(prev&&prev.wish)||'';
    await Store.set('journal:shitae:'+ym, {img, wish, ts:Date.now()});
  } else {
    await Store.set('journal:enikki:'+ym, {img, ts:Date.now()});
  }
}

/* ============ 取り消し（もとに戻す）のための控えと書き戻し ============
   消す前に snapshot…() で「値そのもの」と並びの位置を控え、restore…() で同じ値を同じ位置へ書き戻す。
   id・ts などは作り直さない（消す前と同じ値に戻る）。書き戻しも Store.set を通るので、同期にも流れる。
   書き戻せなかったとき（同じ id・同じ宛先日のものが既にある、親の呟きが無い）は false。 */
const cloneValue=v=>JSON.parse(JSON.stringify(v));
export async function countDays(){ return (await Store.listDays()).length; }
export async function snapshotMurmur(ds, id){
  const d=await getDay(ds);
  const i=(d.murmurs||[]).findIndex(x=>x.id===id);
  return i<0?null:{index:i, item:cloneValue(d.murmurs[i])};
}
export async function restoreMurmur(ds, snap){
  if(!snap) return false;
  const d=await getDay(ds);
  if(!Array.isArray(d.murmurs)) d.murmurs=[];
  if(d.murmurs.some(x=>x.id===snap.item.id)) return false;
  d.murmurs.splice(Math.min(snap.index, d.murmurs.length), 0, cloneValue(snap.item));
  await setDay(ds,d);
  return true;
}
export async function snapshotEcho(ds, mid, eid){
  const d=await getDay(ds);
  const it=(d.murmurs||[]).find(x=>x.id===mid); if(!it) return null;
  const i=(it.echoes||[]).findIndex(x=>x.id===eid);
  return i<0?null:{index:i, item:cloneValue(it.echoes[i])};
}
export async function restoreEcho(ds, mid, snap){
  if(!snap) return false;
  const d=await getDay(ds);
  const it=(d.murmurs||[]).find(x=>x.id===mid); if(!it) return false;
  if(!Array.isArray(it.echoes)) it.echoes=[];
  if(it.echoes.some(x=>x.id===snap.item.id)) return false;
  it.echoes.splice(Math.min(snap.index, it.echoes.length), 0, cloneValue(snap.item));
  await setDay(ds,d);
  return true;
}
export function snapshotLetter(to){
  const i=LETTERS.findIndex(x=>x.to===to);
  return i<0?null:{index:i, item:cloneValue(LETTERS[i])};
}
export async function restoreLetter(snap){
  if(!snap||LETTERS.some(x=>x.to===snap.item.to)) return false;
  LETTERS.splice(Math.min(snap.index, LETTERS.length), 0, cloneValue(snap.item));
  await saveLetters();
  return true;
}
export async function snapshotFubakoNote(id){
  const arr=await getFubako();
  const i=arr.findIndex(x=>x.id===id);
  return i<0?null:{index:i, item:cloneValue(arr[i])};
}
export async function restoreFubakoNote(snap){
  if(!snap) return false;
  const arr=await getFubako();
  if(arr.some(x=>x.id===snap.item.id)) return false;
  arr.splice(Math.min(snap.index, arr.length), 0, cloneValue(snap.item));
  await Store.set('journal:fubako',arr);
  return true;
}
// 読み解き：送り直して入れ替える前の値（{text, at}）を、同じキーへそのまま書き戻す
export async function restoreInsight(k, value){
  if(!k||!value||typeof value.text!=='string') return false;
  await Store.set(k, cloneValue(value));
  return true;
}
// 月の絵日記（kind='enikki'）・下絵（kind='shitae'）。値を丸ごと控えて、丸ごと戻す。
export async function snapshotMonthImage(kind, ym){
  const v=await Store.get('journal:'+kind+':'+ym);
  return v?cloneValue(v):null;
}
export async function restoreMonthImage(kind, ym, value){
  if(!value) return false;
  await Store.set('journal:'+kind+':'+ym, cloneValue(value));
  return true;
}
export function snapshotAngle(id){
  const i=(settings.anglePrompts||[]).findIndex(x=>x.id===id);
  return i<0?null:{index:i, item:cloneValue(settings.anglePrompts[i])};
}
export async function restoreAngle(snap){
  if(!snap) return false;
  if(!Array.isArray(settings.anglePrompts)) settings.anglePrompts=[];
  if(settings.anglePrompts.some(x=>x.id===snap.item.id)) return false;
  settings.anglePrompts.splice(Math.min(snap.index, settings.anglePrompts.length), 0, cloneValue(snap.item));
  await saveSettings();
  return true;
}
// 「プロンプトを既定に戻す」の前の値（お願い文 6 つと角度の一覧）
const PROMPT_FIELDS=['promptDraft','promptWeek','promptMonth','promptCustom','promptEnikki','promptShitae','anglePrompts','angleSeeded'];
export function snapshotPrompts(){
  const o={}; for(const k of PROMPT_FIELDS){ if(k in settings) o[k]=cloneValue(settings[k]); }
  return o;
}
export async function restorePrompts(snap){
  if(!snap) return false;
  for(const k of PROMPT_FIELDS){ if(k in snap) settings[k]=cloneValue(snap[k]); }
  await saveSettings();
  return true;
}
