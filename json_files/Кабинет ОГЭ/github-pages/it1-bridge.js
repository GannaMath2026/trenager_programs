'use strict';
const channel = new URLSearchParams(location.hash.slice(1)).get('session');
const pending = new Map();
let sequence = 0;
let ready = false;
let busyAnswer = false;
let lastTask = null;
const visitedTasks = new Set();

function tell(message) {
  parent.postMessage({ ...message, type:'oge-it1', channel },location.origin);
}

function cabinetEvent(event, details = {}) {
  if (S.preview) return Promise.resolve(null);
  const request = ++sequence;
  return new Promise((resolve,reject) => {
    const timer=setTimeout(() => {
      pending.delete(request);
      reject(new Error('Кабинет не ответил. Повторите действие.'));
    },12000);
    pending.set(request,{resolve,reject,timer});
    tell({ event, details, request });
  });
}

function noteHelper(value) {
  cabinetEvent('helper',{ taskId:S.cur, value }).catch(error => tell({ event:'notice', text:error.message }));
}

function changeTheme() {
  tell({ event:'theme', dark:S.theme==='dark' });
}

const setTrainerTheme=toggleTheme;
toggleTheme=()=>{setTrainerTheme();changeTheme();};
const renderTrainer=render;
render=()=>{
  renderTrainer();
  const taskId=S.view==='task'?S.cur:null;
  if (taskId===lastTask) return;
  lastTask=taskId;
  tell({event:'move',details:{taskId}});
  if (!taskId) return;
  if (S.preview || visitedTasks.has(taskId)) return;
  visitedTasks.add(taskId);
  cabinetEvent('visit',{taskId}).catch(error=>{
    visitedTasks.delete(taskId);
    tell({event:'notice',text:error.message});
  });
};

window.addEventListener('message',event => {
  const message=event.data;
  if (event.source!==parent || event.origin!==location.origin || message?.type!=='oge-it1-cabinet' || message.channel!==channel) return;
  if (message.event==='theme') {
    S.theme=message.dark?'dark':'light';
    document.documentElement.dataset.theme=S.theme;
    return;
  }
  if (message.event==='result') {
    const item=pending.get(message.request);
    if (!item) return;
    clearTimeout(item.timer);
    pending.delete(message.request);
    if (message.error) item.reject(new Error(message.error));
    else item.resolve(message.result);
    return;
  }
  if (message.event!=='init' || ready) return;
  ready=true;
  S.name=message.name;
  S.preview=message.preview;
  S.assign=message.ids;
  S.hw=message.title;
  S.theme=message.dark?'dark':'light';
  for (const [id,entry] of Object.entries(message.progress.tasks || {})) {
    S.done[id]=!!entry.solved;
    S.attempts[id]=entry.errors || 0;
    S.hintUsed[id]=!!entry.helpers?.hint;
    S.hintLvl[id]=entry.helpers?.hint || 0;
    S.theoryUsed[id]=!!entry.helpers?.theory;
    S.skipped[id]=!!entry.skipped;
    S.answers[id]=entry.answer || '';
    S.visited[id]=!!entry.visited;
    if (entry.visited) visitedTasks.add(Number(id));
  }
  S.tq=message.progress.quiz || {};
  S.cur=message.task || S.assign[0];
  S.sec=SEC_OF[S.cur];
  S.view=message.task?'task':'lecture';
  render();
});

function calc(expression,resultId) {
  S.scratch[S.cur]??={};
  const entry=S.scratch[S.cur];
  entry.expr=expression;
  const compact=expression.replace(/\s/g,'').replace(/,/g,'.');
  const tokens=compact.match(/\d+(?:\.\d+)?|[+*/()-]/g)||[];
  let index=0;
  function atom() {
    const token=tokens[index++];
    if (token==='(') {
      const value=sum();
      if (tokens[index++]!==')') throw new Error('Скобки');
      return value;
    }
    if (token==='-') return -atom();
    if (token==='+') return atom();
    if (!token || !/^\d/.test(token)) throw new Error('Число');
    return Number(token);
  }
  function product() {
    let value=atom();
    while (tokens[index]==='*'||tokens[index]==='/') {
      const op=tokens[index++], right=atom();
      value=op==='*'?value*right:value/right;
    }
    return value;
  }
  function sum() {
    let value=product();
    while (tokens[index]==='+'||tokens[index]==='-') {
      const op=tokens[index++], right=product();
      value=op==='+'?value+right:value-right;
    }
    return value;
  }
  entry.res='—';
  if (compact.length<=120 && tokens.join('')===compact) {
    try {
      const value=sum();
      if (index===tokens.length && Number.isFinite(value)) entry.res=String(Number(value.toFixed(8)));
    } catch {}
  }
  $(resultId).textContent=entry.res;
}

async function check(src) {
  const taskId=S.cur, input=$(src==='b'?'bAns':'ans');
  const value=input?.value.trim();
  if (!value || busyAnswer || S.done[taskId]) return;
  busyAnswer=true;
  const feedback=() => $(src==='b'?'bFb':'fb');
  try {
    const result=await cabinetEvent('answer',{taskId,value});
    const answer=task(taskId).a;
    const n=Number(value.replace(',','.')), a=Number(answer);
    const correct=result?.correct ?? (norm(value)===norm(answer) || Number.isFinite(a)&&Number.isFinite(n)&&Math.abs(n-a)<.01);
    S.answers[taskId]=value;
    S.attempts[taskId]=result?.entry?.errors ?? ((S.attempts[taskId]||0)+(correct?0:1));
    if (correct) { S.done[taskId]=true; S.skipped[taskId]=false; }
    if (S.cur!==taskId) return;
    if (correct) {
      if (src==='b') { saveImg(); renderBoard(); }
      render();
      setTimeout(() => {
        if (S.cur===taskId && S.view==='task') {
          if ($('board').classList.contains('show')) bnav(1);
          else nav(1);
        }
      },1300);
    } else {
      renderSide();
      if (feedback()) feedback().textContent='Пока неверно. Проверь расчёт и попробуй ещё раз.';
    }
  } catch (error) {
    if (S.cur===taskId && feedback()) feedback().textContent=error.message;
  } finally { busyAnswer=false; }
}

async function skipTask(board) {
  const taskId=S.cur;
  if (S.done[taskId] || busyAnswer) return;
  try {
    await cabinetEvent('skip',{taskId});
    S.skipped[taskId]=true;
    if (S.cur===taskId) board?bnav(1):nav(1);
  } catch (error) { tell({event:'notice',text:error.message}); }
}

async function tpick(index,pick) {
  const section=sec(), previous=S.tq[section.id]?.[index];
  if (previous?.ok || busyAnswer) return;
  busyAnswer=true;
  try {
    const result=await cabinetEvent('quiz',{section:section.id,index,pick});
    const ok=pick===section.tests[index].a;
    S.tq[section.id]??={};
    S.tq[section.id][index]=result?.entry || {pick,ok,tries:(previous?.tries||0)+1,first:previous?.first??ok};
    S.tskip[section.id]=false;
    if (S.sec===section.id && S.view==='test') { renderTest(); renderSide(); }
  } catch (error) { tell({event:'notice',text:error.message}); }
  finally { busyAnswer=false; }
}

if (channel && self!==parent) tell({event:'ready'});
else $('view').textContent='Откройте тренажёр из кабинета ОГЭ.';
