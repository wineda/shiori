/* 文字列の HTML エスケープと、かんたん Markdown（DOM に触れない）。 */
// 規則は js/ui/kit.js の esc と同じ（' も置換する。属性に入れても崩れない）
const ESC={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
export function escapeHtml(s){ return String(s).replace(/[&<>"']/g,c=>ESC[c]); }

/* ============ かんたんMarkdown表示 ============
   AIの回答はMarkdownで返ることが多いため、文箱・うつろいの表示で整える。
   外部ライブラリは使わない（オフライン方針）。escapeHtml 済みの文字列にだけ
   印を展開するので、貼り付けた内容がHTMLとして実行されることはない。
   対応：見出し(#〜####)・**強調**・*斜体*・`コード`・コードブロック・
   箇条書き(-,*,・)・番号(1.)・引用(>)・表(|)・罫線(---)・リンク
   見出しは読み上げにも見出しとして伝わるよう role="heading" を付ける。置かれる場所が h2 の下なので、
   本文の中でいちばん浅い見出し（AI はよく ## から書く）を 3 段目に当て、そこから相対で段を決める（段が飛ばない）。
   見た目（md-h1〜4）は # の数のまま。 */
export function mdInline(s){
  return s
    .replace(/`([^`]+)`/g,'<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>')
    .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g,'$1<i>$2</i>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
}
export function mdToHtml(src){
  const lines=escapeHtml(src||'').split('\n');
  // いちばん浅い見出しの # の数（コードブロックの中は数えない）
  let top=4, fence=false;
  for(const l of lines){ const t=l.trim(); if(/^```/.test(t)){ fence=!fence; continue; } const h=!fence&&t.match(/^(#{1,4})\s+/); if(h) top=Math.min(top, h[1].length); }
  let html='', list=null, inCode=false, code=[];
  const closeList=()=>{ if(list){ html+='</'+list+'>'; list=null; } };
  let i=0;
  while(i<lines.length){
    const raw=lines[i], t=raw.trim();
    if(/^```/.test(t)){
      closeList();
      if(inCode){ html+='<pre class="md-pre">'+code.join('\n')+'</pre>'; code=[]; inCode=false; }
      else inCode=true;
      i++; continue;
    }
    if(inCode){ code.push(raw); i++; continue; }
    if(/^\|.*\|$/.test(t)){
      closeList();
      const tbl=[];
      while(i<lines.length && /^\|.*\|$/.test(lines[i].trim())){ tbl.push(lines[i].trim()); i++; }
      const rows=tbl.map(r=>r.replace(/^\|/,'').replace(/\|$/,'').split('|').map(c=>c.trim()));
      const hasSep=rows.length>1 && rows[1].every(c=>/^:?-{2,}:?$/.test(c));
      let out='<div class="md-tw"><table class="md-table">';
      rows.forEach((r,ri)=>{
        if(hasSep&&ri===1) return;
        const tag=(hasSep&&ri===0)?'th':'td';
        out+='<tr>'+r.map(c=>'<'+tag+'>'+mdInline(c)+'</'+tag+'>').join('')+'</tr>';
      });
      html+=out+'</table></div>';
      continue;
    }
    let m;
    if(!t){ closeList(); }
    else if(/^(-{3,}|_{3,}|\*{3,})$/.test(t)){ closeList(); html+='<hr class="md-hr">'; }
    else if((m=t.match(/^(#{1,4})\s+(.*)/))){ closeList(); html+='<div class="md-h md-h'+m[1].length+'" role="heading" aria-level="'+(m[1].length-top+3)+'">'+mdInline(m[2])+'</div>'; }
    else if((m=t.match(/^&gt;\s?(.*)/))){ closeList(); html+='<blockquote class="md-q">'+mdInline(m[1])+'</blockquote>'; }
    else if((m=t.match(/^[-*・]\s+(.*)/))){ if(list!=='ul'){ closeList(); html+='<ul>'; list='ul'; } html+='<li>'+mdInline(m[1])+'</li>'; }
    else if((m=t.match(/^\d+[.)]\s+(.*)/))){ if(list!=='ol'){ closeList(); html+='<ol>'; list='ol'; } html+='<li>'+mdInline(m[1])+'</li>'; }
    else { closeList(); html+='<p class="md-p">'+mdInline(t)+'</p>'; }
    i++;
  }
  if(inCode) html+='<pre class="md-pre">'+code.join('\n')+'</pre>';
  closeList();
  return html;
}
// カードの冒頭プレビュー用：Markdownの印を落として素の文にする
export function mdStrip(text){
  return (text||'')
    .replace(/```[^`]*```/gs,' ')
    .replace(/^#{1,6}\s+/gm,'')
    .replace(/^\s*[-*・]\s+/gm,'・')
    .replace(/^\s*\d+[.)]\s+/gm,'')
    .replace(/^>\s?/gm,'')
    .replace(/^(-{3,}|_{3,}|\*{3,})$/gm,'')
    .replace(/\*\*([^*]+)\*\*/g,'$1')
    .replace(/`([^`]+)`/g,'$1')
    .replace(/\[([^\]]+)\]\(https?:[^)\s]+\)/g,'$1')
    .replace(/\|/g,' ')
    .replace(/\n{2,}/g,'\n').trim();
}

// 探す・抜き出すための平文：mdStrip に加えて、表の区切り行（|---|:---:|）も落とす。
// mdStrip そのものは変えない（題の決め方＝保存される値に関わるため）。
export function mdPlain(text){
  return mdStrip((text||'').replace(/^[ \t]*\|?[ \t]*:?-{2,}:?[ \t]*(\|[ \t]*:?-{2,}:?[ \t]*)*\|?[ \t]*$/gm, m=>m.includes('|')?'':m));
}
