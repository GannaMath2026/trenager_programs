(() => {
  'use strict';
  const num=Number(document.currentScript.dataset.num);
  const workProfile='Занятие';
  let session,previous,ready=false;
  let tools=[],toolSignature="";
  const geometry=num===14||num===17;
  const send=(type,data={})=>parent.postMessage({type,num,...data},location.origin);
  const taskId=entry=>String(entry.id);
  const keyOf=value=>typeof value==='object'?value?.id||value?.key||value?.label||'':value;
  const text=(...values)=>String(values.find(value=>['string','number'].includes(typeof value)&&String(value).trim())||'');
  const source=(...values)=>{
    const raw=values.flat(Infinity).map(keyOf).map(String).join(' ');
    const labels=[];
    if(/фипи|\bfipi\b/i.test(raw))labels.push('ФИПИ');
    if(/ященко|yashchenko/i.test(raw))labels.push('Ященко');
    if(/статград|statgrad/i.test(raw))labels.push('СтатГрад');
    return labels.join(' · ');
  };
  const escape=value=>String(value??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
  function geometryMeta(t){
    return {number:text(t.num,t.code,t.id),topic:text(TOPICS.find(row=>row.id===t.topic)?.name,t.topic),
      title:text(t.title,t.name,'Задача '+text(t.num,t.code,t.id)),condition:t.cond,
      source:source(t.source,t.src,t.sources,t.code),kind:/аналог/i.test(text(t.kind,t.title))?'a':'p'};
  }
  function rows(){
    switch(num){
      case 13:return SEED.tasks;
      case 14:
      case 17:return ALL_TASKS;
      case 15:return window.__egePart2Child.tasks();
      case 16:return DB.tasks.filter(t=>t.sectionName&&!t.theory);
      case 18:return window.__egePart2Child.tasks();
      case 19:return window.__egeNumberTheory.problems();
      default:return [];
    }
  }
  function meta(t,index){
    switch(num){
      case 13:return {number:text(t.sourcePage?t.code:'',index+1),title:text(t.title,'Задача '+(index+1)),
        topic:text(SEED.sections.find(row=>row.id===(t.section||t.sec))?.name,t.section,'Уравнения'),
        condition:escape(t.text).replace(/\r?\n/g,'<br>'),source:[source(t.source,t.sourceReferences),...new Set((t.exam||[]).map(e=>(e.match==='exact'?'Реальный ЕГЭ ':'Близкая копия ЕГЭ ')+e.year))].filter(Boolean).join(' · '),kind:/аналог/i.test(t.title)?'a':'p'};
      case 14:
      case 17:return geometryMeta(t);
      case 15:return {number:text(t.n,t.id),title:text(t.title,t.n,'Задача '+(index+1)),topic:[t.g,t.s].filter(Boolean).join(' · '),
        condition:t.t||t.text||t.taskText,source:source(t.source,t.src,t.sources,String(t.id).startsWith('fipi-')?'fipi':''),kind:/аналог/i.test(text(t.kind,t.title,t.n))?'a':'p'};
      case 16:return {number:text(index+1),title:text(t.title,'Задача '+(index+1)),topic:t.sectionName,
        condition:t.taskText,source:source(t.source,t.title,t.sourceReferences),kind:/аналог/i.test(text(t.title))?'a':'p'};
      case 18:return {number:text(t.code,t.id),title:text(t.title,'Параметр · '+text(t.code,t.id)),topic:text(t.secName,t.sec,'Параметры'),
        condition:window.__egePart2Child.statement(t),source:source(t.src,t.source,t.title),kind:/аналог/i.test(text(t.kind,t.title))?'a':'p'};
      case 19:return {number:text(t.n,t.id),title:'Задача '+text(t.n,t.id),topic:window.__egeNumberTheory.topic(t),
        condition:escape(t.stem)+(t.parts||[]).map(part=>'<p>'+escape(part.l)+') '+escape(part.q)+'</p>').join(''),
        source:source(t.sources,t.from),kind:/аналог/i.test(text(t.title,t.from))?'a':'p'};
      default:return {};
    }
  }
  function normalizeGeometryMath(html){
    return text(html).replace(/(?<!\\)\$\$([\s\S]+?)\$\$/g,(_match,value)=>'\\['+value+'\\]')
      .replace(/(?<!\\)\$([^$\r\n]+?)(?<!\\)\$/g,(_match,value)=>'\\('+value+'\\)');
  }
  function keepLineBreaks(root){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),lines=[];
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      if(node.data.trim()&&/\r\n?|\n|\u2028|\u2029/.test(node.data))lines.push(node);
    }
    for(const node of lines){
      const fragments=node.data.split(/\r\n?|\n|\u2028|\u2029/);
      node.replaceWith(...fragments.flatMap((line,index)=>index?[document.createElement('br'),line]:[line]));
    }
  }
  function finalFigure(entry){
    const count=num===14?stepsOf(entry).length:entry.steps.length;
    const raw=num===14?diagramSVG(entry,count,'done',true):diagramSVG(entry,count,'done');
    const stage=document.createElement('div');
    stage.className='diagramStage';
    stage.style.cssText='position:fixed;left:-10000px;top:0;width:600px;pointer-events:none';
    stage.innerHTML=raw;
    (document.querySelector('#diagram')||document.body).append(stage);
    try {
      const svg=stage.querySelector('svg');
      if(!svg)throw new Error('В задаче '+entry.id+' нет итогового чертежа.');
      svg.querySelectorAll('script,foreignObject,style,#ink,#freeInk').forEach(node=>node.remove());
      svg.setAttribute('aria-label','Итоговый чертёж к задаче '+text(entry.num,entry.id));
      const graphics='path,line,polyline,polygon,rect,circle,ellipse,text,tspan';
      const geometry=['stroke','stroke-width','stroke-dasharray','stroke-linecap','stroke-linejoin','fill','opacity','stroke-opacity','fill-opacity'];
      const typography=['font-family','font-size','font-weight','font-style','paint-order','text-anchor','dominant-baseline'];
      for(const node of svg.querySelectorAll(graphics)){
        const computed=getComputedStyle(node), fields=node.matches('text,tspan')?[...geometry,...typography]:geometry;
        const values=fields.map(key=>[key,computed.getPropertyValue(key)]).filter(([,value])=>value&&!/url\((?!["']?#)/i.test(value));
        for(const [key,value] of values)node.style.setProperty(key,value);
        node.style.removeProperty('animation');
      }
      const prefix='preview-'+num+'-'+taskId(entry).replace(/[^a-z0-9_-]/gi,'-')+'-';
      const ids=new Map();
      svg.querySelectorAll('[id]').forEach(node=>{ids.set(node.id,prefix+node.id);node.id=prefix+node.id;});
      for(const node of [svg,...svg.querySelectorAll('*')]){
        for(const attr of [...node.attributes]){
          const value=attr.value;
          if(/^on/i.test(attr.name)||(/^(?:href|xlink:href)$/i.test(attr.name)&&!value.startsWith('#'))){
            node.removeAttributeNode(attr);continue;
          }
          const local=value.replace(/url\((["']?)#([^"')]+)\1\)/g,(_whole,_quote,id)=>'url(#'+(ids.get(id)||id)+')');
          const next=/^(?:href|xlink:href)$/i.test(attr.name)&&ids.has(local.slice(1))?'#'+ids.get(local.slice(1)):local;
          if(next!==value)attr.value=next;
        }
      }
      return svg.outerHTML;
    } finally {stage.remove();}
  }
  function clean(html,breaks=false){
    const template=document.createElement('template');
    template.innerHTML=text(html);
    const permitted=new Set('A B BR DIV EM I LI OL P SPAN STRONG SUB SUP TABLE TBODY TD TH THEAD TR UL IMG'.split(' '));
    for(const node of [...template.content.querySelectorAll('*')]){
      if(/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|FORM)$/.test(node.tagName)){node.remove();continue;}
      if(!permitted.has(node.tagName)){node.replaceWith(...node.childNodes);continue;}
      for(const attr of [...node.attributes]){
        if(['colspan','rowspan','alt'].includes(attr.name))continue;
        if(attr.name==='src'&&/^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(attr.value))continue;
        node.removeAttribute(attr.name);
      }
      if(node.tagName==='IMG'&&!node.hasAttribute('src'))node.remove();
    }
    if(breaks)keepLineBreaks(template.content);
    return template.innerHTML.trim();
  }
  function catalog(){
    return rows().map((entry,index)=>{
      const m=meta(entry,index),id=taskId(entry),geometry=num===14||num===17;
      const question=clean(geometry?normalizeGeometryMath(m.condition):m.condition,num===16||num===19);
      const figure=geometry?finalFigure(entry):'';
      return {id,number:text(m.number,index+1),title:text(m.title,'Задача '+(index+1)),topic:text(m.topic,'Задачи'),
        group:text(m.topic,'Задачи'),kind:m.kind||'p',source:m.source||'',
        variants:{original:{question,figure,answer:null,hints:[],solution:'',vars:null,reviewMode:true}}};
    });
  }
  function setFlags(flags,lookup,homework){
    for(const [id,mark] of Object.entries(flags||{})){
      const row=lookup(id);
      row.done=Boolean(mark.done);
      row.fav=Boolean(mark.fav);
      if(homework){
        if(mark.hw)homework[id]=true;
        else delete homework[id];
      }else row.hw=Boolean(mark.hw);
    }
  }
  function show(entry,payload){
    switch(num){
      case 13:
        if(!U){const input=document.getElementById('nm');if(input){input.value=workProfile;login();}}
        setFlags(payload.flags,g);
        openT(entry.id);
        break;
      case 14:
        setFlags(payload.flags,id=>status[id]||={done:false,hw:false,fav:false});
        openTask(entry.id);break;
      case 17:
        setFlags(payload.flags,id=>status[id]||={done:false,hw:false,fav:false});
        window.plan17CabinetBoard={
          canComplete:Boolean(payload.boardCanComplete),
          leave:()=>send('native-board-leave',{token:payload.token}),
          complete:()=>send('native-board-complete',{token:payload.token}),
          navigation:payload.boardNavigation||null,
          select:key=>{
            if(!window.plan17CabinetBoard.navigation)return false;
            send('native-board-select',{token:payload.token,key});
            return true;
          }
        };
        openTask(entry.id);break;
      case 16:
        if(!ME){const input=document.getElementById('nm');if(input){input.value=workProfile;newUser();}}
        setFlags(payload.flags,id=>P[id]||={});
        openT(entry.id);
        break;

      case 15:window.__egePart2Child.open(entry.id,workProfile,payload.flags,setFlags);break;
      case 18:window.__egePart2Child.open(entry.id,workProfile);break;
      case 19:window.__egeNumberTheory.open(entry.id,workProfile,payload.flags);break;
    }
  }
  function active(){
    if(num===14||num===17)return typeof curId==='undefined'?null:curId;
    if(num===19)return window.__egeNumberTheory.current();
    if(num===15||num===18)return window.__egePart2Child.current();
    return cur?.id;
  }
  function geometryHelpers(taskView){
    let panel=document.getElementById('cabinet-geometry-helpers');
    if(!taskView){panel?.remove();return null;}
    const solution=document.getElementById('solution');
    const condition=document.getElementById('condition');
    if(!solution||!condition)return null;
    if(!panel){
      panel=document.createElement('section');
      panel.id='cabinet-geometry-helpers';
      panel.setAttribute('aria-label','Помощники');
      panel.innerHTML='<h3>Помощники</h3><div class="geometry-task-tools"></div>';
      solution.parentElement.prepend(panel);
    }
    const tools=panel.querySelector('.geometry-task-tools');
    const incoming=condition.querySelectorAll(num===14?'.condside':'.taskTop > :is(.facts,.topActions)');
    if(incoming.length)tools.replaceChildren(...incoming);
    return panel;
  }
  function renderReviewLinks(){
    if(!geometry||!session)return;
    const nativeView=num===14?view:'tasks';
    const panel=geometryHelpers(nativeView==='tasks');
    const target=panel||document.getElementById(nativeView==='coordM'?'mainCoordM':nativeView==='orig'?'mainOrig':'');
    const key=panel?String(active()||''):(nativeView==='coordM'||nativeView==='orig')?'_general':'';
    const revision=target&&key?session.materials?.[key]:null;
    const current=document.querySelector('.geometry-review-links');
    if(current&&current.parentElement===target&&current.dataset.task===key&&revision?.links?.length)return;
    current?.remove();
    if(!target||!Array.isArray(revision?.links)||!revision.links.length||target.closest('[hidden]'))return;
    const bar=document.createElement('nav');bar.className='geometry-review-links';bar.dataset.task=key;
    bar.setAttribute('aria-label','Разборы и материалы');
    for(const entry of revision.links){
      let url;
      try{url=new URL(entry.url);}catch{continue;}
      if(url.protocol!=='https:')continue;
      const link=document.createElement('a');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';
      link.textContent=entry.label;bar.append(link);
    }
    if(bar.childElementCount)target.append(bar);
  }
  function sizeGeometry(){
    if(!geometry||!session)return;
    const root=document.documentElement;
    const height=parent.innerHeight+'px';
    if(root.style.getPropertyValue('--cabinet-screen-height')!==height)
      root.style.setProperty('--cabinet-screen-height',height);
    const frameTop=frameElement.getBoundingClientRect().top;
    root.style.setProperty('--cabinet-dialog-top',Math.round(Math.max(0,-frameTop)+8)+'px');
    root.style.setProperty('--cabinet-dialog-height',Math.max(180,Math.floor(parent.innerHeight-Math.max(0,frameTop)-20))+'px');
  }
  let lastHeight=0,measureQueued=false;
  function fitContent(){
    if(!session||measureQueued||num===17)return;
    if(num===14)document.documentElement.dataset.geometryView=view;
    measureQueued=true;
    requestAnimationFrame(()=>{
      measureQueued=false;
      const root=document.querySelector('#app,#main,main,#root');
      if(!root)return;
      const rect=root.getBoundingClientRect();
      const value=Math.ceil(Math.max(root.scrollHeight,rect.height)+Math.max(0,rect.top)+16);
      if(Math.abs(value-lastHeight)>3){lastHeight=value;send('native-height',{token:session.token,height:value});}
    });
  }
  function observeTools(){
    if(!session)return;
    const available=[];
    for(const node of document.querySelectorAll('button,[role="button"]')){
      const label=(node.getAttribute('aria-label')||node.title||node.textContent||'').trim();
      if(node.disabled||node.closest('dialog')||!node.getClientRects().length||label.length>65)continue;
      if(/формул|факт|теори|сцен|памят|визуал/i.test(label)&&!available.some(x=>x.label===label))
        available.push({label,node});
    }
    const signature=JSON.stringify(available.map(x=>x.label));
    tools=available;
    if(signature===toolSignature)return;
    toolSignature=signature;
    send('native-tools',{token:session.token,tools:tools.map((value,index)=>({id:String(index),label:value.label}))});
  }
  function reportSelection(){
    if(!session||session.role!=='teacher'||session.managed)return;
    const id=String(active()??'');
    if(id===previous)return;
    previous=id;
    send('native-lesson-task',{token:session.token,task:id?{id,prototype:true}:null});
  }
  function applyAppearance({size,theme}){
    if(num!==15)return;
    if(theme)document.getElementById('btnTheme')?.click();
    const control=document.getElementById('fontSizeSel');
    if(control&&['small','medium','large'].includes(size)){control.value=size;control.dispatchEvent(new Event('change'));}
  }
  function applyGeometry(focus){
    if(!geometry)return;
    sizeGeometry();
    document.documentElement.classList.toggle('cabinet-geometry-focus',Boolean(focus));
    if(num===14)document.documentElement.dataset.geometryView=view;
    fitContent();
  }
  function open(payload){
    session=payload;document.documentElement.classList.add('cabinet-embedded','cabinet-native-'+num);
    document.documentElement.classList.toggle('cabinet-pupil',payload.role==='student');
    document.documentElement.classList.toggle('cabinet-teacher',payload.isTeacher===true);
    if(num===18)window.__egeCabinetFlags=payload.flags||null;
    previous=null;
    const list=rows();
    const entry=payload.taskId?list.find(t=>taskId(t)===payload.taskId):list[0];
    if(!entry)throw new Error('В исходном тренажёре не найдена задача '+payload.taskId+'.');
    if(num===14&&view!=='tasks')setView('tasks');
    show(entry,payload);applyAppearance(payload);applyGeometry(payload.geometryFocus);
    send('native-opened',{token:payload.token,opening:payload.opening});

    reportSelection();
    toolSignature='';observeTools();renderReviewLinks();fitContent();
  }
  function homeworkClick(id){
    if(!session||!id)return false;
    if(session.role==='teacher'&&!session.managed)send('native-homework',{token:session.token,taskId:String(id)});
    return true;
  }
  window.EGEPart2={catalog,homeworkClick};
  if(parent===window)return;
  window.addEventListener('message',event=>{
    if(event.source!==parent||event.origin!==location.origin||!ready)return;
    const message=event.data;
    if(message?.type==='cabinet-open'){
      try{open(message);}catch(error){send('native-error',{token:message.token,opening:message.opening,message:error.message});}
    }else if(message?.type==='cabinet-board-status'&&num===17&&window.plan17CabinetBoard){
      window.plan17CabinetBoard.canComplete=Boolean(message.canComplete);
      syncQuadControls();
    }else if(message?.type==='cabinet-board-navigation'&&num===17&&window.plan17CabinetBoard){
      window.plan17CabinetBoard.navigation=message.navigation;
      syncQuadControls();
      if(quadBoard.open&&quadBoard.dataset.view==='catalog')renderBoardCatalog();
    }else if(message?.type==='cabinet-board-exit'&&num===17&&quadBoard.open){
      exitQuadBoard();
    }else if(message?.type==='cabinet-board-catalog'&&num===17&&quadBoard.open){
      showBoardCatalog();
    }else if(message?.type==='cabinet-geometry'&&session){applyGeometry(message.focus);
    }else if(message?.type==='cabinet-appearance'&&session){applyAppearance(message);fitContent();
    }else if(message?.type==='cabinet-tool'&&session){
      if(message.id==='theory'){const button=num===15?document.getElementById('btnTheory'):tools[0]?.node;button?.click();}
      else if(message.id==='solution'){
        const button=[...document.querySelectorAll('button')].find(node=>node.getClientRects().length&&/^(весь разбор|решение|полное решение|разбор)$/i.test(node.textContent.trim()));
        if(button)button.click();
      }else tools[Number(message.id)]?.node.click();
    }else if(message?.type==='cabinet-flags'&&session){
      session.flags=message.flags;
      if(geometry)setFlags(message.flags,id=>status[id]||={done:false,hw:false,fav:false});
      else if(num===15)window.__egePart2Child.applyFlags(message.flags,setFlags);
      else if(num===18){
        window.__egeCabinetFlags=message.flags||null;
        window.__egePart2Child.refreshFlags();
      }
    }
  });
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.defaultPrevented||!session)return;
    if(document.querySelector('dialog[open],#ovl.on'))return;
    if(num===13&&document.querySelector('#ch button[onclick="chain()"]')){chain();fitContent();return;}
    send('native-escape',{token:session.token,menuOnly:true});
  });
  if(geometry)document.addEventListener('click',event=>{
    if(!session||!event.target.closest('#fsBtn,#taskFocusToggle,#sceneFocusHeader'))return;
    if(document.documentElement.dataset.geometryView==='coordM')return;
    event.preventDefault();event.stopImmediatePropagation();
    send('native-geometry-focus',{token:session.token,on:!document.documentElement.classList.contains('cabinet-geometry-focus')});
  },true);
  if(num===15||num===18)document.addEventListener('click',event=>{
    if(event.target.closest('#hwBtn')&&session&&homeworkClick(active())){event.preventDefault();event.stopImmediatePropagation();}
  },true);
  function start(){
    ready=true;
    if(geometry){
      let scrollFrame;
      const resizeOrScroll=()=>{
        if(scrollFrame)return;
        scrollFrame=requestAnimationFrame(()=>{scrollFrame=null;sizeGeometry();});
      };
      parent.addEventListener('scroll',resizeOrScroll,{passive:true});
      parent.addEventListener('resize',resizeOrScroll);
      window.addEventListener('pagehide',()=>{
        parent.removeEventListener('scroll',resizeOrScroll);
        parent.removeEventListener('resize',resizeOrScroll);
      },{once:true});
      document.addEventListener('pointerdown',sizeGeometry,true);
    }
    new MutationObserver(()=>{reportSelection();observeTools();renderReviewLinks();fitContent();}).observe(document.body,{subtree:true,childList:true});
    window.addEventListener('resize',()=>{if(session){sizeGeometry();observeTools();fitContent();}});
    send('native-ready');
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
