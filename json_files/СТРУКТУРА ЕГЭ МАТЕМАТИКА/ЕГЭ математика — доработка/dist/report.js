(() => {
'use strict';
const encoder=new TextEncoder();
const pack=value=>encoder.encode(value);
const tone=line=>{
  if(!/^\d+\./.test(line))return '';
  if(/не решено|начато/.test(line))return 'pending';
  if(/помощи [1-9]|ошибок [2-9]|отмечено учеником/.test(line))return 'assisted';
  return 'good';
};
function pdf(reportLines) {
  const sheets=[];
  const canvas=document.createElement('canvas');
  canvas.width=1190;canvas.height=1684;
  const ctx=canvas.getContext('2d',{alpha:false});
  let y=0;
  function blank(){
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#172033';ctx.font='27px Arial, sans-serif';y=82;
  }
  function save(){
    const base=canvas.toDataURL('image/jpeg',.92).split(',')[1];
    sheets.push(Uint8Array.from(atob(base),ch=>ch.charCodeAt(0)));
  }
  function line(text,style){
    if(y>1596){save();blank();}
    const colors={good:['#edf8ef','#14502e'],assisted:['#fff3dc','#744009'],pending:['#fff0f2','#8f1730']};
    if(colors[style]){ctx.fillStyle=colors[style][0];ctx.fillRect(61,y-32,1069,42);}
    ctx.fillStyle=colors[style]?.[1]||'#172033';
    ctx.fillText(text,70,y);y+=43;
  }
  blank();
  for(const entry of reportLines){
    let measure='';const style=tone(entry);
    for(const word of String(entry).split(/\s+/)){
      if(ctx.measureText(measure+' '+word).width>1050&&measure){line(measure,style);measure='';}
      if(ctx.measureText(word).width>1050){
        for(const glyph of word){if(ctx.measureText(measure+glyph).width>1050){line(measure,style);measure='';}measure+=glyph;}
      }else measure+=(measure?' ':'')+word;
    }
    line(measure,style);
  }
  save();
  const parts=[],offsets=[0];let cursor=0;
  const add=chunk=>{if(typeof chunk==='string')chunk=pack(chunk);parts.push(chunk);cursor+=chunk.byteLength;};
  const object=(id,...chunks)=>{offsets[id]=cursor;add(id+' 0 obj\n');chunks.forEach(add);add('\nendobj\n');};
  add('%PDF-1.4\n');
  object(1,'<< /Type /Catalog /Pages 2 0 R >>');
  object(2,'<< /Type /Pages /Count '+sheets.length+' /Kids ['+sheets.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
  sheets.forEach((bytes,i)=>{
    const id=3+i*3;
    object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');
    object(id+1,'<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.byteLength+' >>\nstream\n',bytes,'\nendstream');
    const draw='q 595 0 0 842 0 0 cm /Im Do Q\n';
    object(id+2,'<< /Length '+pack(draw).byteLength+' >>\nstream\n',draw,'endstream');
  });
  const start=cursor;
  add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  for(const offset of offsets.slice(1))add(String(offset).padStart(10,'0')+' 00000 n \n');
  add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
  return new Blob(parts,{type:'application/pdf'});
}
window.CabinetReport={pdf,tone};
})();
