(() => {
'use strict';
const api=window.PlatformAPI;
const {status,count,week,dateInput,fmtDate,evaluate}=window.PlatformCalendar;
const apps=window.PlatformRegistry;
const $=selector=>document.querySelector(selector);
const h=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const fromHash=()=>new URLSearchParams(location.hash.slice(1));
let identity=null, profiles=[], info=null, studentId='', record=null, summary={}, tasks=[];
let num=0, tab='cards', workId='', itemId='', practiceId='', current=null, help='', feedback='', helpWasSolution=false;
let filter={query:'',topic:'',kind:'',scope:'',limit:32};
let working=false;
let stopWatching=()=>{};
let nativeExpanded=false, nativeFrame=null, nativeSession=null, bankArchive=[], bankMode=false;
let trainerFilter={kind:'',source:''}, trainerTask='', nativeTools=[];
const assignmentDrafts=new Map();
const teacher=()=>identity?.role==='teacher';
const app=()=>apps.find(entry=>entry.num===num);
const work=()=>record?.works.find(entry=>entry.id===workId);
const weekly=()=>record?.works.find(entry=>entry.week===week().id && entry.state!=='archived');
const outstanding=w=>w.state==='assigned' && w.visible;
const assignedHomework=w=>w.kind==='homework' && outstanding(w);
const matchesCard=(item,card)=>item.taskId===card.id&&item.variant===card.variant&&!item.penaltyOf;
const favoriteKey=t=>t.variant==='original'?t.id:t.id+'|'+t.variant;
const openable=w=>status(w)!=='Предстоящее ДЗ';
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
function resetExercise() {workId='';itemId='';practiceId='';current=null;feedback='';help='';helpWasSolution=false;nativeExpanded=false;trainerTask='';nativeTools=[];}
const dataFor=extra=>({num,studentId,...extra});
const get=(name,extra)=>api.call(name,dataFor(extra));
async function change(name,extra) {
  const result=await get(name,extra);
  if(result.record) record=result.record;
  return result;
}
async function loadOverview() {
  if(!studentId){info=null;summary={};return;}
  const result=await get('overview');info=result.info;summary=result.summary;
}
async function loadTrainer() {
  if(!studentId||!app()?.file){record=null;tasks=[];return;}
  const [results,catalog]=await Promise.all([get('read'),get('catalog')]);
  info=results.info;record=results.record;tasks=catalog.tasks;bankArchive=catalog.bankArchive||[];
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
  tab='cards';resetExercise();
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
    : '<span class="brand-mark">∑</span><span><b>ЕГЭ-ПРОФИЛЬ (1 часть)</b></span>';
  let nav='';
  if(identity?.role){
    if(num) {
      nav+=action('Все номера','home')+action(teacher()?'Карточки':'Тренировка',teacher()?'cards':'native-full','','quiet'+(['cards','native'].includes(tab)?' selected':''));
      if(teacher())nav+=action('Открыть тренажёр','native-full')+action('Разрешения','permissions');
    }
    if(num && record){
      const size=record.works.filter(outstanding).length;
      nav+=action((teacher()?'Работы':'ДЗ')+(size?' · '+size:''),'works','','primary'
        +(record.works.some(assignedHomework)?' assigned':'')+(tab==='works'||workId?' current':''));
    }
    if(teacher()) nav+=action('Ученики','profiles')+(api.local?action('Сохранить ДЗ'+(assignmentDrafts.size?' · '+assignmentDrafts.size:''),'save-pages','','primary'):'');
    nav+='<span class="identity">'+h(teacher()?'Учитель':info?.name||'Ученик')+'</span>'+action('Выйти','exit','','quiet');
  } else if(api.local) nav='<span class="tag slate">Локальная версия</span>';
  $('#head').innerHTML='<div class="top"><div class="brand">'+title+'</div><nav aria-label="Основная навигация">'+nav+'</nav></div>';
}
function render() {
  renderHeader();
  if(!identity?.role){renderLogin();return;}
  if(!num){renderHome();return;}
  if(!record){shell(title('Выберите ученика','Откройте список учеников, чтобы назначить ДЗ.')+action('Ученики','profiles','','primary'));return;}
  if(tab==='works') renderWorks();
  else if(tab==='native' || (!teacher() && tab==='exercise'&&!current?.json)) renderNative();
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
    shell('<div class="login-layout"><section class="login-intro"><h1>ЕГЭ-ПРОФИЛЬ (1 часть)</h1><p>Войдите, чтобы увидеть свои домашние задания.</p></section>'
      +'<section class="panel login"><h2>Вход ученика</h2><form id="pupil-login"><label>Код для входа<input name="login" required autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="64" placeholder="Код, который выдал учитель"></label>'
      +'<button class="primary">Войти</button></form></section></div>');
    return;
  }
  shell('<div class="login-layout"><section class="login-intro"><h1>ЕГЭ-ПРОФИЛЬ (1 часть)</h1><p>Откройте нужный номер задания. В каждом тренажёре — свои домашние работы и прогресс.</p></section>'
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
    +'<section class="number-grid" aria-label="Номера заданий ЕГЭ">'+apps.map(entry=>{
      const s=summary[entry.num];
      const label=s?.current || (s?.complete?'Решено':'');
      const assigned=Boolean(s?.homeworkCount || label==='Текущее ДЗ' || label==='Предстоящее ДЗ' || label==='Долг');
      return '<article class="number-card '+(!entry.file?'disabled':assigned?'has-assignment':'')+'">'
        + (entry.file?'<a href="#n='+entry.num+'" data-action="trainer" data-value="'+entry.num+'">':'<div aria-disabled="true">')
        +'<span class="number-mark">'+String(entry.num).padStart(2,'0')+'</span><h2>'+h(entry.name)+'</h2>'
        +'<span class="number-foot">'+(!entry.file?'Тренажёра пока нет':label?tag(label)+(s.count?' <span>Работ: '+s.count+'</span>':''):entry.count+' задач')+'</span>'
        +(entry.file?'</a>':'</div>')+'</article>';
    }).join('')+'</section>');
}
function filterTasks() {
  const q=filter.query.toLocaleLowerCase('ru').trim();
  return tasks.filter(t=>(!q || [t.number,t.title,t.topic,t.source,t.question.replace(/<[^>]*>/g,' ')].join(' ').toLocaleLowerCase('ru').includes(q))
    && (!filter.topic||t.topic===filter.topic) && (!filter.kind||t.kind===filter.kind)
    && (!filter.scope || (filter.scope==='favorites'?record.favorites[favoriteKey(t)]:selectedForHomework(t))));
}
function renderCards() {
  const pending=record.works.filter(outstanding).sort((a,b)=>Number(openable(b))-Number(openable(a)));
  shell((teacher()?pupilSelect():'')+
    (pending.length && !teacher()?'<section class="panel callout'+(assignedHomework(pending[0])?' has-assignment':'')+'"><div><strong>Есть задания</strong><p>'+h(pending[0].title)+' · '+count(pending[0])+' из '+pending[0].items.length+' решено</p></div>'
      +(openable(pending[0])?action(count(pending[0])?'Продолжить ДЗ':'Выполнить ДЗ','open-work',pending[0].id,'primary'+(assignedHomework(pending[0])?' assigned':'')):tag(status(pending[0])))+'</section>':'')
    +'<section class="page-title cards-heading"><h1>'+(teacher()?'Выбор задач для ДЗ':'Тренировка')+'</h1>'
    +(teacher()?'<p>'+h(info.name)+' · '+h(week().label)+'</p>':'')+'</section>'
    +'<section class="panel toolbar"><div class="filters"><label>Поиск<input id="card-query" type="search" value="'+h(filter.query)+'" placeholder="Номер, тема или условие"></label>'
    +'<label>Тема<select id="card-topic"><option value="">Все темы</option>'+[...new Set(tasks.map(t=>t.topic))].map(topic=>'<option '+(topic===filter.topic?'selected':'')+'>'+h(topic)+'</option>').join('')+'</select></label>'
    +'<label>Вариант<select id="card-kind"><option value="">Все</option><option value="p" '+(filter.kind==='p'?'selected':'')+'>Прототипы</option><option value="a" '+(filter.kind==='a'?'selected':'')+'>Аналоги</option></select></label>'
    +'<label>Показать<select id="card-scope"><option value="">Все задачи</option>'+(teacher()?'<option value="weekly" '+(filter.scope==='weekly'?'selected':'')+'>В недельном ДЗ</option>':'')
    +'<option value="favorites" '+(filter.scope==='favorites'?'selected':'')+'>Избранное</option></select></label></div>'
    +(teacher()?'<div class="actions toolbar-actions">'+tag('ДЗ · '+tasks.filter(t=>selectedForHomework(t)&&!inWeekly(t)?.done).length)+action('Отметить отфильтрованные','mark-many')+action('Снять у отфильтрованных','remove-many')
      +action(bankMode?'Закрыть банк задач':'Банк задач','bank-toggle')
      +(bankMode?action('Добавить из JSON','bank-json')+action('Архив задач · '+bankArchive.length,'bank-archive-list'):'')+'</div>':'')
    +'</section><div id="card-list"></div>');
  renderCardList();
}
function historyRows(t) {
  const exact=i=>i.taskId===t.id&&i.variant===t.variant;
  return [
    ...record.works.flatMap(w=>w.items.filter(exact).map(i=>({...i,title:w.title}))),
    ...Object.values(record.practice).filter(exact),
    ...record.removed.filter(exact),
  ].filter(i=>i.done||i.wrong||i.hints);
}
function card(t) {
  const entry=inWeekly(t);
  const selected=selectedForHomework(t);
  const stats=historyRows(t);
  const fav=Boolean(record.favorites[favoriteKey(t)]);
  const marked=selected&&!entry?.done || record.works.some(work=>work!==weekly()&&assignedHomework(work)&&work.items.some(i=>matchesCard(i,t)&&!i.done));
  const clean=stats.filter(i=>i.done&&!i.wrong&&!i.hints).length;
  const completed=stats.filter(i=>i.done).length;
  const flag=teacher()?action(entry?.done?'Решено':selected?(assignmentDrafts.has(draftKey(t))?'ДЗ · черновик':'ДЗ назначено'):'ДЗ',
    'mark',t.cardId,selected&&!entry?.done?'primary assigned flag-button':'quiet flag-button','aria-pressed="'+selected+'" '+(entry?.done?'disabled':'')):'';
  return '<article class="panel task-card '+(marked?'marked':'')+'"><div class="card-controls">'+flag
    +'<span class="task-code">'+h(t.number)+'</span>'
    +action(fav?'★':'☆','favorite',t.cardId,'icon-button'+(fav?' starred':''),'aria-label="'+(fav?'Убрать из избранного':'В избранное')+'" aria-pressed="'+fav+'"')+'</div>'
    +'<div class="card-title"><strong>'+h(t.title)+'</strong></div>'
    +'<div class="chips">'+(marked&&(!teacher()||!selected||entry?.done)?'<span class="tag assigned">ДЗ назначено</span>':'')+tag(t.kind==='a'?'Аналог':'Прототип')+(t.source?tag(t.source):'')+'</div>'
    +'<div class="condition">'+t.question+'</div>'+(t.figure?'<div class="figure">'+t.figure+'</div>':'')
    +'<div class="card-bottom"><div class="actions">'+(teacher()?'':action('Открыть','practice',t.cardId,'primary'))
    +(teacher()&&t.answer!==null?'<span class="answer-key">Ответ '+h(String(t.answer).replace('.',','))+'</span>':'')+'</div>'
    +(teacher()&&bankMode?'<div class="actions task-stats">'+action('Изменить JSON','bank-json',t.cardId)+action('В архив','bank-confirm','archive|'+t.id)+action('Удалить','bank-confirm','delete|'+t.id)+'</div>':'')
    +(teacher()?'<div class="task-stats"><span class="tag green">С первого раза · '+clean+'</span><span class="tag orange">С ошибками или подсказкой · '+(completed-clean)+'</span></div><details><summary>История · '+completed+' решено</summary><p class="note">Попыток '+stats.length+'</p>'+stats.slice(0,8).map(i=>'<p class="note">'+h(i.title||'Тренировка')+' · '+(i.done?'решено':'начато')+' · ошибок '+i.wrong+(i.hints?' · с подсказкой':'')+'</p>').join('')+'</details>':'')+'</div></article>';
}
function renderCardList() {
  const list=$('#card-list');
  if(!list) return;
  const visible=filterTasks(),shown=visible.slice(0,filter.limit),topics=[...new Set(shown.map(t=>t.topic))];
  list.innerHTML=topics.map(topic=>'<section class="task-section"><h2>'+h(topic)+' <span>'+shown.filter(t=>t.topic===topic).length+'</span></h2><div class="card-grid">'
    +shown.filter(t=>t.topic===topic).map(card).join('')+'</div></section>').join('')
    +(shown.length<visible.length?'<div class="load-more">'+action('Показать ещё · '+(visible.length-shown.length),'more')+'</div>':'')
    +(!shown.length?'<div class="empty">Задачи по этим фильтрам не найдены.</div>':'');
  typeset(list);
}
function workRow(w) {
  const s=status(w),open=teacher()||openable(w);
  const assigned=assignedHomework(w);
  return '<article class="panel work-card'+(assigned?' has-assignment':'')+'"><div class="work-head"><div><div class="chips">'+tag(s)+'</div><h2>'+h(w.title)+'</h2><p>'
    +count(w)+' из '+w.items.length+' решено'+(w.opens&&s==='Предстоящее ДЗ'?' · Откроется '+h(fmtDate(w.opens)):'')+(w.due?' · Срок '+h(fmtDate(w.due)):'')+'</p></div>'
    +'<div class="actions">'+(open?action(teacher()||w.state!=='assigned'?'Посмотреть':count(w)?'Продолжить':'Открыть','open-work',w.id,'primary'+(assigned?' assigned':'')):'')
    +(api.pages&&count(w)?action('Скачать отчёт','download-report',w.id):'')
    +(teacher()&&w.state==='draft'?action('Назначить','approve',w.id):'')
    +(teacher()&&w.state==='assigned'?action('Даты','dates',w.id):'')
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
  const first=w.items.find(i=>!i.done)||w.items[0];
  if(first) await selectItem(first.id);
  if(update) route();
}
async function showAssignments(update){
  const assigned=record.works.filter(outstanding);
  tab='works';
  if(api.pages&&assigned.length===1&&openable(assigned[0]))await enterWork(assigned[0],update);
}
function downloadReport(w){
  if(!w)return;
  const lines=[info.name,app().name,w.title,'Решено '+count(w)+' из '+w.items.length,''];
  w.items.forEach((item,index)=>{
    const task=tasks.find(t=>t.id===item.taskId&&t.variant===item.variant);
    const answer=item.answers.findLast(a=>a.ok)?.answer;
    const result=item.done?'решено':item.wrong||item.hints?'начато':'не решено';
    lines.push((index+1)+'. '+(task?'№ '+task.number+' · '+task.title+' · ':'')+result+
      ' · ошибок: '+item.wrong+' · подсказок: '+item.hints+(answer?' · ответ: '+answer:''));
  });
  const url=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download='Отчёт · № '+num+' · '+info.name.replace(/[\\/:*?"<>|]/g,'')+'.txt';
  link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
async function selectItem(id) {
  itemId=id;feedback=help='';helpWasSolution=false;nativeExpanded=false;
  const w=work();
  if(!w) return;
  const i=w.items.find(x=>x.id===id);
  if(!i) return;
  current=(teacher()?await get('teacher-question',{workId,itemId}):await change('open',{workId,itemId})).question;
}
function exerciseItem() {
  return work()?.items.find(i=>i.id===itemId) || record.practice[practiceId];
}
async function openPractice(t){
  resetExercise();trainerTask=t.cardId;nativeExpanded=true;tab='exercise';practiceId=favoriteKey(t);
  current=(await change('open',{taskId:t.id,variant:t.variant})).question;
}
async function firstPractice(){
  const first=tasks.find(t=>!record.practice[favoriteKey(t)]?.done)||tasks[0];
  if(first)await openPractice(first);else tab='native';
}
function nextPractice(){
  const index=tasks.findIndex(t=>t.cardId===trainerTask);
  return [...tasks.slice(index+1),...tasks.slice(0,Math.max(index,0))].find(t=>!record.practice[favoriteKey(t)]?.done
    &&(!trainerFilter.source||t.source===trainerFilter.source)&&(!trainerFilter.kind||t.kind===trainerFilter.kind));
}
function postNative(type,data={}) {
  const frame=$('#native-frame');
  if(frame?.contentWindow) frame.contentWindow.postMessage({type,...data},location.origin);
}
function sendNative() {
  const frame=$('#native-frame');
  if(!frame || !nativeSession || frame.dataset.token!==nativeSession.token)return;
  const w=work(),i=exerciseItem();
  const managed=Boolean(tab==='exercise'&&current&&!current.legacy&&i);
  const locked=Boolean(managed&&(teacher()||i.done||w&&w.state!=='assigned'));
  const selected=tasks.find(t=>t.cardId===trainerTask);
  postNative('cabinet-open',{
    token:nativeSession.token,role:teacher()?'teacher':'student',name:teacher()?'Учитель':info.name,
    taskId:managed?current.id:selected?.id||'',vars:managed?current.vars:selected?.vars||null,variant:managed?current.variant:selected?.variant,
    preview:!managed&&Boolean(selected?.vars&&selected.variant!=='original'),
    autoCalc:teacher()||record.permissions?.autoCalc!==false,
    title:w?.title||'Тренировка',managed,locked,focus:managed&&!nativeExpanded,
    state:i?{wrong:i.wrong,hints:i.hints,done:i.done,answer:i.answers.findLast(a=>a.ok)?.answer||'',
      bad:i.answers.filter(a=>!a.ok).slice(-10).map(a=>a.answer)}:null,
  });
}
function renderNativeSidebar(){
  const panel=$('#trainer-side');
  if(!panel)return;
  const grouped=[...new Set(tasks.map(t=>t.topic))];
  const sources=[...new Set(tasks.map(t=>t.source).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
  const seen=new Set([...record.works.flatMap(w=>w.items),...Object.values(record.practice),...record.removed]
    .filter(row=>row.done).map(row=>row.taskId+'|'+row.variant));
  const matching=tasks.filter(t=>(!trainerFilter.kind||t.kind===trainerFilter.kind)&&(!trainerFilter.source||t.source===trainerFilter.source));
  const theoryTools=nativeTools.filter(tool=>/теори|памят|сцен|визуал/i.test(tool.label));
  const theory='<details class="trainer-theory"><summary>Теория · карточки и сцены</summary><div class="actions">'
    +(theoryTools.length?theoryTools.map(tool=>action(h(tool.label),'native-tool',tool.id)).join(''):action('Теория тренажёра','native-theory'))+'</div></details>';
  panel.hidden=Boolean(work())&&!nativeExpanded;
  panel.parentNode.classList.toggle('with-sidebar',!panel.hidden);
  if(panel.hidden)return;
  panel.innerHTML='<header class="trainer-side-head"><strong>Решено '+tasks.filter(t=>seen.has(t.id+'|'+t.variant)).length+' из '+tasks.length+'</strong></header>'
    +'<div class="trainer-filters"><label>Вариант<select id="trainer-kind"><option value="">Все</option><option value="p" '+(trainerFilter.kind==='p'?'selected':'')+'>Прототипы</option><option value="a" '+(trainerFilter.kind==='a'?'selected':'')+'>Аналоги</option></select></label>'
    +'<label>Источник<select id="trainer-source"><option value="">Все источники</option>'+sources.map(source=>'<option '+(source===trainerFilter.source?'selected':'')+'>'+h(source)+'</option>').join('')+'</select></label></div>'
    +grouped.map((topic,index)=>{
      const entries=matching.filter(t=>t.topic===topic);
      if(!entries.length)return '';
      return '<section class="trainer-group step-'+index%5+'"><h2>'+h(topic)+'</h2>'+theory+'<div class="step-numbers">'+entries.map(t=>{
        const done=seen.has(t.id+'|'+t.variant), assigned=record.works.some(w=>assignedHomework(w)&&w.items.some(i=>matchesCard(i,t)&&!i.done));
        return action(h(t.number)+(t.kind==='a'?'а':'')+(done?' ✓':''),'trainer-task',t.cardId,'step step-'+index%5+(trainerTask===t.cardId?' active':'')+(assigned?' assigned primary':''),
          'title="'+h(t.title+(assigned?' · ДЗ назначено':''))+'" aria-label="'+h(t.number+' '+t.title+(assigned?' · ДЗ назначено':''))+'"');
      }).join('')+'</div></section>';
    }).join('');
}
function nativeToolbar(){
  return '<details class="native-tools"><summary>Помощники</summary><div id="native-tools-list" class="actions">'
    +action('Теория','native-theory')+action('Инструменты тренажёра','native-original-tools')
    +(teacher()||record.permissions?.autoCalc!==false?action('Калькулятор','calculator'):'')
    +nativeTools.map(tool=>action(h(tool.label),'native-tool',tool.id)).join('')+'</div></details>';
}
function updateNativeBar(){
  const top=$('#native-controls');
  if(!top)return;
  const w=work();
  if(!w){
    top.innerHTML='<div class="strip-head"><div class="actions">'+action('На доску','board')+nativeToolbar()+'</div>'
      +action(teacher()?'К карточкам':'Моё ДЗ',teacher()?'cards':'works')+'</div>';
    return;
  }
  const topics=[...new Set(w.items.map(x=>tasks.find(t=>t.id===x.taskId)?.topic))];
  top.classList.toggle('has-assignment',assignedHomework(w));
  const allDone=w.items.length>0&&count(w)===w.items.length;
  const penalties=w.items.filter(row=>row.penaltyOf);
  const progress=Math.round(count(w)/Math.max(w.items.length,1)*100);
  top.innerHTML=(!teacher()&&allDone?'<p class="work-complete" role="status">'+(penalties.length?'ДЗ завершено. Все основные и штрафные задачи решены.':'Работа завершена. Все задачи решены.')+'</p>':'')
    +'<div class="strip-head"><div><strong>'+h(w.title)+'</strong> <span class="note">'+count(w)+' / '+w.items.length+(w.due?' · Срок '+h(fmtDate(w.due)):'')+'</span> '+tag(status(w))+'</div><div class="actions">'
    +action(nativeExpanded?'Свернуть меню и инструменты':'Показать весь тренажёр','native-toggle')
    +action('На доску','board')+nativeToolbar()
    +(api.pages?action('Скачать отчёт','download-report',w.id):'')
    +(nativeExpanded?action('Вернуться к заданию','native-return'):'')
    +action('К списку работ','works')+'</div></div><nav class="step-numbers" aria-label="Задачи этой работы">'
    +w.items.map((row,index)=>{
      const tone=Math.max(topics.indexOf(tasks.find(t=>t.id===row.taskId)?.topic),0)%5;
      return action(String(index+1)+(row.penaltyOf?' · Ш':'')+(row.done?' <span aria-hidden="true">✓</span>':''),'item',row.id,
        'step step-'+tone+(row.penaltyOf?' penalty':'')+(row.id===itemId?' active':'')+(row.done?' done':''),
        'aria-label="'+(row.penaltyOf?'Штрафная задача ':'Задача ')+(index+1)+(row.done?', решено':'')+'"'+(row.id===itemId?' aria-current="step"':''));
    }).join('')+'</nav>'+(penalties.length?'<p class="note">Ш — штрафная задача для отработки</p>':'')
    +'<div class="work-progress" role="progressbar" aria-label="Выполнено" aria-valuenow="'+progress
    +'"><span style="width:'+progress+'%"></span></div>';
}
function renderNative(){
  const managed=Boolean(tab==='exercise'&&current&&exerciseItem());
  if(managed&&current.legacy){
    shell('<section class="panel exercise"><div id="native-controls"></div><h2>Вариант из первой пробной версии</h2><div class="condition">'
      +current.question+'</div><p class="note">Здесь сохранены условие и результат старого назначения. Для решения в полном тренажёре попросите учителя снять эту метку и назначить задачу заново.</p></section>');
    updateNativeBar();return;
  }
  const key=[num,studentId,teacher()?'t':'s',managed?workId:'',managed?itemId:'',managed?practiceId:'',managed?'task':'full'].join('/');
  const existing=$('#native-frame');
  if(!existing || nativeFrame!==existing || nativeSession?.key!==key){
    const token=crypto.randomUUID();
    nativeSession={token,key,num,studentId,workId:managed?workId:'',itemId:managed?itemId:'',
      practiceId:managed?practiceId:'',managed,busy:false,pending:null};
    shell('<section id="native-controls" class="panel work-strip"></section><div id="native-notice" role="status"></div>'
      +'<div class="trainer-layout"><aside id="trainer-side" class="panel" aria-label="Темы и задачи" hidden></aside>'
      +'<iframe id="native-frame" title="'+h(app().name)+' · исходный тренажёр" data-token="'+token+'" class="native-frame"'
      +' src="native/'+num+'.html?'+(api.pages?'ephemeral=1':'profile='+encodeURIComponent((teacher()?'teacher-':'')+studentId))+'"></iframe></div>');
    nativeFrame=$('#native-frame');
    nativeSession.practiceTask=managed&&!workId?current.id:'';
    nativeSession.practiceVariant=managed&&!workId?current.variant:'';
  }
  const frame=$('#native-frame');
  frame.classList.toggle('expanded',!managed||nativeExpanded);
  if(existing===frame){
    if(managed)postNative('cabinet-lock',{locked:Boolean(exerciseItem()?.done||(work()&&work().state!=='assigned'))});
    postNative('cabinet-permissions',{autoCalc:teacher()||record.permissions?.autoCalc!==false});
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
        num:session.num,studentId:session.studentId,...(session.workId?{workId:session.workId,itemId:session.itemId}
          :{taskId:session.practiceTask,variant:session.practiceVariant}),...progress,
      });
      if(nativeSession!==session||!$('#native-frame'))continue;
      record=result.record;
      updateNativeBar();renderHeader();renderNativeSidebar();
      if(result.correct){
        postNative('cabinet-lock',{locked:true});
        const w=work();
        const index=w?.items.findIndex(i=>i.id===session.itemId);
        const next=w?[...w.items.slice(index+1),...w.items.slice(0,index)].find(i=>!i.done)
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
  const frame=$('#native-frame');
  if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin||!nativeSession)return;
  const msg=event.data;
  if(msg?.type==='native-ready'&&msg.num===num){sendNative();return;}
  if(msg?.token!==nativeSession.token)return;
  if(msg.type==='native-height'&&Number.isFinite(msg.height)&&!frame.classList.contains('expanded')){
    frame.style.height=Math.max(360,Math.min(1500,msg.height))+'px';
  }else if(msg.type==='native-error'){
    $('#native-notice').textContent='Не удалось открыть задачу в тренажёре. '+msg.message;
  }else if(msg.type==='native-progress'&&!teacher()&&nativeSession.managed&&!exerciseItem()?.done){
    nativeSession.pending=msg.progress;void saveNative(nativeSession);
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
  const editable=!teacher()&&!i.done&&(!w||w.state==='assigned');
  const calc=teacher()||record.permissions?.autoCalc!==false;
  const items=w?.items||[];
  const idx=items.findIndex(i=>i.id===itemId);
  const caption=w?.title||'Тренировка';
  const themes=w?[...new Set(items.map(x=>tasks.find(t=>t.id===x.taskId)?.topic))]:[];
  shell('<section class="panel work-strip'+(w&&assignedHomework(w)?' has-assignment':'')+'"><div class="strip-head"><div><strong>'+h(caption)+'</strong> <span class="note">'+(w?count(w)+' / '+items.length+(w.due?' · Срок '+h(fmtDate(w.due)):''):'')+'</span>'
    +(w?' '+tag(status(w)):'')+'</div><div class="actions">'+action('На доску','board')
    +(calc?'<details class="native-tools"><summary>Помощники</summary><div class="actions">'+action('Калькулятор','calculator')+'</div></details>':'')
    +(api.pages&&w?action('Скачать отчёт','download-report',w.id):'')
    +action(w?'К списку работ':'К задачам',w?'works':'cards')+'</div></div>'
    +(w?'<nav class="step-numbers" aria-label="Задачи этой работы">'+items.map((entry,j)=>{
      const topic=tasks.find(t=>t.id===entry.taskId)?.topic;
      const tone=Math.max(themes.indexOf(topic),0)%5;
      return action(String(j+1)+(entry.penaltyOf?' · Ш':'')+(entry.done?' <span aria-hidden="true">✓</span>':''),'item',entry.id,'step step-'+tone+(entry.penaltyOf?' penalty':'')+(j===idx?' active':'')+(entry.done?' done':''),'aria-label="'+(entry.penaltyOf?'Штрафная задача ':'Задача ')+(j+1)+(entry.done?', решено':'')+'"'+(j===idx?' aria-current="step"':''));
    }).join('')+'</nav><div class="work-progress" role="progressbar" aria-label="Выполнено" aria-valuenow="'+Math.round(count(w)/items.length*100)+'"><span style="width:'+Math.round(count(w)/items.length*100)+'%"></span></div>':'')
    +'</section><section class="panel exercise"><div class="exercise-title"><div><span class="number-mark tiny">'+h(current.number)+'</span></div>'
    +'<div class="chips">'+tag(current.topic)+tag(current.kind==='a'?'Аналог':'Прототип')+'</div></div>'
    +'<div class="condition">'+current.question+'</div>'+(current.figure?'<div class="figure">'+current.figure+'</div>':'')
    + (editable?'<form id="answer-form"><label>Ответ<input id="answer" name="answer" placeholder="Число или выражение" autocomplete="off" required maxlength="120"></label><button class="primary" type="submit">Проверить</button>'
      +(current.steps?action('Подсказка','hint'): '')+(current.hasSolution?action('Разбор','solution'):'')+'</form>':'')
    +(i.done?'<div class="actions">'+tag('Решено')+(!teacher()&&current.hasSolution?action('Посмотреть разбор','solution'):'')+'</div>':'')
    +(teacher()?'<div class="actions">'+(current.answer!==null?'<span class="note">Ответ '+h(String(current.answer).replace('.',','))+'</span>':'')
      +(w?.kind==='homework'&&w.state==='assigned'&&!i.done?action('Снять ДЗ','unmark-work',i.id):'')+'</div>':'')
    +'<p class="note">Ошибок: '+i.wrong+(i.hints?' · была подсказка':'')+'</p>'
    +(feedback?'<div id="feedback" role="status" class="feedback '+(i.done?'good':'bad')+'">'+h(feedback)+'</div>':'')
    +(help?'<div class="help"><b>'+(helpWasSolution?'Разбор':'Подсказка')+'</b><div>'+help+'</div></div>':'')
    +'<div class="exercise-footer">'+(w&&idx>0?action('Предыдущая','item',items[idx-1].id):'')
    +(w&&idx<items.length-1?action('Следующая','item',items[idx+1].id,'primary'):'')+'</div></section>');
  if(feedback&&editable) $('#answer')?.focus();
}
function dialog(title,content) {
  const box=$('#dialog');
  box.innerHTML='<header><h2>'+h(title)+'</h2>'+action('×','close','','quiet','aria-label="Закрыть"')+'</header>'+content;
  if(!box.open) box.showModal();
  typeset(box);
}
const boardImages=new Map();
function board(){
  const key=[studentId,num,workId,itemId,trainerTask].join('/');
  dialog('Доска','<canvas id="work-board" width="1000" height="580" aria-label="Поле для записи" tabindex="0"></canvas><div class="actions">'
    +action('Очистить доску','board-clear',key)+(work()?.items.some(i=>i.id!==itemId&&!i.done)?action('Следующая задача','board-next'):'')
    +action('Помощники','board-tools')+action('К задаче','close')+'</div>');
  const canvas=$('#work-board'),ctx=canvas.getContext('2d');
  ctx.lineWidth=3.5;ctx.lineCap='round';ctx.strokeStyle='#1b2941';
  if(boardImages.has(key))ctx.putImageData(boardImages.get(key),0,0);
  const point=event=>{const box=canvas.getBoundingClientRect();return [(event.clientX-box.left)*canvas.width/box.width,(event.clientY-box.top)*canvas.height/box.height];};
  canvas.addEventListener('pointerdown',event=>{
    canvas.setPointerCapture(event.pointerId);ctx.beginPath();ctx.moveTo(...point(event));
  });
  canvas.addEventListener('pointermove',event=>{
    if(canvas.hasPointerCapture(event.pointerId)){ctx.lineTo(...point(event));ctx.stroke();}
  });
  canvas.addEventListener('lostpointercapture',()=>{
    if(boardImages.size>=8)boardImages.delete(boardImages.keys().next().value);
    boardImages.set(key,ctx.getImageData(0,0,canvas.width,canvas.height));
  });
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
    +action('Выбрать','select-profile',p.id)+action('Изменить','profile-by-id',p.id)+'</div>').join('')+'</div>'+action('Добавить ученика','new-profile','','primary'));
}
async function selectProfile(id) {
  if(!profiles.some(p=>p.id===id)) return;
  studentId=id;
  sessionStorage.setItem('ege-part1-selected',id);
  resetExercise();tab='cards';
  if(num) await loadTrainer();else await loadOverview();
  route({keep:true});
}
async function openTrainer(id) {
  const target=apps.find(a=>a.num===Number(id)&&a.file);
  if(!target) return;
  num=target.num;resetExercise();await loadTrainer();
  filter={query:'',topic:'',kind:'',scope:'',limit:32};
  tab=teacher()?'cards':record?.works.some(outstanding)?'works':'native';
  if(tab==='native')await firstPractice();
  else if(tab==='works')await showAssignments(false);
  bankMode=false;trainerFilter={kind:'',source:''};
  route();
}
async function handle(name,value) {
  if(name==='trainer') await openTrainer(value);
  else if(name==='save-pages'&&teacher()&&api.local){
    const result=await api.call('save-pages',{edits:[...assignmentDrafts.values()]});
    assignmentDrafts.clear();
    if(num)await loadTrainer();else await loadOverview();
    render();
    dialog('ДЗ сохранено','<p>Папка <b>github-pages</b> обновлена. Учеников в сборке: '+result.pupils+'.</p>'
      +'<p class="note">Опубликуйте содержимое папки на прежнем адресе GitHub Pages. Новые назначения появятся у учеников после обновления страницы.</p>');
    return;
  }
  else if(name==='pages-code'&&teacher()&&api.local){
    const {code}=await get('pages-code');
    dialog('Код для GitHub · '+info.name,'<label>Код для входа<input id="pages-code" readonly value="'+h(code)+'"></label>'
      +'<div class="actions">'+action('Копировать код','copy-pages-code')+'</div><p class="note">Сообщите этот код только ученику. Код начнёт работать после «Сохранить ДЗ» и публикации.</p>');
    return;
  }
  else if(name==='copy-pages-code'){
    await navigator.clipboard.writeText($('#pages-code').value);flash('Код скопирован.');return;
  }
  else if(name==='download-report'&&api.pages){downloadReport(record.works.find(w=>w.id===value));return;}
  else if(name==='home'){num=0;tab='cards';resetExercise();await loadOverview();route();}
  else if(name==='works'||name==='cards'){tab=name;resetExercise();route({keep:true});await loadTrainer();}
  else if(name==='native-full'){resetExercise();tab='native';if(!teacher())await firstPractice();route({keep:true});}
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
    if(!teacher()){
      await openPractice(selected);route({keep:true});render();return;
    }
    if(selected.json){
      resetExercise();practiceId=selected.id;tab='exercise';
      if(teacher()){current=selected;render();return;}
      current=(await change('open',{taskId:practiceId})).question;
    }else{
      if(workId){resetExercise();tab='native';route({keep:true});render();}
      trainerTask=value;sendNative();renderNativeSidebar();return;
    }
  }
  else if(name==='native-theory'||name==='native-tool'||name==='native-original-tools'){
    if(name==='native-original-tools'&&workId&&!nativeExpanded){
      nativeExpanded=true;renderNative();postNative('cabinet-focus',{focus:false});
    }
    postNative('cabinet-tool',{id:name==='native-theory'?'theory':name==='native-original-tools'?'original':value});return;
  }
  else if(name==='board'){board();return;}
  else if(name==='calculator'&&(teacher()||record.permissions?.autoCalc!==false)){
    dialog('Калькулятор','<form id="calc-form"><label>Числовое выражение<input name="expression" maxlength="120" placeholder="Например, 2(3+4)"></label>'
      +'<output id="calc-result" aria-live="polite"></output><button class="primary">Вычислить</button></form>');return;
  }
  else if(name==='board-clear'){
    const canvas=$('#work-board');canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);boardImages.delete(value);return;
  }
  else if(name==='board-tools'){
    $('#dialog').close();
    const details=$('.native-tools');if(details)details.open=true;else $('#answer-form')?.querySelector('[data-action]')?.focus();return;
  }
  else if(name==='board-next'){
    $('#dialog').close();const next=work()?.items.find(i=>i.id!==itemId&&!i.done);
    if(next)await selectItem(next.id);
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
    await change(name,{taskId:value});await loadTrainer();$('#dialog').close();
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
  else if(name==='favorite'){
    const t=tasks.find(card=>card.cardId===value);
    if(!t)return;
    await change('favorite',{taskId:t.id,variant:t.variant,on:!record.favorites[favoriteKey(t)]});renderCardList();return;
  }
  else if(name==='mark'){
    const t=tasks.find(card=>card.cardId===value);
    if(!t)return;
    const marked=!selectedForHomework(t);
    if(api.local)draftMark(t,marked);
    else await change('weekly',{taskId:t.id,variant:t.variant,marked});
    renderHeader();renderCards();return;
  }
  else if(name==='mark-many'||name==='remove-many'){
    const marked=name==='mark-many';
    const available=filterTasks().filter(t=>marked?!selectedForHomework(t):selectedForHomework(t)&&!inWeekly(t)?.done);
    if(!available.length){flash('В выборке нет подходящих задач.');return;}
    dialog(marked?'Добавить задачи в ДЗ':'Снять отметки ДЗ','<p>'+h(info.name)+' · задач '+available.length+'</p>'
      +'<div class="actions">'+action(marked?'Добавить':'Снять','confirm-bulk',String(marked),'primary')+action('Отмена','close')+'</div>');
    $('#dialog').bulk=available.map(t=>({taskId:t.id,variant:t.variant}));
    return;
  }
  else if(name==='confirm-bulk'){
    if(api.local){
      for(const choice of $('#dialog').bulk)draftMark({id:choice.taskId,variant:choice.variant},value==='true');
    }else await change('weekly-many',{marked:value==='true',tasks:$('#dialog').bulk});
    $('#dialog').close();
  }
  else if(name==='more'){filter.limit+=32;renderCardList();return;}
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
  else if(name==='item') await selectItem(value);
  else if(name==='practice'){
    const t=tasks.find(card=>card.cardId===value);
    if(t)await openPractice(t);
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
  else if(name==='hint'||name==='solution'){
    const result=await change(name,workId?{workId,itemId}:{taskId:current.id,variant:current.variant});
    help=result.help||'';helpWasSolution=name==='solution';
  }
  render();
}
async function submit(form) {
  const data=new FormData(form);
  if(form.id==='pupil-login') await initialize(await api.pupil(data.get('login'),data.has('shared')));
  else if(form.id==='email-form'){await api.sendEmail(data.get('email'));$('#dialog').close();flash('Ссылка отправлена. Проверьте почту.');}
  else if(form.id==='confirm-email') await initialize(await api.finishEmail(data.get('email')));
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
    const result=await change('answer',{...(workId?{workId,itemId}:{taskId:current.id,variant:current.variant}),answer:data.get('answer')});
    feedback=result.correct?'Верно. Задача решена.':'Ответ пока неверный. Попробуйте ещё раз.';
    if(result.correct&&workId){
      const w=work(),previous=itemId,index=w.items.findIndex(i=>i.id===previous);
      const next=[...w.items.slice(index+1),...w.items.slice(0,index)].find(i=>!i.done);
      if(next)setTimeout(()=>{if(itemId===previous&&workId===w.id&&!$('#dialog').open)run(async()=>{await selectItem(next.id);render();});},950);
      else feedback+=w.items.some(row=>row.penaltyOf)?' ДЗ завершено. Все основные и штрафные задачи решены.':' Работа завершена. Все задачи решены.';
    }else if(result.correct){
      const previous=practiceId,next=nextPractice();
      if(next)setTimeout(()=>{if(!workId&&practiceId===previous&&tab==='exercise'&&!$('#dialog').open)run(async()=>{await openPractice(next);render();});},950);
    }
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
  run(()=>handle(control.dataset.action,control.dataset.value),control);
});
document.addEventListener('submit',event=>{
  event.preventDefault();
  run(()=>submit(event.target),event.target.querySelector('button[type="submit"],button:not([type])'));
});
const filters={'card-query':'query','card-topic':'topic','card-kind':'kind','card-scope':'scope'};
document.addEventListener('input',event=>{
  const key=filters[event.target.id];
  if(key){filter[key]=event.target.value;filter.limit=32;renderCardList();}
});
document.addEventListener('change',event=>{
  if(event.target.id==='pupil-select')run(async()=>{await selectProfile(event.target.value);render();});
  if(event.target.id==='trainer-kind'||event.target.id==='trainer-source'){
    trainerFilter[event.target.id==='trainer-kind'?'kind':'source']=event.target.value;renderNativeSidebar();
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
window.addEventListener('storage',event=>{if(event.key===api.localKey) syncAssignments();});
window.addEventListener('focus',()=>{if(!api.local&&!api.pages) syncAssignments();});
window.addEventListener('popstate',()=>run(restoreRoute));
api.start().then(initialize).catch(error=>shell('<div class="panel empty"><h1>Кабинет не открылся</h1><p>'+h(error.message)+'</p></div>'));
})();
