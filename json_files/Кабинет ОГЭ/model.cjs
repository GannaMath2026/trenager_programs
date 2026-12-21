'use strict';
const bank = require('./dist/bank24.json');
const tasks = new Set(bank.map(task => task.id));
const it1 = require('./it1-keys.json');
const itHelpers = new Set(['hint','theory','solution']);
const taskSets = { '24':tasks, ...Object.fromEntries(['it1','it2','it3'].map(id=>[id,new Set(Object.keys(it1.keys).filter(key=>key.startsWith(id+'-')))])) };
const reviewStatuses = new Set(['accepted', 'revision']);
const helpers = new Set(['hint', 'walkthrough', 'solution']);
const photoPattern = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const clean = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';

function assert(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}

function project(student) {
  const { id, name, group, homework, records } = student;
  return { id, name, group, homework, itProgress:student.itProgress || {}, itFavorites:student.itFavorites || {}, records: Object.fromEntries(Object.entries(records).map(([key, entry]) => {
    const { photo, ...record } = entry;
    return [key, { ...record, hasPhoto: !!photo }];
  })) };
}

function editProfile(student, data) {
  const name = clean(data.name, 100);
  assert(name, 'Укажите имя ученика.');
  Object.assign(student, { name, group: clean(data.group, 50) });
}

function updateIt(student, role, data, now) {
  const { action, taskId } = data;
  assert(role==='student','Тренировка учителя не записывается ученику.',403);
  if (action==='it-favorite') {
    assert(Object.hasOwn(it1.keys,taskId),'Задача не найдена.',404);
    const favorites=student.itFavorites??={};
    if (data.value) favorites[taskId]=true;
    else delete favorites[taskId];
    return {};
  }
  const work=data.assignmentId && student.homework.find(item=>item.id===data.assignmentId && ['it1','it2','it3'].includes(item.trainer));
  assert(!data.assignmentId || work && !work.archived,'Эта работа закрыта или недоступна.',409);
  const progress=(student.itProgress??={})[work?.id || 'practice']??={tasks:{},quiz:{}};
  if (action==='it-quiz') {
    const { section,index,pick }=data;
    const key=Object.hasOwn(it1.quiz,section) ? it1.quiz[section] : null;
    assert(key && Number.isInteger(index) && index>=0 && index<key.length && Number.isInteger(pick) && pick>=0 && pick<3,
      'Вопрос теста не найден.');
    const quiz=progress.quiz[section]??={};
    const previous=quiz[index];
    if (previous?.ok) return {entry:previous};
    const ok=pick===key[index];
    const entry=quiz[index]={pick,ok,tries:(previous?.tries||0)+1,first:previous?.first??ok};
    return {entry};
  }
  assert(Object.hasOwn(it1.keys,taskId) && (!work || work.taskIds.includes(taskId)),'Задача недоступна.',404);
  const entry=progress.tasks[taskId]??={errors:0,helpers:{},visited:true};
  if (action==='it-visit') return {entry};
  if (action==='it-helper') {
    assert(itHelpers.has(data.value),'Помощник не найден.');
    entry.helpers[data.value]=(entry.helpers[data.value]||0)+1;
    return {entry};
  }
  if (action==='it-skip') {
    if (!entry.solved) entry.skipped=true;
    return {entry};
  }
  assert(action==='it-answer','Действие недоступно.',403);
  if (entry.solved) return { entry,correct:true };
  const answer=clean(data.value,200);
  assert(answer,'Введите ответ.');
  const normalize=value=>value.normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
  const key=it1.keys[taskId];
  const given=Number(answer.replace(',','.')), target=Number(key);
  const correct=normalize(answer)===normalize(key) || Number.isFinite(target) && Number.isFinite(given) && Math.abs(given-target)<.01;
  entry.answer=answer;
  if (correct) {
    entry.solved=true;
    entry.skipped=false;
    entry.solvedAt=now;
  } else entry.errors++;
  return {entry,correct};
}

function update(student, role, data, now = Date.now()) {
  const { action, taskId } = data;
  if (['it-answer','it-helper','it-quiz','it-skip','it-favorite','it-visit'].includes(action)) return updateIt(student,role,data,now);
  if (role === 'teacher') {
    if (action === 'profile') return editProfile(student, data);
    if (action === 'assign' || action==='marked-assignment') {
      const taskIds = Array.isArray(data.taskIds) ? [...new Set(data.taskIds)] : [];
      const trainer=data.trainer || '24';
      assert(Object.hasOwn(taskSets,trainer) && taskIds.every(id=>taskSets[trainer].has(id)), 'Выберите задачи для ДЗ.');
      assert(!data.due || /^\d{4}-\d{2}-\d{2}$/.test(data.due), 'Проверьте срок сдачи.');
      const marked=action==='marked-assignment';
      const current=marked && student.homework.find(item=>!item.archived && item.marked && (item.trainer || '24')===trainer);
      if (current) {
        if (taskIds.length) current.taskIds=taskIds;
        else current.archived=true;
        return;
      }
      if (marked && !taskIds.length) return;
      assert(taskIds.length,'Выберите задачи для ДЗ.');
      student.homework.unshift({
        id: require('node:crypto').randomUUID(), title: clean(data.title, 120) || ({it1:'Кодирование текста №1',it2:'Расшифровка сообщений №2',it3:'Логические выражения №3'}[trainer] || 'Доказательства №24'),
        taskIds, trainer, marked, due: data.due || '', createdAt: now, archived: false
      });
      return;
    }
    if (action === 'archive') {
      const assignment = student.homework.find(item => item.id === data.assignmentId);
      assert(assignment, 'Работа не найдена.', 404);
      assignment.archived = !!data.archived;
      return;
    }
  }
  assert(tasks.has(taskId), 'Задача не найдена.', 404);
  const entry = student.records[taskId] ??= { status: 'new', version: 0 };
  if (role === 'teacher') {
    assert(action === 'review', 'Действие недоступно.', 403);
    assert(entry.photo && entry.version === data.version, 'Фотография изменилась. Откройте свежую работу.', 409);
    assert(reviewStatuses.has(data.status) || data.status === 'pending', 'Выберите статус.');
    entry.status = data.status;
    entry.comment = clean(data.comment, 3000);
    entry.reviewedAt = now;
    return;
  }
  if (action === 'favorite') { entry.favorite = !!data.value; return; }
  if (action === 'draft') { entry.draft = clean(data.value, 8000); return; }
  if (action === 'helper') {
    assert(helpers.has(data.value), 'Помощник не найден.');
    const used = entry.helpers ??= {};
    used[data.value] = (used[data.value] || 0) + 1;
    return;
  }
  assert(action === 'submit' || action === 'remove-photo', 'Действие недоступно.', 403);
  assert(entry.version === data.version, 'Фотография изменилась. Обновите задачу.', 409);
  if (action === 'submit') {
    assert(typeof data.photo === 'string' && data.photo.length <= 1_850_000 && photoPattern.test(data.photo),
      'Выберите фотографию в формате JPEG.');
    const bytes = Buffer.from(data.photo.slice(23), 'base64');
    assert(bytes.length > 4 && bytes[0] === 255 && bytes[1] === 216 && bytes.at(-2) === 255 && bytes.at(-1) === 217,
      'Файл не является фотографией JPEG.');
    entry.photo = data.photoKey;
    entry.status = 'pending';
    entry.submittedAt = now;
    entry.submissions = (entry.submissions || 0) + 1;
    entry.version += 1;
    return bytes;
  } else {
    delete entry.photo;
    entry.status = 'new';
  }
  entry.version += 1;
}

module.exports = { assert, editProfile, project, update };
