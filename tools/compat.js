/* データ互換の突き合わせ（開発時のみ）。
   使い方: node tools/compat.js <旧版のdump.json> <新版のdump.json>
   同じ種データを入れて起動した後の IndexedDB 全内容が、旧版と新版で
   完全に一致することを確かめる（キーの過不足・値の差を列挙）。 */
const fs=require('fs');
const [,, a, b]=process.argv;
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
if(diffs.length){ console.log('DIFF ('+diffs.length+')\n'+diffs.join('\n')); process.exit(1); }
console.log('OK: '+Object.keys(A).length+' keys identical');
