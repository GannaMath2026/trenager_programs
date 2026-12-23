(function () {
'use strict';
const registry = require('./registry.json');
const banks = Object.fromEntries(registry.filter(a=>a.file).map(a=>[a.num,require('./banks/'+a.num+'.json')]));
const zoned = new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Yekaterinburg', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
const shortDate = new Intl.DateTimeFormat('ru', { timeZone:'Asia/Yekaterinburg', dateStyle:'medium', timeStyle:'short' });
const bank = num => banks[num] || [];
const task = (num, id) => bank(num).find(item => item.id === id);
const fail = message => { throw new Error(message); };
const text = (value, max = 120) => typeof value === 'string' ? value.trim().slice(0,max) : '';
const loginKey = raw => text(raw).normalize('NFKC').replace(/\s+/g,' ').toLocaleLowerCase('ru');
const dateParts = t => Object.fromEntries(zoned.formatToParts(t).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
const id = () => globalThis.crypto.randomUUID();

function week(now = Date.now()) {
  const d=dateParts(now);
  const a=new Date(Date.UTC(+d.year,+d.month-1,+d.day));
  a.setUTCDate(a.getUTCDate()-(a.getUTCDay()+6)%7);
  const b=new Date(a.getTime()+518400000);
  return { id:a.toISOString().slice(0,10), label:new Intl.DateTimeFormat('ru',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}).formatRange(a,b) };
}
function dateInput(value) {
  if(!value) return '';
  const d=dateParts(value);
  return d.year+'-'+d.month+'-'+d.day+'T'+d.hour+':'+d.minute;
}
function parseDate(value) {
  if(!value) return 0;
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) fail('Проверьте даты.');
  const result=new Date(value+':00+05:00').getTime();
  if(!Number.isFinite(result) || result<=0 || dateInput(result)!==value) fail('Проверьте даты.');
  return result;
}
const fmtDate = value => value ? shortDate.format(value) : '';
const count = w => w.items.filter(i=>i.done).length;
const early = (w, now) => w.opens && w.opens>now;
function status(w, now = Date.now()) {
  if(w.state==='archived') return 'Архив';
  if(w.state==='draft') return 'Разберём потом';
  if(w.state==='done') return 'Решено';
  if(early(w,now)) return 'Предстоящее ДЗ';
  if(w.due && w.due<now) return 'Долг';
  return w.kind==='review' ? 'Задано для отработки' : 'Текущее ДЗ';
}
function evaluate(raw) {
  const source=text(raw,120).toLowerCase().replace(/\s/g,'').replace(/,/g,'.').replace(/[−–]/g,'-').replace(/√\s*/g,'sqrt').replace(/[×·]/g,'*').replace(/÷/g,'/');
  if(!source || !/^[\d.+*/^()sqrt-]+$/.test(source)) return NaN;
  let p=0;
  function take(symbol) { if(!source.startsWith(symbol,p)) return false; p+=symbol.length; return true; }
  function atom() {
    if(take('sqrt')) {
      if(!take('(')) return Math.sqrt(atom());
      const v=sum(); if(!take(')')) fail('Запись числа'); return Math.sqrt(v);
    }
    if(take('(')){ const v=sum(); if(!take(')')) fail('Запись числа'); return v; }
    const token=source.slice(p).match(/^(?:\d+(?:\.\d*)?|\.\d+)/)?.[0];
    if(!token) fail('Запись числа');
    p+=token.length;
    return Number(token);
  }
  function unary() {
    if(take('+')) return unary();
    if(take('-')) return -unary();
    const base=atom();
    return take('^')?base**unary():base;
  }
  function term() {
    let v=unary();
    while(p<source.length){
      if(take('*')) v*=unary();
      else if(take('/')) v/=unary();
      else if(source[p]==='(' || source.startsWith('sqrt',p)) v*=unary();
      else break;
    }
    return v;
  }
  function sum() {
    let v=term();
    while(p<source.length){
      if(take('+')) v+=term();
      else if(take('-')) v-=term();
      else break;
    }
    return v;
  }
  try {const v=sum();return p===source.length && Number.isFinite(v) ? v : NaN;}catch{return NaN;}
}
function profile(data, profileId, cloud = false) {
  const name=text(data.name,80), login=text(data.login,45);
  if(!name) fail('Укажите имя ученика.');
  if(!/^[\p{L}\p{N}_. -]+$/u.test(login) || login.length < (cloud?9:2)) fail(cloud?'Имя для входа должно содержать хотя бы 9 знаков. Подойдёт имя со случайным окончанием.':'Укажите имя для входа.');
  return { id:profileId,name,login,group:text(data.group,40),auto:data.auto===true };
}
function empty() { return {works:[], practice:{}, removed:[], favorites:{}, recent:[]}; }
function bankStatus(num,tid,entry){
  const revision=task(num,tid)?.restoreRevision||0;
  return entry?.state==='archived'&&revision>(entry.archiveRevision||0)?'active':entry?.state;
}
const visibleTask=(num,tid,bankState)=>{
  const entry=bankState?.[tid], status=bankStatus(num,tid,entry);
  return status==='archived'||status==='deleted'?null:entry?.task||task(num,tid);
};
const activeBank=(num,bankState)=>[...new Set([...bank(num).map(t=>t.id),...Object.keys(bankState||{})])]
  .filter(tid=>!task(num,tid)?.supersededBy)
  .map(tid=>visibleTask(num,tid,bankState)).filter(Boolean);
const printable=value=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]).replace(/\r?\n/g,'<br>');
function editBank(num,bankState,action,data){
  if(action==='bank-save'){
    const raw=data.task||{};
    const tid=data.taskId||'json-'+id();
    const base=bankState[tid]?.task||task(num,tid);
    if(data.taskId&&(!base||bankState[tid]?.state==='deleted'))fail('Задача недоступна.');
    const {answer}=raw;
    if(!text(raw.question,4000)||typeof answer!=='number'||!Number.isFinite(answer))fail('Укажите условие и числовой ответ.');
    if(raw.hints!=null&&(!Array.isArray(raw.hints)||raw.hints.length>12||raw.hints.some(hint=>typeof hint!=='string')))fail('Подсказки должны быть списком строк.');
    const old=base?.variants.original;
    const question=printable(text(raw.question,4000));
    const variant={question,answer,hints:(raw.hints||[]).map(hint=>printable(text(hint,1000))),
      solution:printable(text(raw.solution,4000)),figure:old?.question===question?old.figure||'':'',vars:null,json:true};
    bankState[tid]={state:'active',task:{id:tid,number:text(raw.number,25)||base?.number||'Новая',
      title:text(raw.title,125)||base?.title||'Задача',topic:text(raw.topic,100)||base?.topic||'Дополнительные задачи',
      kind:raw.kind==='a'?'a':'p',source:text(raw.source,65),group:base?.group||'',pair:base?.pair||'',variants:{original:variant}}};
    return;
  }
  const tid=data.taskId;
  if(typeof tid!=='string'||(!task(num,tid)&&!Object.hasOwn(bankState,tid))||bankState[tid]?.state==='deleted')fail('Задача недоступна.');
  const state={'bank-archive':'archived','bank-restore':'active','bank-delete':'deleted'}[action];
  if(!state)fail('Действие недоступно.');
  const revision=task(num,tid)?.restoreRevision;
  bankState[tid]=state==='deleted'?{state}:{...bankState[tid],state,
    ...(state==='archived'&&revision?{archiveRevision:revision}:{})};
}
function bankArchive(num,bankState){
  return Object.entries(bankState||{}).filter(([tid,entry])=>bankStatus(num,tid,entry)==='archived')
    .map(([tid,entry])=>metadata(entry.task||task(num,tid),num));
}
function metadata(t,num) {
  const topic=t.topicName||bank(num).find(row=>row.topic===t.topic)?.topicName||t.topic;
  return {id:t.id,number:t.number,title:t.title,topic,kind:t.kind,source:t.source,type:t.type,method:t.method,difficulty:t.difficulty,sourceMeta:t.sourceMeta,realEge:t.realEge,provenance:t.provenance};
}
function resolveVariant(t,item){
  return t?.variants[(item.nativeRevision||0)<(t?.revision||1) && t?.variants['prior-'+item.variant] ? 'prior-'+item.variant : item.variant];
}
function question(num, item, teacher = false, bankState) {
  const t=item.bankVersion||task(num,item.taskId)||visibleTask(num,item.taskId,bankState);
  const v=resolveVariant(t,item);
  if(!v) fail('Задача недоступна.');
  const safe={...metadata(t,num),number:v.number||t.number,question:v.question,figure:v.figure,steps:v.hints.length,hasSolution:Boolean(v.solution),variant:item.variant,vars:v.vars||null,legacy:v.legacy===true,json:v.json===true,...(v.reviewMode?{reviewMode:true}:{})};
  if(item.variant!=='original'||v!==t.variants.original){
    delete safe.realEge;
    if(v.provenance)safe.provenance=v.provenance;else delete safe.provenance;
  }
  if(teacher){
    safe.answer=v.answer;
    if(v.json) safe.edit={hints:v.hints,solution:v.solution};
  }
  return safe;
}
const assignable=v=>Boolean(v&&!v.legacy&&!v.replaced&&(v.reviewMode||Number.isFinite(v.answer)));
function catalog(num, teacher, bankState) {
  return activeBank(num,bankState).flatMap(t=>{
    const options=Object.keys(t.variants).filter(k=>assignable(t.variants[k]));
    return options.map((variant,index)=>({
      ...question(num,{taskId:t.id,variant,nativeRevision:t.revision||1,bankVersion:bankState?.[t.id]?.task},teacher,bankState),
      cardId:index===0?t.id:t.id+'|'+variant,
      kind:index===0?t.kind:'a',
      title:t.title+(t.variants[variant].title?' · '+t.variants[variant].title:({home:num===10?' · аналог':' · домашний вариант',extra:' · дополнительный вариант'}[variant]||'')),
      options,
    }));
  });
}
function itemFor(num, tid, choice, origin=tid, now=Date.now(), bankState) {
  const t=visibleTask(num,tid,bankState);
  if(!t) fail('Задача не найдена.');
  const valid=Object.keys(t.variants).filter(k=>assignable(t.variants[k]));
  const variant=choice && valid.includes(choice)?choice:valid.includes('home')?'home':valid[0];
  if(!variant) fail('В задании пока нет проверки ответа.');
  return {id:id(),taskId:tid,origin,variant,nativeRevision:t.revision||1,wrong:0,hints:0,done:false,answers:[],markedAt:now,
    ...(bankState?.[tid]?.task?{bankVersion:t}:{})};
}
function alternatives(rec,num,item,now,bankState) {
  const t=visibleTask(num,item.taskId,bankState), root=visibleTask(num,item.origin,bankState)||t;
  const pool=activeBank(num,bankState);
  const peer=(t.pair && visibleTask(num,t.pair,bankState)) || pool.find(q=>q.id!==t.id && q.group===root.group && q.topic===root.topic);
  const versions=Object.keys(t.variants).filter(k=>k!==item.variant && !t.variants[k].legacy && Number.isFinite(t.variants[k].answer));
  const possible=[
    ...versions.filter(k=>k==='home'||k==='extra').map(k=>[t.id,k]),
    ...(peer?[ [peer.id,'original'] ]:[]),
    ...versions.filter(k=>k==='original').map(k=>[t.id,k]),
  ];
  const seen=new Set(rec.works.flatMap(w=>w.items.filter(i=>i.origin===item.origin).map(i=>i.taskId+':'+i.variant)));
  const [tid,variant]=possible.find(([i,k])=>!seen.has(i+':'+k)) || possible[0] || [t.id,item.variant];
  return itemFor(num,tid,variant,item.origin,now,bankState);
}
function queueReview(rec,w,num,item,now,bankState) {
  if(item.queued) return;
  item.queued=true;
  const round=(w.round||0)+1;
  let next=rec.works.find(review=>review.source===w.id&&review.state==='draft');
  if(!next){
    next={id:id(),source:w.id,kind:'review',round,title:'Работа над ошибками · раунд '+round,items:[],
      state:'draft',visible:false,created:now,opens:0,due:0};
    rec.works.unshift(next);
  }
  const reviewRoot=item.penaltyOf||item.id;
  if(!next.items.some(row=>row.reviewRoot===reviewRoot||(!row.reviewRoot&&row.origin===item.origin))){
    next.items.push({...alternatives(rec,num,item,now,bankState),reviewRoot});
  }
}
function closeIfComplete(rec,w,num,auto,now,bankState) {
  const relevant=w.items.filter(item=>item.done||visibleTask(num,item.taskId,bankState));
  if(!relevant.length || relevant.some(item=>!item.done)) return;
  w.state=w.kind==='review'?'archived':'done';
  w.closedAt=now;
  if(auto) rec.works.filter(review=>review.source===w.id&&review.state==='draft').forEach(review=>{
    review.state='assigned';review.visible=true;
  });
}
function graphHelpPenalty(rec,w,num,item,info,now){
  if(Number(num)!==8||!item.hints||item.penaltyOf)return;
  if(w?.items.some(row=>row.penaltyOf===item.id)||rec.works.some(row=>row.practiceSource===item.id))return;
  const task=visibleTask(num,item.taskId,info.bankState);
  const peer=task?.pair&&visibleTask(num,task.pair,info.bankState);
  const next=peer&&assignable(peer.variants.original)?itemFor(num,peer.id,'original',item.origin,now,info.bankState):alternatives(rec,num,item,now,info.bankState);
  const penalty={...next,penaltyOf:item.id};
  if(w)w.items.push(penalty);
  else rec.works.unshift({id:id(),practiceSource:item.id,kind:'review',round:1,state:'assigned',visible:true,created:now,opens:0,due:0,title:'Штрафная задача · '+task.number,items:[penalty]});
}
function finishItem(rec,w,num,item,info,now) {
  if(item.hints>0 || (info.penaltyErrors!==false&&item.wrong>=2)){
    if(w.kind==='homework'&&!item.penaltyOf&&!w.items.some(row=>row.penaltyOf===item.id)){
      w.items.push({...alternatives(rec,num,item,now,info.bankState),penaltyOf:item.id});
    }
    if(!info.reportOnly)queueReview(rec,w,num,item,now,info.bankState);
  }
  closeIfComplete(rec,w,num,info.auto,now,info.bankState);
}
function apply(rec, role, num, action, data, info, now=Date.now()) {
  if(!bank(num).length) fail('Тренажёр недоступен.');
  if(action==='task-flag'){
    const task=visibleTask(num,data.taskId,info.bankState),variant=data.variant||'original';
    if(!task?.variants[variant]||typeof data.on!=='boolean'||!['solved','personal'].includes(data.flag))fail('Проверьте отметку.');
    const key=variant==='original'?task.id:task.id+'|'+variant;
    const marks=(rec[data.flag==='solved'?'manualSolved':'personalHomework'] ||= {});
    marks[key]=data.on;
    if(role==='teacher'&&data.flag==='solved'){
      const reopen=row=>{
        if(!row||!row.done)return false;
        if(!row.teacherMarked||row.answers?.length)
          rec.removed.push({...row,title:row.title||'Решение до снятия отметки'});
        row.done=false;row.wrong=0;row.hints=0;row.answers=[];
        for(const field of ['solvedAt','teacherMarked','selfReviewed','queued','usedFormula','usedSolution','touchedAt'])delete row[field];
        return true;
      };
      if(!data.on)reopen(rec.practice[key]);
      for(const w of rec.works.filter(w=>w.visible&&['assigned','done'].includes(w.state))){
        let changed=false;
        for(const row of w.items.filter(i=>i.taskId===task.id&&i.variant===variant)){
          if(data.on&&!row.done){row.done=true;row.teacherMarked=true;row.solvedAt=now;changed=true;}
          else if(!data.on&&reopen(row))changed=true;
        }
        if(!changed)continue;
        if(data.on)closeIfComplete(rec,w,num,false,now,info.bankState);
        else{w.state='assigned';delete w.closedAt;}
      }
    }
    return {};
  }
  if(action==='favorite'){
    if(!visibleTask(num,data.taskId,info.bankState)) fail('Задача недоступна.');
    if(typeof data.on!=='boolean') fail('Проверьте отметку.');
    const key=data.variant&&data.variant!=='original'?data.taskId+'|'+data.variant:data.taskId;
    if(data.variant&&!visibleTask(num,data.taskId,info.bankState).variants[data.variant])fail('Вариант недоступен.');
    if(data.on) rec.favorites[key]=true; else delete rec.favorites[key];
    return {};
  }
  if(role==='teacher'){
    if(action==='task-flags-many'){
      const selected=Array.isArray(data.tasks)?data.tasks:[];
      if(!selected.length||selected.length>150||typeof data.on!=='boolean'||!['favorite','solved'].includes(data.flag))
        fail('Проверьте отметку.');
      for(const choice of selected){
        if(!visibleTask(num,choice?.taskId,info.bankState)?.variants[choice.variant||'original'])
          fail('Задача недоступна.');
      }
      for(const choice of selected){
        apply(rec,role,num,data.flag==='favorite'?'favorite':'task-flag',
          {taskId:choice.taskId,variant:choice.variant,flag:data.flag,on:data.on},info,now);
      }
      return {};
    }
    if(action==='weekly-many'){
      const selected=Array.isArray(data.tasks)?data.tasks:[];
      if(!selected.length||selected.length>150) fail('Выберите задачи.');
      for(const choice of selected){
        const {taskId,variant}=typeof choice==='string'?{taskId:choice}:choice||{};
        apply(rec,role,num,'weekly',{taskId,variant,marked:data.marked},info,now);
      }
      return {};
    }
    if(action==='weekly'){
      if(typeof data.marked!=='boolean') fail('Выберите действие.');
      const current=week(now);
      let w=data.workId ? rec.works.find(x=>x.id===data.workId && x.kind==='homework') : rec.works.find(x=>x.week===current.id && x.state!=='archived');
      if(!data.marked && w?.state==='archived') fail('Работа в архиве.');
      if(data.marked && data.workId) fail('Новые задачи можно добавить в текущую неделю.');
      const existing=w?.items.find(i=>data.itemId?i.id===data.itemId:!i.penaltyOf&&i.taskId===data.taskId&&(!data.variant||i.variant===data.variant));
      if(!data.marked){
        if(!existing) return {};
        if(existing.done) fail('У задачи уже есть сохранённый результат.');
        if(existing.wrong || existing.hints) rec.removed.push(existing);
        w.items=w.items.filter(i=>i!==existing);
        if(!w.items.length) rec.works=rec.works.filter(x=>x.id!==w.id);
        else closeIfComplete(rec,w,num,info.auto,now,info.bankState);
        return { workId:w.id };
      }
      if(existing) return { workId:w.id };
      const item=itemFor(num,data.taskId,data.variant,data.taskId,now,info.bankState);
      if(!w){
        w={id:id(),week:current.id,title:'ДЗ за неделю · '+current.label,kind:'homework',
          state:'assigned',visible:true,created:now,opens:0,due:0,items:[]};
        rec.works.unshift(w);
      }
      const penaltyIndex=w.items.findIndex(row=>row.penaltyOf);
      if(penaltyIndex<0) w.items.push(item);else w.items.splice(penaltyIndex,0,item);
      w.state='assigned';delete w.closedAt;
      return { workId:w.id };
    }
    const w=rec.works.find(entry=>entry.id===data.workId);
    if(!w) fail('Работа недоступна.');
    if(action==='approve' && w.state==='draft'){w.state='assigned';w.visible=true;return {};}
    if(action==='archive' && w.state!=='archived'){w.previous=w.state;w.state='archived';w.closedAt=now;return {};}
    if(action==='delete-archive' && w.state==='archived'){
      rec.removed.push(...w.items.filter(i=>i.done||i.wrong||i.hints).map(i=>({...i,title:w.title})));
      rec.works=rec.works.filter(entry=>entry!==w);
      return {};
    }
    if(action==='restore' && w.state==='archived'){
      w.state=w.previous || 'done';
      if(w.kind==='review' && count(w)===w.items.length) w.state='done';
      if(w.week && rec.works.some(x=>x!==w && x.week===w.week && x.state!=='archived')) fail('На эту неделю уже есть другая работа.');
      return {};
    }
    if(action==='dates' && w.state==='assigned'){
      const opens=parseDate(data.opens),due=parseDate(data.due);
      if(opens&&due&&due<opens) fail('Срок сдачи должен быть позже открытия.');
      Object.assign(w,{opens,due});
      return {};
    }
    fail('Действие недоступно.');
  }
  let w,item;
  if(data.workId){
    w=rec.works.find(entry=>entry.id===data.workId && entry.visible && entry.state!=='draft');
    if(!w || (w.state==='assigned' && early(w,now))) fail('Работа ещё недоступна.');
    item=w.items.find(i=>i.id===data.itemId);
    if(!item||(!item.done&&!visibleTask(num,item.taskId,info.bankState))) fail('Задача недоступна.');
  } else {
    const t=visibleTask(num,data.taskId,info.bankState);
    const variant=data.variant||'original';
    if(!t?.variants[variant]||t.variants[variant].legacy) fail('Задача недоступна.');
    const key=variant==='original'?t.id:t.id+'|'+variant;
    item=rec.practice[key] ||= itemFor(num,t.id,variant,t.id,now,info.bankState);
  }
  const v=resolveVariant(item.bankVersion||task(num,item.taskId),item);
  const clearManual=()=>{
    if(!rec.manualSolved)return;
    const key=item.variant==='original'?item.taskId:item.taskId+'|'+item.variant;
    if(rec.manualSolved[key]===false)delete rec.manualSolved[key];
  };
  if(action==='open') return {question:question(num,item,false,info.bankState)};
  if(action==='solution' && item.done && v.solution) return {help:v.solution};
  if((w && w.state!=='assigned')||item.done) fail('Задача завершена.');
  if(v.reviewMode){
    if(action==='solution'&&v.solution){item.hints++;item.touchedAt=now;return {help:v.solution};}
    if(action==='assistance'){
      item.hints++;item.touchedAt=now;return {};
    }
    if(action!=='review-complete')fail('Эту задачу можно отметить выполненной после разбора.');
    item.done=true;clearManual();item.selfReviewed=true;item.solvedAt=now;item.touchedAt=now;
    if(w)finishItem(rec,w,num,item,info,now);
    return {correct:true};
  }
  if(action==='native-progress'){
    const wrong=data.wrong, hints=data.hints;
    if(!Number.isSafeInteger(wrong)||wrong<0||wrong>10000||!Number.isSafeInteger(hints)||hints<0||hints>10000)fail('Некорректный счётчик попыток.');
    if(data.done===true && (typeof data.value!=='number'||!Number.isFinite(data.value)||Math.abs(data.value-v.answer)>1e-8*Math.max(1,Math.abs(v.answer))))
      fail('Проверьте вариант задачи перед сохранением результата.');
    const pending=Array.isArray(data.bad)?data.bad.slice(-10).map(value=>text(value,120)):[];
    const delta=Math.min(Math.max(0,wrong-item.wrong),10);
    const visible=pending.slice(-delta);
    for(let i=0;i<delta;i++)item.answers.push({answer:visible[i]||'',ok:false,at:now});
    item.wrong=Math.max(item.wrong,wrong);item.hints=Math.max(item.hints,hints);item.touchedAt=now;
    graphHelpPenalty(rec,w,num,item,info,now);
    if(data.usedFormula)item.usedFormula=true;
    if(data.usedSolution)item.usedSolution=true;
    if(data.done===true){
      item.answers.push({answer:text(data.answer,120)||String(data.value),ok:true,at:now});
      item.done=true;clearManual();item.solvedAt=now;
      if(w)finishItem(rec,w,num,item,info,now);
    }
    return {correct:item.done};
  }
  if(action==='hint'){
    if(!v.hints.length) fail('Пошаговая подсказка не предусмотрена. Можно открыть разбор.');
    item.hints++; item.touchedAt=now;
    graphHelpPenalty(rec,w,num,item,info,now);
    return {help:v.hints[Math.min(item.hints-1,v.hints.length-1)]};
  }
  if(action==='solution'){
    if(!v.solution) fail('Разбор недоступен.');
    if(!item.hints) item.hints=1;
    item.usedSolution=true;
    graphHelpPenalty(rec,w,num,item,info,now);
    item.touchedAt=now;
    return {help:v.solution};
  }
  if(action==='answer'){
    const value=evaluate(data.answer);
    if(!Number.isFinite(value)) fail('Введите число или выражение. Например, 0,5 или 1/2.');
    const correct=Math.abs(value-v.answer)<=1e-8*Math.max(1,Math.abs(v.answer));
    item.answers.push({answer:text(data.answer),ok:correct,at:now});item.touchedAt=now;
    if(correct){item.done=true;clearManual();item.solvedAt=now;if(w)finishItem(rec,w,num,item,info,now);}
    else item.wrong++;
    return {correct};
  }
  fail('Действие недоступно.');
}
function acceptReport(rec,num,report,info,{preview=false}={},now=Date.now()){
  const w=rec.works.find(work=>work.id===report.workId&&work.visible&&['assigned','done','archived'].includes(work.state));
  if(!w||!Array.isArray(report.items)||report.items.length>2000)fail('Эта работа не найдена у выбранного ученика.');
  const received=new Map();
  for(const entry of report.items){
    if(!entry||typeof entry.id!=='string'||received.has(entry.id))fail('В отчёте повторяются задачи.');
    received.set(entry.id,entry);
  }
  const tally={applied:0,correct:0,review:0,already:0,skipped:0};
  const known=new Set(w.items.map(item=>item.id));
  const pending=w.items.slice();
  for(const row of report.items){
    if(!row.penaltyOf||known.has(row.id))continue;
    const origin=w.items.find(i=>i.id===row.penaltyOf&&!i.penaltyOf);
    const originReport=received.get(origin?.id);
    if(!origin||!originReport||(!originReport.done&&!(Number(num)===8&&originReport.hints>0))||!(originReport.hints>0||originReport.wrong>=2)
      ||pending.some(i=>i.penaltyOf===origin.id))continue;
    const originTask=visibleTask(num,origin.taskId,info.bankState);
    const originVariant=resolveVariant(origin.bankVersion||originTask,origin);
    const originalVerified=Boolean(originVariant?.reviewMode&&originReport.selfReviewed===true)
      || (typeof originReport.answer==='string'&&originReport.answer.length<=120&&Number.isFinite(originVariant?.answer)
        &&Math.abs(evaluate(originReport.answer)-originVariant.answer)<=1e-8*Math.max(1,Math.abs(originVariant.answer)));
    if(!originalVerified&&!(Number(num)===8&&!originReport.done&&originReport.hints>0))continue;
    const expected=visibleTask(num,row.taskId,info.bankState);
    if(!originTask||!expected||!assignable(expected.variants[row.variant])
      ||(originTask.id!==expected.id&&originTask.topic!==expected.topic))continue;
    if(originTask.id===expected.id&&origin.variant===row.variant&&Object.values(expected.variants).some((v,i)=>i!==0&&assignable(v)))continue;
    const item={...itemFor(num,expected.id,row.variant,origin.origin,now,info.bankState),id:row.id,penaltyOf:origin.id};
    pending.push(item);
    known.add(item.id);
  }
  for(const item of pending){
    const row=received.get(item.id);
    if(!row)continue;
    if(row.taskId!==item.taskId||row.variant!==item.variant||(row.nativeRevision||1)!==(item.nativeRevision||1))
      fail('В отчёте изменился вариант задачи.');
    const v=resolveVariant(item.bankVersion||task(num,item.taskId),item);
    const counter=value=>Number.isSafeInteger(value)&&value>=0&&value<=10000?value:0;
    const wrong=counter(row.wrong),hints=counter(row.hints);
    const verified=typeof row.answer==='string'&&row.answer.length<=120&&Number.isFinite(v?.answer)
      &&Math.abs(evaluate(row.answer)-v.answer)<=1e-8*Math.max(1,Math.abs(v.answer));
    const done=row.done===true&&(verified||Boolean(v?.reviewMode&&row.selfReviewed===true));
    if(item.done){tally.already++;continue;}
    if(!done&&wrong<=item.wrong&&hints<=item.hints)continue;
    tally.applied++;
    if(done)tally.correct++;
    if(done&&(Math.max(hints,item.hints)>0||Math.max(wrong,item.wrong)>=2))tally.review++;
    if(preview)continue;
    item.wrong=Math.max(item.wrong,wrong);item.hints=Math.max(item.hints,hints);item.touchedAt=now;
    if(row.usedFormula)item.usedFormula=true;
    if(row.usedSolution)item.usedSolution=true;
    const attempts=Array.isArray(row.attempts)?row.attempts.filter(a=>typeof a==='string').slice(0,30).map(a=>text(a,120)):[];
    for(let i=item.answers.filter(a=>!a.ok).length;i<Math.min(attempts.length,item.wrong);i++)
      item.answers.push({answer:attempts[i],ok:false,at:now});
    if(done){
      item.done=true;item.solvedAt=now;
      const key=item.variant==='original'?item.taskId:item.taskId+'|'+item.variant;
      if(rec.manualSolved?.[key]===false)delete rec.manualSolved[key];
      if(verified)item.answers.push({answer:row.answer,ok:true,at:now});
      if(v?.reviewMode)item.selfReviewed=true;
      if(item.hints>0||item.wrong>=2)queueReview(rec,w,num,item,now,info.bankState);
    }
  }
  tally.skipped=report.items.filter(row=>!known.has(row.id)&&!row.penaltyOf).length;
  if(!preview){
    w.items=pending;
    if(w.state==='assigned')closeIfComplete(rec,w,num,false,now,info.bankState);
  }
  return {...tally,title:w.title};
}
function copyHomework(source,target,num,workId,bankState,copyId=id(),now=Date.now()){
  const existing=target.works.find(work=>work.id===copyId);
  if(existing)return {workId:existing.id,count:existing.items.length,skipped:0};
  const work=source.works.find(row=>row.id===workId&&row.kind==='homework'&&row.visible&&row.state==='assigned');
  if(!work)fail('Назначенное домашнее задание не найдено.');
  const entries=work.items.filter(item=>!item.penaltyOf);
  const items=entries.filter(item=>visibleTask(num,item.taskId,bankState))
    .filter(item=>assignable(resolveVariant(item.bankVersion||task(num,item.taskId)||visibleTask(num,item.taskId,bankState),item)))
    .map(item=>({id:id(),taskId:item.taskId,origin:item.taskId,variant:item.variant,nativeRevision:item.nativeRevision||1,
      wrong:0,hints:0,done:false,answers:[],markedAt:now,...(item.bankVersion?{bankVersion:item.bankVersion}:{})}));
  if(!items.length)fail('В работе нет доступных задач для копирования.');
  target.works.unshift({id:copyId,kind:'homework',title:work.title,state:'assigned',visible:true,created:now,opens:0,due:0,items});
  return {workId:copyId,count:items.length,skipped:entries.length-items.length};
}
function view(rec, role, num, bankState) {
  const publicItem=({bankVersion,...item})=>item;
  const works=rec.works.filter(w=>role==='teacher'||(w.visible&&w.state!=='draft')).map(w=>{
    const items=w.items.filter(i=>i.done||!bankState||visibleTask(num,i.taskId,bankState)).map(publicItem);
    const state=w.state==='assigned'&&items.every(i=>i.done)?(w.kind==='review'?'archived':'done'):w.state;
    return {...w,items,state};
  }).filter(w=>w.items.length||w.state==='archived');
  return {works,practice:Object.fromEntries(Object.entries(rec.practice).map(([key,item])=>[key,publicItem(item)])),
    favorites:rec.favorites,manualSolved:rec.manualSolved||{},personalHomework:rec.personalHomework||{},removed:role==='teacher'?rec.removed.map(publicItem):[]};
}
function digest(rec, now=Date.now()) {
  const visible=rec.works.filter(w=>w.visible&&w.state==='assigned');
  const times=visible.map(w=>status(w,now));
  return {count:visible.length,homeworkCount:visible.filter(w=>w.kind==='homework').length,
    current:times.includes('Долг')?'Долг':times.includes('Текущее ДЗ')?'Текущее ДЗ':times.includes('Предстоящее ДЗ')?'Предстоящее ДЗ':times[0]||'', complete:rec.works.filter(w=>w.state==='done').length};
}
const api={registry,week,dateInput,fmtDate,status,count,profile,loginKey,empty,question,catalog,apply,view,digest,evaluate,editBank,bankArchive,bankStatus,acceptReport,copyHomework};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
else window.PlatformModel=api;
})();
