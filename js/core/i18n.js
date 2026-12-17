/* ことば（表示言語）の切り替え。DOM にも Store にも触れない。

   ■ 考え方
     コードの中の文言は日本語のまま書き、t('…') で包む。日本語のときは t は渡された文をそのまま返す
     （＝日本語の表示は、この仕組みの有無で 1 文字も変わらない）。英語のときは、日本語の文を鍵にして
     js/i18n/en.js の辞書を引く。辞書に無い文は日本語のまま出る（まだ訳していない画面はそのまま動く）。
   ■ 使い方
     t('のこしました')
     t('{day}に呟きをのこしました', {day:dayLabel(ds)})    {名前} は vars で差し替える（日本語でも同じ）
     辞書の値は文字列か、vars を受け取る関数（単数・複数の出し分けなど）。
   ■ 言語の決め方
     端末の中だけの好み：localStorage の fumi:lang（'en' のときだけ英語。無ければ日本語）。同期・バックアップには流れない。
     切り替えは setLang(…) のあと再読み込み（js/ui/settings.js）。記録（journal:*）の形と中身は言語に依らない。
   ■ index.html に書いてある文言
     英語のときだけ、起動時に js/ui/shell.js の applyStaticLang() が同じ辞書で差し替える（日本語のときは触らない）。 */
import {EN} from '../i18n/en.js';

const LANG_KEY='fumi:lang';
function readLang(){ try{ return localStorage.getItem(LANG_KEY)==='en'?'en':'ja'; }catch(e){ return 'ja'; } }
export const lang=readLang();
export const isJa=lang==='ja';
export function setLang(v){
  try{ if(v==='en') localStorage.setItem(LANG_KEY,'en'); else localStorage.removeItem(LANG_KEY); }catch(e){}
}
const fill=(s, vars)=>vars?s.replace(/\{(\w+)\}/g, (m,k)=>(k in vars)?String(vars[k]):m):s;
export function t(s, vars){
  if(isJa) return fill(s, vars);
  const v=Object.prototype.hasOwnProperty.call(EN, s)?EN[s]:s;
  return typeof v==='function'?v(vars||{}):fill(v, vars);
}
// 辞書にあるか（index.html の文言の差し替え用。無い文には触らない）
export function has(s){ return !isJa&&Object.prototype.hasOwnProperty.call(EN, s); }
