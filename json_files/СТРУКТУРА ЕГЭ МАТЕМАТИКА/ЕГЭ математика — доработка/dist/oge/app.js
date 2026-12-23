(() => {
'use strict';
const api=window.PlatformAPI;
const drawingMarkup=window.OgeDrawings.resolve;
const nativeAssetRevision=new URL(document.currentScript.src).searchParams.get('v')||'';
const {status,count,week,dateInput,fmtDate,evaluate}=window.PlatformCalendar;
const informaticsView=new URLSearchParams(location.search).get('subject')==='informatics';
const apps=window.PlatformRegistry.filter(app=>Boolean(app.number)===informaticsView);
const subjectTitle=informaticsView?'Информатика':'Математика';
const originalLessons=new Set([14,15,16,17,18,19,20,22,23,24,25]);
function openOriginal(scenes=false){
 if(num===11){showGraph11Scenes();return;}
 window.speechSynthesis?.cancel();
 dialog(scenes?'Сцены по разделам':app().name,'<iframe id="original-lesson" title="'+h(app().name)+'" style="border:0;width:100%;height:78dvh"></iframe>','sibir-dialog');
 const frame=$('#original-lesson');const query=new URLSearchParams({profile:info?.name||'Гость',task:tab==='exercise'&&current?current.id:''});frame.src='lessons/'+num+'.html?'+query+(scenes?'#sections':'');
}
function openTheory(test){
 if(num===11){showGraph11Theory(test);return;}
 const [theory,...questions]=window.OgeLessons[num];
 if(!test){
 dialog('Коротко о главном · '+app().name,'<p>'+h(theory)+'</p>'+(num===1?window.OgePractical:'')+'<div class="actions">'+([1,6,7].includes(num)?'':action('▶ Павел','oge-speech'))+action('Проверить себя','oge-test','','primary')+'</div>');
 return;
 }
 const list=questions.map(([question,...answers],i)=>{
 const offset=(num+i)%answers.length,order=answers.map((_,j)=>(j+offset)%answers.length);
 return '<fieldset><legend>'+h(question)+'</legend>'+order.map(j=>'<label class="inline"><input type="radio" name="quiz'+i+'" value="'+j+'"> '+h(answers[j])+'</label>').join('')+'<p class="note" role="status"></p></fieldset>';
 });
 dialog('Тест по теории · '+app().name,list.join('')+action('Проверить','oge-grade','','primary'));
}
function graph11Controls(){
  return num===11?'<nav class="actions graph11-card-tools" aria-label="Материалы к графикам">'+action('Сцены','oge-scenes')+action('Памятки','oge-theory')+'</nav>':'';
}
function showGraph11Scenes(){
  dialog('Сцены · графики функций','<div id="graph11-scene"></div>','graph11-dialog');
  window.OgeGraph11.scene($('#graph11-scene'),current?.graph11?.mode,tasks,typeset);
}
function showGraph11Theory(test,mode){
  if(test){
    dialog('ТЕСТ · графики функций','<div id="graph11-test"></div>','graph11-dialog');
    window.OgeGraph11.test($('#graph11-test'),mode||current?.graph11?.mode);
  }else dialog('Памятки · графики функций',window.OgeGraph11.memo(),'graph11-dialog');
}
let graph11Draft=[];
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
const sourceGroups=[['real-ege','Реальный ОГЭ'],['fipi','ФИПИ'],['yashchenko','Ященко'],['other','Разное']];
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
function taskNumber(t){return num===10?t.sourceMeta?.sequence??t.number:t.sourceMeta?t.sourceMeta.sequence+' · №'+t.sourceMeta.originalNumber:t.number;}
function taskTags(t){
  if(!t)return '';
  const keys=sourceKeys(t);
  const verified=keys.includes('real-ege');
  if(num===10)return tag(t.kind==='a'?'Аналог':'Прототип')
    +'<span class="tag source-'+(keys.includes('fipi')?'fipi':'other')+'">'+h(t.source||'Разное')+'</span>';
  if(t.sourceMeta){
    const meta=t.sourceMeta;
    const refs=meta.sources||[];
    const fipi=refs.find(ref=>ref.type==='fipi');
    const exam=refs.find(ref=>ref.type==='exam');
    const analogue=t.kind==='a'||refs.some(ref=>ref.relation!=='exact');
    return tag(analogue?'Аналог':'Прототип')
      +(verified&&(!exam||exam.relation!=='exact')?tag('Реальный ОГЭ'):'')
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
  root.innerHTML=drawingMarkup(content);
  typeset(root);
}
function typeset(node) {
  if(node)window.OgeDrawings.emphasizeTruth(node);
  const mj=window.MathJax;
  if(!mj?.startup?.promise)return;
  typeset.queue=(typeset.queue||mj.startup.promise).then(()=>node?.isConnected && mj.typesetPromise([node])).catch(()=>{});
}
function route({keep=false}={}) {
  const q=new URLSearchParams();
  if(num) q.set('n',app()?.number||num);
  if(workId) q.set('w',workId);
  if(num&&informaticsView&&!teacher()&&!workId&&tab!=='works')q.set('practice','1');
  const target=location.pathname+location.search+(q.size?'#'+q:'');
  if(keep) history.replaceState(null,'',target); else history.pushState(null,'',target);
}
function resetExercise() {clearGrid();introFor='';sourceRecord=false;workId='';itemId='';practiceId='';current=null;feedback='';help='';helpWasSolution=false;nativeExpanded=false;trainerTask='';nativeTools=[];lessonTask=null;}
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
const sourceSections=()=>[6,7,8,9,10].includes(num);
const sourceGroup=task=>sourceKeys(task).includes('fipi')?'ФИПИ':'Разное';
async function loadTrainer() {
  if(!studentId||!app()?.file){record=null;tasks=[];return;}
  const [results,catalog]=await Promise.all([get('read'),get('catalog')]);
  info=results.info;record=results.record;tasks=catalog.tasks;
  if(sourceSections())tasks.sort((a,b)=>Number(sourceGroup(b)==='ФИПИ')-Number(sourceGroup(a)==='ФИПИ')
    ||(num===10?(a.difficulty??Infinity)-(b.difficulty??Infinity):0));
  bankArchive=catalog.bankArchive||[];reviewMaterials=catalog.reviewMaterials||{};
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
  num=apps.find(a=>a.file&&(a.num===next||a.number===next))?.num||0;
  tab='cards';filter.home='';catalogIndex=0;resetExercise();
  if(identity?.role){
    if(num){
      await loadTrainer();
      const linked=tasks.find(t=>t.variant==='original'&&t.id===params.get('task'));
      const requested=record?.works.find(w=>w.id===params.get('w'));
      if(linked&&!params.has('w')){if(teacher())lesson=true;await openPractice(linked);}
      else if(requested && (teacher()||openable(requested))) await enterWork(requested,false);
      else if(!teacher() && !params.has('practice') && record?.works.some(outstanding)) await showAssignments(false);
      else if(!teacher()&&!informaticsView) await firstPractice();
    } else await loadOverview();
  }
  render();
}
function renderHeader() {
  const title=app() ? '<span class="brand-mark">'+String(app().number||num).padStart(2,'0')+'</span><span><b>'+h(app().name)+'</b><small>'+subjectTitle+' ОГЭ</small></span>'
    : '<span class="brand-mark">'+(informaticsView?'01':'∑')+'</span><span><b>ОГЭ · '+subjectTitle+'</b></span>';
  let nav=document.querySelector('[data-cabinet-sections]')?'':'<a class="quiet" href="../index.html">ЕГЭ</a>';
  if(api.pages)nav=identity?.role?'<a class="quiet" href="'+(informaticsView?'index.html':'index.html?subject=informatics')+'">'+(informaticsView?'Математика':'Информатика')+'</a>':'';
  if(identity?.role){
    if(num) {
      nav+=action('Все номера','home');
      nav+=action(teacher()?'Карточки':'Тренировка',teacher()?'cards':'native-full','','quiet'+(['cards','native'].includes(tab)?' selected':''));
      if(informaticsView){
        nav+=action('Мини-лекции','informatics-lesson')+(num===106?'':action('Тест по теории','informatics-test'))+action(num===106?'Памятка и методичка':'Памятка','informatics-memo');
        if(teacher())nav+=action('Тренажёр','informatics-trainer');
      }
      if(originalLessons.has(num))nav+=action(false?'Иллюстрации':'Тренажёр с разбором','oge-original');if(num===8||num===9)nav+=action('Теория раздела','math-memo');else if(![1,6,7,11].includes(num)&&window.OgeLessons[num])nav+=action('Теория','oge-theory')+action('Тест','oge-test');
      if(teacher())nav+=action('Заниматься вместе','study-together')+action('Разрешения','permissions');
    }
    if(num && record && !identity.practice){
      const size=record.works.filter(outstanding).length;
      nav+=action((teacher()?'Работы':'ДЗ')+(size?' · '+size:''),'works','','primary'
        +(record.works.some(assignedHomework)?' assigned':'')+(tab==='works'||workId?' current':''))+reportShortcut();
    }
    if(teacher()) nav+=(api.local&&studentId?action('Принять отчёт','report-receive'):'')+action('Ученики','profiles')+(api.local?action((informaticsView&&assignmentDrafts.size?'Назначить ДЗ и сохранить':'Сохранить прогресс')+(assignmentDrafts.size?' · '+assignmentDrafts.size:''),'save-pages','','primary'):'');
    nav+='<span class="identity">'+h(teacher()?(lesson?'Занятие · '+info.name:'Учитель'):info?.name||'Ученик')+'</span>'+action(identity.practice?'Войти за ДЗ':'Выйти','exit','','quiet');
  } else if(api.local) nav='<span class="tag slate">Локальная версия</span>';
  nav='<a class="quiet" href="../index.html">Главная</a>'+nav;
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
  else if(tab==='native'&&(num===1||num>=10)){renderCards();}
  else if(tab==='native'||(tab==='exercise'&&((num>=6&&num<=9)&&(!teacher()||lesson)&&!current?.json||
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
    shell('<div class="login-layout"><section class="login-intro"><h1>ОГЭ · '+subjectTitle+'</h1><p>Войдите по коду учителя, чтобы увидеть свои домашние задания. Вы также можете открыть тренировку.</p></section>'
      +'<section class="panel login"><h2>Вход ученика</h2><form id="pupil-login"><label>Код для входа<input name="login" required autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="64" placeholder="Код, который выдал учитель"></label>'
      +'<button class="primary">Войти</button></form><hr>'+action('Тренироваться без кода','free-practice')+'</section></div>');
    return;
  }
  shell('<div class="login-layout"><section class="login-intro"><h1>ОГЭ · '+subjectTitle+'</h1><p>Откройте нужный номер задания. В каждом тренажёре — свои домашние работы и прогресс.</p></section>'
    +'<section class="panel login"><h2>Вход ученика</h2><form id="pupil-login"><label>Имя для входа<input name="login" required autocomplete="username" maxlength="45" placeholder="Как сказал учитель"></label>'
    +(api.local?'<p class="note">Для пробы введите <b>Маша-17</b>.</p>':'<label class="inline"><input name="shared" type="checkbox"> Чужое устройство</label>')
    +'<button class="primary">Войти</button></form><hr><h2>Вход учителя</h2><div class="actions">'
    +action(api.local?'Войти в пробный режим':'Войти через Google','google','','quiet')
    +(!api.local?action('Получить ссылку на почту','email'): '')+'</div><hr>'+action('Тренироваться без кода','free-practice')+'</section></div>');
}
function pupilSelect() {
  if(!teacher())return '';
  return '<section class="panel context"><div><span class="label">Ученик</span><select id="pupil-select" aria-label="Ученик">'+
    (profiles.length?profiles.map(p=>'<option value="'+h(p.id)+'" '+(p.id===studentId?'selected':'')+'>'+h(p.name+(p.group?' · '+p.group:''))+'</option>').join(''):'<option>Добавьте ученика</option>')+
    '</select></div><div class="actions">'+action('Добавить ученика','new-profile')+(info?action('Карточка ученика','edit-profile'):'')
    +(info&&api.local?action('Код для GitHub','pages-code'):'')+'</div></section>';
}
function renderHome() {
  const due=apps.reduce((n,entry)=>n+(summary[entry.num]?.count||0),0);
  shell('<div class="hero"><div>'+title('Выберите номер задания', teacher()?'Откройте тренажёр и назначьте ДЗ на карточках.':identity.practice?'Выберите номер для самостоятельной тренировки.':'Внутри каждого номера доступны тренировка и отдельное ДЗ.')+'</div>'
    +(due?'<span class="tag assigned">Назначено работ · '+due+'</span>':'')+'</div>'+pupilSelect()
     +(informaticsView?[1]:[1,2]).map(part=>'<section class="catalog-part"><h2>Часть '+part+'</h2><div class="number-grid">'+apps.filter(entry=>(entry.number||entry.num<=19?1:2)===part).map(entry=>{
      const s=summary[entry.num];
      const label=s?.current || (s?.complete?'Решено':'');
      const assigned=Boolean(s?.homeworkCount || label==='Текущее ДЗ' || label==='Предстоящее ДЗ' || label==='Долг');
      return '<article class="number-card '+(!entry.file?'disabled':assigned?'has-assignment':'')+'">'
        + (entry.file?'<a href="#n='+(entry.number||entry.num)+'" data-action="trainer" data-value="'+entry.num+'">':'<div aria-disabled="true">')
        +'<span class="number-mark">'+(entry.num===1?'1–5':String(entry.number||entry.num).padStart(2,'0'))+'</span><h2>'+h(entry.name)+'</h2>'
        +'<span class="number-foot">'+(!entry.file?'Тренажёра пока нет':label?tag(label)+(s.count?' <span>Работ: '+s.count+'</span>':''):entry.count+' задач')+'</span>'
        +(entry.file?(identity.practice?'</a>':'</a><div class="number-actions actions">'
          +action(teacher()?'Работы':'ДЗ','overview-works',entry.num)
          +action('Отчёт учителю','report-list',entry.num)
          +'</div>'):'</div>')+'</article>';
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
  if(!w)return num===19||informaticsView?filtered:inTopicOrder(filtered,[...new Set(tasks.map(t=>t.topic))]);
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
const difficultyNames={1:'Базовый',2:'Средний',3:'Сложный'};
function wordTaskOrder(a,b){
  return (Number(a.difficulty)||4)-(Number(b.difficulty)||4)
    ||taskNumberOrder.compare(a.method||'',b.method||'')
    ||taskNumberOrder.compare(a.id,b.id);
}
function wordTaskLevel(task){return difficultyNames[task.difficulty]||'Уровень не указан';}
function wordTaskMethod(task){return task.method||'Способ решения не указан';}

function filterTasks(activeWork=null) {
  const q=filter.query.toLocaleLowerCase('ru').trim();
  const inWork=t=>activeWork?.items.some(i=>i.taskId===t.id&&i.variant===t.variant);
  const visible=tasks.filter(t=>(!activeWork||inWork(t))&&(!q || [t.number,t.title,t.originalTitle,t.topic,t.source,...Object.values(t.provenance||{}).map(ref=>ref.reference),t.question.replace(/<[^>]*>/g,' ')].join(' ').toLocaleLowerCase('ru').includes(q))
    && (!filter.topic||t.topic===filter.topic) && (!filter.kind||t.kind===filter.kind)
    && (activeWork||!informaticsView||teacher()||t.variant==='original'&&(t.kind!=='a'||sourceGroup(t)==='ФИПИ'))
    && (activeWork||num!==17||filter.topic!=='Вписанная окружность'||sourceKeys(t).includes('real-ege'))
    && matchesSource(t,filter.source)
    && ['type','method','difficulty'].every(key=>!filter[key]||String(t[key])===filter[key])
    && matchesStatus(filter.home,activeWork?inWork(t):cardHomework(t)||(!teacher()&&personalMark(t)))
    && matchesStatus(filter.favorite,record.favorites[favoriteKey(t)])
    && matchesStatus(filter.solved,solvedMark(t)));
  if(informaticsView)visible.sort((a,b)=>Number(sourceGroup(b)==='ФИПИ')-Number(sourceGroup(a)==='ФИПИ')
    ||Number(a.difficulty||3)-Number(b.difficulty||3)||(a.rank??0)-(b.rank??0)||taskNumberOrder.compare(String(a.number),String(b.number)));
  if(num===21)visible.sort(wordTaskOrder);
  if(num===19)visible.sort((a,b)=>taskNumberOrder.compare(String(a.sourceMeta?.sequence??a.number),String(b.sourceMeta?.sequence??b.number)));
  return visible;
}
function extraFilters(prefix){
  const metadata={type:'Тип',method:'Метод',difficulty:'Сложность'};
  return Object.entries(metadata).map(([key,label])=>{
    const values=[...new Set(tasks.map(t=>t[key]).filter(Boolean).map(String))].sort((a,b)=>a.localeCompare(b,'ru'));
    if(!values.length||num===10&&key==='difficulty')return '';
    return '<label>'+label+'<select id="'+prefix+'-'+key+'"><option value="">Все</option>'+values.map(value=>
      '<option value="'+h(value)+'" '+(filter[key]===value?'selected':'')+'>'+h(key==='difficulty'?(difficultyNames[value]||value):value)+'</option>').join('')+'</select></label>';
  }).join('');
}
function renderCards() {
  const pending=record.works.filter(outstanding).sort((a,b)=>Number(openable(b))-Number(openable(a)));
  shell((teacher()?pupilSelect():'')+
    (pending.length && !teacher()?'<section class="panel callout'+(assignedHomework(pending[0])?' has-assignment':'')+'"><div><strong>Есть задания</strong><p>'+h(pending[0].title)+' · '+count(pending[0])+' из '+pending[0].items.length+' решено</p></div>'
      +(openable(pending[0])?action(count(pending[0])?'Продолжить ДЗ':'Выполнить ДЗ','open-work',pending[0].id,'primary'+(assignedHomework(pending[0])?' assigned':'')):tag(status(pending[0])))+'</section>':'')
    +'<section class="page-title cards-heading"><h1>'+(teacher()?'Выбор задач для ДЗ':'Тренировка')+'</h1>'
    +(teacher()?'<p>'+h(info.name)+' · '+h(week().label)+'</p>':'')+(num===11?'<div class="actions">'+action('ТЕСТ','graph11-test')+'</div>':'')+'</section>'
    +'<div class="trainer-layout with-sidebar"><aside class="panel toolbar catalog-sidebar"><div class="actions">'+printControl()+'</div><div class="filters"><label>Поиск<input id="card-query" type="search" value="'+h(filter.query)+'" placeholder="Номер, тема или условие"></label>'
    +'<label>Тема<select id="card-topic"><option value="">Все темы</option>'+[...new Set(tasks.map(t=>t.topic))].map(topic=>'<option '+(topic===filter.topic?'selected':'')+'>'+h(topic)+'</option>').join('')+'</select></label>'
    +'<label>Вариант<select id="card-kind"><option value="">Все</option><option value="p" '+(filter.kind==='p'?'selected':'')+'>Прототипы</option><option value="a" '+(filter.kind==='a'?'selected':'')+'>Аналоги</option></select></label>'
    +'<label>Источник<select id="card-source">'+sourceOptions(filter.source)+'</select></label>'
    +extraFilters('card')+'</div>'+statusSwitches()+'<p class="note" id="card-filter-count" role="status"></p>'
    +(teacher()?'<div class="actions toolbar-actions">'+tag('ДЗ · '+tasks.filter(t=>selectedForHomework(t)&&!inWeekly(t)?.done).length)+bulkFlagControl()
      +action(bankMode?'Закрыть банк задач':'Банк задач','bank-toggle')
      +(bankMode?action('Добавить из JSON','bank-json')+action('Архив задач · '+bankArchive.length,'bank-archive-list'):'')+'</div>':'')
    +'</aside>'+(num===11?'<div class="graph11-catalog-content">'+graph11Controls()+'<section id="card-list"></section></div>':'<section id="card-list"></section>')+'</div>');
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
    +'<span class="task-code">'+h(taskNumber(t))+'</span><span class="tag">'+h(t.source||'Разное')+'</span>'
    +action(fav?'★':'☆','favorite',t.cardId,'icon-button'+(fav?' starred':''),'aria-label="'+(fav?'Убрать из избранного':'В избранное')+'" aria-pressed="'+fav+'"')+'</div>'
    +'<div class="card-title"><strong>'+h(t.title)+'</strong></div>'
    +'<div class="chips">'+(marked&&(!teacher()||!selected||entry?.done)?'<span class="tag assigned">ДЗ назначено</span>':'')+taskTags(t)+'</div>'
     +action('Решено','task-flag','solved|'+t.cardId,solvedMark(t)?'primary':'quiet','aria-pressed="'+solvedMark(t)+'"')
    +'<div class="condition">'+t.question+'</div>'+(t.figure?'<div class="figure">'
      +([14,17].includes(num)?'<div class="note">Итоговый чертёж</div>':'')+t.figure+'</div>':'')
    +reviewLinks(t)+'<div class="card-bottom"><div class="actions">'+action(teacher()?'Открыть задачу':'Открыть','practice',t.cardId,'primary')
    +(teacher()&&num===21&&t.edit?.solution?action('Разбор','word-preview',t.cardId):'')
    +(teacher()&&t.answer!==null?'<span class="answer-key">Ответ '+h(String(t.answer).replace('.',','))+'</span>':'')+'</div>'
    +(teacher()?'<div class="actions task-stats">'+(bankMode?action('Изменить JSON','bank-json',t.cardId):'')
      +action('В архив','bank-confirm','archive|'+t.id)+action('Удалить','bank-confirm','delete|'+t.id)+'</div>':'')
    +(teacher()?'<div class="task-stats"><span class="tag green">С первого раза · '+clean+'</span><span class="tag orange">С ошибками или подсказкой · '+assisted+'</span>'+(archived?'<span class="tag slate">Без проверки попыток · '+archived+'</span>':'')+'</div><details><summary>История · '+completed+' решено</summary><p class="note">Попыток '+stats.length+'</p>'+stats.slice(0,8).map(i=>'<p class="note">'+h(i.title||(i.imported?'Старый прогресс':'Тренировка'))+' · '+(i.done?'решено':'начато')+(i.imported&&!i.attemptsKnown?'':' · ошибок '+i.wrong)+(i.hints?' · с подсказкой':'')+(i.partsTotal?' · частей '+i.partsSolved+'/'+i.partsTotal:'')+'</p>').join('')+'</details>':'')+'</div></article>';
}
function renderCardList() {
  const list=$('#card-list');
  if(!list) return;
  const storyMenu=num===1?'<nav class="actions">'+tasks.filter(t=>window.OgeRecipes[t.id]&&t.id.endsWith('-1')&&t.variant==='original').map(t=>action(t.topic,'story-start',t.id)).join('')+'</nav>':'';
  const visible=filterTasks(),filtered=Object.entries(filter).some(([key,value])=>key!=='limit'&&Boolean(value));
  const one=!teacher()||lesson;
  list.classList.toggle('single-task-catalog',one);
  catalogIndex=Math.min(catalogIndex,Math.max(visible.length-1,0));
  let end=filter.limit;
  if(num===21){
    while(visible[end]&&visible[end-1]?.id===visible[end].id)end++;
  }
  const shown=one?visible.slice(catalogIndex,catalogIndex+1):filtered?visible:informaticsView?['fipi','other'].flatMap(source=>visible.filter(t=>sourceKeys(t).includes(source)).slice(0,end))
    :sourceSections()?['ФИПИ','Разное'].flatMap(source=>visible.filter(t=>sourceGroup(t)===source).slice(0,end)):visible.slice(0,end);
  const groupOf=sourceSections()?sourceGroup:t=>t.topic;
  const topics=[...new Set(shown.map(groupOf))];
  const total=$('#card-filter-count');
  if(total)total.textContent='Найдено задач: '+visible.length;
  const orderedAcrossTopics=num===19&&topics.length>1;
  const wordCatalog=num===21?[...new Set(shown.map(wordTaskLevel))].map(level=>{
    const levelTasks=shown.filter(task=>wordTaskLevel(task)===level);
    const methods=[...new Set(levelTasks.map(wordTaskMethod))];
    return '<section class="task-section word-catalog-level"><h2>'+h(level)+'</h2>'+methods.map(method=>
      '<section class="word-catalog-method"><h3>'+h(method)+'</h3><div class="card-grid">'+levelTasks.filter(task=>wordTaskMethod(task)===method).map(card).join('')+'</div></section>').join('')+'</section>';
  }).join(''):'';
  const sourceCatalog=informaticsView?['fipi','other'].map(source=>{
    const cards=shown.filter(t=>sourceKeys(t).includes(source));if(!cards.length)return '';
    return '<section class="task-section"><h2>'+(source==='fipi'?'ФИПИ':'Разное')+' <span>'+visible.filter(t=>sourceKeys(t).includes(source)).length+'</span></h2><div class="card-grid">'+cards.map(card).join('')+'</div></section>';
  }).join(''):'';
  const markup=storyMenu+(informaticsView?sourceCatalog:num===21?wordCatalog:orderedAcrossTopics?'<div class="card-grid">'+shown.map(card).join('')+'</div>':topics.map(topic=>'<section class="task-section"><h2>'+h(topic)+' <span>'+(sourceSections()?visible:shown).filter(t=>groupOf(t)===topic).length+'</span></h2>'+'<div class="card-grid">'
    +shown.filter(t=>groupOf(t)===topic).map(card).join('')+'</div></section>').join(''))
    +(one&&visible.length?'<nav class="actions catalog-navigation" aria-label="Задачи по фильтру">'
      +action('← Назад','catalog-step','-1','quiet',catalogIndex<=0?'disabled':'')
      +'<span class="note">'+(catalogIndex+1)+' из '+visible.length+'</span>'
      +action('Далее →','catalog-step','1','primary',catalogIndex>=visible.length-1?'disabled':'')+'</nav>':'')
    +(!one&&shown.length<visible.length?'<div class="load-more">'+action('Показать ещё · '+(visible.length-shown.length),'more')+'</div>':'')
    +(!shown.length?'<div class="empty">Задачи по этим фильтрам не найдены.</div>':'');
  list.innerHTML=drawingMarkup(markup);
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
  clearGrid();
  itemId=id;feedback=help='';helpWasSolution=false;
  const w=work();
  if(!w) return;
  const i=w.items.find(x=>x.id===id);
  if(!i) return;
  introFor=num===1&&i.taskId.endsWith('-1')?i.taskId:'';sourceRecord=false;
  current=(teacher()?await get('teacher-question',{workId,itemId}):await change('open',{workId,itemId})).question;
  if(num===14&&current&&!current.legacy&&!current.json)focusView=true;
}
function exerciseItem() {
  return work()?.items.find(i=>i.id===itemId) || record.practice[practiceId];
}
async function openPractice(t){
  resetExercise();trainerTask=t.cardId;nativeExpanded=true;tab='exercise';practiceId=favoriteKey(t);
  current=(await change('open',{taskId:t.id,variant:t.variant})).question;
  if(num===1&&t.id.endsWith('-1'))introFor=t.id;
  if(num===14&&current&&!current.legacy&&!current.json)focusView=true;
}
async function firstPractice(){
  const ordered=num===21?[...tasks].sort(wordTaskOrder):tasks;
  const first=ordered.find(t=>!solvedMark(t))||ordered[0];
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
  const inline=false?match.querySelector('.condside'):null;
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
    homeworkPenalty:managed&&!locked&&homeworkSolutionAddsTask(),
    flags:nativeTaskFlags(),boardNavigation:false?planimetryBoardNavigation():null,boardCanComplete:num===17&&Boolean((!teacher()||lesson)&&current?.reviewMode&&!i?.done),
    state:i?{wrong:i.wrong,hints:i.hints,usedFormula:i.usedFormula,usedSolution:i.usedSolution,done:i.done,answer:i.answers.findLast(a=>a.ok)?.answer||'',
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
  const groupName=t=>num===21?wordTaskLevel(t)+' · '+wordTaskMethod(t):sourceSections()?sourceGroup(t):t.topic;
  const grouped=[...new Set((num===21?[...tasks].sort(wordTaskOrder):tasks).map(groupName))];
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
  const theoryTools=(false?[]:nativeTools).filter(tool=>/теори|памят|сцен|визуал|дети по кругу|распределение по группам|кубик|дерево вероятност/i.test(tool.label));
  
  const returningToMenu=num===14&&panel.hidden&&!focusView;
  panel.hidden=focusView;
  panel.parentNode.classList.toggle('with-sidebar',!panel.hidden);
  if(panel.hidden)return;
  const markup='<header class="trainer-side-head"><strong>Решено '+tasks.filter(t=>seen.has(t.id+'|'+t.variant)).length+' из '+tasks.length+'</strong><p class="note" role="status">Найдено задач: '+matching.length+'</p></header>'
    +'<div class="trainer-filters"><label>Вариант<select id="trainer-kind"><option value="">Все</option><option value="p" '+(filter.kind==='p'?'selected':'')+'>Прототипы</option><option value="a" '+(filter.kind==='a'?'selected':'')+'>Аналоги</option></select></label>'
    +'<label>Источник<select id="trainer-source">'+sourceOptions(filter.source)+'</select></label>'
     +((num===6||num===7)?'<div class="actions">'+action('Банк задач','cards')+'</div>':'')+extraFilters('trainer')+'</div>'+statusSwitches(filter,'lesson-status')+(teacher()?'<div class="actions">'+bulkFlagControl()+'</div>':'')+(!matching.length?'<p class="note">Задачи по этим фильтрам не найдены.</p>':'')
    +grouped.map((topic,index)=>{
      const entries=menuTasks.filter(t=>groupName(t)===topic);
      if(!entries.length)return '';
      const currentTopic=groupName(tasks.find(t=>t.cardId===activeCard)||entries[0])===topic;
      const theory=num===11?action('ТЕСТ','graph11-test',entries[0].graph11?.mode||''):[8,9].includes(num)&&currentTopic?action('Теория раздела','math-memo'):[1,6,7,8,9,10].includes(num)?'':(num<13||num===15||currentTopic&&theoryTools.length?action('Теория','native-theory',entries[0].id):'')+(num!==10&&currentTopic&&theoryTools.length?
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
        const number=num===21?t.number+({home:' ДЗ',extra:' Отр.'}[t.variant]||''):num===13?t.number:String(t.sourceMeta?.sequence??t.number)+(t.kind==='a'&&!/[аa]$/i.test(t.number)?'а':'');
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
let introFor='',inkTool='pen';
const storyInk=new Map();
const storyCards=()=>tasks.filter(t=>t.topic===current.topic&&t.variant==='original');
function storyParts(html){
 const box=document.createElement('div');box.innerHTML=html.replace(/(<img\b[^>]*?\s)src=/gi,'$1data-oge-src=');const common=box.querySelector('details');
 const intro=common?.cloneNode(true)||document.createElement('div');intro.querySelector('summary')?.remove();common?.remove();
 box.querySelectorAll('hr').forEach(x=>x.remove());return {intro,box};
}
let gridValues=[],gridChecked=false,storyHintCount=0,storyHintsOpen=false;
function clearGrid(){graph11Draft=[];gridValues=[];gridChecked=false;storyHintCount=0;storyHintsOpen=false;}
const storyColumns={
 'apartment-1':['Гостиная','Прихожая','Спальня','Кухня','Санузел'],
 'tariffs-1':['1 ГБ','3 ГБ','3,25 ГБ','1,5 ГБ'],
 'tariffs-2':['175 мин','300 мин','275 мин','150 мин'],
 'УЧАСТКИ-1':['Гараж','Баня','Жилой дом','Яблони'],
 'paper-1':['A6','A5','A4','A3'],
 'travel-1':['Пирожки','Княжеское','Рябиновка'],
 'travel-6':['Богданово','Горюново','Доломино','Егорка'],
 'stove-1':['16 м³','8,5 м³','11 м³'],
 'stove-12':['15 кг','40 кг','48 кг']
};
function responseGrid(id,columns){
 const months=id.startsWith('tariffs'),pattern=months?'(?:[1-9]|1[0-2])':'[0-9]';
 const values=gridValues;
 return '<table class="response-grid"><caption>Ответ</caption><thead><tr>'+columns.map(c=>'<th scope="col">'+h(c)+'</th>').join('')+'</tr></thead><tbody><tr>'+columns.map((c,i)=>'<td><input aria-label="'+h(c)+'" form="answer-form" name="cell" inputmode="numeric" pattern="'+pattern+'" required maxlength="'+(months?2:1)+'" autocomplete="off" value="'+h(values[i]||'')+'" '+(gridChecked?'readonly':'')+'></td>').join('')+'</tr></tbody></table>';
}
function storyHintSteps(){
  const text=window.OgeRecipes[current.id]||'';
  return text.trim().split(text.includes('\n')?/\n+/:/(?<=[.!?])\s+(?=[А-ЯЁ])/u).filter(Boolean);
}
function storyHintLabel(steps){
  if(storyHintCount>=steps.length)return storyHintsOpen?'Свернуть подсказки':'Показать подсказки';
  return storyHintCount?'Следующая подсказка':'Подсказка';
}
function updateStoryHints(){
  const panel=$('#story-hints'),button=$('.story-footer [data-action="story-tip"]');
  if(!panel||!button)return;
  const steps=storyHintSteps();
  panel.hidden=!storyHintsOpen;
  panel.innerHTML=storyHintsOpen?'<h3><span aria-hidden="true">💡</span> Подсказки</h3>'+steps.slice(0,storyHintCount).map(line=>
    '<p class="number-step">'+h(line).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')+'</p>').join(''):'';
  button.textContent=storyHintLabel(steps);
  button.setAttribute('aria-expanded',String(storyHintsOpen));
  if(storyHintsOpen){typeset(panel);panel.lastElementChild?.scrollIntoView({block:'nearest'});}
}
function formatStoryCondition(container){
  const breakBefore=/([.!?])\s+(?=(?:Вход в|Кроме неё|В квартире|В кухне|В гостиной|Окон в|Для прогрева|В таблице|При входе|Все дорожки|К участку|Пользуясь|Заполните|Планируется|Найдите|Сколько|На сколько|Ответ дайте|Округлите)\s)/g;
  for(const p of container.querySelectorAll('p')){
    for(const node of [...p.childNodes]){
      if(node.nodeType!==Node.TEXT_NODE)continue;
      const lines=node.textContent.replace(breakBefore,'$1\n').split(/\n+/).map(line=>line.trim()).filter(Boolean);
      if(lines.length<2)continue;
      const content=document.createDocumentFragment();
      lines.forEach((line,i)=>{
        if(i)content.append(document.createElement('br'));
        content.append(line);
      });
      node.replaceWith(content);
    }
  }
}
function storyHomework(){
  return !teacher() && work()?.kind==='homework';
}
function homeworkSolutionAddsTask(){
  const w=work(), item=exerciseItem();
  return Boolean(item&&storyHomework()&&!info.withTeacher&&w.state==='assigned'&&!item.done&&!item.storyPenalty&&!item.penaltyOf
    &&!w.items.some(row=>row.penaltyOf===item.id));
}
function solutionButton(label='Разбор',name='solution'){
  return action(homeworkSolutionAddsTask()?(num===11?'Решение (+ штрафная задача)':'Разбор (+ штрафная задача)'):label,name);
}
function showStoryHelp(title,body,penalty,solution=null){
  if(penalty&&storyHomework()){
    const button=$('.story-footer [data-action="solution"]');
    if(button)button.textContent='Разбор';
  }
  const visual=$('.story-surface .plan')||$('.story-surface .story-assets');
  const art=visual?.innerHTML.trim()?visual.outerHTML:'';
  const content=solution
    ? solution.steps.map(step=>'<p class="explanation-step">'+h(step).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')+'</p>').join('')
      +'<p class="story-answer"><span aria-hidden="true">✓</span> <strong>Ответ</strong> <b>'+h(solution.answer)+'</b></p>'
    : '<div class="explanation-step">'+body+'</div>';
  const indicator=solution?'📝':'💡';
  const video=solution&&window.OgeStoryVideos[current.id];
  const videoLink=video?'<p><a class="quiet story-video" href="'+h(video)+'" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">🎬</span> Видеоразбор</a></p>':'';
  dialog(title,'<div class="story-explanation">'+(art?'<div class="help-figure">'+art+'</div>':'')
    +'<section><div class="full-solution"><span class="story-help-icon" aria-hidden="true">'+indicator+'</span>'+content+'</div>'+videoLink
    +(penalty&&storyHomework()?'<p class="note">Задание на отработку добавлено в ДЗ.</p>':'')+'</section></div>','reading-dialog');
}
function apartmentAnswerVerified(answer){
 return answer.ok&&!answer.withTeacher&&String(answer.answer).replace(/\s/g,'')==='62471';
}
function verifiedStoryMapping(id){
  const attempts=workId
    ? (work()?.items||[]).filter(item=>item.taskId===id&&item.variant==='original'&&!item.penaltyOf)
    : [record.practice?.[id]];
  return attempts.some(item=>item?.answers?.some(answer=>id==='apartment-1'?apartmentAnswerVerified(answer):answer.ok));
}
function drawStory(){
 const id=current.id,step=Number(id.split('-').pop()),apt=id.startsWith('apartment-'),introPage=introFor===id;
 const cards=storyCards(),index=cards.findIndex(t=>t.id===id);
 const {intro,box}=storyParts(current.question);
 const needsContext={
  'КВАРТИРЫ':[1,2,5,7,11],'ТАРИФЫ':[1,2,3,4,5,6,7,14],'ШИНЫ':[2,3,4,5,6],
  'УЧАСТКИ':[1,2,3,4,6,7,10,11,12,13],'ДОРОГИ':[1,2,3,4],'ПЕЧКА':[1,5,6],'БУМАГА':[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17]
 };
 const apartmentScene=apt?window.apartmentScene(step):null;
 const needed=introPage||((!apt||apartmentScene==='A')&&needsContext[current.topic]?.includes(step));
 if(apt)intro.innerHTML=intro.innerHTML.replace('В правой части рисунка','Под планом');
 if(id==='travel-6'){
  const statement=box.querySelector('p'),split=statement.textContent.indexOf('Пользуясь описанием');
  if(split>0){const description=document.createElement('details'),head=document.createElement('summary');head.textContent='Описание маршрутов';const routes=document.createElement('p');routes.style.whiteSpace='pre-line';routes.textContent=statement.textContent.slice(0,split);description.append(head,routes);statement.textContent=statement.textContent.slice(split);statement.before(description);}
 }
 if(id==='travel-7'||id==='travel-13')box.insertAdjacentHTML('beforeend','<details><summary>Расстояния по шоссе</summary><p>Антоновка — Доломино: 12 км<br>Доломино — Егорка: 4 км<br>Егорка — Ванютино: 12 км<br>Ванютино — Горюново: 15 км<br>Ванютино — Жилино: 9 км<br>Жилино — Богданово: 12 км</p></details>');
 if(id==='stove-1')box.querySelector('p')?.insertAdjacentHTML('beforeend','<br>Используйте номер каждой печи один раз.');
 const columns=!introPage&&storyColumns[id];
 if(columns){
  const table=box.querySelectorAll('table');
  if(id!=='paper-1'&&id!=='stove-12')table[table.length-1]?.remove();
  for(const p of box.querySelectorAll('p'))p.innerHTML=p.innerHTML.replace(/Заполните таблицу, в бланк[\s\S]*$/i,'Впишите ответ в каждую ячейку.');
 }
 const assets=document.createElement('div'),source=introPage?intro:box;
 const plan=apt&&(introPage||step<=8||id==='apartment-11');
 if(plan){
   const scene=introPage?1:step;
   const showNames=verifiedStoryMapping('apartment-1');
   source.querySelectorAll('img').forEach(im=>im.remove());
   assets.innerHTML=window.apartmentPlan(scene,showNames);
 }
 else{
 source.querySelectorAll('img').forEach(im=>assets.append(im));
 if(!assets.children.length&&needed&&!introPage){const im=intro.querySelector('img');if(im)assets.append(im.cloneNode(true));}
 if(!assets.children.length&&source.querySelector('table'))assets.append(source.querySelector('table'));
 }

 const vectorMap={"f7326ae": "tariffs", "072958d": "tariffs", "e588d54": "garden-a", "2e98c33": "garden-a", "45a2c4a": "garden-b", "0793f47": "road-a", "2443b4c": "road-a", "2304da7": "road-a", "cbca006": "road-a", "36f855f": "road-b", "525c0e5": "paper", "b6e6cfe": "tyre", "2676aab": "oven-a", "7614f7c": "oven-b", "c20caa1": "road-c", "6b9ffc5": "road-c", "6c38326": "road-c-dist"};
 for(const pic of assets.querySelectorAll('img')){
  const src=pic.getAttribute('data-oge-src')||pic.getAttribute('src'),key=vectorMap[src.split('/').pop().slice(0,7)];
  if(key){
    const matchingTask={'garden-a':'УЧАСТКИ-1','road-a':'travel-1','road-c':'travel-6','road-c-dist':'travel-6'}[key];
    const named=matchingTask?verifiedStoryMapping(matchingTask):['garden-b','road-b'].includes(key);
   pic.dataset.plan=key;pic.dataset.ogeSrc='story-plans/'+key+(named?'-names':'')+'.svg';
  }else if(src.includes('bd22dbe')||src.includes('17c67a1'))pic.remove();
 }
 intro.querySelectorAll('img').forEach(im=>im.remove());
 const artKey=plan?'plan-'+window.apartmentScene(introPage?1:step):(assets.querySelector('img')?.dataset.plan||assets.querySelector('img')?.getAttribute('data-oge-src')||id);
 const controls=action('Перо','ink-pen')+action('Ластик','ink-eraser')+action('Отменить штрих','ink-undo')+action('Увеличить','ink-zoom');
 formatStoryCondition(intro);
 formatStoryCondition(box);
 const item=exerciseItem();
 if(columns&&!gridValues.length&&item?.storyCells?.length===columns.length){
   gridValues=item.storyCells;
   gridChecked=Boolean(item.done&&item.answers?.some(answer=>id==='apartment-1'?apartmentAnswerVerified(answer):answer.ok));
 }
 const answered=columns?gridChecked:item?.done;
 const last=workId?work()?.items.at(-1)?.id===itemId:index===cards.length-1;
 shell('<section class="story-board"><div class="story-tools"><h1>'+h(current.topic)+' · '+(introPage?'Общее условие':(index+1)+' / '+cards.length)+'</h1>'+controls+action('В кабинет',workId?'works':'cards')+'</div><div class="story-body"><div class="story-sheet"><div class="story-surface">'+(plan?assets.innerHTML:'<div class="story-assets">'+assets.innerHTML+'</div>')+'<svg class="ink" aria-label="Слой для рисования"></svg></div>'+action('Уменьшить','ink-zoom','','sheet-close')+'</div><section class="story-copy"><div class="story-reading">'
 +(introPage?'<h2>Общее условие</h2>'+intro.innerHTML:'<h2>Вопрос '+(index+1)+'</h2>')
 +(introPage?'':box.innerHTML+(columns?responseGrid(id,columns):'')+(needed&&intro.textContent.trim()?'<details><summary>Общее условие</summary>'+intro.innerHTML+'</details>':'')+'<section id="story-hints" class="number-help" hidden aria-live="polite"></section>')+'</div><footer class="story-footer">'
 +(!introPage?(!answered?'<form id="answer-form">'+(columns?'':'<input name="answer" id="answer" aria-label="Ответ" placeholder="Ответ" required autocomplete="off">')+'<button class="primary">Проверить</button></form>':'<b>Верно</b>')+(feedback?'<p role="status">'+h(feedback)+'</p>':''):'')+'<div class="actions">'+action('← Назад','story-prev')+(!introPage?action(storyHintLabel(storyHintSteps()),'story-tip','','quiet','aria-controls="story-hints" aria-expanded="'+storyHintsOpen+'"')+(current.hasSolution?solutionButton('Разбор','solution'):'')+((teacher()||record.permissions?.autoCalc===true)?action('Калькулятор','calculator'):''):'')+action(!introPage&&last?(workId?'К работам':'К сюжетам'):'Далее →','story-next','','primary')+'</div></footer></section></div></section>');
 if(!introPage)updateStoryHints();
 const svg=$('.story-surface .ink'),pic=$('.story-surface img'),planSvg=$('.story-surface .plan');
 const key=studentId+'|'+current.topic+'|'+artKey;let strokes=storyInk.get(key)||[];storyInk.set(key,strokes);
 function updateBox(){if(planSvg)svg.setAttribute('viewBox',planSvg.getAttribute('viewBox'));else svg.setAttribute('viewBox','0 0 '+(pic?.naturalWidth||1000)+' '+(pic?.naturalHeight||700));}
 updateBox();if(pic)pic.addEventListener('load',updateBox);
 let active=null,erased=false;
 function repaint(){svg.innerHTML=strokes.map((line,i)=>'<path data-stroke="'+i+'" d="'+line+'" fill="none" stroke="#dc453f" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round" pointer-events="stroke"/>').join('');}
 function point(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());}
 function erase(e){const line=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-stroke]');if(line&&svg.contains(line)){strokes.splice(Number(line.dataset.stroke),1);repaint();}}
 svg.onpointerdown=e=>{if(active!==null)return;active=e.pointerId;svg.setPointerCapture(active);erased=inkTool==='eraser';if(erased)erase(e);else{const p=point(e);strokes.push('M'+p.x+' '+p.y+'l.001 .001');repaint();}};
 svg.onpointermove=e=>{if(active!==e.pointerId)return;if(erased){erase(e);return;}const p=point(e);strokes[strokes.length-1]+='L'+p.x.toFixed(2)+' '+p.y.toFixed(2);repaint();};
 svg.onpointerup=svg.onpointercancel=()=>{active=null;};
 const pick=()=>{for(const t of ['pen','eraser'])$('[data-action="ink-'+t+'"]').setAttribute('aria-pressed',String(t===inkTool));};pick();repaint();
 for(const t of ['pen','eraser'])$('[data-action="ink-'+t+'"]').onclick=e=>{e.stopPropagation();inkTool=t;pick();};
 $('[data-action="ink-undo"]').onclick=e=>{e.stopPropagation();strokes.pop();repaint();};
 document.querySelectorAll('[data-action="ink-zoom"]').forEach(btn=>btn.onclick=e=>{e.stopPropagation();$('.story-sheet').classList.toggle('expanded');});
  for(const cell of document.querySelectorAll('.response-grid input[maxlength="1"]'))cell.oninput=()=>{if(cell.validity.valid&&cell.value)cell.closest('td').nextElementSibling?.querySelector('input')?.focus();};
}
function sourceExercise(){
 const target='lessons/'+num+'.html?'+new URLSearchParams({profile:info?.name||'Гость',task:current.id});
 shell('<section class="source-board"><div class="story-tools"><h1>№ '+num+' · '+h(current.title||app().name)+'</h1>'+printControl()+action('Карточка и учёт','source-record')+action('В кабинет',workId?'works':'cards')+'</div><iframe title="Авторский тренажёр" id="source-exercise"></iframe></section>');
 $('#source-exercise').src=target;
}
let sourceRecord=false;


function renderExercise() {
  if(num===1&&current&&window.OgeRecipes[current.id]){drawStory();return;}
  if(originalLessons.has(num)&&num!==14&&!sourceRecord&&!storyHomework()&&current&&/^\d+$/.test(current.id)){sourceExercise();return;}

  const w=work(),i=exerciseItem()||(!w&&teacher()&&current?.json?{done:false,wrong:0,hints:0}:null);
  if(!current||!i){tab=w?'works':'cards';render();return;}
  const editable=(!teacher()||lesson)&&!i.done&&(!w||w.state==='assigned');
  const calc=!informaticsView&&(teacher()||record.permissions?.autoCalc!==false);
  const items=w?.items||[];
  const caption=w?.title||'Тренировка';
  shell('<section class="panel work-strip'+(w&&assignedHomework(w)?' has-assignment':'')+'"><div class="strip-head"><div><strong>'+h(caption)+'</strong> <span class="note">'+(w?count(w)+' / '+items.length+(w.due?' · Срок '+h(fmtDate(w.due)):''):'')+'</span>'
    +(w?' '+tag(status(w)):'')+'</div><div class="actions">'+(informaticsView||num===11?'':action('На доску','board'))+printControl()+action(focusView?'Вернуть меню':'Без меню','focus-view')
    +(calc?action('Калькулятор','calculator'):'')
    +reportShortcut()
    +action(w?'К списку работ':'К задачам',w?'works':'cards')+'</div></div>'
    +(w?renderWorkSteps(w):num===11?'<div class="actions">'+action('ТЕСТ','graph11-test',current.graph11?.mode||'')+'</div>':'')
    +'</section><div class="trainer-layout with-sidebar"><aside id="trainer-side" class="panel" aria-label="Темы и задачи"></aside><section class="panel exercise">'+graph11Controls()+'<div class="exercise-title"><div><span class="number-mark tiny">'+h(num===10?taskNumber(current):current.number)+'</span></div>'
    +'<div class="chips">'+tag(current.topic)+activeTaskTags()+'</div></div>'
    +(originalLessons.has(num)&&!storyHomework()?'<div class="actions">'+action('Открыть тренажёр с разбором','oge-original')+'</div>':'')
    +(informaticsView&&[102,103,104].includes(num)?'<div class="actions">'+action(num===104?'Граф и ответ':num===103?'Числовая прямая':'Помощники','informatics-tools')+'</div>':'')
    +'<div class="condition">'+current.question+'</div>'+([8,9].includes(num)&&!current.json?'<div class="actions">'+action('Памятка к задаче','math-memo',current.id)+'</div>':'')+reviewLinks(current)+(current.figure?'<div class="figure">'+current.figure+'</div>':'')
    +(num===11?'<div class="actions">'+action('Памятка к задаче','graph11-memo')
      +(!w&&(teacher()||info.withTeacher)&&current.graph11?.family?action('Новый аналог','graph11-analog'):'')
      +'</div>':'')
    +(num===10&&current.probability?'<div class="actions">'+action('Открыть схему','probability-scene')+'</div>':'')
    + (editable&&!current.reviewMode?'<form id="answer-form"'+(num===11?' class="graph11-answer-form"':'')+'>'+(num===11?window.OgeGraph11.answer(current,graph11Draft):'<label>Ответ<input id="answer" name="answer" placeholder="'+(informaticsView?'Введите ответ':num===10&&Array.isArray(current.probability)?'Четыре числа через пробел':'Число или выражение')+'" autocomplete="off" required maxlength="120"></label>')+'<button class="primary" type="submit">Проверить</button>'
      +(calc?action('Калькулятор','calculator'):'')+(![10,11].includes(num)&&current.steps?action(informaticsView&&help&&!helpWasSolution&&i.hints>=current.steps?'Свернуть подсказки':informaticsView&&i.hints>=current.steps?'Показать подсказки':informaticsView&&help&&!helpWasSolution&&i.hints>0?'Ещё подсказка':'Подсказка','hint'): '')+(current.hasSolution?informaticsView?informaticsReviewButtons():solutionButton(num===11?'Решение':'Разбор'):'')+'</form>':'')
    +(current.reviewMode?'<div class="actions">'+(current.hasSolution?solutionButton():'')+reviewControl()+'</div>':'')
    +(i.done&&(!teacher()||num===21&&lesson)&&!current.reviewMode&&current.hasSolution?'<div class="actions">'+(informaticsView?informaticsReviewButtons():action(num===11?'Решение':'Посмотреть разбор','solution'))+'</div>':'')
    +(teacher()?'<div class="actions">'+(Number.isFinite(current.answer)&&!lesson?'<span class="note">Ответ '+h(String(current.answer).replace('.',','))+'</span>':'')
      +(num===21&&current.hasSolution&&!lesson?action('Разбор','solution'):current?.edit?.solution&&!lesson?([10,11].includes(num)?action(num===11?'Решение':'Разбор','solution'):informaticsView?informaticsReviewButtons(true):action('Решение целиком','oge-read')):'')+(w?.kind==='homework'&&w.state==='assigned'&&!i.done?action('Снять ДЗ','unmark-work',i.id):'')+'</div>':'')
    +'<p class="note">Ошибок: '+i.wrong+([10,11].includes(num)?(i.usedSolution?' · открыт разбор':''):(i.hints?' · была подсказка':''))+'</p>'
    +(feedback?'<div id="feedback" role="status" class="feedback '+(i.done?'good':'bad')+'">'+h(feedback)+'</div>':'')
    +(num===10&&help?'<section class="probability-solution" aria-labelledby="probability-solution-heading"><div class="prob-solution-header"><h2 id="probability-solution-heading">Разбор</h2>'+action('Свернуть разбор','hide-help')+'</div><div class="prob-solution-steps">'+help+'</div></section>':help?'<div class="help"><div class="actions"><b>'+(helpWasSolution?'Разбор':false?'Формулы':'Подсказка')+'</b>'+(informaticsView&&!helpWasSolution&&i.hints>=current.steps?'':action(informaticsView&&!helpWasSolution?'Свернуть подсказки':'Скрыть','hide-help'))+'</div><div>'+help+'</div></div>':'')
    +'<div class="exercise-footer">'+taskNavigation()+'</div></section></div>');
  renderNativeSidebar();
  if(num===103&&informaticsView)window.InformaticsInk?.mount($('#main .exercise .condition'),studentId+'|'+workId+'|'+(itemId||current.id));
  if(informaticsView&&[101,102].includes(num))mountInformaticsCounter();
  if(feedback&&editable) $('#answer')?.focus();
}
function mountInformaticsCounter(){
  const condition=$('#main .exercise .condition');
  if(!condition)return;
  const status=document.createElement('span');status.className='tag slate';status.setAttribute('role','status');status.hidden=true;condition.after(status);
  const update=()=>{
    if(!condition.isConnected){document.removeEventListener('selectionchange',update);return;}
    const selection=getSelection(),text=selection?.toString().replace(/[\r\n]/g,'');
    if(!text||!condition.contains(selection.anchorNode)||!condition.contains(selection.focusNode)){status.hidden=true;return;}
    const characters=Array.from(text).length,spaces=Array.from(text).filter(char=>/\s/.test(char)).length;
    status.textContent='Символов '+characters+' · пробелов '+spaces;status.hidden=false;
  };
  document.addEventListener('selectionchange',update);
}
function informaticsReviewButtons(teacherPreview=false){
  if(num===106&&current.nativeTask){
    const penalty=homeworkSolutionAddsTask()?' (+ штрафная задача)':'';
    return action('Разбор'+penalty,'informatics-voice')+action('Разбор по шагам'+penalty,'informatics-steps');
  }
  if(num===105&&current.nativeTask)return action('Разбор','informatics-voice');
  if(num===104&&(!current.id.startsWith('fipi-')||current.nativeTask))return action('Разбор перебором','informatics-enumeration')+action('Разбор Дейкстрой','informatics-voice');
  const full=teacherPreview?action('Решение целиком','oge-read'):solutionButton(num===105?'Разбор':'Полный разбор');
  return full+(!current.id.startsWith('fipi-')&&num!==105?action('Разбор по шагам','informatics-voice'):'');
}
const graphNotes=new Map();
const graphNoteKey=()=>[studentId,workId||'practice',itemId||current?.id].join('|');
function openInformaticsFrame(mode,taskId){
  if(!informaticsView||!app()?.number)return;
  const titles={trainer:app().name,lesson:'Мини-лекции',test:'Тест по теории',memo:num===106?'Памятка и методичка':'Памятка',solution:num===104?'Разбор Дейкстрой':num===106?'Разбор':'Разбор по шагам',steps:'Разбор по шагам',enumeration:'Разбор перебором',tools:num===104?'Граф и ответ':num===103?'Числовая прямая':'Помощники'};
  const path=(api.pages?'informatics-trainers/':'../informatics/oge/')+app().number+'.html';
  dialog(titles[mode],'<iframe id="informatics-frame" title="'+h(titles[mode])+'" data-view="'+mode+'" data-task="'+h(taskId||'')+'" src="'+path+'" style="border:0;width:100%;height:84dvh"></iframe>','informatics-dialog');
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
  box.onclose=()=>{box.querySelector('iframe')?.contentWindow?.speechSynthesis?.cancel();window.speechSynthesis?.cancel();};
  box.removeAttribute('aria-label');
  box.innerHTML='<header><h2>'+h(title)+'</h2>'+action('×','close','','quiet','aria-label="Закрыть"')+'</header>'+drawingMarkup(content);
  box.classList.remove('board-dialog','reading-dialog','worksheet-dialog','sibir-dialog','stereo-theory-dialog','informatics-dialog','graph11-dialog');
  if(mode)box.classList.add(mode);
  if(!box.open) box.showModal();
  typeset(box);
}
function wordMathText(text){
 const plainMath=/(?:-?\d+(?:[,.]\d+)?|\b[xyStvT]\b)(?:\s*(?:[<>=+−-])\s*(?:-?\d+(?:[,.]\d+)?|\b[xyStvT]\b))*/g;
 return text.split(/(\\\([\s\S]*?\\\))/).map((part,i)=>{
  if(i%2)return '\\('+h(part.slice(2,-2).replace(/−/g,'-'))+'\\)';
  let out='',cursor=0;
  for(const token of part.matchAll(plainMath)){
   out+=h(part.slice(cursor,token.index));
   const tex=token[0].replace(/[,.]/g,'{,}').replace(/−/g,'-');
   out+='\\('+h(tex)+'\\)';
   cursor=token.index+token[0].length;
  }
  return out+h(part.slice(cursor));
 }).join('');
}
function wordSolutionComment(line, taskId, seen){
 if(!line.startsWith('\\(')||!line.includes('='))return '';
 const denominators=[...new Set([...line.matchAll(/\\frac\{[^{}]*\}\{([^{}]*x[^{}]*)\}/g)].map(match=>match[1]))];
 if(!seen.restrictions&&denominators.length>=1&&['1','2','4','5','6','12','13','14','15','17','21'].includes(taskId)){
  seen.restrictions=true;
  const restrictions=denominators.map(d=>'\\('+d+'\\ne0\\)').join(', ');
  return 'Знаменатели не равны нулю. '+restrictions+'.';
 }
 if(!seen.common&&['2','4'].includes(taskId)&&/\\frac\{2\}\{x\}=\\frac\{[^{}]+\}\{\d+\(x[+-]\d+\)\}/.test(line)){
  seen.common=true;return 'Приводим к общему знаменателю только дроби в правой части.';
 }
 if(!seen.common&&['1','2','4','5','6','12','13','14','15','17','21'].includes(taskId)
   &&denominators.length===1&&/\}\{[^{}]*\)\(|\}\{x\(|\}\{x\^2|\}\{\d+\s*-\s*x\^2/.test(line)){
  seen.common=true;
  return 'Приводим дроби в левой части к общему знаменателю. Числа пока не перемножаем.';
 }
 if(!seen.mean&&['16','18'].includes(taskId)&&/\\frac/.test(line)&&/V_|v=/.test(line)){
  seen.mean=true;
  return 'Весь путь делим на всё время движения.';
 }
 if(!seen.relative&&['7','19'].includes(taskId)&&(/[+−-]\d+\s*=/.test(line)||line.includes('относительно'))){
  seen.relative=true;
  return taskId==='19'?'Поезд и пешеход движутся в одну сторону. Вычитаем скорость пешехода из скорости поезда.':'При движении навстречу складываем скорости.';
 }
 if(!seen.fruit&&['9','20'].includes(taskId)&&/\\cdot.*=/.test(line)){
  seen.fruit=true;return 'Приравниваем массы сухого вещества до и после сушки.';
 }
 if(!seen.mixture&&['10','11'].includes(taskId)&&/x\s*\+\s*y\s*=/.test(line)){
  seen.mixture=true;return 'Для равных масс концентрация смеси равна среднему арифметическому двух концентраций.';
 }
 return '';
}
function showWordSolution(raw, penalty, task=current){
 const template=document.createElement('template');
 template.innerHTML=raw.replace(/\\\([\s\S]*?\\\)/g,formula=>formula.replace(/</g,'&lt;').replace(/>/g,'&gt;'))
  .replace(/<(?=\s*(?:\d|[xyStvT]\b))/g,'&lt;');
 const rows=[],seen={};
 for(const node of template.content.childNodes){
  if(node.nodeType===Node.ELEMENT_NODE&&node.matches('table')){
   for(const cell of node.querySelectorAll('td')){
    for(const entry of [...cell.childNodes])if(entry.nodeType===Node.TEXT_NODE){
     const formatted=document.createElement('template');
     formatted.innerHTML=wordMathText(entry.textContent);
     entry.replaceWith(formatted.content);
    }
   }
   rows.push('<div class="word-solution-row word-table-row"><div>'+node.outerHTML+'</div></div>');
   continue;
  }
  if(node.nodeType!==Node.TEXT_NODE)continue;
  for(const entry of node.textContent.split(/\r?\n|(?<=[.!?])\s+(?=[А-ЯЁ])/u)){
   const line=entry.replace(/\*\*/g,'').trim();
   if(!line)continue;
   const note=wordSolutionComment(line,task.id,seen);
   rows.push('<div class="word-solution-row"><div>'+wordMathText(line)+'</div>'
    +(note?'<aside><p>'+wordMathText(note)+'</p></aside>':'')+'</div>');
  }
 }
 dialog('Разбор задачи '+task.number,'<div id="word-solution" class="word-handwritten">'+rows.join('')+'</div>'
  +(penalty?'<p class="word-penalty" role="status">Назначен аналог для отработки.</p>':''),'reading-dialog');
}
function wordWorksheet(task,grid,allocation,factor){
 const sheet=task.wordSheet;
 if(!sheet)return '';
 const tables=sheet.tables||(sheet.headers?[sheet]:[]);
 const blanks=tables.map(table=>{
  const columns=table.headers.map(value=>'<th>'+h(value.replace(/\s*\([^)]*\)/g,''))+(/\([^)]*\)/.test(value)?' <span>(<i></i>)</span>':'')+'</th>').join('');
  const rows=table.rows.map(row=>'<tr><th scope="row">'+h(row)+'</th>'+table.headers.slice(1).map(()=>'<td></td>').join('')+'</tr>').join('');
  return '<table><thead><tr>'+columns+'</tr></thead><tbody>'+rows+'</tbody></table>';
 }).join('');
 const weight=sheet.equations+sheet.lines+2;
 const automatic=allocation!=='fixed';
 const height=automatic?10:5*weight*factor;
 return '<div class="word-worksheet">'+blanks
  +'<div class="word-writing"'+(automatic?' data-weight="'+weight+'"':'')+' style="height:'+height+'mm">'+grid+'<b class="word-answer">Ответ</b></div></div>';
}


function showBoardHelp(html){
  let panel=$('#board-review');
  if(!panel){panel=document.createElement('section');panel.id='board-review';panel.className='help';$('#work-board').before(panel);}
  panel.innerHTML='<div class="actions">'+action('Скрыть разбор','board-hide-review')+'</div><div class="full-solution">'+drawingMarkup(html)+'</div>';
  panel.hidden=false;typeset(panel);
}
const boardStrokes=new Map(),boardSizes=new Map();
let activeBoard=null;
function printControl(){return teacher()?action('Печать заданий','worksheet'):'';}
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
  return drawingMarkup('<div class="task-statement">'+task.question+'</div>'
    +(figure?'<div class="task-illustration">'+figure+'</div>':''));
}
const worksheetReviewAnswers={"13":{"1769579844355":"а) \\( \\pi k; \\ \\pm\\frac{\\pi}{6} + 2\\pi k, \\ k \\in \\mathbb{Z} \\)\nб) \\( 3\\pi; \\ \\frac{23\\pi}{6}; \\ 4\\pi \\)","1769578904342":"а) \\( \\frac{\\pi}{2} + \\pi k; \\ \\frac{\\pi}{4} + 2\\pi k; \\ \\frac{3\\pi}{4} + 2\\pi k, \\ k \\in \\mathbb{Z} \\)\nб) \\( -\\frac{5\\pi}{2}; \\ -\\frac{7\\pi}{4}; \\ -\\frac{3\\pi}{2}; \\ -\\frac{5\\pi}{4} \\)","1769569407036":"\\( a) \\frac{\\pi}{2} + \\pi n,\\quad -\\frac{\\pi}{3} + 2\\pi n,\\quad -\\frac{2\\pi}{3} + 2\\pi n,\\quad n \\in \\mathbb{Z};\\)\n\\( б)\\quad \\frac{7\\pi}{2},\\quad \\frac{11\\pi}{3},\\quad \\frac{9\\pi}{2}.\\)","1769582167891":"a) \\(\\pi + 8\\pi n,\\; 3\\pi + 8\\pi n,\\; n \\in \\mathbb{Z}\\)\nб) \\(\\pi\\)","Y11":"а) \\(-\\arctan 3+\\pi k;\\ \\frac{\\pi}{4}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\arctan 3+\\pi;\\ \\frac{5\\pi}{4};\\ -\\arctan 3+2\\pi\\)","1769572699926":"a) \\(2\\pi k,\\; k \\in \\mathbb{Z}\\)\n6) \\(-2\\pi\\)","1769568642180":"a) \\(-\\frac{\\pi}{2} + 2\\pi n,\\; -\\frac{\\pi}{6} + 2\\pi n,\\; -\\frac{5\\pi}{6} + 2\\pi n,\\; n \\in \\mathbb{Z};\\)\nб) \\(\\frac{19\\pi}{6},\\; \\frac{7\\pi}{2}.\\)","F15":"а) \\(\\frac{\\pi}{2}+\\pi k;\\ \\frac{5\\pi}{6}+2\\pi k;\\ -\\frac{5\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{17\\pi}{6};\\ -\\frac{5\\pi}{2};\\ -\\frac{3\\pi}{2}\\)","F44":"а) \\(\\frac{\\pi}{2}+\\pi k;\\ \\frac{\\pi}{4}+2\\pi k;\\ -\\frac{\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{15\\pi}{4};\\ -\\frac{7\\pi}{2};\\ -\\frac{5\\pi}{2}\\)","Y7":"а) \\(-\\frac{\\pi}{2}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{11\\pi}{2}\\)","1769579232607":"a) \\(\\frac{\\pi}{2} + \\pi n,\\; \\pi + 2\\pi m,\\; n, m \\in \\mathbb{Z}\\)\nб) \\(-\\frac{3\\pi}{2},\\; -\\pi,\\; -\\frac{\\pi}{2}\\)","1769568452227":"a) \\(\\frac{\\pi}{2} + \\pi n,\\; \\frac{\\pi}{3} + 2\\pi n,\\; -\\frac{\\pi}{3} + 2\\pi n,\\; n \\in \\mathbb{Z};\\)\nб) \\(-\\frac{5\\pi}{3},\\; -\\frac{3\\pi}{2},\\; -\\frac{\\pi}{2}.\\)","1778575318777":"a) \\(-\\frac{5}{2}; -\\frac{3}{2}; -\\frac{\\pi}{4} + \\pi k, \\, k \\in \\mathbb{Z}\\)\nб) \\(-\\frac{5\\pi}{4}; -\\frac{5}{2}\\)","1769571299369":"a) \\( \\pm \\frac{\\pi}{3} + \\pi k, \\, k \\in \\mathbb{Z} \\)\nб) \\( -\\frac{11\\pi}{3}; \\, -\\frac{10\\pi}{3}; \\, -\\frac{8\\pi}{3} \\)","1769579056825":"a) \\(\\pi k; -\\frac{\\pi}{4} + 2\\pi k; -\\frac{3\\pi}{4} + 2\\pi k, k \\in \\mathbb{Z}\\)\n6) \\(\\frac{7\\pi}{4}; 2\\pi; 3\\pi\\)","1769579748245":"a) \\(\\frac{\\pi}{2} + \\pi k\\); \\(\\frac{\\pi}{4} + 2\\pi k\\); \\(\\frac{3\\pi}{4} + 2\\pi k\\), \\(k \\in \\mathbb{Z}\\)\n\nb) \\(\\frac{3\\pi}{2}\\); \\(\\frac{9\\pi}{4}\\); \\(\\frac{5\\pi}{2}\\); \\(\\frac{11\\pi}{4}\\)","1769578991418":"a) \\(\\pi k; \\pm \\frac{2\\pi}{3} + 2\\pi k, \\, k \\in \\mathbb{Z}\\)\nb) \\(4\\pi; \\frac{14\\pi}{3}; 5\\pi\\)","F9":"а) \\(\\frac{\\pi}{2}+\\pi k;\\ \\frac{\\pi}{4}+2\\pi k;\\ \\frac{3\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{7\\pi}{2};\\ \\frac{17\\pi}{4};\\ \\frac{9\\pi}{2}\\)","F36":"а) \\(-\\frac{\\pi}{4}+2\\pi k;\\ \\frac{5\\pi}{4}+2\\pi k;\\ \\frac{\\pi}{3}+2\\pi k;\\ \\frac{2\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{13\\pi}{4};\\ \\frac{15\\pi}{4};\\ \\frac{13\\pi}{3}\\)","F62":"а) \\(\\frac{\\pi}{2}+2\\pi k;\\ -\\frac{\\pi}{4}+2\\pi k;\\ \\frac{5\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{11\\pi}{4};\\ -\\frac{9\\pi}{4};\\ -\\frac{3\\pi}{2}\\)","1780631508371":"a) \\(\\frac{\\pi}{2} + \\pi k,\\; \\frac{5\\pi}{4} + 2\\pi k,\\; \\frac{7\\pi}{4} + 2\\pi k,\\; k \\in \\mathbb{Z}\\)\nб) \\(\\frac{3\\pi}{2},\\; \\frac{7\\pi}{4},\\; \\frac{5\\pi}{2}\\)","1769580610122":"Ответ:\n\na) \\(\\pi k; \\frac{\\pi}{6} + 2\\pi k; \\frac{11\\pi}{6} + 2\\pi k, k \\in \\mathbb{Z}\\)\nб) \\(-\\frac{13\\pi}{6}; -3\\pi; -2\\pi\\)","1769569536477":"а) \\(\\frac{\\pi}{2} + \\pi n; \\quad -\\frac{\\pi}{3} + \\pi n, \\quad n \\in \\mathbb{Z}.\\)\nб) \\(-\\frac{7\\pi}{2}; \\quad -\\frac{10\\pi}{3}; \\quad -\\frac{5\\pi}{2}.\\)","1769581595188":"а)  \\(\\pi + 2\\pi n; \\quad \\pm \\frac{\\pi}{3} + 4\\pi m; \\quad n, m \\in \\mathbb{Z}\\)\nб)  \\(-\\frac{11\\pi}{3}; \\quad -3\\pi\\)","1778575045758":"а) \\(\\pi+2\\pi k;\\;\\frac{\\pi}{3}+4\\pi k;\\;\\frac{5\\pi}{3}+4\\pi k,\\quad k\\in\\mathbb Z\\).\nб) \\(-\\frac{11\\pi}{3};\\;-3\\pi;\\;-\\frac{7\\pi}{3};\\;-\\pi\\).","1778574888164":"а) \\(2\\pi k;\\ \\frac{\\pi}{2}+\\pi k;\\ \\pi+4\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(0;\\ \\frac{\\pi}{2};\\ \\pi;\\ \\frac{3\\pi}{2};\\ 2\\pi;\\ \\frac{5\\pi}{2};\\ \\frac{7\\pi}{2};\\ 4\\pi\\)","1769568924071":"a) \\(\\pm \\frac{\\pi}{6} + 2\\pi n,\\; \\pm \\frac{2\\pi}{3} + 2\\pi n,\\; n \\in \\mathbb{Z};\\)\nб) \\(\\frac{13\\pi}{6},\\; \\frac{8\\pi}{3},\\; \\frac{10\\pi}{3}.\\)","1769581687984":"а) \\(2\\pi k; \\quad -\\frac{\\pi}{6} + 2\\pi k; \\quad -\\frac{5\\pi}{6} + 2\\pi k, \\quad k \\in \\mathbb{Z}\\)\nб) \\(2\\pi; \\quad \\frac{19\\pi}{6}\\)","F10":"а) \\(\\frac{\\pi}{3}+2\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k;\\ \\pi+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-3\\pi;\\ -\\frac{7\\pi}{3}\\)","F24":"а) \\(\\frac{\\pi}{6}+2\\pi k;\\ \\frac{5\\pi}{6}+2\\pi k;\\ \\frac{\\pi}{2}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{25\\pi}{6};\\ \\frac{9\\pi}{2}\\)","F49":"а) \\(-\\frac{\\pi}{2}+2\\pi k;\\ \\frac{2\\pi}{3}+2\\pi k;\\ -\\frac{2\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{3\\pi}{2};\\ \\frac{8\\pi}{3}\\)","F56":"а) \\(-\\frac{\\pi}{6}+2\\pi k;\\ \\frac{7\\pi}{6}+2\\pi k;\\ \\frac{\\pi}{3}+2\\pi k;\\ \\frac{2\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{7\\pi}{3};\\ \\frac{8\\pi}{3};\\ \\frac{19\\pi}{6}\\)","1769572317125":"а) \\(\\pi k;\\; \\frac{\\pi}{4} + 2\\pi k;\\; \\frac{3\\pi}{4} + 2\\pi k,\\; k \\in \\mathbb{Z}\\)\nб) \\(-3\\pi;\\; -2\\pi;\\; -\\frac{7\\pi}{4}\\)","1769569590599":"a) \\(\\pi n,\\; -\\frac{\\pi}{6} + 2\\pi n,\\; -\\frac{5\\pi}{6} + 2\\pi n,\\; n \\in \\mathbb{Z}\\)\nб) \\(-\\frac{13\\pi}{6},\\; -2\\pi,\\; -\\pi\\)","1769569667176":"a) \\(\\pi n,\\; \\frac{\\pi}{6} + 2\\pi n,\\; \\frac{5\\pi}{6} + 2\\pi n,\\; n \\in \\mathbb{Z}\\)\nб) \\(-3\\pi,\\; -2\\pi,\\; -\\frac{11\\pi}{6}\\)","1769581238026":"a) \\(\\frac{\\pi}{2} + \\pi k,\\; \\pm \\frac{2\\pi}{3} + 2\\pi n,\\; k, n \\in \\mathbb{Z}\\)\nб) \\(-\\frac{11\\pi}{2},\\; -\\frac{16\\pi}{3},\\; -\\frac{14\\pi}{3},\\; -\\frac{9\\pi}{2}\\)","1769569712642":"a) \\(\\frac{\\pi}{2} + \\pi n,\\; \\frac{\\pi}{3} + 2\\pi n,\\; -\\frac{\\pi}{3} + 2\\pi n,\\; n \\in \\mathbb{Z}\\)\nб) \\(\\frac{5\\pi}{2},\\; \\frac{7\\pi}{2},\\; \\frac{11\\pi}{3}\\)","F11":"а) \\(-\\frac{\\pi}{4}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{13\\pi}{4}\\)","F27":"а) \\(\\frac{\\pi}{3}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{16\\pi}{3};\\ \\frac{19\\pi}{3}\\)","F37":"а) \\(\\frac{\\pi}{6}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{43\\pi}{6};\\ \\frac{49\\pi}{6}\\)","F42":"а) \\(\\frac{\\pi}{3}+2\\pi k;\\ \\frac{2\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{13\\pi}{3};\\ \\frac{14\\pi}{3}\\)","F60":"а) \\(\\pi k;\\ -\\frac{\\pi}{6}+2\\pi k;\\ \\frac{7\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-2\\pi;\\ -\\pi;\\ -\\frac{5\\pi}{6}\\)","1778575138427":"a) \\( \\frac{\\pi}{2} + \\pi k; \\frac{\\pi}{4} + \\frac{\\pi k}{2}, \\, k \\in \\mathbb{Z} \\)\nб) \\( -\\frac{11\\pi}{4}; \\, -\\frac{5\\pi}{2}; \\, -\\frac{9\\pi}{4} \\)","1769580963309":"a) \\(\\frac{\\pi}{3} + 2\\pi k;\\; \\frac{2\\pi}{3} + 2\\pi k;\\; \\frac{\\pi}{2} + \\pi k,\\; k \\in \\mathbb{Z}\\)\nб) \\(\\frac{5\\pi}{2};\\; \\frac{8\\pi}{3};\\; \\frac{7\\pi}{2}\\)","1769569211144":"a) \\( \\frac{5\\pi}{6} + 2\\pi k; \\frac{7\\pi}{6} + 2\\pi k, \\, k \\in \\mathbb{Z} \\)  \nb) \\( -\\frac{7\\pi}{6}; -\\frac{5\\pi}{6} \\)","Y1":"а) \\(\\frac{\\pi}{6}+\\pi k;\\ -\\frac{\\pi}{6}+\\pi k;\\ \\pi k;\\ \\frac{\\pi}{4}+2\\pi k;\\ -\\frac{\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{\\pi}{4};\\ \\frac{5\\pi}{6};\\ \\pi;\\ \\frac{7\\pi}{6};\\ \\frac{7\\pi}{4}\\)","Y17":"а) \\(\\frac{\\pi}{3}+2\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k;\\ -\\frac{\\pi}{4}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{11\\pi}{3};\\ \\frac{15\\pi}{4};\\ \\frac{13\\pi}{3}\\)","Y18":"а) \\(\\pi+2\\pi k;\\ \\frac{\\pi}{6}+\\pi k;\\ \\frac{\\pi}{3}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(3\\pi;\\ \\frac{19\\pi}{6};\\ \\frac{10\\pi}{3}\\)","1775585294115":"\\(\n\\text{а) } \\pi k; \\quad \\frac{\\pi}{4} + \\pi k, \\; k \\in \\mathbb{Z}\n\\)\n\\(\n\\text{б) } \\frac{29\\pi}{4}; \\quad 7\\pi\n\\)","1778575581963":"a) \\(\\pi k\\); \\(\\frac{\\pi}{4} + \\pi k\\), \\(k \\in \\mathbb{Z}\\)\nб) \\(-3\\pi\\); \\(-\\frac{11\\pi}{4}\\); \\(-2\\pi\\)","F12":"а) \\(-\\frac{\\pi}{4}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{29\\pi}{4};\\ -\\frac{25\\pi}{4}\\)","1775585181696":"\\(\n\\text{а) } \\frac{\\pi}{2} + \\pi k; \\quad \\frac{\\pi}{4} + \\pi k, \\; k \\in \\mathbb{Z}\n\\)\n\\(\n\\text{б) } \\frac{21\\pi}{4}; \\quad \\frac{11\\pi}{2}\n\\)","1780633320103":"а) \\(2\\pi k;\\;\\frac{2\\pi}{3}+2\\pi k;\\;\\frac\\pi3+2\\pi k,\\quad k\\in\\mathbb Z\\).\nб) \\(\\frac{8\\pi}{3};\\;4\\pi\\).","1769581293240":"a) \\(2\\pi n,\\; \\frac{\\pi}{2} + 2\\pi k,\\; n,k \\in \\mathbb{Z}\\)\nб) \\(2\\pi,\\; \\frac{5\\pi}{2}\\)","1769581470757":"a) \\(\\pm \\frac{5\\pi}{6} + 2\\pi n,\\; n \\in \\mathbb{Z}\\)\nб) \\(-\\frac{7\\pi}{6}\\)","1769568848172":"a) \\(\\frac{\\pi}{6} + \\pi n, \\frac{\\pi}{3} + \\pi n, \\, n \\in \\mathbb{Z}\\)\nб) \\(\\frac{7\\pi}{6}, \\, \\frac{4\\pi}{3}, \\, \\frac{13\\pi}{6}, \\, \\frac{7\\pi}{3}\\)","1769579395060":"a) \\(\\pm \\frac{\\pi}{3} + 2\\pi k, \\, k \\in \\mathbb{Z}\\)\nб) \\(-\\frac{7\\pi}{3}\\)","1778575205414":"а) \\(\\pm\\frac{2\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{4\\pi}{3};-\\frac{2\\pi}{3}\\)","1769570143575":"а) \\(\\frac{\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{35\\pi}{6}\\)","1769607285243":"а) \\(\\frac{\\pi}{2}+2\\pi k;\\ \\frac{\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{\\pi}{6};\\ \\frac{\\pi}{2}\\)","1769609115799":"а) \\(\\frac{\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{\\pi}{6}\\)","1769608812799":"а) \\(-\\frac{\\pi}{3}+2\\pi k,\\quad k\\in\\mathbb Z\\)\nб) \\(-\\frac{\\pi}{3}\\).","1775585359082":"\\(\n\\text{а) } \\frac{\\pi}{4} + 2\\pi k, \\; k \\in \\mathbb{Z}\n\\)\n\\(\n\\text{б) } \\frac{\\pi}{4}\n\\)","Y6":"а) \\(\\frac{\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{5\\pi}{3}\\)","1769605483435":"a) \\(x = \\frac{\\pi}{3} + \\pi n, \\quad x = -\\frac{\\pi}{4} + \\pi n, \\quad n \\in \\mathbb{Z}\\)\nб) \\(x = -\\frac{2\\pi}{3}, \\quad -\\frac{\\pi}{4}, \\quad \\frac{\\pi}{3}, \\quad \\frac{3\\pi}{4}\\)","1780632452418":"a) \\(\\pm \\frac{\\pi}{3} + \\pi k,\\; k \\in \\mathbb{Z}\\)\nб) \\(-\\frac{\\pi}{3},\\; \\frac{\\pi}{3},\\; \\frac{2\\pi}{3}\\)","1769605299615":"а) \\(\\arccos(-1/3)+2\\pi k;\\ -\\arccos(-1/3)+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\arccos(-1/3);\\ \\arccos(-1/3)\\)","1769606954178":"а) \\(\\frac{\\pi}{2}+\\pi k;\\ \\frac{13\\pi}{18}+2\\pi k;\\ \\frac{17\\pi}{18}+2\\pi k;\\ \\frac{29\\pi}{18}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{\\pi}{2};\\ -\\frac{7\\pi}{18};\\ \\frac{\\pi}{2};\\ \\frac{13\\pi}{18};\\ \\frac{17\\pi}{18}\\)","1778574426997":"a) \\( \\pi k; \\, -\\frac{2\\pi}{3} + 2\\pi k, \\, k \\in \\mathbb{Z} \\)\nб) \\(-4\\pi; \\, -3\\pi; \\, -\\frac{8\\pi}{3} \\)","F6":"а) \\(\\frac{\\pi}{2}+2\\pi k;\\ \\frac{5\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{\\pi}{2};\\ \\frac{5\\pi}{6}\\)","Y3":"а) \\(\\frac{4\\pi}{3}+2\\pi k;\\ -\\arctan 2+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\arctan 2+2\\pi\\)","Y4":"а) \\(\\frac{3\\pi}{4}+2\\pi k;\\ \\pi+\\arctan 5+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-4\\pi+\\pi+\\arctan 5\\)","Y5":"а) \\(\\frac{5\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{31\\pi}{6}\\)","Y13":"а) \\(\\pi k;\\ \\pi-\\arcsin\\frac35+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-4\\pi+\\pi-\\arcsin\\frac35;\\ -3\\pi;\\ -2\\pi\\)","1769570078633":"а) \\(x = \\pi n,\\ n \\in \\mathbb{Z};\\quad x = \\pm \\frac{\\pi}{4} + 2\\pi n,\\ n \\in \\mathbb{Z}.\\)\nб) \\(2\\pi;\\ \\frac{9\\pi}{4};\\ 3\\pi.\\)","1769581401107":"а) \\(x = 2;\\ x = \\log_2 7.\\)\nб)  \\( \\log_2 7\\)","1769569755281":"Ответ:\na) \\(x = 1, \\quad x = \\frac{3}{2}\\)\nб) \\(x = \\frac{3}{2}\\)","1769569932099":"a) \\(-\\frac{\\pi}{2} + 2\\pi n, \\quad -\\frac{\\pi}{6} + 2\\pi n, \\quad -\\frac{5\\pi}{6} + 2\\pi n, \\quad n \\in \\mathbb{Z}\\)\nб) \\(\\frac{3\\pi}{2}, \\quad \\frac{11\\pi}{6}\\)","1769570032280":"a) \\(\\frac{\\pi}{6} + \\pi n, \\quad -\\frac{\\pi}{6} + \\pi n, \\quad n \\in \\mathbb{Z}\\)\nб) \\(\\frac{11\\pi}{6}, \\quad \\frac{13\\pi}{6}, \\quad \\frac{17\\pi}{6}\\)","1769569976423":"a) \\(\\frac{\\pi}{3} + \\pi n, \\quad \\frac{2\\pi}{3} + \\pi n, \\quad n \\in \\mathbb{Z}\\)\nб) \\(\\frac{11\\pi}{3}, \\quad \\frac{13\\pi}{3}, \\quad \\frac{14\\pi}{3}\\)","1769580197865":"a) \\(x = 0,5, \\quad x = 1,5\\)\nб) \\(x = 0,5\\)","1769580475289":"a) \\(\\frac{\\pi}{6} + 2\\pi k, \\quad \\frac{5\\pi}{6} + 2\\pi k, \\quad k \\in \\mathbb{Z}\\)\nб) \\(\\frac{13\\pi}{6}\\)","1769582074163":"\\(\n\\text{а) } \\frac{\\pi}{12} + \\pi k,\\; \\frac{5\\pi}{12} + \\pi k,\\; k \\in \\mathbb{Z}\n\\)\n\\(\n\\text{б) } \\frac{\\pi}{12},\\; \\frac{5\\pi}{12}\n\\)","1778574600954":"a) \\(-\\frac{2}{3}\\);  \\(-\\frac{1}{6} \\log_2 5\\);\nб) \\(-\\frac{2}{3}\\).","1769582243824":"а) \\(-\\sqrt3;\\;-\\sqrt2;\\;\\sqrt2;\\;\\sqrt3\\).\nб) \\(\\sqrt3\\).","1769583112682":"а) \\(\\frac\\pi2+\\pi k;\\;\\pm\\frac\\pi3+2\\pi k,\\quad k\\in\\mathbb Z\\).\nб) \\(\\frac{5\\pi}{2};\\;\\frac{7\\pi}{2};\\;\\frac{11\\pi}{3}\\).","F16":"а) \\(\\frac{\\pi}{6}+2\\pi k;\\ \\frac{5\\pi}{6}+2\\pi k;\\ \\frac{\\pi}{2}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{23\\pi}{6};\\ -\\frac{7\\pi}{2}\\)","F31":"а) \\(\\frac{\\pi}{3}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{10\\pi}{3};\\ \\frac{13\\pi}{3}\\)","Y16":"а) \\(\\frac{\\pi}{6}+\\pi k;\\ -\\frac{\\pi}{6}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{7\\pi}{6};\\ -\\frac{5\\pi}{6}\\)","yash-page-15":"а) \\(\\frac{\\pi}{12}+\\pi k;\\ \\frac{5\\pi}{12}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{61\\pi}{12};\\ \\frac{65\\pi}{12}\\)","1769580814712":"a) \\(x = -2, \\quad x = -1\\)\nб) \\(x = -1\\)","1769581529884":"a) \\(\\log_{\\frac{3}{2}} 3, \\quad \\log_{\\frac{3}{2}} 4\\)\nб) \\(\\log_{\\frac{3}{2}} 3\\)","1769583979280":"a) \\(\\frac{\\pi}{4} + \\pi k, \\quad k \\in \\mathbb{Z}\\)\nб) \\(\\frac{\\pi}{4}\\); \\(\\frac{5\\pi}{4}\\)","1780632017670":"а) \\(-\\frac{\\pi}{6}+\\frac{\\pi n}{2},\\ n\\in\\mathbb Z\\)\nб) \\(\\frac{4\\pi}{3};\\ \\frac{11\\pi}{6};\\ \\frac{7\\pi}{3}\\)","1769572516555":"а) \\(-\\frac{\\pi}{6}+\\frac{\\pi n}{2},\\ n\\in\\mathbb Z\\)\nб) \\(\\frac{4\\pi}{3};\\ \\frac{11\\pi}{6};\\ \\frac{7\\pi}{3}\\)","1778575401178":"a) 1; \\( \\log_{\\frac{6}{5}} 2 \\)\nб) 1; \\( \\log_{\\frac{6}{5}} 2 \\)","1769582473709":"а) \\(-2;\\ -1\\).\nб) \\(-2;\\ -1\\).","1769582392411":"a) \\( x = \\frac{3 - \\sqrt{5}}{2} \\), \\( x = \\frac{3 + \\sqrt{5}}{2} \\)\nб) \\( x = \\frac{3 - \\sqrt{5}}{2} \\)","1769583759327":"а) \\(\\frac{\\pi}{4}+\\pi k;\\ \\arctan\\frac14+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\arctan\\frac14;\\ \\frac{\\pi}{4};\\ \\arctan\\frac14+\\pi;\\ \\frac{5\\pi}{4}\\)","1769583607000":"а) \\(\\arctan\\frac12+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\pi+\\arctan\\frac12;\\ \\arctan\\frac12\\)","1778575474971":"a) 2,25; \\( \\log_4^2 24 \\)\nб) 2,25; \\( \\log_4^2 24 \\)","F30":"а) \\(\\frac{\\pi}{4}+2\\pi k;\\ \\frac{3\\pi}{4}+2\\pi k;\\ -\\frac{\\pi}{3}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{\\pi}{3};\\ \\frac{\\pi}{4}\\)","Y9":"а) \\(\\frac{\\pi}{2}+\\pi k;\\ \\pi+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{27\\pi}{2};\\ -13\\pi\\)","1769572567443":"a) \\(-1; 3\\)  \nб) \\(-1\\)","1769572766464":"a) \\(2; 2\\sqrt{2}\\)\nб) \\(2\\)","1769581180009":"a) \\(-1; 2\\)  \nб) \\(-1\\)","1769579972870":"a) \\(\\pm \\frac{\\pi}{6} + 2\\pi k, \\, k \\in \\mathbb{Z}\\)  \nб) \\(\\frac{11\\pi}{6}; \\frac{13\\pi}{6}\\)","1769583440039":"а) \\(\\pi k;\\ \\pm\\frac12\\arccos(1/16)+\\pi k,\\ k\\in\\mathbb Z\\).\nб) \\(0;\\ \\frac12\\arccos(1/16);\\ \\pi-\\frac12\\arccos(1/16);\\ \\pi;\\ \\pi+\\frac12\\arccos(1/16);\\ 2\\pi-\\frac12\\arccos(1/16);\\ 2\\pi\\).","1780630566881":"a) \\(\\frac{\\pi}{6} + 2\\pi n,\\; \\frac{5\\pi}{6} + 2\\pi n,\\; n \\in \\mathbb{Z}\\)\nб) \\(\\frac{\\pi}{6}\\)","1769607573221":"а) \\(-1;2\\)\nб) \\(2\\)","1769579534614":"a) \\(-2;\\ -\\sqrt{3};\\ \\sqrt{3};\\ 2\\)\nб) \\(\\sqrt{3}\\)","1769583198380":"a) \\(\\frac{1}{4}, \\quad \\sqrt[4]{8}\\)\nб) \\(\\frac{1}{4}, \\quad \\sqrt[4]{8}\\)","1769580122902":"а) \\(\\pi k;\\ \\frac{3\\pi}{4} + 2\\pi k;\\ \\frac{5\\pi}{4} + 2\\pi k,\\ k \\in \\mathbb{Z}.\\)\nб) \\(\\pi;\\ \\frac{5\\pi}{4};\\ 2\\pi.\\)","1769605542424":"а) \\(-2\\).\nб) Корней нет.","1769584343914":"a) \\(\\frac{1}{4}; \\frac{1}{\\sqrt[4]{2}}\\)\nб) \\(\\frac{1}{4}; \\frac{1}{\\sqrt[4]{2}}\\)","1769584217850":"а) \\(1+\\frac{1}{\\sqrt3};\\;10\\).\nб) Корней нет.","1769584094326":"a) \\(\\pm \\frac{\\pi}{3} + \\pi k, \\quad k \\in \\mathbb{Z}\\)\nб) \\(\\frac{\\pi}{3}, \\quad \\frac{2\\pi}{3}\\)","1769580415336":"a) \\(1; \\quad 3\\)\nб) \\(1\\)","1778574730110":"a) \\(-1,75; -1,5; 0\\)\nб) \\(-1,5\\)","other-116-exp":"а) \\(\\frac{\\pi}{2}+\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k;\\ \\frac{4\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{4\\pi}{3};\\ \\frac{3\\pi}{2};\\ \\frac{5\\pi}{3};\\ \\frac{5\\pi}{2};\\ \\frac{10\\pi}{3};\\ \\frac{7\\pi}{2}\\)","1769605600907":"a) \\( x = \\frac{1}{2} \\)\nб) \\( x = \\frac{1}{2} \\)","1769608036160":"а) \\(\\frac{\\pi}{3}+2\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{\\pi}{3};\\ \\frac{5\\pi}{3};\\ \\frac{7\\pi}{3};\\ \\frac{11\\pi}{3};\\ \\frac{13\\pi}{3};\\ \\frac{17\\pi}{3};\\ \\frac{19\\pi}{3}\\)","1769606866925":"a) \\( x = 2, \\; x = -2 \\)\nб) \\( x = 2 \\)","1769608594984":"a) \\( x = 0, \\; x = \\frac{-3 + \\sqrt{33}}{2} \\)\nб) \\( x = 0, \\; x = \\frac{-3 + \\sqrt{33}}{2} \\)","1769606752048":"а) \\(2;\\;5\\).\nб) \\(2\\).","1769607622708":"а) \\(2\\pi k;\\ -\\frac{\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{\\pi}{4};\\ 0\\)","1769607731823":"а) \\(\\pi k;\\ \\frac{\\pi}{2}+\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\pi;\\ -\\frac{\\pi}{2};\\ -\\frac{\\pi}{3};\\ 0;\\ \\frac{\\pi}{2};\\ \\pi\\)","1769583051510":"а) 2\\(\\pi n\\)     б) \\(2\\pi\\)","1769582995321":"а) \\(2\\pi k,\\quad k\\in\\mathbb Z\\).\nб) \\(0\\).","1769582674261":"а) \\(\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(3\\pi\\)","1769582799123":"а) 0  б) корней нет","1769582926290":"а)\\(1\\) б)\\(1\\)","Y12":"а) \\(\\pi k;\\ \\arctan\\frac83+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-2\\pi;\\ -2\\pi+\\arctan\\frac83;\\ -\\pi\\)","Y20":"а) \\(\\pi k;\\ \\frac{\\pi}{6}+2\\pi k;\\ -\\frac{\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{13\\pi}{6};\\ -2\\pi;\\ -\\frac{11\\pi}{6}\\)","Y21":"а) \\(\\frac{\\pi}{2}+\\pi k;\\ \\frac{\\pi}{4}+2\\pi k;\\ \\frac{3\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{\\pi}{2};\\ \\frac{3\\pi}{4};\\ \\frac{3\\pi}{2}\\)","F23":"а) \\(\\frac{\\pi}{4}+2\\pi k;\\ \\frac{3\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{7\\pi}{4};\\ -\\frac{5\\pi}{4}\\)","F5":"а) \\(\\frac{\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{35\\pi}{6}\\)","F19":"a) \\(\\pm \\frac{\\pi}{6} + 2\\pi n,\\; \\pm \\frac{2\\pi}{3} + 2\\pi n,\\; n \\in \\mathbb{Z};\\)\nб) \\(\\frac{13\\pi}{6},\\; \\frac{8\\pi}{3},\\; \\frac{10\\pi}{3}.\\)","Y8":"а) \\(\\frac{\\pi}{3}+2\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{7\\pi}{3}\\)","F1":"а) \\(\\frac{\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{17\\pi}{4}\\)","F2":"а) \\(\\frac{\\pi}{6}+2\\pi k;\\ \\frac{\\pi}{2}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{\\pi}{6};\\ \\frac{\\pi}{2}\\)","F4":"а) \\(\\frac{\\pi}{3}+\\pi k;\\ -\\frac{\\pi}{3}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{5\\pi}{3};\\ \\frac{7\\pi}{3};\\ \\frac{8\\pi}{3}\\)","F17":"а) \\(\\frac{\\pi}{2}+\\pi k;\\ -\\frac{\\pi}{4}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{7\\pi}{2};\\ \\frac{15\\pi}{4};\\ \\frac{9\\pi}{2}\\)","F18":"а) \\(\\frac{\\pi}{2}+\\pi k;\\ \\frac{\\pi}{3}+2\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{7\\pi}{3};\\ \\frac{5\\pi}{2};\\ \\frac{7\\pi}{2}\\)","F21":"а) \\(\\frac{\\pi}{4}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{31\\pi}{4}\\)","F22":"а) \\(\\frac{\\pi}{2}+\\pi k;\\ -\\frac{\\pi}{4}+2\\pi k;\\ \\frac{5\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{7\\pi}{2};\\ -\\frac{11\\pi}{4};\\ -\\frac{5\\pi}{2}\\)","F26":"а) \\(\\pi k;\\ \\frac{\\pi}{6}+2\\pi k;\\ -\\frac{\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-3\\pi;\\ -\\frac{13\\pi}{6};\\ -2\\pi\\)","F28":"а) \\(\\frac{\\pi}{2}+\\pi k;\\ -\\frac{\\pi}{4}+2\\pi k;\\ \\frac{5\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{3\\pi}{2};\\ \\frac{7\\pi}{4};\\ \\frac{5\\pi}{2}\\)","F32":"а) \\(\\pi k;\\ \\frac{\\pi}{6}+2\\pi k;\\ \\frac{5\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{19\\pi}{6};\\ -3\\pi;\\ -2\\pi\\)","F33":"а) \\(\\frac{\\pi}{3}+2\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{7\\pi}{3}\\)","F34":"а) \\(\\pi k;\\ \\frac{\\pi}{4}+2\\pi k;\\ \\frac{3\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{13\\pi}{4};\\ -3\\pi;\\ -2\\pi\\)","F35":"а) \\(-\\frac{\\pi}{4}+2\\pi k;\\ \\frac{5\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{37\\pi}{4};\\ \\frac{39\\pi}{4}\\)","F39":"а) \\(\\pi k;\\ \\frac{\\pi}{4}+2\\pi k;\\ -\\frac{\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(3\\pi;\\ \\frac{15\\pi}{4};\\ 4\\pi\\)","F43":"а) \\(\\frac{\\pi}{3}+2\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k;\\ \\frac{2\\pi}{3}+2\\pi k;\\ -\\frac{2\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{4\\pi}{3};\\ \\frac{5\\pi}{3};\\ \\frac{7\\pi}{3}\\)","F45":"а) \\(\\pi k;\\ \\frac{3\\pi}{4}+2\\pi k;\\ -\\frac{3\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-2\\pi;\\ -\\frac{5\\pi}{4};\\ -\\pi\\)","F47":"а) \\(\\pi k;\\ -\\frac{\\pi}{4}+2\\pi k;\\ \\frac{5\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{7\\pi}{4};\\ 2\\pi;\\ 3\\pi\\)","F52":"а) \\(\\pi k;\\ \\frac{\\pi}{4}+2\\pi k;\\ -\\frac{\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-3\\pi;\\ -\\frac{9\\pi}{4};\\ -2\\pi\\)","F54":"а) \\(2\\pi k;\\ \\frac{2\\pi}{3}+2\\pi k;\\ -\\frac{2\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-4\\pi;\\ -\\frac{10\\pi}{3}\\)","F55":"а) \\(-\\frac{\\pi}{2}+2\\pi k;\\ -\\frac{\\pi}{6}+2\\pi k;\\ \\frac{7\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{19\\pi}{6};\\ \\frac{7\\pi}{2}\\)","F57":"а) \\(-\\frac{\\pi}{6}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{31\\pi}{6}\\)","F58":"а) \\(\\frac{\\pi}{3}+2\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k;\\ \\pi+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(3\\pi;\\ \\frac{11\\pi}{3}\\)","F59":"а) \\(\\frac{3\\pi}{4}+2\\pi k;\\ -\\frac{3\\pi}{4}+2\\pi k;\\ \\frac{\\pi}{6}+2\\pi k;\\ -\\frac{\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{13\\pi}{4};\\ \\frac{23\\pi}{6};\\ \\frac{25\\pi}{6}\\)","F63":"а) \\(\\frac{\\pi}{2}+\\pi k;\\ \\frac{\\pi}{3}+2\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{5\\pi}{3};\\ -\\frac{3\\pi}{2};\\ -\\frac{\\pi}{2}\\)","F65":"а) \\(\\pi k;\\ \\frac{\\pi}{4}+2\\pi k;\\ -\\frac{\\pi}{4}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-4\\pi;\\ -\\frac{15\\pi}{4};\\ -3\\pi\\)","F66":"а) \\(\\frac{\\pi}{2}+2\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k;\\ \\frac{4\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{14\\pi}{3};\\ -\\frac{13\\pi}{3};\\ -\\frac{7\\pi}{2}\\)","Y10":"а) \\(\\pi k;\\ -\\frac{\\pi}{2}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{7\\pi}{2};\\ 4\\pi\\)","Y14":"а) \\(\\pi k;\\ \\arcsin\\frac{12}{13}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(2\\pi;\\ \\arcsin\\frac{12}{13}+2\\pi;\\ 3\\pi\\)","Y19":"а) \\(\\frac{5\\pi}{6}+2\\pi k;\\ -\\frac{5\\pi}{6}+2\\pi k;\\ \\frac{\\pi}{4}+\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{19\\pi}{6};\\ -\\frac{17\\pi}{6};\\ -\\frac{11\\pi}{4}\\)","PDF012-A":"а) \\(\\pi k;\\ \\frac{5\\pi}{6}+2\\pi k;\\ -\\frac{5\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\pi;\\ \\frac{7\\pi}{6};\\ 2\\pi\\)","PDF013-A":"а) \\(\\frac{\\pi}{2}+2\\pi k;\\ -\\frac{\\pi}{6}+2\\pi k;\\ \\frac{7\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{7\\pi}{2};\\ -\\frac{17\\pi}{6};\\ -\\frac{13\\pi}{6}\\)","PDF013-B":"а) \\(-\\frac{\\pi}{2}+2\\pi k;\\ \\frac{\\pi}{3}+2\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{3\\pi}{2};\\ \\frac{5\\pi}{3};\\ \\frac{7\\pi}{3}\\)","PDF031-A":"а) \\(\\frac{\\pi}{2}+2\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k;\\ \\frac{4\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{7\\pi}{2};\\ -\\frac{8\\pi}{3}\\)","PDF031-B":"а) \\(\\frac{\\pi}{2}+2\\pi k;\\ -\\frac{\\pi}{3}+2\\pi k;\\ \\frac{4\\pi}{3}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{14\\pi}{3};\\ -\\frac{13\\pi}{3};\\ -\\frac{7\\pi}{2}\\)","PDF031-C":"а) \\(\\frac{\\pi}{4}+2\\pi k;\\ \\frac{3\\pi}{4}+2\\pi k;\\ -\\frac{\\pi}{6}+2\\pi k;\\ \\frac{7\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(-\\frac{\\pi}{6};\\ \\frac{\\pi}{4};\\ \\frac{3\\pi}{4}\\)","PDF116-A":"а) \\(\\frac{\\pi}{2}+\\pi k;\\ -\\frac{\\pi}{6}+2\\pi k;\\ \\frac{7\\pi}{6}+2\\pi k,\\ k\\in\\mathbb Z\\)\nб) \\(\\frac{5\\pi}{2};\\ \\frac{19\\pi}{6};\\ \\frac{7\\pi}{2}\\)","F13":"а) \\(\\frac12;2\\)\nб) \\(\\frac12\\)","F20":"а) \\(1;\\frac32\\)\nб) \\(1\\)","F38":"а) \\(\\frac12;2\\)\nб) \\(2\\)","PDF118-A":"а) \\(-\\sqrt7;-\\sqrt3;\\sqrt3;\\sqrt7\\)\nб) \\(-\\sqrt3;\\sqrt3;\\sqrt7\\)","PDF124-A":"а) \\(3;4\\)\nб) \\(3\\)","sdamgia-697375":"а) \\(\\pi k;\\;\\frac\\pi4+\\pi k,\\quad k\\in\\mathbb Z\\).\nб) \\(7\\pi;\\;\\frac{29\\pi}{4}\\).","sdamgia-525377":"а) \\(-1;\\;2\\).\nб) \\(-1\\).","sdamgia-510762":"а) \\(1;\\;\\log_3 5\\).\nб) \\(\\log_3 5\\).","eq13-log-double-angle":"а) \\(x=\\pm\\frac{3\\pi}{4}+2\\pi k,\\quad k\\in\\mathbb Z\\).\nб) \\(-\\frac{5\\pi}{4};\\ -\\frac{3\\pi}{4}\\).","eq13-log-cubic":"а) \\(-2;\\ 2\\).\nб) \\(-2\\).","eq13-half-angle-quotient":"а) \\(x=\\pi+2\\pi k\\quad\\text{или}\\quad x=\\frac\\pi2+2\\pi k,\\quad k\\in\\mathbb Z\\).\nб) \\(-\\frac{7\\pi}{2};\\ -3\\pi\\).","eq13-cubic-tangent":"а) \\(x=-\\frac\\pi4+\\pi k\\quad\\text{или}\\quad x=\\pm\\frac\\pi3+\\pi k,\\quad k\\in\\mathbb Z\\).\nб) \\(\\frac{7\\pi}{3};\\ \\frac{8\\pi}{3};\\ \\frac{11\\pi}{4};\\ \\frac{10\\pi}{3}\\).","eq13-common-factor":"а) \\(x=\\pi+2\\pi k,\\quad x=\\frac\\pi6+2\\pi k,\\quad x=\\frac{5\\pi}6+2\\pi k,\\quad k\\in\\mathbb Z\\).\nб) \\(\\frac{53\\pi}{6};\\ 9\\pi\\).","eq13-long-interval":"а) \\(x=2\\pi k\\quad\\text{или}\\quad x=\\pm\\frac\\pi3+4\\pi k,\\quad k\\in\\mathbb Z\\).\nб) \\(8\\pi;\\ \\frac{25\\pi}{3};\\ 10\\pi\\)."},"14":{"s002":"\\(\\frac{2304}5\\)","s003":"\\(\\frac{1075}9\\)","s004":"\\(18\\)","s005":"\\(\\sqrt{21}\\)","s006":"\\(\\sqrt3\\)","s007":"\\(2\\sqrt3\\)","s008":"\\(\\frac{2\\sqrt5}5\\)","s009":"\\(30^\\circ\\)","s010":"\\(45^\\circ\\)","s011":"\\(\\operatorname{arctg}\\frac{\\sqrt{43}}5\\)","s013":"\\(\\frac{24}{\\sqrt{41}}\\)","s013b":"\\(45^\\circ\\)","s014":"\\(196\\)","s015":"\\(\\sqrt{11}\\)","s016":"\\(\\operatorname{arctg}\\frac53\\)","s017":"\\(4{,}5\\)","s018":"\\(\\arccos\\frac{2\\sqrt6}{\\sqrt{35}}\\)","s019":"\\(24\\sqrt3\\)","s020":"\\(\\arccos\\frac7{5\\sqrt3}\\)","s021":"\\(\\frac{4\\sqrt5}5\\)","s022":"\\(\\operatorname{arctg}\\frac{\\sqrt{29}}3\\)","s023":"\\(\\frac{\\sqrt{10}}5\\)","s024":"\\(\\frac{12\\sqrt{26}}{13}\\)","s025":"\\(\\arcsin\\frac{\\sqrt{15}}{4\\sqrt{23}}\\)","p030":"\\(2\\sqrt6\\)","p031":"\\(\\operatorname{arctg}2\\)","p035":"\\(2\\sqrt{23}\\)","p036":"\\(\\frac{128\\sqrt3}3\\)","p037":"\\(6\\sqrt3\\)","p038":"\\(\\frac{8\\sqrt3}7\\)","p039":"\\(40\\sqrt3\\)","p040":"\\(3\\sqrt{\\tfrac3{10}}\\)","p045":"\\(6\\sqrt6\\)","p046":"\\(9\\sqrt3\\)","p047":"\\(\\frac{3\\sqrt{30}}5\\)","p048":"\\(4\\sqrt3\\)","p049":"\\(5\\sqrt3\\)","p055":"\\(40\\sqrt3\\)","p056":"\\(15\\)","p060":"\\(\\arccos\\frac{8\\sqrt{91}}{91}\\)","q065":"\\(3:1\\)","q066":"\\(\\frac{30\\sqrt{17}}7\\)","q070":"\\(\\arccos\\frac{37}{45}\\)","q071":"\\(\\arccos\\left(-\\frac{\\sqrt{34}}{68}\\right)\\)","q072":"\\(\\frac{\\sqrt{15}}5\\)","q073":"\\(\\frac{12\\sqrt{41}}7\\)","q074":"\\(\\sqrt7\\)","q075":"\\(6\\)","q076":"\\(3\\)","q080":"\\(\\frac{88\\sqrt2}3\\)","q081":"\\(\\frac{12\\sqrt5}5\\)","q082":"\\(\\frac{\\sqrt{210}}{15}\\)","q083":"\\(\\frac5{13}\\)","q084":"\\(2:1\\)","q085":"\\(\\sqrt{\\tfrac37}\\)","q086":"\\(\\frac72\\)","q087":"\\(12\\sqrt3\\)","q090":"\\(\\frac{120}{17}\\)","q091":"\\(\\frac{15\\sqrt{19}}4\\)","q092":"\\(\\frac{5\\sqrt{17}}8\\)","t100":"\\(\\frac{17\\sqrt3}{12}\\)","t102":"\\(3\\)","t103":"\\(1:4\\)","t104":"\\(5\\sqrt{43}\\)","t105":"\\(\\frac{\\sqrt{267}}4\\)","t110":"\\(\\arccos\\frac{\\sqrt2}3\\)","t111":"\\(6\\sqrt{39}\\)","t112":"\\(5\\)","t113":"\\(4\\sqrt3\\)","t114":"\\(3:2\\)","t120":"\\(\\arccos\\frac{13}{44}\\)","t121":"\\(104\\)","t122":"\\(13:23\\)","t123":"\\(\\arccos\\frac{31\\sqrt{10}}{140}\\)","t124":"\\(\\frac{2\\sqrt{23}}3\\)","t125":"\\(\\frac{9\\sqrt{39}}{25}\\)","t126":"\\(\\frac{6\\sqrt{73}}{10}\\)","t127":"\\(10\\sqrt{57}\\)","t128":"\\(2\\sqrt2\\)","t129":"\\(\\frac{9\\sqrt3}4\\)","t130":"\\(80\\sqrt3\\)","t131":"\\(\\arcsin\\frac5{24}\\)","t140":"\\(\\frac{25\\sqrt{39}}{36}\\)","t141":"\\(\\frac{\\sqrt3}2\\)","t142":"\\(\\operatorname{arctg}\\frac{7\\sqrt3}{30}\\)","t143":"\\(\\operatorname{arctg}\\frac{9\\sqrt3}{40}\\)","h150":"\\(75\\sqrt7\\)","h151":"\\(2{,}4\\)","h152":"\\(36\\)","h155":"\\(36+30\\sqrt2\\)","g160":"\\(\\frac{9\\sqrt{11}}7\\)","g165":"\\(1:2\\)","g170":"\\(36\\sqrt{11}\\)","r180":"\\(\\frac{\\sqrt{131}}2\\)","r181":"\\(90\\)","r182":"\\(50\\sqrt{39}\\)","r183":"\\(\\operatorname{arctg}4\\)","r184":"\\(\\sqrt7\\)","r185":"\\(\\frac{4\\sqrt{11}}3\\)","r186":"\\(45^\\circ\\)","r190":"\\(\\arccos\\frac{\\sqrt{15}}{15}\\)","r191":"\\(\\frac{\\sqrt{71}}5\\)","r192":"\\(225\\)","r195":"\\(8:17\\)","r196":"\\(4{,}2\\)","r200":"\\(29{,}4\\)","r201":"\\(\\frac{\\sqrt6}3\\)","a210":"\\(6{,}72\\)","a211":"\\(4\\)","a212":"\\(\\frac{5\\sqrt{19}}{18}\\)","a213":"\\(\\arccos\\frac{527}{650}\\)","a215":"\\(1:2\\)","a216":"\\(27:38\\)","a217":"\\(24\\)","a218":"\\(12{,}5\\)","a219":"\\(64+32\\sqrt3\\)","a220":"\\(36\\sqrt{\\tfrac37}\\)","a221":"\\(14\\sqrt5\\)","m230":"\\(\\frac{4\\sqrt6}5\\)","m235":"\\(4\\)","m236":"\\(5\\sqrt5\\)","m237":"\\(\\frac{\\sqrt{19}}3\\)","m240":"\\(\\frac{7\\sqrt{10}}6\\)","k250":"\\(\\frac{28}9\\)","k251":"\\(28\\sqrt{51}\\)","k255":"\\(1:5\\)","k256":"\\(16:25\\)","k260":"\\(180\\)","w270":"\\(45^\\circ\\)","w271":"\\(7{,}2\\)","w272":"\\(\\frac1{6\\sqrt6}\\)","w273":"\\(48\\pi\\sqrt{11}\\)","w274":"\\(24\\)","w27472":"\\(9\\sqrt{14}\\)","w275":"\\(\\frac{2\\sqrt{19}}{\\sqrt{15}}\\)","x039":"\\(6\\sqrt{30}\\)","x525":"\\(10\\)","x39863":"\\(2\\sqrt6\\)","geo28_Г01":"\\(3\\sqrt2\\)","geo28_Г02":"\\(\\sqrt{21}\\)","geo28_Г03":"\\(5\\)","geo28_Г04":"\\(2\\sqrt3\\)","geo28_Г05":"\\(\\dfrac{24}{5}\\)","geo28_Г06":"\\(2\\sqrt6\\)","geo28_Г07":"\\(6\\)","geo28_Г08":"\\(2\\sqrt3\\)","geo28_Г09":"\\(3\\sqrt2\\)","geo28_Г10":"\\(45^\\circ\\)","geo28_Г11":"\\(60^\\circ\\)","geo28_Г12":"\\(90^\\circ\\)","geo28_Г13":"\\(16\\sqrt2\\)","geo28_Г14":"\\(9\\)","geo28_Г15":"\\(12\\)","geo28_Г16":"\\(42\\)","geo28_Г17":"\\(3\\)","geo28_Г18":"\\(5\\)","geo28_Г19":"\\(4\\)","geo28_Г20":"\\(6\\)","geo28_Г21":"\\(3\\sqrt2\\)","geo28_Г22":"\\(3\\)","geo28_Г23":"\\(45^\\circ\\)","geo28_Г24":"\\(45^\\circ\\)","geo28_Г25":"\\(45^\\circ\\)","geo28_Г26":"\\(6\\)","geo28_Г27":"\\(\\dfrac{12}{5}\\)","geo28_Г28":"\\(30\\)"},"15":{"900001":"Ответ: \\( x\\in\\left(-\\infty;\\ \\log_{2/3}\\tfrac{1}{2}\\right) \\).","900003":"Ответ: \\( x \\in (-\\infty;\\ 0) \\).","900004":"Ответ: \\( x\\in\\left(-\\infty;\\ \\log_{3/2}\\tfrac12\\right]\\cup\\left[-1;\\ \\log_{3/2}2\\right) \\).","900005":"Ответ: \\( x \\in (-\\infty;\\ 0) \\cup (0;\\ 1] \\).","900006":"Ответ: \\( x\\in \\left(-\\infty;\\ -\\tfrac32\\right]\\cup\\left(1;\\ \\tfrac32\\right] \\).","900007":"Ответ: \\( x\\in (-\\infty;\\ -0{,}1)\\cup(-0{,}1;\\ 2] \\).","900008":"Ответ: \\( x\\in \\left[-1;\\ -\\tfrac12\\right)\\cup\\left(-\\tfrac12;\\ +\\infty\\right) \\).","900040":"Ответ: \\( x\\in (-\\infty;\\ 0]\\cup[2;\\ 3] \\).","900041":"Ответ: \\( x\\in (-\\infty;\\ -2]\\cup[-1;\\ 0] \\).","901001":"Ответ: \\( x\\in (-\\infty;\\ 1]\\cup[4;\\ \\log_3 84) \\).","901002":"Ответ: \\( x\\in (0;\\ 1] \\).","901003":"Ответ: \\( x\\in \\{1\\}\\cup(2;\\ 3) \\).","901004":"Ответ: \\( x\\in [0;\\ 1] \\).","901005":"Ответ: \\( x\\in \\{1\\}\\cup[3;\\ \\log_2 9) \\).","901006":"Ответ: \\( x\\in (-\\infty;\\ 1]\\cup\\{2\\}\\cup[3;\\ +\\infty) \\).","901007":"Ответ: \\( x\\in (-\\infty;\\ 1]\\cup\\{3\\}\\cup[5;\\ +\\infty) \\).","901008":"Ответ: \\( x\\in \\{1\\}\\cup(3;\\ 4) \\).","901009":"Ответ: \\( x\\in (-\\infty;\\ 0)\\cup(0;\\ 2)\\cup(\\log_2 6;\\ 3] \\).","901010":"Ответ: \\( x\\in (-\\infty;\\ 0]\\cup[1;\\ 2)\\cup(2;\\ +\\infty) \\).","901011":"Ответ: \\( x\\in (-\\infty;\\ 0)\\cup\\{1\\}\\cup\\left(\\tfrac32;\\ +\\infty\\right) \\).","901012":"Ответ: \\( x\\in \\left\\{\\tfrac12\\right\\}\\cup(1;\\ +\\infty) \\).","901013":"Ответ: \\( x\\in \\{0\\}\\cup(1;\\ +\\infty) \\).","901014":"Ответ: \\( x\\in \\{2\\}\\cup(3;\\ +\\infty) \\).","901015":"Ответ: \\( x\\in (-\\infty;\\ 0)\\cup\\left\\{\\tfrac12\\right\\}\\cup(1;\\ +\\infty) \\).","901016":"Ответ: \\( x\\in (-\\infty;\\ 0]\\cup(\\log_2 3;\\ 2)\\cup(2;\\ 3] \\).","901017":"Ответ: \\( x\\in (-\\infty;\\ 0]\\cup(\\log_3 2;\\ 1)\\cup(1;\\ 2] \\).","901018":"Ответ: \\( x\\in (-\\infty;\\ 0]\\cup(\\log_7 5;\\ 1) \\).","901019":"Ответ: \\( x\\in \\{0\\}\\cup(2;\\ 3) \\).","901020":"Ответ: \\( x\\in (-\\infty;\\ 0)\\cup(\\log_3 2;\\ \\log_3 5) \\).","901021":"Ответ: \\( x\\in (-\\infty;\\ 0]\\cup[1;\\ 3] \\).","901022":"Ответ: \\( x\\in (-\\infty;\\ -1)\\cup(-1;\\ 0]\\cup(\\log_3 2;\\ 1) \\).","901023":"Ответ: \\( x\\in (-\\infty;\\ -1)\\cup(-1;\\ 1)\\cup[\\log_2 3;\\ 2) \\).","901024":"Ответ: \\( x\\in (3;\\ +\\infty) \\).","901025":"Ответ: \\( x\\in (-\\infty;\\ -3)\\cup[-2;\\ +\\infty) \\).","901026":"Ответ: \\( x\\in (-\\infty;\\ -\\sqrt3)\\cup(-\\sqrt3;\\ -\\sqrt2]\\cup\\{0\\}\\cup[\\sqrt2;\\ \\sqrt3)\\cup(\\sqrt3;\\ +\\infty) \\).","901027":"Ответ: \\( x\\in (-\\infty;\\ -2)\\cup(-2;\\ -1]\\cup\\{0\\}\\cup[1;\\ 2)\\cup(2;\\ +\\infty) \\).","902080":"Ответ: \\( x\\in \\left(\\tfrac18;\\ \\tfrac12\\right] \\).","902081":"Ответ: \\( x\\in (-2;\\ 1) \\).","902082":"Ответ: \\( x\\in [-1;\\ 2)\\cup(2;\\ +\\infty) \\).","902083":"Ответ: \\( x\\in (1;\\ 31] \\).","902084":"Ответ: \\( x\\in \\left[-\\tfrac16;\\ -\\tfrac1{24}\\right)\\cup(0;\\ +\\infty) \\).","902085":"Ответ: \\( x\\in \\left(0;\\ \\tfrac{\\sqrt5}{5}\\right]\\cup\\left[\\tfrac12;\\ 1\\right) \\).","902086":"Ответ: \\( x\\in [23;\\ +\\infty) \\).","902087":"Ответ: \\( x\\in [-1{,}96;\\ 4)\\cup(4;\\ +\\infty) \\).","902088":"Ответ: \\( x\\in (2;\\ 23] \\).","902089":"Ответ: \\( x\\in [-9;\\ -2)\\cup(1;\\ 5] \\).","902090":"Ответ: \\( x\\in [1;\\ 3)\\cup(4;\\ 7] \\).","902091":"Ответ: \\( x\\in (0{,}1;\\ 0{,}5] \\).","902183":"Ответ: \\( x\\in [-4;\\ 5)\\cup(5;\\ +\\infty) \\).","903100":"Ответ: \\( x\\in \\left[3-\\sqrt2;\\ 3+\\sqrt2\\right] \\).","903101":"Ответ: \\( x\\in \\left(0;\\ \\tfrac1{27}\\right]\\cup\\left[\\tfrac18;\\ 1\\right) \\).","903102":"Ответ: \\( x\\in \\left(0;\\ \\tfrac1{64}\\right]\\cup\\left[\\tfrac19;\\ \\tfrac15\\right) \\).","903103":"Ответ: \\( x\\in (-7;\\ -6)\\cup[2;\\ 2{,}5)\\cup(4;\\ 4{,}5] \\).","903104":"Ответ: \\( x\\in (-6;\\ -5)\\cup[3;\\ 3{,}5)\\cup(5;\\ 5{,}5] \\).","903105":"Ответ: \\( x\\in (-4;\\ -3)\\cup(-3;\\ -1)\\cup[3;\\ +\\infty) \\).","903106":"Ответ: \\( x\\in (-1;\\ 0)\\cup(5;\\ 6] \\).","903107":"Ответ: \\( x\\in (-1;\\ 0)\\cup(3;\\ 4] \\).","903108":"Ответ: \\( x\\in \\left(\\tfrac{10}{3};\\ \\tfrac{17}{5}\\right]\\cup(4;\\ +\\infty) \\).","903109":"Ответ: \\( x\\in \\left(\\tfrac{27}{5};\\ \\tfrac{11}{2}\\right]\\cup(6;\\ +\\infty) \\).","903110":"Ответ: \\( x\\in [0;\\ 3)\\cup(3;\\ 7] \\).","903111":"Ответ: \\( x\\in [0;\\ 4)\\cup(4;\\ 7] \\).","903112":"Ответ: \\( x\\in [1;\\ 2) \\).","903113":"Ответ: \\( x\\in (-\\infty;\\ -3]\\cup\\left[-2\\sqrt2;\\ -2\\right) \\).","903114":"Ответ: \\( x\\in \\left[-2\\sqrt2;\\ 2\\right]\\cup\\left[2\\sqrt2;\\ 3\\right) \\).","903115":"Ответ: \\( x\\in \\left[-2\\sqrt2;\\ 2\\sqrt2\\right]\\cup[5;\\ 6) \\).","903116":"Ответ: \\( x\\in (1;\\ 1{,}5)\\cup(2;\\ 2{,}5)\\cup(3;\\ +\\infty) \\).","903117":"Ответ: \\( x\\in [-3;\\ 1)\\cup\\left(1;\\ \\tfrac76\\right) \\).","903118":"Ответ: \\( x\\in (3;\\ 4)\\cup(4;\\ 5)\\cup(5;\\ 6) \\).","903119":"Ответ: \\( x\\in (-2;\\ -1]\\cup\\{1\\} \\).","903120":"Ответ: \\( x\\in \\left(-2;\\ -\\tfrac1{\\sqrt3}\\right)\\cup\\left(-\\tfrac1{\\sqrt3};\\ 0\\right)\\cup\\left(0;\\ \\tfrac12\\right] \\).","903121":"Ответ: \\( x\\in [-1;\\ 0)\\cup(0;\\ 1] \\).","903122":"Ответ: \\( x\\in (-\\infty;\\ -1]\\cup[1;\\ 2{,}5)\\cup(2{,}5;\\ +\\infty) \\).","903123":"Ответ: \\( x\\in (-\\infty;\\ -6)\\cup(-5{,}125;\\ -5)\\cup(-2;\\ +\\infty) \\).","903130":"Ответ: \\( x\\in (0;\\ 1)\\cup\\{32\\}\\cup(64;\\ +\\infty) \\).","903131":"Ответ: \\( x\\in \\left(-4;\\ -\\tfrac{27}{7}\\right]\\cup\\left[-4+\\tfrac1{\\sqrt7};\\ -3\\right) \\).","903132":"Ответ: \\( x\\in (-4;\\ -3]\\cup[-1;\\ +\\infty) \\).","904033":"Ответ: \\( x\\in (-\\infty;\\ 1)\\cup[2;\\ +\\infty) \\).","904034":"Ответ: \\( x\\in \\left(-\\infty;\\ -\\tfrac{\\sqrt2}{2}\\right)\\cup\\left(-\\tfrac{\\sqrt2}{2};\\ -\\tfrac12\\right]\\cup\\left\\{\\tfrac12\\right\\} \\).","904036":"Ответ: \\( x\\in \\left\\{-\\tfrac13\\right\\}\\cup\\left[\\tfrac13;\\ \\tfrac{\\sqrt3}{3}\\right)\\cup\\left(\\tfrac{\\sqrt3}{3};\\ +\\infty\\right) \\).","904037":"Ответ: \\( x\\in \\left\\{-\\tfrac12\\right\\}\\cup\\left[\\tfrac12;\\ \\tfrac1{\\sqrt2}\\right)\\cup\\left(\\tfrac1{\\sqrt2};\\ +\\infty\\right) \\).","904038":"Ответ: \\( x\\in (-\\infty;\\ -3{,}5)\\cup(-3{,}5;\\ -2] \\).","904039":"Ответ: \\( x\\in (-\\infty;\\ -2{,}5)\\cup(-2{,}5;\\ 3] \\).","905061":"Ответ: \\( x\\in \\left(0;\\ \\tfrac18\\right]\\cup(1;\\ 32] \\).","905062":"Ответ: \\( x\\in \\left(0;\\ \\tfrac19\\right]\\cup[9;\\ 27)\\cup(27;\\ +\\infty) \\).","905063":"Ответ: \\( x\\in (0;\\ 1)\\cup\\{9\\}\\cup(27;\\ +\\infty) \\).","905064":"Ответ: \\( x\\in \\left(0;\\ \\tfrac1{49}\\right)\\cup\\{7\\}\\cup(49;\\ +\\infty) \\).","905065":"Ответ: \\( x\\in (1;\\ 64) \\).","905066":"Ответ: \\( x\\in \\left(0;\\ \\tfrac1{81}\\right)\\cup\\left\\{\\tfrac19\\right\\}\\cup(81;\\ +\\infty) \\).","905067":"Ответ: \\( x\\in \\left(0;\\ \\tfrac1{32}\\right)\\cup\\{16\\}\\cup(32;\\ +\\infty) \\).","905068":"Ответ: \\( x\\in (-8;\\ -4\\sqrt3]\\cup\\{0\\}\\cup[4\\sqrt3;\\ 8) \\).","905069":"Ответ: \\( x\\in (-5;\\ -2\\sqrt5]\\cup\\{0\\}\\cup[2\\sqrt5;\\ 5) \\).","905070":"Ответ: \\( x\\in \\left(0;\\ \\tfrac1{81}\\right)\\cup\\left(\\tfrac1{81};\\ \\tfrac1{27}\\right]\\cup\\left\\{\\tfrac19\\right\\}\\cup\\left[\\tfrac13;\\ 1\\right)\\cup(1;\\ +\\infty) \\).","905600":"Ответ: \\( x\\in (0;\\ 0{,}1)\\cup\\{1\\}\\cup(10;\\ +\\infty) \\).","905601":"Ответ: \\( x\\in \\left[\\tfrac16;\\ 1\\right) \\).","fipi-481bb0":"Ответ: \\(x\\in(1;81]\\).","fipi-517890":"Ответ: \\(x\\in(-\\infty;-\\sqrt{41}]\\cup[-5;-3)\\cup(3;5]\\cup[\\sqrt{41};+\\infty)\\).","fipi-aa07b4":"Ответ: \\(x\\in[2;3)\\).","yash-2027-31":"Ответ: \\(x\\in[0;1)\\cup(1;\\tfrac32)\\cup(\\tfrac32;2)\\cup(2;3]\\).","fipi-6870aa":"Ответ: \\(x\\in(-\\infty;-12]\\cup(-\\tfrac{35}8;0]\\).","yash-2027-6":"Ответ: \\(x\\in(4;14]\\).","fipi-5e53db":"Ответ: \\(x\\in[-5;1)\\cup(1;+\\infty)\\).","fipi-4c5d98":"Ответ: \\(x\\in(\\tfrac32;2)\\cup\\{\\tfrac{12}5\\}\\).","fipi-cc3f47":"Ответ: \\(x\\in(-2;-\\sqrt3]\\cup[\\sqrt3;2)\\).","fipi-483e44":"Ответ: \\(x\\in(-\\infty;3)\\cup[4;+\\infty)\\).","fipi-4e8757":"Ответ: \\(x\\in(1;2]\\).","fipi-6f97fe":"Ответ: \\(x\\in(0;\\log_5 3]\\cup[\\log_3 5;2)\\).","yash-2027-45":"Ответ: \\(x\\in(-\\infty;-1)\\cup[-\\tfrac12;\\log_3 2)\\cup\\{3\\}\\).","old-ineq-52":"Ответ: \\(x\\in(-\\infty;-1)\\cup(-1;0]\\).","yash-2027-2":"Ответ: \\(x\\in[5;21)\\cup(21;41)\\cup(69;+\\infty)\\).","yash-2027-16":"Ответ: \\(x\\in(-\\infty;\\log_5\\tfrac12]\\).","yash-2027-17":"Ответ: \\(x\\in(-\\infty;-1]\\).","yash-2027-46":"Ответ: \\(x\\in[2;\\tfrac{-1+2\\sqrt{31}}3)\\)."},"16":{"202713016":"40000","202713041":"82944","202716001":"364000","202716002":"7","202716103":"3","202716113":"21","202716123":"\\(\\frac{43}{441}<r<\\frac{41}{400}\\)","202716135":"10","202716150":"100","202716158":"25","202716209":"854 000 рублей","202716226":"2 062 500 рублей","202716241":"3 млн рублей","202716246":"12%","202716248":"10%","202716426":"15","202716457":"25","202716459":"6000","1772889512613":"388 800 рублей","1772769223098":"244000","1791319613470":"12 МЛН.РУБ","1772769609590":"6","1772770423002":"1.7","1791319569007":"1 948 353 рубля.","1772770307229":"1155","1772769928648":"9 000 000","1784183396250":"220","1772769514124":"21 000 000","1772770231589":"240 000","1791320006251":"625","1772769423279":"1200000","1772953814372":"6","1778991133944":"18","1784184561666":"60","1791320228662":"7","1784184109788":"10,25","1784183269383":"57","1784183241651":"8","1784183094352":"841","1791323367646":"729 тыс. р","1791323329970":"63,84%.","1772890816067":"800 тыс. рублей","1791322063121":"\\(141 \\%\\).","1784019655507":"482,3","1791323451092":"25","1772889551115":"990000","1772889610682":"122000","1791322011400":"100 тыс. рублей.","1791322617887":"1090 тыс. рублей","1791322390916":"2 296 350.рублей.","1784020722854":"12,5","1791322703356":"500 тыс. рублей","1772954351863":"316800 рублей","1772954116969":"5650000","1791322508888":"319 тыс. рублей.","1784019327259":"54","1783993669983":"77 млн рублей.","1778991620355":"172000  ","1784019959802":"66000","1784021512497":"30","1784021319037":"19","1784020560405":"124 809 100 рублей.","1784019868446":"4","1772889709821":"1540000","1784016034602":"30","1775110738653":"10","1772890337970":"12,5","1791322462941":"1200.","1784021642553":"210000","1784014738371":"187.04","1791321170425":"1288 тысяч рублей","1778991485786":"8","1784130089127":"1,28","1791321194353":"3","1791321080644":"500 000 руб","1791321035470":"17","1791320272990":"12","1772954048697":"12","1791320572600":"36","1772954424078":"5","1791321139946":"10","1772954006197":"3,4 млн рублей","1784092391428":"200","1791320462664":"975000","1772891016006":"16","1772890749004":"7","1784130838476":"36000","1772891799037":"500 тысяч рублей","1791320962199":"119","1791320142316":"1866000","1791320182150":"1 800 000 рублей","1772891153989":"1500","1791322848611":"3","1772949448851":"20","1772891442095":"25","1791320515151":"156000","1791323079649":"1 080 000 рублей","1791320651034":"22,5%","1772954040275":"10,5","1791322930715":"\\( n = 12 \\), \\( S = 180000 \\) руб., \\( A = 15000 \\) руб. и \\( D = 203400 \\) руб.","1791322315229":"300 000","1772888186862":"4 года","1772890980897":"39","1791322337161":"1300000","1784094218144":"10","1778991544513":"20","1772891524560":"7,8 млн рублей","1778990743694":"2","1769673129371":"1,5","1791323675019":"1584000","1791827869826":"\\(\\textbf{Ответ:} 20.\\)","1791323639168":"897000","1791323742673":"10","1791319872412":"87000","1791320350335":"4","1784092204513":"392000","1778991692834":"4","1791323711197":"17","1778991894247":"16","1772953978478":"340000","1778991025775":"22700 рублей","1784093084469":"2044","1772953844345":"1 440 000 рублей","1778990835992":"1680 тысяч рублей\r\n\r\n\r\n","1772986658960":"7,28 млн рублей","1784132088833":"35 325.","1778991327451":"2","exam-701908":"662 000 рублей","fipi-D334F2":"300 000 рублей","fipi-53A300":"232 050 рублей"},"17":{"m001":"\\(7/2\\)","m002":"\\(5\\)","m003":"\\(4\\sqrt3\\)","m004":"\\(2/9\\)","m005":"\\(63/2\\)","m006":"\\(\\frac{8\\sqrt3}3\\)","m007":"\\(1\\)","m008":"\\(180\\)","m009":"\\(1\\)","m010":"\\(1/3\\)","m011":"\\(\\frac{3\\sqrt{21}}{14}\\)","m012":"\\(5\\)","m013":"\\(13/12\\)","m014":"\\(\\frac{14\\sqrt5}5\\)","m015":"\\(\\arcsin\\frac{\\sqrt{21}}{14}\\)","m016":"\\(200\\)","m017":"\\(\\text{не определяется однозначно}\\)","m018":"\\(2/5\\)","m019":"\\(37,5\\)","m020":"\\(1/6\\)","m021":"\\(3072\\)","m022":"\\(11\\sqrt3\\)","m023":"\\(6\\)","m024":"\\(3\\sqrt3\\)","m025":"\\(2/5\\)","m026":"\\(\\text{конфигурация невозможна}\\)","m027":"\\(\\frac{73\\sqrt{35}}4\\)","m125947":"\\(25\\sqrt3\\)","m20779":"\\(9\\)","b27":"\\(5\\)","b28":"\\(4\\)","b29":"\\(6\\)","b30":"\\(\\frac{8\\sqrt{15}}{15}\\)","b31":"\\(8\\sqrt5\\)","b32":"\\(30°\\)","b33":"\\(\\frac{b(a+c)}{a(b+c)}\\)","b34":"\\(30/19\\)","b35":"\\(25/36\\)","b36":"\\(3,75\\)","b37":"\\(4,7\\)","b38":"\\(\\frac{378-84\\sqrt3}{23}\\)","b39":"\\(49\\)","b40":"\\(80\\)","b41":"\\(12\\sqrt3\\)","b42":"\\(\\sqrt{21}\\)","b43":"\\(6\\)","b44":"\\(46/9\\)","c60":"\\(1\\)","c61":"\\(4:5\\)","c62":"\\(2\\sqrt3\\)","c63":"\\(2\\)","c64":"\\(3\\sqrt3\\)","c65":"\\(BC=18,\\ R=3\\sqrt{20-6\\sqrt2}\\)","c66":"\\(67,5\\)","c67":"\\(10\\)","c68":"\\(33,8\\)","c69":"\\(24,2\\)","c70":"\\(b+\\sqrt{ac}\\)","c71":"\\(117\\sqrt3\\)","c72":"\\(2\\sqrt{73}\\)","c73":"\\(\\frac{2\\sqrt{21}}3\\)","c74":"\\(x^2\\)","c75":"\\(\\sqrt3\\)","c76":"\\(1\\)","c77":"\\(8\\sqrt{21}\\)","c78":"\\(\\frac{250}{169}\\)","c89":"\\(\\frac{2576}{289}\\)","c79":"\\(9-3\\sqrt3\\)","c80":"\\(7\\)","c81":"\\(17/3\\)","c82":"\\(1/4\\)","c83":"\\(нет; 90\\)","c84":"\\(\\frac{\\sqrt{1443}}{21}\\)","c85":"\\(\\frac{169}{48}\\)","c851":"\\(\\frac{80}3\\)","c852":"\\(\\frac{21\\sqrt{10}}{10}\\)","c86":"\\(13/2\\)","c87":"\\(\\sqrt{61}\\)","c88":"\\(7/25\\)","c90":"\\(\\frac{336}{65}\\)","c91":"\\(\\frac{\\sqrt{17}}{17}\\)","i92":"\\(60°\\)","i93":"\\(40\\)","i94":"\\(0,6\\)","i98":"\\(1/3\\)","i95":"\\(\\frac{a^2\\sqrt2}3\\)","i96":"\\(3+3\\sqrt3\\)","i97":"\\(4\\sqrt2\\)","i99":"\\(60\\)","iA100":"\\(54\\)","iA108":"\\(18\\)","iA101":"\\(5:4\\)","iA102":"\\(\\frac{121}{140}\\)","iA103":"\\(\\frac{15\\sqrt{15}}2\\)","iA104":"\\(\\sqrt5\\)","iA105":"\\(2,5\\)","iA106":"\\(21\\)","iA107":"\\(\\frac{64}3\\)","iA109":"\\(\\frac{34\\sqrt3-\\sqrt{381}}{14}\\)","iA110":"\\(1/4\\)","iA110_":"\\(\\frac{289}{15}\\)","iA111":"\\(8\\)","iA112":"\\(90^\\circ,\\ \\operatorname{arctg}\\tfrac{12}5,\\ 90^\\circ-\\operatorname{arctg}\\tfrac{12}5\\)","iA112_":"\\(4/5\\)","qA124":"\\(\\frac{\\sqrt3}2\\)","qA1240":"\\(5\\)","qA125":"\\(\\frac{120}{17}\\)","qA126":"\\(5\\)","qA127":"\\(6\\)","qA128":"\\(1/4\\)","qA129":"\\(600\\)","qA130":"\\(8\\)","qA131":"\\(60°\\)","qA132":"\\(\\frac{81}{13}\\)","qA133":"\\(13,5\\)","qA134":"\\(80\\sqrt{30}\\)","qA135":"\\(300\\)","qA136":"\\(4,2\\)","qA137":"\\(\\frac{\\sqrt{30}}4-\\frac{3\\sqrt{70}}{28}\\)","qA138":"\\(\\frac{120}{17}\\)","qA139":"\\(7/17\\)","qA140":"\\(\\frac{5\\sqrt{286}}{26}\\)","qA141":"\\(\\frac{\\sqrt5}2\\)","qA142":"\\(1\\)","tA114":"\\(26\\)","tA115":"\\(24\\)","tA116":"\\(2\\)","tA117":"\\(\\frac{240}{17}\\)","tA118":"\\(32\\sqrt2\\)","tA119":"\\(-\\sqrt{15}\\)","tA120":"\\(\\sqrt{65}\\)","tA120b":"\\(24\\)","tA121":"\\(\\sqrt{10}\\)","tA122":"\\(\\frac{147\\sqrt5}5\\)","tA123":"\\(\\frac{115}6\\)","h45":"\\(\\frac{3\\sqrt3}2\\)","h46":"\\(\\frac{49\\sqrt{19}}{16}\\)","h47":"\\(\\frac{3\\sqrt2}2\\)","h48":"\\(90\\)","h49":"\\(6\\)","h50":"\\(\\frac34\\)","h51":"\\(4\\sqrt7\\)","h52":"\\(12\\)","h53":"\\(\\frac14\\)","h54":"\\(7{,}5\\)","h55":"\\(17\\)","h56":"\\(\\frac49\\)","h57":"\\(5\\)","h57_1":"\\(1{,}8\\)","h57_2":"\\(\\frac34\\)","h58":"\\(AA_1=\\frac{1+2\\sqrt{30}}4,\\ CH=3\\sqrt{15}\\)","h59":"\\(18\\)","inc2025-179":"\\(1+\\sqrt3\\)","inc2016-109":"\\(\\text{Такого треугольника не существует}\\)","inc2019-141":"\\(25\\sqrt2\\)","inc2019-140":"\\(36\\)","inc2019-139":"\\(16\\sqrt3\\)","inc2018-136":"\\(7:17\\)","inc2018-128":"\\(\\frac{27\\pi}{25}\\)","inc2022-159":"\\(\\frac{17\\sqrt3-\\sqrt{117}}{10}\\)","inc2017-121":"\\(18\\)","inc2017-120":"\\(18\\)","inc2015-92":"\\(35\\)","inc2015-89":"\\(1:2\\)","inc2015-1017-14":"\\(7+4\\sqrt3\\)","inc2011-41":"\\(10 или 17\\)","exam-701917":"\\(\\text{Такого треугольника не существует}\\)","fipi-C5B743":"\\(9\\)"},"18":{"100":"\\(a\\in [-\\frac{5}{31};\\,3)\\cup \\{-1+4\\sqrt{2}\\}\\)","101":"\\(a\\in \\{-\\frac{\\sqrt{3}}{3};\\,\\frac{\\sqrt{3}}{3}\\}\\cup [-\\frac{3}{14};\\,\\frac{1}{2}]\\)","102":"\\(a\\in \\{\\frac{36}{25}\\}\\cup (\\sqrt{13}-2;\\,4)\\)","103":"\\(a\\in (-\\infty;\\,-3)\\cup (-3;\\,-1)\\cup (1;\\,3)\\cup (3;\\,+\\infty)\\)","104":"\\(a\\in (-4\\sqrt{65};\\,-\\sqrt{290})\\cup (-12\\sqrt{2};\\,-8\\sqrt{2})\\cup (8\\sqrt{2};\\,12\\sqrt{2})\\cup (\\sqrt{290};\\,4\\sqrt{65})\\)","105":"\\(a\\in (-\\infty;\\,0)\\cup (0;\\,6-2\\sqrt{6}]\\cup [6+2\\sqrt{6};\\,+\\infty)\\)","106":"\\(a\\in (-2;\\,1)\\cup (1;\\,3)\\cup (3;\\,\\sqrt{10})\\)","110":"\\(a\\in (2;\\,6-2\\sqrt{2})\\cup (6+2\\sqrt{2};\\,+\\infty)\\)","111":"\\(a\\in \\{-7\\}\\)","112":"\\(a\\in [-4-2\\sqrt{3};\\,-2)\\)","120":"\\(a\\in (-\\infty;\\,-5)\\cup (\\frac{1}{3};\\,+\\infty)\\)","121":"\\(a\\in (-\\frac{8}{3};\\,-1)\\cup (0;\\,\\frac{5}{3})\\)","130":"\\(a\\in (-\\infty;\\,0)\\cup [\\frac{3\\pi }{4};\\,\\pi ]\\)","131":"\\(a\\in (-\\infty;\\,-2\\pi )\\cup \\{-\\pi ;\\,-\\frac{\\pi }{2}\\}\\cup (0;\\,+\\infty)\\)","132":"\\(a\\in (-\\infty;\\,-1]\\cup \\{1\\}\\)","133":"\\(a\\in [-\\frac{3}{4};\\,0]\\cup \\{\\frac{1}{4}\\}\\)","134":"\\(a\\in [\\frac{\\sqrt{2}}{2};\\,\\frac{3\\sqrt{2}}{2})\\cup \\{\\sqrt{5}\\}\\)","135":"\\(a\\in [1-3/\\sqrt[3]{2};\\,0]\\)","140":"\\(a\\in (0;\\,1)\\)","150":"\\(a\\in \\{1;\\,2\\}\\)","160":"\\(a\\in [1;\\,5)\\cup (5;\\,9]\\)","161":"\\(a\\in (-\\sqrt{6};\\,-2)\\cup (-2;\\,-1)\\cup \\{4\\}\\)","162":"\\(a\\in \\{-2;\\,1\\}\\cup [6;\\,+\\infty)\\)","163":"\\(a\\in \\{0;\\,\\frac{1}{5}\\}\\cup (\\frac{2}{9};\\,2)\\)","164":"\\(a\\in [\\sqrt{2};\\,3\\sqrt{6/13})\\)","165":"\\(a\\in (-\\infty;\\,-3)\\cup (1;\\,\\frac{3}{2})\\cup (\\frac{3}{2};\\,+\\infty)\\)","166":"\\(a\\in (\\frac{-1-\\sqrt{61}}{2};\\,\\frac{-1+\\sqrt{61}}{2})\\cup \\{\\frac{8\\sqrt{3}}{3}\\}\\)","167":"\\(a\\in \\{-\\frac{\\sqrt{33}}{4};\\,\\frac{\\sqrt{33}}{4}\\}\\cup (-\\sqrt{2};\\,\\sqrt{2})\\)","168":"\\(a\\in \\{-\\frac{8\\sqrt{3}}{3}\\}\\cup (-1-\\sqrt{13};\\,-1+\\sqrt{13})\\)","169":"\\(a\\in (-\\infty;\\,-3)\\cup (-3;\\,-\\frac{3}{7})\\cup (\\frac{3}{5};\\,+\\infty)\\)","44994":"\\(a\\in \\{1\\}\\cup (\\frac{4}{3};\\,3)\\)","45211":"\\(a\\in \\{6+2\\sqrt{57}\\}\\cup [\\frac{64}{3};\\,+\\infty)\\)","51945":"\\(a\\in (-\\infty;\\,-1]\\cup \\{1\\}\\cup [\\frac{13}{4};\\,+\\infty)\\)","186028":"\\(a\\in \\{0\\}\\cup (1;\\,+\\infty)\\)","484641":"\\(a\\in (-4;\\,-3)\\cup \\{-\\frac{12}{5};\\,\\frac{12}{5}\\}\\cup (3;\\,4)\\)","517267":"\\(a\\in (8-8\\sqrt{2};\\,4]\\)","556590":"\\(a\\in \\{0;\\,\\frac{1}{4};\\,\\frac{7}{4};\\,2\\}\\)","621858":"\\(a\\in (-\\frac{5}{4};\\,\\frac{1}{4})\\)","001_":"\\(a\\in [1;\\,2]\\)","009a":"\\(a\\in [-\\frac{1}{4};\\,0)\\cup [\\frac{1}{2};\\,1]\\)","003":"\\(a\\in [\\frac{4}{3};\\,2)\\cup (2;\\,+\\infty)\\)","004":"\\(a\\in (-\\infty;\\,-2)\\cup (-2;\\,-\\frac{2}{3}]\\cup (0;\\,+\\infty)\\)","007":"\\(a\\in (-\\infty;\\,0)\\cup [2-\\sqrt{2};\\,1]\\)","009":"\\(a\\in [-\\frac{1}{2};\\,0)\\cup \\{1\\}\\)","013":"\\(a\\in (-\\infty;\\,-1)\\cup (-1;\\,0)\\)","032":"\\(a\\in \\{-\\frac{49}{4}\\}\\cup (-12;\\,-6)\\cup [8;\\,+\\infty)\\)","review-628246":"\\(a\\in \\{-1;\\,0\\}\\)","017":"\\(a\\in [0;\\,\\frac{2}{3}]\\)","021":"\\(a\\in [-4;\\,-2\\sqrt{3}]\\cup (0;\\,+\\infty)\\)","review-501399":"\\(a\\in (-\\infty;\\,-\\frac{25}{2})\\)","review-514741":"\\(a\\in [2;\\,4)\\)","pm-009":"\\(a\\in (1;\\,\\frac{13}{12})\\)","024":"\\(a\\in \\{-\\frac{13}{12};\\,-1;\\,\\frac{1}{4}\\}\\cup (\\frac{1}{3};\\,+\\infty)\\)","review-485938":"\\(a\\in (\\frac{3-\\sqrt{29}}{2};\\,\\frac{3+\\sqrt{29}}{2})\\)","review-500016":"\\(a\\in (-\\infty;\\,-2]\\cup \\{0\\}\\)","review-507578":"\\(a\\in (-\\infty;\\,-2]\\cup [0;\\,+\\infty)\\)","review-507709":"\\(a\\in (-\\frac{7}{2};\\,1)\\)","review-507891":"\\(a\\in (-\\infty;\\,\\frac{7-2\\sqrt{6}}{5}]\\cup [\\frac{7+2\\sqrt{6}}{5};\\,3)\\cup (3;\\,+\\infty)\\)","review-513258":"\\(a\\in (-\\infty;\\,-\\frac{3}{4}]\\cup [\\frac{3}{4};\\,+\\infty)\\)","review-519644":"\\(a\\in \\{-1\\}\\)","review-525122":"\\(a\\in (-\\frac{5}{4};\\,2)\\)","review-525245":"\\(a\\in (-\\infty;\\,-\\frac{1}{2})\\cup (4;\\,+\\infty)\\)","review-530460":"\\(a\\in (-\\infty;\\,7-2\\sqrt{6}]\\cup [7+2\\sqrt{6};\\,15)\\cup (15;\\,+\\infty)\\)","review-526808":"\\(a\\in [\\frac{1}{3};\\,\\frac{3}{4})\\cup (\\frac{3}{4};\\,\\frac{33}{32}]\\)","001":"\\(a\\in \\{-\\frac{7}{13}\\}\\cup [\\frac{5}{6};\\,\\frac{22}{5})\\)","006":"\\(a\\in (-\\frac{2}{5};\\,0]\\cup \\{\\frac{1}{5}\\}\\cup (\\frac{1}{2};\\,\\frac{4}{5})\\)","008":"\\(a\\in (-\\frac{5}{4};\\,-\\frac{3}{4}]\\cup [\\frac{3}{4};\\,\\frac{5}{4})\\)","010":"\\(a\\in \\{-\\frac{1}{3}\\}\\cup [-\\frac{1}{5};\\,0]\\)","010a":"\\(a\\in (-\\frac{9}{2};\\,-\\frac{1}{2})\\cup [-\\frac{3}{8};\\,\\frac{15}{4})\\)","011":"\\(a\\in (-6;\\,0]\\cup \\{\\frac{3}{2}\\}\\cup [3;\\,9)\\)","012":"\\(a\\in (-\\infty;\\,-1)\\cup \\{\\sqrt{5}-1\\}\\cup (2;\\,\\sqrt{5})\\)","034":"\\(a\\in \\{0\\}\\cup [1;\\,+\\infty)\\)","review-526707":"\\(a\\in (-\\infty;\\,0)\\cup (0;\\,1]\\)","018":"\\(a\\in (\\frac{-3-\\sqrt{41}}{2};\\,-3)\\cup \\{-\\frac{5}{2}\\}\\cup (-2;\\,1]\\)","019":"\\(a\\in \\{-5\\}\\cup [-\\frac{50}{23};\\,-\\frac{45}{23})\\cup (\\frac{11}{3};\\,\\frac{13}{3})\\)","review-517432":"\\(a\\in (-\\frac{3}{4};\\,\\frac{3}{4})\\)","pm-001":"\\(a\\in \\{-\\frac{89}{18}\\}\\cup [-\\frac{9}{2};\\,-2\\sqrt{2})\\)","f-A22E40":"\\(a\\in (-\\frac{8}{3};\\,-\\frac{1}{2}]\\cup [\\frac{5}{3};\\,\\frac{8}{3})\\)","023":"\\(a\\in (\\frac{2}{5};\\,\\frac{3}{5}]\\cup [\\frac{7}{5};\\,\\frac{8}{5})\\)","014":"\\(a\\in \\{\\frac{-1-\\sqrt{10}}{2};\\,-2;\\,-1;\\,1;\\,\\frac{-1+\\sqrt{10}}{2}\\}\\)","0061":"\\(a\\in (-\\infty;\\,-6)\\cup (-6;\\,-2)\\cup (-2;\\,0)\\cup (0;\\,2)\\cup (2;\\,6)\\cup (6;\\,+\\infty)\\)","0061a":"\\(a\\in (-\\infty;\\,-6)\\cup (-6;\\,-3)\\cup (-3;\\,0)\\cup (0;\\,3)\\cup (3;\\,6)\\cup (6;\\,+\\infty)\\)","review-523999":"\\(a\\in [-\\frac{1}{2};\\,\\frac{1}{2})\\)","review-526336":"\\(a\\in (-\\infty;\\,-9)\\cup (-9;\\,-3)\\cup (-3;\\,0)\\cup (0;\\,+\\infty)\\)","pm-007":"\\(a\\in (-4;\\,-3)\\cup (-3;\\,0)\\cup (0;\\,5)\\cup (5;\\,+\\infty)\\)","038":"\\(a\\in (-\\infty;\\,-5)\\cup (-5;\\,0)\\cup (0;\\,3)\\cup (3;\\,4)\\)","review-507743":"\\(a\\in (1;\\,11)\\)","review-526344":"\\(a\\in (-\\frac{9}{8};\\,-1)\\cup (-1;\\,0)\\cup (0;\\,2)\\cup (2;\\,+\\infty)\\)","pm-104":"\\(a\\in (-\\frac{3}{2};\\,\\frac{3}{2}]\\)","030":"\\(a\\in (-\\infty;\\,-2)\\cup \\{0\\}\\cup (2;\\,+\\infty)\\)","005":"\\(a\\in (-4;\\,-3)\\cup (-3;\\,-1)\\cup (-1;\\,0)\\)","015":"\\(a\\in \\{-4{,}5;\\,-3{,}5;\\,3{,}5;\\,4{,}5\\}\\)","pm-008":"\\(a\\in (1;\\,\\frac{5}{4})\\)","pm-019":"\\(a\\in \\{-3;\\,-1\\}\\)","016":"\\(a\\in (-\\infty;\\,-\\frac{3}{4})\\cup (\\frac{7}{4};\\,+\\infty)\\)","review-484644":"\\(a\\in (-\\sqrt{5};\\,-\\sqrt{3})\\cup (\\sqrt{3};\\,\\sqrt{5})\\)","review-484651":"\\(a\\in \\{\\frac{7}{2};\\,4;\\,\\frac{9}{2}\\}\\)","review-526595":"\\(a\\in [-1;\\,+\\infty)\\)","review-630221":"\\(a\\in (1-\\sqrt{5};\\,-1)\\cup (0;\\,1+\\sqrt{5})\\)","pm-038":"\\(a\\in (-8;\\,8]\\)","pm-134":"\\(a\\in (-\\infty;\\,-5)\\cup [-1;\\,\\frac{5}{4})\\cup (\\frac{5}{4};\\,+\\infty)\\)","022":"\\(a\\in (-\\infty;\\,0]\\cup \\{2;\\,4\\}\\cup [6;\\,+\\infty)\\)","025":"\\(a\\in \\{\\frac{2}{3};\\,1\\}\\cup [3;\\,+\\infty)\\)","pm-131":"\\(a\\in (-5;\\,0]\\cup (\\frac{\\sqrt{29}-5}{2};\\,\\frac{\\sqrt{41}-5}{2})\\)","002":"\\(a\\in (-3;\\,0)\\cup (0;\\,3]\\)","041":"\\(a\\in (4;\\,4{,}5)\\cup (4{,}5;\\,+\\infty)\\)","review-505039":"\\(a\\in [-\\frac{5}{4};\\,-1)\\cup (-1;\\,1]\\)","020":"\\(a\\in [4\\sqrt{3};\\,12]\\)","pm-005":"\\(a\\in (\\frac{1}{25};\\,1]\\)","pm-118":"\\(a\\in [\\frac{27}{4};\\,7)\\cup (7;\\,9]\\)","y27-07":"\\(a\\in (-1;\\,1)\\cup \\{3\\}\\)","pm-154":"\\(a\\in \\{0;\\,2\\}\\)","031":"\\(a\\in (-\\infty;\\,0)\\cup \\{4\\}\\)","033":"\\(a\\in \\{-1\\}\\cup [0;\\,1)\\cup (1;\\,+\\infty)\\)","085":"\\(a\\in (-\\infty;\\,-\\sqrt{2})\\cup \\{-1;\\,1\\}\\cup (\\sqrt{2};\\,+\\infty)\\)","review-513278":"\\(a\\in \\{2\\}\\)","pm-153":"\\(a\\in \\{\\frac{5}{6}\\}\\)","pm-155":"\\(a\\in (-\\infty;\\,+\\infty)\\)","pm-006":"\\(a\\in (-\\infty;\\,-1)\\cup \\{0;\\,2\\}\\)","y26-36":"\\(a\\in [0;\\,5]\\)","162b":"\\(a\\in (-\\infty;\\,-5)\\cup (3;\\,4)\\cup (4;\\,+\\infty)\\)","review-563900":"\\(a\\in [\\frac{12}{7};\\,3]\\cup [4;\\,+\\infty)\\)","review-681252":"\\(a\\in (-\\sqrt{5};\\,-\\sqrt{2})\\cup \\{-1;\\,1\\}\\cup (\\sqrt{2};\\,\\sqrt{5})\\)","review-681314":"\\(a\\in (-\\infty;\\,-5)\\cup (-1;\\,-\\frac{1}{2})\\cup (-\\frac{1}{2};\\,+\\infty)\\)","review-681317":"\\(a\\in (-\\frac{3}{2};\\,\\frac{4}{3})\\cup (\\frac{4}{3};\\,\\frac{5}{3})\\)","pm-002":"\\(a\\in \\{0;\\,\\frac{2-\\sqrt{3}}{14};\\,\\frac{2+\\sqrt{3}}{14}\\}\\)","pm-042":"\\(a\\in [1;\\,3]\\)","082":"\\(a\\in (-20;\\,-5]\\cup \\{0\\}\\cup (5;\\,+\\infty)\\)","083":"\\(a\\in (7-\\sqrt{85};\\,0)\\cup (0;\\,1)\\cup (1;\\,9)\\cup (9;\\,16)\\cup (16;\\,7+\\sqrt{85})\\)","086":"\\(a\\in \\{-5;\\,-4;\\,4;\\,5\\}\\cup [-\\frac{12}{5};\\,\\frac{12}{5}]\\)","093":"\\(a\\in (-2;\\,-1)\\cup (0;\\,7)\\cup (8;\\,9)\\)","096":"\\(a\\in (-8;\\,-1-\\sqrt{5})\\cup (0;\\,1)\\cup (\\sqrt{5}-1;\\,2)\\)","review-517185":"\\(a\\in (-\\infty;\\,-\\pi ]\\cup \\{\\frac{\\pi }{2}\\}\\cup [\\pi ;\\,+\\infty)\\)","pm-034":"\\(a\\in \\{-3\\}\\cup [\\frac{3}{2};\\,\\frac{5}{2}]\\)","review-507224":"\\(a\\in (\\frac{1}{2};\\,\\frac{\\sqrt{2}+2}{2})\\cup (\\frac{\\sqrt{2}+2}{2};\\,+\\infty)\\)","pm-064":"\\(a\\in \\{-1\\}\\)","pm-063":"\\(a\\in \\{-1;\\,\\frac{7}{2};\\,7\\}\\)","089":"\\(a\\in \\{-2-2\\sqrt{2}\\}\\cup [\\frac{2}{3};\\,2)\\)","092":"\\(a\\in [2;\\,3)\\cup (3;\\,4]\\)","review-505432":"\\(a\\in [-4;\\,2]\\)","review-507678":"\\(a\\in (4;\\,+\\infty)\\)","review-512996":"\\(a\\in (-\\frac{9}{16};\\,+\\infty)\\)","review-513262":"\\(a\\in (\\frac{16}{5};\\,+\\infty)\\)","review-513265":"\\(a\\in (\\frac{1}{12};\\,+\\infty)\\)","review-515672":"\\(a\\in (-\\infty;\\,-\\frac{9}{40})\\)","review-502026":"\\(a\\in \\{-7\\}\\cup [14-7\\sqrt{3};\\,14+7\\sqrt{3}]\\)","review-511469":"\\(a\\in (4;\\,+\\infty)\\)","review-512818":"\\(a\\in [4-\\sqrt{10};\\,4+\\sqrt{10}]\\)","review-512819":"\\(a\\in [6-\\sqrt{21};\\,6+\\sqrt{21}]\\)","035":"\\(a\\in [0;\\,6]\\cup [8;\\,14]\\)","036":"\\(a\\in \\{-\\frac{1}{8}\\}\\cup (0;\\,6]\\)","pm-090":"\\(a\\in (-\\infty;\\,1]\\cup [5;\\,+\\infty)\\)","pm-062":"\\(a\\in [-3;\\,9]\\)","review-501713":"\\(a\\in \\{1;\\,5\\}\\)","review-502297":"\\(a\\in \\{4;\\,8\\}\\)","review-510665":"\\(a\\in \\{-1;\\,3\\}\\)","review-555720":"\\(a\\in \\{-3;\\,0\\}\\)","review-628754":"\\(a\\in \\{6\\}\\)","review-504547":"\\(a\\in \\{-1\\}\\)","review-514129":"\\(a\\in \\{3;\\,7\\}\\)","review-500431":"\\(a\\in (-\\infty;\\,2]\\cup [6;\\,+\\infty)\\)","039":"\\(a\\in (-\\infty;\\,1]\\cup [5;\\,+\\infty)\\)","pm-037":"\\(a\\in \\{9\\}\\)","037":"\\(a\\in [-36;\\,-18)\\cup (2;\\,4]\\)","pm-151":"\\(a\\in (-\\infty;\\,-\\frac{2}{5})\\cup (\\frac{8}{5};\\,+\\infty)\\)","review-500115":"\\(a\\in (-1;\\,5)\\)","review-500196":"\\(a\\in [-2;\\,\\frac{-7+\\sqrt{69}}{2}]\\)","review-500965":"\\(a\\in (\\frac{3}{2};\\,+\\infty)\\)","review-537138":"\\(a\\in [-6;\\,-5]\\cup (-2;\\,6]\\)","review-551766":"\\(a\\in (-3;\\,+\\infty)\\)","review-562213":"\\(a\\in [-3;\\,22]\\)","pm-041":"\\(a\\in [-5;\\,-3]\\)","y27-01":"\\(a\\in \\{2\\}\\)","pm-079":"\\(a\\in [-7;\\,+\\infty)\\)","pm-080":"\\(a\\in [-4;\\,3]\\)","pm-123":"\\(a\\in (-\\infty;\\,-3]\\cup [5;\\,+\\infty)\\)","review-519639":"\\(a\\in (\\frac{3}{2};\\,+\\infty)\\)","review-514128":"\\(a\\in \\{-5\\}\\cup [5;\\,+\\infty)\\)","review-513268":"\\(a\\in \\{4\\}\\)","review-513282":"\\(a\\in \\{0;\\,1\\}\\)","042":"\\(a\\in (-\\infty;\\,-\\frac{1}{4})\\cup (\\frac{9}{4};\\,+\\infty)\\)","review-484630":"\\(a\\in \\{\\frac{1}{4}\\}\\)","review-484638":"\\(a\\in \\{-2;\\,2\\}\\)","review-514030":"\\(a\\in [1;\\,6]\\)","review-517424":"\\(a\\in \\{\\frac{3}{4}\\}\\cup (3;\\,5]\\)","review-531310":"\\(a\\in (-5-2\\sqrt{10};\\,-7)\\)","084":"\\(a\\in (4;\\,16]\\)","044":"\\(a\\in (-7;\\,5]\\)","045":"\\(a\\in [-2;\\,-1)\\cup (1;\\,2]\\)","047":"\\(a\\in (\\sqrt{3};\\,3)\\cup \\{\\frac{13}{4}\\}\\)","080":"\\(a\\in \\{-\\frac{1}{2};\\,2\\}\\)","081":"\\(a\\in (-9;\\,-1)\\cup (1;\\,9)\\)","051":"\\(a\\in (-\\frac{17}{4};\\,-2)\\cup (-2;\\,2)\\cup (2;\\,\\frac{17}{4})\\)","052":"\\(a\\in (-9;\\,+\\infty)\\)","054":"\\(a\\in (2;\\,4)\\cup \\{\\frac{17}{4}\\}\\)","055":"\\(a\\in (-5;\\,-4)\\cup (-4;\\,-3)\\)","056":"\\(a\\in (-\\frac{5}{4};\\,-1)\\cup (-1;\\,-\\frac{3}{4})\\)","056b":"\\(a\\in (-\\infty;\\,-9)\\cup (-8;\\,0)\\cup (1;\\,+\\infty)\\)","057":"\\(a\\in (-2;\\,0]\\)","058":"\\(a\\in (-\\frac{4}{3};\\,-\\frac{3}{4})\\cup (\\frac{3}{4};\\,1)\\cup (1;\\,\\frac{4}{3})\\)","059":"\\(a\\in [\\frac{1}{2};\\,1)\\cup (1;\\,+\\infty)\\)","060":"\\(a\\in (-\\frac{35}{12};\\,-\\frac{1}{4}]\\cup [\\frac{1}{4};\\,\\frac{35}{12})\\)","061":"\\(a\\in [-4;\\,2-2\\sqrt{2})\\cup (-2+2\\sqrt{2};\\,4]\\)","088":"\\(a\\in (0;\\,\\frac{10}{3})\\cup \\{\\frac{15}{4}\\}\\)","090":"\\(a\\in (-2;\\,0)\\cup (0;\\,2)\\)","091":"\\(a\\in (-2;\\,0)\\cup (0;\\,2)\\)","094":"\\(a\\in (-\\infty;\\,-3)\\cup (-3;\\,0)\\cup (3;\\,\\frac{25}{8})\\)","064":"\\(a\\in (-\\infty;\\,0]\\cup (\\frac{1}{3};\\,+\\infty)\\)","065":"\\(a\\in (4-2\\sqrt{2};\\,\\frac{4}{3})\\cup (4;\\,4+2\\sqrt{2})\\)","097":"\\(a\\in (-\\infty;\\,-3)\\cup \\{-\\frac{1}{3};\\,0;\\,\\frac{1}{3}\\}\\cup (3;\\,+\\infty)\\)","099":"\\(a\\in (\\frac{-2-\\sqrt{2}}{3};\\,-1)\\cup (-1;\\,-\\frac{3}{5})\\cup (-\\frac{3}{5};\\,-2+\\sqrt{2})\\)","pm-105":"\\(a\\in \\{2-2\\sqrt{2}\\}\\cup [0;\\,4)\\cup (4;\\,4\\sqrt{2})\\)","046":"\\(a\\in (\\frac{1}{3};\\,3)\\cup (3;\\,+\\infty)\\)","048":"\\(a\\in (\\frac{1}{6};\\,\\frac{1}{3}]\\cup \\{\\frac{2}{3}\\}\\)","049":"\\(a\\in (-\\infty;\\,-6]\\cup \\{2\\}\\cup [8;\\,+\\infty)\\)","050":"\\(a\\in (-3;\\,3)\\cup (3;\\,8]\\)","053":"\\(a\\in \\{-5\\}\\cup [-\\frac{5}{8};\\,0]\\cup [\\frac{1}{4};\\,+\\infty)\\)","062":"\\(a\\in (-\\infty;\\,0)\\cup (0;\\,\\frac{7}{4}]\\cup \\{2;\\,4\\}\\)","063":"\\(a\\in \\{-13\\}\\cup [-9;\\,3)\\)","pm-004":"\\(a\\in (-1;\\,2)\\cup (2;\\,3\\sqrt{2}-1)\\)","pm-152":"\\(a\\in \\{-1;\\,1\\}\\)","y26-31":"\\(a\\in \\{\\frac{2}{3}\\}\\)","f-CF1240":"\\(a\\in (-\\infty;\\,-3]\\cup \\{-\\frac{1}{3};\\,0;\\,\\frac{1}{3}\\}\\cup [3;\\,+\\infty)\\)","f-D5A8E6":"\\(a\\in (-2/\\sqrt{11};\\,-\\frac{3}{5})\\cup (-\\frac{3}{5};\\,0)\\)","review-484631":"\\(a\\in \\{\\frac{4}{3}\\}\\)","review-524607":"\\(a\\in \\{2\\}\\)","review-484629":"\\(a\\in \\{1\\}\\)","review-523380":"\\(a\\in \\{-2;\\,\\frac{9}{8}\\}\\)","review-484635":"\\(a\\in \\{\\frac{1}{128};\\,\\frac{1}{16}\\}\\)","043":"\\(a\\in \\{3\\}\\cup (4;\\,12)\\)","review-516336":"\\(a\\in (-\\infty;\\,-2)\\cup (-2;\\,0)\\cup (\\frac{3}{4};\\,+\\infty)\\)","review-516405":"\\(a\\in \\{-6;\\,0;\\,6\\}\\)","review-560142":"\\(a\\in (-\\infty;\\,0)\\cup (67;\\,+\\infty)\\)","review-629508":"\\(a\\in \\{-\\frac{2}{3};\\,\\frac{2}{3}\\}\\)","070":"\\(a\\in (1;\\,2\\sqrt{3}]\\)","071":"\\(a\\in (-2\\sqrt{2};\\,2]\\)","072":"\\(a\\in [-\\frac{9}{4};\\,4]\\cup \\{10\\}\\)","review-516803":"\\(a\\in [\\frac{1}{2};\\,\\sqrt{3})\\)","review-542044":"\\(a\\in (-\\infty;\\,0]\\cup [3;\\,+\\infty)\\)","pm-047":"\\(a\\in (-2;\\,1)\\)","pm-115":"\\(a\\in [-\\sqrt{2};\\,0]\\cup [\\frac{16}{17};\\,\\sqrt{2}]\\)","pm-130":"\\(a\\in \\{0;\\,\\frac{9}{4}\\}\\)","095":"\\(a\\in \\{-3;\\,\\frac{3}{2}\\}\\)"},"19":{"776":"а) Например, 10, 13, 14, 13, 10.　б) ДА　в) 36","1015":"а) ДА　б) НЕТ　в) 35","1099":"а) ДА　б) НЕТ　в) 2;3","1104":"а) 1689　б) НЕТ　в) 9167169","1312":"а) НЕТ　б) НЕТ　в) 10,5　г) 24/11","2060":"а) Например: (1, 14, 15), (2, 12, 13), (3, 10, 11), (4, 8, 9), (5, 6, 7) — суммы 30, 27, 24, 21, 18.　б) НЕТ　в) 6","2061":"а) ДА　б) НЕТ　в) 8","2298":"а) 436: 436/(4·3·6) = 436/72 = 109/18.　б) НЕТ　в) 631/18","2317":"в) 11","2441":"в) 8168157","2447":"а) НЕТ　б) НЕТ　в) 9","2448":"а) Например: 2 студента писали обе работы на 20 и 20, по 13 студентов — только одну, их суммы баллов по 185. Тогда S = 410/28 < 15.　б) НЕТ　в) 185/14","2457":"а) Например, задуманы 2, 3, 3, 5.　б) НЕТ　в) 82, 1, 1, 1, 1, 1 или 2, 41, 1, 1, 1, 1.","10820":"а) Например, 5, 0, 2, 1, 1, 1.　б) НЕТ　в) 2,8","13561":"а) ДА　б) НЕТ　в) 1507","14954":"а) ДА　б) НЕТ　в) 9","15851":"а) НЕТ　б) НЕТ　в) 65","15852":"а) ДА　б) НЕТ　в) 84","15856":"а) ДА　б) ДА　в) 48","16737":"а) -56;-16　б) 64　в) 6;8","17434":"а) НЕТ　б) ДА　в) 99","18140":"а) ДА　б) 9777　в) 112","18141":"а) НЕТ　б) ДА　в) 4","18500":"а) ДА　б) НЕТ　в) 31/6","18501":"а) НЕТ　б) НЕТ　в) 4","18610":"а) НЕТ　б) НЕТ　в) 4","19534":"а) ДА　б) НЕТ　в) 35","19982":"а) ДА　б) ДА　в) 51","21796":"а) ДА　б) НЕТ　в) 5","21797":"а) НЕТ　б) 7　в) 49000","23301":"а) ДА　б) НЕТ　в) 2","23745":"а) НЕТ　б) НЕТ　в) 4","23760":"а) ДА","24200":"а) (2, 3) → (5, 5) → (10, 9) → (19, 19).　б) НЕТ　в) 2","24436":"а) ДА　б) НЕТ　в) ДА","24437":"а) НЕТ　б) ДА　в) 106","24439":"а) ДА　б) НЕТ　в) 972","24440":"а) НЕТ　б) НЕТ　в) 39","24442":"в) 37","25083":"а) ДА　б) НЕТ　в) 3","26296":"а) ДА　б) ДА　в) 15","26297":"а) ДА　б) НЕТ　в) 25","26707":"а) НЕТ　б) НЕТ　в) 10","26928":"а) ДА　б) НЕТ　в) 2066,5","26929":"в) 2004","26930":"в) 478","26931":"в) 2470","27764":"а) НЕТ　б) ДА　в) 6/7","27765":"а) ДА　б) 41　в) 3;6","30820":"а) НЕТ　б) НЕТ　в) 182","30822":"а) НЕТ　б) НЕТ　в) 33","30834":"а) ДА　б) ДА　в) 101","39640":"а) ДА　б) 17　в) 41","43707":"а) НЕТ　в) 123/11","43735":"а) ДА　б) НЕТ　в) 33","44861":"а) 7　б) 15　в) 14","46183":"б) НЕТ　в) 16","46752":"а) ДА　б) ДА　в) 2295","46753":"а) НЕТ　б) НЕТ　в) 27","46754":"в) 79","46757":"а) ДА　б) НЕТ　в) 23/20","46758":"а) НЕТ　б) ДА","46759":"а) 42　б) Положительных больше.　в) 24","46760":"а) ДА　б) НЕТ　в) 10","46761":"а) НЕТ　б) 21　в) 97","46762":"а) НЕТ　б) НЕТ　в) 3","46763":"б) 180","47426":"а) ДА　б) НЕТ　в) 97","51636":"а) НЕТ　б) 2, 3, 4, 5, 6, 7.　в) 12","56126":"а) ДА　б) НЕТ　в) 9","56127":"а) ДА　б) НЕТ　в) 13","56128":"а) ДА　б) НЕТ　в) 2","58738":"а) ДА　б) НЕТ　в) 111","63290":"а) ДА　б) НЕТ　в) 25","63293":"а) ДА　б) НЕТ　в) 403","64209":"а) НЕТ　б) 388　в) 187","65025":"а) ДА　б) НЕТ　в) N кратно 24.","65026":"а) ДА　б) НЕТ　в) 25","65028":"а) 4;5　б) НЕТ　в) 10","73698":"в) 720 и 840.","83776":"а) ДА　б) НЕТ　в) 10035","88570":"а) ДА　б) НЕТ　в) 31","90076":"а) ДА　б) НЕТ　в) 4","90080":"а) ДА　б) НЕТ　в) 50","90090":"а) ДА　б) НЕТ　в) 3","90095":"а) ДА　б) ДА　в) 3","91284":"а) Например, десять чисел 19 и числа 39, 35.　б) НЕТ　в) 1254","91286":"а) Например, 66 чисел 29, 11 чисел 39 и одно 33.　б) НЕТ　в) 11286","91288":"а) ДА　б) НЕТ　в) 40/3","91754":"а) 36　б) ДА　в) 82","91755":"а) ДА　б) ДА　в) √2","105261":"а) ДА　б) НЕТ　в) 303","106603":"а) ДА　б) НЕТ　в) 198","114803":"а) 29　б) 580　в) 444","114804":"в) 372","114807":"а) ДА　б) 12　в) (5; 3), (6; 2), (7; 1), (8; 6), (9; 5).","114809":"а) ДА　б) 3　в) 6","114814":"а) ДА　б) НЕТ　в) 8","114819":"а) ДА　б) ДА　в) 5","114823":"а) ДА　б) НЕТ　в) 32","114826":"а) ДА　б) 18　в) 60","114827":"а) ДА　б) НЕТ　в) 67;89;100;111;122;133","114831":"а) ДА　б) 1512　в) 5889","114836":"в) 20;21;22;23;24","114839":"б) НЕТ　в) 176","120330":"а) НЕТ　б) ДА　в) 70","125163":"а) ДА　б) 11　в) 28","125976":"а) ДА　б) НЕТ　в) 139","125979":"а) НЕТ　б) НЕТ　в) 13","125982":"а) НЕТ　б) НЕТ　в) 13","125987":"а) Например, 2893506.　б) НЕТ　в) 12341234506789","126263":"а) НЕТ　б) НЕТ　в) 6","126272":"а) ДА　б) НЕТ　в) 17","127722":"а) Например, первая группа — одно число 5, вторая — остальные 29 чисел: A = 5, B = 115/29, (A+B)/2 ≈ 4,48 > 4.　б) Если группы по 15 чисел с суммами S₁ и S₂, то (A+B)/2 = (S₁/15 + S₂/15)/2 = (S₁+S₂)/30 — среднее всех.　в) 130/29","127782":"а) ДА　б) НЕТ　в) 7744","130185":"а) ДА　б) НЕТ　в) 30/11","130188":"а) ДА　б) НЕТ　в) 26,5","159623":"а) НЕТ　б) НЕТ　в) 5/7","159624":"а) ДА　б) НЕТ　в) 910","159632":"а) НЕТ　б) НЕТ　в) 266","159633":"а) ДА　б) НЕТ　в) 51","159639":"а) ДА　б) НЕТ　в) 283/190","159663":"а) ДА　б) НЕТ　в) ДА","159664":"а) ДА　б) НЕТ　в) 80","159671":"а) ДА　б) НЕТ　в) 87457","159692":"а) ДА　б) НЕТ　в) 9","159703":"а) ДА　б) НЕТ　в) 232/21","159718":"а) ДА　б) НЕТ　в) 14　г) 9554","159775":"а) НЕТ　б) 607　в) 1066","159788":"а) ДА","159820":"а) ДА　б) НЕТ　в) 6","159854":"а) Например: 1, 12, 11, 10, 9, 8, 2, 3, 4, 5, 6, 7 (по кругу). Разности: 11+1+1+1+1+6+1+1+1+1+1+6 = 32.　б) НЕТ　в) 72","159856":"а) 15　б) НЕТ　в) 80","159865":"а) ДА　б) НЕТ　в) 1430","159899":"в) 880","159983":"а) ДА　б) ДА　в) -3329","159994":"а) 4　б) 102　в) 96","160015":"б) 89　в) 19","160539":"а) ДА　б) 36　в) 58","169030":"а) ДА　б) НЕТ　в) 12","175399":"а) ДА　б) НЕТ　в) 59","175401":"а) ДА　б) НЕТ　в) 231","185802":"а) ДА　б) НЕТ　в) 977","185932":"а) НЕТ　б) НЕТ　в) 8","185985":"б) НЕТ","185987":"а) ДА　б) НЕТ　в) 75","186103":"а) НЕТ　б) НЕТ　в) 44","190118":"а) НЕТ　б) НЕТ　в) 669","190120":"в) 857","190335":"а) ДА　б) НЕТ　в) 672","190337":"а) ДА　б) ДА　в) 90","190339":"а) Например, 192 и 192: сумма 384, после стирания 12 + 12 = 24, 384 = 16·24.　б) НЕТ　в) 4","190342":"в) 91","190455":"в) 303"}};
async function worksheet(){
  const isSecondPart=num>=20;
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
    +'</select></label><label>Заголовок<input id="worksheet-title" value="'+h('ОГЭ · № '+(app().number||num)+' · '+app().name)+'"></label>'
    +'<label>Карточек на А4 (до)<select id="worksheet-count">'+[1,2,3,4,5,6,8,12].map(n=>'<option>'+n+'</option>').join('')+'</select></label>'
    +'<label>Масштаб печати <output id="worksheet-scale-label"></output><input id="worksheet-scale" type="range" min="25" max="200" step="1" value="100"></label>'
    +'<label>Размер чертежа <output id="worksheet-figureScale-label"></output><input id="worksheet-figureScale" type="range" min="25" max="300" step="5" value="100"></label>'
    +'<label>Столбцы<select id="worksheet-cols"><option value="auto">Авто</option><option>1</option><option>2</option><option>3</option></select></label>'
    +'<label>Поле для решения<select id="worksheet-space"><option value="all">Для всех задач</option><option value="long">Для развёрнутых решений</option><option value="none">Без поля</option></select></label>'
    +(isSecondPart?'<label>Распределение полей<select id="worksheet-allocation"><option value="weighted">Весь лист · по числу шагов</option><option value="equal">Весь лист · поровну</option><option value="split">Весь лист · своя пропорция для двух задач</option><option value="fixed">По коэффициенту</option></select></label><label>Доля первого поля <output id="worksheet-share-label"></output><input type="range" id="worksheet-share" min="10" max="90" value="50"></label>':'')
    +'<label>Разлиновка<select id="worksheet-ruling"><option value="grid">Клетка 5 мм</option><option value="blank">Чистое поле</option></select></label>'
    +'<label>Размер поля <output id="worksheet-factor-label"></output><input type="range" id="worksheet-factor" min="0.5" max="2" step="0.1" value="1"></label>'
    +([1,3,14,17].includes(num)?'<label>Чертёж<select id="worksheet-stage"><option value="start">Исходный</option><option value="end">Конечный</option></select></label>':'')
    +(teacher()?'<label class="inline"><input type="checkbox" id="worksheet-key"> Печатать ключ на отдельной странице</label>':'')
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
  let startFigures={};
  if(false){
    const bytes=Uint8Array.from(atob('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'),c=>c.charCodeAt(0));
    startFigures=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  }
  let endFigures={};
  if(false){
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
    const perPage=Number(prefs.count),pageSize=num===21?Math.min(chosen.length,perPage):perPage;
    const cols=prefs.cols==='auto'?(pageSize===12?3:pageSize>=4?2:1):Number(prefs.cols);
    // An inline drawing prints even when the browser omits page backgrounds.
    const gridLines=Array.from({length:220},(_,i)=>'M'+(i+1)*5+' 0v1100M0 '+(i+1)*5+'h1100').join('');
    const grid='<svg aria-hidden="true" width="100%" height="100%" style="position:absolute;inset:0;overflow:hidden"><svg width="1100mm" height="1100mm" viewBox="0 0 1100 1100"><path d="'+gridLines+'" fill="none" stroke="#a9b5c3" stroke-width=".15"/></svg></svg>';
    const ruling=prefs.ruling==='blank'?'':grid;
    const pages=[];
    for(let start=0;start<chosen.length;start+=perPage){
      const cards=chosen.slice(start,start+perPage).map(task=>{
        const lines=Math.max(2,(Number(task.steps)||0)+1);
        const area=space==='all'||space==='long'&&(num>=13||num===10||[9,12].includes(num)&&lines>=4);
        const solution=task.edit?.solution||task.solution||'';
        const final=prefs.stage==='end'&&(endFigures[task.id+'|'+task.variant]||String(solution).match(/<svg\b[\s\S]*?<\/svg>/gi)?.at(-1));
        return '<section class="worksheet-task"><strong>№ '+h(taskNumber(task))+'</strong>'
          +taskContent(num===17&&prefs.stage!=='end'&&startFigures[task.id]?{...task,figure:startFigures[task.id]}:final?{...task,figure:final}:task,figures)
          +(num===21?(area?wordWorksheet(task,grid,prefs.allocation,Number(prefs.factor)):''):area?'<div class="worksheet-grid" '+(isSecondPart&&prefs.allocation!=='fixed'?'data-weight="'+lines+'" ':'')+'style="position:relative;background:none;height:'+(isSecondPart&&prefs.allocation!=='fixed'?5:lines*5*Number(prefs.factor))+'mm">'+ruling+'</div>':'')+'</section>';
      });
      pages.push('<div class="worksheet-paper'+(num===21&&pageSize>=5?' word-worksheet-compact':'')+'">'+($('#worksheet-name').checked?'<div class="worksheet-name">Фамилия, имя ____________________________　 Дата ____________</div>':'')
        +(title?'<h2>'+h(title)+'</h2>':'')+'<div class="worksheet-cards" style="grid-template-columns:repeat('+cols+',minmax(0,1fr));--figure-height:'+(perPage>=8?26:perPage>=4?42:70)+'mm">'+cards.join('')+'</div></div>');
    }
    if(teacher()&&$('#worksheet-key')?.checked){
      const rows=chosen.map(task=>{
        const catalogTask=tasks.find(t=>t.id===task.id&&t.variant===task.variant);
        const answer=task.answer??catalogTask?.answer??(task.reviewMode&&task.variant==='original'?worksheetReviewAnswers[num]?.[task.id]:null);
        const value=answer==null||answer===''?'Ответ не указан':String(answer);
        return '<p style="break-inside:avoid;margin:2mm 0"><strong>№ '+h(taskNumber(task))+'</strong>　'+h(value).replace(/\r?\n/g,'<br>')+'</p>';
      });
      pages.push('<section class="worksheet-paper worksheet-answer-key" style="height:auto;min-height:270mm;break-before:page;break-inside:auto"><h2>Ключ'+(title?' · '+h(title):'')+'</h2>'+rows.join('')+'</section>');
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
    const answerKey=container.querySelector('.worksheet-answer-key');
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
      const fields=[...grid.querySelectorAll('.worksheet-grid[data-weight], .word-writing[data-weight]')];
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
    if(answerKey)container.append(answerKey);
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
    frame.src='../teacher-board-sibir.html?task='+encodeURIComponent(key)+'&v='+encodeURIComponent(nativeAssetRevision);
    return;
  }
  const editable=Boolean(current&&(!teacher()||lesson)&&!exerciseItem()?.done&&!current.reviewMode);
  const controls=(num!==14&&(teacher()||record.permissions?.autoCalc!==false)?'<form id="calc-form"><label>Калькулятор<input name="expression" maxlength="120"></label><output id="calc-result"></output><button class="primary">Вычислить</button></form>':'')
    + (current?.reviewMode?reviewControl():current?.hasSolution?solutionButton('Разбор','board-review'):action('Разбор','board-review'))+reportShortcut();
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
     +action('Выбрать','select-profile',p.id)+action('Изменить','profile-by-id',p.id)+(api.local?action('Сбросить прогресс','reset-progress',p.id):'')+'</div>').join('')+'</div><div class="actions">'+action('Добавить ученика','new-profile','','primary')+(api.local?action('Перенести старый прогресс','import-legacy'):'')+'</div>');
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
  tab=teacher()||informaticsView?'cards':record?.works.some(outstanding)?'works':'native';
  if(tab==='native')await firstPractice();
  else if(tab==='works')await showAssignments(false);
  bankMode=false;trainerFilter={kind:'',source:''};
  route();
}
async function handle(name,value) {
  if(num===11&&name==='graph11-test'){showGraph11Theory(true,value);return;}
  if(num===11&&name==='graph11-memo'){
    dialog('Памятка к задаче',window.OgeGraph11.memo(current?.graph11?.mode,current?.graph11?.detail),'graph11-dialog');
    return;
  }
  if(num===11&&name==='graph11-analog'&&!workId&&(teacher()||info.withTeacher)){
    if(current?.graph11?.family){
      dialog('Новый аналог','<div id="graph11-analogue"></div>','graph11-dialog');
      window.OgeGraph11.analogue($('#graph11-analogue'),current,typeset);
    }
    return;
  }
  if(num===11&&name==='solution'&&current?.hasSolution){
    const task=current, form=$('#answer-form');
    if(form)graph11Draft=window.OgeGraph11.submit(task,new FormData(form)).values;
    const target=workId?{workId,itemId}:{taskId:task.id,variant:task.variant};
    const result=teacher()&&!lesson?{help:task.edit?.solution}:await change('solution',target);
    if(result.help){
      render();
      dialog('Решение','<div id="graph11-solution"></div>','graph11-dialog');
      window.OgeGraph11.solution($('#graph11-solution'),{...task,figure:drawingMarkup(task.figure||'')},result.help,typeset);
    }
    return;
  }
  if(name==='probability-scene'&&num===10&&current?.probability){
    const scene=Array.isArray(current.probability)?current.probability[0]:current.probability;
    dialog(window.OgeProbability.labels[scene.kind],'<div id="probability-scene" class="probability-scene"></div>','reading-dialog');
    window.OgeProbability.mount($('#probability-scene'),current.probability);
    return;
  }
  if(name==='math-memo'&&(num===8||num===9)){
    const memo=num===8?window.OgePowersMemo:window.OgeEquationMemo;
    dialog(value?'Формулы для этой задачи':'Памятка · '+app().name,memo.render(value),'reading-dialog');
    return;
  }
  if(name==='story-tip'){
    const steps=storyHintSteps();
    if(!storyHintCount&&!exerciseItem()?.done){
      const result=await change('assistance',workId?{workId,itemId}:{taskId:current.id,variant:current.variant});
      if(result.storyPenalty){const full=$('.story-footer [data-action="solution"]');if(full)full.textContent='Разбор';}
    }
    if(storyHintCount>=steps.length)storyHintsOpen=!storyHintsOpen;
    else{storyHintCount++;storyHintsOpen=true;}
    updateStoryHints();return;
  }
  if(name==='source-record'){sourceRecord=true;render();return;}
  if(name==='story-start'){const t=tasks.find(t=>t.id===value);if(t){if(teacher())lesson=true;await openPractice(t);introFor=t.id;render();}return;}
  if(name==='story-next'||name==='story-prev'){
    const delta=name==='story-next'?1:-1;
    if(introFor===current.id){
      if(delta<0){await handle(workId?'works':'cards');return;}
      introFor='';
      render();return;
    }
    const cards=storyCards(),at=cards.findIndex(t=>t.id===current.id);
    const first=workId?work()?.items[0]?.id===itemId:at===0;
    if(delta<0&&first&&current.id.endsWith('-1')){clearGrid();feedback='';introFor=current.id;render();return;}
    if(workId){const items=work().items,idx=items.findIndex(i=>i.id===itemId);if(items[idx+delta])await selectItem(items[idx+delta].id);else{tab='works';resetExercise();}}
    else if(cards[at+delta]){await openPractice(cards[at+delta]);introFor='';}
    else{tab='cards';resetExercise();}render();return;
  }
  if(name==='oge-original'||name==='oge-scenes'){openOriginal(name==='oge-scenes');return;}
  if(name==='oge-theory'||name==='oge-test'){openTheory(name==='oge-test');return;}
  if(name==='oge-speech'){if([1,6,7].includes(num))return;const synth=window.speechSynthesis;const v=synth?.getVoices().find(v=>/pavel|павел/i.test(v.name));if(!v){flash('Голос Павел недоступен.');return;}const line=new SpeechSynthesisUtterance(window.OgeLessons[num][0]);line.voice=v;line.lang='ru-RU';synth.cancel();synth.speak(line);return;}
  if(name==='native-theory'&&window.OgeLessons[num]){openTheory(false);return;}if(name==='native-section-test'&&window.OgeLessons[num]){openTheory(true);return;}if(name==='oge-grade'){for(const field of $('#dialog').querySelectorAll('fieldset')){const choice=field.querySelector(':checked');field.querySelector('p').textContent=choice?(choice.value==='0'?'Верно.':'Попробуйте ещё раз.'):'Выберите ответ.';}return;}
  if(name==='word-preview'&&teacher()&&num===21){
    const task=tasks.find(t=>t.cardId===value);
    if(task?.edit?.solution)showWordSolution(task.edit.solution,false,task);
    return;
  }
  if(name==='oge-read'&&[10,11].includes(num))return handle('solution',value);
  if(name==='oge-read'&&num===21){showWordSolution(current.edit?.solution||current.solution,false);return;}
  if(name==='oge-read'){dialog('Разбор',current.edit?.solution||current.solution||'');return;}

  if(name==='informatics-trainer'&&informaticsView&&teacher()&&api.local){openInformaticsFrame('trainer');return;}
  if(informaticsView&&['informatics-lesson','informatics-test','informatics-memo'].includes(name)){
    openInformaticsFrame(name.slice('informatics-'.length),current?.id);return;
  }
  if(informaticsView&&name==='informatics-tools'&&current&&[102,103,104].includes(num)){
    openInformaticsFrame('tools',current.id);return;
  }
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
    if(!teacher()||lesson||num===1){
      if(num===1&&teacher())lesson=true;await openPractice(selected);route({keep:true});render();return;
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
  else if(name==='plan-scenes'){
    dialog('Все факты №17','<iframe title="Все сцены планиметрии" style="border:0;width:100%;height:84dvh" src="native/17.html?ephemeral=1#all-scenes"></iframe>','worksheet-dialog');Object.assign($('#dialog').style,{width:'100vw',maxWidth:'100vw',height:'96dvh',maxHeight:'96dvh'});$('#dialog').addEventListener('close',()=>{for(const key of ['width','maxWidth','height','maxHeight'])$('#dialog').style[key]='';},{once:true});return;
  }
  else if(name==='worksheet'){if(!teacher())return;await worksheet();return;}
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
    if(current?.hasSolution){
      const result=await change('solution',workId?{workId,itemId}:{taskId:current.id,variant:current.variant});
      const button=$('#dialog [data-action="board-review"]');
      if(button&&!homeworkSolutionAddsTask())button.textContent='Разбор';
      if(num===10&&!current.json&&$('#native-frame')){postNative('cabinet-tool',{id:'share-solution'});return;}
      if(num===21&&result.help)showWordSolution(result.help,result.storyPenalty);
      else showBoardHelp(result.help||'');return;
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
  else if(name==='reset-progress'&&teacher()&&api.local){
    const pupil=profiles.find(profile=>profile.id===value);
    if(!pupil)return;
    const sections=apps.filter(section=>section.file);
    dialog('Сброс прогресса · '+pupil.name,'<form id="reset-progress-form" data-id="'+h(pupil.id)+'"><label>Где сбросить<select name="scope" required>'
      +(!num?'<option value="">Выберите раздел</option>':'')
      +sections.map(section=>'<option value="'+section.num+'" '+(section.num===num?'selected':'')+'>№ '+section.num+' · '+h(section.name)+'</option>').join('')
      +'<option value="all">Все разделы ОГЭ</option></select></label>'
      +'<p>Будут удалены попытки, результаты и отработки в выбранных разделах. Назначенные ДЗ снова можно будет решить. Действие необратимо.</p>'
      +'<div class="actions"><button type="submit" class="danger">Подтвердить сброс</button>'+action('Отмена','profiles')+'</div></form>');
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
  else if(name==='free-practice'){await initialize(await api.practice());}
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
  else if((name==='informatics-voice'||name==='informatics-steps'&&num===106||name==='informatics-enumeration'&&num===104)&&informaticsView&&current?.hasSolution){
    if(!teacher()||lesson){await change('solution',workId?{workId,itemId}:{taskId:current.id,variant:current.variant});render();}
    openInformaticsFrame(name==='informatics-enumeration'?'enumeration':name==='informatics-steps'?'steps':'solution',current.id);return;
  }
  else if(name==='hint'||name==='solution'){
    if(help&&helpWasSolution===(name==='solution')&&(!informaticsView||name==='solution'||exerciseItem()?.hints>=current.steps)){help='';render();return;}
    const target=workId?{workId,itemId}:{taskId:current.id,variant:current.variant};
    const result=num===10&&name==='solution'&&teacher()&&!lesson?{help:current.edit?.solution}:await change(name,target);
    if(num===10&&name==='solution'&&result.help){
      help=result.help;helpWasSolution=true;render();
      $('.probability-solution')?.scrollIntoView({block:'nearest'});
      return;
    }
    if(num===21&&result.help){showWordSolution(result.help,result.storyPenalty);return;}
    if(num===1&&result.help&&window.OgeRecipes[current.id]){
      showStoryHelp('Разбор',result.help,result.storyPenalty,window.OgeStorySolutions[current.id]);return;
    }
    help=result.help||'';helpWasSolution=name==='solution';
  }
  render();
}
async function submit(form) {
  const data=new FormData(form);
  if(form.id==='pupil-login') await initialize(await api.pupil(data.get('login'),data.has('shared')));
  else if(form.id==='email-form'){await api.sendEmail(data.get('email'));$('#dialog').close();flash('Ссылка отправлена. Проверьте почту.');}
  else if(form.id==='confirm-email') await initialize(await api.finishEmail(data.get('email')));
  else if(form.id==='reset-progress-form'&&teacher()&&api.local){
    const pupil=profiles.find(profile=>profile.id===form.dataset.id);
    if(!pupil)return;
    const scope=data.get('scope');
    if(!scope)return;
    await api.call('reset-progress',{studentId:pupil.id,scope:scope==='all'?scope:Number(scope)});
    $('#dialog').close();
    if(pupil.id===studentId)await selectProfile(studentId);
    flash('Прогресс сброшен · '+pupil.name);
  }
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
    if(!teacher()&&record.permissions?.autoCalc===false&&!(num===10&&Array.isArray(current?.probability))&&typeof current?.answer!=='string'&&/[*/^]/.test(String(data.get('answer')))&&!/^[-−]?\d+\/\d+$/.test(String(data.get('answer')).trim())){flash('Введите ответ числом.');return;}
    const cells=data.getAll('cell');
    const graphAnswer=num===11?window.OgeGraph11.submit(current,data):null;
    if(graphAnswer){graph11Draft=graphAnswer.values;if(!graphAnswer.value){flash('Заполните таблицу ответа.');return;}}
    const result=await change('answer',{...(workId?{workId,itemId}:{taskId:current.id,variant:current.variant}),answer:graphAnswer?graphAnswer.value:cells.length?cells.join(''):data.get('answer'),...(cells.length?{storyCells:cells}:{})});
    if(cells.length){gridValues=cells;gridChecked=result.correct;}
    feedback=result.correct?'Верно. Задача решена.':'Ответ пока неверный. Попробуйте ещё раз.';
    if(onBoard)flash(feedback);
    if(num===1&&window.OgeRecipes[current.id]){render();return;}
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
  const storyExit=document.querySelector('.story-board .story-tools [data-action="cards"], .story-board .story-tools [data-action="works"]');
  if(storyExit){event.preventDefault();storyExit.click();return;}
  if(help){help='';render();}
  else if(focusView&&num===17&&$('#native-frame')?.contentDocument?.querySelector('#quadBoard[open]')){
    event.preventDefault();postNative('cabinet-board-exit');
  }
  else if(focusView&&num===14&&$('#native-frame')){focusView=false;updateNativeBar();renderNativeSidebar();}
  else if(focusView){focusView=false;render();}
});
window.addEventListener('storage',event=>{if(event.key===api.localKey) syncAssignments();});
window.addEventListener('focus',()=>{if(!api.local&&!api.pages) syncAssignments();});
window.addEventListener('message',event=>{
  const frame=$('#informatics-frame');
  if(!frame||event.origin!==location.origin||event.source!==frame.contentWindow)return;
  if(event.data?.type==='oge-informatics-close'){$('#dialog').close();return;}
  const sender=frame.contentWindow,mode=frame.dataset.view,taskId=frame.dataset.task;
  const graphExercise=informaticsView&&num===104&&mode==='tools'&&current?.id===taskId;
  if(graphExercise&&event.data?.type==='oge-informatics-notes'){
    const {positions,strokes}=event.data;
    if(Array.isArray(strokes)&&JSON.stringify({positions,strokes}).length<=100000)graphNotes.set(graphNoteKey(),{positions,strokes});
    return;
  }
  if(graphExercise&&event.data?.type==='oge-informatics-answer'){
    const answer=event.data.answer,form=$('#answer-form');
    if(typeof answer!=='string'||answer.length>120||!form)return;
    const input=form.elements.namedItem('answer');input.value=answer;
    if(!form.reportValidity())return;
    run(async()=>{
      if(!form.isConnected||$('#informatics-frame')!==frame)return;
      await submit(form);
      if(exerciseItem()?.done)$('#dialog').close();
      else if(frame.isConnected)sender.postMessage({type:'oge-informatics-feedback',feedback},location.origin);
    });
    return;
  }
  if(event.data?.type!=='oge-informatics-ready')return;
  sender.postMessage({type:'oge-informatics-context',mode,taskId,allowAnalog:teacher()&&api.local,
    canAnswer:graphExercise&&Boolean($('#answer-form')),notes:graphExercise?graphNotes.get(graphNoteKey()):undefined,nativeTask:taskId&&taskId===current?.id?current.nativeTask:undefined},location.origin);
});
window.addEventListener('popstate',()=>run(restoreRoute));
api.start().then(initialize).catch(error=>shell('<div class="panel empty"><h1>Кабинет не открылся</h1><p>'+h(error.message)+'</p></div>'));
})();
