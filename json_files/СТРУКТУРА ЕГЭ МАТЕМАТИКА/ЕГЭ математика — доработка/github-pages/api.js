(() => {
  let pages=document.documentElement.dataset.cabinetMode==='pages'||window.EGE_PAGES===true;
  let local = !pages&&['127.0.0.1','localhost','[::1]'].includes(location.hostname);
  const localKey = 'ege-part1-local-v1';
  const sessionKey = 'ege-part1-session';
  const mailKey = 'ege-part1-email';
  const config = window.EGE_FIREBASE;
  const firebaseConfigured=Boolean(config?.firebase?.apiKey&&config.firebase.projectId);
  const pageSession='ege-part1-page-code:'+location.pathname.replace(/index\.html$/,'');
  const pagesData=window.EGE_PAGES_DATA;
  const assetsVersion=new URL(document.currentScript.src).search;
  let model, auth, sdk, invoke, firebaseDb, fsApi;
  let identity;
  let published,geometryReviews={};
  let publishedKey;
  let practice;
  const practiceSession = localKey + ':practice';
  const practiceKey = practiceSession + ':progress';

  function startPractice() {
    let apps = {};
    try { apps = JSON.parse(localStorage.getItem(practiceKey) || '{}') || {}; } catch {}
    practice = {info:{id:'guest-practice',name:'Свободная тренировка'},apps,bank:{},permissions:{}};
    sessionStorage.setItem(practiceSession,'yes');
    return identity = {role:'student',studentId:practice.info.id,practice:true};
  }

  function script(src) {
    return new Promise((resolve,reject)=>{
      const tag=Object.assign(document.createElement('script'),{src,onload:resolve,onerror:()=>reject(new Error('Не удалось загрузить локальные данные.'))});
      document.head.append(tag);
    });
  }
  function seed() {
    const masha=model.profile({name:'Маша Петрова',login:'Маша-17',group:'11А'},'sample-masha');
    const iliya=model.profile({name:'Илья Соколов',login:'Илья-28',group:'11Б'},'sample-ilya');
    return {profiles:{[masha.id]:masha,[iliya.id]:iliya},apps:{},teacherFavorites:{}};
  }
  let localSnapshot;
  function openLocal(readOnly=false) {
    const raw=localStorage.getItem(localKey);
    if(raw){
      if(readOnly&&localSnapshot?.raw===raw)return localSnapshot.db;
      const db=JSON.parse(raw);
      // Writers always own a private copy. A failed save cannot change the snapshot.
      localSnapshot=readOnly?{raw,db}:undefined;
      return db;
    }
    const db=seed();
    localStorage.setItem(localKey,JSON.stringify(db));
    localSnapshot=undefined;
    return db;
  }
  async function setIdentity() {
    if(local) {
      identity=JSON.parse(sessionStorage.getItem(sessionKey)||'null');
    } else {
      identity=auth.currentUser?(await invoke({action:'identity'})).data:null;
    }
    return identity;
  }
  function cacheIdentity(value) {
    identity=value;
    if(value) sessionStorage.setItem(sessionKey,JSON.stringify(value));else sessionStorage.removeItem(sessionKey);
    return value;
  }
  async function start() {
    if(location.protocol==='file:'){
      throw new Error('Для кабинета учителя запустите «Открыть тренажёры.cmd». Для ученического кабинета откройте ссылку GitHub Pages или проверьте его через локальный сервер.');
    }
    if(!pages&&!firebaseConfigured&&(!local||!Object.hasOwn(window,'EGE_FIREBASE'))){
      // An older cached index can lack the GitHub Pages marker.
      try{
        const response=await fetch('assignments.json',{cache:'no-cache'});
        const data=response.ok&&await response.json();
        if(data?.version===1&&data.pupils){pages=true;local=false;}
      }catch{}
    }
    if(local||pages){
      await script('lazy/model.js'+assetsVersion);
      model=window.PlatformModel;
      if(pages){
        const code=sessionStorage.getItem(pageSession);
        if(!code)return sessionStorage.getItem(practiceSession)?startPractice():null;
        try{return await openPublished(code);}catch{sessionStorage.removeItem(pageSession);return null;}
      }
      return await setIdentity() || (sessionStorage.getItem(practiceSession)?startPractice():null);
    }
    if(!firebaseConfigured){
      throw new Error('По этому адресу нет готовой сборки GitHub Pages. Опубликуйте содержимое папки github-pages, включая index.html и assignments.json.');
    }
    const sdkUrl=name=>'https://www.gstatic.com/firebasejs/'+config.sdkVersion+'/firebase-'+name+'.js';
    const [appApi,authApi,functions,firestore]=await Promise.all(['app','auth','functions','firestore'].map(name=>import(sdkUrl(name))));
    sdk=authApi;
    const app=appApi.initializeApp(config.firebase);
    fsApi=firestore;
    firebaseDb=firestore.getFirestore(app);
    auth=sdk.getAuth(app);
    invoke=functions.httpsCallable(functions.getFunctions(app,config.region),'part1');
    await auth.authStateReady();
    if(sdk.isSignInWithEmailLink(auth,location.href)){
      const email=localStorage.getItem(mailKey);
      if(!email) return {confirmEmail:true};
      return finishEmail(email);
    }
    try{
      const user=await setIdentity();
      if(user||!sessionStorage.getItem(practiceSession))return user;
      return window.PlatformAPI.practice();
    }catch{await sdk.signOut(auth);return null;}
  }
  async function pupil(name,shared) {
    if(pages)return openPublished(name);
    if(local){
      const db=openLocal();
      const p=Object.values(db.profiles).find(person=>model.loginKey(person.login)===model.loginKey(name));
      if(!p) throw new Error('Такого имени нет. Проверьте имя, которое выдал учитель.');
      return cacheIdentity({role:'student',studentId:p.id});
    }
    await sdk.setPersistence(auth,shared?sdk.browserSessionPersistence:sdk.browserLocalPersistence);
    let response;
    try{response=await invoke({action:'pupil-login',name});}
    catch(error){if(error.code==='functions/permission-denied') throw new Error('Проверьте имя для входа, которое выдал учитель.');throw error;}
    await sdk.signInWithCustomToken(auth,response.data.token);
    return setIdentity();
  }
  async function openPublished(code){
    const response=await fetch('assignments.json',{cache:'no-cache'});
    if(!response.ok)throw new Error('Пока нет опубликованных назначений.');
    const index=await response.json();
    const payload=index.version===1&&await pagesData.open(index,code);
    if(!payload)throw new Error('Проверьте код, который выдал учитель. Новый код работает после публикации кабинета учителем.');
    published=payload;
    publishedKey='ege-pupil-progress:'+location.pathname.replace(/index\.html$/,'')+':'+payload.info.id;
    try{
      const cached=JSON.parse(localStorage.getItem(publishedKey)||'{}');
      for(const [number,old] of Object.entries(cached)){
        const active=(published.apps[number] ||= model.empty());
        if(!old||typeof old!=='object')continue;
        for(const field of ['practice','favorites','manualSolved','personalHomework'])
          active[field]={...active[field],...old[field]};
        for(const work of active.works){
          const saved=old.works?.find(w=>w.id===work.id);
          if(!saved)continue;
          for(const row of work.items){
            const copy=saved.items.find(i=>i.id===row.id&&i.taskId===row.taskId&&i.variant===row.variant&&i.nativeRevision===row.nativeRevision);
            if(copy?.touchedAt&&!row.done)Object.assign(row,{done:copy.done,wrong:copy.wrong,hints:copy.hints,answers:copy.answers,touchedAt:copy.touchedAt,selfReviewed:copy.selfReviewed,usedFormula:copy.usedFormula,usedSolution:copy.usedSolution});
          }
          const origins=new Set(work.items.map(row=>row.id));
          const penalties=saved.items.filter(row=>row.penaltyOf&&origins.has(row.penaltyOf)&&!work.items.some(i=>i.id===row.id));
          work.items.push(...penalties);
          if(work.items.length&&work.items.every(row=>row.done))work.state=work.kind==='review'?'archived':'done';
        }
      }
    }catch{}
    sessionStorage.setItem(pageSession,code);
    identity={role:'student',studentId:payload.info.id};
    return identity;
  }
  async function google() {
    if(local) return cacheIdentity({role:'teacher'});
    await sdk.setPersistence(auth,sdk.browserLocalPersistence);
    await sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider());
    try{return await setIdentity();}catch(error){await sdk.signOut(auth);throw new Error('Этот адрес не добавлен в список учителей.');}
  }
  async function sendEmail(email) {
    if(local) throw new Error('В локальной версии доступен пробный вход учителя.');
    await sdk.sendSignInLinkToEmail(auth,email,{url:location.origin+location.pathname,handleCodeInApp:true});
    localStorage.setItem(mailKey,email);
  }
  async function finishEmail(email) {
    await sdk.signInWithEmailLink(auth,email,location.href);
    localStorage.removeItem(mailKey);
    history.replaceState(null,'',location.pathname);
    try{return await setIdentity();}catch {await sdk.signOut(auth);throw new Error('Этот адрес не добавлен в список учителей.');}
  }
  async function signout() {
    sessionStorage.removeItem(practiceSession);
    if(identity?.practice){practice=null;identity=null;return;}
    if(pages){sessionStorage.removeItem(pageSession);identity=null;published=null;return;}
    if(local) return cacheIdentity(null);
    await sdk.signOut(auth);
    identity=null;
  }
  function watch(onChange) {
    if(local||pages||identity?.practice||identity?.role!=='student') return () => {};
    const watchVersion=(...path)=>{
      let seen;
      return fsApi.onSnapshot(fsApi.doc(firebaseDb,...path),snapshot=>{
        const version=snapshot.data()?.version || '';
        if(seen!==undefined && seen!==version) onChange();
        seen=version;
      },()=>{});
    };
    const stopPupil=watchVersion('part1Pupils',identity.studentId,'updates','flags');
    const stopBank=identity.owner?watchVersion('part1TeacherPreferences',identity.owner):()=>{};
    return ()=>{stopPupil();stopBank();};
  }
  function withReviews(num,tasks,materials){
    const links=materials?.[num];
    return {tasks:links?tasks.map(task=>({...task,reviewLinks:links[task.id]?.links||[]})):tasks,reviewMaterials:links||{}};
  }
  function publishedCall(action,data,practiceMode=false){
    const dataset=practiceMode?practice:published;
    const {info,apps,bank,permissions}=dataset;
    if(practiceMode&&(data.workId||data.variant&&data.variant!=='original'))
      throw new Error('В свободной тренировке доступны только основные задачи.');
    const num=data.num;
    const bankState=bank[num];
    if(action==='overview')return {info,summary:Object.fromEntries(Object.entries(apps).map(([num,rec])=>[num,model.digest(rec)]))};
    if(action==='catalog')return withReviews(num,model.catalog(num,false,bankState).filter(task=>!practiceMode||task.variant==='original'),dataset.geometryReviews);
    const record=apps[num] ||= model.empty();
    const rules={autoCalc:permissions[num]?.autoCalc!==false,penaltyErrors:permissions[num]?.penaltyErrors!==false};
    const project=()=>{
      const displayed=model.view(record,'student',num,bankState);
      for(const row of displayed.works)row.state=record.works.find(work=>work.id===row.id).state;
      return {...displayed,permissions:rules};
    };
    if(action==='read')return {info,record:project()};
    if(!['open','answer','hint','solution','assistance','native-progress','review-complete','favorite','task-flag'].includes(action))throw new Error('Доступно решение задач и скачивание отчёта.');
    const result=model.apply(record,'student',num,action,data,{...info,...rules,bankState,reportOnly:!practiceMode});
    let stored=true;
    try{localStorage.setItem(practiceMode?practiceKey:publishedKey,JSON.stringify(apps));}catch{stored=false;}
    return {...result,record:project(),stored};
  }
  function importLegacy(db,payload){
    if(payload?.format!=='ege-history-v1'||!Array.isArray(payload.profiles)||payload.profiles.length>100)
      throw new Error('Выберите файл переноса старого прогресса.');
    const counter=v=>Number.isSafeInteger(v)&&v>=0&&v<=10000?v:null;
    const lookup=name=>Object.values(db.profiles).filter(p=>model.loginKey(p.name)===model.loginKey(name));
    const totals=[];
    for(const entry of payload.profiles){
      const name=typeof entry.name==='string'?entry.name.trim():'';
      if(!name||name.length>80||typeof entry.old!=='string'||!entry.apps||typeof entry.apps!=='object')
        throw new Error('В файле есть некорректный профиль.');
      const same=[...new Map([...lookup(name),...lookup(entry.old)].map(p=>[p.id,p])).values()];
      if(same.length>1){totals.push({name,conflict:true});continue;}
      const profile=same[0]||model.profile({name,login:name.slice(0,30)+'-'+crypto.randomUUID().slice(0,8)},crypto.randomUUID());
      profile.name=name;
      db.profiles[profile.id]=profile;
      const totalsRow={name,added:0,existing:0,missing:0};
      const bucket=(db.apps[profile.id] ||= {});
      for(const [key,rows] of Object.entries(entry.apps)){
        const num=Number(key);
        if(!model.registry.some(item=>item.num===num&&item.file)||!Array.isArray(rows)||rows.length>3000)
          throw new Error('В файле указан некорректный банк.');
        const allowed=new Map(model.catalog(num,false,db.bank?.[num]).filter(t=>t.variant==='original').map(t=>[t.id,t]));
        const record=(bucket[num] ||= model.empty());
        const homework=[];
        for(const row of rows){
          if(!row||!allowed.has(row.taskId)||(row.question!==undefined&&row.question!==allowed.get(row.taskId).question)){totalsRow.missing++;continue;}
          const tid=row.taskId;
          if(row.fav===true)record.favorites[tid]=true;
          const old=Object.hasOwn(record.practice,tid)?record.practice[tid]:null;
          if(row.hw===true&&!old?.legacyHomework){
            if(!row.done&&!old?.done&&!record.works.some(w=>w.state==='assigned'&&w.items.some(item=>item.taskId===tid&&item.variant==='original'&&!item.done)))
              homework.push({id:crypto.randomUUID(),taskId:tid,origin:tid,variant:'original',nativeRevision:1,wrong:0,hints:0,done:false,answers:[],markedAt:Date.now()});
            if(old)old.legacyHomework=true;
          }
          if(old&&(old.done||old.wrong||old.hints||old.touchedAt||old.imported)){totalsRow.existing++;continue;}
          const wrong=counter(row.wrong),hints=counter(row.hints);
          record.practice[tid]={id:old?.id||crypto.randomUUID(),taskId:tid,origin:tid,variant:'original',nativeRevision:1,
            wrong:wrong??0,hints:hints??0,done:row.done===true,answers:[],markedAt:Date.now(),imported:true,
            attemptsKnown:wrong!==null&&hints!==null,legacyStep:counter(row.step)??0,
            partsSolved:counter(row.partsSolved),partsTotal:counter(row.partsTotal),legacyHomework:row.hw===true};
          totalsRow.added++;
        }
        if(homework.length)record.works.unshift({id:crypto.randomUUID(),kind:'homework',title:'ДЗ из старого тренажёра',
          state:'assigned',visible:true,created:Date.now(),opens:0,due:0,items:homework});
      }
      totals.push(totalsRow);
    }
    return totals;
  }
  function publishedWork(db,profile){
    const apps={};
    for(const [num,rec] of Object.entries(db.apps[profile.id]||{})){
      const bankState=db.bank?.[num];
      const active=rec.works.filter(w=>w.visible&&w.state!=='draft');
      const works=active.map(w=>({
        id:w.id,kind:w.kind,title:w.title,state:w.state,visible:true,created:w.created,opens:w.opens||0,due:w.due||0,
        items:w.items.filter(i=>!['archived','deleted'].includes(model.bankStatus(Number(num),i.taskId,bankState?.[i.taskId])))
          .map(({id,taskId,origin,variant,nativeRevision,bankVersion,penaltyOf,wrong,hints,done,answers,teacherMarked,selfReviewed,usedFormula,usedSolution})=>({
            id,taskId,origin,variant,nativeRevision,bankVersion,penaltyOf,wrong,hints,done,answers,teacherMarked,selfReviewed,usedFormula,usedSolution,
          })),
      })).filter(w=>w.items.length);
      const practice=Object.fromEntries(Object.entries(rec.practice).filter(([,row])=>!['archived','deleted'].includes(model.bankStatus(Number(num),row.taskId,bankState?.[row.taskId]))));
      const favorites=rec.favorites||{},manualSolved=rec.manualSolved||{};
      if(works.length||Object.keys(practice).length||Object.keys(favorites).length||Object.keys(manualSolved).length)
        apps[num]={...model.empty(),works,practice,favorites,manualSolved};
    }
    return {info:{id:profile.id,name:profile.name},apps,bank:db.bank||{},permissions:db.permissions||{},geometryReviews};
  }
  async function exportPages(db){
    const entries=[];
    for(const profile of Object.values(db.profiles)){
      const code=db.pagesCodes[profile.id] ||= pagesData.generate();
      entries.push(pagesData.seal(code,publishedWork(db,profile)));
    }
    localStorage.setItem(localKey,JSON.stringify(db));
    const pupils=Object.fromEntries(await Promise.all(entries));
    const response=await fetch('/__export-pages',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({version:1,publishedAt:new Date().toISOString(),pupils})});
    if(!response.ok)throw new Error('ДЗ сохранено на компьютере. Сборку не удалось подготовить. Проверьте окно запуска и нажмите «Сохранить прогресс» ещё раз.');
    return {pupils:Object.keys(pupils).length};
  }
  let reviewRequest;
  async function call(action,data={}) {
    if(identity&&model){
      const ids=new Set();
      if(data.num&&action!=='overview')ids.add(data.num);
      if(action==='save-pages')for(const change of data.edits||[])ids.add(change.num);
      if(action==='import-legacy')for(const entry of data.payload?.profiles||[])for(const n of Object.keys(entry.apps||{}))ids.add(n);
      const jobs=[...ids].map(n=>model.ensureBank(n));
      if(local&&(action==='save-pages'||action==='catalog'&&[13,14,17,19].includes(+data.num))){
        reviewRequest??=fetch('geometry-reviews.json',{cache:'no-cache'}).then(async response=>{
           if(response.ok)geometryReviews=await response.json();
        }).catch(()=>{reviewRequest=null});
        jobs.push(reviewRequest);
      }
      if(jobs.length)await Promise.all(jobs);
    }
    if(!identity) throw new Error('Войдите в приложение.');
    if(identity.practice)return publishedCall(action,data,true);
    if(pages)return publishedCall(action,data);
    if(!local) return (await invoke({...data,action,requestId:crypto.randomUUID()})).data;
    const db=openLocal(['list','overview','read','catalog'].includes(action));
    const {role}=identity;
    const serverTeacher=role==='teacher';
    const save=()=>localStorage.setItem(localKey,JSON.stringify(db));
    if(serverTeacher&&action==='import-legacy'){
      const totals=importLegacy(db,data.payload);
      save();return {totals};
    }
    if(serverTeacher&&action==='pages-code'){
      if(!db.profiles[data.studentId])throw new Error('Выберите ученика.');
      db.pagesCodes ||= {};
      const code=db.pagesCodes[data.studentId] ||= pagesData.generate();
      save();return {code};
    }
    if(serverTeacher&&action==='save-pages'){
      db.pagesCodes ||= {};
      for(const edit of data.edits||[]){
        const info=db.profiles[edit.studentId];
        if(!info)throw new Error('Ученик недоступен.');
        const bucket=(db.apps[info.id] ||= {});
        const record=(bucket[edit.num] ||= model.empty());
        model.apply(record,'teacher',edit.num,'weekly',edit,{...info,bankState:db.bank?.[edit.num]});
      }
      return exportPages(db);
    }
    if(action==='list'&&serverTeacher) return {profiles:Object.values(db.profiles)};
    if(action==='profile'&&serverTeacher){
      const info=model.profile(data,data.studentId || crypto.randomUUID());
      if(Object.values(db.profiles).some(p=>p.id!==info.id&&model.loginKey(p.login)===model.loginKey(info.login))) throw new Error('Это имя для входа уже используется.');
      db.profiles[info.id]=info;save();return {info};
    }
    const pid=serverTeacher?data.studentId:identity.studentId;
    const info=db.profiles[pid];
    if(!info) throw new Error('Выберите ученика.');
    const bucket=(db.apps[pid] ||= {});
    db.bank ||= {};
    db.permissions ||= {};
    if(action==='overview') return {info,summary:Object.fromEntries(Object.entries(bucket)
      .map(([num,rec])=>[num,model.digest(model.view(rec,role,num,db.bank[num]))]))};
    const num=data.num;
    const bankState=(db.bank[num] ||= {});
    const savedPermissions=db.permissions[num];
    const permissions={autoCalc:savedPermissions?.autoCalc!==false,penaltyErrors:savedPermissions?.penaltyErrors!==false};
    if(action==='copy-homework'&&serverTeacher){
      if(!model.registry.some(app=>app.num===num&&app.file)||data.targetStudentId===pid||!Object.hasOwn(db.profiles,data.targetStudentId)){
        throw new Error('Выберите другого ученика.');
      }
      const targetBucket=(db.apps[data.targetStudentId] ||= {});
      const targetRecord=(targetBucket[num] ||= model.empty());
      const result=model.copyHomework(bucket[num]||model.empty(),targetRecord,num,data.workId,bankState);
      save();return result;
    }

    if(action==='catalog') return {...withReviews(num,model.catalog(num,serverTeacher,bankState),geometryReviews),...(serverTeacher?{bankArchive:model.bankArchive(num,bankState).map(row=>{
       const item={taskId:row.id,variant:'original',bankVersion:bankState[row.id]?.task};
       try{const q=model.question(num,item,false,bankState);return {...row,question:q.question,figure:q.figure}}
       catch{return row}
    })}:{})};
    if(serverTeacher&&action==='bank-archive-batch'){
      if(!['delete','restore'].includes(data.mode)||!Array.isArray(data.taskIds)||!data.taskIds.length)throw Error('Выберите задачи в архиве.');
      const live=new Set(model.bankArchive(num,bankState).map(t=>t.id)),ids=new Set(data.taskIds);
      if([...ids].some(id=>!live.has(id)))throw Error('Список архива изменился. Откройте его заново.');
      const next={...bankState};
      for(const taskId of ids)model.editBank(num,next,'bank-'+data.mode,{taskId});
      db.bank[num]=next;
      try{save()}catch(error){db.bank[num]=bankState;throw error}
      return {};
    }

    if(serverTeacher && ['bank-save','bank-archive','bank-delete','bank-restore'].includes(action)){
      model.editBank(num,bankState,action,data);save();return {};
    }
    if(serverTeacher&&action==='permissions'){
      db.permissions[num]={autoCalc:data.autoCalc===true,penaltyErrors:data.penaltyErrors===true};save();return {};
    }
    const active=(bucket[num] ||= model.empty());
    const project=()=>({...model.view(active,role,num,bankState),permissions});
    if(action==='read') return {info,record:project()};
    if(action==='teacher-question' && serverTeacher){
      const item=active.works.find(w=>w.id===data.workId)?.items.find(i=>i.id===data.itemId);
      if(!item) throw new Error('Задача недоступна.');
      return {question:model.question(num,item,true,bankState)};
    }
    const result=model.apply(active,serverTeacher&&data.lesson===true&&['open','answer','hint','solution','native-progress','review-complete','assistance'].includes(action)?'student':role,num,action,data,{...info,...permissions,bankState,withTeacher:serverTeacher&&data.lesson===true});
    save();
    return {...result,record:project()};
  }

  window.PlatformAPI={get local(){return local;},get pages(){return pages;},localKey,start,pupil,practice:async()=>{
    if(!model){await script('lazy/model.js'+assetsVersion);model=window.PlatformModel;}
    return startPractice();
  },google,sendEmail,finishEmail,signout,watch,call};
})();
