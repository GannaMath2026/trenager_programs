(function () {
'use strict';
const registry = [{"num":1,"file":"1-ТРЕНАЖЕР.html","name":"Планиметрия","count":71},{"num":2,"file":"2_ВЕКТОРЫ.html","name":"Векторы","count":26},{"num":3,"file":"3-СТЕРЕО.html","name":"Стереометрия","count":61},{"num":4,"file":"4-ТРЕНАЖЕР.html","name":"Теория вероятностей","count":39},{"num":5,"file":"5-ВЕРОЯТНОСТЬ.html","name":"Вероятности сложных событий","count":66},{"num":6,"name":"Простейшие уравнения","file":"6 — Простейшие уравнения.html","count":28},{"num":7,"file":"7-ТРЕНАЖЕР.html","name":"Вычисления и преобразования","count":110},{"num":8,"file":"8_ПРОИЗВОДНАЯ_НА_ГРАФИКАХ.html","name":"Производная и первообразная","count":42},{"num":9,"file":"10-ФОРМУЛЫ.html","name":"Прикладные задачи","count":105},{"num":10,"file":"11-задачи ПЕРЕДЕЛАТЬ.html","name":"Текстовые задачи","count":56},{"num":11,"file":"11_ГРАФИКИ.html","name":"Графики функций","count":64},{"num":12,"file":"12-ПРОИЗВОДНАЯ.html","name":"Наибольшее и наименьшее значение","count":39},{"num":13,"file":"14 УРАВНЕНИЯ.html","name":"Уравнения","count":188},{"num":14,"file":"14-СТЕРЕО-ТРЕНАЖЕР.html","name":"Стереометрия с доказательством","count":166},{"num":15,"file":"15-НЕРАВЕНСТВА.html","name":"Неравенства","count":112},{"num":16,"file":"16-ФИНАНСЫ.html","name":"Финансовая математика","count":130},{"num":17,"file":"17-ПЛАНИМЕТРИЯ.html","name":"Планиметрия с доказательством","count":168},{"num":18,"file":"18 — Параметры ЕГЭ — полный банк.html","name":"Параметры","count":243},{"num":19,"file":"19.html","name":"Теория чисел","count":154}];
const banks=Object.create(null),files={"1":"bank-1-f2757cf2dfc8bdc0.json","2":"bank-2-bdc68b79825f0a56.json","3":"bank-3-63e35b7ead320d54.json","4":"bank-4-b1d6a4467a0f5830.json","5":"bank-5-25d849f8db1893ca.json","6":"bank-6-510ad4beb8add7de.json","7":"bank-7-cbe09bf9eec1fd38.json","8":"bank-8-07be2958819c1164.json","9":"bank-9-24d811f987174466.json","10":"bank-10-391ff7a840f93039.json","11":"bank-11-2185224e05c91ded.json","12":"bank-12-fde4adfb356a4485.json","13":"bank-13-39f0f8f7ab34d267.json","14":"bank-14-c5fef34307ec102b.json","15":"bank-15-fe704a4f906142c2.json","16":"bank-16-4c72e130aa46fd69.json","17":"bank-17-f432c9558272fde2.json","18":"bank-18-e8b4804b8b193a26.json","19":"bank-19-0ab7fae76a3d035e.json"},revisions={"1":{"p01":1,"p04":1,"fipi_external":1,"fipi_bis_b":1,"p27b":1,"p28a":1,"p28b":1,"p02":1,"p03":1,"p10":1,"p35":1,"p36":1,"p12a":1,"p12b":1,"p13":1,"p18":1,"fipi_arc_difference":1,"p05":1,"p06":1,"p11a":1,"p11b":1,"p07":1,"p08":1,"p37":1,"fipi_opposite":1,"p23":1,"p40":1,"p20a":1,"p19":1,"p26":1,"p29":1,"fipi_par_triangle":1,"fipi_mid_triangle":1,"p27a":1,"fipi_4e31DD":1,"fipi_B77903":1},"2":{"v04":1,"v02":1,"v08":1,"v11":1,"v13":1,"v12":1,"v14":1,"v22":1,"v18":1,"fipi-E21E0B":1},"3":{"s01":20261217,"s04":20261217,"s05":20261217,"s07":20261217,"s02":20261217,"s06":20261217,"s36":20261217,"s09":20261217,"s10":20261217,"s03":20261217,"s11":20261217,"s16":20261217,"s45":20261217,"s46":20261217,"s14":20261217,"s25":20261217,"s12":20261217,"s13":20261217,"s15":20261217,"s17":20261217,"s22":20261217,"s23":20261217,"s35":20261217,"s24":20261217,"s42":20261217,"s19":20261217,"s20":20261217,"s29":20261217,"s21":20261217,"s33":20261217,"exam-701498":20261217,"exam-701895":20261217,"fipi-817F71":20261217,"fipi-26B211":20261217,"stereo-03-alternating-tetrahedron":20261217,"stereo-03-cube-midpoints-angle":20261217,"stereo-03-box-diagonal-section":20261217,"stereo-03-cone-fill":20261217,"stereo-03-box-skew-sine":20261217,"stereo-03-pyramid-base-diagonal":20261217,"stereo-03-hexagonal-prism-angle":20261217,"stereo-03-stepped-solid":20261217,"stereo-03-pyramid-midsection":20261217,"stereo-03-cube-from-sphere-volume":20261217,"stereo-03-cube-space-diagonal":20261217,"stereo-03-cylinder-around-prism":20261217},"4":{"p04":20261217,"p01":20261217,"p06":20261217,"p08":20261217,"f56097B":20261217,"p03":20261217,"f75244F":20261217,"fBFC1FE":20261217,"fE02843":20261217,"f2F945C":20261217,"p00":20261217,"p02":20261217,"p05":20261217,"p07":20261217,"p15":20261217,"p26":20261217,"p28":20261217,"p12":20261217,"p22":20261217,"p23":20261217,"p25":20261217,"p36":20261217,"p32":20261217},"5":{"s5_01":20261217,"s5_05":20261217,"s5_02":20261217,"s5_03":20261217,"s5_22b":20261217,"s5_06":20261217,"s5_35":20261217,"s5_08":20261217,"s5_10":20261217,"s5_12":20261217,"s5_04":20261217,"s5_24":20261217,"s5_22":20261217,"exam-697338":20261217,"prob-05-disjoint":20261217,"prob-05-dependent-shots":20261217},"6":{"exam6-701898":20261217,"exam6-683041":20261217,"exam6-699090":20261217,"exam6-505093":20261217,"exam6-701505":20261217,"exam6-681368":20261217,"exam6-510820":20261217,"exam6-676894":20261217,"exam6-661283":20261217,"user6-1771129899356":20261217,"user6-1771132284116":20261217,"user6-1771130541511":20261217,"eq-06-two-reciprocals":20261217},"7":{"1771784233188":20261217,"1771784167972":20261217,"1771783889273":20261217,"1789449744792":20261217,"1771783953706":20261217,"1771783998571":20261217,"1771784080948":20261217,"1771786929978":20261217,"1771785618010":20261217,"1771783552894":20261217,"1771782608876":20261217,"1771782568366":20261217,"1771783682882":20261217,"1771786188169":20261217,"1771783494837":20261217,"1771786530489":20261217,"1771786649221":20261217,"1771784876984":20261217,"1771784555804":20261217,"1771785237438":20261217,"1771785422405":20261217,"1771785292517":20261217,"1771782076939":20261217,"fipi-trig-22":20261217,"1771783116291":20261217,"1771785164296":20261217,"1771785094669":20261217,"1771782897627":20261217,"1771784390817":20261217,"1771783055242":20261217,"1771784447972":20261217,"calc-07-complementary-ratio":20261217,"calc-07-complementary-tangents":20261217,"calc-07-complementary-squares":20261217,"calc-07-root-difference":20261217},"8":{"g8_1":20261217,"g8_2":20261217,"g8_13":20261217,"g8_11":20261217,"g8_12":20261217,"g8_5":20261217,"g8_15":20261217,"g8_18":20261217,"g8_19":20261217,"g8_21":20261217,"g8_44":20261217,"g8_0":20261217,"g8_34":20261217,"g8_23":20261217,"g8_24":20261217,"g8_25":20261217,"g8_26":20261217,"g8_27":20261217,"g8_29":20261217,"g8_30":20261217,"g8_31":20261217,"g8_43":20261217,"g8_45":20261217,"g8_46":20261217,"g8_49":20261217},"9":{"113":20261217,"114":20261217,"005":20261217,"007":20261217,"009":20261217,"013":20261217,"015":20261217,"017":20261217,"019":20261217,"025":20261217,"029":20261217,"031":20261217,"035":20261217,"037":20261217,"039":20261217,"041":20261217,"043":20261217,"053":20261217,"059":20261217,"060":20261217,"073":20261217,"075":20261217,"077":20261217,"079":20261217,"083":20261217,"085":20261217,"097":20261217,"exam-661308":20261217},"10":{"001":20261217,"005":20261217,"023":20261217,"049":20261217,"002":20261217,"011":20261217,"041":20261217,"048":20261217,"042":20261217,"043":20261217,"032":20261217,"015":20261217,"021":20261217,"050":20261217,"034":20261217,"016":20261217,"017":20261217,"018":20261217,"028":20261217,"037":20261217,"038":20261217,"039":20261217,"fipi-5504F2":20261217,"fipi-A42A12":20261217,"fipi-F2CCA3":20261217,"fipi-BEEFB3":20261217,"fipi-591D2E":20261217,"fipi-06B9F5":20261217,"fipi-444D03":20261217,"fipi-68610A":20261217,"fipi-366C0F":20261217,"fipi-1E4FB8":20261217,"fipi-BB421B":20261217,"pool-two-pipes":20261217,"056":20261217,"057":20261217,"058":20261217,"059":20261217},"11":{"f01p":20261217,"f02p":20261217,"f03p":20261217,"f06p":20261217,"f08p":20261217,"f08a":20261217,"f09p":20261217,"f10p":20261217,"f10a":20261217,"f13p":20261217,"f16p":20261217,"f17p":20261217,"f18p":20261217,"f20p":20261217,"f22p":20261217,"f22a":20261217},"12":{"d01":20261217,"d02":20261217,"p04":20261217,"p06":20261217,"p07":20261217,"p10":20261217,"p05":20261217,"p091":20261217,"p08":20261217,"p09":20261217,"p11":20261217,"p12":20261217,"l140":20261217,"l16":20261217,"l18":20261217,"l14":20261217,"l17":20261217,"l19":20261217,"l20":20261217,"e23":20261217,"e21":20261217,"e26":20261217,"g27":20261217,"g37":20261217,"g28":20261217,"g29":20261217,"g32":20261217,"exam-697373":20261217,"exam-701904":20261217,"ext-12-power-interval":20261217,"ext-12-exponential-interval":20261217},"13":{"1769579844355":20261217,"1769578904342":20261217,"1769569407036":20261217,"1769572699926":20261217,"1769568642180":20261217,"F15":20261217,"F44":20261217,"1769579232607":20261217,"1769568452227":20261217,"1778575318777":20261217,"1769571299369":20261217,"1769579056825":20261217,"1769579748245":20261217,"1769578991418":20261217,"F9":20261217,"F36":20261217,"F62":20261217,"1780631508371":20261217,"1769580610122":20261217,"1769569536477":20261217,"1769581595188":20261217,"1769568924071":20261217,"1769581687984":20261217,"F10":20261217,"F24":20261217,"F49":20261217,"F56":20261217,"1769572317125":20261217,"1769569590599":20261217,"1769569667176":20261217,"1769581238026":20261217,"1769569712642":20261217,"F11":20261217,"F27":20261217,"F37":20261217,"F42":20261217,"F60":20261217,"1769580963309":20261217,"1769569211144":20261217,"1775585294115":20261217,"F12":20261217,"1775585181696":20261217,"1769568848172":20261217,"1769579395060":20261217,"1769607285243":20261217,"1769605483435":20261217,"F6":20261217,"Y13":20261217,"1769570078633":20261217,"1769581401107":20261217,"1769569755281":20261217,"1769569932099":20261217,"1769570032280":20261217,"1769569976423":20261217,"1769580197865":20261217,"1769583112682":20261217,"F16":20261217,"F31":20261217,"1769580814712":20261217,"1769581529884":20261217,"1780632017670":20261217,"1769572516555":20261217,"1778575401178":20261217,"1769582473709":20261217,"1769582392411":20261217,"F30":20261217,"1769572567443":20261217,"1769572766464":20261217,"1769581180009":20261217,"1769579972870":20261217,"1769583440039":20261217,"1769579534614":20261217,"1769583198380":20261217,"1769580122902":20261217,"1769580415336":20261217,"other-116-exp":20261217,"1769606866925":20261217,"1769606752048":20261217,"Y20":20261217,"Y21":20261217,"F23":20261217,"F5":20261217,"Y8":20261217,"F1":20261217,"F2":20261217,"F4":20261217,"F17":20261217,"F18":20261217,"F21":20261217,"F22":20261217,"F26":20261217,"F28":20261217,"F32":20261217,"F33":20261217,"F34":20261217,"F35":20261217,"F39":20261217,"F43":20261217,"F45":20261217,"F47":20261217,"F52":20261217,"F54":20261217,"F55":20261217,"F57":20261217,"F58":20261217,"F59":20261217,"F63":20261217,"F65":20261217,"F66":20261217,"Y14":20261217,"PDF012-A":20261217,"PDF013-B":20261217,"PDF031-A":20261217,"PDF031-B":20261217,"PDF031-C":20261217,"PDF116-A":20261217,"F13":20261217,"F20":20261217,"F38":20261217,"PDF118-A":20261217,"PDF124-A":20261217,"sdamgia-697375":20261217,"sdamgia-525377":20261217,"sdamgia-510762":20261217,"eq13-log-double-angle":20261217,"eq13-log-cubic":20261217,"eq13-half-angle-quotient":20261217,"eq13-cubic-tangent":20261217,"eq13-common-factor":20261217,"eq13-long-interval":20261217}};
async function ensureBank(num){
 if(!Object.hasOwn(files,num)||banks[num])return;
 if(!pending.has(+num)){
   const load=fetch('lazy/'+files[num]).then(async response=>{
     if(!response.ok)throw Error('Не удалось загрузить задания № '+num+'. Попробуйте ещё раз.');
     const rows=await response.json();
     if(!Array.isArray(rows))throw Error('Неверный формат банка');
     banks[num]=rows;
   }).finally(()=>pending.delete(+num));
   pending.set(+num,load);
 }
 return pending.get(+num);
}
const pending=new Map();
const zoned = new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Yekaterinburg', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
const shortDate = new Intl.DateTimeFormat('ru', { timeZone:'Asia/Yekaterinburg', dateStyle:'medium', timeStyle:'short' });
const bank = num => banks[num] || [];
const task = (num, id) => bank(num).find(item => item.id === id);
const fail = message => { throw new Error(message); };
const text = (value, max = 120) => typeof value === 'string' ? value.trim().slice(0,max) : '';
const loginKey = raw => text(raw).normalize('NFKC').replace(/\s+/g,' ').toLocaleLowerCase('ru');
const dateParts = t => Object.fromEntries(zoned.formatToParts(t).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
const id = () => globalThis.crypto.randomUUID();

function week(now = Date.now()) {
  const d=dateParts(now);
  const a=new Date(Date.UTC(+d.year,+d.month-1,+d.day));
  a.setUTCDate(a.getUTCDate()-(a.getUTCDay()+6)%7);
  const b=new Date(a.getTime()+518400000);
  return { id:a.toISOString().slice(0,10), label:new Intl.DateTimeFormat('ru',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}).formatRange(a,b) };
}
function dateInput(value) {
  if(!value) return '';
  const d=dateParts(value);
  return d.year+'-'+d.month+'-'+d.day+'T'+d.hour+':'+d.minute;
}
function parseDate(value) {
  if(!value) return 0;
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) fail('Проверьте даты.');
  const result=new Date(value+':00+05:00').getTime();
  if(!Number.isFinite(result) || result<=0 || dateInput(result)!==value) fail('Проверьте даты.');
  return result;
}
const fmtDate = value => value ? shortDate.format(value) : '';
const count = w => w.items.filter(i=>i.done).length;
const early = (w, now) => w.opens && w.opens>now;
function status(w, now = Date.now()) {
  if(w.state==='archived') return 'Архив';
  if(w.state==='draft') return 'Разберём потом';
  if(w.state==='done') return 'Решено';
  if(early(w,now)) return 'Предстоящее ДЗ';
  if(w.due && w.due<now) return 'Долг';
  return w.kind==='review' ? 'Задано для отработки' : 'Текущее ДЗ';
}
function evaluate(raw) {
  const source=text(raw,120).toLowerCase().replace(/\s/g,'').replace(/,/g,'.').replace(/[−–]/g,'-').replace(/√\s*/g,'sqrt').replace(/[×·]/g,'*').replace(/÷/g,'/');
  if(!source || !/^[\d.+*/^()sqrt-]+$/.test(source)) return NaN;
  let p=0;
  function take(symbol) { if(!source.startsWith(symbol,p)) return false; p+=symbol.length; return true; }
  function atom() {
    if(take('sqrt')) {
      if(!take('(')) return Math.sqrt(atom());
      const v=sum(); if(!take(')')) fail('Запись числа'); return Math.sqrt(v);
    }
    if(take('(')){ const v=sum(); if(!take(')')) fail('Запись числа'); return v; }
    const token=source.slice(p).match(/^(?:\d+(?:\.\d*)?|\.\d+)/)?.[0];
    if(!token) fail('Запись числа');
    p+=token.length;
    return Number(token);
  }
  function unary() {
    if(take('+')) return unary();
    if(take('-')) return -unary();
    const base=atom();
    return take('^')?base**unary():base;
  }
  function term() {
    let v=unary();
    while(p<source.length){
      if(take('*')) v*=unary();
      else if(take('/')) v/=unary();
      else if(source[p]==='(' || source.startsWith('sqrt',p)) v*=unary();
      else break;
    }
    return v;
  }
  function sum() {
    let v=term();
    while(p<source.length){
      if(take('+')) v+=term();
      else if(take('-')) v-=term();
      else break;
    }
    return v;
  }
  try {const v=sum();return p===source.length && Number.isFinite(v) ? v : NaN;}catch{return NaN;}
}
function profile(data, profileId, cloud = false) {
  const name=text(data.name,80), login=text(data.login,45);
  if(!name) fail('Укажите имя ученика.');
  if(!/^[\p{L}\p{N}_. -]+$/u.test(login) || login.length < (cloud?9:2)) fail(cloud?'Имя для входа должно содержать хотя бы 9 знаков. Подойдёт имя со случайным окончанием.':'Укажите имя для входа.');
  return { id:profileId,name,login,group:text(data.group,40),auto:data.auto===true };
}
function empty() { return {works:[], practice:{}, removed:[], favorites:{}, recent:[]}; }
function bankStatus(num,tid,entry){
  const revision=task(num,tid)?.restoreRevision||revisions[num]?.[tid]||0;
  return entry?.state==='archived'&&revision>(entry.archiveRevision||0)?'active':entry?.state;
}
const visibleTask=(num,tid,bankState)=>{
  const entry=bankState?.[tid], status=bankStatus(num,tid,entry);
  return status==='archived'||status==='deleted'?null:entry?.task||task(num,tid);
};
const activeBank=(num,bankState)=>[...new Set([...bank(num).map(t=>t.id),...Object.keys(bankState||{})])]
  .filter(tid=>!task(num,tid)?.supersededBy)
  .map(tid=>visibleTask(num,tid,bankState)).filter(Boolean);
const printable=value=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]).replace(/\r?\n/g,'<br>');
function editBank(num,bankState,action,data){
  if(action==='bank-save'){
    const raw=data.task||{};
    const tid=data.taskId||'json-'+id();
    const base=bankState[tid]?.task||task(num,tid);
    if(data.taskId&&(!base||bankState[tid]?.state==='deleted'))fail('Задача недоступна.');
    const {answer}=raw;
    if(!text(raw.question,4000)||typeof answer!=='number'||!Number.isFinite(answer))fail('Укажите условие и числовой ответ.');
    if(raw.hints!=null&&(!Array.isArray(raw.hints)||raw.hints.length>12||raw.hints.some(hint=>typeof hint!=='string')))fail('Подсказки должны быть списком строк.');
    const old=base?.variants.original;
    const question=printable(text(raw.question,4000));
    const variant={question,answer,hints:(raw.hints||[]).map(hint=>printable(text(hint,1000))),
      solution:printable(text(raw.solution,4000)),figure:old?.question===question?old.figure||'':'',vars:null,json:true};
    bankState[tid]={state:'active',task:{id:tid,number:text(raw.number,25)||base?.number||'Новая',
      title:text(raw.title,125)||base?.title||'Задача',topic:text(raw.topic,100)||base?.topic||'Дополнительные задачи',
      kind:raw.kind==='a'?'a':'p',source:text(raw.source,65),group:base?.group||'',pair:base?.pair||'',variants:{original:variant}}};
    return;
  }
  const tid=data.taskId;
  if(typeof tid!=='string'||(!task(num,tid)&&!Object.hasOwn(bankState,tid))||bankState[tid]?.state==='deleted')fail('Задача недоступна.');
  const state={'bank-archive':'archived','bank-restore':'active','bank-delete':'deleted'}[action];
  if(!state)fail('Действие недоступно.');
  const revision=task(num,tid)?.restoreRevision;
  bankState[tid]=state==='deleted'?{state}:{...bankState[tid],state,
    ...(state==='archived'&&revision?{archiveRevision:revision}:{})};
}
function bankArchive(num,bankState){
  return Object.entries(bankState||{}).filter(([tid,entry])=>bankStatus(num,tid,entry)==='archived')
    .map(([tid,entry])=>metadata(entry.task||task(num,tid),num));
}
function metadata(t,num) {
  const topic=t.topicName||bank(num).find(row=>row.topic===t.topic)?.topicName||t.topic;
  return {id:t.id,number:t.number,title:t.title,topic,kind:t.kind,source:t.source,type:t.type,method:t.method,difficulty:t.difficulty,sourceMeta:t.sourceMeta,realEge:t.realEge,provenance:t.provenance};
}
function resolveVariant(t,item){
  return t?.variants[(item.nativeRevision||0)<(t?.revision||1) && t?.variants['prior-'+item.variant] ? 'prior-'+item.variant : item.variant];
}
function question(num, item, teacher = false, bankState) {
  const t=item.bankVersion||task(num,item.taskId)||visibleTask(num,item.taskId,bankState);
  const v=resolveVariant(t,item);
  if(!v) fail('Задача недоступна.');
  const safe={...metadata(t,num),number:v.number||t.number,question:v.question,figure:v.figure,steps:v.hints.length,hasSolution:Boolean(v.solution),variant:item.variant,vars:v.vars||null,legacy:v.legacy===true,json:v.json===true,...(v.reviewMode?{reviewMode:true}:{})};
  if(item.variant!=='original'||v!==t.variants.original){
    delete safe.realEge;
    if(v.provenance)safe.provenance=v.provenance;else delete safe.provenance;
  }
  if(teacher){
    safe.answer=v.answer;
    if(v.json) safe.edit={hints:v.hints,solution:v.solution};
  }
  return safe;
}
const assignable=v=>Boolean(v&&!v.legacy&&!v.replaced&&(v.reviewMode||Number.isFinite(v.answer)));
function catalog(num, teacher, bankState) {
  return activeBank(num,bankState).flatMap(t=>{
    const options=Object.keys(t.variants).filter(k=>assignable(t.variants[k]));
    return options.map((variant,index)=>({
      ...question(num,{taskId:t.id,variant,nativeRevision:t.revision||1,bankVersion:bankState?.[t.id]?.task},teacher,bankState),
      cardId:index===0?t.id:t.id+'|'+variant,
      kind:index===0?t.kind:'a',
      title:t.title+(t.variants[variant].title?' · '+t.variants[variant].title:({home:num===10?' · аналог':' · домашний вариант',extra:' · дополнительный вариант'}[variant]||'')),
      options,
    }));
  });
}
function itemFor(num, tid, choice, origin=tid, now=Date.now(), bankState) {
  const t=visibleTask(num,tid,bankState);
  if(!t) fail('Задача не найдена.');
  const valid=Object.keys(t.variants).filter(k=>assignable(t.variants[k]));
  const variant=choice && valid.includes(choice)?choice:valid.includes('home')?'home':valid[0];
  if(!variant) fail('В задании пока нет проверки ответа.');
  return {id:id(),taskId:tid,origin,variant,nativeRevision:t.revision||1,wrong:0,hints:0,done:false,answers:[],markedAt:now,
    ...(bankState?.[tid]?.task?{bankVersion:t}:{})};
}
function alternatives(rec,num,item,now,bankState) {
  const t=visibleTask(num,item.taskId,bankState), root=visibleTask(num,item.origin,bankState)||t;
  const pool=activeBank(num,bankState);
  const peer=(t.pair && visibleTask(num,t.pair,bankState)) || pool.find(q=>q.id!==t.id && q.group===root.group && q.topic===root.topic);
  const versions=Object.keys(t.variants).filter(k=>k!==item.variant && !t.variants[k].legacy && Number.isFinite(t.variants[k].answer));
  const possible=[
    ...versions.filter(k=>k==='home'||k==='extra').map(k=>[t.id,k]),
    ...(peer?[ [peer.id,'original'] ]:[]),
    ...versions.filter(k=>k==='original').map(k=>[t.id,k]),
  ];
  const seen=new Set(rec.works.flatMap(w=>w.items.filter(i=>i.origin===item.origin).map(i=>i.taskId+':'+i.variant)));
  const [tid,variant]=possible.find(([i,k])=>!seen.has(i+':'+k)) || possible[0] || [t.id,item.variant];
  return itemFor(num,tid,variant,item.origin,now,bankState);
}
function queueReview(rec,w,num,item,now,bankState) {
  if(item.queued) return;
  item.queued=true;
  const round=(w.round||0)+1;
  let next=rec.works.find(review=>review.source===w.id&&review.state==='draft');
  if(!next){
    next={id:id(),source:w.id,kind:'review',round,title:'Работа над ошибками · раунд '+round,items:[],
      state:'draft',visible:false,created:now,opens:0,due:0};
    rec.works.unshift(next);
  }
  const reviewRoot=item.penaltyOf||item.id;
  if(!next.items.some(row=>row.reviewRoot===reviewRoot||(!row.reviewRoot&&row.origin===item.origin))){
    next.items.push({...alternatives(rec,num,item,now,bankState),reviewRoot});
  }
}
function closeIfComplete(rec,w,num,auto,now,bankState) {
  const relevant=w.items.filter(item=>item.done||visibleTask(num,item.taskId,bankState));
  if(!relevant.length || relevant.some(item=>!item.done)) return;
  w.state=w.kind==='review'?'archived':'done';
  w.closedAt=now;
  if(auto) rec.works.filter(review=>review.source===w.id&&review.state==='draft').forEach(review=>{
    review.state='assigned';review.visible=true;
  });
}
function graphHelpPenalty(rec,w,num,item,info,now){
  if(Number(num)!==8 || info.withTeacher || w?.kind!=='homework' || w.state!=='assigned')return;
  if(item.penaltyOf || w.items.some(row=>row.penaltyOf===item.id))return;
  const task=visibleTask(num,item.taskId,info.bankState);
  const peer=task?.pair&&visibleTask(num,task.pair,info.bankState);
  const next=peer&&assignable(peer.variants.original)?itemFor(num,peer.id,'original',item.origin,now,info.bankState):alternatives(rec,num,item,now,info.bankState);
  w.items.push({...next,penaltyOf:item.id});
}
function finishItem(rec,w,num,item,info,now) {
  if(Number(num)===8){
    if(info.penaltyErrors!==false&&item.wrong>=2)graphHelpPenalty(rec,w,num,item,info,now);
    closeIfComplete(rec,w,num,info.auto,now,info.bankState);
    return;
  }
  if(item.hints>0 || (info.penaltyErrors!==false&&item.wrong>=2)){
    if(w.kind==='homework'&&!item.penaltyOf&&!w.items.some(row=>row.penaltyOf===item.id)){
      w.items.push({...alternatives(rec,num,item,now,info.bankState),penaltyOf:item.id});
    }
    if(!info.reportOnly)queueReview(rec,w,num,item,now,info.bankState);
  }
  closeIfComplete(rec,w,num,info.auto,now,info.bankState);
}
function apply(rec, role, num, action, data, info, now=Date.now()) {
  if(!bank(num).length) fail('Тренажёр недоступен.');
  if(action==='task-flag'){
    const task=visibleTask(num,data.taskId,info.bankState),variant=data.variant||'original';
    if(!task?.variants[variant]||typeof data.on!=='boolean'||!['solved','personal'].includes(data.flag))fail('Проверьте отметку.');
    const key=variant==='original'?task.id:task.id+'|'+variant;
    const marks=(rec[data.flag==='solved'?'manualSolved':'personalHomework'] ||= {});
    marks[key]=data.on;
    if(role==='teacher'&&data.flag==='solved'){
      const reopen=row=>{
        if(!row||!row.done)return false;
        if(!row.teacherMarked||row.answers?.length)
          rec.removed.push({...row,title:row.title||'Решение до снятия отметки'});
        row.done=false;row.wrong=0;row.hints=0;row.answers=[];
        for(const field of ['solvedAt','teacherMarked','selfReviewed','queued','usedFormula','usedSolution','touchedAt'])delete row[field];
        return true;
      };
      if(!data.on)reopen(rec.practice[key]);
      for(const w of rec.works.filter(w=>w.visible&&['assigned','done'].includes(w.state))){
        let changed=false;
        for(const row of w.items.filter(i=>i.taskId===task.id&&i.variant===variant)){
          if(data.on&&!row.done){row.done=true;row.teacherMarked=true;row.solvedAt=now;changed=true;}
          else if(!data.on&&reopen(row))changed=true;
        }
        if(!changed)continue;
        if(data.on)closeIfComplete(rec,w,num,false,now,info.bankState);
        else{w.state='assigned';delete w.closedAt;}
      }
    }
    return {};
  }
  if(action==='favorite'){
    if(!visibleTask(num,data.taskId,info.bankState)) fail('Задача недоступна.');
    if(typeof data.on!=='boolean') fail('Проверьте отметку.');
    const key=data.variant&&data.variant!=='original'?data.taskId+'|'+data.variant:data.taskId;
    if(data.variant&&!visibleTask(num,data.taskId,info.bankState).variants[data.variant])fail('Вариант недоступен.');
    if(data.on) rec.favorites[key]=true; else delete rec.favorites[key];
    return {};
  }
  if(role==='teacher'){
    if(action==='task-flags-many'){
      const selected=Array.isArray(data.tasks)?data.tasks:[];
      if(!selected.length||selected.length>150||typeof data.on!=='boolean'||!['favorite','solved'].includes(data.flag))
        fail('Проверьте отметку.');
      for(const choice of selected){
        if(!visibleTask(num,choice?.taskId,info.bankState)?.variants[choice.variant||'original'])
          fail('Задача недоступна.');
      }
      for(const choice of selected){
        apply(rec,role,num,data.flag==='favorite'?'favorite':'task-flag',
          {taskId:choice.taskId,variant:choice.variant,flag:data.flag,on:data.on},info,now);
      }
      return {};
    }
    if(action==='weekly-many'){
      const selected=Array.isArray(data.tasks)?data.tasks:[];
      if(!selected.length||selected.length>150) fail('Выберите задачи.');
      for(const choice of selected){
        const {taskId,variant}=typeof choice==='string'?{taskId:choice}:choice||{};
        apply(rec,role,num,'weekly',{taskId,variant,marked:data.marked},info,now);
      }
      return {};
    }
    if(action==='weekly'){
      if(typeof data.marked!=='boolean') fail('Выберите действие.');
      const current=week(now);
      let w=data.workId ? rec.works.find(x=>x.id===data.workId && x.kind==='homework') : rec.works.find(x=>x.week===current.id && x.state!=='archived');
      if(!data.marked && w?.state==='archived') fail('Работа в архиве.');
      if(data.marked && data.workId) fail('Новые задачи можно добавить в текущую неделю.');
      const existing=w?.items.find(i=>data.itemId?i.id===data.itemId:!i.penaltyOf&&i.taskId===data.taskId&&(!data.variant||i.variant===data.variant));
      if(!data.marked){
        if(!existing) return {};
        if(existing.done) fail('У задачи уже есть сохранённый результат.');
        if(existing.wrong || existing.hints) rec.removed.push(existing);
        w.items=w.items.filter(i=>i!==existing);
        if(!w.items.length) rec.works=rec.works.filter(x=>x.id!==w.id);
        else closeIfComplete(rec,w,num,info.auto,now,info.bankState);
        return { workId:w.id };
      }
      if(existing) return { workId:w.id };
      const item=itemFor(num,data.taskId,data.variant,data.taskId,now,info.bankState);
      if(!w){
        w={id:id(),week:current.id,title:'ДЗ за неделю · '+current.label,kind:'homework',
          state:'assigned',visible:true,created:now,opens:0,due:0,items:[]};
        rec.works.unshift(w);
      }
      const penaltyIndex=w.items.findIndex(row=>row.penaltyOf);
      if(penaltyIndex<0) w.items.push(item);else w.items.splice(penaltyIndex,0,item);
      w.state='assigned';delete w.closedAt;
      return { workId:w.id };
    }
    const w=rec.works.find(entry=>entry.id===data.workId);
    if(!w) fail('Работа недоступна.');
    if(action==='approve' && w.state==='draft'){w.state='assigned';w.visible=true;return {};}
    if(action==='archive' && w.state!=='archived'){w.previous=w.state;w.state='archived';w.closedAt=now;return {};}
    if(action==='delete-archive' && w.state==='archived'){
      rec.removed.push(...w.items.filter(i=>i.done||i.wrong||i.hints).map(i=>({...i,title:w.title})));
      rec.works=rec.works.filter(entry=>entry!==w);
      return {};
    }
    if(action==='restore' && w.state==='archived'){
      w.state=w.previous || 'done';
      if(w.kind==='review' && count(w)===w.items.length) w.state='done';
      if(w.week && rec.works.some(x=>x!==w && x.week===w.week && x.state!=='archived')) fail('На эту неделю уже есть другая работа.');
      return {};
    }
    if(action==='dates' && w.state==='assigned'){
      const opens=parseDate(data.opens),due=parseDate(data.due);
      if(opens&&due&&due<opens) fail('Срок сдачи должен быть позже открытия.');
      Object.assign(w,{opens,due});
      return {};
    }
    fail('Действие недоступно.');
  }
  let w,item;
  if(data.workId){
    w=rec.works.find(entry=>entry.id===data.workId && entry.visible && entry.state!=='draft');
    if(!w || (w.state==='assigned' && early(w,now))) fail('Работа ещё недоступна.');
    item=w.items.find(i=>i.id===data.itemId);
    if(!item||(!item.done&&!visibleTask(num,item.taskId,info.bankState))) fail('Задача недоступна.');
  } else {
    const t=visibleTask(num,data.taskId,info.bankState);
    const variant=data.variant||'original';
    if(!t?.variants[variant]||t.variants[variant].legacy) fail('Задача недоступна.');
    const key=variant==='original'?t.id:t.id+'|'+variant;
    item=rec.practice[key] ||= itemFor(num,t.id,variant,t.id,now,info.bankState);
  }
  const v=resolveVariant(item.bankVersion||task(num,item.taskId),item);
  const clearManual=()=>{
    if(!rec.manualSolved)return;
    const key=item.variant==='original'?item.taskId:item.taskId+'|'+item.variant;
    if(rec.manualSolved[key]===false)delete rec.manualSolved[key];
  };
  if(action==='open') return {question:question(num,item,false,info.bankState)};
  if(action==='solution' && item.done && v.solution) return {help:v.solution};
  if((w && w.state!=='assigned')||item.done) fail('Задача завершена.');
  if(v.reviewMode){
    if(action==='solution'&&v.solution){item.hints++;item.touchedAt=now;return {help:v.solution};}
    if(action==='assistance'){
      item.hints++;item.touchedAt=now;return {};
    }
    if(action!=='review-complete')fail('Эту задачу можно отметить выполненной после разбора.');
    item.done=true;clearManual();item.selfReviewed=true;item.solvedAt=now;item.touchedAt=now;
    if(w)finishItem(rec,w,num,item,info,now);
    return {correct:true};
  }
  if(action==='native-progress'){
    const wrong=data.wrong, hints=data.hints;
    if(!Number.isSafeInteger(wrong)||wrong<0||wrong>10000||!Number.isSafeInteger(hints)||hints<0||hints>10000)fail('Некорректный счётчик попыток.');
    if(data.done===true && (typeof data.value!=='number'||!Number.isFinite(data.value)||Math.abs(data.value-v.answer)>1e-8*Math.max(1,Math.abs(v.answer))))
      fail('Проверьте вариант задачи перед сохранением результата.');
    const pending=Array.isArray(data.bad)?data.bad.slice(-10).map(value=>text(value,120)):[];
    const delta=Math.min(Math.max(0,wrong-item.wrong),10);
    const visible=pending.slice(-delta);
    for(let i=0;i<delta;i++)item.answers.push({answer:visible[i]||'',ok:false,at:now});
    const openedHelp=hints>item.hints;
    item.wrong=Math.max(item.wrong,wrong);item.hints=Math.max(item.hints,hints);item.touchedAt=now;
    if(openedHelp)graphHelpPenalty(rec,w,num,item,info,now);
    if(data.usedFormula)item.usedFormula=true;
    if(data.usedSolution)item.usedSolution=true;
    if(data.done===true){
      item.answers.push({answer:text(data.answer,120)||String(data.value),ok:true,at:now});
      item.done=true;clearManual();item.solvedAt=now;
      if(w)finishItem(rec,w,num,item,info,now);
    }
    return {correct:item.done};
  }
  if(action==='hint'){
    if(!v.hints.length) fail('Пошаговая подсказка не предусмотрена. Можно открыть разбор.');
    item.hints++; item.touchedAt=now;
    graphHelpPenalty(rec,w,num,item,info,now);
    return {help:v.hints[Math.min(item.hints-1,v.hints.length-1)]};
  }
  if(action==='solution'){
    if(!v.solution) fail('Разбор недоступен.');
    if(!item.hints) item.hints=1;
    item.usedSolution=true;
    graphHelpPenalty(rec,w,num,item,info,now);
    item.touchedAt=now;
    return {help:v.solution};
  }
  if(action==='answer'){
    const value=evaluate(data.answer);
    if(!Number.isFinite(value)) fail('Введите число или выражение. Например, 0,5 или 1/2.');
    const correct=Math.abs(value-v.answer)<=1e-8*Math.max(1,Math.abs(v.answer));
    item.answers.push({answer:text(data.answer),ok:correct,at:now});item.touchedAt=now;
    if(correct){item.done=true;clearManual();item.solvedAt=now;if(w)finishItem(rec,w,num,item,info,now);}
    else item.wrong++;
    return {correct};
  }
  fail('Действие недоступно.');
}
function copyHomework(source,target,num,workId,bankState,copyId=id(),now=Date.now()){
  const existing=target.works.find(work=>work.id===copyId);
  if(existing)return {workId:existing.id,count:existing.items.length,skipped:0};
  const work=source.works.find(row=>row.id===workId&&row.kind==='homework'&&row.visible&&row.state==='assigned');
  if(!work)fail('Назначенное домашнее задание не найдено.');
  const entries=work.items.filter(item=>!item.penaltyOf);
  const items=entries.filter(item=>visibleTask(num,item.taskId,bankState))
    .filter(item=>assignable(resolveVariant(item.bankVersion||task(num,item.taskId)||visibleTask(num,item.taskId,bankState),item)))
    .map(item=>({id:id(),taskId:item.taskId,origin:item.taskId,variant:item.variant,nativeRevision:item.nativeRevision||1,
      wrong:0,hints:0,done:false,answers:[],markedAt:now,...(item.bankVersion?{bankVersion:item.bankVersion}:{})}));
  if(!items.length)fail('В работе нет доступных задач для копирования.');
  target.works.unshift({id:copyId,kind:'homework',title:work.title,state:'assigned',visible:true,created:now,opens:0,due:0,items});
  return {workId:copyId,count:items.length,skipped:entries.length-items.length};
}
function view(rec, role, num, bankState) {
  const publicItem=({bankVersion,...item})=>item;
  const works=rec.works.filter(w=>role==='teacher'||(w.visible&&w.state!=='draft')).map(w=>{
    const items=w.items.filter(i=>i.done||!bankState||(banks[num]?visibleTask(num,i.taskId,bankState):!['archived','deleted'].includes(bankStatus(num,i.taskId,bankState[i.taskId])))).map(publicItem);
    const state=w.state==='assigned'&&items.every(i=>i.done)?(w.kind==='review'?'archived':'done'):w.state;
    return {...w,items,state};
  }).filter(w=>w.items.length||w.state==='archived');
  return {works,practice:Object.fromEntries(Object.entries(rec.practice).map(([key,item])=>[key,publicItem(item)])),
    favorites:rec.favorites,manualSolved:rec.manualSolved||{},personalHomework:rec.personalHomework||{},removed:role==='teacher'?rec.removed.map(publicItem):[]};
}
function digest(rec, now=Date.now()) {
  const visible=rec.works.filter(w=>w.visible&&w.state==='assigned');
  const times=visible.map(w=>status(w,now));
  return {count:visible.length,homeworkCount:visible.filter(w=>w.kind==='homework').length,
    current:times.includes('Долг')?'Долг':times.includes('Текущее ДЗ')?'Текущее ДЗ':times.includes('Предстоящее ДЗ')?'Предстоящее ДЗ':times[0]||'', complete:rec.works.filter(w=>w.state==='done').length};
}
const api={ensureBank,registry,week,dateInput,fmtDate,status,count,profile,loginKey,empty,question,catalog,apply,view,digest,evaluate,editBank,bankArchive,bankStatus,copyHomework};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
else window.PlatformModel=api;
})();
