(() => {
  if (parent === window) return;
  const channel = new URLSearchParams(location.hash.slice(1)).get('session');
  if (!channel) return;
  const number = Number(document.body.dataset.number);
  const cipher = number === 2;
  const initial = cipher ? def() : structuredClone(S);
  let ready = false, preview = false, sequence = 0, last;
  const pending = new Map();
  const taskKey = n => cipher ? TASKS[n - 1].id : String(n);
  const current = () => cipher ? TASKS.findIndex(t => t.id === S.cur) + 1 : parseInt(S.cur);
  const tell = message => parent.postMessage({...message, type:'oge-it1',channel},location.origin);
  function event(name, details) {
    if (!ready || preview) return;
    const request = ++sequence;
    pending.set(request, {name,details});
    tell({event:name,request,details});
  }
  function moved() {
    if (!ready) return;
    const id = S.view === 'task' ? current() : null;
    if (id === last) return;
    last = id;
    tell({event:'move',details:{taskId:id}});
    if (id) event('visit',{taskId:id});
  }
  const originalRender = render;
  render = function(...args) { originalRender(...args); moved(); };
  const originalCheck = check;
  check = function(src) {
    const id = current(), key = S.cur, value = $(src === 'b' ? 'bans' : 'ans').value.trim();
    const correct = cipher ? cur().ans.split('|').some(a => norm(a) === norm(value)) : nz(value) === nz(getT(key).ans);
    originalCheck(src);
    if (!value) return;
    if (cipher && correct && S.treePenalty?.[key]) return;
    if (!cipher && (key.endsWith('a') || (correct && dn(key).hint))) {
      if (key.endsWith('a') && correct) event('answer',{taskId:id,value:String(PT[id-1].ans)});
      return;
    }
    event('answer',{taskId:id,value:correct ? String(cipher ? cur().ans.split('|')[0] : getT(key).ans) : value});
  };
  if (cipher) {
    const penalty = checkPenalty;
    checkPenalty = function() {
      const t=cur(), id=current(), value=t.ans.split('|')[0];
      penalty();
      if (S.done[t.id]) event('answer',{taskId:id,value});
    };
  }
  function observe(name, handler) {
    const original = window[name];
    if (typeof original !== 'function') return;
    window[name] = function(...args) {
      handler(...args);
      return original.apply(this,args);
    };
  }
  for (const [fn,value] of (cipher ? [['showHint','hint'],['taskSolve','solution']] : [['hint','hint'],['solveTask','solution']])) {
    observe(fn,()=>event('helper',{taskId:current(),value}));
  }
  if (cipher) observe('openTree',key=>{if (/^[tb]_/.test(key)) event('helper',{taskId:current(),value:'hint'});});
  observe(cipher?'skipTask':'skip',()=>event('skip',{taskId:current()}));
  observe('pick',(index,pick)=>{if(S.te[index]===undefined)event('quiz',{section:'it'+number,index,pick});});
  function appearance(message) {
    S.theme=message.dark?'dark':'light';
    document.documentElement.dataset.theme=S.theme;
    document.documentElement.style.setProperty('--cabinet-scale',String((message.font || 100)/100));
  }
  window.addEventListener('message',e=>{
    const m=e.data;
    if(e.source!==parent || e.origin!==location.origin || m?.type!=='oge-it1-cabinet' || m.channel!==channel)return;
    if(m.event==='result'){
      const failed=pending.get(m.request);
      pending.delete(m.request);
      if(m.error && failed)tell({event:'notice',text:m.error});
      return;
    }
    if(m.event==='theme'){appearance(m);return;}
    if(m.event!=='init' || ready)return;
    preview=m.preview;
    window.cabinetIds=m.ids;
    window.cabinetStore=['oge',number,m.profile || 'teacher',m.scope || 'practice',preview?'preview':'student'].join(':');
    let cached={};
    try{cached=JSON.parse(localStorage.getItem(cabinetStore)||'{}');}catch{}
    S=Object.assign(structuredClone(initial),cached,{name:m.name,hwOn:false,assign:null});
    for(const [id,entry] of Object.entries(m.progress.tasks)){
      const key=taskKey(Number(id));
      if(cipher){
        if(entry.solved)S.done[key]=1;
        if(entry.skipped)S.skip[key]=1;
        if(entry.helpers?.hint)S.hint[key]=entry.helpers.hint;
        if(entry.errors)S.err[key]=entry.errors;
      }else{
        const state=dn(key);
        if(entry.solved)state.ok=true;
        if(entry.skipped)state.skip=true;
        if(entry.helpers?.hint || entry.helpers?.solution)state.hint=true;
      }
    }
    for(const [i,answer] of Object.entries(m.progress.quiz?.['it'+number] || {}))S.te[i]=answer.pick;
    S.cur=taskKey(m.task || m.ids[0]);
    S.view=m.task?'task':'theory';
    appearance(m);
    ready=true;
    document.documentElement.classList.add('embedded');
    render();
  });
  tell({event:'ready'});
})();

