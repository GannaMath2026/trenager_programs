const crypto=require('node:crypto');
const { initializeApp }=require('firebase-admin/app');
const { getAuth }=require('firebase-admin/auth');
const { getFirestore }=require('firebase-admin/firestore');
const { onCall,HttpsError }=require('firebase-functions/v2/https');
const { defineString }=require('firebase-functions/params');
const model=require('./model.cjs');

initializeApp();
const store=getFirestore();
const pupils=store.collection('part1Pupils');
const aliases=store.collection('part1Aliases');
const settings=store.collection('part1TeacherPreferences');
const throttle=store.collection('part1LoginThrottle');
const teachers=defineString('PART1_TEACHER_EMAILS',{description:'Подтверждённые email учителей через запятую'});
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const denied=()=>new HttpsError('permission-denied','Нет доступа к профилю.');
const invalid=error=>new HttpsError('failed-precondition',error.message);
const pupilPrefix='ege-part1:';
const isId=id=>typeof id==='string' && /^[a-f0-9-]{36}$/.test(id);

async function byName(request) {
  const name=model.loginKey(request.data?.name);
  if(!name) throw denied();
  const now=Date.now();
  const ip=String(request.rawRequest.ip||'unknown');
  const limit=throttle.doc(hash(ip));
  const found=await store.runTransaction(async tx=>{
    const [gate,match]=await Promise.all([tx.get(limit),tx.get(aliases.doc(hash(name)))]);
    const old=gate.data();
    const attempts=old && now-old.start<300000 ? old.attempts : 0;
    if(attempts>=40) throw new HttpsError('resource-exhausted','Слишком много попыток. Попробуйте через несколько минут.');
    if(match.exists) return match.data().studentId;
    tx.set(limit,{attempts:attempts+1,start:attempts?old.start:now});
    return null;
  });
  const profile=found?(await pupils.doc(found).get()).data():null;
  if(!profile) throw denied();
  return {token:await getAuth().createCustomToken(pupilPrefix+found,{part1Owner:profile.owner})};
}

function who(request) {
  const auth=request.auth;
  const provider=auth?.token.firebase?.sign_in_provider;
  if(provider==='custom' && auth.uid.startsWith(pupilPrefix)){
    const studentId=auth.uid.slice(pupilPrefix.length);
    if(isId(studentId)) return {role:'student',studentId};
  }
  const email=String(auth?.token.email||'').trim().toLowerCase();
  const allowed=teachers.value().split(',').map(mail=>mail.trim().toLowerCase()).filter(Boolean);
  if(auth?.token.email_verified && ['google.com','password'].includes(provider) && allowed.includes(email)) return {role:'teacher',owner:hash(email)};
  throw denied();
}

async function saveProfile(who,data) {
  const studentId=data.studentId || crypto.randomUUID();
  if(!isId(studentId)) throw denied();
  let info;
  try {info=model.profile(data,studentId,true);}catch(error){throw invalid(error);}
  const student=pupils.doc(studentId);
  const alias=aliases.doc(hash(model.loginKey(info.login)));
  await store.runTransaction(async tx=>{
    const [existing,name]=await Promise.all([tx.get(student),tx.get(alias)]);
    if(existing.exists?(existing.data().owner!==who.owner):Boolean(data.studentId)) throw denied();
    if(name.exists && name.data().studentId!==studentId) throw invalid(new Error('Это имя для входа уже занято.'));
    if(existing.exists){
      const previous=model.loginKey(existing.data().info.login);
      if(previous!==model.loginKey(info.login)) tx.delete(aliases.doc(hash(previous)));
    }
    tx.set(alias,{studentId});
    tx.set(student,{owner:who.owner,info});
  });
  return {info};
}

