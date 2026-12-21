(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const h = value => String(value ?? '').replace(/[&<>"']/g, char =>
    ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
  const unique = values => [...new Set(values)];
  const configKey = 'oge-cabinet-ui-v1';
  const statuses = {
    new:['🟣','Не приступал','violet'], pending:['🟡','На проверке','orange'],
    accepted:['🟢','Зачтено','green'], revision:['🔴','На доработку','red']
  };
  const helperLabels = { hint:'Подсказки', walkthrough:'Разбор', solution:'Решение целиком' };
  const levels = { 1:'Базовая', 2:'Средняя', 3:'Повышенная' };
  const trainers = { '24':{ number:24,name:'Доказательства',subject:'Математика' },
    it2:{ number:2,name:'Расшифровка сообщений',subject:'Информатика' },
    it3:{ number:3,name:'Логические выражения',subject:'Информатика' },
    it1:{ number:1,name:'Кодирование текста',subject:'Информатика' } };
  const filtersDefault = () => ({ query:'', section:'', level:'', homework:'', favorite:'', status:'', source:'', kind:'' });
  let settings = { dark:false, font:100, speed:2, auto:true };
  try { settings = { ...settings, ...JSON.parse(localStorage.getItem(configKey) || '{}') }; } catch {}
  const infoBanks = {};
  const isInfo = (id=topic) => Object.hasOwn(infoBanks,id);
  let bank = [], role = '', addresses = [], pupils = [], pupil = '', record = null, page = 'math';
  let topic = '', currentId = '', filters = filtersDefault(), view = '', assignedScope = '';
  let frameSession = null;
  let joint = false, drawing = false;
  const drawings = new Map();
  const pages = window.OGEPages;
  let hintCount = 0, step = -1, speaking = '', voiceName = '', currentPhoto = '', zoom = 100;
  const unsavedDrafts = new Map();
  const assignmentDrafts = new Map();
  let activeRequest = false, invite = new URLSearchParams(location.hash.slice(1)).get('invite') || '';
  let teacherView = new URLSearchParams(location.search).get('view') === 'teacher';

  const teacher = () => role === 'teacher';
  const byId = id => bank.find(item => item.id === id);
  const topicBank = () => infoBanks[topic] || bank;
  const itemRecord = id => record?.records[id] || {};
  const statusOf = id => itemRecord(id).status || 'new';
  const activeAssignments = () => (record?.homework || []).filter(item => !item.archived);
  const assignmentTrainer = work => work.trainer || '24';
  const selectedWork = () => record?.homework.find(item => item.id === assignedScope);
  const markKey = (person = pupil, trainer = topic) => person + ':' + trainer;
  const savedMarks = () => activeAssignments().find(item=>item.marked && assignmentTrainer(item)===topic)?.taskIds || [];
  const selectedMarks = () => assignmentDrafts.get(markKey())?.ids || savedMarks();
  const isHomework = id => activeAssignments().some(item => !(teacher() && item.marked && assignmentTrainer(item)===topic) && item.taskIds.includes(id)) ||
    (teacher() && selectedMarks().includes(id));
  const itProgress = (scope = assignedScope) => record?.itProgress?.[scope || 'practice'] || {};
  const itEntry = (id, scope = assignedScope) => itProgress(scope).tasks?.[id] || {};
  const itStatus = entry => entry.solved ? 'Решено' : entry.skipped ? 'Пропущено' : entry.errors ? 'Есть ошибки' : entry.visited ? 'В работе' : 'Не начато';
  const button = (text, action, attrs = '', kind = 'quiet') =>
    '<button type="button" class="' + kind + '" data-action="' + action + '" ' + attrs + '>' + text + '</button>';
  const navButton = (text, id, selected) => button(text,'nav','data-id="' + id + '" ' +
      (selected?'aria-current="page"':''),'quiet' + (selected?' selected':''));
  const statusChip = status => {
    const [dot, label, tone] = statuses[status];
    return '<span class="pill ' + tone + '">' + dot + ' ' + label + '</span>';
  };
  const appearance = () => '<span class="actions appearance" aria-label="Оформление">' +
    button(settings.dark?'☀':'☾','theme','aria-label="Переключить тему"') +
    [100,120,140].map((size,index)=>button(['А','А+','А++'][index],'font','data-id="' + size +
      '" aria-pressed="' + (settings.font===size) + '"',settings.font===size?'primary':'quiet')).join('') + '</span>';
  const options = (values, selected, all) =>
    (all ? '<option value="">' + h(all) + '</option>' : '') + values.map(([value, name]) =>
      '<option value="' + h(value) + '"' + (String(value) === String(selected) ? ' selected' : '') + '>' + h(name) + '</option>').join('');
  const figure = (task, frame = 0, still = true, fixed = false) => window.draw24(task.figure,frame,still,fixed);
  const lastFrame = task => task.steps.length - 1;
  const math24 = text => window.proof24.math(text);
  const typeset = node => window.proof24.typeset(node);
  const date = value => value ? new Date(value).toLocaleString('ru-RU', { dateStyle:'short', timeStyle:'short' }) : '';
  const photoUrl = id => '/api/photo?' + new URLSearchParams({
    task:id, student:pupil, version:itemRecord(id).version || 0, view:teacherView ? 'teacher' : ''
  });

  function saveSettings() {
    document.documentElement.classList.toggle('dark', !!settings.dark);
    document.documentElement.style.setProperty('--font-scale', String(settings.font / 100));
    try { localStorage.setItem(configKey, JSON.stringify(settings)); } catch {}
  }

  function setLayout(board) {
    $('#head').hidden=board;
    for (const link of document.querySelectorAll('[data-cabinet-style]')) link.media=board?'not all':'all';
    for (const link of document.querySelectorAll('[data-board-style]')) link.media=board?'all':'not all';
  }

  async function api(action, data = {}) {
    if (pages) return pages.call(action,data);
    const response = await fetch('/api/cabinet' + (teacherView ? '?view=teacher' : ''), {
      method:'POST', headers:{ 'Content-Type':'application/json' },
      body:JSON.stringify({ action, studentId:pupil, ...data })
    });
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error(result.error), { status:response.status });
    return result;
  }

  async function refresh() {
    if (teacher()) {
      pupils = (await api('list')).sort((a,b) => a.name.localeCompare(b.name, 'ru'));
      if (!pupils.some(item => item.id === pupil)) pupil = pupils[0]?.id || '';
    }
    record = pupil ? await api('read') : null;
  }

  function toast(message) {
    $('#toast').textContent = message;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { $('#toast').textContent = ''; }, 4500);
  }

  function modal(title, content) {
    const dialog = $('#dialog');
    dialog.className = '';
    dialog.innerHTML = '<header class="dialog-head"><h2>' + h(title) + '</h2>' +
      button('×','close','aria-label="Закрыть"','quiet close') + '</header>' + content;
    if (!dialog.open) dialog.showModal();
  }

  function given24(task) {
    const lines=window.proof24.given[task.id];
    return '<section class="given24"><h3>Дано</h3>' + lines.slice(0,-1).map(text=>'<div>'+math24(text)+'</div>').join('') +
      '<h3>Доказать</h3><div>' + math24(lines.at(-1)) + '</div></section>';
  }

  function written24(task) {
    return '<div class="written-proof">' + task.proof.split('\n\n').map(text=>'<p>'+math24(text)+'</p>').join('') + '</div>';
  }

  function mountDrawing() {
    const canvas=$('#geometry-ink');
    const svg=canvas.parentElement.querySelector('svg');
    let active=null;
    renderBoard.resize?.disconnect();
    const paint=()=>{
      const {width,height,left,top}=canvas.getBoundingClientRect();
      const ratio=window.devicePixelRatio || 1;
      const w=Math.max(1,Math.round(width*ratio)), h=Math.max(1,Math.round(height*ratio));
      if(canvas.width!==w)canvas.width=w;
      if(canvas.height!==h)canvas.height=h;
      const ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,w,h);
      ctx.strokeStyle=settings.dark?'#f4b24e':'#c44c20';
      ctx.lineWidth=2.5*ratio;
      ctx.lineCap=ctx.lineJoin='round';
      const matrix=svg.getScreenCTM();
      const pixel=point=>{
        const p=new DOMPoint(...point).matrixTransform(matrix);
        return [(p.x-left)*ratio,(p.y-top)*ratio];
      };
      for(const path of drawings.get(currentId)||[]){
        ctx.beginPath();
        const [start,...rest]=path;
        const [x,y]=pixel(start);
        ctx.moveTo(x,y);
        for(const point of rest)ctx.lineTo(...pixel(point));
        if(!rest.length)ctx.lineTo(x+.1,y);
        ctx.stroke();
      }
    };
    const position=event=>{
      const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
      return [p.x,p.y];
    };
    canvas.addEventListener('pointerdown',event=>{
      if(!drawing || active || event.button!==0)return;
      canvas.setPointerCapture(event.pointerId);
      const strokes=drawings.get(currentId)||[];
      active=[position(event)];
      strokes.push(active);
      drawings.set(currentId,strokes);
      paint();
    });
    canvas.addEventListener('pointermove',event=>{if(active){active.push(position(event));paint();}});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{active=null;});
    renderBoard.resize=new ResizeObserver(paint);
    renderBoard.resize.observe(canvas);
    paint();
  }

  function stopSpeech() {
    window.speech24.stop();
    speaking = '';
  }

  function resetTask(next = '') {
    stopSpeech();
    renderBoard.resize?.disconnect();
    currentId = next;
    hintCount = 0;
    step = -1;
    currentPhoto = '';
    voiceName = '';
  }

  function passed(task, query = filters) {
    const it=isInfo();
    const favorite=it ? record?.itFavorites?.[task.id] : itemRecord(task.id).favorite;
    const status=it ? itStatus(itEntry(task.id)) : statusOf(task.id);
    const fulltext=[task.number,task.code,task.title,task.section,task.prompt].join(' ').toLocaleLowerCase('ru');
    return (!query.query || fulltext.includes(query.query.toLocaleLowerCase('ru').trim())) &&
      (!query.section || task.section === query.section) &&
      (!query.level || String(task.level) === String(query.level)) &&
      (!query.source || task.source === query.source) &&
      (!query.kind || task.kind === query.kind) &&
      (!query.homework || isHomework(task.id) === (query.homework === 'yes')) &&
      (!query.favorite || !!favorite === (query.favorite === 'yes')) &&
      (!query.status || status === query.status);
  }

  function filtered() {
    const assignment = selectedWork();
    return topicBank().filter(task => (!assignment || assignment.taskIds.includes(task.id)) && passed(task));
  }

  function filterFields(values = filters, prefix = '', assignment = false) {
    const it=isInfo();
    const names = [
      ['section','Тема',unique(topicBank().map(item => item.section)).map(item => [item,item])],
      ['level','Сложность',Object.entries(levels)],
      ['source','Источник',[['ФИПИ','ФИПИ'],['ДОП','ДОП']]],
      ['kind','Вариант',[['Прототип','Прототип'],['Аналог','Аналог']]],
      ['homework','ДЗ',[['yes','В ДЗ'],['no','Вне ДЗ']]],
      ['favorite','Избранное',[['yes','В избранном'],['no','Вне избранного']]],
      ['status','Статус',it ? ['Решено','В работе','Есть ошибки','Пропущено','Не начато'].map(item=>[item,item]) :
        Object.entries(statuses).map(([id,[dot,name]]) => [id,dot + ' ' + name])]
    ];
    return '<label>Поиск<input type="search" name="' + prefix + 'query" value="' + h(values.query) + '" placeholder="Номер, тема или условие"></label>' +
      names.filter(([key])=>!it || !['level','source'].includes(key)).map(([key,label,choices]) => '<label>' + h(label) + '<select aria-label="' + h(label) + '" name="' + prefix + key + '">' +
      options(choices, values[key], assignment ? 'Любой вариант' : 'Все') + '</select></label>').join('');
  }

  function renderLogin() {
    setLayout(false);
    $('#shell').className = 'standalone';
    $('#head').innerHTML = '<div class="top"><div class="brand"><span class="brand-mark">∑</span><b>Кабинет ОГЭ</b></div></div>';
    $('#main').innerHTML = '<div class="login-layout"><section class="login-intro"><h1>Кабинет ОГЭ</h1><p>Математика и информатика</p></section><section class="login panel"><h2>Вход ученика</h2>' + (invite
      ? '<p>Приглашение в кабинет ОГЭ.</p><form data-form="redeem"><label class="check"><input type="checkbox" name="publicDevice"> Чужое устройство</label><button class="primary">Войти</button></form>'
      : pages?'<form data-form="redeem"><label>Код для входа<input name="code" required autocomplete="off"></label>' +
        '<label class="check"><input type="checkbox" name="publicDevice"> Чужое устройство</label><button class="primary">Войти</button></form>'
      : '<p>Откройте ссылку-приглашение, полученную от учителя.</p>') + '</section></div>';
  }

  function renderHeader() {
    const trainer=trainers[topic];
    const name=teacher()?'Учитель':record?.name || 'Ученик';
    const title=trainer ? '<span class="brand-mark">' + String(trainer.number).padStart(2,'0') +
      '</span><span><b>' + trainer.name + '</b><small>ОГЭ · ' + trainer.subject + '</small></span>' :
      '<span class="brand-mark">∑</span><span><b>Кабинет ОГЭ</b></span>';
    const home=page==='math'||page==='it';
    const count=activeAssignments().filter(work=>!topic || assignmentTrainer(work)===topic).length;
    let menu=trainer ? button('Все номера','leave-bank') +
      button(teacher()?'Карточки':'Тренировка','cards-menu','','quiet'+(!view&&home?' selected':'')) :
      navButton('Математика','math',page==='math') + navButton('Информатика','it',page==='it');
    if (isInfo()) menu+=button(teacher()?'Заниматься вместе':'Теория и практика','it-open');
    if (topic==='24' && teacher() && record) menu+=button('Заниматься вместе','joint');
    if (trainer || count || !home) menu+=button((teacher()?'Работы':'ДЗ')+(count?' · '+count:''),'nav','data-id="homework"',
      'primary'+(count?' assigned':'')+(!home?' current':''));
    if (trainer && record) menu+=button('Отчёт учителю','report');
    if (teacher()) {
      menu+=button('Ученики','pupils');
      menu+=button('Сохранить прогресс'+(assignmentDrafts.size?' · '+assignmentDrafts.size:''),'save-marks','','primary');
    }
    menu+=appearance() + '<span class="identity">' + h(name) + '</span>' +
      (teacher()?'':button('Выйти','signout'));
    $('#head').innerHTML='<div class="top"><div class="brand">' + title +
      '</div><nav aria-label="Основная навигация">' + menu + '</nav></div>';
  }

  function render() {
    saveSettings();
    if (!role || invite) { renderLogin(); return; }
    if (view === 'board' && byId(currentId)) { renderBoard(); return; }
    setLayout(false);
    $('#shell').className = 'cabinet-page';
    renderHeader();
    if (view==='it-frame') { renderItFrame(); return; }
    frameSession=null;
    const home=page==='math'||page==='it';
    const title=home ? (topic ? (teacher()?'Выбор задач для ДЗ':'Тренировка') : 'Выберите номер задания') :
      (page==='archive'?'Архив работ':page==='review'?'Проверка доказательств':teacher()?'Работы ученика':'Моё ДЗ');
    const heading='<section class="page-title"><h1>' + title + '</h1>' +
      (!topic&&home?'<p>ОГЭ · ' + (page==='math'?'Математика':'Информатика') + '</p>':'') + '</section>';
    $('#main').innerHTML = (home&&!topic?heading:'') + (teacher() ? pupilPanel() : '') +
      (home&&!topic?'':heading) + (home ? topic ? renderBank() : renderCards() : renderWorks());
  }

  function pupilPanel(selectId = 'pupil') {
    return '<section class="panel context"><div><span class="label">Ученик</span><select id="' + selectId + '" aria-label="Ученик">' +
      options(pupils.map(item => [item.id,item.name + (item.group ? ' · ' + item.group : '')]),pupil,pupils.length ? null : 'Добавьте ученика') +
      '</select></div><div class="actions">' + button('Добавить ученика','new-pupil') +
      (record ? button('Карточка ученика','edit-pupil') + button('Локальные ссылки','invite') + button('Код для GitHub','pages-access') : '') +
      '</div></section>';
  }

  function renderCards() {
    const numbers = page === 'math' ? ['1–5', ...Array.from({ length:20 }, (_,i) => i+6)] : Array.from({ length:16 }, (_,i) => i+1);
    const parts=page==='math'?[['Часть 1',numbers.slice(0,15)],['Часть 2',numbers.slice(15)]]:[['Задания 1–16',numbers]];
    return parts.map(([title,items])=>'<section class="catalog-part"><h2>' + title + '</h2><div class="number-grid">' +
      items.map(number=>{
        const id=page==='math'&&number===24?'24':page==='it'&&number<=3?'it'+number:'';
        const trainer=trainers[id];
        const count=activeAssignments().filter(work=>assignmentTrainer(work)===id).length;
        const size=(infoBanks[id] || bank).length;
        const mark='<span class="number-mark">' + String(number).padStart(2,'0') + '</span>';
        return '<article class="number-card ' + (!trainer?'disabled':count?'has-assignment':'') + '">' +
          (trainer?'<a href="#n=' + number + '" data-action="bank" data-id="' + id + '">' +
            mark + '<h2>' + trainer.name + '</h2><span class="number-foot">' +
            (count?'<span class="tag assigned">ДЗ назначено</span> Работ: ' + count:size + ' задач') +
            '</span></a><div class="number-actions actions">' +
            button('Открыть','bank','data-id="' + id + '"','primary') +
            button(teacher()?'Работы':'ДЗ','overview-works','data-id="' + id + '"') +
            button('Отчёт учителю','overview-report','data-id="' + id + '"') + '</div>' :
            '<div aria-disabled="true">' + mark + '<h2>Задание ' + number + '</h2><span class="number-foot">Тренажёра пока нет</span></div>') +
          '</article>';
      }).join('') + '</div></section>').join('');
  }

  function renderBank() {
    const tasks = filtered();
    const assignment = selectedWork();
    const filterForm = '<form data-form="filter"><div class="filters">' + filterFields() + '</div></form>';
    const tools = '<div class="actions">' + (assignedScope ? button('Показать весь банк','bank','data-id="' + topic + '"') : '') +
      (teacher()?button('Печать','print'):'') + (teacher() && record ? button('Назначить ДЗ','assign') : '') + '</div>';
    const selection = teacher()&&record ? '<div class="actions toolbar-actions"><span class="tag assigned">ДЗ · ' +
      selectedMarks().length + '</span>' + button('Отметить отфильтрованные','mark-many') +
      button('Снять у отфильтрованных','unmark-many') + '</div>' : '';
    return (assignment ? '<h2 class="assignment-title">' + h(assignment.title) + '</h2>' : '') +
      '<div class="trainer-layout with-sidebar"><aside class="panel toolbar catalog-sidebar">' + tools + filterForm +
      '<p class="note task-count">Найдено задач: ' + tasks.length + '</p>' + selection + '</aside><section id="card-list">' +
      bankList(tasks) + '</section></div>';
  }

  function bankList(tasks) {
    return tasks.length ? unique(tasks.map(task => task.section)).map(section =>
        '<section class="task-section"><h2>' + h(section) + '<span>' + tasks.filter(task=>task.section===section).length +
        '</span></h2><div class="card-grid">' +
        tasks.filter(task => task.section === section).map(bankCard).join('') +
        '</div></section>').join('') : '<p class="empty">По этим фильтрам задач нет.</p>';
  }

  function updateFilters(form) {
    filters=values(new FormData(form));
    const tasks=filtered();
    $('#card-list').innerHTML=bankList(tasks);
    $('.task-count').textContent='Найдено задач: '+tasks.length;
  }

  function bankCard(task) {
    const it=isInfo(), mark=selectedMarks().includes(task.id), assigned=isHomework(task.id);
    const entry=itEntry(task.id);
    const favorite=it ? record?.itFavorites?.[task.id] : itemRecord(task.id).favorite;
    const cardFlag=teacher()&&record ? button(mark?(assignmentDrafts.has(markKey())?'ДЗ · черновик':'ДЗ назначено'):'ДЗ',
      'mark','data-id="' + task.id + '" aria-pressed="' + mark + '"',mark?'primary assigned flag-button':'quiet flag-button') : '';
    return '<article class="panel task-card' + (assigned?' marked':'') + '"><div class="card-controls">' + cardFlag +
      '<span class="task-code">' + h(task.code || '№'+task.number) + '</span>' +
      (it && role==='student'?button(favorite?'★':'☆','it-favorite','data-id="' + task.id +
        '" aria-label="' + (favorite?'Убрать из избранного':'В избранное') + '"','icon-button'+(favorite?' starred':'')):'') +
      '</div><div class="card-title"><strong>' + h(task.title) + '</strong></div><div class="chips">' +
      (it?'<span class="tag blue">' + h(task.kind) + '</span><span class="tag ' + (entry.solved?'green':'slate') + '">' +
        itStatus(entry) + '</span>':tags(task) + statusChip(statusOf(task.id))) +
      (assigned&&!mark?'<span class="tag assigned">ДЗ назначено</span>':'') + '</div><div class="condition">' + (topic==='it3'?task.prompt.split('\n').map((line,i,lines)=>i===lines.length-1?'<strong>'+h(line)+'</strong>':h(line)).join('\n'):h(task.prompt)) +
      '</div>' + (it?'':'<div class="figure card-figure">' + figure(task) + '</div>') +
      '<div class="card-bottom">' + button(teacher()?'Открыть задачу':'Открыть','task','data-id="' + task.id + '"','primary') + '</div></article>';
  }

  function tags(task) {
    return '<span class="pill green">' + h(task.source + ' · ' + task.code) + '</span><span class="pill">' + levels[task.level] +
      '</span>' + (task.kind ? '<span class="pill violet">' + task.kind + '</span>' : '');
  }

  function renderWorks() {
    if (!record) return '<p class="card empty">Выберите ученика.</p>';
    const menu='<div class="actions work-menu">' + navButton(teacher()?'Текущие работы':'Текущее ДЗ','homework',page==='homework') +
      (!isInfo()?navButton('Проверка','review',page==='review'):'') + navButton('Архив','archive',page==='archive') + '</div>';
    if (page === 'review') {
      const tasks = bank.filter(task => ['pending','revision'].includes(statusOf(task.id)));
      return menu+(tasks.length ? '<div class="work-list">' + tasks.map(task =>
        '<article class="panel work-card"><div class="work-head"><div>' + statusChip(statusOf(task.id)) +
        '<h3>' + h(task.title) + '</h3><span class="muted-text">' + h(date(itemRecord(task.id).submittedAt)) + '</span></div>' +
        button('Открыть','review-task','data-id="' + task.id + '"','primary') + '</div></article>').join('') + '</div>'
        : '<p class="empty">Доказательств на проверке или доработке пока нет.</p>');
    }
    const archive = page === 'archive';
    const works = record.homework.filter(item => item.archived === archive && (!topic || assignmentTrainer(item)===topic));
    return menu+(works.length ? '<div class="work-list">' + works.map(work => {
      const it=isInfo(assignmentTrainer(work));
      const done = work.taskIds.filter(id => it ? itEntry(id,work.id).solved : statusOf(id)==='accepted').length;
      return '<article class="panel work-card' + (!archive?' has-assignment':'') + '"><div class="work-head"><div><span class="tag '+(!archive?'assigned':'slate')+'">' +
        (archive?'Архив':'Текущее ДЗ') + '</span><h2>' + h(work.title) + '</h2><p>' + (it?'Решено ':'Зачтено ') + done + ' из ' + work.taskIds.length +
        (work.due ? ' · Срок ' + h(work.due.split('-').reverse().join('.')) : '') +
        '</p></div><div class="actions">' + button('Открыть','homework','data-id="' + work.id + '"','primary') +
        (it?button('Отчёт учителю','work-report','data-id="' + work.id + '"'):'') +
        (teacher() ? button(work.archived ? 'Восстановить' : 'Закрыть ДЗ','archive','data-id="' + work.id + '"') : '') +
        '</div></div></article>';
    }).join('') + '</div>' : '<p class="empty">' + (archive ? 'Архив пока пуст.' : 'Назначенных работ пока нет.') + '</p>');
  }

  function renderBoard() {
    setLayout(true);
    const task = byId(currentId);
    const tasks = filtered();
    const index = tasks.findIndex(item => item.id === task.id);
    const rec = itemRecord(task.id);
    $('#shell').className = 'standalone board-page';
    $('#rail').innerHTML = '';
    $('#top').innerHTML = '';
    $('#main').innerHTML = '<article class="card board" aria-labelledby="task-title"><header class="board-head">' +
      '<div class="actions">' + button('← К списку','board-back') +
      '<span class="muted-text">№24 · Доказательства' + (index >= 0 ? ' · ' + (index+1) + ' из ' + tasks.length : '') + '</span></div>' +
      '<div class="actions">' + button('← Назад','prev','aria-label="Предыдущая задача" ' + (index <= 0 ? 'disabled' : '')) +
      button('Далее →','next','aria-label="Следующая задача" ' + (index < 0 || index >= tasks.length-1 ? 'disabled' : '')) +
      button(drawing?'✎ Рисуем':'✎ Рисование','drawing','aria-pressed="' + drawing + '"') +
      (drawing?button('Отменить штрих','undo-draw')+button('Очистить рисунок','clear-draw'):'') + appearance() + '</div></header>' +
      '<div class="board-prompt"><div class="task-meta">' + tags(task) + statusChip(statusOf(task.id)) + '</div>' +
      '<h1 id="task-title">' + (topic==='it3'?task.prompt.split('\n').map((line,i,lines)=>i===lines.length-1?'<strong>'+h(line)+'</strong>':h(line)).join('\n'):h(task.prompt)) + '</h1></div>' +
      '<div class="board-body' + (step >= 0 ? ' has-walk' : '') + '"><section class="diagram" aria-label="Чертёж">' +
      figure(task,Math.max(step,0),step < 0 || speaking === 'pause',true) + '<canvas id="geometry-ink" class="' + (drawing?'active':'') + '" aria-hidden="true"></canvas>' +
      '</section><section class="board-controls"><div class="actions help-actions">' +
      button(hintCount ? 'Следующая подсказка' : 'Подсказка','hint',hintCount >= task.hints.length ? 'disabled' : '') +
      button(speaking==='on'?'⏸ Пауза':speaking==='pause'?'▶ Продолжить':'🔊 Озвучить',speaking==='on'?'pause':speaking==='pause'?'resume':'speak','','primary') +
      (step<0?button('Следующий шаг ▶','walkthrough'):'') +
      (step >= 0 ? button('Скрыть разбор','close-walk') : '') +
      button('📖 Решение целиком','solution') + button('📒 Памятка','memo24') +
      (joint&&record ? button(selectedMarks().includes(task.id)?'Снять отметку ДЗ':'Добавить в ДЗ','joint-mark') : '') +
      (teacher()?button('Сохранить прогресс','save-marks','','primary'):'') +
      (!teacher() && role === 'student' ? button(rec.favorite ? '★ В избранном' : '☆ В избранное','favorite','aria-pressed="' + !!rec.favorite + '"') : '') +
      '</div>' + given24(task) + (hintCount ? '<ol class="board-hints">' + task.hints.slice(0,hintCount).map(line => '<li>' + math24(line) + '</li>').join('') + '</ol>' : '') +
      (step >= 0 ? walkthrough(task) : '') +
      (task.pair ? '<p class="muted-text">В паре: ' + h(byId(task.pair).kind.toLowerCase()) + ' · ' +
        button(h(byId(task.pair).code),'pair','data-id="' + task.pair + '"','text-button') + '</p>' : '') +
      (joint?'<p class="muted-text">Занятие · ' + h(record?.name) + '</p>':submission(task,rec)) + '</section></div></article>';
    mountDrawing();
    typeset($('#main'));
  }

  function walkthrough(task) {
    return '<section class="walk"><h2>Шаг ' + (step+1) + ' из ' + task.steps.length + '</h2>' +
      '<p class="formula" aria-live="polite">' + math24(task.steps[step]) + '</p><details class="transcript"><summary>Устное объяснение</summary><p>' + h(task.voice[step]) + '</p></details>' +
      '<div class="actions">' + button('‹','step-prev','aria-label="Предыдущий шаг" ' + (step === 0 ? 'disabled' : '')) +
      button('›','step-next','aria-label="Следующий шаг" ' + (step === lastFrame(task) ? 'disabled' : '')) +
      button('Повторить шаг','speak') + button('Остановить','stop') + '</div>' +
      '<label><span>Скорость <span id="speed-value">' + String(settings.speed).replace('.',',') + '×</span></span>' +
      '<input id="voice-speed" type="range" min="1.5" max="3" step="0.1" value="' + settings.speed + '"></label>' +
      '<label class="check"><input id="voice-auto" type="checkbox"' + (settings.auto ? ' checked' : '') +
      '> Автоматически переходить к следующему шагу</label><p class="muted-text" id="voice-name">' + h(voiceName) + '</p></section>';
  }

  function submission(task, rec) {
    if (view !== 'board' || !record) return '';
    if (pages) return '<p class="muted-text">Чтобы отправить фото на проверку, откройте локальную ссылку учителя.</p>';
    const previous = rec.hasPhoto ? '<button type="button" class="photo-thumb" data-action="photo" aria-label="Увеличить фотографию">' +
      '<img src="' + h(photoUrl(task.id)) + '" alt="Доказательство из тетради"></button>' : '';
    const draftImage = currentPhoto ? '<button type="button" class="photo-thumb" data-action="photo" aria-label="Увеличить новую фотографию">' +
      '<img src="' + currentPhoto + '" alt="Выбранная фотография"></button>' : '';
    const note = rec.comment ? '<p class="teacher-note"><strong>Комментарий учителя</strong><br>' + h(rec.comment) + '</p>' : '';
    if (teacher()) {
      return '<section class="proof-send"><h2>Проверка доказательства</h2>' + previous + note + (rec.hasPhoto
          ? '<form data-form="review"><label>Статус<select name="status" aria-label="Статус">' +
          options(['pending','accepted','revision'].map(id => [id,statuses[id][1]]),rec.status) +
          '</select></label><label>Комментарий<textarea name="comment" rows="3" maxlength="3000">' + h(rec.comment) +
          '</textarea></label><button class="primary">Сохранить проверку</button></form>'
        : '<p class="muted-text">Работа ещё не отправлена.</p>') + '</section>';
    }
    return '<section class="proof-send"><h2>Твоя работа</h2>' + note +
      '<details><summary>Черновик</summary><form data-form="draft"><label><span class="sr-only">Текст черновика</span>' +
      '<textarea name="value" rows="4" maxlength="8000" placeholder="Запиши идею доказательства">' + h(unsavedDrafts.get(task.id) ?? rec.draft) +
      '</textarea></label><button class="quiet">Сохранить черновик</button></form></details>' + (draftImage || previous) +
      '<div class="actions upload-row">' + button(currentPhoto || rec.hasPhoto ? 'Заменить фото' : 'Выбрать фото','choose-photo') +
      button('Камера','camera') + (currentPhoto || rec.hasPhoto ? button('Удалить фото','delete-photo') : '') +
      '<input type="file" id="pick-photo" accept="image/*" hidden><input type="file" id="take-photo" accept="image/*" capture="environment" hidden></div>' +
      (currentPhoto ? button(rec.hasPhoto ? 'Отправить повторно' : 'Отправить доказательство','submit-photo','','primary') : '') +
      '</section>';
  }

  function activateBank(scope = '', trainer = '24') {
    resetTask();
    joint=false;
    assignedScope = scope;
    topic = trainer;
    page = isInfo(trainer)?'it':'math';
    view = '';
    filters = filtersDefault();
    render();
  }

  function openTask(id) {
    if (isInfo()) { openIt(id); return; }
    if (!byId(id)) return;
    resetTask(id);
    view = 'board';
    render();
    window.scrollTo(0,0);
  }

  function openIt(id = '') {
    const work=selectedWork();
    const tasks=id?filtered():work?topicBank().filter(task=>work.taskIds.includes(task.id)):topicBank();
    if (!tasks.length || id && !tasks.some(task=>task.id===id)) return;
    resetTask();
    const scope=work?.id || '';
    const preview=teacher() || !!work?.archived;
    const { tasks:entries={},quiz={} }=preview&&!work?{}:itProgress(scope);
    const progress={tasks:Object.fromEntries(Object.entries(entries).filter(([id])=>id.startsWith(topic+'-')).map(([key,entry])=>[Number(key.slice(4)),entry])),quiz};
    frameSession={
      trainer:topic,token:Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join(''),
      teacher:teacher(),pupil,scope,queue:Promise.resolve(),progress,ids:tasks.map(task=>task.number),
      task:id?Number(id.slice(4)):null,preview,title:work?.title || '', name:record?.name || (preview?'Учитель':'Ученик')
    };
    view='it-frame';
    render();
    window.scrollTo(0,0);
  }

  function frameSend(session, message) {
    session.frame?.contentWindow.postMessage({ ...message,type:'oge-it1-cabinet',channel:session.token },location.origin);
  }

  function renderItFrame() {
    const session=frameSession;
    if ($('#it-trainer')===session.frame) return;
    const progress=selectedWork();
    const track=progress ? '<div class="actions it-steps">' + progress.taskIds.map(id=>{
      const done=itEntry(id,progress.id).solved;
      return button(h(id.slice(4)),'task','data-id="' + id + '" aria-label="Задача ' + h(id.slice(4)) + '"',
        'step '+(done?'step-1 done':'step-0')+(session.task===Number(id.slice(4))?' active':''));
    }).join('') + '</div>' : '';
    $('#main').innerHTML='<section class="panel work-strip"><div class="strip-head"><div><h2>' +
      h(session.title || trainers[session.trainer].name) + '</h2><p class="note"><span id="it-progress-count"></span></p></div>' +
      '<div class="actions">' + (session.teacher&&record?
        button('Добавить в ДЗ','mark-current-it','id="it-mark-current" disabled'):'') +
      button('К карточкам','cards-menu') + '</div></div>' + track + '</section>' +
      '<iframe id="it-trainer" class="native-frame oge-native" title="' + h(trainers[session.trainer].name) + '" src="' + session.trainer + '.html#session=' +
      session.token + '"></iframe>';
    session.frame=$('#it-trainer');
    renderItSummary(session);
  }

  function renderItSummary(session) {
    const target=$('#it-progress-count');
    if (!target || session!==frameSession) return;
    const entries=itProgress(session.scope).tasks || {};
    target.textContent=session.preview && !session.title ? 'Тренировка' :
      'Решено ' + session.ids.filter(id=>entries[session.trainer+'-'+id]?.solved).length + ' из ' + session.ids.length;
    for (const button of document.querySelectorAll('.it-steps [data-id]')) {
      const done=entries[button.dataset.id]?.solved;
      button.classList.toggle('done',!!done);
      button.classList.toggle('step-1',!!done);
      button.classList.toggle('step-0',!done);
    }
    const mark=$('#it-mark-current');
    if (mark) {
      const selected=selectedMarks().includes(session.trainer+'-'+session.task);
      mark.disabled=!session.task;
      mark.textContent=selected?'Снять отметку ДЗ':'Добавить в ДЗ';
      mark.setAttribute('aria-pressed',String(selected));
    }
  }

  window.addEventListener('message',event=>{
    const session=frameSession, message=event.data;
    if (!session?.frame || event.source!==session.frame.contentWindow || event.origin!==location.origin ||
        message?.type!=='oge-it1' || message.channel!==session.token) return;
    if (message.event==='ready') {
      frameSend(session,{event:'init',ids:session.ids,task:session.task,preview:session.preview,
        profile:session.pupil,scope:session.scope,font:settings.font,title:session.title,name:session.name,progress:session.progress,dark:settings.dark});
      return;
    }
    if (message.event==='theme') { settings.dark=message.dark===true; saveSettings(); return; }
    if (message.event==='notice') { toast(String(message.text||'').slice(0,240)); return; }
    const name=message.event;
    if (name==='move' && (message.details?.taskId===null || session.ids.includes(message.details?.taskId))) {
      session.task=message.details.taskId;
      for (const button of document.querySelectorAll('.it-steps [data-id]')) {
        button.classList.toggle('active',Number(button.dataset.id.slice(4))===session.task);
      }
      renderItSummary(session);
      return;
    }
    if (session.preview || !['answer','helper','skip','quiz','visit'].includes(name) || !Number.isSafeInteger(message.request)) return;
    const { taskId, value, section, index, pick }=message.details || {};
    if (name!=='quiz' && !session.ids.includes(taskId)) return;
    session.queue=session.queue.then(async ()=>{
      try {
        const { record:updated,outcome }=await api('it-'+name,{ taskId:session.trainer+'-'+taskId,value,section,index,pick,
          studentId:session.pupil,assignmentId:session.scope });
        if (pupil===session.pupil) record=updated;
        if (frameSession!==session) return;
        renderItSummary(session);
        frameSend(session,{event:'result',request:message.request,result:outcome});
      } catch (error) {
        if (frameSession===session) frameSend(session,{event:'result',request:message.request,error:error.message});
      }
    });
  });

  function moveTask(offset) {
    const tasks = filtered();
    const index = tasks.findIndex(item => item.id === currentId);
    if (index >= 0 && tasks[index+offset]) openTask(tasks[index+offset].id);
  }

  function play(lead = 0) {
    const task = byId(currentId);
    if (!task || step < 0) return;
    speaking = 'on';
    renderBoard();
    window.speech24.play({
      text:task.voice[step], rate:settings.speed, lead,
      active:name => { voiceName = name; if ($('#voice-name')) $('#voice-name').textContent = name; },
      unavailable:() => {
        speaking = '';
        voiceName = 'Русский голос недоступен. Устное объяснение можно открыть текстом.';
        renderBoard();
      },
      done:() => {
        speaking = '';
        if (settings.auto && step < lastFrame(task)) { step++; play(360); }
        else renderBoard();
      }
    });
  }

  async function store(action, data) {
    record = await api(action, { taskId:currentId, ...data });
  }

  async function markHelper(value) {
    if (role === 'student') await store('helper', { value });
  }

  function renderReport() {
    if (isInfo()) return renderItReport(selectedWork());
    const counts = tasks => {
      const rows = tasks.map(task => {
        const rec = itemRecord(task.id);
        const used = Object.entries(helperLabels).filter(([id]) => rec.helpers?.[id])
          .map(([id,label]) => label + ' × ' + rec.helpers[id]).join(', ');
        return '<tr><td>' + h(task.code + ' · ' + task.title) + '</td><td>' + statusChip(statusOf(task.id)) +
          '</td><td>' + (rec.submissions || 0) + '</td><td>' + (used?'💡 ' + h(used):'—') + '</td></tr>';
      }).join('');
      return '<p class="report-totals">' + tasks.length + ' задач · зачтено ' +
        tasks.filter(task => statusOf(task.id) === 'accepted').length + '</p>' +
        '<div class="table-wrap"><table><thead><tr><th>Задача</th><th>Статус</th><th>Отправки</th><th>Помощники</th></tr></thead><tbody>' +
        rows + '</tbody></table></div>';
    };
    modal('Отчёт по задачам №24', '<p class="note">'+h(record?.name||'')+'</p><h3>По текущим фильтрам</h3>' + counts(filtered()) +
      '<h3>Общий</h3>' + counts(bank) + '<div class="actions">' + button('Скачать отчёт','download-report') + '</div>');
    $('#dialog').classList.add('wide');
  }

  function renderItReport(work) {
    if (!record) { modal('Отчёт учителю','<p>Выберите ученика.</p>'); return; }
    const progress=itProgress(work?.id || '');
    const total=work?topicBank().filter(task=>work.taskIds.includes(task.id)):topicBank();
    const report=tasks=>{
      const rows=tasks.map(task=>{
        const entry=progress.tasks?.[task.id] || {};
        const label=itStatus(entry);
        const badge={Решено:['🟢','green'],'В работе':['🔵','blue'],'Есть ошибки':['🔴','red'],Пропущено:['🟡','orange'],'Не начато':['🟣','purple']}[label];
        const assists=Object.entries(entry.helpers||{}).map(([key,n])=>({hint:'Подсказки',theory:'Теория',solution:'Разбор'})[key]+' × '+n).join(', ');
        return '<tr><td>' + h(task.number+' · '+task.title) + '</td><td><span class="tag ' + badge[1] + '">' + badge[0] + ' ' + h(label) + '</span></td><td>' +
          h(entry.answer||'—') + '</td><td>' + (entry.errors||0) + '</td><td>' + h(assists||'—') + '</td></tr>';
      }).join('');
      return '<p class="note">Решено ' + tasks.filter(task=>progress.tasks?.[task.id]?.solved).length + ' из ' + tasks.length +
        '</p><div class="table-wrap"><table><thead><tr><th>Задача</th><th>Статус</th><th>Ответ</th><th>Ошибки</th><th>Помощники</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    };
    const quiz=Object.entries(progress.quiz||{}).filter(([section])=>topic==='it1'?!/^it[23]$/.test(section):section===topic).map(([id,entries])=>{
      const answers=Object.values(entries);
      const label=({words:'Добавление и удаление слов',pages:'Объём страниц, строк и символов',message:'Объём сообщения'})[id] || id;
      return '<li>' + h(label) + ' · верно ' + answers.filter(item=>item.ok).length + ' из ' + answers.length + ' отвеченных</li>';
    }).join('');
    modal('Отчёт учителю · Информатика №'+trainers[topic].number,'<p class="note">' + h(record.name+' · '+(work?.title || 'Тренировка')) +
      '</p><h3>По текущим фильтрам</h3>' + report(total.filter(task=>passed(task))) + '<h3>Общий</h3>' + report(total) +
      (quiz?'<h3>Мини-тесты</h3><ul>'+quiz+'</ul>':'') + '<div class="actions">' + button('Скачать отчёт','download-report') + '</div>');
    $('#dialog').classList.add('wide');
  }

  function downloadReport(){
    const dialog=$('#dialog');
    const colors={green:'good',orange:'assisted',red:'pending',violet:'reviewed',purple:'reviewed',blue:'teacher'};
    const lines=[dialog.querySelector('h2').textContent];
    for(const element of dialog.querySelectorAll('h3,.note,.report-totals,tr,li')){
      if(element.tagName==='TR'){
        const tone=Object.keys(colors).find(key=>element.querySelector('.tag.'+key+',.pill.'+key));
        lines.push({text:[...element.cells].map(cell=>cell.textContent).join(' · '),tone:colors[tone]});
      }else lines.push(element.textContent);
    }
    const url=URL.createObjectURL(window.CabinetReport.pdf(lines));
    const anchor=document.createElement('a');
    anchor.href=url;
    anchor.download='Отчёт ОГЭ.pdf';
    anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }

  function assignmentForm() {
    modal('Назначить ДЗ · №' + trainers[topic].number,'<form data-form="assign"><label>Название<input name="title" maxlength="120" placeholder="' + trainers[topic].name + '"></label>' +
      '<label>Срок сдачи<input name="due" type="date"></label><details open><summary>Подобрать по разделам и меткам</summary>' +
      '<div class="filter-grid">' + filterFields(filters,'assignment-',true) + '</div>' +
      button('Выбрать задачи по этим меткам','assign-tags') + '</details>' +
      '<fieldset id="task-assign"><legend>Задачи</legend>' + topicBank().map(task => '<label class="check task-choice"><input type="checkbox" name="taskIds" value="' +
        task.id + '"' + (filtered().includes(task) ? ' checked' : '') + '> ' + h((task.code||task.number) + ' · ' + task.title) + '</label>').join('') +
      '</fieldset><button class="primary">Назначить</button></form>');
  }

  function printForm() {
    if (isInfo()) {
      modal('Настройки печати','<form data-form="print"><label>Подборка<select name="scope">' +
        options([['filtered','Текущая подборка'],['all','Весь банк']],'filtered') +
        '</select></label><label class="check"><input type="checkbox" name="space" checked> Место для записи</label>' +
        '<button class="primary">Печать</button></form>');
      return;
    }
    modal('Настройки печати','<form data-form="print"><label>Подборка<select name="scope">' +
      options([['filtered','Текущая подборка'],['all','Весь банк']], 'filtered') + '</select></label>' +
      '<label class="check"><input type="checkbox" name="condition" checked> Условия</label>' +
      '<label class="check"><input type="checkbox" name="diagram" checked> Чертежи</label>' +
      '<label class="check"><input type="checkbox" name="finalDiagram"> Чертежи с построениями из разбора</label>' +
      '<label class="check"><input type="checkbox" name="solution"> Письменные решения</label>' +
      '<label class="check"><input type="checkbox" name="steps"> Шаги разбора</label>' +
      '<label class="check"><input type="checkbox" name="space"> Место для записи</label>' +
      '<button class="primary">Печать</button></form>');
  }

  async function doPrint(data) {
    const tasks = data.get('scope') === 'all' ? topicBank() : filtered();
    if (!tasks.length) throw new Error('В текущей подборке нет задач.');
    if (!isInfo() && !['condition','diagram','finalDiagram','solution','steps','space'].some(key => data.has(key))) throw new Error('Выберите содержимое листа.');
    if (document.querySelector('.print-sheet')) document.querySelector('.print-sheet').remove();
    const sheet = document.createElement('section');
    sheet.className = 'print-sheet';
    sheet.innerHTML = isInfo()?'<h1>ОГЭ · Информатика · №'+trainers[topic].number+'. '+h(trainers[topic].name)+'</h1>' + tasks.map(task=>
      '<article class="print-task"><h2>№' + task.number + '. ' + h(task.title) + '</h2><p>' + (topic==='it3'?task.prompt.split('\n').map((line,i,lines)=>i===lines.length-1?'<strong>'+h(line)+'</strong>':h(line)).join('\n'):h(task.prompt)) +
      '</p>' + (data.has('space')?'<div class="writing-space"></div>':'') + '</article>').join('') :
      '<h1>ОГЭ · Математика · №24. Доказательства</h1>' + tasks.map((task,index) =>
      '<article class="print-task"><h2>' + (index+1) + '. ' + h(task.source + ' ' + task.code) + '</h2>' +
      (data.has('condition') ? '<p>' + (topic==='it3'?task.prompt.split('\n').map((line,i,lines)=>i===lines.length-1?'<strong>'+h(line)+'</strong>':h(line)).join('\n'):h(task.prompt)) + '</p>' : '') +
      (data.has('diagram') || data.has('finalDiagram') ? '<figure>' + figure(task,data.has('finalDiagram') ? lastFrame(task) : 0) + '</figure>' : '') +
      (data.has('solution') ? given24(task) + '<h3>Доказательство</h3>' + written24(task) : '') +
      (data.has('steps') ? '<ol>' + task.steps.map(text => '<li>' + math24(text) + '</li>').join('') + '</ol>' : '') +
      (data.has('space') ? '<div class="writing-space"></div>' : '') + '</article>').join('');
    document.body.append(sheet);
    window.addEventListener('afterprint', () => sheet.remove(), { once:true });
    $('#dialog').close();
    await typeset(sheet);
    window.print();
  }

  function editPupil(edit) {
    modal(edit ? 'Профиль ученика' : 'Новый ученик', '<form data-form="' + (edit ? 'profile' : 'create') +
      '"><label>Имя<input name="name" required maxlength="100" value="' + h(edit ? record.name : '') +
      '"></label><label>Класс или группа<input name="group" maxlength="50" value="' + h(edit ? record.group : '') +
      '"></label><button class="primary">Сохранить</button></form>');
  }

  async function makeInvite() {
    const result = await api('invite');
    const links = [...addresses,location.origin].map((origin,i) => {
      const link = origin + '/#invite=' + result.token;
      return '<label>' + (i < addresses.length ? 'Для устройства в той же сети' : 'Для этого компьютера') +
        '<input type="text" readonly value="' + h(link) + '"></label><a href="' + h(link) +
        '" target="_blank" rel="noopener noreferrer">Открыть приглашение</a>';
    });
    modal('Локальные ссылки · ' + record.name,'<div class="invites"><p>Ссылки действуют до отзыва.</p>' +
      links.join('') + button('Отозвать ссылку','revoke') + '</div>');
  }

  async function githubAccess(result) {
    result??=await api('pages-access');
    const preview=new URL(result.preview,location.origin).href;
    const link=result.token ? (result.base||preview)+'#invite='+result.token : '';
    modal('Код для GitHub · ' + record.name,'<form data-form="pages"><label>Адрес GitHub Pages<input name="base" type="url" value="' +
      h(result.base) + '" placeholder="https://имя.github.io/репозиторий/"></label><button class="primary">Собрать ученический сайт</button></form>' +
      (link?'<div class="invites"><label>Код для входа<input readonly value="'+h(result.token)+'"></label><label>' +
      (result.base?'Ссылка ученика':'Ссылка для локальной проверки')+'<input readonly value="' + h(link) + '"></label>' +
      '<a href="' + h(preview+'#invite='+result.token) + '" target="_blank" rel="noopener noreferrer">Открыть ученическую сборку</a>' +
      button('Отозвать код GitHub','pages-revoke')+'</div>':'') +
      '<p class="note">Опубликуйте содержимое папки github-pages. Изменения ДЗ и отзыв кода действуют после обновления опубликованного файла assignments.json.</p>');
  }
  function showPhoto() {
    zoom = 100;
    modal('Фотография доказательства','<div class="actions photo-zoom">' + button('−','zoom-out','aria-label="Уменьшить"') +
      '<output id="zoom-value">100%</output>' + button('+','zoom-in','aria-label="Увеличить"') +
      '</div><div class="photo-view"><img src="' + h(currentPhoto || photoUrl(currentId)) + '" alt="Доказательство ученика"></div>');
    $('#dialog').classList.add('wide');
  }

  function encodePhoto(file) {
    return new Promise((resolve,reject) => {
      if (!file || file.size > 35_000_000) { reject(new Error('Выберите изображение размером до 35 МБ.')); return; }
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Формат фотографии не поддерживается браузером.')); };
      image.onload = () => {
        URL.revokeObjectURL(url);
        try {
          const ratio = Math.min(1,2100 / Math.max(image.naturalWidth,image.naturalHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1,Math.round(image.naturalWidth*ratio));
          canvas.height = Math.max(1,Math.round(image.naturalHeight*ratio));
          const context = canvas.getContext('2d');
          context.fillStyle = '#fff';
          context.fillRect(0,0,canvas.width,canvas.height);
          context.drawImage(image,0,0,canvas.width,canvas.height);
          for (const quality of [.84,.73,.60,.45]) {
            const data = canvas.toDataURL('image/jpeg',quality);
            if (data.length < 1_850_000) { resolve(data); return; }
          }
          reject(new Error('Фотография слишком большая. Выберите более компактный снимок.'));
        } catch { reject(new Error('Не удалось обработать фотографию.')); }
      };
      image.src = url;
    });
  }

  function values(formData, prefix = '') {
    return Object.fromEntries(Object.keys(filtersDefault()).map(key => [key,formData.get(prefix+key) || '']));
  }

  async function submit(form) {
    const data = new FormData(form);
    const body = Object.fromEntries(data);
    switch (form.dataset.form) {
      case 'redeem':
        await api('redeem',{ token:invite || body.code?.trim(), publicDevice:data.has('publicDevice') });
        history.replaceState(null,'',location.pathname);
        return start();
      case 'pages': return githubAccess(await api('pages-create',{base:body.base}));
      case 'create':
        pupil = (await api('create',body)).id;
        await refresh();
        $('#dialog').close();
        return render();
      case 'profile':
        await store('profile',body);
        await refresh();
        $('#dialog').close();
        return render();
      case 'filter':
        return updateFilters(form);
      case 'assign':
        await store('assign',{ trainer:topic,title:body.title, due:body.due, taskIds:data.getAll('taskIds') });
        $('#dialog').close();
        render();
        return toast('Домашнее задание назначено.');
      case 'draft':
        await store('draft',body);
        unsavedDrafts.delete(currentId);
        return toast('Черновик сохранён.');
      case 'review':
        await store('review',{ ...body, version:itemRecord(currentId).version });
        render();
        return toast('Проверка сохранена.');
      case 'print': return doPrint(data);
    }
  }

  function markTasks(ids, marked) {
    if (!teacher() || !pupil) return;
    const selection=new Set(selectedMarks());
    for (const id of ids) {
      if (marked) selection.add(id);
      else selection.delete(id);
    }
    const ordered=topicBank().filter(task=>selection.has(task.id)).map(task=>task.id);
    const previous=savedMarks();
    if (ordered.length===previous.length && ordered.every(id=>previous.includes(id))) assignmentDrafts.delete(markKey());
    else assignmentDrafts.set(markKey(),{pupil,trainer:topic,ids:ordered});
    render();
  }

  async function saveMarks() {
    const drafts = [...assignmentDrafts];
    await api('save-progress', {edits:drafts.map(([,draft])=>draft)});
    if (pupil) await refresh();
    for (const [key,draft] of drafts) {
      if (assignmentDrafts.get(key)===draft) assignmentDrafts.delete(key);
    }
    render();
    toast('Прогресс сохранён. Ученический сайт обновлён.');
  }

  async function act(control) {
    const id = control.dataset.id;
    if (frameSession && ['nav','leave-bank','bank','cards-menu','report','task'].includes(control.dataset.action)) await frameSession.queue;
    switch (control.dataset.action) {
      case 'nav':
        resetTask();
        joint=false;
        page = id;
        view = assignedScope = '';
        if (id==='math' || id==='it') topic='';
        if (pupil) await refresh();
        return render();
      case 'bank':
        if (pupil) await refresh();
        return activateBank('',id || topic || '24');
      case 'leave-bank':
        resetTask();
        joint=false;
        page = isInfo()?'it':'math';
        topic = view = assignedScope = '';
        return render();
      case 'cards-menu':
        resetTask();
        joint=false;
        view='';
        page=isInfo()?'it':'math';
        return render();
      case 'overview-works':
        topic=id;
        page='homework';
        view=assignedScope='';
        return render();
      case 'overview-report': {
        const previous=topic, previousFilters=filters;
        topic=id;
        filters=filtersDefault();
        renderReport();
        topic=previous;
        filters=previousFilters;
        return;
      }
      case 'it-open': return openIt();
      case 'pupils': return modal('Ученики',pupilPanel('pupil-modal'));
      case 'board-back':
        resetTask();
        joint=false;
        drawing=false;
        view = '';
        return render();
      case 'task': case 'pair': return openTask(id);
      case 'review-task':
        topic='24';
        filters = filtersDefault();
        assignedScope = '';
        return openTask(id);
      case 'homework': {
        const work=record?.homework.find(item=>item.id===id);
        if (!work) return;
        const trainer=assignmentTrainer(work);
        if (isInfo(trainer) && !teacher() && !work.archived) {
          topic=trainer;
          page='it';
          assignedScope=id;
          filters=filtersDefault();
          const first=topicBank().find(task=>work.taskIds.includes(task.id)&&!itEntry(task.id,id).solved) ||
            topicBank().find(task=>work.taskIds.includes(task.id));
          if (first) return openTask(first.id);
        }
        return activateBank(id,trainer);
      }
      case 'prev': return moveTask(-1);
      case 'next': return moveTask(1);
      case 'theme': case 'font':
        if(control.dataset.action==='theme') settings.dark=!settings.dark;
        else settings.font=Number(id);
        saveSettings();
        if(frameSession)frameSend(frameSession,{event:'theme',dark:settings.dark,font:settings.font});
        for(const element of document.querySelectorAll('.appearance'))element.outerHTML=appearance();
        if(view==='board')mountDrawing();
        return;
      case 'joint':
        if(!record || !filtered().length) return toast('Выберите ученика и задачу.');
        joint=true;
        return openTask(filtered()[0].id);
      case 'joint-mark': return markTasks([currentId],!selectedMarks().includes(currentId));
      case 'drawing':
        drawing=!drawing;
        return renderBoard();
      case 'undo-draw':
        drawings.get(currentId)?.pop();
        return renderBoard();
      case 'clear-draw':
        drawings.delete(currentId);
        return renderBoard();
      case 'new-pupil': return editPupil(false);
      case 'edit-pupil': return editPupil(true);
      case 'invite': return makeInvite();
      case 'pages-access': return githubAccess();
      case 'pages-revoke': return githubAccess(await api('pages-revoke'));
      case 'revoke':
        await api('revoke');
        $('#dialog').close();
        return toast('Ссылка отозвана.');
      case 'signout':
        resetTask();
        unsavedDrafts.clear();
        await api('signout');
        return start();
      case 'close': return $('#dialog').close();
      case 'report': return renderReport();
      case 'download-report': return downloadReport();
      case 'work-report': {
        const work=record?.homework.find(item=>item.id===id);
        if (!work) return;
        const previous=topic, previousFilters=filters;
        topic=assignmentTrainer(work);
        filters=filtersDefault();
        renderItReport(work);
        topic=previous;
        filters=previousFilters;
        return;
      }
      case 'print': return printForm();
      case 'assign': return assignmentForm();
      case 'assign-tags': {
        const query = values(new FormData(control.form),'assignment-');
        $('#task-assign').querySelectorAll('input').forEach(input => { input.checked = passed(topicBank().find(task=>task.id===input.value),query); });
        return;
      }
      case 'mark': return markTasks([id],!selectedMarks().includes(id));
      case 'mark-current-it':
        if (frameSession?.task) {
          const taskId=frameSession.trainer+'-'+frameSession.task;
          markTasks([taskId],!selectedMarks().includes(taskId));
          renderItSummary(frameSession);
        }
        return;
      case 'mark-many': case 'unmark-many': {
        const form=$('form[data-form="filter"]');
        if (form) filters=values(new FormData(form));
        return markTasks(filtered().map(task=>task.id),control.dataset.action==='mark-many');
      }
      case 'save-marks': return saveMarks();
      case 'it-favorite': {
        const updated=await api('it-favorite',{taskId:id,value:!record.itFavorites?.[id]});
        record=updated.record;
        return render();
      }
      case 'archive': {
        const work = record.homework.find(item => item.id === id);
        await store('archive',{ assignmentId:id, archived:!work.archived });
        return render();
      }
      case 'hint':
        await markHelper('hint');
        hintCount = Math.min(hintCount+1,byId(currentId).hints.length);
        return renderBoard();
      case 'walkthrough':
        await markHelper('walkthrough');
        step = 0;
        return renderBoard();
      case 'close-walk':
        stopSpeech();
        step = -1;
        return renderBoard();
      case 'solution':
        await markHelper('solution');
        if (speaking === 'on') { window.speech24.pause(); speaking = 'pause'; renderBoard(); }
        {
          const task=byId(currentId);
          modal('Решение целиком','<div class="full-proof24"><figure class="diagram">' + figure(task,lastFrame(task)) +
            '</figure><section>' + given24(task) + '<h3>Доказательство</h3>' + written24(task) + '</section></div>');
          $('#dialog').classList.add('wide','complete-proof');
          return typeset($('#dialog'));
        }
      case 'memo24': {
        const {facts,keys}=window.proof24;
        const cards=keys[currentId].map(key=>'<article class="given24"><h3>' + h(facts[key][0]) +
          '</h3><p>' + math24(facts[key][1]) + '</p></article>').join('');
        modal('📒 Памятка · №24','<div class="full-proof24"><figure class="diagram">' +
          figure(byId(currentId)) + '</figure><section class="memo-cards">' + cards + '</section></div>');
        $('#dialog').classList.add('wide','complete-proof');
        return typeset($('#dialog'));
      }
      case 'step-prev': case 'step-next': {
        const wasPlaying = speaking === 'on';
        stopSpeech();
        step += control.dataset.action === 'step-prev' ? -1 : 1;
        return wasPlaying ? play(340) : renderBoard();
      }
      case 'speak':
        if(step<0){step=0;play(340);return markHelper('walkthrough');}
        return play(340);
      case 'pause':
        window.speech24.pause();
        speaking = 'pause';
        return renderBoard();
      case 'resume':
        speaking = 'on';
        renderBoard();
        return window.speech24.resume();
      case 'stop':
        stopSpeech();
        return renderBoard();
      case 'favorite':
        await store('favorite',{ value:!itemRecord(currentId).favorite });
        return renderBoard();
      case 'photo': return showPhoto();
      case 'zoom-in': case 'zoom-out':
        zoom = Math.min(400,Math.max(100,zoom + (control.dataset.action === 'zoom-in' ? 50 : -50)));
        $('#zoom-value').value = zoom + '%';
        $('.photo-view img').style.width = zoom + '%';
        return;
      case 'choose-photo': return $('#pick-photo').click();
      case 'camera': return $('#take-photo').click();
      case 'delete-photo':
        if (currentPhoto) { currentPhoto = ''; return renderBoard(); }
        return modal('Удалить фотографию?', '<p>Отправленная фотография будет удалена, а статус изменится на «Не приступал».</p><div class="actions">' +
          button('Удалить','confirm-delete','','primary') + button('Отмена','close') + '</div>');
      case 'confirm-delete':
        await store('remove-photo',{ version:itemRecord(currentId).version });
        $('#dialog').close();
        return renderBoard();
      case 'submit-photo': {
        const order = filtered().map(item => item.id);
        const after = order.slice(order.indexOf(currentId)+1);
        await store('submit',{ photo:currentPhoto, version:itemRecord(currentId).version });
        const eligible = new Set(filtered().map(item => item.id));
        const nextId = after.find(id => eligible.has(id));
        if (nextId) openTask(nextId);
        else { currentPhoto = ''; renderBoard(); }
        return toast('Доказательство отправлено на проверку.');
      }
    }
  }

  async function run(operation, control) {
    if (activeRequest) return;
    activeRequest = true;
    if (control) control.disabled = true;
    try { await operation(); }
    catch (error) {
      toast(error.message || 'Не удалось выполнить действие.');
    } finally {
      activeRequest = false;
      if (control?.isConnected) control.disabled = false;
    }
  }

  document.addEventListener('click', event => {
    const control = event.target.closest('[data-action]');
    if (!control) return;
    if (['choose-photo','camera','speak','pause','resume','stop','step-prev','step-next'].includes(control.dataset.action)) {
      if (!activeRequest) act(control).catch(error => toast(error.message));
      return;
    }
    run(() => act(control),control);
  });
  document.addEventListener('submit', event => {
    const form = event.target.closest('[data-form]');
    if (!form) return;
    event.preventDefault();
    run(() => submit(form),event.submitter);
  });
  document.addEventListener('change', event => {
    const input = event.target;
    if (input.id === 'pupil' || input.id === 'pupil-modal') {
      run(async () => {
        pupil = input.value;
        assignedScope = '';
        view='';
        await refresh();
        if ($('#dialog').open) $('#dialog').close();
        render();
      });
    }
    if (input.id === 'voice-auto') { settings.auto = input.checked; saveSettings(); }
    if (input.matches('select') && input.closest('form[data-form="filter"]')) updateFilters(input.form);
    if (['pick-photo','take-photo'].includes(input.id) && input.files[0]) {
      const id = currentId;
      run(async () => {
        const encoded = await encodePhoto(input.files[0]);
        if (currentId !== id) return;
        currentPhoto = encoded;
        renderBoard();
      });
    }
  });
  document.addEventListener('input', event => {
    if (event.target.name==='query' && event.target.closest('form[data-form="filter"]')) updateFilters(event.target.form);
    if (event.target.closest('form[data-form="draft"]')) unsavedDrafts.set(currentId,event.target.value);
    if (event.target.id !== 'voice-speed') return;
    settings.speed = Number(event.target.value);
    $('#speed-value').textContent = String(settings.speed).replace('.',',') + '×';
    saveSettings();
    if (speaking) window.speech24.rate(settings.speed);
  });
  window.addEventListener('pagehide',stopSpeech);

  async function start() {
    invite = new URLSearchParams(location.hash.slice(1)).get('invite') || '';
    teacherView = new URLSearchParams(location.search).get('view') === 'teacher';
    const response=pages?null:await fetch('/api/session' + (teacherView ? '?view=teacher' : ''));
    if (response&&!response.ok) throw new Error('Не удалось открыть кабинет.');
    const session=pages?await pages.session():await response.json();
    role = session.role;
    addresses = session.addresses;
    pupil = session.studentId || '';
    if (teacher() && !invite && !teacherView) {
      teacherView = true;
      history.replaceState(null,'','/?view=teacher');
    }
    if (bank.length === 0) {
      const files=['bank24.json',...['it1','it2','it3'].map(id=>id+'-catalog.json')];
      const banks=await Promise.all(files.map(async file=>{
        const response=await fetch(file);
        if(!response.ok)throw new Error('Банк задач недоступен.');
        return response.json();
      }));
      [bank,infoBanks.it1,infoBanks.it2,infoBanks.it3]=banks;
    }
    page = 'math';
    topic = view = assignedScope = '';
    filters = filtersDefault();
    if (role && !invite) await refresh();
    render();
  }

  start().catch(error => { $('#main').innerHTML = '<p class="card empty">' + h(error.message) + '</p>'; });
})();

