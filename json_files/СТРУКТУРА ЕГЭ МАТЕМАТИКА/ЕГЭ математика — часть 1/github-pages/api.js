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
  let model, auth, sdk, invoke, firebaseDb, fsApi;
  let identity;
  let published;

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
  function openLocal() {
    const raw=localStorage.getItem(localKey);
    if(raw) return JSON.parse(raw);
    const db=seed();
    localStorage.setItem(localKey,JSON.stringify(db));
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
    if(!pages&&!firebaseConfigured&&(!local||!config)){
      // An older cached index can lack the GitHub Pages marker.
      try{
        const response=await fetch('assignments.json',{cache:'no-store'});
        const data=response.ok&&await response.json();
        if(data?.version===1&&data.pupils){pages=true;local=false;}
      }catch{}
    }
    if(local||pages){
      await script('platform-demo.js');
      model=window.PlatformModel;
      if(pages){
        const code=sessionStorage.getItem(pageSession);
        if(!code)return null;
        try{return await openPublished(code);}catch{sessionStorage.removeItem(pageSession);return null;}
      }
      openLocal();
      return setIdentity();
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
    try{return await setIdentity();}catch {await sdk.signOut(auth);return null;}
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
    const response=await fetch('assignments.json',{cache:'no-store'});
    if(!response.ok)throw new Error('Пока нет опубликованных назначений.');
    const index=await response.json();
    const payload=index.version===1&&await pagesData.open(index,code);
    if(!payload)throw new Error('Проверьте код, который выдал учитель. Новый код работает после публикации ДЗ.');
    published=payload;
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
    if(pages){sessionStorage.removeItem(pageSession);identity=null;published=null;return;}
    if(local) return cacheIdentity(null);
    await sdk.signOut(auth);
    identity=null;
  }
  function watch(onChange) {
    if(local||pages||identity?.role!=='student') return () => {};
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
  function publishedCall(action,data){
    const {info,apps,bank,permissions}=published;
    const num=data.num;
    const bankState=bank[num];
    if(action==='overview')return {info,summary:Object.fromEntries(Object.entries(apps).map(([num,rec])=>[num,model.digest(rec)]))};
    if(action==='catalog')return {tasks:model.catalog(num,false,bankState)};
    const record=apps[num] ||= model.empty();
    const rules={autoCalc:permissions[num]?.autoCalc!==false,penaltyErrors:false};
    const project=()=>{
      const displayed=model.view(record,'student',num,bankState);
      for(const row of displayed.works)row.state=record.works.find(work=>work.id===row.id).state;
      return {...displayed,permissions:rules};
    };
    if(action==='read')return {info,record:project()};
    if(!['open','answer','hint','solution','native-progress'].includes(action))throw new Error('Доступно решение задач и скачивание отчёта.');
    const result=model.apply(record,'student',num,action,data,{...info,...rules,bankState,reportOnly:true});
    return {...result,record:project()};
  }
  function publishedWork(db,profile){
    const apps={};
    for(const [num,rec] of Object.entries(db.apps[profile.id]||{})){
      const bankState=db.bank?.[num];
      const active=rec.works.filter(w=>w.visible&&w.state==='assigned');
      const works=active.map(w=>({
        id:w.id,kind:w.kind,title:w.title,state:'assigned',visible:true,created:w.created,opens:w.opens||0,due:w.due||0,
        items:w.items.filter(i=>!['archived','deleted'].includes(bankState?.[i.taskId]?.state))
          .map(({id,taskId,origin,variant,nativeRevision,bankVersion,penaltyOf})=>({
            id,taskId,origin,variant,nativeRevision,bankVersion,penaltyOf,wrong:0,hints:0,done:false,answers:[],
          })),
      })).filter(w=>w.items.length);
      if(works.length)apps[num]={...model.empty(),works};
    }
    return {info:{id:profile.id,name:profile.name},apps,bank:db.bank||{},permissions:db.permissions||{}};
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
    if(!response.ok)throw new Error('ДЗ сохранено на компьютере. Сборку не удалось подготовить. Проверьте окно запуска и нажмите «Сохранить ДЗ» ещё раз.');
    return {pupils:Object.keys(pupils).length};
  }
  async function call(action,data={}) {
    if(!identity) throw new Error('Войдите в приложение.');
    if(pages)return publishedCall(action,data);
    if(!local) return (await invoke({...data,action,requestId:crypto.randomUUID()})).data;
    const db=openLocal();
    const {role}=identity;
    const serverTeacher=role==='teacher';
    const save=()=>localStorage.setItem(localKey,JSON.stringify(db));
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
    if(action==='catalog') return {tasks:model.catalog(num,serverTeacher,bankState),...(serverTeacher?{bankArchive:model.bankArchive(num,bankState)}:{})};
    if(serverTeacher && ['bank-save','bank-archive','bank-delete','bank-restore'].includes(action)){
      model.editBank(num,bankState,action,data);save();return {};
    }
    if(serverTeacher&&action==='permissions'){
      db.permissions[num]={autoCalc:data.autoCalc===true,penaltyErrors:data.penaltyErrors===true};save();return {};
    }
    const active=(bucket[num] ||= model.empty());
    const teacherFav=(db.teacherFavorites[num] ||= {});
    const project=()=>({...model.view(active,role,num,bankState),permissions,favorites:serverTeacher?teacherFav:active.favorites});
    if(action==='read') return {info,record:project()};
    if(action==='teacher-question' && serverTeacher){
      const item=active.works.find(w=>w.id===data.workId)?.items.find(i=>i.id===data.itemId);
      if(!item) throw new Error('Задача недоступна.');
      return {question:model.question(num,item,true,bankState)};
    }
    const result=model.apply(serverTeacher && action==='favorite'?{...active,favorites:teacherFav}:active,role,num,action,data,{...info,...permissions,bankState});
    save();
    return {...result,record:project()};
  }

  window.PlatformAPI={get local(){return local;},get pages(){return pages;},localKey,start,pupil,google,sendEmail,finishEmail,signout,watch,call};
})();
