/* スクリーンショットのピクセル比較（開発時のみ）。
   使い方: node tools/shots-diff.js <dirA> <dirB>
   同じ名前の PNG を1枚ずつ復号して画素を比べる。1画素でも違う・寸法が違う・片方に無い、があれば
   列挙して終了コード 1。全部同じなら "OK: N images identical"。 */
const fs=require('fs'), path=require('path'), zlib=require('zlib');
const [,, dirA, dirB]=process.argv;
if(!dirA||!dirB){ console.error('usage: node tools/shots-diff.js <dirA> <dirB>'); process.exit(2); }

// 最小限の PNG 復号（8bit・RGB/RGBA/グレー・インターレース無し。Playwright の出力はこれに収まる）
function decodePng(buf){
  if(buf.readUInt32BE(0)!==0x89504e47) throw new Error('not a PNG');
  let p=8, w=0, h=0, depth=0, ctype=0, interlace=0; const idat=[];
  while(p<buf.length){
    const len=buf.readUInt32BE(p), type=buf.toString('ascii',p+4,p+8), data=buf.subarray(p+8,p+8+len);
    if(type==='IHDR'){ w=data.readUInt32BE(0); h=data.readUInt32BE(4); depth=data[8]; ctype=data[9]; interlace=data[12]; }
    else if(type==='IDAT') idat.push(data);
    else if(type==='IEND') break;
    p+=12+len;
  }
  if(depth!==8||interlace!==0) throw new Error('unsupported PNG (depth '+depth+', interlace '+interlace+')');
  const ch={0:1,2:3,4:2,6:4}[ctype]; if(!ch) throw new Error('unsupported color type '+ctype);
  const raw=zlib.inflateSync(Buffer.concat(idat)), stride=w*ch, out=Buffer.alloc(h*stride);
  let prev=Buffer.alloc(stride);
  for(let y=0;y<h;y++){
    const f=raw[y*(stride+1)], line=raw.subarray(y*(stride+1)+1,(y+1)*(stride+1)), cur=out.subarray(y*stride,(y+1)*stride);
    for(let x=0;x<stride;x++){
      const a=x>=ch?cur[x-ch]:0, b=prev[x], c=x>=ch?prev[x-ch]:0;
      let v=line[x];
      if(f===1) v+=a; else if(f===2) v+=b; else if(f===3) v+=(a+b)>>1;
      else if(f===4){ const pa=Math.abs(b-c), pb=Math.abs(a-c), pc=Math.abs(a+b-2*c); v+=(pa<=pb&&pa<=pc)?a:(pb<=pc?b:c); }
      cur[x]=v&255;
    }
    prev=cur;
  }
  return {w,h,ch,data:out};
}
function compare(fa, fb){
  const ba=fs.readFileSync(fa), bb=fs.readFileSync(fb);
  if(ba.equals(bb)) return null;   // ファイルごと同じ
  const A=decodePng(ba), B=decodePng(bb);
  if(A.w!==B.w||A.h!==B.h) return `寸法が違う ${A.w}x${A.h} / ${B.w}x${B.h}`;
  if(A.ch!==B.ch) return `色の形式が違う`;
  let n=0, minX=A.w, minY=A.h, maxX=-1, maxY=-1;
  for(let y=0;y<A.h;y++) for(let x=0;x<A.w;x++){
    const i=(y*A.w+x)*A.ch; let same=true;
    for(let c=0;c<A.ch;c++) if(A.data[i+c]!==B.data[i+c]){ same=false; break; }
    if(!same){ n++; if(x<minX) minX=x; if(x>maxX) maxX=x; if(y<minY) minY=y; if(y>maxY) maxY=y; }
  }
  return n ? `${n} 画素が違う（範囲 x:${minX}–${maxX} y:${minY}–${maxY} / ${A.w}x${A.h}）` : null;
}
const names=d=>fs.readdirSync(d).filter(f=>f.endsWith('.png')).sort();
const a=names(dirA), b=new Set(names(dirB));
const problems=[]; let same=0;
for(const f of a){
  if(!b.has(f)){ problems.push(f+': '+dirB+' に無い'); continue; }
  b.delete(f);
  const r=compare(path.join(dirA,f), path.join(dirB,f));
  if(r) problems.push(f+': '+r); else same++;
}
for(const f of b) problems.push(f+': '+dirA+' に無い');
if(problems.length){ console.log('DIFF ('+problems.length+')\n'+problems.join('\n')); console.log('同じ: '+same+' 枚'); process.exit(1); }
console.log('OK: '+same+' images identical');
