/* データ互換の突き合わせ（開発時のみ）。
   使い方: node tools/compat.js <旧版のdump.json> <新版のdump.json> [--expected=<ops-expected-diff.md> --section=<見出し>]
   同じ種データを入れて起動した後の IndexedDB 全内容が、旧版と新版で
   完全に一致することを確かめる（キーの過不足・値の差を列挙）。
   --expected を付けると、その Markdown の「## <見出し>」の下のコードブロックに書かれた差（1 行 1 件、この道具の出力と同じ書式）を
   「意図した差」として扱う。書かれていない差が出たら失敗。書いてあるのに出なかった差があっても失敗（台帳を古いまま残さない）。 */
const fs=require('fs');
const args=process.argv.slice(2);
const [a, b]=args.filter(x=>!x.startsWith('--'));
const optOf=k=>{ const x=args.find(x=>x.startsWith('--'+k+'=')); return x?x.slice(k.length+3):null; };
function expectedLines(file, section){
  const lines=fs.readFileSync(file,'utf8').split('\n');
  const out=[]; let inSec=false, inCode=false;
  for(const l of lines){
    if(!inCode&&/^##\s+/.test(l)){ inSec=l.replace(/^##\s+/,'').trim()===section; continue; }
    if(/^```/.test(l)){ inCode=!inCode; continue; }
    if(inSec&&inCode&&l.trim()) out.push(l.trimEnd());
  }
  return out;
}
const A=JSON.parse(fs.readFileSync(a,'utf8')), B=JSON.parse(fs.readFileSync(b,'utf8'));
const stable=x=>{ if(Array.isArray(x)) return '['+x.map(stable).join(',')+']'; if(x&&typeof x==='object') return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}'; return JSON.stringify(x); };
const diffs=[];
function walk(p, x, y){
  if(stable(x)===stable(y)) return;
  if(x&&y&&typeof x==='object'&&typeof y==='object'&&Array.isArray(x)===Array.isArray(y)){
    const keys=new Set([...Object.keys(x),...Object.keys(y)]);
    for(const k of keys){
      if(!(k in x)) diffs.push(`+ ${p}.${k} = ${stable(y[k]).slice(0,120)}`);
      else if(!(k in y)) diffs.push(`- ${p}.${k} (was ${stable(x[k]).slice(0,120)})`);
      else walk(p+'.'+k, x[k], y[k]);
    }
  } else diffs.push(`~ ${p}: ${stable(x).slice(0,100)} -> ${stable(y).slice(0,100)}`);
}
walk('', A, B);
const expFile=optOf('expected'), section=optOf('section');
if(expFile){
  const exp=expectedLines(expFile, section);
  const unexpected=diffs.filter(d=>!exp.includes(d)), missing=exp.filter(e=>!diffs.includes(e));
  if(unexpected.length||missing.length){
    if(unexpected.length) console.log('DIFF（台帳に無い差 '+unexpected.length+'）\n'+unexpected.join('\n'));
    if(missing.length) console.log('STALE（台帳にあるのに出なかった差 '+missing.length+'）\n'+missing.join('\n'));
    process.exit(1);
  }
  console.log('OK: '+Object.keys(A).length+' keys identical'+(exp.length?'（意図した差 '+exp.length+' 件を除く：'+expFile.replace(/^.*[\\/]/,'')+' の「'+section+'」）':''));
  process.exit(0);
}
if(diffs.length){ console.log('DIFF ('+diffs.length+')\n'+diffs.join('\n')); process.exit(1); }
console.log('OK: '+Object.keys(A).length+' keys identical');
