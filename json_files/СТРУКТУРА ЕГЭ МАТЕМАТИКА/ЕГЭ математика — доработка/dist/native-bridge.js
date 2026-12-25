(() => {
'use strict';
const hereOrigin=location.origin;
const num=Number(document.currentScript.dataset.num);
if(window.parent===window) return;
document.documentElement.classList.add("ege-cabinet-boot");
const core=[1,2,3,4,5,8,12].includes(num);
const word=num===9||num===10;
let inTheory=false;
let payload=null,sent='',queued=false,measurePending=false,listening=false,toolNodes=[],toolSignature='',lessonSignature='';
const workKey='__cabinet_work__';
const localProfile='__cabinet_user__';
const tell=(type,data={})=>parent.postMessage({type,...data},hereOrigin);

function ensureProfile(name){
  if((num===6||num===7)){
    const p=db.profiles.find(row=>row.id===localProfile)||{id:localProfile,name,marks:{},works:[],last:null,voice:{auto:false,rate:2}};
    p.name=name;db.profiles=[p];db.current=p.id;
    if(document.getElementById('modal')?.open) document.getElementById('modal').close();
    return;
  }
  DB.list=[{id:localProfile,name}];
  DB.cur=localProfile;
  DB.data[localProfile] ||= {t:{},w:{},hw:[]};
  const oldModal=document.getElementById('stuModal');
  if(oldModal?.open)oldModal.close();
  if(typeof updStu==='function')updStu();
  if(num===11)document.getElementById('stuBtnName').textContent=name;
}

function openCore(p){
  const t=TBY[p.taskId]||TASKS[0];
  if(!t)throw new Error('В тренажёре не найдена задача.');
  if(!p.managed&&!p.preview){
    delete S().w[workKey];
    openTask(t.id);
    return;
  }
  const state=p.state||{};
  const vars=p.vars||t.proto;
  const item={...blankR(),tid:t.id,vars,mode:p.variant==='original'?'p':'a',tries:state.wrong||0,hint:Math.min(state.hints||0,9999),
    done:state.done===true,ans:state.answer||'',bad:state.bad||[]};
  S().w[workKey]={id:workKey,title:p.title,kind:'hw',created:Date.now(),items:[item]};
  openWork(workKey,0);
}

function openWord(p){
  const t=BYID[p.taskId]||TASKS[0];
  if(!t)throw new Error('В тренажёре не найдена задача.');
  if(num===10&&typeof modelPermission==='function'){
    const permissions=me().permissions ||= {};
    permissions.expressions=p.role==='teacher'||p.autoCalc!==false;
    if(p.role==='teacher')permissions.obvious=true;
  }
  if(p.managed){
    const s=p.state||{};
    me().t[t.id]={seen:1,hint:s.hints||0,err:s.wrong||0,solved:s.done?1:0,clean:s.done&&!s.hints?1:0,stk:{},tries:s.done?1:0};
  }
  openTask(t.id);
  if(p.managed && curId===t.id){
    S.hadHint=Boolean(p.state?.hints);
    S.hadErr=Boolean(p.state?.wrong);
    S.finished=Boolean(p.state?.done);
    if(num===10&&p.role==="student")S.mode="ans";
    renderMain();
    if(num===10&&p.displayNumber){
      const label=document.querySelector('#work .thead h1')?.firstChild;
      if(label?.nodeType===Node.TEXT_NODE)label.textContent='Задача '+p.displayNumber+' ';
    }
  }
}

function openGraphs(p){
  const t=taskById(p.taskId)||TASKS[0];
  ui.view='app';
  if(!p.managed){ui.mode='topic';ui.sec=t.sec;ui.work=null;ui.idx=secTasks(t.sec).findIndex(q=>q.id===t.id);renderAll();return;}
  const s=p.state||{};
  SD().t[t.id]={s:s.done?(s.hints?'fix':'ok'):s.wrong?'pend':'',h:Boolean(s.hints),a:(s.wrong||0)+(s.done?1:0)};
  SES.hints[t.id]=Math.min(s.hints||0,t.hints.length);
  SES.sol[t.id]=false;
  SES.ans[t.id]=s.answer||'';
  delete SES.wrong[t.id];
  SD().w[workKey]={id:workKey,title:p.title,kind:'hw',tasks:[t.id]};
  ui.mode='work';ui.work=workKey;ui.idx=0;ui.sec=t.sec;
  renderAll();
}

function openSeven(p){
  const pair=pairs.find(q=>q.p.id===p.taskId||q.a?.id===p.taskId)||pairs[0];
  const variant=pair.p.id!==p.taskId&&pair.a?.id===p.taskId?'a':'p';
  if(!p.managed){student().works=student().works.filter(w=>w.id!==workKey);openPair(pair.id,variant,true);return;}
  const s=p.state||{};
  const mark={...blank(),hints:Math.min(s.hints||0,pair.hints.length),theory:s.usedFormula?1:0,reviewed:Boolean(s.usedSolution),done:Boolean(s.done),
    attempts:[...Array.from({length:Math.min(s.wrong||0,10000)},(_,i)=>({value:(s.bad||[])[i]||'',ok:false,at:0})),...(s.done?[{value:s.answer||String(parseAnswer(pair[variant].answer)),ok:true,at:0}]:[])]};
  student().works=student().works.filter(w=>w.id!==workKey);
  student().works.push({id:workKey,title:p.title,kind:'hw',created:Date.now(),items:[{id:p.token,pair:pair.id,v:variant,mark}]});
  openWork(workKey,0);
}

function open(p){
  payload=p;
  inTheory=false;document.documentElement.classList.remove('cabinet-section-theory');
  listening=false;
  document.documentElement.classList.add('ege-native-unified','ege-exercise-'+num);
  document.documentElement.classList.toggle('ege-native-student',p.role==='student');
  document.documentElement.classList.toggle('ege-native-no-calc',p.autoCalc===false);
  document.documentElement.classList.remove('ege-native-original');
  toolSignature='';
  lessonSignature='';
  focusMode(p.focus);
  lock(p.locked);
  ensureProfile(p.name);
  if(core)openCore(p);
  else if(word)openWord(p);
  else if(num===11)openGraphs(p);
  else if((num===6||num===7))openSeven(p);
  listening=true;
  const state=progress();
  sent=state?signature(state):'';
  tell('native-opened',{token:p.token,opening:p.opening,num});
  geometryCardTools();
  scanLessonTask();
  scanTools();
  measure();
}
function focusMode(value){
  document.documentElement.classList.toggle('ege-native-focused',Boolean(value));
  measure();
}
function lock(value){
  document.documentElement.classList.toggle('ege-native-locked',Boolean(value));
}
function signature(p){return JSON.stringify([p.wrong,p.hints,p.done,p.usedFormula,p.usedSolution]);}
function progress(){
  if(!payload?.managed || payload.locked||payload.role!=='student')return null;
  const tid=payload.taskId;
  if(core){
    const r=S().w[workKey]?.items[0], t=TBY[tid];
    if(!r||!t)return null;
    return {wrong:r.tries||0,hints:r.hint||0,done:Boolean(r.done),answer:r.ans,bad:r.bad||[],
      value:r.done?ENG.envOf(t,r.vars).ans:null};
  }
  if(word){
    const r=me().t[tid],t=BYID[tid];
    if(!r||!t)return null;
    return {wrong:r.err||0,hints:Math.max(r.hint||0,payload.helpOpened||0),done:Boolean(r.solved),usedFormula:payload.usedFormula===true,usedSolution:payload.usedSolution===true,value:r.solved?userNum(t.raw.answerText):null};
  }
  if(num===11){
    const r=SD().t[tid],t=taskById(tid);
    if(!r||!t)return null;
    const done=r.s==='ok'||r.s==='fix';
    return {wrong:Math.max(0,(r.a||0)-(done?1:0)),hints:Math.max(r.h?1:0,SES.hints[tid]||0,SES.sol[tid]?1:0),
      done,answer:SES.ans[tid],bad:SES.wrong[tid]===undefined?[]:[String(SES.wrong[tid])],value:done?t.ans:null};
  }
  const r=student().works.find(w=>w.id===workKey)?.items[0]?.mark;
  if(!r)return null;
  const good=r.attempts.findLast(a=>a.ok);
  const bad=r.attempts.filter(a=>!a.ok).map(a=>a.value);
  const pair=pairs.find(q=>q.p.id===tid||q.a?.id===tid);
  const expected=pair?.p.id===tid?pair.p.answer:pair?.a?.answer;
  return {wrong:bad.length,hints:Math.max(r.hints||0,r.reviewed?1:0),done:Boolean(r.done),usedFormula:Boolean(r.theory),usedSolution:Boolean(r.reviewed),answer:good?.value,bad,value:r.done?parseAnswer(expected):null};
}

if(core){
  const normalAfter=afterSolve;
  afterSolve=function(context){
    if(!payload?.managed || context.W?.id!==workKey)return normalAfter.apply(this,arguments);
    save();renderWork();renderSide();
    const fb=document.getElementById('fb');
    if(fb){fb.className='fb ok';fb.textContent='✓ Верно. Результат сохранён.';}
    schedule();
  };
}
if(word){
  const openEarlier=openTask;
  openTask=function(tid){
    if(listening&&payload?.managed&&document.documentElement.classList.contains('ege-native-focused')&&tid!==payload.taskId)return;
    return openEarlier.apply(this,arguments);
  };
}
if((num===6||num===7)){
  const normalAdd=addPractice;
  addPractice=function(ctx){
    if(payload?.managed && ctx.work?.id===workKey)return;
    return normalAdd.apply(this,arguments);
  };
  const normalAdvance=autoAdvance;
  autoAdvance=function(ctx){
    if(payload?.managed && ctx.work?.id===workKey)return;
    return normalAdvance.apply(this,arguments);
  };
}
function persistSoon(){
  if(queued)return;
  queued=true;
  setTimeout(()=>{
    queued=false;
    if(!listening)return;
    const p=progress();if(!p)return;
    const sign=signature(p);
    if(sign===sent)return;
    sent=sign;
    tell('native-progress',{token:payload.token,progress:p});
  },35);
}
function measure(){
  if(measurePending)return;
  measurePending=true;
  requestAnimationFrame(()=>{
    measurePending=false;
    if(!payload)return;
    const body=document.querySelector('#work')||document.querySelector('#main');
    if(!body)return;
    const size=Math.max(body.scrollHeight,body.getBoundingClientRect().height)+Math.max(0,body.getBoundingClientRect().top);
    tell('native-height',{token:payload.token,height:Math.round(size)+14});
  });
}
const helperName=/теори|памят|сцен|визуал|лаборатор|озвуч|дети по кругу|распределение по группам|кубик|дерево вероятност/i;
function scanTools(){
  if(!payload||!listening)return;
  const entries=[];
  toolNodes=[];
  for(const node of document.querySelectorAll('button,[role="button"],[data-thview],[data-topth],[data-scene]')){
    const raw=(node.getAttribute('aria-label')||node.textContent||'').trim().replace(/\s+/g,' ');
    if(!raw||node.hasAttribute('data-task-scene')||/памятки\s+0$/i.test(raw)||raw.length>100||!helperName.test(raw)||node.closest('dialog')||node.disabled)continue;
    const label=raw;
    if(entries.some(entry=>entry.label===label))continue;
    entries.push({label,id:String(toolNodes.push(node)-1)});
    if(entries.length>=22)break;
  }
  const signature=JSON.stringify(entries);
  if(signature!==toolSignature){toolSignature=signature;tell('native-tools',{token:payload.token,tools:entries});}
}
let stereoMath;
function stereoFormulaCards(box){
  const convert=html=>{
    const token=document.createElement('template');
    token.innerHTML=html.replace(/<sub>([^<>]+)<\/sub>/gi,(_all,value)=>'_{\\text{'+value+'}}')
      .replace(/<sup>([^<>]+)<\/sup>/gi,(_all,value)=>'^{'+value+'}')
      .replace(/\[\[([^|]+)\|([^\]]+)\]\]/g,(_all,numerator,denominator)=>'\\frac{'+numerator+'}{'+denominator+'}');
    return token.content.textContent.replace(/·/g,'\\cdot ').replace(/π/g,'\\pi ').replace(/√\s*([\d.]+)/g,(_all,value)=>'\\sqrt{'+value+'}');
  };
  for(const block of box.querySelectorAll('.ff')){
    if(block.dataset.latex)continue;
    block.dataset.latex='true';
    const rows=block.innerHTML.split(/<br\s*\/?\s*>/i).filter(Boolean).map(html=>{
      const line=document.createElement('div');
      line.textContent='\\('+convert(html)+'\\)';
      return line;
    });
    block.replaceChildren(...rows);
  }
  const load=src=>new Promise((resolve,reject)=>{
    const node=Object.assign(document.createElement('script'),{src,onload:resolve,onerror:reject});
    document.head.append(node);
  });
  const ready=window.MathJax?.startup?.promise||(stereoMath||=(load('../math-config.js').then(()=>load('../mathjax.js')).then(()=>window.MathJax.startup.promise)));
  ready.then(()=>window.MathJax.typesetPromise([box])).then(measure).catch(()=>{});
}
function stereoTheory(taskId){
  const task=TBY[taskId],topic=task&&topicOf(task);
  if(!topic)return false;
  const ids=[...new Set(TASKS.filter(t=>t.topic===topic.id).flatMap(t=>t.th||[]))];
  const scenes=(topic.sc||[]).filter(key=>SC[key]);
  const box=document.getElementById('work');
  box.innerHTML='<section class="card taskcard"><h2>' + esc(topic.title) + '</h2>'
    +(ids.length?theoryHtml(ids):'')
    +'<div class="cabinet-theory-scenes">'+scenes.map(key=>'<button class="btn" data-cabinet-scene="'+esc(key)+'">'+esc(SC[key].title)+'</button>').join('')+'</div></section>';
  for(const button of box.querySelectorAll('[data-cabinet-scene]'))
    button.onclick=()=>openScene(button.dataset.cabinetScene,topic.id);
  stereoFormulaCards(box);
  window.scrollTo({top:0});scanTools();measure();
  return true;
}
function captureWordSolution(){
  if(num!==10||typeof showModelFull!=='function')return;
  showModelFull();
  const content=document.querySelector('#ovl .model-solution');
  if(!content)return;
  const copy=content.cloneNode(true);
  copy.querySelectorAll('button,script').forEach(node=>node.remove());
  for(const entry of copy.querySelectorAll('.model-entry')){
    const formatted=entry.querySelector('.model-cell-preview .katex');
    const value=entry.querySelector('input')?.value||'';
    entry.replaceWith(formatted||document.createTextNode(value));
  }
  for(const node of copy.querySelectorAll('.katex-display,.katex')){
    if(!node.parentNode)continue;
    const source=node.querySelector('annotation[encoding="application/x-tex"]')?.textContent;
    if(!source)continue;
    const display=node.classList.contains('katex-display');
    node.replaceWith(document.createTextNode((display?'\\[':'\\(')+source+(display?'\\]':'\\)')));
  }
  tell('native-solution',{token:payload.token,html:copy.innerHTML});
  closeOv();
  payload.usedSolution=true;
  schedule();
}
if(num===8)window.finishTest8=sec=>{
  const target=TASKS.find(t=>t.topic===sec);
  if((payload.managed||payload.preview)&&S().w[workKey])openWork(workKey,0);
  else if(!target||TBY[payload.taskId]?.topic===sec)openCore(payload);
  else tell('derivative-task',{token:payload.token,taskId:target.id});
  measure()
};
function openTool(id,taskId){
  if(num===8&&['theory','section-test'].includes(id)){
    const sec=TBY[taskId||payload.taskId]?.topic||'g0';
    if(id==='theory')openTheory(sec);else openQuiz(sec);
    measure();return;
  }
  if(id==='share-solution'){captureWordSolution();return;}
  if((num===6||num===7)&&['theory','section-test'].includes(id)){
    const pair=pairs.find(row=>[row.p.id,row.a.id].includes(taskId||payload?.taskId));
    if(pair){inTheory=true;actions.worksection({id:pair.section,mode:id==='section-test'?'quiz':'theory'});measure();return;}
  }
  if(id==='theory'){
    inTheory=true;
    document.documentElement.classList.add('cabinet-section-theory');
    if(num===10&&BYID[taskId]){
      const task=BYID[taskId],section=task.sec;
      const title=SECT_SHORT[section]||section;
      const byTitle=/вод/i.test(title)?'river':/работ/i.test(title)?'work':/смес|раствор/i.test(title)?'mix':/процент/i.test(title)?'percent':/прогресс/i.test(title)?'progression':'motion';
      selectedTheory=byTitle;view='theory';renderMain();measure();return;
    }
  }
  if(id==='theory'&&num===3&&stereoTheory(taskId||payload?.taskId))return;
  if(id==='theory'&&core&&typeof openTheory==='function'){
    const task=TBY[taskId]||TBY[payload?.taskId],chosen=task?.topic||inst()?.task?.topic;
    if(chosen){openTheory(chosen);measure();return;}
  }
  if(id==='solution'){
    const button=document.querySelector('#fullB,#allB,#sol,#solutionBtn,[data-sol],[data-action="solution"]');
    if(button)button.click();
    return;
  }
  if(id==='original'){
    document.documentElement.classList.toggle('ege-native-original');
    measure();return;
  }
  const control=id==='theory'?document.querySelector('#thB,[data-action="theory"],[data-thview],[data-topth]'):toolNodes[Number(id)];
  if(control){control.click();measure();}
}
function currentLessonTask(){
  if(core){
    const entry=inst();
    return entry?{id:entry.it?.tid||cur.tid||entry.task.id,vars:entry.vars||null,prototype:entry.label==='прототип'}:null;
  }
  if(word)return view==='task'&&BYID[curId]?{id:curId,prototype:true}:null;
  if(num===11){
    const task=ui.view==='app'&&['topic','work'].includes(ui.mode)?curEntries()[ui.idx]:null;
    return task?{id:task.id,prototype:true}:null;
  }
  const task=active.page==='practice'&&!active.intro&&active.pair?here().rec:null;
  return task?{id:task.id,prototype:true}:null;
}
function scanLessonTask(){
  if(!listening||payload?.role!=='teacher'||payload.managed)return;
  const task=currentLessonTask();
  const signature=JSON.stringify(task);
  if(signature!==lessonSignature){
    lessonSignature=signature;
    tell('native-lesson-task',{token:payload.token,task});
  }
}
function geometryCardTools(){
  if(num!==1||!payload||!document.documentElement.classList.contains('ege-native-unified'))return;
  const card=document.querySelector('#work .taskcard');
  if(!card||card.querySelector('.cabinet-card-tools')||!card.querySelector('#ans,#chk'))return;
  const tools=document.createElement('div');tools.className='cabinet-card-tools';
  tools.innerHTML='<label>Калькулятор <input type="text" inputmode="text" autocomplete="off" placeholder="Например, 12/4"></label><output aria-live="polite"></output>';
  const input=tools.querySelector('input'),out=tools.querySelector('output');
  input.addEventListener('input',()=>{
    const result=ENG.studentValue(input.value);
    out.textContent=Number.isFinite(result.v)?ENG.fmt(result.v):'';
  });
  const anchor=card.querySelector('.toolrow,.tnav');
  if(anchor)anchor.after(tools);else card.append(tools);
}
function schedule(){geometryCardTools();persistSoon();measure();scanLessonTask();scanTools();}
if(num===8){
  const area=document.getElementById('work');
  new MutationObserver(schedule).observe(area,{childList:true});
  new ResizeObserver(measure).observe(area);
}else new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true});
document.addEventListener('click',event=>{
  if(num===10&&payload?.managed&&event.target.closest('#fullB')){
    event.preventDefault();event.stopImmediatePropagation();captureWordSolution();return;
  }
  if(num===10&&payload?.managed&&event.target.closest('#taskTheory10')&&document.querySelector('#taskTheoryPanel10[hidden]'))payload.usedFormula=true;
  if(num===10&&payload?.managed&&event.target.closest('#formulaHelp,#boardFormula')&&!document.querySelector('#taskTheory10')){
    const formulas=event.target.closest('#formulaHelp,#boardFormula'),opened=formulas
      ?Boolean(document.querySelector('#modelHintDock')?.childElementCount)
      :Boolean(document.querySelector('#modelFullDock:not([hidden])'));
    if(opened&&formulas){
      document.querySelector('#modelHintDock').replaceChildren();event.preventDefault();event.stopImmediatePropagation();return;
    }
    payload.helpOpened=(payload.helpOpened||0)+1;
    if(formulas)payload.usedFormula=true;else payload.usedSolution=true;
  }
  schedule();
},true);
document.addEventListener('submit',schedule,true);
document.addEventListener('keydown',event=>{
  if(num===8&&event.key==='Escape'&&document.querySelector('dialog[open]'))return;
  if(event.key==='Escape'&&payload&&(inTheory||document.querySelector('#modelVisual:not([hidden])'))){
    event.stopImmediatePropagation();
    tell('native-escape',{token:payload.token});
    return;
  }
  if(event.key==='Escape'&&payload)tell('native-escape',{token:payload.token,menuOnly:true});
  schedule();
},true);
document.addEventListener('submit',event=>{
  if(payload?.locked && event.target.matches('#ansForm,#answerForm,[data-form="answer"]')){
    event.preventDefault();event.stopImmediatePropagation();
  }
},true);
document.addEventListener('click',event=>{
  if(payload?.locked && event.target.closest('#chk,#ansGo,#ansOk,[data-form="answer"] button')){
    event.preventDefault();event.stopImmediatePropagation();
  }
},true);
window.addEventListener('resize',measure);
window.addEventListener('message',event=>{
  if(event.origin!==hereOrigin||event.source!==parent)return;
  const data=event.data;
  if(data?.type==='cabinet-open'){
    try{open(data);} catch(error){tell('native-error',{token:data.token,opening:data.opening,message:error.message});}
  }else if(data?.type==='cabinet-focus'){
    focusMode(data.focus);
  }else if(data?.type==='cabinet-lock'){
    if(payload)payload.locked=data.locked;
    lock(data.locked);
  }else if(data?.type==='cabinet-tool'){
    openTool(data.id,data.taskId);
  }else if(data?.type==='cabinet-permissions'){
    document.documentElement.classList.toggle('ege-native-no-calc',data.autoCalc===false);
  }
});
tell('native-ready',{num});
})();
