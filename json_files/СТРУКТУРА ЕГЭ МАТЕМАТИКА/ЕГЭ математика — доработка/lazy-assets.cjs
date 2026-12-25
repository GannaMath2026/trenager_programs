// Produce small browser banks from the complete sources. The server model stays unchanged.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const hash=data=>crypto.createHash('sha256').update(data).digest('hex').slice(0,16);
function write(file,data){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 if(!fs.existsSync(file)||!fs.readFileSync(file).equals(Buffer.from(data)))fs.writeFileSync(file,data);
}
function payload(folder,group,ext,data){
 const name=group+'-'+hash(data)+'.'+ext;
 write(path.join(folder,name),data);return name;
}
function images(folder,source,prefix){
 return source.replace(/data:image\/(png|webp|jpeg|gif);base64,([A-Za-z0-9+/=]{500,})/g,(_,ext,data)=>prefix+payload(folder,'pic',ext==='jpeg'?'jpg':ext,Buffer.from(data,'base64')));
}
function generate(root,oge=path.basename(root)==='oge'){
 const read=f=>fs.readFileSync(path.join(root,f),'utf8'),folder=path.join(root,'lazy');
 let model=read('platform-demo.js');
 const match=model.match(/^const banks = (.+);$/m);
 if(!match)throw Error('Missing bank data');
 const banks=JSON.parse(match[1]);
 const manifest={},revisions={};
 // A page of cards only needs drawings from its own trainer.
 function packFigures(num){
   const entries=new Map(),refs=[];
   return {
     add(row,field){
       const html=row[field],id='figure-'+hash(JSON.stringify(html))+'.json';
       if(!entries.has(id)){
         // Reuse identical SVG styles without changing the markup seen by the browser.
         const styles=[],indices=new Map();
         const svg=html.replace(/ style="[^"]*"/g,style=>{
           if(!indices.has(style)){indices.set(style,styles.length);styles.push(style)}
           return ' data-packed-style="'+indices.get(style)+'"';
         });
         entries.set(id,styles.length&& !html.includes(' data-packed-style=')&&svg.length+styles.join('').length<html.length?[svg,styles]:html);
       }
       refs.push([row,field,id]);
     },
     finish(){
       let batch={},size=0;
       const files=new Map();
       function flush(){
         if(!size)return;
         const file=payload(folder,'cards-'+num,'json',JSON.stringify(batch));
         for(const id of Object.keys(batch))files.set(id,file);
         batch={};size=0;
       }
       for(const [id,value] of entries){
         const bytes=Buffer.byteLength(JSON.stringify(value));
         if(size+bytes>125000||Object.keys(batch).length>=6)flush();
         batch[id]=value;size+=bytes;
       }
       flush();
       for(const [row,field,id] of refs)row[field]='<div data-figure-file="'+id+'" data-figure-pack="'+files.get(id)+'" style="min-height:80px"></div>';
     }
   };
 }

 if(oge){
  const info=JSON.parse(read('informatics-bank.js').trim().replace(/^window.OgeInformatics\s*=\s*/,'').replace(/;$/,''));
  Object.assign(banks,info.banks);
  write(path.join(folder,'subjects.js'),'window.OgeInformatics='+JSON.stringify({entries:info.entries,banks:Object.fromEntries(info.entries.map(e=>[e.num,true]))})+';');
  model=model.replace('Object.assign(banks,informatics.banks);','');
   // The OGE client loads the existing drawings.js on demand.
 }
 for(const [num,rows] of Object.entries(banks)){
  const pack=packFigures(num);
  for(const row of rows){
   if(row.restoreRevision)(revisions[num]??={})[row.id]=row.restoreRevision;
   for(const v of Object.values(row.variants)){
    if(!oge&&v.figure&&v.figure.length>500){
      pack.add(v,'figure');
    }
    if(oge&&v.figure)v.figure=images(folder,v.figure,'lazy/');
   }
  }
  pack.finish();
  manifest[num]=payload(folder,'bank-'+num,'json',JSON.stringify(rows));
 }
 model=model.replace(match[0],()=> 'const banks=Object.create(null),files='+JSON.stringify(manifest)+',revisions='+JSON.stringify(revisions)+';\n'+ensureBank.toString()+'\nconst pending=new Map();')
 .replace('const api={registry,','const api={ensureBank,registry,')
 .replace('task(num,tid)?.restoreRevision||0','task(num,tid)?.restoreRevision||revisions[num]?.[tid]||0')
 .replace('!bankState||visibleTask(num,i.taskId,bankState)',"!bankState||(banks[num]?visibleTask(num,i.taskId,bankState):!['archived','deleted'].includes(bankStatus(num,i.taskId,bankState[i.taskId])))");
 write(path.join(folder,'model.js'),model);
 if(!oge){
   const figuresPath=path.join(root,'figures');
   if(fs.existsSync(figuresPath))for(const file of fs.readdirSync(figuresPath).filter(name=>/^\d+\.json$/.test(name))){
     const figures=JSON.parse(fs.readFileSync(path.join(figuresPath,file),'utf8'));
     const pack=packFigures(parseInt(file,10));
     for(const variants of Object.values(figures))for(const [id,html] of Object.entries(variants)){
       pack.add(variants,id);
     }
     pack.finish();
     write(path.join(folder,'print-'+file),JSON.stringify(figures));
   }

   const f=path.join(root,'informatics/ege/1.html');
   if(fs.existsSync(f))write(f,images(path.dirname(f),fs.readFileSync(f,'utf8'),'./'));
   const native=path.join(root,'native'),file=path.join(native,'18.html');
   // Keep the textbook menu usable without downloading the embedded interactive textbook.
   const stereo=path.join(native,'14.html'),lesson=path.join(native,'stereo-theory14.js');
   if(fs.existsSync(stereo)&&fs.existsSync(lesson)){
    let h=fs.readFileSync(stereo,'utf8'),js=fs.readFileSync(lesson,'utf8');
    const original=h.match(/<script type="text\/plain" id="orig-v29">(.+)<\/script>/);
    if(original&&original[1].length>500000&&js.includes("const authored=JSON.parse($('orig-v29').textContent);")){
      const menu=JSON.parse(original[1]).match(/<aside[^>]+id="menu"[^]*?<\/aside>/)[0];
      const file=payload(native,'textbook','json',original[1]);
      const loader=[
       '<script type="text/plain" id="orig-v29">'+JSON.stringify(menu).replaceAll('<','\\u003c')+'</script>',
       '<script>let textbookRequest14;',
       'function loadTextbook14(){',
       ' return textbookRequest14??=fetch("'+file+'").then(async r=>{',
       '  if(!r.ok)throw Error("Не удалось загрузить учебник. Откройте раздел ещё раз.");',
       '  const html=await r.json();',
       '  document.getElementById("orig-v29").textContent=JSON.stringify(html).replaceAll("<","\\\\u003c");',
       '  return html;',
       ' }).catch(error=>{textbookRequest14=null;throw error});',
       '}</script>'
      ].join('\n');
      h=h.replace(original[0],()=>loader)
       .replace('function openOrig(id){','async function openOrig(id){if(id==="v29")await loadTextbook14();')
       .replace('function openGeometrySource(id,legacyId) {','async function openGeometrySource(id,legacyId) {if(id==="v29")await loadTextbook14();')
       .replace(/stereo-theory14\.js\?v=[^"]+/,'stereo-theory14.js?v=lazy-book-1');
      js=js.replace('const authored=JSON.parse','let authored=JSON.parse')
       .replace('function openSceneInBook(row,body){','async function openSceneInBook(row,body){')
       .replace('      const source=getSource(row);',[
          '      if(row.kind!=="coordinates"&&row.kind!=="source"&&typeof loadTextbook14==="function"){',
          '        authored=await loadTextbook14();',
          '        if(active!==row||!body.isConnected)return;',
          '      }',
          '      const source=getSource(row);'
       ].join('\n'));
      write(lesson,js);write(stereo,h)
    }
   }

   const plane=path.join(native,'17.html');
   if(fs.existsSync(plane)){
     const math=fs.readFileSync(path.join(root,'mathjax.js'));
     write(plane,fs.readFileSync(plane,'utf8').replace(/src="data:application\/javascript;base64,([A-Za-z0-9+/=]+)"/g,(tag,encoded)=>Buffer.from(encoded,'base64').equals(math)?'src="../mathjax.js"':tag));
   }
   if(fs.existsSync(file)){
    let h=fs.readFileSync(file,'utf8');
    if(h.includes('.srcdoc=demoContent[key]')){
      h=h.replace(/^const demoContent=(\{.*\});/m,(_,data)=>{
        const list=JSON.parse(data);
        for(const [key,value] of Object.entries(list))list[key]=payload(native,'demo','html',value);
        return 'const demoContent='+JSON.stringify(list)+';';
      }).replace('.srcdoc=demoContent[key]','.src=demoContent[key]');
    }
    write(file,h)
   }
 }
}
async function ensureBank(num){
 if(!Object.hasOwn(files,num)||banks[num])return;
 if(!pending.has(+num)){
   const load=fetch('lazy/'+files[num]).then(async response=>{
     if(!response.ok)throw Error('Не удалось загрузить задания № '+num+'. Попробуйте ещё раз.');
     const rows=await response.json();
     if(!Array.isArray(rows))throw Error('Неверный формат банка');
     banks[num]=rows;
   }).finally(()=>pending.delete(+num));
   pending.set(+num,load);
 }
 return pending.get(+num);
}
module.exports={generate};
if(require.main===module)for(const dir of ['dist','dist/oge','github-pages','github-pages/oge'])generate(path.join(__dirname,dir));



