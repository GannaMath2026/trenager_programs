(() => {
  const accessKey='oge-pages-session';
  const url=relative=>new URL(relative,location.href);
  const encoder=new TextEncoder(), decoder=new TextDecoder();
  const digest=async text=>new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(text)));
  const hex=bytes=>Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
  const unbase=value=>Uint8Array.from(atob(value),char=>char.charCodeAt(0));
  let identity=null, progress={}, identityKey='', keys;

  async function login(token, shared) {
    if(!/^[a-f0-9]{64}$/.test(token)||!crypto.subtle) throw new Error('Вход доступен по коду учителя на странице GitHub Pages.');
    const response=await fetch(url('assignments.json'),{cache:'no-store'});
    if(!response.ok)throw new Error('Назначения пока не опубликованы.');
    const manifest=await response.json();
    identityKey=hex(await digest('oge-pages-id:'+token));
    const item=manifest.pupils?.[identityKey];
    if(!item)throw new Error('Доступ отозван или назначение ещё не опубликовано.');
    const key=await crypto.subtle.importKey('raw',await digest('oge-pages-key:'+token),'AES-GCM',false,['decrypt']);
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:unbase(item.iv)},key,unbase(item.data));
    identity=JSON.parse(decoder.decode(bytes));
    try { progress=JSON.parse(localStorage.getItem('oge-pages-work:'+identityKey)||'{}'); } catch { progress={}; }
    sessionStorage.setItem(accessKey,JSON.stringify({token,shared:!!shared}));
  }
  function project() {
    return {...identity,records:progress.records||{},itProgress:progress.itProgress||{},itFavorites:progress.itFavorites||{}};
  }
  function save() {
    const session=JSON.parse(sessionStorage.getItem(accessKey)||'{}');
    if(!session.shared)localStorage.setItem('oge-pages-work:'+identityKey,JSON.stringify(progress));
  }
  async function session(){
    const entry=JSON.parse(sessionStorage.getItem(accessKey)||'null');
    if(!identity&&entry){
      try{await login(entry.token,entry.shared);}
      catch{sessionStorage.removeItem(accessKey);identity=null;}
    }
    return identity?{role:'student',studentId:identity.id,addresses:[]}:{role:'',addresses:[]};
  }
  async function call(action,data) {
    if(action==='redeem'){await login(data.token,data.publicDevice);return {};}
    if(action==='signout'){sessionStorage.removeItem(accessKey);identity=null;progress={};return {};}
    if(!identity)throw new Error('Войдите по ссылке учителя.');
    if(action==='read')return project();
    const {taskId,value}=data;
    if(action==='it-favorite'){
      (progress.itFavorites??={})[taskId]=!!value;
      save();return {record:project(),outcome:{}};
    }
    if(action.startsWith('it-')){
      const work=data.assignmentId&&identity.homework.find(item=>item.id===data.assignmentId&&['it1','it2','it3'].includes(item.trainer));
      if(data.assignmentId&&!work)throw new Error('ДЗ больше не доступно.');
      const store=(progress.itProgress??={})[work?.id||'practice']??={tasks:{},quiz:{}};
      keys??=await (await fetch(url('it1-keys.json'))).json();
      let entry,correct;
      if(action==='it-quiz'){
        const {section,index,pick}=data;
        const correctPick=keys.quiz[section]?.[index];
        if(correctPick==null)throw new Error('Вопрос недоступен.');
        const answers=store.quiz[section]??={};
        const prev=answers[index];
        correct=pick===correctPick;
        entry=prev?.ok?prev:answers[index]={pick,ok:correct,tries:(prev?.tries||0)+1,first:prev?.first??correct};
      }else{
        if(!Object.hasOwn(keys.keys,taskId)||work&&!work.taskIds.includes(taskId))throw new Error('Задача недоступна.');
        entry=store.tasks[taskId]??={visited:true,errors:0,helpers:{}};
        if(action==='it-skip'&&!entry.solved)entry.skipped=true;
        if(action==='it-helper')entry.helpers[value]=(entry.helpers[value]||0)+1;
        if(action==='it-answer'){
          const normalize=text=>String(text).normalize('NFKC').trim().toLocaleLowerCase('ru').replace(/ё/g,'е');
          const answer=keys.keys[taskId], n=Number(String(value).replace(',','.')), target=Number(answer);
          correct=entry.solved||normalize(value)===normalize(answer)||Number.isFinite(n)&&Number.isFinite(target)&&Math.abs(n-target)<.01;
          if(!entry.solved){entry.answer=value;if(correct){entry.solved=true;entry.skipped=false;}else entry.errors++;}
        }
      }
      save();return {record:project(),outcome:{entry,correct}};
    }
    if(!['favorite','draft','helper'].includes(action))throw new Error('Это действие доступно в локальном кабинете.');
    const entry=(progress.records??={})[taskId]??={status:'new',version:0};
    if(action==='favorite')entry.favorite=!!value;
    if(action==='draft')entry.draft=String(value).slice(0,8000);
    if(action==='helper'){const helpers=entry.helpers??={};helpers[value]=(helpers[value]||0)+1;}
    save();return project();
  }
  window.OGEPages={session,call};
})();
