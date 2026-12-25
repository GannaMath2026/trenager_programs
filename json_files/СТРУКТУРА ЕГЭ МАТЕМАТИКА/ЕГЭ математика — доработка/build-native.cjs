const fs=require('node:fs');
const path=require('node:path');
const reg=require('./functions/registry.json');
const {createHash}=require('node:crypto');
const originals=path.join(__dirname,'Исходные тренажёры');
const part2Originals=path.join(__dirname,'..','ДЛЯ БАЗЫ');
const part2Bridge=path.join(__dirname,'dist','native-part2.source.js');
const dist=path.join(__dirname,'dist');
const dest=path.join(dist,'native');
const asset=name=>name+'?v='+createHash('sha256').update(fs.readFileSync(path.join(dist,name))).digest('hex').slice(0,12);
const sharedMathJax=fs.readFileSync(path.join(dist,'mathjax.js'),'utf8').replace(/\r\n/g,'\n').trim();
function writeNative(name,html){
  const source='../mathjax.js';
  const shared=html.replace(/(<script\b[^>]*)(>)([\s\S]*?)<\/script>/gi,(match,tag,end,body)=>
    body.replace(/\r\n/g,'\n').trim()===sharedMathJax?tag+' src="'+source+'"></script>':match)
    .replace(/\bsrc=(["'])(?:\.\/)?mathjax-tex-svg-3\.2\.2\.js\1/g,'src="'+source+'"');
  fs.writeFileSync(path.join(dest,name),shared);
}
const focusAsset=asset('native-focus.css');
const bridgeAsset=asset('native-bridge.js');
const transientStorage=`if(window.__egePart2||new URLSearchParams(location.search).get("ephemeral")==="1"){
  const values=new Map();
  const storage={
    get length(){return values.size;},key:index=>[...values.keys()][index]??null,
    getItem:key=>values.get(String(key))??null,setItem:(key,value)=>values.set(String(key),String(value)),
    removeItem:key=>values.delete(String(key)),clear:()=>values.clear()
  };
  Object.defineProperty(window,"localStorage",{value:storage});
  Object.defineProperty(window,"sessionStorage",{value:storage});
}`;
function jsonElement(html,id,project){
  const pattern=new RegExp('(<script\\b[^>]*\\bid=["\']'+id+'["\'][^>]*>)([\\s\\S]*?)(<\\/script>)','i');
  return html.replace(pattern,(_whole,open,body,close)=>open+JSON.stringify(project(JSON.parse(body))).replace(/</g,'\\u003c')+close);
}
function clearPortableData(html){
  html=jsonElement(html,'embedded-data',data=>{
    for(const key of ['students','classroom','settings','progress','profiles'])delete data[key];
    return data;
  });
  html=jsonElement(html,'seed-state',()=>({}));
  html=jsonElement(html,'seed-progress',()=>({}));
  html=jsonElement(html,'proof-seed',data=>{delete data.progress;delete data.profiles;return data;});
  html=jsonElement(html,'DB',data=>{
    delete data.progress;delete data.students;delete data.profiles;
    for(const task of data.tasks||[])delete task.hw;
    return data;
  });
  return html.replace(/^const FIREBASE_CONFIG\s*=\s*\{[\s\S]*?^\};/m,'const FIREBASE_CONFIG={};');
}
function part2Source(html,num){
  html=clearPortableData(html).replace(/(<script\b[^>]*type="text\/plain"[^>]*>)([\s\S]*?)(<\/script>)/gi,
    (whole,open,body,close)=>{
      if(!body.trim().startsWith('"'))return whole;
      try{
        const inner=JSON.parse(body);
        if(typeof inner!=='string'||!/<html|<!doctype/i.test(inner))return whole;
        return open+JSON.stringify(clearPortableData(inner)).replace(/</g,'\\u003c')+close;
      }catch{return whole;}
    });
  if(num===13){
    html=html.replace(/^const SNAP\s*=\s*(\{[^\r\n]*\}|null);/m,'const SNAP=null;');
    if(/^const SNAP\s*=\s*\{/m.test(html))throw new Error('В исходнике № 13 остался блок личного прогресса.');
    html=require('./functions/build-equations13.cjs')(html);
  }
  if(num===18){
    const replace=(before,after)=>{
      if(!html.includes(before))throw new Error('В источнике № 18 не найдено: '+before.slice(0,70));
      html=html.replace(before,()=>after);
    };
    replace("  if(key==='Escape'){\n    if($('mdl'))",[
      "  if(key==='Escape'){",
      "    if(document.body.classList.contains('drawing')){",
      "      event.preventDefault();Ink.toggle(false);return true;",
      "    }",
      "    if(parent!==window&&cur&&!$('mdl')){",
      "      event.preventDefault();",
      "      if($('app').dataset.parameterSolution==='true')renderCabinetParameter(cur,part,false);",
      "      return true;",
      "    }",
      "    if($('mdl'))",
    ].join('\n'));
    const hidden="    for(const node of [...header.querySelectorAll('.task-tags,.source-details,.need,.note,.links')])more.append(node);";
    const visible=[
      "    const links=header.querySelector('.links'), graph=document.getElementById('taskGraph');",
      "    if(links||graph){",
      "      const materials=document.createElement('div');",
      "      materials.className='cabinet-task-materials';",
      "      materials.setAttribute('aria-label','График и материалы задачи');",
      "      if(graph)materials.append(graph);",
      "      if(links)materials.append(links);",
      "      const condition=header.querySelector('.cond');",
      "      if(condition)condition.after(materials);else header.append(materials);",
      "    }",
      "    for(const node of [...header.querySelectorAll('.task-tags,.source-details,.need,.note')])more.append(node);",
    ].join('\n');
    replace(hidden,visible);
    html=html.replace(/<\/head>/i,tag=>'<style>'
      +'.cabinet-task-materials,.cabinet-status-switches{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:9px 0}'
      +'.cabinet-task-materials .links{margin:0}.cabinet-status-pair{display:flex;gap:4px;padding:3px;border:1px solid var(--br);border-radius:11px}'
      +'.cabinet-status-pair button[aria-pressed="true"]{outline:2px solid var(--ac);outline-offset:-2px;font-weight:800}'
      +'.cabinet-status-pair button[data-cabinet-filter="home"][data-choice="yes"][aria-pressed="true"]{background:#c5162b;color:white;outline:none}'
      +'</style>'+tag);
    replace("const primaryFacets = ['source','typ','lv','st'];",[
      "const primaryFacets = ['source','typ','lv'];",
      "const cabinetFilterPairs=[['home','yes','ДЗ','no','Не ДЗ'],['fav','yes','Избранное','no','Не избранное'],['st','done','Решено','new','Не решено']];",
      "const matchesCabinetFilter=(choice,marked)=>!choice||(choice!=='no')===Boolean(marked);",
      "const cabinetHomework=(t,x)=>window.__egeCabinetFlags?.[t.id]?.hw??Boolean(x.hw);",
      "const cabinetFavorite=(t,x)=>Boolean(x.fav??window.__egeCabinetFlags?.[t.id]?.fav);",
      "const cabinetSolved=(t,x)=>Boolean(x.done||window.__egeCabinetFlags?.[t.id]?.done);",
      "function cabinetStatusSwitches(){",
      "  return '<div class=\"cabinet-status-switches\">'+cabinetFilterPairs.map(([key,yes,w,no,v])=>'<div class=\"cabinet-status-pair\" role=\"group\" aria-label=\"'+w+' / '+v+'\">'",
      "    +[[yes,w],[no,v]].map(([choice,label])=>'<button class=\"btn\" data-cabinet-filter=\"'+key+'\" data-choice=\"'+choice+'\" aria-pressed=\"'+(fl[key]===choice)+'\">'+label+'</button>').join('')+'</div>').join('')+'</div>';",
      "}",
    ].join('\n'));
    html=html.replace(/,\s*\['Отметки',\['home'\]\]/,"");
    replace("  if((fl.hw||fl.home==='yes')&&!x.hw||fl.home==='no'&&x.hw||fl.fav&&!x.fav||fl.hard&&!x.hard) return false;",
      "  if(!matchesCabinetFilter(fl.home||(fl.hw?'yes':''),cabinetHomework(t,x))||!matchesCabinetFilter(fl.fav,cabinetFavorite(t,x))||fl.hard&&!x.hard)return false;");
    replace("fl.st==='done'&&x.done||fl.st==='new'&&!x.done||fl.st==='go'&&!x.done&&begun;",
      "fl.st==='done'&&cabinetSolved(t,x)||fl.st==='new'&&!cabinetSolved(t,x)||fl.st==='go'&&!cabinetSolved(t,x)&&begun;");
    replace("    +'<button class=\"btn\" id=\"fFav\" aria-pressed=\"'+!!fl.fav+'\">★ Избранное</button>'",
      "    +''");
    replace("    +'<button class=\"btn\" id=\"moreFilters\" aria-controls=\"extraFilters\" aria-expanded=\"false\">Все фильтры</button></div>'",
      "    +'<button class=\"btn\" id=\"moreFilters\" aria-controls=\"extraFilters\" aria-expanded=\"false\">Все фильтры</button></div>'+cabinetStatusSwitches()");
    replace("    if(fl.fav)values.push(['fav','Отметка','Избранное']);",
      "    if(fl.fav)values.push(['fav','Отметка',fl.fav==='no'?'Не избранное':'Избранное']);");
    replace("  const refresh=()=>{saveF();chips();catalogRows();};",[
      "  const statusButtons=$('app').querySelectorAll('[data-cabinet-filter]');",
      "  const refresh=()=>{",
      "    for(const button of statusButtons)button.setAttribute('aria-pressed',String(fl[button.dataset.cabinetFilter]===button.dataset.choice));",
      "    saveF();chips();catalogRows();",
      "  };",
      "  for(const button of statusButtons)button.onclick=()=>{",
      "    const {cabinetFilter:key,choice}=button.dataset;",
      "    fl[key]=fl[key]===choice?'':choice;",
      "    if(key==='home')fl.hw=0;",
      "    refresh();",
      "  };",
    ].join('\n'));
    replace("    if(key==='fav'||key==='hard')$(key==='fav'?'fFav':'fHard').setAttribute('aria-pressed','false');",
      "    if(key==='hard')$('fHard').setAttribute('aria-pressed','false');");
    replace("  for(const [key,id] of [['fav','fFav'],['hard','fHard']])$(id).onclick=()=>{fl[key]=fl[key]?0:1;$(id).setAttribute('aria-pressed',!!fl[key]);refresh();};",
      "  $('fHard').onclick=()=>{fl.hard=fl.hard?0:1;$('fHard').setAttribute('aria-pressed',!!fl.hard);refresh();};");
    replace("    if(!fav&&!hw&&!solved)return;",
      "    if(!fav&&!hw&&!solved)return;\n    if(hw&&window.__egeCabinetFlags&&window.EGEPart2?.homeworkClick(hw))return;");
    replace("aria-pressed=\"'+!!x.hw+'\">🏠 ДЗ</button>'",
      "aria-pressed=\"'+cabinetHomework(t,x)+'\">🏠 ДЗ</button>'");
  }
  if(num===15||num===18){
    const opening=/^function openT\(id,[^)]*\)\s*\{/m;
    const source=num===15?'T':'PROBS.filter(t=>!unavailable(t.id))';
    if(!opening.test(html))throw new Error('В источнике № '+num+' не найден переход к задаче.');
    html=html.replace(opening,marker=>[
      'window.__egePart2Child={tasks:()=>'+source+',current:()=>cur?.id,',
      num===15?"applyFlags:(flags,apply)=>{if(!ME)return;apply(flags,g,FLAGS);if(document.querySelector(\".task-head\"))view();else if(document.querySelector(\"#taskList\"))rows();},":'',
      num===18?'statement:t=>taskStatement(t),refreshFlags:()=>{if($("rows"))catalogRows();},':'',
      'open:(id,name,flags,apply)=>{if(!ME){const input=document.getElementById("nm");if(input){input.value=name;newUser();}}'+(num===15?'apply(flags,g,FLAGS);':'')+'openT(id'+(num===18?',{noRegionPopup:true}':'')+');}};',
      marker,
    ].join('\n'));
  }
  if(num===19){
    html=html.replace(/<\/head>/i,tag=>'<style>html.cabinet-native-19 main{overscroll-behavior-y:auto}</style>'+tag);
    const marker='function go(n){';
    if(!html.includes(marker))throw new Error('В источнике № 19 не найден переход к задаче.');
    html=html.replace(marker,()=>[
      'window.__egeNumberTheory={problems:()=>content.problems,current:()=>S.cur,',
      'topic:p=>content.tags?.[p.tags?.[0]]||"Теория чисел",',
      "open:(id,name,flags)=>{if(!S.user)login(name);for(const [taskId,mark] of Object.entries(flags||{})){if(mark.done)S.prog.solved[taskId]=true;if(mark.fav)S.prog.fav[taskId]=true;else delete S.prog.fav[taskId];if(mark.hw)S.prog.hw[taskId]=true;else delete S.prog.hw[taskId];}go(id);render();}};",
      marker,
    ].join('\n'));
  }
  return html;
}
fs.mkdirSync(dest,{recursive:true});
const selected=new Set(process.argv.slice(2).map(Number));
for(const app of reg.filter(a=>a.file&&(!selected.size||selected.has(a.num)))){
  if(app.num===13){
    const reviewed=path.join(__dirname,'github-pages','native','13.html');
    if(fs.existsSync(reviewed)&&fs.readFileSync(reviewed,'utf8').includes('paper-aligned-cards')){
      writeNative('13.html',fs.readFileSync(reviewed,'utf8'));
      continue;
    }
  }
  if(app.num===18){
    const reviewed=path.join(__dirname,'github-pages','native','18.html');
    if(fs.existsSync(reviewed)&&fs.readFileSync(reviewed,'utf8').includes('function openReflectionProof(')){
      writeNative('18.html',fs.readFileSync(reviewed,'utf8'));
      continue;
    }
  }
  if(app.num===14){
    const reviewed=path.join(__dirname,'github-pages','native','14.html');
    if(fs.existsSync(reviewed)){
      const lesson=fs.readFileSync(reviewed,'utf8');
      if(lesson.includes('id="stereo-lesson-review"')){
        writeNative('14.html',lesson);
        if(lesson.includes('stereo-theory14.js')){
          const book=path.dirname(reviewed);
          for(const name of ['stereo-theory14.js','stereo-theory14-models.js','stereo-theory14.css','stereo-theory14-source.css','stereo-assets']){
            fs.cpSync(path.join(book,name),path.join(dest,name),{recursive:true});
          }
        }
        continue;
      }
    }
  }
  let html=fs.readFileSync(path.join(app.num>=13?part2Originals:originals,app.file),'utf8');
  if(app.num===8){
    let h=html;
    function swap(a,b){h=h.replace(a,()=>b)}
 const m=h.match(/const studySources8=(\["[A-Za-z0-9+=", /]*"\])/);
 if(m){
 let names=JSON.parse(m[1]).map((v,j)=>{let n='study8-'+j+'.html';writeNative(n,Buffer.from(v,'base64').toString('utf8'));return n});
 swap(m[0],'const studySources8='+JSON.stringify(names));
 swap("b.onclick=()=>{let old=wrap.querySelector('iframe')","b.onclick=async()=>{let old=wrap.querySelector('iframe')");
 swap('let src=new TextDecoder().decode(Uint8Array.from(atob(studySources8[i===15?1:0]),c=>c.charCodeAt(0)));',"wrap.append(f);let src;try{const response=await fetch(studySources8[i===15?1:0]);if(!response.ok)throw Error();src=await response.text()}catch{f.srcdoc='Не удалось загрузить сцену. Попробуйте ещё раз.';return}if(!f.isConnected)return;");
 swap('f.srcdoc=src;wrap.append(f)','f.srcdoc=src');
 }
    html=h;
    html=html.replace(/(id="mathLoader8" data-local=")[^"]+"/,'$1../mathjax.js"');
    const lecture=fs.readFileSync(path.join(__dirname,'Лекция_производная_с_озвучкой.html'),'utf8');
    html=html.replace(/const lectureBytes='[^']*';/,()=> "const lectureBytes='"+Buffer.from(lecture).toString('base64')+"';");
    writeNative('derivative-lecture.html',lecture.replace('https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.2/es5/tex-svg.js','../mathjax.js'));
  }
  if(app.num>=13)html=part2Source(html,app.num);
  const head='<script>window.__noLogin=true;window.__egePart2='+String(app.num>=13)+';window.__nativeScope="ege-part1-native-'+app.num+':"+(new URLSearchParams(location.search).get("profile")||"guest").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,80);'+transientStorage+'</script>';
  html=html.replace(/<head\b[^>]*>/i,tag=>tag+head);
  html=html.replace(/\b(const|let) KEY=([\x22\x27])[^\x22\x27]+\2;/,(_all,type)=>type+' KEY=window.__nativeScope;');
  if(app.num===1){
    html=html.replace(/'ege1_planimetry_v1'/g,'window.__nativeScope');
    const original="  const show=s=>{const edge=pathName(s);return (rules[edge]??rules[[...edge].reverse().join('')]??0)<=step;};";
    const visibility=[
      '  const aliases={А:"A",В:"B",С:"C",Е:"E",Н:"H",К:"K",М:"M",О:"O",Р:"P",Т:"T",Х:"X",У:"Y"};',
      '  const normalized=s=>[...s].map(ch=>aliases[ch]||ch).sort().join("");',
      '  const given=new Set((task.text.match(/(?<![\\p{L}\\p{N}])[A-ZАВСЕНКМОРТХУ]{2}(?![\\p{L}\\p{N}])/gu)||[]).map(normalized));',
      '  const stages=new Map(Object.entries(rules).map(([edge,stage])=>[normalized(edge),stage]));',
      '  const show=s=>{const edge=normalized(pathName(s));return (!task.taskScene&&given.has(edge))||!(stages.get(edge)>step);};',
    ].join('\n');
    if(!html.includes(original))throw new Error('В источнике № 1 не найдено правило показа вспомогательных отрезков.');
    html=html.replace(original,()=>visibility);
    html=html.replace('  if(fig.right)fig.right=fig.right.filter(s=>[...s].every(k=>visible.has(k)));',
      '  if(fig.right)fig.right=fig.right.filter(s=>[...s].every(k=>visible.has(k))&&show(s.slice(0,2))&&show(s.slice(1,3)));');
  }
  html=html.replace(/^(const EMBED\s*=\s*)(\{[^\r\n]*\}|null);/m,'$1null;');
  html=html.replace(/(<script\b[^>]*\bid=["']app-state["'][^>]*>)[\s\S]*?(<\/script>)/i,'$1{"list":[],"data":{}}$2');
  html=html.replace(/if\(state\.dataset\.copy\)KEY='ege5\.snapshot\.'\+state\.dataset\.copy;/,'');
  html=html.replace(/^(\s*const SOURCE_ROSTER\s*=\s*)\[[^\r\n]*\];/m,'$1[];');
  html=html.replace('if(!DB.list.length)setTimeout(stuModal,300)','if(!window.__noLogin&&!DB.list.length)setTimeout(stuModal,300)');
  html=html.replace(/(<script\b[^>]*\bid=["']embedded-state["'][^>]*>)[\s\S]*?(<\/script>)/i,'$1{}$2');
  html=html.replace(/const storageKey = "ege(?:7-calculations|6-equations)-v1:" \+ \(seed\?\.key \|\| "main"\);/,'const storageKey = window.__nativeScope;');
  const end=html.lastIndexOf('</body>');
  if(end<0) throw new Error('В исходнике нет конца страницы: '+app.file);
  const focus='<link rel="stylesheet" href="../'+focusAsset+'">';
  const bridge=focus+(app.num>=13
    ?'<script data-num="'+app.num+'">'+fs.readFileSync(part2Bridge,'utf8')+'</script>\n'
    :'<script src="../'+bridgeAsset+'" data-num="'+app.num+'"></script>\n');
  writeNative(app.num+'.html',html.slice(0,end)+bridge+html.slice(end));
}
