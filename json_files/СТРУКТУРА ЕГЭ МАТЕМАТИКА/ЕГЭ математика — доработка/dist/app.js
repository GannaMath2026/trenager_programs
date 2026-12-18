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
async function loadTrainer() {
  if(!studentId||!app()?.file){record=null;tasks=[];return;}
  const [results,catalog]=await Promise.all([get('read'),get('catalog')]);
  info=results.info;record=results.record;tasks=catalog.tasks;bankArchive=catalog.bankArchive||[];reviewMaterials=catalog.reviewMaterials||{};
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
  const visible=tasks.filter(t=>(!activeWork||inWork(t))&&(!q || [t.number,t.title,t.topic,t.source,...Object.values(t.provenance||{}).map(ref=>ref.reference),t.question.replace(/<[^>]*>/g,' ')].join(' ').toLocaleLowerCase('ru').includes(q))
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
  const selected=tasks.find(t=>t.cardId===trainerTask);
  postNative('cabinet-open',{
    token:nativeSession.token,opening,role:teacher()&&!lesson?'teacher':'student',isTeacher:teacher(),geometryFocus:focusView,materials:reviewMaterials,name:info.name,
    taskId:managed?current.id:selected?.id||'',displayNumber:managed?current.number:selected?.number,vars:managed?current.vars:selected?.vars||null,variant:managed?current.variant:selected?.variant,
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
        const number=String(t.sourceMeta?.sequence??t.number)+(t.kind==='a'&&!/[аa]$/i.test(t.number)?'а':'');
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
    +(num===8?'':'<label>Поле для решения<select id="worksheet-space"><option value="long">Для развёрнутых решений</option>'
      +'<option value="all">Для всех задач</option><option value="none">Без поля</option></select></label>')
    +'<label class="inline"><input id="worksheet-name" type="checkbox" checked> Строка для имени и даты</label></div>'
    +'<details class="worksheet-picker"><summary>Выбрать отдельные задачи</summary><div id="worksheet-choices"></div></details>'
    +'<div class="actions"><button type="button" id="worksheet-preview-button">Предпросмотр</button>'
    +'<button type="button" id="worksheet-print-button" class="primary">Печать / PDF</button></div><div id="worksheet-preview"></div>','worksheet-dialog');
  const dialogBox=$('#dialog');
  const scope=$('#worksheet-scope'),choices=$('#worksheet-choices'),preview=$('#worksheet-preview');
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
    return '<div class="worksheet-paper">'
      +($('#worksheet-name').checked?'<div class="worksheet-name">Фамилия, имя ____________________________　 Дата ____________</div>':'')
      +(title?'<h2>'+h(title)+'</h2>':'')
      +chosen.map(task=>'<section class="worksheet-task"><strong>№ '+h(taskNumber(task))+'</strong>'
        +taskContent(task,figures)+((space==='all'||space==='long'&&(num>=13||num===10||[9,12].includes(num)&&task.steps>=3))
          ?'<div class="worksheet-grid" aria-hidden="true"></div>':'')+'</section>').join('')+'</div>';
  };
  const showPreview=()=>{
    preview.innerHTML=makeSheet()||'<p>Выберите хотя бы одну задачу.</p>';
    typeset(preview);
  };
  updateChoices();
  scope.onchange=()=>{updateChoices();if(preview.firstChild)showPreview();};
  dialogBox.querySelector('.worksheet-settings').addEventListener('input',event=>{if(event.target!==scope&&preview.firstChild)showPreview();});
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
      await typeset.queue;
      await Promise.all([...printable.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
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
