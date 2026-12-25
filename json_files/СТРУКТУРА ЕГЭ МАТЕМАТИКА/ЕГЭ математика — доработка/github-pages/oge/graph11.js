(function () {
  'use strict';
  const MN='−';
  const math=value=>'\\('+value+'\\)';
  const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
  const fmt=value=>String(+Number(value).toFixed(3)).replace('-','−').replace('.',',');
  const label={line:'Прямая',quad:'Парабола',hyp:'Гипербола',root:'Квадратный корень',abs:'Модуль',types:'Разные графики',read:'Чтение графика'};
  const memos={
    line:[math('y=kx+b'),[
      ['k — наклон',math('k>0')+' — прямая поднимается слева направо. '+math('k<0')+' — опускается. '+math('k=0')+' — горизонтальна.'],
      ['b — пересечение с осью Oy','При '+math('x=0')+' получаем '+math('y=b')+'. Точка пересечения — '+math('(0;b)')+'.']
    ],math('y=-2x+3')+' убывает и пересекает ось '+math('Oy')+' в точке '+math('(0;3)')+'.'],
    quad:[math('y=ax^2+bx+c'),[
      ['a — направление и ширина',math('a>0')+' — ветви вверх, '+math('a<0')+' — вниз. Чем больше '+math('|a|')+', тем уже парабола.'],
      ['a и b — положение вершины',math('x_0=-\\frac{b}{2a}')+'. Одинаковые знаки — «скучно»: вершина слева от '+math('Oy')+'. Разные — «весело»: вершина справа. При '+math('b=0')+' вершина на оси '+math('Oy')+'.'],
      ['c — пересечение с осью Oy','При '+math('x=0')+' получаем точку '+math('(0;c)')+'.']
    ],math('y=2x^2-4x+3')+' имеет ветви вверх, вершина справа при '+math('x_0=1')+', пересечение с '+math('Oy')+' — '+math('(0;3)')+'.'],
    hyp:[math('y=\\frac{k}{x}'),[
      ['k — произведение координат',math('k=xy')+' для любой точки графика.'],
      ['Знак k — четверти',math('k>0')+' — I и III четверти. '+math('k<0')+' — II и IV. Чем больше '+math('|k|')+', тем дальше ветви от осей.']
    ],'Для точки '+math('(-2;3)')+' на гиперболе '+math('k=-2\\cdot3=-6')+'.'],
    root:[math('y=a\\sqrt{x-h}+b'),[
      ['h и b — начало кривой','Кривая начинается в точке '+math('(h;b)')+' и идёт вправо.'],
      ['a — направление и растяжение',math('a>0')+' — кривая поднимается, '+math('a<0')+' — опускается. Чем больше '+math('|a|')+', тем сильнее растяжение по вертикали.']
    ],math('y=-2\\sqrt{x-1}+3')+' начинается в '+math('(1;3)')+' и опускается вправо.'],
    abs:[math('y=a|x-h|+b'),[
      ['h и b — вершина','Излом находится в точке '+math('(h;b)')+'.'],
      ['a — направление и наклон',math('a>0')+' — обе стороны идут вверх от вершины, '+math('a<0')+' — вниз. Чем больше '+math('|a|')+', тем уже угол.'],
      ['Модуль всей функции','У графика '+math('y=|f(x)|')+' часть ниже оси '+math('Ox')+' отражается вверх.']
    ],math('y=-|x+2|+1')+' имеет вершину '+math('(-2;1)')+' и направлен вниз.'],
    discriminant:[math('D=b^2-4ac'),[
      ['D > 0','Две общие точки с осью '+math('Ox')+'.'],
      ['D = 0','Парабола касается оси '+math('Ox')+' вершиной.'],
      ['D < 0','Общих точек с осью '+math('Ox')+' нет.']
    ],'Для '+math('y=x^2+2x+1')+' получаем '+math('D=2^2-4\\cdot1\\cdot1=0')+'.'],
    vertex:[math('y=a(x-p)^2+q'),[
      ['Вершина','Прочитайте с графика координаты '+math('(p;q)')+'.'],
      ['Вторая точка','Подставьте её координаты и вычислите '+math('a')+'. Раскройте скобки и найдите '+math('b=-2ap')+' и '+math('c=ap^2+q')+'.']
    ],'Вершина '+math('(1;2)')+' и точка '+math('(2;4)')+' дают '+math('4=a+2\\Rightarrow a=2')+'.'],
    types:['Как узнать график по формуле',[
      ['Квадрат x','Если старшая степень '+math('x^2')+' с ненулевым коэффициентом, это парабола.'],
      ['x в знаменателе','В формуле вида '+math('y=k/x')+' это гипербола.'],
      ['x под корнем',math('y=\\sqrt{x}')+' — корневая кривая.'],
      ['x в первой степени',math('y=\\frac{3x-2}{5}')+' — прямая. Число '+math('5')+' в знаменателе не меняет тип графика.'],
      ['x под модулем',math('y=|x-1|')+' имеет излом. У модуля всей функции отражается её отрицательная часть.']
    ],'В '+math('y=\\frac{x-2}{4}')+' знаменатель постоянный, а '+math('x')+' в первой степени. Это прямая.'],
    read:['Проверка утверждений по графику',[
      ['Значение функции','Найдите '+math('x')+' по горизонтали. Поднимитесь или опуститесь до графика. Высота точки — '+math('f(x)')+'.'],
      ['Сравнение значений','Сравните высоты двух точек графика.'],
      ['Знак и изменение','Выше оси '+math('Ox')+' значение положительно, ниже — отрицательно. Для возрастания и убывания смотрите на график слева направо на указанном промежутке.'],
      ['Наименьшее или наибольшее значение','Для параболы прочитайте ординату вершины и проверьте направление ветвей.']
    ],'Если при '+math('x=2')+' график проходит через '+math('(2;-1)')+', то '+math('f(2)=-1')+'.']
  };
  function memo(mode,detail) {
    const keys=mode?(detail&&memos[detail]?[mode,detail]:[mode]):['line','quad','hyp','root','abs','types','read'];
    return '<div class="graph11-memos">'+keys.map(key=>{
      const [formula,rows,example]=memos[key];
      return '<section><h3>'+escape(label[key]||({vertex:'Коэффициенты по вершине и точке',discriminant:'Знак дискриминанта'}[key]))+'</h3><div class="graph11-formula">'+formula+'</div><dl>'+
        rows.map(([term,value])=>'<dt>'+escape(term)+'</dt><dd>'+value+'</dd>').join('')+'</dl><p class="graph11-example"><strong>Пример.</strong> '+example+'</p></section>';
    }).join('')+'</div>';
  }
let _pc=0;
function plot(o){o=o||{};const R=o.R||6,Rx=o.Rx||R,Ry=o.Ry||R,W=o.w||220,pad=o.pad==null?16:o.pad;
 const yMin=o.yMin??-Ry,yMax=o.yMax??Ry;
 const s=(W-2*pad)/(2*Rx),H=(yMax-yMin)*s+2*pad;
 const X=x=>pad+(x+Rx)*s,Y=y=>pad+(yMax-y)*s;const id='c'+(++_pc);let g='';const f1=v=>v.toFixed(1);
 if(o.grid){for(let i=-Math.floor(Rx);i<=Math.floor(Rx);i++)g+=`<line x1="${f1(X(i))}" y1="${pad}" x2="${f1(X(i))}" y2="${f1(H-pad)}" stroke="#dfe6f1" stroke-width="1"/>`;
  for(let j=Math.ceil(yMin);j<=Math.floor(yMax);j++)g+=`<line x1="${pad}" y1="${f1(Y(j))}" x2="${f1(W-pad)}" y2="${f1(Y(j))}" stroke="#dfe6f1" stroke-width="1"/>`;}
 const y0=Y(0),x0=X(0);
 g+=`<line x1="${pad-6}" y1="${f1(y0)}" x2="${W-pad+6}" y2="${f1(y0)}" stroke="#22304d" stroke-width="1.5"/><line x1="${f1(x0)}" y1="${f1(H-pad+6)}" x2="${f1(x0)}" y2="${pad-6}" stroke="#22304d" stroke-width="1.5"/>`;
 g+=`<polygon points="${W-pad+7},${f1(y0)} ${W-pad-1},${f1(y0-3.5)} ${W-pad-1},${f1(y0+3.5)}" fill="#22304d"/><polygon points="${f1(x0)},${pad-7} ${f1(x0-3.5)},${pad+1} ${f1(x0+3.5)},${pad+1}" fill="#22304d"/>`;
 const T=(x,y,t,an,sz,c,st)=>`<text x="${f1(x)}" y="${f1(y)}" font-size="${sz||10}" fill="${c||'#22304d'}" text-anchor="${an||'middle'}"${st?' font-style="italic"':''} font-weight="700">${t}</text>`;
 g+=T(W-pad+2,y0-7,'x',0,12,0,1)+T(x0+10,pad-2,'y',0,12,0,1)+T(x0-7,y0+12,'0','end',10);
 if(o.nums){const st=o.step||1;for(let i=-Math.floor(Rx);i<=Math.floor(Rx);i+=st){if(!i)continue;g+=T(X(i),y0+12,String(i).replace('-',MN),0,8.5);}for(let j=Math.ceil(yMin/st)*st;j<=Math.floor(yMax);j+=st){if(!j)continue;g+=T(x0-4,Y(j)+3,String(j).replace('-',MN),'end',8.5);}}
 else if(o.grid){g+=T(X(1),y0+12,'1')+T(x0-4,Y(1)+3,'1','end');}
 (o.segs||[]).forEach(q=>{g+=`<line x1="${f1(X(q.x0))}" y1="${f1(y0)}" x2="${f1(X(q.x1))}" y2="${f1(y0)}" stroke="${q.col}" stroke-width="${q.w||5}" stroke-linecap="round" opacity=".7"/>`;});
 let cv='';(o.fns||[]).forEach(F=>{const a=F.x0!=null?F.x0:-Rx-.5,b=F.x1!=null?F.x1:Rx+.5;const n=Math.ceil((b-a)/0.04);let d='',pen=false,py=null;
  for(let i=0;i<=n;i++){const x=a+(b-a)*i/n;const y=F.f(x);if(!isFinite(y)||Math.abs(y)>Math.max(Math.abs(yMin),yMax)*4){pen=false;py=null;continue;}if(py!=null&&Math.abs(y-py)>(yMax-yMin)*.75)pen=false;d+=(pen?'L':'M')+f1(X(x))+','+f1(Y(y));pen=true;py=y;}
  cv+=`<path d="${d}" fill="none" stroke="${F.col||'#2f6fe4'}" stroke-width="${F.w||2.4}"${F.dash?' stroke-dasharray="5 4"':''} stroke-linecap="round" stroke-linejoin="round"/>`;});
 g+=`<g clip-path="url(#${id})">${cv}</g>`;
 (o.guides||[]).forEach(p=>{g+='<path d="M'+X(p.x)+' '+Y(0)+'V'+Y(p.y)+'H'+X(0)+'" stroke="#1b8c6b" stroke-dasharray="4 4" fill="none"/>';});
 (o.pts||[]).forEach(p=>{g+=`<circle cx="${f1(X(p.x))}" cy="${f1(Y(p.y))}" r="${p.r||3.4}" fill="${p.col||'#e5484d'}"/>`;if(p.t)g+=T(X(p.x)+(p.dx||8),Y(p.y)+(p.dy||-6),p.t,p.an||'start',p.sz||11,p.col||'#e5484d');});
 return `<svg viewBox="0 0 ${W} ${f1(H)}" xmlns="http://www.w3.org/2000/svg" font-family="'Segoe UI',Arial,sans-serif"><defs><clipPath id="${id}"><rect x="${pad-2}" y="${pad-2}" width="${W-2*pad+4}" height="${f1(H-2*pad+4)}"/></clipPath></defs>${g}</svg>`;}
  const modes={
    line:{sl:[['k',1,-4,4,.25],['b',1,-5,5,.25]],fn:(x,p)=>p.k*x+p.b,formula:p=>'y='+fmt(p.k)+'x+('+fmt(p.b)+')'},
    quad:{sl:[['a',1,-3,3,.25],['b',-2,-6,6,.25],['c',1,-5,5,.25]],fn:(x,p)=>p.a*x*x+p.b*x+p.c,formula:p=>'y='+fmt(p.a)+'x^2+('+fmt(p.b)+')x+('+fmt(p.c)+')',nonzero:'a'},
    hyp:{sl:[['k',2,-8,8,.5],['h',0,-4,4,.5],['b',0,-4,4,.5]],fn:(x,p)=>p.k/(x-p.h)+p.b,formula:p=>'y=\\frac{'+fmt(p.k)+'}{x-('+fmt(p.h)+')}+('+fmt(p.b)+')',nonzero:'k'},
    root:{sl:[['a',1,-3,3,.25],['h',0,-5,5,.5],['b',0,-5,5,.5]],fn:(x,p)=>p.a*Math.sqrt(x-p.h)+p.b,formula:p=>'y='+fmt(p.a)+'\\sqrt{x-('+fmt(p.h)+')}+('+fmt(p.b)+')',nonzero:'a'},
    abs:{sl:[['a',1,-3,3,.25],['h',0,-5,5,.5],['b',0,-5,5,.5]],fn:(x,p)=>p.a*Math.abs(x-p.h)+p.b,formula:p=>'y='+fmt(p.a)+'|x-('+fmt(p.h)+')|+('+fmt(p.b)+')',nonzero:'a'}
  };
  function functions(mode,parameters,absolute,color,width) {
    const f=x=>{const y=modes[mode].fn(x,parameters);return absolute?Math.abs(y):y;};
    const curve={f,col:color,w:width};
    if(mode==='hyp')return [{...curve,x1:parameters.h-.015},{...curve,x0:parameters.h+.015}];
    if(mode==='root')return [{...curve,x0:parameters.h}];
    return [curve];
  }
  const C='#2468cb', GREY='#a2aab7', GREEN='#118060', RED='#a83f58';
  const defaults=mode=>Object.fromEntries(modes[mode].sl.map(([key,value])=>[key,value]));
  const texNum=value=>fmt(value).replace('−','-').replace(',','{,}');
  function equation(mode,p) {
    const term=(x,symbol='')=>x<0?'-'+texNum(-x)+symbol:'+'+texNum(x)+symbol;
    const shift=p.h===0?'x':p.h>0?'x-'+texNum(p.h):'x+'+texNum(-p.h);
    const tail=p.b?term(p.b):'';
    if(mode==='line')return 'y='+texNum(p.k)+'x'+tail;
    if(mode==='quad')return 'y='+texNum(p.a)+'x^2'+(p.b?term(p.b,'x'):'')+(p.c?term(p.c):'');
    if(mode==='hyp')return 'y=\\frac{'+texNum(p.k)+'}{'+shift+'}'+tail;
    if(mode==='root')return 'y='+texNum(p.a)+'\\sqrt{'+shift+'}'+tail;
    return 'y='+texNum(p.a)+'|'+shift+'|'+tail;
  }
  const explanations={
    line:p=>'Пересечение с Oy: (0; '+fmt(p.b)+'). '+(p.k>0?'Прямая возрастает.':p.k<0?'Прямая убывает.':'Прямая горизонтальна.'),
    quad:p=>'a = '+fmt(p.a)+': ветви '+(p.a>0?'вверх':'вниз')+'. Вершина при x = '+fmt(-p.b/(2*p.a))+'. Пересечение с Oy: (0; '+fmt(p.c)+').',
    hyp:p=>'Для каждой точки (x; y) выполняется (x − h)(y − b) = '+fmt(p.k)+'.'+(p.h||p.b?' Центр сдвига: ('+fmt(p.h)+'; '+fmt(p.b)+').':p.k>0?' Ветви в I и III четвертях.':' Ветви во II и IV четвертях.'),
    root:p=>'Начало в ('+fmt(p.h)+'; '+fmt(p.b)+'). Кривая '+(p.a>0?'поднимается':'опускается')+' вправо.',
    abs:p=>'Вершина в ('+fmt(p.h)+'; '+fmt(p.b)+'). Ветви '+(p.a>0?'вверх':'вниз')+'.'
  };
  const recognition={
    quad:['y=x^2-2','x² в формуле','Ненулевая степень два задаёт параболу.',{a:1,b:0,c:-2}],
    hyp:['y=\\frac{3}{x}','x в знаменателе','У вида k/x две ветви. Знак k определяет четверти.',{k:3,h:0,b:0}],
    root:['y=\\sqrt{x}','x под корнем','У кривой есть начало. Для √x оно находится в (0; 0).',{a:1,h:0,b:0}],
    line:['y=\\frac{3x-2}{5}','x в первой степени','Деление на постоянное число сохраняет линейную функцию.',{k:.6,b:-.4}],
    abs:['y=|x-1|','x под модулем','Линейное выражение под модулем образует излом.',{a:1,h:1,b:0}]
  };
  function renderRecognition(host,typeset) {
    const buttons=Object.entries(recognition).map(([key,[formula]])=>'<button type="button" class="quiet" data-graph-type="'+key+'">'+math(formula)+'</button>').join('');
    host.innerHTML='<div class="actions graph11-recognition">'+buttons+'</div><div class="graph11-scene-body"></div>';
    const body=host.querySelector('.graph11-scene-body');
    function show(key){
      const [formula,clue,reason,p]=recognition[key];
      for(const button of host.querySelectorAll('[data-graph-type]'))button.setAttribute('aria-pressed',String(button.dataset.graphType===key));
      body.innerHTML='<div class="graph11-scene-copy"><h3>'+label[key]+'</h3><p class="graph11-formula">'+math(formula)+'</p><p><strong>'+clue+'</strong></p><p>'+reason+'</p></div>'+
        '<div class="graph11-plot">'+plot({R:6,w:460,grid:1,nums:1,fns:functions(key,p,false,C,3)})+'</div>';
      typeset(body);
    }
    host.onclick=e=>{const button=e.target.closest('[data-graph-type]');if(button)show(button.dataset.graphType);};
    show('quad');
    typeset(host.querySelector('.graph11-recognition'));
  }
  function plain(html) {
    const view=document.createElement('template');view.innerHTML=html;return view.content.textContent.trim();
  }
  function figure(html) {
    const view=document.createElement('template');view.innerHTML=html||'';
    return [...view.content.querySelectorAll('.fo')].map(node=>{
      const copy=node.cloneNode(true), marker=copy.querySelector('b');
      const number=marker?.textContent.trim();marker?.remove();
      return {number,html:copy.innerHTML.trim(),text:copy.textContent.trim()};
    });
  }
  function evidence(statement,example) {
    const value=x=>example.a*(x-example.x)**2+example.y;
    const ns='[-−]?\\d+(?:[,.]\\d+)?', coord=new RegExp('f\\(('+ns+')\\)','g');
    const xs=[...statement.matchAll(coord)].map(m=>Number(m[1].replace('−','-').replace(',','.')));
    if(xs.length)return {points:xs.map(x=>({x,y:value(x)})),copy:xs.map(x=>math('f('+texNum(x)+')='+texNum(value(x)))).join(' и ')+(xs.length===1?'. Сравниваем найденное значение с числом в утверждении.':'. Сравниваем высоты отмеченных точек.')};
    if(/наименьшее|наибольшее/.test(statement))return {points:[{x:example.x,y:example.y}],copy:'Отмечаем вершину. Её ордината '+math(texNum(example.y))+' — '+(example.a>0?'наименьшее':'наибольшее')+' значение.'};
    if(/возрастает|убывает/.test(statement)){
      const range=statement.match(new RegExp('[\\[(]('+ns+');\\s*\\+?∞|[−-]∞;\\s*('+ns+')'));
      const right=Boolean(range?.[1]),raw=range?.[1]||range?.[2];
      const edge=raw?Number(raw.replace('−','-').replace(',','.')):example.x;
      return {points:[{x:example.x,y:example.y}],ranges:[[right?edge:-7,right?7:edge]],copy:'Выделяем указанный промежуток. Сравниваем его с осью симметрии '+math('x='+texNum(example.x))+'. На разных сторонах вершины направление меняется.'};
    }
    const match=statement.match(new RegExp('('+ns+')\\s*<\\s*x\\s*<\\s*('+ns+')'));
    const outside=[...statement.matchAll(new RegExp('x\\s*[<>]\\s*('+ns+')','g'))].map(m=>Number(m[1].replace('−','-')));
    const ranges=match?[[Number(match[1].replace('−','-')),Number(match[2].replace('−','-'))]]:outside.length===2?[[-7,outside[0]],[outside[1],7]]:[[-7,7]];
    return {points:[],ranges,copy:'На выделенных промежутках проверяем, выше или ниже оси Ox лежит график.'};
  }
  function renderReading(host,tasks,typeset) {
    const examples=tasks.filter(task=>task.graph11?.read);
    if(!examples.length){host.textContent='Для этого раздела пока нет графиков.';return;}
    let current=0, step=-1;
    const select='<label>Задача<select data-reading-task>'+examples.map((task,i)=>'<option value="'+i+'">№ '+escape(task.number)+'</option>').join('')+'</select></label>';
    host.innerHTML=select+'<div class="graph11-read-content"></div>';
    const body=host.querySelector('.graph11-read-content');
    function draw(previous=-1){
      const task=examples[current],ex=task.graph11.read, options=figure(task.figure);
      const selected=step<0?null:evidence(options[step].text,ex);
      const marks=selected?.points.map(point=>({...point,col:GREEN,t:'('+fmt(point.x)+'; '+fmt(point.y)+')'}))||[];
      const f=x=>ex.a*(x-ex.x)**2+ex.y, style={f,col:C,w:2.5};
      const fns=[style,...(selected?.ranges||[]).map(([x0,x1])=>({f,col:GREEN,w:4,x0,x1}))];
      const focusY=[ex.y,...marks.map(point=>point.y)];
      const yMin=Math.min(-2,Math.floor(Math.min(...focusY))-2);
      const yMax=Math.max(2,Math.ceil(Math.max(...focusY))+2);
      body.innerHTML='<p>'+task.question+'</p><div class="graph11-scene-body"><div class="graph11-scene-copy"><div class="graph11-statements">'+options.map((option,i)=>
        '<button type="button" class="quiet" data-reading-step="'+i+'" aria-pressed="'+(step===i)+'">'+(i+1)+') '+option.html+'</button>').join('')+'</div>'+
        (selected?'<div class="graph11-reading-note"><p>'+selected.copy+'</p><strong>'+(ex.truth[step]?'Верно':'Неверно')+'</strong></div>':'<p>Выберите утверждение, чтобы проверить его на графике.</p>')+
        '</div><div class="graph11-plot graph11-reading-plot">'+plot({Rx:7,yMin,yMax,w:450,grid:1,nums:1,fns,pts:marks,guides:marks})+'</div></div>';
      if(previous>=0)body.querySelector('[data-reading-step="'+previous+'"]')?.focus();
      typeset(body);
    }
    host.onchange=e=>{if(e.target.matches('[data-reading-task]')){current=Number(e.target.value);step=-1;draw();}};
    body.onclick=e=>{const button=e.target.closest('[data-reading-step]');if(button){step=Number(button.dataset.readingStep);draw(step);}};
    draw();
  }
  function scene(host,initial,tasks,typeset) {
    host.innerHTML='<nav class="actions graph11-tabs" aria-label="Графики">'+Object.keys(label).map(key=>'<button type="button" class="quiet" data-graph-mode="'+key+'">'+label[key]+'</button>').join('')+'</nav><div class="graph11-scene-content"></div>';
    const container=host.querySelector('.graph11-scene-content');
    const states=new Map();
    function open(mode){
      for(const button of host.querySelectorAll('[data-graph-mode]'))button.setAttribute('aria-pressed',String(button.dataset.graphMode===mode));
      const body=document.createElement('div');container.replaceChildren(body);
      if(mode==='types'){renderRecognition(body,typeset);return;}
      if(mode==='read'){renderReading(body,tasks,typeset);return;}
      const spec=modes[mode];
      if(!states.has(mode))states.set(mode,{p:defaults(mode),absolute:false,ghost:null});
      const state=states.get(mode);
      body.innerHTML='<div class="graph11-scene-body"><div class="graph11-scene-copy"><div class="graph11-formula" data-equation></div>'+
        spec.sl.map(([key,_,min,max,step])=>'<label class="graph11-slider"><span>'+key+' = <output data-coefficient="'+key+'"></output></span><input aria-label="'+key+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+state.p[key]+'" data-slider="'+key+'"></label>').join('')+
        '<button type="button" class="quiet" data-graph-abs>Модуль функции</button><p class="graph11-scene-info"></p><p class="note">Серый график показывает положение до последнего движения.</p></div><div class="graph11-plot"></div></div>';
      const graph=body.querySelector('.graph11-plot'), formula=body.querySelector('[data-equation]'), button=body.querySelector('[data-graph-abs]');
      let active=null;
      function start(input){active=input;state.ghost={p:{...state.p},absolute:state.absolute};}
      function redraw(){
        const ghost=state.ghost?functions(mode,state.ghost.p,state.ghost.absolute,GREY,3):[];
        graph.innerHTML=plot({R:7,w:500,grid:1,nums:1,fns:[...ghost,...functions(mode,state.p,state.absolute,C,3.8)]});
        formula.innerHTML=math(state.absolute?'y=\\left|'+equation(mode,state.p).slice(2)+'\\right|':equation(mode,state.p));
        for(const value of body.querySelectorAll('[data-coefficient]'))value.textContent=fmt(state.p[value.dataset.coefficient]);
        button.setAttribute('aria-pressed',String(state.absolute));
        body.querySelector('.graph11-scene-info').textContent=state.absolute?'Часть графика ниже Ox отражается вверх.':explanations[mode](state.p);
        typeset(formula);
      }
      for(const input of body.querySelectorAll('[data-slider]')){
        input.addEventListener('pointerdown',()=>start(input));
        input.addEventListener('keydown',e=>{if(/^(Arrow|Page|Home|End)/.test(e.key)&&active!==input)start(input);});
        input.addEventListener('pointerup',()=>{active=null;});
        input.addEventListener('pointercancel',()=>{active=null;});
        input.addEventListener('keyup',()=>{active=null;});
        input.addEventListener('blur',()=>{active=null;});
        input.addEventListener('input',()=>{
          if(active!==input)start(input);
          const key=input.dataset.slider;
          let value=Number(input.value);
          if(value===0&&key===spec.nonzero){value=state.p[key]>0?-Number(input.step):Number(input.step);input.value=value;}
          state.p[key]=value;
          redraw();
        });
      }
      button.onclick=()=>{state.ghost={p:{...state.p},absolute:state.absolute};state.absolute=!state.absolute;redraw();};
      redraw();
    }
    host.onclick=e=>{const tab=e.target.closest('[data-graph-mode]');if(tab)open(tab.dataset.graphMode);};
    open(label[initial]?initial:'line');
  }
  const letter=['А','Б','В','Г'];
  function answer(task,values=[]) {
    const info=task.graph11;
    if(!info)return '<label>Ответ<input id="answer" name="answer" autocomplete="off" required></label>';
    if(info.kind==='read')return '<fieldset class="graph11-read-answer"><legend>Номера утверждений</legend><div class="actions">'+[1,2,3].map(n=>
      '<label class="graph11-toggle"><input type="checkbox" name="graph-answer" value="'+n+'"'+(values.includes(String(n))?' checked':'')+'><span>'+n+'</span></label>').join('')+'</div></fieldset>';
    const columns=info.kind==='match'?letter.slice(0,3):info.kind==='abc'?['a','b','c']:info.kind==='multi'?letter:['k'];
    return '<table class="graph11-answer"><caption>Ответ</caption><thead><tr>'+columns.map(key=>'<th scope="col">'+key+'</th>').join('')+'</tr></thead><tbody><tr>'+
      columns.map((key,i)=>'<td>'+(info.kind==='match'?'<div class="graph11-picks">'+[1,2,3].map(n=>
        '<label><input type="radio" name="graph-choice-'+i+'" value="'+n+'" aria-label="'+key+': '+n+'" required'+(values[i]===String(n)?' checked':'')+'><span>'+n+'</span></label>').join('')+'</div>':
      '<input aria-label="'+key+'" inputmode="decimal" autocomplete="off" name="graph-answer" maxlength="24" value="'+escape(values[i]||'')+'" required>')+'</td>').join('')+'</tr></tbody></table>';
  }
  function submit(task,data) {
    const values=task.graph11?.kind==='match'?[0,1,2].map(i=>String(data.get('graph-choice-'+i)||'')):
      data.getAll('graph-answer').map(value=>String(value).trim());
    if(!task.graph11)return {values,value:data.get('answer')};
    if(!values.length||values.some(value=>!value))return {values,value:''};
    const kind=task.graph11.kind;
    const value=kind==='abc'?values.map((entry,i)=>'abc'[i]+' = '+entry).join(', '):values.join(kind==='multi'?'; ':'');
    return {values,value};
  }
  function solution(host,task,markup,typeset) {
    if(task.graph11?.kind!=='match'){
      if(task.graph11?.kind==='read'){
        renderReading(host,[task],typeset);
        const summary=document.createElement('div');summary.className='graph11-solution-note';
        summary.innerHTML=markup;
        host.append(summary);
        typeset(summary);
      }else{
        host.innerHTML='<div class="graph11-plot">'+(task.figure||'')+'</div><div class="graph11-solution-note">'+markup+'</div>';
        typeset(host);
      }
      return;
    }
    const art=document.createElement('template');art.innerHTML=task.figure;
    const plots=[...art.content.querySelectorAll('.gp')], choices=figure(task.figure);
    const rows=markup.split(/<br\s*\/?>/i).map(plain);
    const matches=rows.map((row,index)=>{
      const result=row.match(/Это (?:формула|утверждение|вариант)\s*(\d+)\.?/i);
      return result&&{index,number:Number(result[1]),text:row.slice(0,result.index).replace(/^[АБВГ]\)\s*/, '').trim()};
    }).filter(Boolean);
    if(matches.length!==plots.length){host.innerHTML='<div class="graph11-solution-note">'+markup+'</div>';typeset(host);return;}
    host.innerHTML='<div class="graph11-link-board"><svg class="graph11-link-lines" aria-hidden="true"></svg><div class="graph11-link-choices">'+choices.map((choice,i)=>
      '<button type="button" class="quiet" data-link-formula="'+(i+1)+'">'+escape(choice.number)+' '+choice.html+'</button>').join('')+'</div><div class="graph11-link-plots">'+plots.map((plot,i)=>
      '<div data-link-plot="'+i+'">'+plot.innerHTML+'</div>').join('')+'</div></div><p class="graph11-solution-note" aria-live="polite"></p>';
    const board=host.querySelector('.graph11-link-board'), lines=host.querySelector('.graph11-link-lines'), note=host.querySelector('.graph11-solution-note');
    let active=1;
    function draw(){
      if(!board.isConnected)return;
      const rect=board.getBoundingClientRect();
      lines.setAttribute('viewBox','0 0 '+rect.width+' '+rect.height);
      lines.innerHTML=matches.map(match=>{
        const a=host.querySelector('[data-link-formula="'+match.number+'"]').getBoundingClientRect(),
          b=host.querySelector('[data-link-plot="'+match.index+'"]').getBoundingClientRect(),
          x1=a.left+a.width/2-rect.left,y1=a.bottom-rect.top,x2=b.left+b.width/2-rect.left,y2=b.top-rect.top;
        return '<path d="M'+x1+' '+y1+' C'+x1+' '+(y1+20)+' '+x2+' '+(y2-20)+' '+x2+' '+y2+'" class="'+(match.number===active?'active':'')+'"/>';
      }).join('');
    }
    function select(number){
      active=number;
      const match=matches.find(row=>row.number===number);
      for(const button of host.querySelectorAll('[data-link-formula]'))button.setAttribute('aria-pressed',String(Number(button.dataset.linkFormula)===number));
      for(const card of host.querySelectorAll('[data-link-plot]'))card.classList.toggle('active',Number(card.dataset.linkPlot)===match.index);
      const formula=choices[number-1];
      const clue=task.graph11.mode==='types'?(formula.html.includes('<sup>2</sup>')?'Квадрат x указывает на параболу.':
        formula.html.includes('class="de">x')?'Переменная в знаменателе указывает на гиперболу.':
        formula.html.includes('class="sq"')?'Переменная под корнем указывает на корневую кривую.':
        'Переменная в первой степени с постоянным знаменателем задаёт прямую.')+' ':'';
      note.innerHTML='<strong>График '+letter[match.index]+'.</strong> '+escape(clue+match.text);
      draw();
    }
    host.onclick=e=>{const button=e.target.closest('[data-link-formula]');if(button)select(Number(button.dataset.linkFormula));};
    const observer=new ResizeObserver(()=>{if(board.isConnected)draw();else observer.disconnect();});observer.observe(board);
    host.closest('dialog')?.addEventListener('close',()=>observer.disconnect(),{once:true});
    select(1);typeset(host);
  }
  const questions={
    line:[['Какой коэффициент задаёт наклон?',['k','b','y'],0],['Прямая опускается слева направо. Каков знак k?',['k > 0','k < 0','k = 0'],1],['Где график y = −2x + 3 пересекает Oy?',['(3; 0)','(0; −2)','(0; 3)'],2]],
    quad:[['У y = −2x² + 4x + 1 куда направлены ветви?',['Вверх','Вниз','Вправо'],1],['a и b одного знака. Где вершина?',['Слева от Oy','Справа от Oy','На Oy'],0],['Какой коэффициент задаёт пересечение с Oy?',['a','b','c'],2]],
    hyp:[['В каких четвертях лежит y = 6/x?',['II и IV','I и III','I и IV'],1],['На графике отмечена точка (−2; 3). Чему равно k?',['−6','6','1'],0]],
    root:[['Где начинается y = √(x − 2) + 1?',['(−2; 1)','(2; −1)','(2; 1)'],2],['Куда идёт y = −√x при увеличении x?',['Вверх','Вниз','Горизонтально'],1]],
    abs:[['Где вершина y = |x + 2| − 1?',['(−2; −1)','(2; −1)','(−2; 1)'],0],['Что происходит с частью графика ниже Ox при переходе к y = |f(x)|?',['Сдвигается вправо','Исчезает','Отражается вверх'],2]],
    types:[['Какой график у y = (3x − 2)/5?',['Гипербола','Прямая','Парабола'],1],['Какой график у y = 3/x?',['Корневая кривая','Парабола','Гипербола'],2],['Какой график у y = x² − 1?',['Парабола','Прямая','Гипербола'],0]],
    read:[['Как найти f(2) по рисунку?',['Прочитать высоту точки графика при x = 2','Прочитать x при y = 2','Найти пересечение с Oy'],0],['График лежит ниже Ox. Каков знак f(x)?',['Положительный','Отрицательный','Нулевой'],1]]
  };
  function test(host,mode) {
    const keys=Object.keys(questions);
    host.innerHTML='<label>Раздел<select data-graph-test>'+keys.map(key=>'<option value="'+key+'">'+label[key]+'</option>').join('')+'</select></label><div class="graph11-test-body"></div>';
    const select=host.querySelector('select'), body=host.querySelector('.graph11-test-body');
    select.value=questions[mode]?mode:'line';
    function draw(){
      const items=questions[select.value];
      body.innerHTML=items.map(([question,choices],i)=>'<fieldset><legend>'+escape(question)+'</legend>'+choices.map((choice,j)=>
        '<label class="inline"><input name="graph-test-'+i+'" type="radio" value="'+j+'"> '+escape(choice)+'</label>').join('')+'<p role="status"></p></fieldset>').join('')+
        '<button type="button" class="primary" data-test-check>Проверить</button>';
      body.querySelector('[data-test-check]').onclick=()=>[...body.querySelectorAll('fieldset')].forEach((row,i)=>{
        const picked=row.querySelector('input:checked');
        row.querySelector('p').innerHTML=picked?'<strong>'+(Number(picked.value)===items[i][2]?'Верно':'Неверно')+'</strong>':'Выберите ответ.';
      });
    }
    select.onchange=draw;
    draw();
  }
function tok(s){const out=[];let buf='';const flush=()=>{if(buf){out.push({k:'t',s:buf});buf='';}};
 const match=i=>{let d=0;for(let j=i;j<s.length;j++){if(s[j]==='{')d++;else if(s[j]==='}'){d--;if(d===0)return j;}}return s.length-1;};
 for(let i=0;i<s.length;i++){const ch=s[i];
  if((ch==='√'||ch==='^'||ch==='_')&&s[i+1]==='{'){flush();const e=match(i+1);out.push({k:ch==='√'?'sq':ch==='^'?'sup':'sub',s:s.slice(i+2,e)});i=e;continue;}
  if(ch==='{'){const e=match(i);const inner=s.slice(i+1,e);let d=0,cut=-1;for(let j=0;j<inner.length;j++){const c=inner[j];if(c==='{')d++;else if(c==='}')d--;else if(c==='/'&&d===0){cut=j;break;}}
   flush();if(cut>=0)out.push({k:'fr',n:inner.slice(0,cut),d:inner.slice(cut+1)});else out.push({k:'g',s:inner});i=e;continue;}
  buf+=ch;}
 flush();return out;}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function M(s){if(s==null)return '';return tok(String(s)).map(t=>{
 if(t.k==='t')return esc(t.s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
 if(t.k==='sq')return '<span class="sq">√<span class="ov">'+M(t.s)+'</span></span>';
 if(t.k==='sup')return '<sup>'+M(t.s)+'</sup>';if(t.k==='sub')return '<sub>'+M(t.s)+'</sub>';
 if(t.k==='fr')return '<span class="fr"><span class="nu">'+M(t.n)+'</span><span class="de">'+M(t.d)+'</span></span>';
 return M(t.s);}).join('');}
/* ===== Формулы из чисел ===== */

const nf=v=>String(+(+v).toFixed(4)).replace('.',',').replace('-',MN);
function fr(v){const s=v<0?MN:'';const a=Math.abs(v);if(Math.abs(a-Math.round(a))<1e-9)return s+Math.round(a);
 for(const d of [2,3,4,5,6,8]){const n=a*d;if(Math.abs(n-Math.round(n))<1e-9)return s+'{'+Math.round(n)+'/'+d+'}';}return s+nf(a);}
function terms(parts){let o='';parts.forEach(([c,v])=>{if(!c)return;const a=Math.abs(c);const body=(v&&a===1)?v:fr(a)+v;if(!o)o=(c<0?MN:'')+body;else o+=(c<0?' '+MN+' ':' + ')+body;});return o||'0';}
const linF=(k,b)=>'y = '+terms([[k,'x'],[b,'']]);
const quadF=(a,b,c)=>'y = '+terms([[a,'x^{2}'],[b,'x'],[c,'']]);
function hypF(k){const s=k<0?MN:'';const a=Math.abs(k);if(Math.abs(a-Math.round(a))<1e-9)return 'y = '+s+'{'+Math.round(a)+'/x}';return 'y = '+s+'{1/'+Math.round(1/a)+'x}';}
const SG=v=>v>0?'> 0':v<0?'< 0':'= 0';

const LF=(k,b,c)=>({f:x=>k*x+b,col:c||'#2f6fe4'}),PF=(a,b,c,col)=>({f:x=>a*x*x+b*x+c,col:col||'#2f6fe4'}),HF=(k,col)=>({f:x=>k/x,col:col||'#2f6fe4'});

const SQF={f:x=>Math.sqrt(x),x0:0,col:'#2f6fe4'};
const RNG=seed=>{let t=(seed*1597334677+12345)>>>0;return()=>{t=(t+0x6D2B79F5)>>>0;let r=Math.imul(t^t>>>15,1|t);r^=r+Math.imul(r^r>>>7,61|r);return((r^r>>>14)>>>0)/4294967296}};
const RI=(r,a,b)=>a+Math.floor(r()*(b-a+1)),RP=(r,a)=>a[Math.floor(r()*a.length)],RS=(r,a)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const LET=['А','Б','В'],ci=v=>String(+(+v).toFixed(3)).replace('-',MN),sgn=v=>v>0?'> 0':'< 0';
function match(r,o){const perm=RS(r,[0,1,2]);const shown=perm.map(i=>o.forms[i]);const ans=o.forms.map((_,i)=>perm.indexOf(i)+1);
 return {q:o.q,fig:{plots:o.plots.map((p,i)=>Object.assign({cap:LET[i]+')'},p)),opts:shown,ol:['1)','2)','3)']},in:{k:'sel',n:3,max:3},ans:ans.join(''),hints:o.hints,
  sol:o.forms.map((_,i)=>LET[i]+') '+o.sol(i)+' Это формула '+ans[i]+'.')};}
const MQ='Установите соответствие между графиками функций и формулами, которые их задают.';
const G={};
G.lin_f=r=>{const k=RP(r,[1,2,3,0.5]),b=RP(r,[1,2,3,4]);const V=RS(r,[[k,b],[-k,b],[k,-b],[-k,-b]]).slice(0,3);
 return match(r,{q:MQ,plots:V.map(v=>({R:6,grid:1,w:200,fns:[LF(v[0],v[1])]})),forms:V.map(v=>linF(v[0],v[1])),
  hints:['Сначала посмотри на наклон: прямая идёт вверх — k > 0, вниз — k < 0.','Потом найди, где прямая пересекает ось Oy: это число b.'],
  sol:i=>`Прямая идёт ${V[i][0]>0?'вверх, k > 0':'вниз, k < 0'}; пересекает Oy ${V[i][1]>0?'выше':'ниже'} нуля, b = ${ci(V[i][1])}.`});};
const COMB=[[1,1],[1,-1],[-1,1],[-1,-1]];
G.lin_s=r=>{const C=RS(r,COMB).slice(0,3);const P=C.map(c=>({k:c[0]*RP(r,[0.6,1,2,3]),b:c[1]*RP(r,[1,2,3])}));
 return match(r,{q:'На рисунке изображены графики функций вида y = kx + b. Установите соответствие между графиками и знаками коэффициентов.',plots:P.map(p=>({R:5,w:200,fns:[LF(p.k,p.b)]})),
  forms:C.map(c=>`k ${sgn(c[0])}, b ${sgn(c[1])}`),hints:['k — наклон: вверх — плюс, вниз — минус.','b — где прямая режет ось Oy: выше нуля — плюс, ниже — минус.'],
  sol:i=>`Прямая идёт ${C[i][0]>0?'вверх':'вниз'} (k ${sgn(C[i][0])}), ось Oy пересекает ${C[i][1]>0?'выше':'ниже'} нуля (b ${sgn(C[i][1])}).`});};
G.par_s=r=>{const C=RS(r,COMB).slice(0,3);const P=C.map(c=>({a:c[0]*RP(r,[0.5,1,1.5]),b:RP(r,[-2,-1,0,1,2]),c:c[1]*RP(r,[1,2,3])}));
 return match(r,{q:'На рисунке изображены графики функций вида y = ax^{2} + bx + c. Установите соответствие между графиками функций и знаками коэффициентов.',plots:P.map(p=>({R:6,w:200,fns:[PF(p.a,p.b,p.c)]})),
  forms:C.map(c=>`a ${sgn(c[0])}, c ${sgn(c[1])}`),hints:['Ветви вверх — a > 0, вниз — a < 0.','c — точка пересечения с осью Oy: выше нуля c > 0, ниже c < 0.'],
  sol:i=>`Ветви ${C[i][0]>0?'вверх, a > 0':'вниз, a < 0'}; ось Oy парабола пересекает ${C[i][1]>0?'выше':'ниже'} нуля, c ${sgn(C[i][1])}.`});};
G.par_f=r=>{const A=RP(r,[1,2]),B=RP(r,[2,4]),Cc=RP(r,[1,2,3]);const S=RS(r,[[1,1,1],[1,1,-1],[1,-1,1],[1,-1,-1],[-1,1,1],[-1,1,-1],[-1,-1,1],[-1,-1,-1]]).slice(0,3);
 const V=S.map(s=>[s[0]*A,s[1]*B,s[2]*Cc]);
 return match(r,{q:'Установите соответствие между графиками и формулами.',plots:V.map(v=>({R:8,w:210,grid:1,fns:[PF(v[0],v[1],v[2])]})),forms:V.map(v=>quadF(v[0],v[1],v[2])),
  hints:['Ветви вверх или вниз — это знак a.','Пересечение с осью Oy — это c. Вершина левее или правее оси Oy помогает найти знак b (x₀ = −b/2a).'],
  sol:i=>{const v=V[i],x0=-v[1]/(2*v[0]);return `Ветви ${v[0]>0?'вверх':'вниз'} (a ${sgn(v[0])}), c ${sgn(v[2])}, вершина ${x0>0?'правее':'левее'} оси Oy (x₀ = ${ci(x0)}), значит b ${sgn(v[1])}.`;}});};
G.hyp_f=r=>{const m=RP(r,[2,3,4,6]);const V=RS(r,[m,-m,1/m,-1/m]).slice(0,3);
 return match(r,{q:MQ,plots:V.map(v=>({R:6,w:200,grid:1,fns:[HF(v)]})),forms:V.map(v=>hypF(v)),hints:['k > 0 — ветви в I и III четвертях, k < 0 — во II и IV.','Чем больше |k|, тем дальше ветви от осей.'],
  sol:i=>`Ветви в ${V[i]>0?'I и III':'II и IV'} четвертях, k ${sgn(V[i])}; ${Math.abs(V[i])>1?'ветвь далеко от осей, |k| > 1':'ветвь прижата к осям, |k| < 1'}.`});};
G.hyp_p=r=>{const sx=RP(r,[1,-1]),sy=RP(r,[1,-1]),x0=sx*RP(r,[1,2,3]),y0=sy*RP(r,[1,2,3,4,6]);const k=x0*y0;
 return {q:'На рисунке изображён график функции y = {k/x}. Найдите k (по отмеченной точке A).',fig:{plots:[{R:7,w:250,grid:1,nums:1,fns:[HF(k)],pts:[{x:x0,y:y0,t:'A'}]}]},in:{k:'num'},ans:String(k),ansN:k,
  hints:['Прочитай координаты точки A.','Для точки гиперболы k = x · y.'],sol:[`A(${ci(x0)}; ${ci(y0)}), k = x·y = ${ci(x0)}·${ci(y0)} = ${ci(k)}.`]};};
G.mix=r=>{const F=RS(r,['line','par','hyp','root']).slice(0,3);const D=F.map(f=>{if(f==='line'){const k=RP(r,[1,2,-1,-2,0.5]),b=RP(r,[-3,-2,-1,1,2,3]);return {fn:LF(k,b),f:linF(k,b),s:'прямая — не изгибается, ось Oy пересекает в точке (0; '+ci(b)+')'};}
  if(f==='par'){const a=RP(r,[1,-1]),c=RP(r,[-3,-2,2,3]);return {fn:PF(a,0,c),f:quadF(a,0,c),s:'парабола, ветви '+(a>0?'вверх':'вниз')+', вершина (0; '+ci(c)+')'};}
  if(f==='hyp'){const k=RP(r,[2,4,6,-2,-4,-6]);return {fn:HF(k),f:hypF(k),s:'гипербола, две ветви в '+(k>0?'I и III':'II и IV')+' четвертях'};}
  return {fn:SQF,f:'y = √{x}',s:'корень — одна ветвь из начала координат вправо'};});
 return match(r,{q:MQ,plots:D.map(d=>({R:6,w:200,grid:1,fns:[d.fn]})),forms:D.map(d=>d.f),hints:['Определи вид графика: прямая, парабола, гипербола или корень.','Потом уточни детали: знак k или a, точку пересечения с Oy.'],sol:i=>D[i].s+'.'});};
G.read=r=>{for(let tr=0;tr<80;tr++){const a=RP(r,[1,-1]),h=RI(r,1,3),m=RI(r,-2,2),r1=m-h,r2=m+h,x0=m,y0=-a*h*h,f=x=>a*(x-r1)*(x-r2);const want=RP(r,['верны','неверны']);
  const mk=[()=>{const lo=a>0,tt=r()<.5;let nm=lo?'наименьшее':'наибольшее',v=y0;if(!tt){if(r()<.5)v=y0+RP(r,[-2,-1,1,2]);else nm=lo?'наибольшее':'наименьшее';}return [`${nm} значение функции равно ${ci(v)}`,nm===(lo?'наименьшее':'наибольшее')&&v===y0];},
  ()=>{const inc=r()<.5,right=r()<.5,p=x0+RI(r,-3,3),inR=right&&p>=x0,inL=!right&&p<=x0;const t=inc?((a>0&&inR)||(a<0&&inL)):((a>0&&inL)||(a<0&&inR));return [`функция ${inc?'возрастает':'убывает'} на промежутке ${right?`[${ci(p)}; +∞)`:`(−∞; ${ci(p)}]`}`,t];},
  ()=>{const pos=r()<.5,ins=r()<.5;const txt=ins?`f(x) ${pos?'>':'<'} 0 при ${ci(r1)} < x < ${ci(r2)}`:`f(x) ${pos?'>':'<'} 0 при x < ${ci(r1)} и при x > ${ci(r2)}`;const t=ins?(pos?a<0:a>0):(pos?a>0:a<0);return [txt,t];},
  ()=>{const p=x0+RI(r,-3,3);let q=x0+RI(r,-3,3);if(r()<.5)q=2*x0-p;if(p===q)return null;if(r()<.5)return [`f(${ci(p)}) = f(${ci(q)})`,f(p)===f(q)];if(f(p)===f(q))return null;return [`f(${ci(p)}) ${f(p)>f(q)?'>':'<'} f(${ci(q)})`.replace(/[<>]/,s=>r()<.5?s:(s==='>'?'<':'>')),null];},
  ()=>{const p=x0+RI(r,-3,3);let v=f(p);if(r()<.5)v+=RP(r,[-2,-1,1,2]);return [`f(${ci(p)}) = ${ci(v)}`,v===f(p)];}];
  const idx=RS(r,[0,1,2,3,4]).slice(0,3);const S=idx.map(i=>mk[i]());if(S.some(s=>!s))continue;
  S.forEach(s=>{if(s[1]===null){const m=s[0].match(/f\((.+?)\) ([<>]) f\((.+?)\)/);const p=+m[1].replace(MN,'-'),q=+m[3].replace(MN,'-');s[1]=m[2]==='>'?f(p)>f(q):f(p)<f(q);}});
  const tc=S.filter(s=>s[1]).length;if(tc<1||tc>2)continue;const ans=S.map((s,i)=>s[1]===(want==='верны')?i+1:0).filter(Boolean).join('');
  return {q:`На рисунке изображён график квадратичной функции y = f(x). Какие из следующих утверждений о данной функции ${want}? Запишите их номера в порядке возрастания.`,
   fig:{plots:[{R:7,Ry:10,w:300,grid:1,nums:1,fns:[PF(a,-a*(r1+r2),a*r1*r2)]}],opts:S.map(s=>s[0]),ol:['1)','2)','3)']},in:{k:'digits'},ans,
   hints:[`Найди вершину: ось симметрии x = x₀, ветви ${a>0?'вверх':'вниз'}.`,'Проверяй утверждения по очереди: возрастание — справа/слева от вершины, значения — по клеткам.'],
   sol:[`Вершина (${ci(x0)}; ${ci(y0)}), нули ${ci(r1)} и ${ci(r2)}, ветви ${a>0?'вверх':'вниз'}.`].concat(S.map((s,i)=>`${i+1}) ${s[0]} — ${s[1]?'верно':'неверно'}.`),[`Ответ: ${ans}.`])};}
 return G.read(r);};

const LET4=['А','Б','В','Г'];
const DT=['D > 0','D = 0','D < 0'];
G.disc=r=>{const K=RS(r,[0,1,2]);const P=K.map(k=>{const a=RP(r,[1,2,-1]);if(k===0){const r1=RI(r,-3,3);let r2=RI(r,-3,3);while(r2===r1)r2=RI(r,-3,3);return {a,b:-a*(r1+r2),c:a*r1*r2};}if(k===1){const m=RI(r,-3,3);return {a,b:-2*a*m,c:a*m*m};}const m=RI(r,-2,2),q=RP(r,[1,2,3])*(a>0?1:-1);return {a,b:-2*a*m,c:a*m*m+q};});
 return match(r,{q:'Формулы парабол подписаны под графиками. Установите соответствие между параболами и знаком дискриминанта D = b^{2} − 4ac.',plots:P.map((p,i)=>({R:7,w:200,grid:1,fns:[PF(p.a,p.b,p.c)],cap:LET[i]+') '+M(quadF(p.a,p.b,p.c))})),forms:K.map(k=>DT[k]),
  hints:['Выпиши коэффициенты a, b, c из формулы под графиком.','Посчитай D = b² − 4ac. Проверь себя по графику: две точки с Ox — D > 0, касание — D = 0, нет точек — D < 0.'],
  sol:i=>{const p=P[i],D=p.b*p.b-4*p.a*p.c;return `D = ${ci(p.b)}² − 4·${ci(p.a)}·${ci(p.c)} = ${ci(D)}: ${D>0?'парабола пересекает Ox в двух точках':D===0?'парабола касается Ox вершиной':'парабола не пересекает Ox'}.`;}});};
G.par_rec=r=>{for(let t=0;t<80;t++){const a=RP(r,[1,2,-1,-2]),p=RI(r,-3,3),q=RI(r,-4,4);const b=-2*a*p,c=a*p*p+q;if(Math.abs(c)>9||Math.abs(q)>5||Math.abs(q+a)>6)continue;
  return {q:'На рисунке изображён график функции y = ax^{2} + bx + c. Вершина V и точка B отмечены. Найдите a, b и c.',fig:{plots:[{R:7,w:300,grid:1,nums:1,fns:[PF(a,b,c)],pts:[{x:p,y:q,t:'V'},{x:p+1,y:q+a,t:'B'}]}]},in:{k:'nums',n:3,lab:['a','b','c']},ansL:[a,b,c],ans:`a = ${ci(a)}, b = ${ci(b)}, c = ${ci(c)}`,
   hints:['Найди вершину V(p; q) и запиши y = a(x − p)² + q.','Точка B на 1 правее вершины: на сколько она выше или ниже вершины — это и есть a.','Раскрой скобки: b = −2ap, c = ap² + q.'],
   sol:[`Вершина V(${ci(p)}; ${ci(q)}), значит y = a(x − (${ci(p)}))² + (${ci(q)}).`,`Точка B(${ci(p+1)}; ${ci(q+a)}): при шаге 1 вправо график изменился на ${ci(a)}, поэтому a = ${ci(a)}.`,`b = −2ap = ${ci(b)}, c = ap² + q = ${ci(c)}.`]};}return G.par_rec(r);};
G.hyp_k4=r=>{const K=RS(r,[-6,-4,-3,-2,-1,1,2,3,4,6]).slice(0,4);return {q:'На рисунке изображены графики функций вида y = {k/x}. Найдите k для каждого графика: выбери точку с целыми координатами и перемножь её координаты.',fig:{plots:K.map((k,i)=>({R:7,w:200,grid:1,nums:1,fns:[HF(k)],cap:LET4[i]+')'}))},in:{k:'nums',n:4,lab:LET4},ansL:K,ans:K.map(ci).join('; '),
  hints:['Найди на графике точку, через которую он точно проходит (на пересечении линий сетки).','k = x · y. Проверь знак: ветви в I и III четвертях — k > 0, во II и IV — k < 0.'],sol:K.map((k,i)=>`${LET4[i]}) точка (1; ${ci(k)}): k = 1·${ci(k)} = ${ci(k)}.`)};};
function absTxt(e){const inner=(e.m===1?'x':e.m===2?'2x':'{x/2}')+(e.n>0?' + '+e.n:e.n<0?' − '+(-e.n):'');return 'y = '+(e.a<0?MN:'')+'|'+inner+'|'+(e.q>0?' + '+e.q:e.q<0?' − '+(-e.q):'');}
function absGen(r,mode){const L=[],K={};let g=0;while(L.length<3&&g++<400){const m=mode===1?1:RP(r,[2,.5]);const n=m===1?RI(r,-3,3):m===2?RP(r,[-4,-2,2,4]):RP(r,[-1,1]);const a=RP(r,[1,-1]),q=RI(r,-2,2);const key=a+'|'+m+'|'+n+'|'+q;if(K[key])continue;K[key]=1;L.push({a,m,n,q});}
 return match(r,{q:MQ,plots:L.map(e=>({R:6,w:200,grid:1,fns:[{f:x=>e.a*Math.abs(e.m*x+e.n)+e.q}]})),forms:L.map(absTxt),hints:['Вершина — там, где выражение под модулем равно нулю.','Минус перед модулем — ветви вниз. Число снаружи сдвигает вершину вверх или вниз.'],
  sol:i=>{const e=L[i],vx=-e.n/e.m;return `Выражение под модулем равно нулю при x = ${ci(vx)}, высота вершины ${ci(e.q)}: вершина (${ci(vx)}; ${ci(e.q)}), ветви ${e.a>0?'вверх':'вниз'}.`;}});}
G.abs_f=r=>absGen(r,1);G.abs_g=r=>absGen(r,2);

function figHTML(f){if(!f)return '';const n=(f.plots||[]).length;let h=`<div class="gfig ${n===1?'one':n>=4?'four':''}">`+(f.plots||[]).map(p=>`<div class="gp">${plot(p)}${p.cap?'<span>'+p.cap+'</span>':''}</div>`).join('')+'</div>';
 if(f.opts)h+=`<div class="fopts">${f.optHead?'<span class="foh">'+f.optHead+'</span>':''}${f.opts.map((t,i)=>`<span class="fo"><b>${f.ol?f.ol[i]:(i+1)}</b> ${M(t)}</span>`).join('')}</div>`;return h;}

  const analogueFamilies=['lin_f','lin_s','par_s','par_f','disc','par_rec','hyp_f','hyp_p','hyp_k4','mix','read','abs_f','abs_g'];
  function analogue(host,source,typeset){
    const family=Number(source.graph11.family.split(' · ').at(-1));
    const generator=G[analogueFamilies[(family-1)/4]];
    if(!generator){host.textContent='Для этой карточки нет генератора аналогов.';return;}
    host.innerHTML='<div class="actions"><button type="button" class="quiet" data-analogue-next>Другой аналог</button></div><div class="graph11-analogue-body"></div>';
    const body=host.querySelector('.graph11-analogue-body');
    let lastFingerprint=null;
    function draw(){
      let example, fingerprint;
      for(let attempt=0;attempt<8;attempt++){
        example=generator(RNG(1000+Math.floor(Math.random()*90000)));
        fingerprint=JSON.stringify([example.q,example.fig.opts,example.sol]);
        if(fingerprint!==lastFingerprint)break;
      }
      lastFingerprint=fingerprint;
      const task={...source,question:M(example.q),figure:figHTML(example.fig),graph11:{...source.graph11}};
      const markup=example.sol.map(M).join('<br>');
      if(task.graph11.kind==='read'){
        const vertex=example.sol[0].match(/Вершина \(([-−\d.]+);\s*([-−\d.]+)\), нули ([-−\d.]+) и ([-−\d.]+)/);
        const [x,y,a,b]=vertex.slice(1).map(value=>Number(value.replace('−','-')));
        task.graph11.read={x,y,a:y/((x-a)*(x-b)),truth:example.sol.slice(1,4).map(row=>row.endsWith(' — верно.'))};
      }
      body.innerHTML='<div class="condition">'+task.question+'</div><div class="figure">'+task.figure+'</div><form class="graph11-answer-form">'+answer(task)+'<button class="primary" type="submit">Проверить</button><button type="button" class="quiet" data-analogue-solution>Решение</button></form><p role="status" class="graph11-analogue-result"></p><div class="graph11-analogue-solution"></div>';
      const form=body.querySelector('form'), result=body.querySelector('.graph11-analogue-result');
      form.onsubmit=event=>{
        event.preventDefault();
        const data=new FormData(form), response=submit(task,data);
        if(!response.value){result.textContent='Заполните ответ.';return;}
        const values=response.values.map(value=>Number(value.replace('−','-').replace(',','.')));
        const correct=Array.isArray(example.ansL)?example.ansL.length===values.length&&values.every((value,i)=>value===example.ansL[i]):
          Number.isFinite(example.ansN)?values[0]===example.ansN:response.value===example.ans;
        result.innerHTML='<strong>'+(correct?'Верно':'Неверно')+'</strong>';
      };
      form.querySelector('[data-analogue-solution]').onclick=()=>solution(body.querySelector('.graph11-analogue-solution'),task,markup,typeset);
      typeset(body);
    }
    host.querySelector('[data-analogue-next]').onclick=draw;
    draw();
  }
  window.OgeGraph11={memo,scene,answer,submit,solution,test,analogue};
})();
