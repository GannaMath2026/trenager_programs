(() => {
const zoned = new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Yekaterinburg', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
const shortDate = new Intl.DateTimeFormat('ru', { timeZone:'Asia/Yekaterinburg', dateStyle:'medium', timeStyle:'short' });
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

window.PlatformCalendar={week,dateInput,fmtDate,status,count,evaluate};
})();