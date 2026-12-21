(() => {
'use strict';
const api=window.PlatformAPI;
const nativeAssetRevision=new URL(document.currentScript.src).searchParams.get('v')||'';
const {status,count,week,dateInput,fmtDate,evaluate}=window.PlatformCalendar;
const apps=window.PlatformRegistry;
const $=selector=>document.querySelector(selector);
const h=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const fromHash=()=>new URLSearchParams(location.hash.slice(1));
let identity=null, profiles=[], info=null, studentId='', record=null, summary={}, tasks=[];
let num=0, tab='cards', workId='', itemId='', practiceId='', current=null, help='', feedback='', helpWasSolution=false;
let filter={query:'',topic:'',kind:'',source:'',type:'',method:'',difficulty:'',home:'',favorite:'',solved:'',limit:32};
let working=false;
let stopWatching=()=>{};
let nativeExpanded=false, nativeFrame=null, nativeSession=null, bankArchive=[], bankMode=false;
let trainerFilter={kind:'',source:''}, trainerTask='', nativeTools=[], lessonTask=null;
const assignmentDrafts=new Map();
let reviewMaterials={};
let lesson=false,reviewReport=null,activeReport=null,focusView=false,catalogIndex=0;
const teacher=()=>identity?.role==='teacher';
const app=()=>apps.find(entry=>entry.num===num);
const work=()=>record?.works.find(entry=>entry.id===workId);
const weekly=()=>record?.works.find(entry=>entry.week===week().id && entry.state!=='archived');
const outstanding=w=>w.state==='assigned' && w.visible;
const assignedHomework=w=>w.kind==='homework' && outstanding(w);
const matchesCard=(item,card)=>item.taskId===card.id&&item.variant===card.variant&&!item.penaltyOf;
const favoriteKey=t=>t.variant==='original'?t.id:t.id+'|'+t.variant;
const openable=w=>status(w)!=='Предстоящее ДЗ';
const solvedMark=t=>record.manualSolved?.[favoriteKey(t)]??historyRows(t).some(row=>row.done);
const personalMark=t=>Boolean(record.personalHomework?.[favoriteKey(t)]);
function activeCard(){return tasks.find(t=>t.cardId===activeTrainerCard())||tasks.find(t=>current&&t.id===current.id&&t.variant===current.variant);}
function taskFlagButtons(t){
  if(!t)return '';
  const shown=cardStatus(t);
  return '<div class="actions flag-actions">'+[
    ['solved','Решено',shown.done],['favorite','Избранное',shown.fav],
    [teacher()?'home':'personal',teacher()?'ДЗ':'На повторение',teacher()?shown.hw:personalMark(t)],
  ].map(([key,label,on])=>action(label,'task-flag',key+'|'+t.cardId,on?(key==='home'?'primary assigned':'primary'):'quiet','aria-pressed="'+Boolean(on)+'"')).join('')+'</div>';
}
const draftKey=t=>JSON.stringify([studentId,num,t.id,t.variant]);
const inWeekly=t=>weekly()?.items.find(i=>matchesCard(i,t));
const selectedForHomework=t=>assignmentDrafts.get(draftKey(t))?.marked??Boolean(inWeekly(t));

function draftMark(t,marked) {
  const key=draftKey(t);
  if(marked===Boolean(inWeekly(t)))assignmentDrafts.delete(key);
  else assignmentDrafts.set(key,{studentId,num,taskId:t.id,variant:t.variant,marked});
}

function flash(message) {
  $('#toast').textContent=message;
  clearTimeout(flash.timeout);
  flash.timeout=setTimeout(()=>{$('#toast').textContent='';},4550);
}
function action(label,name,value='',cls='quiet',extra='') {
  return '<button type="button" class="'+cls+'" data-action="'+name+'" data-value="'+h(value)+'" '+extra+'>'+label+'</button>';
}
function tag(label) {
  const tone={'Долг':'assigned','Текущее ДЗ':'assigned','Предстоящее ДЗ':'assigned','Решено':'green','Разберём потом':'orange','Архив':'slate','Задано для отработки':'purple'}[label]
    || (/^ДЗ · [1-9]/.test(label)?'assigned':'slate');
  return '<span class="tag '+tone+'">'+h(label)+'</span>';
}
const sourceGroups=[['real-ege','Реальный ЕГЭ'],['fipi','ФИПИ'],['yashchenko','Ященко'],['other','Разное']];
function sourceKeys(t){
  const source=String(t.source||'');
  const keys=[];
  if(t.realEge||/реальный\s+егэ/i.test(source)||t.sourceMeta?.sources?.some(ref=>ref.type==='exam'&&ref.relation==='exact'))keys.push('real-ege');
  if(t.sourceMeta?.official||/фипи/i.test(source))keys.push('fipi');
  for(const key of ['real-ege','fipi','yashchenko']){
    if(t.provenance?.[key]&&!keys.includes(key))keys.push(key);
  }
  if(keys.includes('real-ege')||keys.includes('fipi'))return keys.filter(key=>key!=='yashchenko');
  if(!keys.length&&/ященко/i.test(source))keys.push('yashchenko');
  return keys.length?keys:['other'];
}
const matchesSource=(t,source)=>!source||sourceKeys(t).includes(source);
function sourceOptions(active){
  return '<option value="">Все источники</option>'+sourceGroups.map(([key,label])=>
    '<option value="'+key+'"'+(active===key?' selected':'')+'>'+(key==='fipi'&&num===18?'ФИПИ и реальные экзамены':key==='real-ege'&&num===1?'Реальные экзамены':label)+'</option>').join('');
}
function taskNumber(t){return t.sourceMeta?t.sourceMeta.sequence+' · №'+t.sourceMeta.originalNumber:t.number;}
function taskTags(t){
  if(!t)return '';
  const keys=sourceKeys(t);
  const verified=keys.includes('real-ege');
  if(t.sourceMeta){
    const meta=t.sourceMeta;
    const refs=meta.sources||[];
    const fipi=refs.find(ref=>ref.type==='fipi');
    const exam=refs.find(ref=>ref.type==='exam');
    const analogue=t.kind==='a'||refs.some(ref=>ref.relation!=='exact');
    return tag(analogue?'Аналог':'Прототип')
      +(verified&&(!exam||exam.relation!=='exact')?tag('Реальный ЕГЭ'):'')
      +(fipi?'<span class="tag source-fipi" title="'+h(fipi.reference)+'">ФИПИ · '+h(fipi.reference)+'</span>':'')
      +(exam?'<span class="tag source-fipi">'+h((exam.relation==='exact'?'':'Аналог ')+exam.label)+'</span>':'')
      +(!refs.length&&meta.sourceDisplay?tag(meta.sourceDisplay):'');
  }
  return tag(t.kind==='a'?'Аналог':'Прототип')+sourceBadges(t)
    +(keys.includes('other')&&t.source&&t.source!=='Разное'?tag(t.source):'');
}
function sourceBadges(t){
  const keys=sourceKeys(t);
  return sourceGroups.filter(([key])=>keys.includes(key)).map(([key,label])=>{
    const ref=t.provenance?.[key];
    const title=(ref?.reference||'')+(ref?.relation==='analogue'?' · близкий вариант':'');
    return '<span class="tag source-'+key+'"'+(ref?.reference?' title="'+h(title)+'"':'')+'>'+(key==='real-ege'&&num===1?'Реальные экзамены':label)+'</span>';
  }).join('');
}
const inlineSourceTrainers=new Set([2,3,6,8,9,10,11,12,16,17]);
function shell(content) {
  const root=$('#main');
  root.setAttribute('aria-busy','false');
  root.innerHTML=content;
  typeset(root);
}
function typeset(node) {
  const mj=window.MathJax;
  if(!mj?.startup?.promise)return;
  typeset.queue=(typeset.queue||mj.startup.promise).then(()=>node?.isConnected && mj.typesetPromise([node])).catch(()=>{});
}
function route({keep=false}={}) {
  const q=new URLSearchParams();
  if(num) q.set('n',num);
  if(workId) q.set('w',workId);
  const target=location.pathname+location.search+(q.size?'#'+q:'');
  if(keep) history.replaceState(null,'',target); else history.pushState(null,'',target);
}
function resetExercise() {workId='';itemId='';practiceId='';current=null;feedback='';help='';helpWasSolution=false;nativeExpanded=false;trainerTask='';nativeTools=[];lessonTask=null;}
const dataFor=extra=>({num,studentId,...extra});
const get=(name,extra)=>api.call(name,dataFor({...extra,lesson}));
async function change(name,extra) {
  const result=await get(name,extra);
  if(result.record) record=result.record;
  if(result.stored===false)flash("Браузер не сохранил сеанс. Откройте и отправьте отчёт перед закрытием страницы.");
  return result;
}
async function loadOverview() {
  if(!studentId){info=null;summary={};return;}
  const result=await get('overview');info=result.info;summary=result.summary;
}
function equationDisplayTitle(title) {
  return String(title??'')
    .replace(/\s*[·–—-]?\s*аналог\s+[123]\s*$/iu,'')
    .replace(/^\s*(?:[FY]\d{1,3}|\d{3})(?=$|\s|[·–—-])[\s·–—-]*/iu,'')
    .replace(/(?<![\d/])\d{5}(?![\d/])/gu,'')
    .replace(/\s+/gu,' ')
    .replace(/([·–—-])(?:\s+[·–—-])+/gu,'$1')
    .replace(/^[\s·–—-]+|[\s·–—-]+$/gu,'');
}
function numberEquationCatalog(rows) {
  const groups=new Map();
  for(const task of rows){
    if(!groups.has(task.topic))groups.set(task.topic,[]);
    groups.get(task.topic).push(task);
  }
  const numbers=new Map();
  const topics=[...groups.keys()].sort((a,b)=>a.localeCompare(b,'ru',{numeric:true}));
  for(const topic of topics)for(const task of groups.get(topic)){
    if(!numbers.has(task.id))numbers.set(task.id,numbers.size+1);
  }
  return rows.map(task=>({...task,number:String(numbers.get(task.id)),
    originalTitle:task.title,title:equationDisplayTitle(task.title)}))
    .sort((a,b)=>Number(a.number)-Number(b.number));
}
async function loadTrainer() {
  if(!studentId||!app()?.file){record=null;tasks=[];return;}
  const [results,catalog]=await Promise.all([get('read'),get('catalog')]);
  info=results.info;record=results.record;tasks=num===13?numberEquationCatalog(catalog.tasks):catalog.tasks;bankArchive=catalog.bankArchive||[];reviewMaterials=catalog.reviewMaterials||{};
}
async function initialize(user) {
  stopWatching();
  identity=user; studentId=''; profiles=[]; record=null; info=null; tasks=[]; summary={};
  if(teacher()) {
    profiles=(await api.call('list')).profiles.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
    studentId=profiles.find(p=>p.id===sessionStorage.getItem('ege-part1-selected'))?.id || profiles[0]?.id || '';
  } else if(identity?.role==='student') studentId=identity.studentId;
  await restoreRoute();
  stopWatching=api.watch(syncAssignments);
}
async function restoreRoute() {
  const params=fromHash();
  const next=Number(params.get('n'))||0;
  num=apps.some(a=>a.file&&a.num===next)?next:0;
  tab='cards';filter.home='';catalogIndex=0;resetExercise();
  if(identity?.role){
    if(num){
      await loadTrainer();
      const requested=record?.works.find(w=>w.id===params.get('w'));
      if(requested && (teacher()||openable(requested))) await enterWork(requested,false);
      else if(!teacher() && record?.works.some(outstanding)) await showAssignments(false);
      else if(!teacher()) await firstPractice();
    } else await loadOverview();
  }
  render();
}
function renderHeader() {
  const title=app() ? '<span class="brand-mark">'+String(num).padStart(2,'0')+'</span><span><b>'+h(app().name)+'</b><small>Профильная математика</small></span>'
    : '<span class="brand-mark">∑</span><span><b>ЕГЭ-ПРОФИЛЬ</b></span>';
  let nav='';
  if(identity?.role){
    if(num) {
      nav+=action('Все номера','home')+action(teacher()?'Карточки':'Тренировка',teacher()?'cards':'native-full','','quiet'+(['cards','native'].includes(tab)?' selected':''));
      if(teacher())nav+=action('Заниматься вместе','study-together')+action('Разрешения','permissions');
    }
    if(num && record){
      const size=record.works.filter(outstanding).length;
      nav+=action((teacher()?'Работы':'ДЗ')+(size?' · '+size:''),'works','','primary'
        +(record.works.some(assignedHomework)?' assigned':'')+(tab==='works'||workId?' current':''))+reportShortcut();
    }
    if(teacher()) nav+=(api.local&&studentId?action('Принять отчёт','report-receive'):'')+action('Ученики','profiles')+(api.local?action('Сохранить прогресс'+(assignmentDrafts.size?' · '+assignmentDrafts.size:''),'save-pages','','primary'):'');
    nav+='<span class="identity">'+h(teacher()?(lesson?'Занятие · '+info.name:'Учитель'):info?.name||'Ученик')+'</span>'+action('Выйти','exit','','quiet');
  } else if(api.local) nav='<span class="tag slate">Локальная версия</span>';
  $('#head').innerHTML='<div class="top"><div class="brand">'+title+'</div><nav aria-label="Основная навигация">'+nav+'</nav></div>';
}
function render() {
  if(tab==='cards'||tab==='works'||!num)focusView=false;
  document.body.classList.toggle('focus-view',focusView);
  document.body.classList.toggle('stereometry-cabinet',num===14);
  renderHeader();
  if(!identity?.role){renderLogin();return;}
  if(!num){renderHome();return;}
  if(!record){shell(title('Выберите ученика','Откройте список учеников, чтобы назначить ДЗ.')+action('Ученики','profiles','','primary'));return;}
  if(tab==='works') renderWorks();
  else if(tab==='native'||(tab==='exercise'&&((!teacher()||lesson)&&!current?.json||
    num===17&&['exam-701917','fipi-C5B743'].includes(current?.id))))renderNative();
  else if(tab==='exercise') renderExercise();
  else renderCards();
}
function title(heading,description='') {
  return '<section class="page-title"><h1>'+h(heading)+'</h1>'+(description?'<p>'+h(description)+'</p>':'')+'</section>';
}
function renderLogin() {
  if(identity?.confirmEmail){
    shell('<section class="panel login"><h1>Подтвердите адрес</h1><form id="confirm-email"><label>Email учителя<input name="email" type="email" autocomplete="email" required></label><button class="primary">Войти</button></form></section>');
    return;
  }
  if(api.pages){
    shell('<div class="login-layout"><section class="login-intro"><h1>ЕГЭ-ПРОФИЛЬ</h1><p>Войдите, чтобы увидеть свои домашние задания.</p></section>'
      +'<section class="panel login"><h2>Вход ученика</h2><form id="pupil-login"><label>Код для входа<input name="login" required autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="64" placeholder="Код, который выдал учитель"></label>'
      +'<button class="primary">Войти</button></form></section></div>');
    return;
  }
  shell('<div class="login-layout"><section class="login-intro"><h1>ЕГЭ-ПРОФИЛЬ</h1><p>Откройте нужный номер задания. В каждом тренажёре — свои домашние работы и прогресс.</p></section>'
    +'<section class="panel login"><h2>Вход ученика</h2><form id="pupil-login"><label>Имя для входа<input name="login" required autocomplete="username" maxlength="45" placeholder="Как сказал учитель"></label>'
    +(api.local?'<p class="note">Для пробы введите <b>Маша-17</b>.</p>':'<label class="inline"><input name="shared" type="checkbox"> Чужое устройство</label>')
    +'<button class="primary">Войти</button></form><hr><h2>Вход учителя</h2><div class="actions">'
    +action(api.local?'Войти в пробный режим':'Войти через Google','google','','quiet')
    +(!api.local?action('Получить ссылку на почту','email'): '')+'</div></section></div>');
}
function pupilSelect() {
  if(!teacher())return '';
  return '<section class="panel context"><div><span class="label">Ученик</span><select id="pupil-select" aria-label="Ученик">'+
    (profiles.length?profiles.map(p=>'<option value="'+h(p.id)+'" '+(p.id===studentId?'selected':'')+'>'+h(p.name+(p.group?' · '+p.group:''))+'</option>').join(''):'<option>Добавьте ученика</option>')+
    '</select></div><div class="actions">'+action('Добавить ученика','new-profile')+(info?action('Карточка ученика','edit-profile'):'')
    +(info&&api.local?action('Код для GitHub','pages-code'):'')+'</div></section>';
}
function renderHome() {
  const due=Object.values(summary).reduce((n,r)=>n+(r.count||0),0);
  shell('<div class="hero"><div>'+title('Выберите номер задания', teacher()?'Откройте тренажёр и назначьте ДЗ на карточках.':'Внутри каждого номера доступны тренировка и отдельное ДЗ.')+'</div>'
    +(due?'<span class="tag assigned">Назначено работ · '+due+'</span>':'')+'</div>'+pupilSelect()
    +[1,2].map(part=>'<section class="catalog-part"><h2>Часть '+part+'</h2><div class="number-grid">'+apps.filter(entry=>(entry.num<=12?1:2)===part).map(entry=>{
      const s=summary[entry.num];
      const label=s?.current || (s?.complete?'Решено':'');
      const assigned=Boolean(s?.homeworkCount || label==='Текущее ДЗ' || label==='Предстоящее ДЗ' || label==='Долг');
      return '<article class="number-card '+(!entry.file?'disabled':assigned?'has-assignment':'')+'">'
        + (entry.file?'<a href="#n='+entry.num+'" data-action="trainer" data-value="'+entry.num+'">':'<div aria-disabled="true">')
        +'<span class="number-mark">'+String(entry.num).padStart(2,'0')+'</span><h2>'+h(entry.name)+'</h2>'
        +'<span class="number-foot">'+(!entry.file?'Тренажёра пока нет':label?tag(label)+(s.count?' <span>Работ: '+s.count+'</span>':''):entry.count+' задач')+'</span>'
        +(entry.file?'</a><div class="number-actions actions">'
          +action(teacher()?'Работы':'ДЗ','overview-works',entry.num)
          +action('Отчёт учителю','report-list',entry.num)
          +'</div>':'</div>')+'</article>';
    }).join('')+'</div></section>').join(''));
}
const statusPairs=[['home','ДЗ','Не ДЗ'],['favorite','Избранное','Не избранное'],['solved','Решено','Не решено']];
const matchesStatus=(value,flag)=>!value||(value==='yes')===Boolean(flag);
function cardHomework(t){
  const draft=teacher()&&api.local?assignmentDrafts.get(draftKey(t)):null;
  const weekWork=weekly();
  return draft?.marked||record.works.some(w=>assignedHomework(w)&&(w!==weekWork||draft?.marked!==false)&&w.items.some(i=>matchesCard(i,t)&&!i.done));
}
function cardStatus(t){
  return {hw:Boolean(cardHomework(t)),fav:Boolean(record.favorites[favoriteKey(t)]),done:solvedMark(t)};
}
function taskStatusTags(mark,{home=true,favorite=true}={}){
  return (home&&mark.hw?'<span class="tag assigned">ДЗ назначено</span>':'')
    +(favorite&&mark.fav?'<span class="tag orange">Избранное</span>':'')
    +(mark.done?'<span class="tag green">Решено</span>':'');
}
function statusSwitches(state=filter,control='card-status'){
  return '<div class="status-switches">'+statusPairs.map(([key,yes,no])=>'<div class="actions status-pair" role="group" aria-label="'+h(yes+' / '+no)+'">'
    +[['yes',yes],['no',no]].map(([value,label])=>action(label,control,key+'|'+value,state[key]===value?'primary':'quiet','aria-pressed="'+(state[key]===value)+'"')).join('')+'</div>').join('')+'</div>';
}
const bulkFlags=[
  ['home|yes','Поставить ДЗ'],['home|no','Снять ДЗ текущей недели'],
  ['favorite|yes','В избранное'],['favorite|no','Убрать из избранного'],
  ['solved|yes','Отметить решёнными'],['solved|no','Снять отметку «Решено»'],
];
const bulkFlagControl=()=>action('Метки для отфильтрованных','bulk-flags');
function inTopicOrder(list,topics=[...new Set(list.map(t=>t.topic))]){
  return topics.flatMap(topic=>list.filter(t=>t.topic===topic));
}
function successor(before,after,active,key){
  const index=before.findIndex(row=>row[key]===active);
  if(index<0)return null;
  const remaining=new Set(after.map(row=>row[key]));
  if(remaining.has(active))return null;
  return before.slice(index+1).find(row=>remaining.has(row[key]))
    ||before.slice(0,index).reverse().find(row=>remaining.has(row[key]))||null;
}
function filteredCatalogOrder(list){
  return num===19||!teacher()||lesson?list:inTopicOrder(list);
}
function trainerNavigationRows(){
  const filtered=visibleTrainerTasks();
  const w=work();
  if(!w)return num===19?filtered:inTopicOrder(filtered,[...new Set(tasks.map(t=>t.topic))]);
  const allowed=new Set(filtered.map(favoriteKey));
  return w.items.filter(i=>allowed.has(favoriteKey({id:i.taskId,variant:i.variant})));
}
function flagNavigationSnapshot(cardId){
  if(tab==='cards'){
    const active=(!teacher()||lesson)?filterTasks()[catalogIndex]?.cardId:cardId;
    return {catalog:true,active,key:'cardId',rows:filteredCatalogOrder(filterTasks())};
  }
  const w=work();
  return {active:w?itemId:activeTrainerCard(),key:w?'id':'cardId',rows:trainerNavigationRows()};
}
async function refreshAfterFlag(snapshot){
  if(snapshot.catalog){
    const next=successor(snapshot.rows,filteredCatalogOrder(filterTasks()),snapshot.active,snapshot.key);
    const row=next&&document.getElementById('catalog-card-'+next.cardId);
    const removed=document.getElementById('catalog-card-'+snapshot.active);
    const top=removed?.getBoundingClientRect().top??row?.getBoundingClientRect().top;
    if(next&&(!teacher()||lesson))catalogIndex=filterTasks().indexOf(next);
    renderHeader();renderCardList();
    const replacement=next&&document.getElementById('catalog-card-'+next.cardId);
    if(replacement&&top!=null)window.scrollBy(0,replacement.getBoundingClientRect().top-top);
    return;
  }
  const remaining=trainerNavigationRows();
  const next=successor(snapshot.rows,remaining,snapshot.active,snapshot.key);
  if(next){
    await handle(snapshot.key==='id'?'item':'trainer-task',next[snapshot.key]);
    syncNativeFlags();
    return;
  }
  if(snapshot.rows.some(row=>row[snapshot.key]===snapshot.active)&&!remaining.length){
    if(work())await applyTrainerFilter();
    else {resetExercise();tab='cards';focusView=false;catalogIndex=0;route({keep:true});render();}
    return;
  }
  if($('#native-frame')){updateNativeBar();renderNativeSidebar();syncNativeFlags();}
  else render();
}
const taskNumberOrder=new Intl.Collator('ru',{numeric:true});
function filterTasks(activeWork=null) {
  const q=filter.query.toLocaleLowerCase('ru').trim();
  const inWork=t=>activeWork?.items.some(i=>i.taskId===t.id&&i.variant===t.variant);
  const visible=tasks.filter(t=>(!activeWork||inWork(t))&&(!q || [t.number,t.title,t.originalTitle,t.topic,t.source,...Object.values(t.provenance||{}).map(ref=>ref.reference),t.question.replace(/<[^>]*>/g,' ')].join(' ').toLocaleLowerCase('ru').includes(q))
    && (!filter.topic||t.topic===filter.topic) && (!filter.kind||t.kind===filter.kind)
    && (activeWork||num!==17||filter.topic!=='Вписанная окружность'||sourceKeys(t).includes('real-ege'))
    && matchesSource(t,filter.source)
    && ['type','method','difficulty'].every(key=>!filter[key]||String(t[key])===filter[key])
    && matchesStatus(filter.home,activeWork?inWork(t):cardHomework(t)||(!teacher()&&personalMark(t)))
    && matchesStatus(filter.favorite,record.favorites[favoriteKey(t)])
    && matchesStatus(filter.solved,solvedMark(t)));
  if(num===19)visible.sort((a,b)=>taskNumberOrder.compare(String(a.sourceMeta?.sequence??a.number),String(b.sourceMeta?.sequence??b.number)));
  return visible;
}
function extraFilters(prefix){
  const metadata={type:'Тип',method:'Метод',difficulty:'Сложность'};
  return Object.entries(metadata).map(([key,label])=>{
    const values=[...new Set(tasks.map(t=>t[key]).filter(Boolean).map(String))].sort((a,b)=>a.localeCompare(b,'ru'));
    if(!values.length)return '';
    const named={'1':'Базовый','2':'Средний','3':'Сложный'};
    return '<label>'+label+'<select id="'+prefix+'-'+key+'"><option value="">Все</option>'+values.map(value=>
      '<option value="'+h(value)+'" '+(filter[key]===value?'selected':'')+'>'+h(key==='difficulty'?(named[value]||value):value)+'</option>').join('')+'</select></label>';
  }).join('');
}
function renderCards() {
  const pending=record.works.filter(outstanding).sort((a,b)=>Number(openable(b))-Number(openable(a)));
  shell((teacher()?pupilSelect():'')+
    (pending.length && !teacher()?'<section class="panel callout'+(assignedHomework(pending[0])?' has-assignment':'')+'"><div><strong>Есть задания</strong><p>'+h(pending[0].title)+' · '+count(pending[0])+' из '+pending[0].items.length+' решено</p></div>'
      +(openable(pending[0])?action(count(pending[0])?'Продолжить ДЗ':'Выполнить ДЗ','open-work',pending[0].id,'primary'+(assignedHomework(pending[0])?' assigned':'')):tag(status(pending[0])))+'</section>':'')
    +'<section class="page-title cards-heading"><h1>'+(teacher()?'Выбор задач для ДЗ':'Тренировка')+'</h1>'
    +(teacher()?'<p>'+h(info.name)+' · '+h(week().label)+'</p>':'')+'</section>'
    +'<div class="trainer-layout with-sidebar"><aside class="panel toolbar catalog-sidebar"><div class="actions">'+printControl()+'</div><div class="filters"><label>Поиск<input id="card-query" type="search" value="'+h(filter.query)+'" placeholder="Номер, тема или условие"></label>'
    +'<label>Тема<select id="card-topic"><option value="">Все темы</option>'+[...new Set(tasks.map(t=>t.topic))].map(topic=>'<option '+(topic===filter.topic?'selected':'')+'>'+h(topic)+'</option>').join('')+'</select></label>'
    +'<label>Вариант<select id="card-kind"><option value="">Все</option><option value="p" '+(filter.kind==='p'?'selected':'')+'>Прототипы</option><option value="a" '+(filter.kind==='a'?'selected':'')+'>Аналоги</option></select></label>'
    +'<label>Источник<select id="card-source">'+sourceOptions(filter.source)+'</select></label>'
    +extraFilters('card')+'</div>'+statusSwitches()+'<p class="note" id="card-filter-count" role="status"></p>'
    +(teacher()?'<div class="actions toolbar-actions">'+tag('ДЗ · '+tasks.filter(t=>selectedForHomework(t)&&!inWeekly(t)?.done).length)+bulkFlagControl()
      +action(bankMode?'Закрыть банк задач':'Банк задач','bank-toggle')
      +(bankMode?action('Добавить из JSON','bank-json')+action('Архив задач · '+bankArchive.length,'bank-archive-list'):'')+'</div>':'')
    +'</aside><section id="card-list"></section></div>');
  renderCardList();
}
function historyRows(t) {
  const exact=i=>i.taskId===t.id&&i.variant===t.variant;
  return [
    ...record.works.flatMap(w=>w.items.filter(exact).map(i=>({...i,title:w.title}))),
    ...Object.values(record.practice).filter(exact),
    ...record.removed.filter(exact),
  ].filter(i=>i.done||i.wrong||i.hints||i.legacyStep);
}
function reviewLinks(t){
  if(!t||t.variant&&t.variant!=='original')return '';
  const materials=t.reviewLinks?.length?t.reviewLinks:reviewMaterials[t.id]?.links||[];
  const anchors=materials.flatMap(entry=>{
    let url;
    try{url=new URL(entry.url);}catch{return [];}
    if(url.protocol!=='https:')return [];
    return ['<a class="tag" href="'+h(url.href)+'" target="_blank" rel="noopener noreferrer">'+h(entry.label)+'</a>'];
  });
  return anchors.length?'<nav class="chips" aria-label="Разборы задачи">'+anchors.join('')+'</nav>':'';
}
function card(t) {
  const entry=inWeekly(t);
  const selected=selectedForHomework(t);
  const stats=historyRows(t);
  const fav=Boolean(record.favorites[favoriteKey(t)]);
  const marked=selected&&!entry?.done || record.works.some(work=>work!==weekly()&&assignedHomework(work)&&work.items.some(i=>matchesCard(i,t)&&!i.done));
  const completed=stats.filter(i=>i.done).length;
  const scored=stats.filter(i=>i.done&&!i.teacherMarked&&!i.selfReviewed&&(!i.imported||i.attemptsKnown));
  const clean=scored.filter(i=>!i.wrong&&!i.hints).length;
  const assisted=scored.length-clean;
  const archived=completed-scored.length;
  const flag=teacher()?action(marked?(assignmentDrafts.get(draftKey(t))?.marked?'ДЗ · черновик':'ДЗ назначено'):'ДЗ',
    'task-flag','home|'+t.cardId,marked?'primary assigned flag-button':'quiet flag-button','aria-pressed="'+Boolean(marked)+'"'):'';
  return '<article id="catalog-card-'+h(t.cardId)+'" class="panel task-card '+(marked?'marked':'')+'"><div class="card-controls">'+flag
    +'<span class="task-code">'+h(taskNumber(t))+'</span>'
    +action(fav?'★':'☆','favorite',t.cardId,'icon-button'+(fav?' starred':''),'aria-label="'+(fav?'Убрать из избранного':'В избранное')+'" aria-pressed="'+fav+'"')+'</div>'
    +'<div class="card-title"><strong>'+h(t.title)+'</strong></div>'
    +'<div class="chips">'+(marked&&(!teacher()||!selected||entry?.done)?'<span class="tag assigned">ДЗ назначено</span>':'')+taskTags(t)+'</div>'
     +action('Решено','task-flag','solved|'+t.cardId,solvedMark(t)?'primary':'quiet','aria-pressed="'+solvedMark(t)+'"')
    +'<div class="condition">'+t.question+'</div>'+(t.figure?'<div class="figure">'
      +([14,17].includes(num)?'<div class="note">Итоговый чертёж</div>':'')+t.figure+'</div>':'')
    +reviewLinks(t)+'<div class="card-bottom"><div class="actions">'+action(teacher()?'Открыть задачу':'Открыть','practice',t.cardId,'primary')
    +(teacher()&&t.answer!==null?'<span class="answer-key">Ответ '+h(String(t.answer).replace('.',','))+'</span>':'')+'</div>'
    +(teacher()?'<div class="actions task-stats">'+(bankMode?action('Изменить JSON','bank-json',t.cardId):'')
      +action('В архив','bank-confirm','archive|'+t.id)+action('Удалить','bank-confirm','delete|'+t.id)+'</div>':'')
    +(teacher()?'<div class="task-stats"><span class="tag green">С первого раза · '+clean+'</span><span class="tag orange">С ошибками или подсказкой · '+assisted+'</span>'+(archived?'<span class="tag slate">Без проверки попыток · '+archived+'</span>':'')+'</div><details><summary>История · '+completed+' решено</summary><p class="note">Попыток '+stats.length+'</p>'+stats.slice(0,8).map(i=>'<p class="note">'+h(i.title||(i.imported?'Старый прогресс':'Тренировка'))+' · '+(i.done?'решено':'начато')+(i.imported&&!i.attemptsKnown?'':' · ошибок '+i.wrong)+(i.hints?' · с подсказкой':'')+(i.partsTotal?' · частей '+i.partsSolved+'/'+i.partsTotal:'')+'</p>').join('')+'</details>':'')+'</div></article>';
}
function renderCardList() {
  const list=$('#card-list');
  if(!list) return;
  const visible=filterTasks(),filtered=Object.entries(filter).some(([key,value])=>key!=='limit'&&Boolean(value));
  const one=!teacher()||lesson;
  list.classList.toggle('single-task-catalog',one);
  catalogIndex=Math.min(catalogIndex,Math.max(visible.length-1,0));
  const shown=one?visible.slice(catalogIndex,catalogIndex+1):filtered?visible:visible.slice(0,filter.limit);
  const topics=[...new Set(shown.map(t=>t.topic))];
  const total=$('#card-filter-count');
  if(total)total.textContent='Найдено задач: '+visible.length;
  const orderedAcrossTopics=num===19&&topics.length>1;
  list.innerHTML=(orderedAcrossTopics?'<div class="card-grid">'+shown.map(card).join('')+'</div>':topics.map(topic=>'<section class="task-section"><h2>'+h(topic)+' <span>'+shown.filter(t=>t.topic===topic).length+'</span></h2><div class="card-grid">'
    +shown.filter(t=>t.topic===topic).map(card).join('')+'</div></section>').join(''))
    +(one&&visible.length?'<nav class="actions catalog-navigation" aria-label="Задачи по фильтру">'
      +action('← Назад','catalog-step','-1','quiet',catalogIndex<=0?'disabled':'')
      +'<span class="note">'+(catalogIndex+1)+' из '+visible.length+'</span>'
      +action('Далее →','catalog-step','1','primary',catalogIndex>=visible.length-1?'disabled':'')+'</nav>':'')
    +(!one&&shown.length<visible.length?'<div class="load-more">'+action('Показать ещё · '+(visible.length-shown.length),'more')+'</div>':'')
    +(!shown.length?'<div class="empty">Задачи по этим фильтрам не найдены.</div>':'');
  typeset(list);
}
function workRow(w) {
  const s=status(w),open=teacher()||openable(w);
  const assigned=assignedHomework(w);
  return '<article class="panel work-card'+(assigned?' has-assignment':'')+'"><div class="work-head"><div><div class="chips">'+tag(s)+'</div><h2>'+h(w.title)+'</h2><p>'
    +count(w)+' из '+w.items.length+' решено'+(w.opens&&s==='Предстоящее ДЗ'?' · Откроется '+h(fmtDate(w.opens)):'')+(w.due?' · Срок '+h(fmtDate(w.due)):'')+'</p></div>'
    +'<div class="actions">'+(open?action(teacher()||w.state!=='assigned'?'Посмотреть':count(w)?'Продолжить':'Открыть','open-work',w.id,'primary'+(assigned?' assigned':'')):'')
    +(w.items.length?reportButton(w):'')
    +(teacher()&&w.state==='draft'?action('Назначить','approve',w.id):'')
    +(teacher()&&w.state==='assigned'?action('Даты','dates',w.id):'')
    +(teacher()&&w.kind==='homework'&&w.state==='assigned'&&profiles.some(p=>p.id!==studentId)?action('Назначить другому','copy-homework',w.id):'')
    +(teacher()?action(w.state==='archived'?'Восстановить':api.local&&assigned?'Закрыть ДЗ':'В архив',w.state==='archived'?'restore':'archive',w.id):'')
    +(teacher()&&w.state==='archived'?action('Удалить','confirm-delete-work',w.id):'')+'</div></div></article>';
}
function renderWorks() {
  const archive=record.works.filter(w=>w.state==='archived');
  const current=record.works.filter(w=>w.state!=='archived');
  shell((teacher()?pupilSelect():'')+title(teacher()?'Работы ученика':'Моё ДЗ',teacher()?info.name:app().name)
    +'<section class="work-list">'+(current.map(workRow).join('')||'<div class="empty">Здесь появятся назначенные работы.</div>')+'</section>'
    +'<details class="archive"><summary>Архив · '+archive.length+'</summary><div class="work-list">'+(archive.map(workRow).join('')||'<div class="empty">Архив пока пуст.</div>')+'</div></details>');
}
async function enterWork(w,update=true) {
  tab='exercise';workId=w.id;practiceId='';current=null;nativeExpanded=false;
  filter={query:'',topic:'',kind:'',source:'',type:'',method:'',difficulty:'',home:'yes',favorite:'',solved:'',limit:32};
  const first=w.items.find(i=>!i.done)||w.items[0];
  if(first) await selectItem(first.id);
  if(update) route();
}
async function showAssignments(update){
  const assigned=record.works.filter(outstanding);
  tab='works';
  if(api.pages&&assigned.length===1&&openable(assigned[0]))await enterWork(assigned[0],update);
}
function reportButton(w){
  return action('Отчёт учителю','download-report',w.id,count(w)===w.items.length?'primary':'');
}
let reportSelection=null;
function reportShortcut(){
  const active=work();
  return active?.items.length?reportButton(active):action('Отчёт учителю','report-list',num);
}
async function reportList(reportNum){
  if(!studentId||!apps.some(entry=>entry.num===reportNum&&entry.file))return;
  const pupil=studentId;
  const [results,catalog]=reportNum===num&&record
    ?[{info,record},{tasks}]
    :await Promise.all([api.call('read',{num:reportNum,studentId:pupil,lesson}),
      api.call('catalog',{num:reportNum,studentId:pupil,lesson})]);
  if(pupil!==studentId)return;
  const works=results.record.works.filter(w=>w.items.length&&w.state!=='draft');
  const context={reportNum,pupil,reportName:results.info.name,reportTasks:catalog.tasks};
  if(works.length===1){reportFor(works[0],context);return;}
  if(!works.length){dialog('Отчёт учителю','<p>Для этого номера пока нет назначенных работ.</p>');return;}
  reportSelection={works,context};
  dialog('Выберите работу для отчёта','<div class="work-list">'+works.map(w=>
    '<div class="panel context"><div><strong>'+h(w.title)+'</strong><p class="note">'+h(status(w))+' · '+count(w)+' / '+w.items.length+'</p></div>'
    +action('Открыть отчёт','report-picked',w.id)+'</div>').join('')+'</div>');
}
function reportFor(w,{reportNum=num,pupil=studentId,reportName=info.name,reportTasks=tasks}={}){
  if(!w)return;
  const snapshot={format:'ege-pupil-report-v1',studentId:pupil,num:reportNum,workId:w.id,
    items:w.items.map(i=>({id:i.id,taskId:i.taskId,variant:i.variant,nativeRevision:i.nativeRevision,
      penaltyOf:i.penaltyOf,done:i.done,wrong:i.wrong,hints:i.hints,selfReviewed:i.selfReviewed,usedFormula:i.usedFormula,usedSolution:i.usedSolution,
      answer:i.answers?.findLast(a=>a.ok)?.answer,attempts:i.answers?.filter(a=>!a.ok).slice(0,30).map(a=>a.answer)}))};
  const lines=[reportName+' · '+apps.find(entry=>entry.num===reportNum).name,w.title,'Решено '+count(w)+' из '+w.items.length,''];
  w.items.forEach((item,index)=>{
    const task=reportTasks.find(t=>t.id===item.taskId&&t.variant===item.variant);
    const answer=snapshot.items[index].answer;
    const helped=Boolean(item.hints||item.usedFormula||item.usedSolution);
    const started=Boolean(item.wrong||helped||item.answers?.length);
    const [tone,emoji,result]=item.teacherMarked?['teacher','🔵','Отмечено учителем']
      :item.selfReviewed?['reviewed','🟣','Разобрано учеником']
      :item.done&&helped?['assisted','🟠','Решено с помощью']
      :item.done&&item.wrong?['assisted','🟠','Решено после ошибок']
      :item.done?['good','🟢','Решено с первого раза']
      :started?['started','🟡','Начато']:['pending','🔴','Не начато'];
    const parentNum=w.items.findIndex(i=>i.id===item.penaltyOf);
    lines.push({tone,text:emoji+' '+(index+1)+'. '+(task?'№ '+task.number+' · '+task.title+' · ':'')+result
      +', ошибок '+(item.wrong||0)+', обращений к помощи '+(item.hints||0)
      +(item.usedFormula?' · открывались формулы':'')+(item.usedSolution?' · открывался разбор':'')
      +(answer?', ответ '+answer:'')+(parentNum>=0?' · Штрафная к задаче '+(parentNum+1):'')});
    if(snapshot.items[index].attempts?.some(Boolean))lines.push('Ответы с ошибками: '+snapshot.items[index].attempts.filter(Boolean).join(', '));
  });
  activeReport={snapshot,lines};
  dialog('Отчёт по работе','<div class="actions">'+action('Открыть PDF','report-pdf-open')+action('Скачать PDF','report-pdf')
    +action('Скопировать данные для учителя','report-copy')+'</div><div class="report-preview">'
    +lines.map(line=>{
      const {tone,text}=typeof line==='string'?{text:line}:line;
      return '<p'+(tone?' class="report-result '+tone+'"':'')+'>'+h(text)+'</p>';
    }).join('')+'</div>');
}
async function reportAction(name){
  if(!activeReport)return;
  if(name==='report-copy'){
    const value=JSON.stringify(activeReport.snapshot);
    try{await navigator.clipboard.writeText(value);flash('Данные скопированы.');}
    catch{
      dialog('Данные для учителя','<textarea class="report-data" readonly aria-label="Данные отчёта">'+h(value)+'</textarea>');
      $('.report-data').focus();$('.report-data').select();
    }
    return;
  }
  const link=document.createElement('a'),url=URL.createObjectURL(window.CabinetReport.pdf(activeReport.lines));
  link.href=url;
  if(name==='report-pdf-open'){link.target='_blank';link.rel='noopener';}
  else link.download='Отчёт ЕГЭ № '+activeReport.snapshot.num+'.pdf';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),120000);
}
async function selectItem(id) {
  itemId=id;feedback=help='';helpWasSolution=false;
  const w=work();
  if(!w) return;
  const i=w.items.find(x=>x.id===id);
  if(!i) return;
  current=(teacher()?await get('teacher-question',{workId,itemId}):await change('open',{workId,itemId})).question;
  if(num===14&&current&&!current.legacy&&!current.json)focusView=true;
}
function exerciseItem() {
  return work()?.items.find(i=>i.id===itemId) || record.practice[practiceId];
}
async function openPractice(t){
  resetExercise();trainerTask=t.cardId;nativeExpanded=true;tab='exercise';practiceId=favoriteKey(t);
  current=(await change('open',{taskId:t.id,variant:t.variant})).question;
  if(num===14&&current&&!current.legacy&&!current.json)focusView=true;
}
async function firstPractice(){
  const first=tasks.find(t=>!solvedMark(t))||tasks[0];
  if(first)await openPractice(first);else tab='native';
}
function visibleTrainerTasks(){return filterTasks(work());}
function activeTrainerCard(){
  return teacher()&&tab==='native'?(lessonChoice()?.task.cardId||trainerTask||tasks[0]?.cardId):trainerTask;
}
function taskNavigation(){
  const w=work();
  const list=trainerNavigationRows();
  const active=w?itemId:activeTrainerCard();
  const key=w?'id':'cardId';
  const actionName=w?'item':'trainer-task';
  const index=list.findIndex(row=>row[key]===active);
  const previous=index>0?list[index-1]:null;
  const next=list[index+1];
  return '<nav class="actions task-navigation" aria-label="Переход между задачами">'
    +action('← Назад',actionName,previous?.[key]||'','quiet',previous?'':'disabled')
    +action('Далее →',actionName,next?.[key]||'','primary',next?'':'disabled')+'</nav>';
}
function activeTaskTags(){
  const row=work()?.items.find(item=>item.id===itemId);
  const task=row?tasks.find(t=>t.id===row.taskId&&t.variant===row.variant):tasks.find(t=>t.cardId===activeTrainerCard());
  const metadata=task||current;
  const tags=taskTags(metadata&&teacher()&&tab==='native'&&lessonChoice()?.fallback?{...metadata,kind:'a'}:metadata);
  if(!task)return tags;
  const mark=cardStatus(task);
  if(row){mark.hw=assignedHomework(work())&&!row.done;mark.done=row.done;}
  return tags+(!teacher()&&mark.hw?'<span class="tag assigned">ДЗ назначено</span>':'')+(!teacher()?'<span class="note">Ваши метки</span>':'')+taskFlagButtons(task);
}
function mountLessonCardFlags(){
  const frame=$('#native-frame'),container=$('#task-meta');
  const showFlags=num===14||teacher()&&lesson;
  const showSources=inlineSourceTrainers.has(num)&&!focusView;
  if((!showFlags&&!showSources)||!frame||(num!==14&&!container)||!nativeSession||nativeSession.opened!==nativeSession.opening)return;
  const doc=frame.contentDocument;
  const card=tab==='exercise'&&current?tasks.find(t=>t.id===current.id&&t.variant===current.variant):activeCard();
  const task=tab==='exercise'&&current?current:card;
  const workArea=doc?.querySelector('#work')||doc?.querySelector('#app')||doc?.querySelector('#main');
  if(!task||!workArea)return;
  const condition=[14,17].includes(num)?workArea.querySelector('#condition'):null;
  const match=condition||workArea.querySelector('.statement-card,.taskcard,.task-head,.card.cond,.card.review,.card:has(.task)')||workArea.querySelector(':scope > :not(.cabinet-lesson-flags)');
  if(!match||!workArea.getClientRects().length)return;
  const inline=num===14?match.querySelector('.condside'):null;
  let element=inline?.querySelector('.cabinet-lesson-flags')||(match.previousElementSibling?.classList.contains('cabinet-lesson-flags')?match.previousElementSibling:null);
  if(!element){
    element=doc.createElement('div');element.className='cabinet-lesson-flags';
    if(inline)inline.append(element);else match.before(element);
    element.addEventListener('click',event=>{
      const control=event.target.closest('button[data-action="task-flag"]');
      if(!control)return;
      event.preventDefault();run(()=>handle('task-flag',control.dataset.value),control);
    });
  }
  const markup=(showFlags?taskFlagButtons(card):'')+
    (showSources?'<div class="cabinet-task-sources" aria-label="Источник задания">'+sourceBadges(task)+'</div>':'');
  if(element.dataset.markup!==markup){element.dataset.markup=markup;element.innerHTML=markup;}
  if(showFlags)container?.querySelector('.flag-actions')?.setAttribute('hidden','');
  if(showSources)container.querySelectorAll('.tag[class*="source-"]').forEach(node=>{node.hidden=true;});
}
function trackLessonCardFlags(session){
  if((num!==14&&!inlineSourceTrainers.has(num)&&(!teacher()||!lesson))||session?.observer)return;
  const doc=$('#native-frame')?.contentDocument;
  if(!doc?.body)return;
  session.observer=new MutationObserver(()=>{
    if(nativeSession!==session){session.observer.disconnect();return;}
    mountLessonCardFlags();
  });
  session.observer.observe(doc.body,{childList:true,subtree:true});
  mountLessonCardFlags();
}
function updateTaskTags(){
  const target=$('#task-meta');
  if(target)target.innerHTML=activeTaskTags();
  mountLessonCardFlags();
}
function updateTaskNavigation(){
  const target=$('#task-navigation');
  if(target)target.innerHTML=taskNavigation();
}
function taskStepLabel(number,dz,done,fav=false){
  return h(number)+(dz?' <span class="task-dz-badge" aria-hidden="true">ДЗ</span>':'')
    +(done?' <span aria-label="Решено">✓</span>':'')+(fav?' <span aria-label="Избранное">★</span>':'');
}
function renderWorkSteps(w){
  const topicFor=row=>tasks.find(t=>t.id===row.taskId)?.topic;
  const topics=[...new Set(w.items.map(topicFor))];
  const progress=Math.round(count(w)/Math.max(w.items.length,1)*100);
  return '<nav class="step-numbers" aria-label="Задачи этой работы">'+w.items.map((row,index)=>{
    const tone=Math.max(topics.indexOf(topicFor(row)),0)%5;
    const dz=assignedHomework(w)&&!row.done&&!row.penaltyOf;
    const label=(row.penaltyOf?'Штрафная задача ':'Задача ')+(index+1)+(dz?', назначено ДЗ':'')+(row.done?', решено':'');
    return action(taskStepLabel(String(index+1)+(row.penaltyOf?' · Ш':''),dz,row.done),'item',row.id,
      'step step-'+tone+(row.penaltyOf?' penalty':'')+(dz?' has-dz':'')+(row.id===itemId?' active':'')+(row.done?' done':''),
      'aria-label="'+label+'"'+(row.id===itemId?' aria-current="step"':''));
  }).join('')+'</nav>'+(w.items.some(row=>row.penaltyOf)?'<p class="note">Ш — штрафная задача для отработки</p>':'')
    +'<div class="work-progress" role="progressbar" aria-label="Выполнено" aria-valuenow="'+progress
    +'"><span style="width:'+progress+'%"></span></div>';
}
function nextPractice(){
  const matching=visibleTrainerTasks();
  const index=matching.findIndex(t=>t.cardId===trainerTask);
  return [...matching.slice(index+1),...matching.slice(0,Math.max(index,0))].find(t=>!solvedMark(t));
}
function postNative(type,data={}) {
  const frame=$('#native-frame');
  if(frame?.contentWindow) frame.contentWindow.postMessage({type,...data},location.origin);
}
function nativeTaskFlags(){
  return Object.fromEntries(tasks.filter(t=>t.variant==='original').map(t=>[t.id,cardStatus(t)]));
}
function planimetryBoardNavigation(){
  const w=work();
  return {
    active:w?itemId:activeTrainerCard(),
    rows:trainerNavigationRows().map(row=>w
      ?{key:row.id,taskId:row.taskId}
      :{key:row.cardId,taskId:row.id}),
  };
}
function syncPlanimetryBoard(){
  if(num===17)postNative('cabinet-board-navigation',{navigation:planimetryBoardNavigation()});
}
function syncNativeFlags(){
  if(num)postNative('cabinet-flags',{flags:nativeTaskFlags()});
  syncPlanimetryBoard();
}
function sendNative() {
  const frame=$('#native-frame');
  if(!frame || !nativeSession?.ready || frame.dataset.token!==nativeSession.token)return;
  const opening=nativeSession.opening=(nativeSession.opening||0)+1;
  frame.classList.add('native-pending');
  $('#native-notice').textContent='';
  const w=work(),i=exerciseItem();
  const managed=Boolean(tab==='exercise'&&current&&!current.legacy&&i);
  const locked=Boolean(managed&&((teacher()&&!lesson)||i.done||w&&w.state!=='assigned'));
  const selected=tasks.find(t=>t.cardId===trainerTask)||(num===13&&!managed?visibleTrainerTasks()[0]:null);
  if(num===13&&!managed){
    if(!selected){
      frame.classList.remove('native-pending');
      $('#native-notice').textContent='Нет задач для показа.';
      return;
    }
    trainerTask=selected.cardId;
  }
  const managedTask=num===13&&managed?tasks.find(t=>t.id===current.id&&t.variant===current.variant):null;
  postNative('cabinet-open',{
    token:nativeSession.token,opening,role:teacher()&&!lesson?'teacher':'student',isTeacher:teacher(),geometryFocus:focusView,materials:reviewMaterials,name:info.name,
    taskId:managed?current.id:selected?.id||'',displayNumber:managed?(managedTask?.number??current.number):selected?.number,vars:managed?current.vars:selected?.vars||null,variant:managed?current.variant:selected?.variant,
    preview:!managed&&Boolean(selected?.vars&&selected.variant!=='original'),
    autoCalc:teacher()||record.permissions?.autoCalc!==false,size:sessionStorage.getItem('ege-inequality-size'),
    title:w?.title||'Тренировка',managed,locked,focus:managed,
    flags:nativeTaskFlags(),boardNavigation:num===17?planimetryBoardNavigation():null,boardCanComplete:num===17&&Boolean((!teacher()||lesson)&&current?.reviewMode&&!i?.done),
    state:i?{wrong:i.wrong,hints:i.hints,done:i.done,answer:i.answers.findLast(a=>a.ok)?.answer||'',
      bad:i.answers.filter(a=>!a.ok).slice(-10).map(a=>a.answer)}:null,
  });
}
async function applyTrainerFilter(){
  catalogIndex=0;
  if(!work()){tab='cards';focusView=false;render();return;}
  const visible=visibleTrainerTasks();
  const keys=new Set(visible.map(favoriteKey));
  const options=work().items.filter(i=>keys.has(favoriteKey({id:i.taskId,variant:i.variant})));
  if(options.length&&!options.some(i=>i.id===itemId)){await selectItem(options[0].id);render();}
  const exercise=$('#native-frame')||$('#main section.exercise');
  let notice=$('#native-notice')||$('#filtered-work-notice');
  if(exercise){
    exercise.hidden=!options.length;
    if(!notice&&exercise.hidden){
      notice=document.createElement('p');notice.id='filtered-work-notice';notice.setAttribute('role','status');exercise.before(notice);
    }
  }
  if(notice)notice.textContent=options.length?'':'В этой работе нет задач по выбранным фильтрам.';
  renderNativeSidebar();updateTaskNavigation();syncPlanimetryBoard();
}
const trainerScroll=new Map();
const renderedTrainerMenus=new WeakMap();
function scrollTrainerSidebar(event){
  const panel=event.currentTarget;
  const mode=event.deltaMode;
  if(!event.cancelable||event.defaultPrevented||event.ctrlKey||event.shiftKey||
      !event.deltaY||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
  const delta=event.deltaY*(mode===1?16:mode===2?panel.clientHeight:1);
  const position=panel.scrollTop;
  const max=Math.max(0,panel.scrollHeight-panel.clientHeight);
  const next=Math.max(0,Math.min(max,position+delta));
  event.preventDefault();
  panel.scrollTop=next;
  const rest=delta-(panel.scrollTop-position);
  if(Math.abs(rest)>=1)window.scrollBy({top:rest,behavior:'instant'});
}
function rememberStereoSidebar(){
  const panel=$('#trainer-side');
  if(num===14&&panel?.dataset.scrollKey&&panel.getClientRects().length)trainerScroll.set(panel.dataset.scrollKey,panel.scrollTop);
}
function renderNativeSidebar(){
  const panel=$('#trainer-side');
  if(!panel)return;
  const key=studentId+':'+num;
  const panelVisible=()=>!panel.hidden&&panel.getClientRects().length>0;
  const previousScroll=panel.dataset.scrollKey===key&&panelVisible()?panel.scrollTop:trainerScroll.get(key)||0;
  const changedMenu=panel.dataset.scrollKey!==key;
  if(!panel.dataset.scrollKey)panel.addEventListener('wheel',scrollTrainerSidebar,{passive:false});
  if(changedMenu){
    panel.dataset.scrollKey=key;
    panel.onscroll=()=>{if(panelVisible())trainerScroll.set(key,panel.scrollTop);};
  }
  const grouped=[...new Set(tasks.map(t=>t.topic))];
  const seen=new Set(tasks.filter(solvedMark).map(task=>task.id+'|'+task.variant));
  const matching=visibleTrainerTasks();
  const activeWork=work();
  const activeCard=activeTrainerCard();
  const activeItem=activeWork?.items.find(i=>i.id===itemId);
  const activeEntry=num===14&&tasks.find(t=>activeItem
    ?t.id===activeItem.taskId&&t.variant===activeItem.variant
    :t.cardId===activeCard);
  const menuTasks=activeEntry&&!matching.includes(activeEntry)?[...matching,activeEntry]:matching;
  const currentWeek=weekly();
  const theoryTools=(num===14?[]:nativeTools).filter(tool=>/теори|памят|сцен|визуал|дети по кругу|распределение по группам|кубик|дерево вероятност/i.test(tool.label));
  
  const returningToMenu=num===14&&panel.hidden&&!focusView;
  panel.hidden=focusView;
  panel.parentNode.classList.toggle('with-sidebar',!panel.hidden);
  if(panel.hidden)return;
  const markup='<header class="trainer-side-head"><strong>Решено '+tasks.filter(t=>seen.has(t.id+'|'+t.variant)).length+' из '+tasks.length+'</strong><p class="note" role="status">Найдено задач: '+matching.length+'</p></header>'
    +'<div class="trainer-filters"><label>Вариант<select id="trainer-kind"><option value="">Все</option><option value="p" '+(filter.kind==='p'?'selected':'')+'>Прототипы</option><option value="a" '+(filter.kind==='a'?'selected':'')+'>Аналоги</option></select></label>'
    +'<label>Источник<select id="trainer-source">'+sourceOptions(filter.source)+'</select></label>'
     +((num===6||num===7)?'<div class="actions">'+action('Банк задач','cards')+'</div>':'')+extraFilters('trainer')+'</div>'+statusSwitches(filter,'lesson-status')+(teacher()?'<div class="actions">'+bulkFlagControl()+'</div>':'')+(!matching.length?'<p class="note">Задачи по этим фильтрам не найдены.</p>':'')
    +grouped.map((topic,index)=>{
      const entries=menuTasks.filter(t=>t.topic===topic);
      if(!entries.length)return '';
      const currentTopic=tasks.find(t=>t.cardId===activeCard)?.topic===topic;
      const theory=(num<13||num===15||currentTopic&&theoryTools.length?action('Теория','native-theory',entries[0].id):'')+((num===6||num===7)?action('Тест','native-section-test',entries[0].id):'')+(num!==10&&currentTopic&&theoryTools.length?
        '<details class="trainer-theory"><summary>Формулы и сцены</summary><div class="actions">'
          +theoryTools.map(tool=>action(h(tool.label),'native-tool',tool.id)).join('')+'</div></details>':'');
      return '<section class="trainer-group step-'+index%5+'"><h2>'+h(topic)+'</h2>'+theory+'<div class="step-numbers">'+entries.map(t=>{
        const row=activeEntry===t&&activeItem||activeWork?.items.find(i=>i.taskId===t.id&&i.variant===t.variant);
        const done=row?row.done:seen.has(t.id+'|'+t.variant);
        const draft=teacher()&&api.local?assignmentDrafts.get(draftKey(t)):null;
        const assigned=record.works.some(w=>assignedHomework(w)&&(w!==currentWeek||draft?.marked!==false)
          &&w.items.some(i=>matchesCard(i,t)&&!i.done));
        const dz=assigned||draft?.marked||(!teacher()&&personalMark(t));
        const detail=assigned?' · ДЗ назначено':draft?.marked?' · ДЗ в черновике':'';
        const active=activeWork?row?.id===itemId:activeCard===t.cardId;
        const number=num===13?t.number:String(t.sourceMeta?.sequence??t.number)+(t.kind==='a'&&!/[аa]$/i.test(t.number)?'а':'');
        return action(taskStepLabel(number,dz,done,record.favorites[favoriteKey(t)]),row?'item':'trainer-task',row?.id||t.cardId,
          'step step-'+index%5+(active?' active':'')+(dz?' has-dz':''),
          'title="'+h(t.title+detail)+'" aria-label="'+h(number+' '+t.title+detail)+'"'+(active?' aria-current="step"':''));
      }).join('')+'</div></section>';
    }).join('');
  if(renderedTrainerMenus.get(panel)!==markup){
    panel.innerHTML=markup;
    renderedTrainerMenus.set(panel,markup);
    panel.scrollTop=previousScroll;
  }else if(changedMenu||returningToMenu){
    panel.scrollTop=previousScroll;
  }
  if(returningToMenu){
    const active=panel.querySelector('[aria-current="step"]');
    if(active){
      const menu=panel.getBoundingClientRect(), selected=active.getBoundingClientRect();
      const top=menu.top+panel.clientTop, bottom=top+panel.clientHeight;
      if(selected.top<top)panel.scrollTop+=selected.top-top;
      else if(selected.bottom>bottom)panel.scrollTop+=selected.bottom-bottom;
    }
  }
  trainerScroll.set(key,panel.scrollTop);
}
function nativeToolbar(){
  return (num!==1&&(teacher()||record.permissions?.autoCalc!==false)?action('Калькулятор','calculator'):'')
    +(num===15?'<label class="inline">Размер <select id="outer-native-size" aria-label="Размер шрифта">'
      +[['small','А−'],['medium','А'],['large','А+']].map(([value,label])=>'<option value="'+value+'" '+((sessionStorage.getItem('ege-inequality-size')||'medium')===value?'selected':'')+'>'+label+'</option>').join('')
      +'</select></label>'+action('Тема','native-theme','','quiet','aria-label="Светлая или тёмная тема"'):'');
}
function lessonChoice(){
  if(!lessonTask)return null;
  const candidates=tasks.filter(t=>t.id===lessonTask.id);
  const original=candidates.find(t=>t.variant==='original');
  if(lessonTask.prototype||!lessonTask.vars)return original?{task:original,fallback:false}:null;
  const key=vars=>JSON.stringify(Object.entries(vars).sort(([a],[b])=>a.localeCompare(b)));
  const exact=candidates.find(t=>t.vars&&key(t.vars)===key(lessonTask.vars));
  if(exact)return {task:exact,fallback:false};
  return original?{task:original,fallback:true}:null;
}
function updateLessonButton(){
  const target=$('#lesson-homework');
  if(!target)return;
  const choice=lessonChoice();
  if(!choice){
    target.innerHTML=action('Добавить в ДЗ','lesson-homework','','quiet','disabled')+'<span class="note">Откройте задачу</span>';
    return;
  }
  const {task,fallback}=choice;
  const selected=selectedForHomework(task);
  const label=selected?'Снять отметку ДЗ':fallback?'Добавить прототип в ДЗ':'Добавить в ДЗ';
  target.innerHTML=action(label,'lesson-homework',task.cardId,selected?'primary assigned':'primary',
    inWeekly(task)?.done?'disabled':'aria-pressed="'+selected+'"')
    +'<span class="note">ДЗ для '+h(info.name)+' · № '+h(task.number)+'</span>';
}
function reviewControl(){
  return num!==14&&(!teacher()||lesson)&&current?.reviewMode&&!exerciseItem()?.done
    ?action('Отметить выполненной','review-complete','','primary'):'';
}
function updateNativeBar(){
  rememberStereoSidebar();
  document.body.classList.toggle('focus-view',focusView);
  const top=$('#native-controls');
  if(!top)return;
  postNative('cabinet-geometry',{focus:focusView});
  if(num===14){
    top.classList.toggle('geometry-compact-bar',focusView);
    const w=work();
    top.innerHTML='<div class="stereo-main-tools"><div class="actions">'+action('На доску','board')+printControl()
      +action(focusView?'Вернуть меню':'Без меню','focus-view','','quiet')+action('Теория','stereo-theory','','primary')
      +action('Тема','stereo-theme','','quiet','aria-label="Светлая или тёмная тема"')+'</div>'
      +(focusView?'':taskNavigation())+'</div>'+(w&&!focusView?renderWorkSteps(w):'');
    mountLessonCardFlags();
    return;
  }
  if(focusView&&num===17){
    top.classList.add('geometry-compact-bar');
    top.innerHTML=action('На доску','board')+printControl()+action(num===17&&$('#native-frame')?.contentDocument?.querySelector('#quadBoard[open]')?'К списку задач':'Вернуть меню','focus-view','','quiet')+reportShortcut()
      +'<div class="chips">'+taskTags(current||activeCard())+'</div>';
    return;
  }
  top.classList.remove('geometry-compact-bar');
  const w=work();
  if(!w){
    top.innerHTML='<div class="strip-head"><div class="actions">'+action('На доску','board')+printControl()+action(focusView?'Вернуть меню':'Без меню','focus-view')+nativeToolbar()+reviewControl()+reportShortcut()
      +(teacher()&&api.local&&!lesson?'<div class="actions" id="lesson-homework"></div>':'')+'</div>'
      +'</div>'
      +'<div class="task-strip-tools"><div id="task-meta" class="chips">'+activeTaskTags()+'</div><div id="task-navigation">'+taskNavigation()+'</div></div>'+(num===19?reviewLinks(current||activeCard()):'');
    updateLessonButton();mountLessonCardFlags();
    return;
  }
  top.classList.toggle('has-assignment',assignedHomework(w));
  const allDone=w.items.length>0&&count(w)===w.items.length;
  const penalties=w.items.some(row=>row.penaltyOf);
  top.innerHTML=(!teacher()&&allDone?'<p class="work-complete" role="status">'+(penalties?'ДЗ завершено. Все основные и штрафные задачи решены.':'Работа завершена. Все задачи решены.')+'</p>':'')
    +'<div class="strip-head"><div><strong>'+h(w.title)+'</strong> <span class="note">'+count(w)+' / '+w.items.length+(w.due?' · Срок '+h(fmtDate(w.due)):'')+'</span> '+tag(status(w))+'</div><div class="actions">'
     +action(focusView?'Вернуть меню':'Без меню','focus-view')
    +action('На доску','board')+printControl()+nativeToolbar()
    +reviewControl()
    +(w.items.length?reportButton(w):'')
    
    +action('К списку работ','works')+'</div></div>'+renderWorkSteps(w)
    +'<div class="task-strip-tools"><div id="task-meta" class="chips">'+activeTaskTags()+'</div><div id="task-navigation">'+taskNavigation()+'</div></div>'+(num===19?reviewLinks(current||activeCard()):'');
  mountLessonCardFlags();
}
function renderNative(){
  rememberStereoSidebar();
  const managed=Boolean(tab==='exercise'&&current&&exerciseItem());
  if(managed&&current.legacy){
    shell('<section class="panel exercise"><div id="native-controls"></div><h2>Вариант из первой пробной версии</h2><div class="condition">'
      +current.question+'</div><p class="note">Здесь сохранены условие и результат старого назначения. Для решения в полном тренажёре попросите учителя снять эту метку и назначить задачу заново.</p></section>');
    updateNativeBar();return;
  }
  if(num===17)focusView=true;
  const key=[num,studentId,teacher()?'t':'s',managed?workId:'',managed?itemId:'',managed?practiceId:'',managed?'task':'full'].join('/');
  const existing=$('#native-frame');
  if(!existing || nativeFrame!==existing || nativeSession?.key!==key){
    nativeSession?.observer?.disconnect();
    const token=crypto.randomUUID();
    nativeSession={token,key,num,studentId,workId:managed?workId:'',itemId:managed?itemId:'',
      practiceId:managed?practiceId:'',managed,busy:false,pending:null};
    const notice='<div id="native-notice" role="status"></div>';
    const iframe='<iframe id="native-frame" title="'+h(app().name)+'" data-token="'+token+'" class="native-frame native-pending"'
      +' src="native/'+num+'.html?'+(api.pages?'ephemeral=1':'profile='+encodeURIComponent((teacher()?'teacher-':'')+studentId))+(nativeAssetRevision?'&v='+encodeURIComponent(nativeAssetRevision):'')+'"></iframe>';
    if(num===17)shell('<section id="plan17-host" aria-label="Доска ЕГЭ №17">'+notice
      +'<p class="plan17-loading" role="status">Открываем доску…</p>'+iframe+'</section>');
    else shell('<section id="native-controls" class="panel work-strip"></section>'+notice
      +'<div class="trainer-layout"><aside id="trainer-side" class="panel" aria-label="Темы и задачи" hidden></aside>'+iframe+'</div>');
    nativeFrame=$('#native-frame');
    nativeSession.practiceTask=managed&&!workId?current.id:'';
    nativeSession.practiceVariant=managed&&!workId?current.variant:'';
  }
  const frame=$('#native-frame');
  frame.classList.remove('expanded');
  if(existing===frame){
    if(managed)postNative('cabinet-lock',{locked:Boolean(exerciseItem()?.done||(work()&&work().state!=='assigned'))});
    postNative('cabinet-permissions',{autoCalc:teacher()||record.permissions?.autoCalc!==false});
    syncNativeFlags();
    if(num===17)postNative('cabinet-board-status',{canComplete:Boolean((!teacher()||lesson)&&current?.reviewMode&&!exerciseItem()?.done)});
  }
  updateNativeBar();
  renderNativeSidebar();
}
async function saveNative(session){
  if(session.busy)return;
  session.busy=true;
  try{
    while(session.pending){
      const progress=session.pending;
      session.pending=null;
      const result=await api.call('native-progress',{
        num:session.num,studentId:session.studentId,lesson,...(session.workId?{workId:session.workId,itemId:session.itemId}
          :{taskId:session.practiceTask,variant:session.practiceVariant}),...progress,
      });
      if(nativeSession!==session||!$('#native-frame'))continue;
      record=result.record;
      updateNativeBar();renderHeader();renderNativeSidebar();
      if(result.correct){
        postNative('cabinet-lock',{locked:true});
        const w=work();
        const index=w?.items.findIndex(i=>i.id===session.itemId);
        const visible=new Set(visibleTrainerTasks().map(t=>favoriteKey(t)));
        const next=w?[...w.items.slice(index+1),...w.items.slice(0,index)].find(i=>!i.done&&visible.has(favoriteKey({id:i.taskId,variant:i.variant})))
          :nextPractice();
        if(next) setTimeout(()=>{
          if(nativeSession!==session||tab!=='exercise'||itemId!==session.itemId||$('#dialog').open)return;
          run(async()=>{if(w)await selectItem(next.id);else await openPractice(next);render();});
        },950);
      }
    }
  }catch(error){flash(error.message);}
  finally{session.busy=false;}
}
window.addEventListener('message',event=>{
  const theory=$('#stereo-theory-frame');
  if(theory&&event.source===theory.contentWindow&&event.origin===location.origin&&event.data?.type==='stereo-theory-close'){
    $('#dialog').close();return;
  }
  const frame=$('#native-frame');
  if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin||!nativeSession)return;
  const msg=event.data;
  if(msg?.type==='native-ready'&&msg.num===num){nativeSession.ready=true;sendNative();return;}
  if(msg?.type==='native-stereo-theory'&&num===14){showStereoTheory(msg.scene);return;}
  if(msg?.token!==nativeSession.token)return;
  if(msg.type==='native-board-leave'&&num===17){
    tab=work()?'works':'cards';focusView=false;resetExercise();route({keep:true});render();
  }else if(msg.type==='native-board-complete'&&num===17&&(!teacher()||lesson)&&current?.reviewMode&&!exerciseItem()?.done){
    run(async()=>{
      try{await handle('review-complete','');render();}
      finally{postNative('cabinet-board-status',{canComplete:Boolean((!teacher()||lesson)&&current?.reviewMode&&!exerciseItem()?.done)});}
    });
  }else if(msg.type==='native-board-select'&&num===17){
    const row=planimetryBoardNavigation().rows.find(row=>row.key===msg.key);
    if(!row)return;
    const inWork=Boolean(work());
    focusView=true;
    run(async()=>{
      await handle(inWork?'item':'trainer-task',row.key);
      if(inWork)render();
    });
  }else if(msg.type==='native-geometry-focus'){
    focusView=Boolean(msg.on);updateNativeBar();renderNativeSidebar();
    if(msg.board&&focusView){frame.scrollIntoView({block:'start'});postNative('cabinet-geometry',{focus:true});}
  }else if(msg.type==='native-opened'){
    if(msg.opening!==nativeSession.opening)return;
    nativeSession.opened=msg.opening;
    trackLessonCardFlags(nativeSession);
    mountLessonCardFlags();
    frame.classList.remove('native-pending');
  }else if(msg.type==='native-height'&&Number.isFinite(msg.height)){
    frame.style.height=Math.max(360,msg.height)+'px';
  }else if(msg.type==='native-solution'){
    const box=$('#dialog');
    if(box.open&&box.classList.contains('board-dialog'))showBoardHelp(msg.html);
    else dialog('Весь разбор','<div class="full-solution">'+msg.html+'</div>','reading-dialog');
  }else if(msg.type==='native-escape'){
    if($('#dialog').open)$('#dialog').close();
    else if(!msg.menuOnly){sendNative();updateNativeBar();}
    else if(focusView){focusView=false;updateNativeBar();renderNativeSidebar();}
  }else if(msg.type==='native-error'){
    if(msg.opening!==nativeSession.opening)return;
    $('#native-notice').textContent='Не удалось открыть задачу в тренажёре. '+msg.message;
  }else if(msg.type==='native-progress'&&(!teacher()||lesson)&&nativeSession.managed&&!exerciseItem()?.done){
    nativeSession.pending=msg.progress;void saveNative(nativeSession);
  }else if(msg.type==='native-homework'&&teacher()&&api.local&&num>=13&&tab==='native'){
    const task=tasks.find(t=>t.id===msg.taskId&&t.variant==='original');
    if(task)run(()=>handle('task-flag','home|'+task.cardId));
  }else if(msg.type==='native-lesson-task'&&teacher()&&api.local){
    lessonTask=msg.task;
    updateLessonButton();
    updateTaskTags();
    updateTaskNavigation();
    renderNativeSidebar();
  }else if(msg.type==='native-tools'&&Array.isArray(msg.tools)){
    const changed=JSON.stringify(nativeTools)!==JSON.stringify(msg.tools);
    nativeTools=msg.tools;
    if(changed){
      const details=$('.native-tools');
      if(details)details.outerHTML=nativeToolbar();
      renderNativeSidebar();
    }
  }
});
function renderExercise() {
  const w=work(),i=exerciseItem()||(!w&&teacher()&&current?.json?{done:false,wrong:0,hints:0}:null);
  if(!current||!i){tab=w?'works':'cards';render();return;}
  const editable=(!teacher()||lesson)&&!i.done&&(!w||w.state==='assigned');
  const calc=teacher()||record.permissions?.autoCalc!==false;
  const items=w?.items||[];
  const caption=w?.title||'Тренировка';
  shell('<section class="panel work-strip'+(w&&assignedHomework(w)?' has-assignment':'')+'"><div class="strip-head"><div><strong>'+h(caption)+'</strong> <span class="note">'+(w?count(w)+' / '+items.length+(w.due?' · Срок '+h(fmtDate(w.due)):''):'')+'</span>'
    +(w?' '+tag(status(w)):'')+'</div><div class="actions">'+action('На доску','board')+printControl()+action(focusView?'Вернуть меню':'Без меню','focus-view')
    +(calc?action('Калькулятор','calculator'):'')
    +reportShortcut()
    +action(w?'К списку работ':'К задачам',w?'works':'cards')+'</div></div>'
    +(w?renderWorkSteps(w):'')
    +'</section><div class="trainer-layout with-sidebar"><aside id="trainer-side" class="panel" aria-label="Темы и задачи"></aside><section class="panel exercise"><div class="exercise-title"><div><span class="number-mark tiny">'+h(current.number)+'</span></div>'
    +'<div class="chips">'+tag(current.topic)+activeTaskTags()+'</div></div>'
    +'<div class="condition">'+current.question+'</div>'+reviewLinks(current)+(current.figure?'<div class="figure">'+current.figure+'</div>':'')
    + (editable&&!current.reviewMode?'<form id="answer-form"><label>Ответ<input id="answer" name="answer" placeholder="Число или выражение" autocomplete="off" required maxlength="120"></label><button class="primary" type="submit">Проверить</button>'
      +(calc?action('Калькулятор','calculator'):'')+(current.steps?action(num===10?'Формулы':'Подсказка','hint'): '')+(current.hasSolution?action('Разбор','solution'):'')+'</form>':'')
    +(current.reviewMode?'<div class="actions">'+(current.hasSolution?action('Разбор','solution'):'')+reviewControl()+'</div>':'')
    +(i.done&&!teacher()&&!current.reviewMode&&current.hasSolution?'<div class="actions">'+action('Посмотреть разбор','solution')+'</div>':'')
    +(teacher()?'<div class="actions">'+(Number.isFinite(current.answer)&&!lesson?'<span class="note">Ответ '+h(String(current.answer).replace('.',','))+'</span>':'')
      +(w?.kind==='homework'&&w.state==='assigned'&&!i.done?action('Снять ДЗ','unmark-work',i.id):'')+'</div>':'')
    +'<p class="note">Ошибок: '+i.wrong+(i.hints?' · была подсказка':'')+'</p>'
    +(feedback?'<div id="feedback" role="status" class="feedback '+(i.done?'good':'bad')+'">'+h(feedback)+'</div>':'')
    +(help?'<div class="help"><div class="actions"><b>'+(helpWasSolution?'Разбор':num===10?'Формулы':'Подсказка')+'</b>'+action('Скрыть','hide-help')+'</div><div>'+help+'</div></div>':'')
    +'<div class="exercise-footer">'+taskNavigation()+'</div></section></div>');
  renderNativeSidebar();
  if(feedback&&editable) $('#answer')?.focus();
}
function showStereoTheory(scene=''){
  const reviewed=$('#native-frame')?.contentDocument;
  reviewed?.querySelector('[data-lesson="speak"][data-play-state="playing"]')?.click();
  const source=new URLSearchParams({theory:'1',ephemeral:'1',profile:(teacher()&&!lesson?'teacher-':'')+(studentId||'guest'),v:nativeAssetRevision});
  if(typeof scene==='string'&&scene)source.set('scene',scene);
  dialog('Теория · № 14','<iframe id="stereo-theory-frame" title="Интерактивный учебник по стереометрии" src="native/14.html?'+h(source)+'"></iframe>','stereo-theory-dialog');
  $('#dialog').setAttribute('aria-label','Теория стереометрии');
}
function dialog(title,content,mode="") {
  const box=$('#dialog');
  box.removeAttribute('aria-label');
  box.innerHTML='<header><h2>'+h(title)+'</h2>'+action('×','close','','quiet','aria-label="Закрыть"')+'</header>'+content;
  box.classList.remove('board-dialog','reading-dialog','worksheet-dialog','sibir-dialog','stereo-theory-dialog');
  if(mode)box.classList.add(mode);
  if(!box.open) box.showModal();
  typeset(box);
}
function showBoardHelp(html){
  let panel=$('#board-review');
  if(!panel){panel=document.createElement('section');panel.id='board-review';panel.className='help';$('#work-board').before(panel);}
  panel.innerHTML='<div class="actions">'+action('Скрыть разбор','board-hide-review')+'</div><div class="full-solution">'+html+'</div>';
  panel.hidden=false;typeset(panel);
}
const boardStrokes=new Map(),boardSizes=new Map();
let activeBoard=null;
function printControl(){return action('Печать заданий','worksheet');}
const worksheetFigures=new Map();
async function loadWorksheetFigures(){
  if(!api.pages)return {};
  if(!worksheetFigures.has(num)){
    const filename='figures/'+num+'.json?v='+encodeURIComponent(nativeAssetRevision);
    const pending=fetch(filename).then(response=>{
      if(!response.ok)throw new Error('Не удалось загрузить рисунки к задачам.');
      return response.json();
    });
    const section=num;
    worksheetFigures.set(section,pending);
    pending.catch(()=>worksheetFigures.delete(section));
  }
  return worksheetFigures.get(num);
}
function exerciseTask(){
  if(tab==='exercise')return current;
  if(tab==='native')return activeCard();
  return null;
}
function taskContent(task,figures){
  const figure=task.figure??figures[task.id]?.[task.variant];
  return '<div class="task-statement">'+task.question+'</div>'
    +(figure?'<div class="task-illustration">'+figure+'</div>':'');
}
async function worksheet(){
  const isSecondPart=num>=13&&num<=19;
  const currentTask=exerciseTask();
  const filtered=filterTasks(work());
  const topic=currentTask?.topic||filter.topic;
  const topicTasks=topic?filtered.filter(task=>task.topic===topic):[];
  const scopes=new Map();
  if(currentTask)scopes.set('current',{label:'Текущая задача · '+taskNumber(currentTask),tasks:[currentTask]});
  if(topicTasks.length)scopes.set('topic',{label:'Текущий раздел ('+topicTasks.length+')',tasks:topicTasks});
  if(filtered.length)scopes.set('filtered',{label:'По текущим фильтрам ('+filtered.length+')',tasks:filtered});
  if(!scopes.size){flash('По выбранным фильтрам нет задач для печати.');return;}
  const figures=await loadWorksheetFigures();
  dialog('Печать заданий','<div class="worksheet-settings"><label>Задания<select id="worksheet-scope">'
    +[...scopes].map(([key,scope])=>'<option value="'+key+'">'+h(scope.label)+'</option>').join('')
    +'</select></label><label>Заголовок<input id="worksheet-title" value="'+h('ЕГЭ · № '+num+' · '+app().name)+'"></label>'
    +'<label>Карточек на А4 (до)<select id="worksheet-count">'+[1,2,4,6,8,12].map(n=>'<option>'+n+'</option>').join('')+'</select></label>'
    +'<label>Масштаб печати <output id="worksheet-scale-label"></output><input id="worksheet-scale" type="range" min="25" max="200" step="1" value="100"></label>'
    +'<label>Размер чертежа <output id="worksheet-figureScale-label"></output><input id="worksheet-figureScale" type="range" min="25" max="300" step="5" value="100"></label>'
    +'<label>Столбцы<select id="worksheet-cols"><option value="auto">Авто</option><option>1</option><option>2</option><option>3</option></select></label>'
    +'<label>Поле для решения<select id="worksheet-space"><option value="all">Для всех задач</option><option value="long">Для развёрнутых решений</option><option value="none">Без поля</option></select></label>'
    +(isSecondPart?'<label>Распределение полей<select id="worksheet-allocation"><option value="weighted">Весь лист · по числу шагов</option><option value="equal">Весь лист · поровну</option><option value="split">Весь лист · своя пропорция для двух задач</option><option value="fixed">По коэффициенту</option></select></label><label>Доля первого поля <output id="worksheet-share-label"></output><input type="range" id="worksheet-share" min="10" max="90" value="50"></label>':'')
    +'<label>Разлиновка<select id="worksheet-ruling"><option value="grid">Клетка 5 мм</option><option value="blank">Чистое поле</option></select></label>'
    +'<label>Размер поля <output id="worksheet-factor-label"></output><input type="range" id="worksheet-factor" min="0.5" max="2" step="0.1" value="1"></label>'
    +([1,3,14,17].includes(num)?'<label>Чертёж<select id="worksheet-stage"><option value="start">Исходный</option><option value="end">Конечный</option></select></label>':'')
    +'<label class="inline"><input id="worksheet-name" type="checkbox" checked> Строка для имени и даты</label></div>'
    +'<details class="worksheet-picker"><summary>Выбрать отдельные задачи</summary><div id="worksheet-choices"></div></details>'
    +'<div class="actions"><button type="button" id="worksheet-preview-button">Предпросмотр</button>'
    +'<button type="button" id="worksheet-print-button" class="primary">Печать / PDF</button></div><div id="worksheet-preview"></div>','worksheet-dialog');
  const dialogBox=$('#dialog');
  const scope=$('#worksheet-scope'),choices=$('#worksheet-choices'),preview=$('#worksheet-preview');
  const settings=['count','cols','space','factor','stage','scale','allocation','share','ruling','figureScale'];
  const settingsKey='ege.worksheet.settings.v1';
  let prefs={};
  try{prefs=JSON.parse(localStorage.getItem(settingsKey))||{};}catch{}
  for(const key of settings){
    const control=$('#worksheet-'+key);
    if(control){const initial=control.value;control.value=prefs[key]??(key==='count'?'4':initial);if(!control.value)control.value=initial;}
  }
  function updateSettings(){
    for(const key of settings){const control=$('#worksheet-'+key);if(control)prefs[key]=control.value;}
    $('#worksheet-figureScale-label').textContent=prefs.figureScale+'%';
    $('#worksheet-scale-label').textContent=prefs.scale+'%';
    $('#worksheet-factor-label').textContent=Number(prefs.factor).toLocaleString('ru-RU')+'×';
    $('#worksheet-ruling').disabled=prefs.space==='none';
    $('#worksheet-factor').disabled=prefs.space==='none'||(isSecondPart&&prefs.allocation!=='fixed');
    if(isSecondPart){
      $('#worksheet-share').closest('label').style.display=prefs.allocation==='split'?'':'none';
      $('#worksheet-share-label').textContent=prefs.share+'%';
    }
    try{localStorage.setItem(settingsKey,JSON.stringify(prefs));}catch{}
  }
  updateSettings();
  let endFigures={};
  if([1,3].includes(num)){
    try{const bytes=Uint8Array.from(atob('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'),c=>c.charCodeAt(0));
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      endFigures=(await new Response(stream).json())[num]||{};}catch{}
  }
  let selectedTasks=[];
  const updateChoices=()=>{
    selectedTasks=scopes.get(scope.value).tasks;
    choices.innerHTML=selectedTasks.map((task,index)=>'<label class="inline"><input type="checkbox" value="'+index+'" checked> '
      +h(taskNumber(task)+' · '+task.title)+'</label>').join('');
  };
  const makeSheet=()=>{
    const chosen=[...choices.querySelectorAll('input:checked')].map(input=>selectedTasks[Number(input.value)]);
    if(!chosen.length)return '';
    const title=$('#worksheet-title').value.trim();
    const space=$('#worksheet-space')?.value;
    const perPage=Number(prefs.count),cols=prefs.cols==='auto'?(perPage===12?3:perPage>=4?2:1):Number(prefs.cols);
    // An inline drawing prints even when the browser omits page backgrounds.
    const gridLines=Array.from({length:220},(_,i)=>'M'+(i+1)*5+' 0v1100M0 '+(i+1)*5+'h1100').join('');
    const ruling=prefs.ruling==='blank'?'':'<svg aria-hidden="true" width="100%" height="100%" style="position:absolute;inset:0;overflow:hidden"><svg width="1100mm" height="1100mm" viewBox="0 0 1100 1100"><path d="'+gridLines+'" fill="none" stroke="#a9b5c3" stroke-width=".15"/></svg></svg>';
    const pages=[];
    for(let start=0;start<chosen.length;start+=perPage){
      const cards=chosen.slice(start,start+perPage).map(task=>{
        const lines=Math.max(2,(Number(task.steps)||0)+1);
        const area=space==='all'||space==='long'&&(num>=13||num===10||[9,12].includes(num)&&lines>=4);
        const solution=task.edit?.solution||task.solution||'';
        const final=prefs.stage==='end'&&(endFigures[task.id+'|'+task.variant]||String(solution).match(/<svg\b[\s\S]*?<\/svg>/gi)?.at(-1));
        return '<section class="worksheet-task"><strong>№ '+h(taskNumber(task))+'</strong>'
          +taskContent(final?{...task,figure:final}:task,figures)
          +(area?'<div class="worksheet-grid" '+(isSecondPart&&prefs.allocation!=='fixed'?'data-weight="'+lines+'" ':'')+'style="position:relative;background:none;height:'+(isSecondPart&&prefs.allocation!=='fixed'?5:lines*5*Number(prefs.factor))+'mm">'+ruling+'</div>':'')+'</section>';
      });
      pages.push('<div class="worksheet-paper">'+($('#worksheet-name').checked?'<div class="worksheet-name">Фамилия, имя ____________________________　 Дата ____________</div>':'')
        +(title?'<h2>'+h(title)+'</h2>':'')+'<div class="worksheet-cards" style="grid-template-columns:repeat('+cols+',minmax(0,1fr));--figure-height:'+(perPage>=8?26:perPage>=4?42:70)+'mm">'+cards.join('')+'</div></div>');
    }
    return pages.join('');
  };
  async function checkWorksheetPages(container){
    const source=container.firstElementChild;
    const limit=Number(prefs.count),scale=Number(prefs.scale)/100;
    await typeset.queue;
    await Promise.all([...container.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
    await document.fonts.ready;
    if(source!==container.firstElementChild||!source?.matches('.worksheet-paper'))return [];
    const tasks=[...container.querySelectorAll('.worksheet-task')];
    const template=source.cloneNode(false);
    const content=document.createElement('div');
    content.style.zoom=String(scale);
    for(const child of source.children)content.append(child.cloneNode(!child.matches('.worksheet-cards')));
    template.append(content);
    container.replaceChildren();
    let page,cards;
    function nextPage(){
      page=template.cloneNode(true);
      container.append(page);
      cards=page.querySelector('.worksheet-cards');
    }
    const problems=[];
    function overflows(task){
      const edge=page.getBoundingClientRect();
      return cards.getBoundingClientRect().bottom>edge.bottom+0.5||task.scrollWidth>task.clientWidth+1;
    }
    for(const task of tasks){
      if(!cards||cards.childElementCount>=limit)nextPage();
      cards.append(task);
      const drawingScale=(Number(prefs.figureScale)||100)/100;
      if(drawingScale!==1){
        for(const drawing of task.querySelectorAll('.task-illustration :is(img,svg)')){
          if(drawing.parentElement.closest('svg'))continue;
          const size=getComputedStyle(drawing);
          const width=parseFloat(size.width),height=parseFloat(size.height);
          if(!(width>0&&height>0))continue;
          if(drawing.localName==='svg'&&!drawing.hasAttribute('viewBox')){
            drawing.setAttribute('viewBox','0 0 '+(drawing.width.baseVal.value||width)+' '+(drawing.height.baseVal.value||height));
          }
          drawing.style.aspectRatio=width+' / '+height;
          drawing.style.width=width*drawingScale+'px';
          drawing.style.height='auto';
          drawing.style.maxHeight='none';
          drawing.style.maxWidth='100%';
        }
      }
      if(overflows(task)&&cards.childElementCount>1){
        nextPage();
        cards.append(task);
      }
      if(overflows(task))problems.push(task.querySelector('strong')?.textContent||String(problems.length+1));
    }
    for(const sheet of container.querySelectorAll('.worksheet-paper')){
      const grid=sheet.querySelector('.worksheet-cards');
      const fields=[...grid.querySelectorAll('.worksheet-grid[data-weight]')];
      if(!fields.length)continue;
      const rows=[];
      for(const field of fields){
        const card=field.closest('.worksheet-task'),rect=card.getBoundingClientRect();
        let row=rows.at(-1);
        if(!row||Math.abs(row.top-rect.top)>0.5){row={top:rect.top,bottom:rect.bottom,items:[],weight:0};rows.push(row);}
        row.bottom=Math.max(row.bottom,rect.bottom);
        const weight=prefs.allocation==='weighted'?Number(field.dataset.weight):1;
        row.weight=Math.max(row.weight,weight);
        row.items.push({field,rect});
      }
      if(prefs.allocation==='split'&&rows.length===2){
        rows[0].weight=Number(prefs.share);rows[1].weight=100-Number(prefs.share);
      }
      const spare=Math.max(0,sheet.getBoundingClientRect().bottom-grid.getBoundingClientRect().bottom-1);
      const total=rows.reduce((sum,row)=>sum+row.weight,0);
      for(const row of rows)for(const {field,rect} of row.items){
        const height=field.getBoundingClientRect().height+row.bottom-rect.bottom+spare*row.weight/total;
        field.style.boxSizing='border-box';
        field.style.height=height/scale+'px';
      }
    }
    return problems;
  }
  const overflowMessage=tasks=>'Даже на отдельном листе не помещается: '+tasks.join(', ')+'. Уменьшите масштаб печати или выберите меньше столбцов.';
  let previewVersion=0;
  const showPreview=async()=>{
    const version=++previewVersion;
    preview.innerHTML=makeSheet()||'<p>Выберите хотя бы одну задачу.</p>';
    typeset(preview);
    const problems=await checkWorksheetPages(preview);
    if(version===previewVersion&&problems.length){
      const warning=document.createElement('p');
      warning.setAttribute('role','status');
      warning.textContent=overflowMessage(problems);
      preview.prepend(warning);
    }
  };
  updateChoices();
  scope.onchange=()=>{updateChoices();if(preview.firstChild)showPreview();};
  dialogBox.querySelector('.worksheet-settings').addEventListener('input',event=>{updateSettings();if(event.target!==scope&&preview.firstChild)showPreview();});
  choices.onchange=()=>{if(preview.firstChild)showPreview();};
  $('#worksheet-preview-button').onclick=showPreview;
  $('#worksheet-print-button').onclick=()=>run(async()=>{
    const sheet=makeSheet();
    if(!sheet){showPreview();return;}
    const printable=document.createElement('div');
    printable.id='worksheet-print';
    printable.innerHTML=sheet;
    document.body.append(printable);
    try{
      typeset(printable);
      const problems=await checkWorksheetPages(printable);
      if(problems.length){await showPreview();flash(overflowMessage(problems));return;}
      document.body.classList.add('printing-worksheet');
      window.print();
    }finally{
      document.body.classList.remove('printing-worksheet');
      printable.remove();
    }
  },$('#worksheet-print-button'));
}
function boardTaskMarkup(content){
  const tone=num===19?' board-number-19':[3,14].includes(num)?' board-stereometry':'';
  return '<section class="board-task'+tone+'" aria-label="Условие и чертёж"><div class="board-task-zoom" role="group" aria-label="Масштаб условия и чертежа">'
    +'<button type="button" data-zoom-step="-1" aria-label="Уменьшить условие и чертёж">−</button>'
    +'<button type="button" data-zoom-step="0" aria-label="Сбросить масштаб условия и чертежа">100%</button>'
    +'<button type="button" data-zoom-step="1" aria-label="Увеличить условие и чертёж">+</button></div>'
    +'<div class="board-task-scroll"><div class="board-task-content">'+content+'</div></div></section>';
}
function enableBoardTaskZoom(root){
  const controls=root.querySelector('.board-task-zoom');
  const content=root.querySelector('.board-task-content');
  if(!controls||!content)return;
  const levels=[0.6,0.8,1,1.25,1.5,2,2.5];
  let step=2;
  controls.addEventListener('click',event=>{
    const button=event.target.closest('[data-zoom-step]');
    if(!button)return;
    const shift=Number(button.dataset.zoomStep);
    step=shift===0?2:Math.min(levels.length-1,Math.max(0,step+shift));
    content.style.zoom=levels[step];
    controls.querySelector('[data-zoom-step="0"]').textContent=Math.round(100*levels[step])+'%';
    controls.querySelector('[data-zoom-step="-1"]').disabled=step===0;
    controls.querySelector('[data-zoom-step="1"]').disabled=step===levels.length-1;
  });
}
async function board(){
  const t=exerciseTask();
  if(!t){flash('Сначала откройте задачу.');return;}
  const key=JSON.stringify([studentId,num,t.id,t.variant,workId,itemId]);
  const content=boardTaskMarkup(taskContent(t,t.figure==null?await loadWorksheetFigures():{}));
  if(teacher()){
    dialog('Сибирь-доска · № '+t.number,'<iframe id="sibir-board" title="Сибирь-доска" allow="fullscreen"></iframe>','board-dialog');
    $('#dialog').classList.add('sibir-dialog');
    const frame=$('#sibir-board');
    frame.addEventListener('load',()=>{
      frame.contentWindow.setCabinetTask?.(content,()=>$('#dialog').close());
      enableBoardTaskZoom(frame.contentDocument);
    },{once:true});
    frame.src='teacher-board-sibir.html?task='+encodeURIComponent(key)+'&v='+encodeURIComponent(nativeAssetRevision);
    return;
  }
  const editable=Boolean(current&&(!teacher()||lesson)&&!exerciseItem()?.done&&!current.reviewMode);
  const controls=(num!==14&&(teacher()||record.permissions?.autoCalc!==false)?'<form id="calc-form"><label>Калькулятор<input name="expression" maxlength="120"></label><output id="calc-result"></output><button class="primary">Вычислить</button></form>':'')
    + (current?.reviewMode?reviewControl():action('Разбор','board-review'))+reportShortcut();
  const answer=editable?'<form id="answer-form"><label>Ответ<input name="answer" required maxlength="120" autocomplete="off"></label><button class="primary">Проверить</button></form>':'';
  dialog('Доска · № '+t.number,content
    +'<div class="board-tools">'+answer+controls+action('Отменить шаг','board-undo') +action('Стереть всё','board-clear')+action('Добавить место','board-more')+action('К задаче','close')+'</div>'
    +'<canvas id="work-board" width="1600" height="800" aria-label="Поле для записи" tabindex="0"></canvas>'+taskNavigation(),'board-dialog');
  enableBoardTaskZoom($('#dialog'));
  const canvas=$('#work-board'),ctx=canvas.getContext('2d');
  canvas.height=boardSizes.get(key)||800;
  const stylePen=()=>{ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#1b2941';};stylePen();
  if(!boardStrokes.has(key)){
    if(boardStrokes.size>=20)boardStrokes.delete(boardStrokes.keys().next().value);
    boardStrokes.set(key,[]);
  }
  const strokes=boardStrokes.get(key);
  const draw=()=>{ctx.clearRect(0,0,canvas.width,canvas.height);for(const row of strokes){
    ctx.beginPath();ctx.moveTo(...row[0]);ctx.lineTo(row[0][0]+.1,row[0][1]+.1);
    row.slice(1).forEach(p=>ctx.lineTo(...p));ctx.stroke();
  }};
  const undo=()=>{strokes.pop();draw();};
  activeBoard={undo,clear:()=>{strokes.length=0;draw();},more:()=>{
    const oldHeight=canvas.getBoundingClientRect().height,oldUnits=canvas.height;
    if(oldUnits>=6400)return;
    canvas.height=oldUnits+600;boardSizes.set(key,canvas.height);
    canvas.style.height=Math.round(oldHeight*canvas.height/oldUnits)+'px';canvas.style.flex='0 0 auto';stylePen();draw();
  }};
  if(boardSizes.has(key)){
    canvas.style.flex='0 0 auto';
    canvas.style.height=Math.round(Math.max(canvas.clientWidth,320)*canvas.height/canvas.width)+'px';
  }
  const point=event=>{const box=canvas.getBoundingClientRect();return [(event.clientX-box.left)*canvas.width/box.width,(event.clientY-box.top)*canvas.height/box.height];};
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    canvas.focus();canvas.setPointerCapture(event.pointerId);strokes.push([point(event)]);draw();
  });
  canvas.addEventListener('pointermove',event=>{if(canvas.hasPointerCapture(event.pointerId)&&strokes.length){strokes.at(-1).push(point(event));draw();}});
  canvas.addEventListener('keydown',event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();undo();}
  });
  draw();
}
function bankJSON(card){
  const decode=html=>{
    const box=document.createElement('template');
    box.innerHTML=String(html||'').replace(/<br\s*\/?\s*>/g,'\n');
    return box.content.textContent.trim();
  };
  const template=card?{number:card.number,title:card.title,topic:card.topic,kind:card.kind,source:card.source,
    question:decode(card.question),answer:card.answer,hints:card.edit?.hints.map(decode)||[],solution:decode(card.edit?.solution)}
    :{number:'',title:'',topic:'',kind:'p',source:'',question:'',answer:0,hints:[],solution:''};
  dialog(card?'Изменить задачу через JSON':'Добавить задачу через JSON',
    '<form id="bank-form" data-id="'+h(card?.id||'')+'"><label>JSON<textarea name="json" aria-label="JSON" rows="15" spellcheck="false" required>'
    +h(JSON.stringify(template,null,2))+'</textarea></label><p class="note">'+(card?'Изменение применяется к новым назначениям. Уже выданные варианты сохраняют исходное условие. ':'')
    +'В ответе укажите число. Для аналога укажите kind «a». Условия и подсказки вводятся текстом.</p><button class="primary">Сохранить</button></form>');
}
function profileForm(p={}) {
  dialog(p.id?'Карточка ученика':'Новый ученик','<form id="profile-form" data-id="'+h(p.id)+'"><label>Имя ученика<input name="name" required maxlength="80" value="'+h(p.name)+'"></label>'
    +'<label>Класс<input name="group" maxlength="40" value="'+h(p.group)+'"></label><label>Имя для входа<input id="assigned-login" name="login" required maxlength="45" value="'+h(p.login)+'"></label>'
    +'<div class="actions">'+action('Создать имя со случайным окончанием','generate-login')+'</div>'
    +'<p class="note">Сообщите имя для входа лично ученику. Профиль и история сохранятся при переименовании.</p>'
    +'<label class="inline"><input name="auto" type="checkbox" '+(p.auto?'checked':'')+'> Автоматически назначать новые отработки</label><button class="primary">Сохранить</button></form>');
}
function profilesPanel() {
  dialog('Ученики','<div class="profiles">'+profiles.map(p=>'<div class="profile-row"><div><strong>'+h(p.name)+'</strong><p class="note">'+h(p.group)+' · Вход: '+h(p.login)+'</p></div>'
    +action('Выбрать','select-profile',p.id)+action('Изменить','profile-by-id',p.id)+'</div>').join('')+'</div><div class="actions">'+action('Добавить ученика','new-profile','','primary')+(api.local?action('Перенести старый прогресс','import-legacy'):'')+'</div>');
}
async function selectProfile(id) {
  if(!profiles.some(p=>p.id===id)) return;
  studentId=id;lesson=false;
  sessionStorage.setItem('ege-part1-selected',id);
  resetExercise();tab='cards';
  if(num) await loadTrainer();else await loadOverview();
  route({keep:true});
}
async function openTrainer(id) {
  lesson=false;
  const target=apps.find(a=>a.num===Number(id)&&a.file);
  if(!target) return;
  num=target.num;resetExercise();await loadTrainer();
  filter={query:'',topic:'',kind:'',source:'',type:'',method:'',difficulty:'',home:'',favorite:'',solved:'',limit:32};
  tab=teacher()?'cards':record?.works.some(outstanding)?'works':'native';
  if(tab==='native')await firstPractice();
  else if(tab==='works')await showAssignments(false);
  bankMode=false;trainerFilter={kind:'',source:''};
  route();
}
async function handle(name,value) {
  if(name==='trainer'){catalogIndex=0;await openTrainer(value);}
  else if(name==='overview-works'){
    await openTrainer(value);resetExercise();tab='works';route({keep:true});
  }
  else if(name==='report-list'){await reportList(Number(value));return;}
  else if(name==='report-picked'){
    if(reportSelection?.context.pupil===studentId)
      reportFor(reportSelection.works.find(w=>w.id===value),reportSelection.context);
    return;
  }
  else if(name==='study-together'&&teacher()&&api.local){
    lesson=true;resetExercise();await firstPractice();route({keep:true});
  }
  else if(name==='report-receive'&&teacher()&&api.local){
    reviewReport=null;
    dialog('Принять отчёт · '+info.name,'<form id="receive-report-form"><label>Данные, которые прислал ученик'
      +'<textarea name="report" class="report-data" required></textarea></label><button class="primary">Проверить отчёт</button></form>');return;
  }
  else if(name==='lesson-status'){
    const [key,choice]=value.split('|');
    filter[key]=filter[key]===choice?'':choice;filter.limit=32;await applyTrainerFilter();return;
  }
  else if(name==='report-accept'&&teacher()&&reviewReport?.studentId===studentId){
    const result=await get('report-accept',{report:reviewReport});reviewReport=null;
    $('#dialog').close();
    if(num)await loadTrainer();else await loadOverview();
    flash('Результатов принято: '+result.applied+'. В черновик отработки: '+result.review+'.');
  }
  else if(['report-copy','report-pdf','report-pdf-open'].includes(name)){await reportAction(name);return;}
  else if(name==='stereo-theory'&&num===14){showStereoTheory();return;}
  else if(name==='stereo-theme'&&num===14){$('#native-frame')?.contentDocument?.querySelector('#theme')?.click();return;}
  else if(name==='native-theme'&&num===15){postNative('cabinet-appearance',{theme:true});return;}
  else if(name==='focus-view'){
    if(num===17&&focusView&&$('#native-frame')?.contentDocument?.querySelector('#quadBoard[open]')){
      postNative('cabinet-board-catalog');return;
    }
    focusView=!focusView;
    if($('#native-frame')){
      updateNativeBar();renderNativeSidebar();
      if(num===14&&!focusView){
        const sidebar=$('#trainer-side');
        if(sidebar?.getBoundingClientRect().top>=innerHeight)window.scrollBy({top:sidebar.getBoundingClientRect().top-8,behavior:'instant'});
      }
    }else render();
    return;
  }
  else if(name==='scroll-top'){window.scrollTo({top:0,behavior:'smooth'});return;}
  else if(name==='task-flag'){
    const delimiter=value.indexOf('|'),flag=value.slice(0,delimiter),t=tasks.find(t=>t.cardId===value.slice(delimiter+1));
    if(!t)return;
    const snapshot=flagNavigationSnapshot(t.cardId);
    if(flag==='home'){
      const existing=record.works.find(w=>w!==weekly()&&assignedHomework(w)&&w.items.some(i=>matchesCard(i,t)&&!i.done));
      if(existing){
        const row=existing.items.find(i=>matchesCard(i,t)&&!i.done);
        await change('weekly',{workId:existing.id,itemId:row.id,marked:false});
      }else if(api.local){
        if(!inWeekly(t)?.done)draftMark(t,!selectedForHomework(t));
      }else if(!inWeekly(t)?.done){
        await change('weekly',{taskId:t.id,variant:t.variant,marked:!selectedForHomework(t)});
      }
    }
    else {
      const on=flag==='solved'?!solvedMark(t):flag==='favorite'?!record.favorites[favoriteKey(t)]:!personalMark(t);
      await change(flag==='favorite'?'favorite':'task-flag',{flag,taskId:t.id,variant:t.variant,on});
    }
    await refreshAfterFlag(snapshot);
    return;
  }
  else if(name==='save-pages'&&teacher()&&api.local){
    const result=await api.call('save-pages',{edits:[...assignmentDrafts.values()]});
    assignmentDrafts.clear();
    if(num)await loadTrainer();else await loadOverview();
    render();
    dialog('Прогресс сохранён','<p>Папка <b>github-pages</b> обновлена. Учеников в сборке: '+result.pupils+'.</p>'
      +'<p class="note">Опубликуйте содержимое папки на прежнем адресе GitHub Pages. Новые назначения появятся у учеников после обновления страницы.</p>');
    return;
  }
  else if(name==='pages-code'&&teacher()&&api.local){
    const {code}=await get('pages-code');
    dialog('Код для GitHub · '+info.name,'<label>Код для входа<input id="pages-code" readonly value="'+h(code)+'"></label>'
      +'<div class="actions">'+action('Копировать код','copy-pages-code')+'</div><p class="note">Сообщите этот код только ученику. Код начнёт работать после «Сохранить прогресс» и публикации.</p>');
    return;
  }
  else if(name==='copy-pages-code'){
    await navigator.clipboard.writeText($('#pages-code').value);flash('Код скопирован.');return;
  }
  else if(name==='download-report'){reportFor(record.works.find(w=>w.id===value));return;}
  else if(name==='home'){lesson=false;num=0;tab='cards';resetExercise();await loadOverview();route();}
  else if(name==='works'||name==='cards'){if(name==='cards')lesson=false;tab=name;resetExercise();route({keep:true});await loadTrainer();}
  else if(name==='native-full'){
    resetExercise();catalogIndex=0;tab='cards';
    filter={query:'',topic:'',kind:'',source:'',type:'',method:'',difficulty:'',home:'',favorite:'',solved:'',limit:32};
    route({keep:true});
  }
  else if(name==='catalog-step'){catalogIndex+=Number(value);renderCardList();return;}
  else if(name==='native-toggle'){
    nativeExpanded=!nativeExpanded;
    renderNative();
    postNative('cabinet-focus',{focus:!nativeExpanded});
    return;
  }
  else if(name==='native-return'){sendNative();return;}
  else if(name==='trainer-task'){
    const selected=tasks.find(t=>t.cardId===value);
    if(!selected)return;
    if($('#work-board'))$('#dialog').close();
    if(!teacher()||lesson){
      await openPractice(selected);route({keep:true});render();return;
    }
    if(selected.json){
      resetExercise();trainerTask=selected.cardId;practiceId=selected.id;tab='exercise';current=selected;
      route({keep:true});render();return;
    }
    const switching=tab!=='native';
    if(switching)resetExercise();
    tab='native';trainerTask=value;lessonTask=null;
    if(num===14)focusView=true;
    if(switching){route({keep:true});render();}
    else{
      if(num===14)updateNativeBar();
      sendNative();updateLessonButton();updateTaskTags();updateTaskNavigation();renderNativeSidebar();
    }
    return;
  }
  else if(name==='native-section-test'){postNative('cabinet-tool',{id:'section-test',taskId:value});return;}
  else if(name==='return-exercise'){sendNative();if($('#theory-return'))$('#theory-return').remove();return;}
  else if(name==='native-theory'||name==='native-tool'||name==='native-original-tools'){
    if(name==='native-original-tools'&&workId&&!nativeExpanded){
      nativeExpanded=true;renderNative();postNative('cabinet-focus',{focus:false});
    }
    if(name==='native-theory'&&$('#native-controls')&&!$('#theory-return'))$('#native-controls').insertAdjacentHTML('beforeend','<div id="theory-return" class="actions">'+action('К открытой задаче','return-exercise')+'</div>');
    postNative('cabinet-tool',{id:name==='native-theory'?'theory':name==='native-original-tools'?'original':value,taskId:name==='native-theory'?value:''});return;
  }
  else if(name==='board'){await board();return;}
  else if(name==='worksheet'){await worksheet();return;}
  else if(name==='calculator'&&(teacher()||record.permissions?.autoCalc!==false)){
    dialog('Калькулятор','<form id="calc-form"><label>Числовое выражение<input name="expression" maxlength="120" placeholder="Например, 2(3+4)"></label>'
      +'<output id="calc-result" aria-live="polite"></output><button class="primary">Вычислить</button></form>');return;
  }
  else if(name==='board-clear'||name==='board-undo'){
    activeBoard?.[name==='board-clear'?'clear':'undo']();return;
  }
  else if(name==='board-more'){activeBoard?.more();return;}
  else if(name==='board-hide-review'){$('#board-review').hidden=true;return;}
  else if(name==='board-review'){
    if(num===10&&current&&!current.json&&$('#native-frame')){postNative('cabinet-tool',{id:'share-solution'});return;}
    if(current?.hasSolution){
      const result=await change('solution',workId?{workId,itemId}:{taskId:current.id,variant:current.variant});
      showBoardHelp(result.help||'');return;
    }
    $('#dialog').close();postNative('cabinet-tool',{id:'solution'});return;
  }
  else if(name==='review-complete'&&(!teacher()||lesson)&&current?.reviewMode){
    await change('review-complete',workId?{workId,itemId}:{taskId:current.id,variant:current.variant});
    const w=work();
    const next=w?w.items.slice(w.items.findIndex(i=>i.id===itemId)+1).find(i=>!i.done):nextPractice();
    if(next){
      if(w)await selectItem(next.id);
      else await openPractice(next);
    }
  }
  else if(name==='permissions'&&teacher()){
    const p=record.permissions||{};
    dialog('Разрешения','<form id="permissions-form"><label class="inline"><input name="autoCalc" type="checkbox" '+(p.autoCalc!==false?'checked':'')+'> Автокалькулятор</label>'
      +'<label class="inline"><input name="penaltyErrors" type="checkbox" '+(p.penaltyErrors!==false?'checked':'')+'> Штрафные задачи за две ошибки и больше</label>'
      +'<p class="note">Настройки действуют в этом тренажёре у всех ваших учеников.</p><button class="primary">Сохранить</button></form>');return;
  }
  else if(name==='bank-toggle'&&teacher()){bankMode=!bankMode;renderCards();return;}
  else if(name==='bank-json'&&teacher()){bankJSON(tasks.find(card=>card.cardId===value));return;}
  else if(name==='bank-archive-list'&&teacher()){
    dialog('Архив задач',bankArchive.map(t=>'<div class="profile-row"><span>'+h(t.number+' · '+t.title)+'</span><div class="actions">'
      +action('Восстановить','bank-restore',t.id)+action('Удалить','bank-confirm','delete|'+t.id)+'</div></div>').join('')||'<p class="note">Архив задач пуст.</p>');return;
  }
  else if(name==='bank-confirm'&&teacher()){
    const [mode,id]=value.split('|');
    const t=tasks.find(card=>card.id===id)||bankArchive.find(card=>card.id===id);
    if(!t)return;
    dialog(mode==='delete'?'Удалить задачу':'Убрать задачу в архив','<p>'+h(t.title)+'. Задача исчезнет из банка и из незавершённых назначений у ваших учеников. Сданные ответы останутся в истории.</p>'
      +'<div class="actions">'+action(mode==='delete'?'Удалить':'В архив','bank-'+mode,id,mode==='delete'?'primary assigned':'primary')+action('Отмена','close')+'</div>');return;
  }
  else if(['bank-archive','bank-delete','bank-restore'].includes(name)&&teacher()){
    await change(name,{taskId:value});
    for(const [key,draft] of assignmentDrafts)if(draft.num===num&&draft.taskId===value)assignmentDrafts.delete(key);
    await loadTrainer();$('#dialog').close();
  }
  else if(name==='import-legacy'&&teacher()&&api.local){
    dialog('Перенести старый прогресс','<form id="legacy-progress-form"><label>Файл переноса<input name="snapshot" type="file" accept="application/json,.json" required></label>'
      +'<p class="note">Если профиль уже есть, его код и ДЗ сохранятся. Публикация произойдёт после отдельного сохранения ДЗ.</p><button class="primary">Перенести</button></form>');
    return;
  }
  else if(name==='profiles'){profilesPanel();return;}
  else if(name==='close'){$('#dialog').close();return;}
  else if(name==='new-profile'){profileForm();return;}
  else if(name==='edit-profile'){profileForm(info);return;}
  else if(name==='profile-by-id'){profileForm(profiles.find(p=>p.id===value));return;}
  else if(name==='select-profile'){$('#dialog').close();await selectProfile(value);}
  else if(name==='generate-login'){
    const prefix=String($('#profile-form').elements.name.value).trim().split(/\s+/)[0]||'Ученик';
    const suffix=Array.from(crypto.getRandomValues(new Uint8Array(4)),x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
    $('#assigned-login').value=prefix.replace(/[^\p{L}\p{N}-]/gu,'')+'-'+suffix;
    return;
  }
  else if(name==='google') await initialize(await api.google());
  else if(name==='email'){dialog('Вход по почте','<form id="email-form"><label>Email учителя<input name="email" type="email" required></label><button class="primary">Отправить ссылку</button></form>');return;}
  else if(name==='exit'){assignmentDrafts.clear();await api.signout();await initialize(null);}
  else if(name==='card-status'){
    const [key,choice]=value.split('|');
    if(!statusPairs.some(([k])=>k===key)||!['yes','no'].includes(choice))return;
    filter[key]=filter[key]===choice?'':choice;
    filter.limit=32;catalogIndex=0;
    for(const button of document.querySelectorAll('.status-switches [data-action="card-status"]')){
      const [k,v]=button.dataset.value.split('|'),active=filter[k]===v;
      button.classList.toggle('primary',active);button.classList.toggle('quiet',!active);
      button.setAttribute('aria-pressed',String(active));
    }
    renderCardList();return;
  }
  else if(name==='favorite'){
    const t=tasks.find(card=>card.cardId===value);
    if(!t)return;
    return handle('task-flag','favorite|'+t.cardId);
  }
  else if(name==='lesson-homework'&&teacher()&&api.local){
    const choice=lessonChoice();
    if(choice?.task.cardId===value)return handle('task-flag','home|'+value);
    return;
  }
  else if(name==='mark'){
    const t=tasks.find(card=>card.cardId===value);
    if(!t)return;
    const marked=!selectedForHomework(t);
    if(api.local)draftMark(t,marked);
    else await change('weekly',{taskId:t.id,variant:t.variant,marked});
    renderHeader();renderCards();return;
  }
  else if(name==='bulk-flags'&&teacher()){
    const selected=filterTasks(tab==='cards'?null:work());
    if(!selected.length){flash('По фильтрам нет задач.');return;}
    dialog('Метки для отфильтрованных','<p>'+h(info.name)+' · задач '+selected.length+'</p>'
      +'<label>Метка<select id="bulk-flag">'+bulkFlags.map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')
      +'</select></label><div class="actions">'+action('Применить','confirm-bulk','','primary')+action('Отмена','close')+'</div>');
    $('#dialog').bulk={num,studentId,selected};
    return;
  }
  else if(name==='confirm-bulk'&&teacher()){
    const batch=$('#dialog').bulk,choice=$('#bulk-flag')?.value;
    if(batch?.num!==num||batch.studentId!==studentId||!bulkFlags.some(([key])=>key===choice))return;
    const [flag,value]=choice.split('|'),on=value==='yes';
    const snapshot=flagNavigationSnapshot();
    const status=flag==='home'?selectedForHomework:flag==='favorite'?t=>Boolean(record.favorites[favoriteKey(t)]):solvedMark;
    const affected=batch.selected.filter(t=>Boolean(status(t))!==on&&(flag!=='home'||!inWeekly(t)?.done));
    if(flag==='home'&&api.local){
      for(const task of affected)draftMark(task,on);
    }else{
      const selected=affected.map(t=>({taskId:t.id,variant:t.variant}));
      for(let offset=0;offset<selected.length;offset+=150){
        const tasks=selected.slice(offset,offset+150);
        if(flag==='home')await change('weekly-many',{marked:on,tasks});
        else await change('task-flags-many',{flag,on,tasks});
      }
    }
    $('#dialog').close();
    await refreshAfterFlag(snapshot);
    flash(affected.length?'Метки обновлены · '+affected.length:'У всех задач уже стоит выбранная отметка.');
    return;
  }
  else if(name==='more'){filter.limit+=32;renderCardList();return;}
  else if(name==='copy-homework'&&teacher()){
    const w=record.works.find(work=>work.id===value&&work.kind==='homework'&&work.state==='assigned');
    if(!w)return;
    const options=profiles.filter(p=>p.id!==studentId).map(p=>'<option value="'+h(p.id)+'">'+h(p.name+(p.group?' · '+p.group:''))+'</option>').join('');
    dialog('Назначить ДЗ другому ученику','<p>'+h(w.title)+'. Скопируется состав задач. У нового ученика будет чистая работа без установленных дат.</p>'
      +'<form id="copy-homework-form"><input type="hidden" name="workId" value="'+h(w.id)+'"><label>Ученик'
      +'<select name="targetStudentId" required><option value="">Выберите ученика</option>'+options+'</select></label>'
      +'<button class="primary">Назначить ДЗ</button></form>');return;
  }
  else if(name==='open-work'){
    const next=record.works.find(w=>w.id===value);
    if(next&&(teacher()||openable(next))) await enterWork(next);
  }
  else if(name==='unmark-work'){
    await change('weekly',{workId,itemId:value,marked:false});
    const remaining=work();
    if(remaining) await selectItem((remaining.items.find(i=>!i.done)||remaining.items[0]).id);
    else {resetExercise();tab='works';route({keep:true});}
  }
  else if(name==='item'){
    if($('#work-board'))$('#dialog').close();
    await selectItem(value);
  }
  else if(name==='practice'){
    const t=tasks.find(card=>card.cardId===value);
    if(t){if(teacher())lesson=true;await openPractice(t);}
  }
  else if(name==='approve'||name==='archive'||name==='restore'){
    await change(name,{workId:value});
    flash(name==='approve'?'Отработка доступна ученику':name==='archive'?'Работа перенесена в архив':'Работа восстановлена');
  }
  else if(name==='confirm-delete-work'){
    const archived=record.works.find(w=>w.id===value&&w.state==='archived');
    if(!archived)return;
    dialog('Удалить работу из архива','<p>'+h(archived.title)+'. Результаты отдельных задач останутся в истории.</p>'
      +'<div class="actions">'+action('Удалить','delete-work',value,'primary assigned')+action('Отмена','close')+'</div>');
    return;
  }
  else if(name==='delete-work'){
    await change('delete-archive',{workId:value});
    $('#dialog').close();
    flash('Работа удалена из архива.');
  }
  else if(name==='dates'){
    const w=record.works.find(w=>w.id===value);
    dialog('Даты работы','<p class="note">Время Екатеринбурга.</p><form id="dates-form" data-work="'+h(value)+'"><label>Открытие<input name="opens" type="datetime-local" value="'+dateInput(w.opens)+'"></label>'
      +'<label>Срок сдачи<input name="due" type="datetime-local" value="'+dateInput(w.due)+'"></label><button class="primary">Сохранить</button></form>');
    return;
  }
  else if(name==='hide-help'){help='';render();return;}
  else if(name==='hint'||name==='solution'){
    if(help&&helpWasSolution===(name==='solution')){help='';render();return;}
    const result=await change(name,workId?{workId,itemId}:{taskId:current.id,variant:current.variant});
    if(num===10&&name==='solution'&&result.help){dialog('Весь разбор','<div class="full-solution">'+result.help+'</div>','reading-dialog');return;}
    help=result.help||'';helpWasSolution=name==='solution';
  }
  render();
}
async function submit(form) {
  const data=new FormData(form);
  if(form.id==='pupil-login') await initialize(await api.pupil(data.get('login'),data.has('shared')));
  else if(form.id==='email-form'){await api.sendEmail(data.get('email'));$('#dialog').close();flash('Ссылка отправлена. Проверьте почту.');}
  else if(form.id==='confirm-email') await initialize(await api.finishEmail(data.get('email')));
  else if(form.id==='copy-homework-form'&&teacher()){
    const targetId=String(data.get('targetStudentId')||'');
    const target=profiles.find(p=>p.id===targetId&&p.id!==studentId);
    if(!target)throw new Error('Выберите другого ученика.');
    const result=await get('copy-homework',{workId:data.get('workId'),targetStudentId:targetId});
    $('#dialog').close();
    flash('ДЗ назначено · '+target.name+' · задач: '+result.count+(result.skipped?' · пропущено недоступных: '+result.skipped:''));
    return;
  }
  else if(form.id==='receive-report-form'&&teacher()&&api.local){
    const value=String(data.get('report')||'');
    if(value.length>1000000)throw new Error('Данные отчёта слишком велики.');
    let parsed;
    try{parsed=JSON.parse(value);}catch{throw new Error('Вставьте данные из кнопки «Скопировать данные для учителя».');}
    const result=await get('report-preview',{report:parsed});
    reviewReport=parsed;
    dialog('Проверка отчёта · '+info.name,'<p>'+h(result.title)+'</p><p>Обновятся '+result.applied+' задач. Решено '+result.correct
      +'. Для повторения '+result.review+'. Уже учтено '+result.already+'.'
      +(result.skipped?' Изменившиеся или удалённые задачи: '+result.skipped+'.':'')+'</p><div class="actions">'
      +action('Принять результаты','report-accept','','primary')+action('Закрыть','close')+'</div>');
    return;
  }
  else if(form.id==='legacy-progress-form'&&teacher()&&api.local){
    const file=data.get('snapshot');
    if(!file?.size||file.size>4000000)throw new Error('Выберите файл переноса размером до 4 МБ.');
    let payload;
    try{payload=JSON.parse(await file.text());}catch{throw new Error('Не удалось прочитать файл переноса.');}
    const result=await api.call('import-legacy',{payload});
    profiles=(await api.call('list')).profiles.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
    if(!studentId)await selectProfile(profiles[0]?.id);
    else if(num)await loadTrainer();else await loadOverview();
    dialog('Перенос старого прогресса','<ul>'+result.totals.map(row=>'<li>'+h(row.name)+' — '+(row.conflict?'есть два разных профиля, перенос пропущен':
      'добавлено '+row.added+', уже есть '+row.existing+', отсутствуют задачи '+row.missing)+'</li>').join('')+'</ul>');
  }
  else if(form.id==='profile-form'){
    const result=await api.call('profile',{studentId:form.dataset.id||undefined,name:data.get('name'),group:data.get('group'),login:data.get('login'),auto:data.has('auto')});
    profiles=(await api.call('list')).profiles.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
    await selectProfile(result.info.id);$('#dialog').close();
  }
  else if(form.id==='dates-form'){
    await change('dates',{workId:form.dataset.work,opens:data.get('opens'),due:data.get('due')});$('#dialog').close();
  }
  else if(form.id==='permissions-form'){
    await change('permissions',{autoCalc:data.has('autoCalc'),penaltyErrors:data.has('penaltyErrors')});
    await loadTrainer();$('#dialog').close();flash('Разрешения сохранены.');
  }
  else if(form.id==='bank-form'){
    let task;
    try{task=JSON.parse(data.get('json'));}catch{throw new Error('Проверьте синтаксис JSON.');}
    await change('bank-save',{taskId:form.dataset.id||undefined,task});
    await loadTrainer();$('#dialog').close();flash('Задача сохранена.');
  }
  else if(form.id==='calc-form'){
    const result=evaluate(data.get('expression'));
    $('#calc-result').textContent=Number.isFinite(result)?String(result).replace('.',','):'Проверьте выражение.';
    return;
  }
  else if(form.id==='answer-form'){
    const onBoard=Boolean(form.closest('.board-dialog'));
    const result=await change('answer',{...(workId?{workId,itemId}:{taskId:current.id,variant:current.variant}),answer:data.get('answer')});
    feedback=result.correct?'Верно. Задача решена.':'Ответ пока неверный. Попробуйте ещё раз.';
    if(onBoard)flash(feedback);
    if(result.correct&&workId){
      const w=work(),previous=itemId,index=w.items.findIndex(i=>i.id===previous);
      const visible=new Set(visibleTrainerTasks().map(favoriteKey));
      const next=[...w.items.slice(index+1),...w.items.slice(0,index)].find(i=>!i.done&&(!lesson||visible.has(favoriteKey({id:i.taskId,variant:i.variant}))));
      if(next)setTimeout(()=>{if(itemId===previous&&workId===w.id&&(!$('#dialog').open||onBoard&&$('#dialog').classList.contains('board-dialog')))run(async()=>{await selectItem(next.id);render();if(onBoard&&$('#dialog').open)await board();});},950);
      else feedback+=w.items.some(row=>row.penaltyOf)?' ДЗ завершено. Все основные и штрафные задачи решены.':' Работа завершена. Все задачи решены.';
    }else if(result.correct){
      const previous=practiceId,next=nextPractice();
      if(next)setTimeout(()=>{if(!workId&&practiceId===previous&&tab==='exercise'&&(!$('#dialog').open||onBoard&&$('#dialog').classList.contains('board-dialog')))run(async()=>{await openPractice(next);render();if(onBoard&&$('#dialog').open)board();});},950);
    }
    if(onBoard){render();await board();return;}
  }
  render();
}
function run(fn,control) {
  if(working)return;
  working=true;
  if(control?.tagName==='BUTTON') control.disabled=true;
  Promise.resolve().then(fn).catch(error=>flash(error.message||'Не удалось выполнить действие.')).finally(()=>{
    working=false;
    if(control?.tagName==='BUTTON' && control.isConnected)control.disabled=false;
  });
}
document.addEventListener('click',event=>{
  const control=event.target.closest('[data-action]');
  if(!control||((event.ctrlKey||event.metaKey)&&control.tagName==='A'))return;
  event.preventDefault();
  const bankAction=['bank-archive','bank-delete','bank-restore'].includes(control.dataset.action);
  const fromCatalog=tab==='cards'&&teacher()&&(bankAction||Boolean(control.closest('#card-list,.catalog-sidebar')));
  const trainerChoice=control.closest('#trainer-side')&&['trainer-task','item'].includes(control.dataset.action);
  const position=(fromCatalog&&!['task-flag','favorite'].includes(control.dataset.action)||trainerChoice)?window.scrollY:null;
  const onBoard=Boolean(control.closest('.board-dialog')&&['item','trainer-task','review-complete'].includes(control.dataset.action));
  run(async()=>{
    await handle(control.dataset.action,control.dataset.value);
    if(onBoard)await board();
    if(position!==null&&(tab==='cards'||trainerChoice))window.scrollTo({top:position,behavior:'instant'});
  },control);
});
document.addEventListener('submit',event=>{
  event.preventDefault();
  run(()=>submit(event.target),event.target.querySelector('button[type="submit"],button:not([type])'));
});
const filters={'card-query':'query','card-topic':'topic','card-kind':'kind','card-source':'source','card-type':'type','card-method':'method','card-difficulty':'difficulty'};
document.addEventListener('input',event=>{
  const key=filters[event.target.id];
  if(key){filter[key]=event.target.value;filter.limit=32;catalogIndex=0;renderCardList();}
});
document.addEventListener('change',event=>{
  if(event.target.id==='pupil-select')run(async()=>{await selectProfile(event.target.value);render();});
  if(event.target.id==='outer-native-size'){
    const size=event.target.value;sessionStorage.setItem('ege-inequality-size',size);postNative('cabinet-appearance',{size});
  }
  const trainerField=/^trainer-(kind|source|type|method|difficulty)$/.exec(event.target.id);
  if(trainerField){
    filter[trainerField[1]]=event.target.value;filter.limit=32;run(applyTrainerFilter);
  }
});
function syncAssignments() {
  if(!identity?.role || $('#dialog').open) return;
  if(working){setTimeout(syncAssignments,250);return;}
  run(async()=>{
    const draft=$('#answer')?.value;
    if(num){
      await loadTrainer();
      if(workId && !work()?.items.some(i=>i.id===itemId)){
        resetExercise();tab='works';route({keep:true});
      }else if(!teacher()&&!workId&&practiceId&&!tasks.some(t=>favoriteKey(t)===practiceId)){
        resetExercise();await firstPractice();
      }
    }else await loadOverview();
    render();
    if(draft && $('#answer')) $('#answer').value=draft;
  });
}
$('#dialog').addEventListener('close',()=>$('#stereo-theory-frame')?.remove());
$('#dialog').addEventListener('cancel',event=>{
  const review=$('#board-review:not([hidden])');
  if(review){event.preventDefault();review.hidden=true;}
});
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||$('#dialog').open)return;
  if(help){help='';render();}
  else if(focusView&&num===17&&$('#native-frame')?.contentDocument?.querySelector('#quadBoard[open]')){
    event.preventDefault();postNative('cabinet-board-exit');
  }
  else if(focusView&&num===14&&$('#native-frame')){focusView=false;updateNativeBar();renderNativeSidebar();}
  else if(focusView){focusView=false;render();}
});
window.addEventListener('storage',event=>{if(event.key===api.localKey) syncAssignments();});
window.addEventListener('focus',()=>{if(!api.local&&!api.pages) syncAssignments();});
window.addEventListener('popstate',()=>run(restoreRoute));
api.start().then(initialize).catch(error=>shell('<div class="panel empty"><h1>Кабинет не открылся</h1><p>'+h(error.message)+'</p></div>'));
})();