exports.part1=onCall({region:'europe-west1',maxInstances:10},async request=>{
  const data=request.data||{};
  if(data.action==='pupil-login') return byName(request);
  const user=who(request);
  if(data.action==='identity'){
    if(user.role==='teacher')return user;
    const profile=(await pupils.doc(user.studentId).get()).data();
    if(!profile)throw denied();
    return {...user,owner:profile.owner};
  }
  if(data.action==='list'&&user.role==='teacher'){
    const snapshots=await pupils.where('owner','==',user.owner).get();
    return {profiles:snapshots.docs.map(doc=>doc.data().info)};
  }
  if(data.action==='profile'&&user.role==='teacher') return saveProfile(user,data);
  const studentId=user.role==='student'?user.studentId:data.studentId;
  if(!isId(studentId)) throw denied();
  const pupil=pupils.doc(studentId);
  const appRef=num=>pupil.collection('apps').doc(String(num));
  const readPupil=snapshot=>{
    const entry=snapshot.data();
    if(!entry || (user.role==='teacher' && entry.owner!==user.owner)) throw denied();
    return entry.info;
  };
  if(data.action==='overview'){
    const profile=await pupil.get(),info=readPupil(profile);
    const apps=model.registry.filter(app=>app.file);
    const [snapshots,prefs]=await Promise.all([
      store.getAll(...apps.map(app=>appRef(app.num))),
      store.getAll(...apps.map(app=>settings.doc(profile.data().owner).collection('apps').doc(String(app.num)))),
    ]);
    const summary=Object.fromEntries(apps.map((app,i)=>[app.num,model.digest(model.view(
      snapshots[i].data()||model.empty(),user.role,app.num,prefs[i].data()?.bank))]));
    return {info,summary};
  }
  const num=Number(data.num);
  if(!model.registry.some(app=>app.num===num&&app.file)) throw denied();
  const profile=await pupil.get();
  readPupil(profile);
  const owner=profile.data().owner;
  const pref=settings.doc(owner).collection('apps').doc(String(num));
  const isTeacher=user.role==='teacher';
  const rules=prefs=>({autoCalc:prefs?.permissions?.autoCalc!==false,penaltyErrors:prefs?.permissions?.penaltyErrors!==false});
  const project=(rec,prefs)=>{
    const record=model.view(rec,user.role,num,prefs?.bank);
    if(isTeacher)record.favorites=prefs?.favorites||{};
    record.permissions=rules(prefs);
    return record;
  };
  if(isTeacher && ['bank-save','bank-archive','bank-delete','bank-restore','permissions'].includes(data.action)){
    return store.runTransaction(async tx=>{
      readPupil(await tx.get(pupil));
      const prefs=(await tx.get(pref)).data()||{};
      if(data.action==='permissions') prefs.permissions={autoCalc:data.autoCalc===true,penaltyErrors:data.penaltyErrors===true};
      else {
        prefs.bank||={};
        try{model.editBank(num,prefs.bank,data.action,data);}catch(error){throw invalid(error);}
        if(Buffer.byteLength(JSON.stringify(prefs.bank),'utf8')>650000)throw invalid(new Error('Достигнут лимит объёма правок этого тренажёра.'));
      }
      tx.set(pref,prefs);
      tx.set(settings.doc(owner),{version:crypto.randomUUID()},{merge:true});
      return {};
    });
  }
  if(data.action==='copy-homework'){
    if(!isTeacher||!isId(data.targetStudentId)||data.targetStudentId===studentId||!isId(data.requestId))throw denied();
    const target=pupils.doc(data.targetStudentId);
    const targetApp=target.collection('apps').doc(String(num));
    return store.runTransaction(async tx=>{
      const [sourceProfile,targetProfile,sourceWork,targetWork,preferences]=await Promise.all([
        tx.get(pupil),tx.get(target),tx.get(appRef(num)),tx.get(targetApp),tx.get(pref),
      ]);
      readPupil(sourceProfile);readPupil(targetProfile);
      const targetRecord=targetWork.data()||model.empty();
      try{
        const result=model.copyHomework(sourceWork.data()||model.empty(),targetRecord,num,data.workId,preferences.data()?.bank,data.requestId);
        tx.set(targetApp,targetRecord);
        tx.set(target.collection('updates').doc('flags'),{num,version:crypto.randomUUID()});
        return result;
      }catch(error){throw invalid(error);}
    });
  }
  if(data.action==='catalog'){
    const prefs=(await pref.get()).data();
    return {tasks:model.catalog(num,isTeacher,prefs?.bank),...(isTeacher?{bankArchive:model.bankArchive(num,prefs?.bank)}:{})};
  }
  if(data.action==='teacher-question' && user.role==='teacher'){
    const [app,prefs]=await Promise.all([appRef(num).get(),pref.get()]);
    const item=app.data()?.works.find(w=>w.id===data.workId)?.items.find(i=>i.id===data.itemId);
    if(!item) throw denied();
    return {question:model.question(num,item,true,prefs.data()?.bank)};
  }
  if(data.action==='read'){
    const [app,prefs]=await Promise.all([appRef(num).get(),pref.get()]);
    const info=readPupil(profile);
    const record=project(app.data()||model.empty(),prefs.data());
    return {info,record};
  }
  const ref=appRef(num);
  if(data.action==='open' && data.workId && user.role==='student'){
    const [app,prefSnap]=await Promise.all([ref.get(),pref.get()]);
    const prefs=prefSnap.data(),info={...readPupil(profile),...rules(prefs),bankState:prefs?.bank};
    const rec=app.data()||model.empty();
    try {return {...model.apply(rec,user.role,num,'open',data,info),record:project(rec,prefs)};}
    catch(error){throw invalid(error);}
  }
  if(!isId(data.requestId)) throw invalid(new Error('Повторите действие.'));
  return store.runTransaction(async tx=>{
    const [snapshot,app,prefSnap] = await Promise.all([tx.get(pupil),tx.get(ref),tx.get(pref)]);
    const prefs=prefSnap.data()||{},info={...readPupil(snapshot),...rules(prefs),bankState:prefs.bank};
    const rec=app.data()||model.empty();
    const previous=(rec.recent||[]).find(entry=>entry.id===data.requestId && entry.role===user.role);
    if(previous) return {...previous.result,record:project(rec,prefs)};
    if(isTeacher) rec.favorites=prefs.favorites||{};
    let result;
    try{result=model.apply(rec,user.role,num,data.action,data,info);}catch(error){throw invalid(error);}
    if(isTeacher) {
      if(data.action==='favorite'){
        prefs.favorites=rec.favorites;
        tx.set(pref,prefs);
      }
      rec.favorites=app.data()?.favorites||{};
    }
    if(data.action!=='open') rec.recent=[...(rec.recent||[]).slice(-15),{id:data.requestId,role:user.role,result}];
    tx.set(ref,rec);
    if(user.role==='teacher' && data.action!=='favorite'){
      tx.set(pupil.collection('updates').doc('flags'),{num,version:crypto.randomUUID()});
    }
    return {...result,record:project(rec,prefs)};
  });
});
