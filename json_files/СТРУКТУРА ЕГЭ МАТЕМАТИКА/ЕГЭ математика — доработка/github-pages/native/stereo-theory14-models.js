/* Геометрические модели учебника. Выбранное свойство управляет слоями одного чертежа. */
const StereoTheoryModels14=(()=>{
  const blue='#74a1e5',pink='#e078a4',green='#62bba5',gold='#eab460',gray='#7089ad';
  const point=(p,n)=>pt(p,{n,size:2.6,c:blue,front:true});
  const line=(a,b,c=blue,w=1.7,d=false)=>seg(a,b,{c,w,d,auto:false});
  const face=(pts,c,op=.16)=>poly(pts,c,{op,edge:c});
  const label=(a,b,t,c=gold)=>dS(a,b,t,{c,off:16});
  const figure=(P,items,yaw=-26,pitch=20)=>({P,items,yaw,pitch});
  const edge=(a,b,c=gold)=>line(a,b,c,3);
  const corners=(names,points)=>Object.fromEntries(names.map((name,i)=>[name,points[i]]));
  const cyclic=(names,callback)=>names.map((name,i)=>callback(name,names[(i+1)%names.length],i));
  const rectangle=(a,b,y)=>[V(-a,y,-b),V(a,y,-b),V(a,y,b),V(-a,y,b)];
  const flat=(x,y)=>(V(x,y,0));
  const zface=(x,y,z)=>[V(-x,-y,z),V(x,-y,z),V(x,y,z),V(-x,y,z)];
  const model=(title,statement,proof,options,fig)=>({title,statement,proof,options,fig});
  const models={};

  models['Ф13']=model('Угол между плоскостями через нормали',
    'В плоскости, перпендикулярной ребру ℓ, строим линейный угол AOB. Из A и B проводим нормали к соответствующим граням. Меньший угол между нормалями равен меньшему углу между прямыми OA и OB.',
    'В четырёхугольнике AOBX углы при A и B прямые. Поэтому ∠AOB + ∠AXB = 180°. Продолжение одной из нормалей даёт угол, смежный с ∠AXB, то есть равный ∠AOB. Из каждой пары смежных углов для угла между плоскостями берём меньший.',
    [['30°',30],['45°',45],['60°',60]],deg=>{
      const a=deg*Math.PI/180, L=2.2;
      const O=V(0,0,0),A=V(L,0,0),B=V(L*Math.cos(a),0,L*Math.sin(a)),X=V(L,0,L*Math.tan(a/2)),Y=V(L,0,X.z+1);
      const Q=V(0,-1.7,0),R=V(0,1.7,0);
      const slab=p=>[Q,R,K.add(R,p),K.add(Q,p)];
      return figure({O,A,B,X,Y},[
        face(slab(A),blue),face(slab(B),green),face(['O','A','X','B'],gold,.12),edge(Q,R,pink),
        label(Q,R,'ℓ',pink),edge('O','A',blue),edge('O','B',green),edge('A','X',blue),edge('B','X',green),
        line('X','Y',blue,2,true),rt('A','O','X'),rt('B','O','X'),
        arc('O','A','B',{t:'φ',r:35,c:gold}),arc('X','A','B',{t:'180° − φ',r:34,c:pink}),
        arc('X','Y','B',{t:'φ',r:34,c:gold}),...['O','A','B','X'].map(n=>point(n)),
      ],-19,13);
    });

  models['Ф44']=model('Вид сбоку и следы двух плоскостей',
    'Если пересекающиеся плоскости имеют общее направление ℓ, постройте плоскость π, перпендикулярную ℓ. Её следы на обеих плоскостях дают угол между ними.',
    'Линия пересечения исходных плоскостей параллельна ℓ. Поэтому обе прямые следа перпендикулярны линии пересечения. В точке O они образуют линейный угол.',
    [['Объёмный вид',false],['Вид вдоль ребра',true]],side=>{
      const O=V(0,0,0),A=V(2.5,0,0),B=V(1.7,0,1.9),L=V(0,-2.05,0),R=V(0,2.05,0);
      const slab=p=>[L,R,K.add(R,p),K.add(L,p)];
      return figure({O,A,B,L,R},[
        face(slab(A),blue),face(slab(B),green),face(rectangle(2.8,2.15,0),pink,.09),
        edge('L','R',pink),tx(side?O:L,'ℓ',{c:pink,dx:-16,dy:18}),
        edge('O','A',blue),edge('O','B',green),arc('O','A','B',{t:'φ',r:39,c:gold}),
        ...(side?[]:[rt('O','A','R',{c:blue}),rt('O','B','L',{c:green})]),
        point('O'),point('A'),point('B'),
      ],side?0:-27,side?0:24);
    });

  models['Ф96']=model('Перпендикулярность при параллельном переносе',
    'Если a ∥ b и c ⟂ a, то c ⟂ b. Угол между прямыми зависит от их направлений.',
    'Перенесите a параллельно самой себе на b. Перенос сохраняет направление прямой и величину угла.',
    [['Показать оба прямых угла',0]],()=>{
      const P={A:V(0,0,0),B:V(0,0,1.9),C:V(0,0,2.65),D:V(0,0,-.8)};
      const A=V(2,0,0),B=V(2,0,1.9);
      return figure(P,[edge(K.mul(A,-1),A,blue),edge(V(-2,0,1.9),B,green),edge('D','C',pink),
        rt('A',A,'C',{c:gold,s:23}),rt('B',B,'D',{c:gold,s:23}),tx(A,'a',{dx:19,c:blue}),tx(B,'b',{dx:19,c:green}),tx('C','c',{dy:-10,c:pink})],-18,8);
    });

  models['Ф65']=model('Расстояние между параллельными плоскостями',
    'Расстояние между параллельными плоскостями равно длине любого их общего перпендикуляра.',
    'Два общих перпендикуляра лежат в одной плоскости. Вместе со следами исходных плоскостей они образуют прямоугольник, значит, перпендикуляры равны.',
    [],()=>{
      const P={},items=[face(zface(2.9,1.6,0),blue),face(zface(2.9,1.6,1.8),green)];
      for(const [x,y] of [[-1.9,.45],[.04,-.7],[1.8,.4]]){
        const A=V(x,y,0),B=V(x,y,1.8);
        items.push(edge(A,B),tick(A,B,1,{c:gold}),label(A,B,'h'),point(A,''),point(B,''));
      }
      return figure(P,items,-15,25);
    });

  const pyramidOptions=[
    ['Боковые рёбра равны','edges'],['l² = h² + R²','radius'],['m² = h² + r²','apothem'],
    ['Равные углы наклона рёбер','inc'],['Равные двугранные углы при основании','dihedral'],
    ['Равные перпендикуляры к рёбрам','feet'],['V = Sосн · h / 3','volume'],['Sбок = Pосн · m / 2','lateral'],
  ];
  function regularPyramid(n){
    return model('Правильная '+(n===3?'треугольная':'четырёхугольная')+' пирамида',
      'Вершина S находится над центром O правильного основания. Выберите формулу или свойство, чтобы увидеть его на чертеже.',
      'Равенство боковых рёбер, апофем и углов следует из равенства соответствующих прямоугольных треугольников. Равные перпендикуляры к боковым рёбрам получаются поворотом пирамиды вокруг её оси.',
      n===4?[...pyramidOptions,['SA ⟂ BD','diagonal']]:pyramidOptions,
      (mode,h)=>{
        const names=n===3?['A','B','C']:['A','B','C','D'];
        const P=corners(names,polyBase(n,2.3));P.S=V(0,0,h);P.O=V(0,0,0);
        const items=[face(names,gray,.08),...cyclic(names,(a,b)=>line(a,b,gray)),...names.map(a=>line(a,'S',gray)),...names.map(a=>point(a)),point('S'),point('O')];
        P.M=K.mid(P.A,P.B);P.N=K.mid(P.B,P.C);
        const height=()=>{items.push(line('S','O',pink,2.5,true),label('S','O','h',pink));};
        const triangles=(v,c,text)=>{
          items.push(face(['S','O',v],c,.23),edge('S',v,c),edge('O',v,c),rt('O',v,'S',{c}));
          if(text)items.push(label('S',v,text[0],c),label('O',v,text[1],c));
        };
        if(mode==='edges'){
          names.forEach(a=>items.push(edge('S',a),tick('S',a,1,{c:gold})));
          items.push(label('S','A','l'));
        }else if(mode==='radius'){height();triangles('A',gold,['l','R']);}
        else if(mode==='apothem'){height();triangles('M',green,['m','r']);items.push(point('M'));}
        else if(mode==='inc'){
          height();
          names.forEach(a=>items.push(edge('O',a,green),edge('S',a,blue),arc(a,'O','S',{t:'α',c:gold,r:26})));
        }else if(mode==='dihedral'){
          height();
          for(const [m,c] of [['M',gold],['N',green]]){
            triangles(m,c);items.push(point(m),arc(m,'O','S',{t:'φ',c,r:28}));
          }
        }else if(mode==='feet'){
          cyclic(names,(a,b,i)=>{
            const u=K.sub(P.S,P[a]),t=K.dot(K.sub(P[b],P[a]),u)/K.dot(u,u),foot='F'+(i+1);
            P[foot]=K.add(P[a],K.mul(u,t));
            items.push(edge(a,'S',blue),edge(b,foot,pink),rt(foot,b,'S',{c:gold}),tick(b,foot,1,{c:gold}),point(foot,'F'+('₁₂₃₄'[i])));
          });
        }else if(mode==='lateral'){
          items.push(...cyclic(names,(a,b)=>face(['S',a,b],green,.14)),edge('S','M',green),label('S','M','m',green),point('M'),...cyclic(names,(a,b)=>edge(a,b,gold)));
        }else if(mode==='diagonal'){
          height();items.push(edge('B','D',green),edge('S','A'),line('O','A',blue,2,true),rt('O','A','D',{c:green}),face(['S','O','A'],gold,.2));
        }else{height();items.push(face(names,green,.27),rt('O','S','A',{c:green}));}
        return figure(P,items,-29,24);
      });
  }
  models['Ф29']=regularPyramid(3);
  models['Ф25']=regularPyramid(4);

  function prism(cube){
    const options=cube?[['V = a³','volume'],['S = 6a²','area'],['dграни = a√2','face'],['dкуба = a√3','space']]:
      [['V = abc','volume'],['S = 2(ab + bc + ac)','area'],['dграни² = a² + b²','face'],['d² = a² + b² + c²','space'],['Диагонали равны и делятся пополам','diagonals']];
    return model(cube?'Куб':'Прямоугольный параллелепипед','Выберите формулу. На чертеже выделятся нужные рёбра, грани и диагонали.',
      'Диагональ грани находится по теореме Пифагора. Вместе с вертикальным ребром она образует прямоугольный треугольник, гипотенуза которого — диагональ тела. В любом параллелепипеде середина каждой пространственной диагонали совпадает с центром симметрии O. У прямоугольного параллелепипеда все четыре диагонали равны, поскольку их квадраты равны a² + b² + c².',
      options,mode=>{
        const a=2.5,b=cube?a:1.75,h=cube?a:1.35;
        const names=['A','B','C','D'],top=['A₁','B₁','C₁','D₁'];
        const P={...corners(names,[flat(0,0),flat(a,0),flat(a,b),flat(0,b)]),...corners(top,[V(0,0,h),V(a,0,h),V(a,b,h),V(0,b,h)])};
        const items=[...cyclic(names,(x,y)=>line(x,y,gray)),...cyclic(top,(x,y)=>line(x,y,blue)),...names.map((x,i)=>line(x,top[i],blue)),...Object.keys(P).map(n=>point(n))];
        if(mode==='volume'||mode==='area'||mode==='face')items.push(face(names,blue,.25));
        if(mode==='volume'||mode==='area')items.push(face(top,blue,.15),face(['A','B','B₁','A₁'],green,.15),face(['B','C','C₁','B₁'],pink,.12));
        if(mode==='diagonals'){
          P.O=K.mid(P.A,P['C₁']);
          const pairs=[['A','C₁',gold],['B','D₁',pink],['C','A₁',green],['D','B₁',blue]];
          for(const [a,b,c] of pairs){
            items.push(edge(a,'O',c),edge('O',b,c),tick(a,'O',1,{c}),tick('O',b,1,{c}));
          }
          items.push(point('O'));
          return {...figure(P,items,-38,24),formula:'AC₁ = BD₁ = CA₁ = DB₁. O — середина каждой диагонали'};
        }
        const dims=cube?['a','a','a']:['a','b','c'];

        const lengths=[['A','B'],['B','C'],['C','C₁']];
        lengths.slice(0,mode==='face'?2:3).forEach(([x,y],i)=>items.push(edge(x,y),label(x,y,dims[i])));
        if(mode==='face'||mode==='space')items.push(edge('A','C',green),label('A','C',mode==='face'?'dграни':'d₁',green),rt('B','A','C',{c:green}));
        if(mode==='space')items.push(face(['A','C','C₁'],pink,.22),edge('A','C₁',pink),rt('C','A','C₁',{c:pink}),label('A','C₁','d',pink));
        return figure(P,items,-37,23);
      });
  }
  models.cubePrism=prism(true);models.boxPrism=prism(false);

  models['tent-volume']=model('Объём четырёхугольной палатки',
    'Секущая плоскость пересекает рёбра SA, SB, SC, SD в точках K, L, M, N. Чтобы найти объём части около S, разрежьте её плоскостью SAC на две треугольные пирамиды.',
    'Для параллелограмма ABCD исходные пирамиды SABC и SACD имеют объём V/2. Объём части около вершины S равен (V/2) · (SK/SA) · (SM/SC) · (SL/SB + SN/SD). При одной общей вершине объём тетраэдра умножается на три коэффициента изменения рёбер. Для нижней части вычтите полученный объём из V.',
    [['Разрез по диагонали KM','split'],['Доля пирамиды SKLM','left'],['Доля пирамиды SKMN','right'],['Сложить доли','sum']],
    (mode,height,tilt)=>{
      const P={...corners(['A','B','C','D'],zface(1.7,1.3,0)),S:V(0,0,3)};
      const tops=['K','L','M','N'];
      const names=['A','B','C','D'];
      names.forEach((a,i)=>{
        const p=P[a];
        const fraction=1.6/(3+tilt*(p.x+.35*p.y));
        P[tops[i]]=K.lerp(P.S,p,fraction);
      });
      const items=[...cyclic(names,(a,b)=>line(a,b,gray)),...names.map(a=>line('S',a,gray)),face(tops,green,.25),...Object.keys(P).map(a=>point(a))];
      items.push(face(['S','K','M'],pink,.21),edge('K','M',pink),line('A','C',pink,1.7,true));
      for(const [side,a,c] of [['left','L',blue],['right','N',gold]]){
        if(mode===side||mode==='split'||mode==='sum')items.push(face(['S','K',a],c,.20),face(['S',a,'M'],c,.20),edge('S',a,c));
        if(mode===side){
          for(const [p,q] of [['K','A'],[a,a==='L'?'B':'D'],['M','C']]){
            items.push(edge('S',p,c),line(p,q,c,1.7,true));
          }
        }
      }
      const formulas={split:'V(SABC) = V(SACD) = V(SABCD)/2',left:'V(SKLM)/V(SABC) = (SK/SA) · (SL/SB) · (SM/SC)',right:'V(SKMN)/V(SACD) = (SK/SA) · (SM/SC) · (SN/SD)',sum:'V(SKLMN)/V(SABCD) = ½ · (SK/SA) · (SM/SC) · (SL/SB + SN/SD)'};
      return {...figure(P,items,-30,19),formula:formulas[mode]};
    });

  const ring=(r,z)=>Array.from({length:64},(_,i)=>V(r*Math.cos(i*Math.PI/32),r*Math.sin(i*Math.PI/32),z));
  const outline=(points,c)=>cyclic(points,(a,b)=>line(a,b,c));
  function sphereItems(r){
    const equator=ring(r,0);
    return [...outline(equator,blue),...outline(equator.map(p=>V(p.x,0,p.y)),blue),
      ...outline(equator.map(p=>V(0,p.x,p.y)),blue)];
  }
  models['sphere-in-cube']=model('Шар, вписанный в куб',
    'Шар с центром O касается куба в центрах шести граней. Его диаметр равен ребру куба.',
    'Расстояние от центра куба до каждой грани равно половине ребра. Во всех шести направлениях шар касается грани в основании перпендикуляра.',
    [['a = 2R','contact'],['Vшара = 4πR³/3','sphere'],['Vкуба = a³','cube']],mode=>{
      const base=zface(1,1,-1),top=zface(1,1,1),O=V(0,0,0),H=V(0,0,1);
      const items=[...sphereItems(1),point(O,'O'),...outline(base,gray),...outline(top,gray),...base.map((p,i)=>line(p,top[i],gray))];
      if(mode==='contact')items.push(...[V(1,0,0),V(-1,0,0),V(0,1,0),V(0,-1,0),H,V(0,0,-1)].map(p=>point(p,'')),edge(O,H,gold),label(O,H,'R'),face(top,blue,.1));
      if(mode==='sphere')items.push(face(ring(1,0),blue,.16),edge(O,V(1,0,0)),label(O,V(1,0,0),'R'));
      if(mode==='cube')items.push(face(base,green,.24),face(top,green,.18),edge(base[0],base[1]),label(base[0],base[1],'a'));
      return {...figure({},items,-27,20),sphere:{center:O,radius:1}};
    });
  models['cylinder-prism']=model('Цилиндр и прямая призма',
    'У вписанного цилиндра окружность касается всех сторон основания призмы. У описанного цилиндра окружность проходит через все вершины основания. Высоты совпадают.',
    'Любая точка бокового ребра находится над вершиной основания. Поэтому расположение окружности относительно многоугольника одинаково на любой высоте.',
    [['Вписанный цилиндр','inside'],['Описанный цилиндр','outside'],['V = πR²h','volume'],['Sбок = 2πRh','lateral'],['Sполн = 2πR(R + h)','total']],mode=>{
      const inner=mode==='inside',a=1.35,r=inner?a:a*Math.SQRT2,h=2.25;
      const base=zface(a,a,0),top=zface(a,a,h),center=V(0,0,0),up=V(0,0,h);
      const bottomCircle=ring(r,0),topCircle=ring(r,h);
      const combined=mode==='inside'||mode==='outside';
      const items=[...(combined?[...outline(base,gray),...outline(top,gray),...base.map((p,i)=>line(p,top[i],gray))]:[]),
        ...outline(bottomCircle,blue),...outline(topCircle,blue),face(topCircle,blue,.19),
        ...[0,16,32,48].map(i=>line(bottomCircle[i],topCircle[i],blue,1.25)),edge(center,up,green),label(center,up,'h',green)];
      const end=inner?V(r,0,0):V(a,a,0);
      items.push(edge(center,end),label(center,end,'R'),point(center,'O'),point(end,inner?'T':'A'));
      return {...figure({},items,-25,19),solid:[...bottomCircle,...topCircle]};
    });
  models['section-method']=model('Как построить сечение',
    'Сечение на каждой грани — отрезок прямой. Найдите его концы на рёбрах, затем переходите на соседние грани, пока контур не замкнётся.',
    'Две точки на одной грани задают её след. Если известных точек не хватает, можно продлить след до ребра или его продолжения. Две параллельные грани дают параллельные следы. В контур входят только отрезки внутри тела.',
    [['Три точки на рёбрах',0],['Первый след',1],['Переход на соседнюю грань',2],['Замкнутый контур',3],['Следы на параллельных гранях',4]],step=>{
      const vertices=[...zface(1.7,1.35,0),...zface(1.7,1.35,2.4)];
      const edges=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
      const P=corners(['A','B','C','D','A₁','B₁','C₁','D₁'],vertices);
      const side=p=>p.z-.28*p.x-.21*p.y-1.15;
      const cut=edges.flatMap(([i,j])=>{
        const a=vertices[i],b=vertices[j],fa=side(a),fb=side(b);
        return fa*fb<0?[K.lerp(a,b,fa/(fa-fb))]:[];
      });
      const center=K.mul(cut.reduce((a,b)=>K.add(a,b),V(0,0,0)),1/cut.length);
      cut.sort((a,b)=>Math.atan2(a.y-center.y,a.x-center.x)-Math.atan2(b.y-center.y,b.x-center.x));
      const names=['K','L','M','N','P','Q'].slice(0,cut.length);
      Object.assign(P,corners(names,cut));
      const items=edges.map(([a,b])=>line(vertices[a],vertices[b],gray));
      items.push(...Object.keys(P).filter(n=>!names.includes(n)).map(n=>point(n)));
      for(const i of [0,1,2])items.push(point(names[i]));
      if(step>0)items.push(edge(names[0],names[1],gold),face(['A','B','B₁','A₁'],blue,.08));
      if(step>1)items.push(edge(names[1],names[2],green));
      if(step>=3)items.push(face(names,green,.24),...cyclic(names,(a,b)=>edge(a,b)),...names.slice(3).map(n=>point(n)));
      if(step===4){
        for(const [a,b] of cyclic(names,(a,b)=>[a,b])){
          if(Math.abs(P[a].y-P[b].y)<1e-8&&Math.abs(P[a].y)>1.3)items.push(edge(a,b,pink),label(a,b,'∥',pink));
        }
      }
      return figure(P,items,-32,23);
    });

  models['cone-body']=model('Конус',
    'Высота SO перпендикулярна основанию. Образующая SA, радиус OA и высота SO образуют прямоугольный треугольник.',
    'Осевое сечение конуса — равнобедренный треугольник. Развёртка его боковой поверхности — сектор радиуса l. Его дуга имеет длину окружности основания 2πR.',
    [['l² = R² + h²','axis'],['V = πR²h / 3','volume'],['Sбок = πRl','lateral'],['Sполн = πR² + πRl','total']],mode=>{
      const r=1.55,h=2.7,P={O:V(0,0,0),A:V(r,0,0),B:V(-r,0,0),S:V(0,0,h)},base=ring(r,0);
      const items=[...outline(base,blue),line('S','A',blue),line('S','B',blue),...Object.keys(P).map(n=>point(n))];
      if(mode==='axis')items.push(face(['A','B','S'],pink,.22),rt('O','S','A',{c:gold}));
      if(mode==='lateral'||mode==='total')items.push(face(['A','B','S'],blue,.18),edge('S','A'),label('S','A','l'));
      if(mode!=='lateral')items.push(face(base,green,.17));
      items.push(edge('O','A',green),label('O','A','R',green));
      if(mode==='axis'||mode==='volume')items.push(line('O','S',pink,2.1,true),label('O','S','h',pink));
      return {...figure(P,items,-12,14),solid:[...base,P.S]};
    });
  models['sphere-body']=model('Сфера и шар',
    'Сфера — поверхность шара. Плоскость на расстоянии d от центра O высекает окружность радиуса r, если d меньше радиуса шара R.',
    'Радиус R, радиус сечения r и перпендикуляр d из центра шара образуют прямоугольный треугольник. Когда d = R, секущая становится касательной и имеет с шаром ровно одну общую точку.',
    [['Sсферы = 4πR²','surface'],['Vшара = 4πR³ / 3','volume'],['r² = R² − d²','section'],['Касательная плоскость','tangent']],mode=>{
      const R=1.75,z=mode==='tangent'?R:mode==='section'?1:0,r=Math.sqrt(Math.max(0,R*R-z*z));
      const P={O:V(0,0,0),H:V(0,0,z),A:V(r,0,z)};
      const items=[...sphereItems(R),point('O')];
      if(mode==='tangent')items.push(face(zface(1.6,1.35,z),pink,.2),edge('O','H'),label('O','H','R'),point('H','T'));
      else{
        const circle=ring(r,z);
        items.push(face(circle,green,mode==='surface'?.08:.2),edge('O','A'),label('O','A','R'),point('A'));
        if(mode==='section')items.push(point('H'),edge('H','A',green),label('H','A','r',green),line('O','H',pink,2.2,true),label('O','H','d',pink),rt('H','O','A',{c:gold}));
      }
      return {...figure(P,items,-25,19),sphere:{center:P.O,radius:R}};
    });

  models['prism-body']=model('Призма и её высота',
    'Основания призмы равны и параллельны. Высота h — перпендикуляр между их плоскостями. В прямой призме боковое ребро равно высоте.',
    'Объём призмы получается умножением площади основания на высоту, в том числе у наклонной призмы. Формула Sбок = Pосн · h применяется к прямой призме, потому что её боковые грани — прямоугольники.',
    [['Прямая призма','straight'],['Наклонная призма','oblique'],['V = Sосн · h','volume'],['Sбок = Pосн · h','lateral']],mode=>{
      const names=['A','B','C'],top=['A₁','B₁','C₁'];
      const base=[V(-1.6,-1.15,0),V(1.6,-1.15,0),V(.3,1.3,0)],h=2.3;
      const shift=V(mode==='oblique'||mode==='volume'?.9:0,0,h);
      const upper=base.map(p=>K.add(p,shift));
      const P={...corners(names,base),...corners(top,upper),H:V(upper[0].x,upper[0].y,0)};
      const items=[...cyclic(names,(a,b)=>line(a,b,gray)),...cyclic(top,(a,b)=>line(a,b,blue)),
        ...names.map((a,i)=>line(a,top[i],blue)),...names.concat(top).map(n=>point(n)),
        line('A₁','H',pink,2.2,mode!=='straight'),label('A₁','H','h',pink),rt('H','B','A₁',{c:pink})];
      if(mode==='lateral')items.push(...names.map((a,i)=>face([a,names[(i+1)%3],top[(i+1)%3],top[i]],green,.15)),
        ...cyclic(names,(a,b)=>edge(a,b,gold)));
      else items.push(face(names,green,mode==='volume'?.26:.14),face(top,blue,.12));
      if(mode==='oblique'||mode==='volume')items.push(point('H'),edge('A','A₁',blue));
      return figure(P,items,-32,23);
    });

  models['Ф24']=model('Объём тетраэдра через противоположные рёбра',
    'Достроим тетраэдр ABCD до параллелепипеда. Рёбра AB и CD задают направления двух сторон основания, а общий перпендикуляр к прямым AB и CD задаёт высоту.',
    'Параллелепипед строится на трёх векторах AB, CD и AC. Их смешанное произведение по модулю равно объёму параллелепипеда. У тетраэдра объём в шесть раз меньше. Площадь основания параллелепипеда равна AB · CD · sin φ, где φ — угол между направлениями противоположных рёбер.',
    [['Тетраэдр и достроенный параллелепипед','body'],['Основание и угол направлений','base'],['Высота и объём','volume'],['Прямой угол при вершине','corner']],mode=>{
      const A=V(0,0,0),B=V(3.0,0,0),E=V(.65,1.75,0),C=V(.48,.55,2.1);
      const D=K.add(C,E),F=K.add(B,E),G=K.add(C,B),I=K.add(D,B);
      const P={A,B,C,D,E,F,G,I};
      const items=[...cyclic(['A','B','F','E'],(a,b)=>line(a,b,gray)),
        ...cyclic(['C','G','I','D'],(a,b)=>line(a,b,gray)),
        ...[['A','C'],['B','G'],['F','I'],['E','D']].map(([a,b])=>line(a,b,gray,1.5,true)),
        ...Object.keys(P).map(p=>point(p))];
      if(mode==='corner'){
        const E=V(0,1.75,0),C=V(0,0,2.1);
        const shape={A,B,E,C,F:K.add(B,E),G:K.add(B,C),D:K.add(E,C),I:K.add(K.add(B,E),C)};
        const frame=[...cyclic(['A','B','F','E'],(a,b)=>line(a,b,gray)),
          ...cyclic(['C','G','I','D'],(a,b)=>line(a,b,gray)),
          ...[['A','C'],['B','G'],['F','I'],['E','D']].map(([a,b])=>line(a,b,gray,1.5,true))];
        for(const f of [['A','B','E'],['A','B','C'],['A','E','C'],['B','E','C']])frame.push(face(f,blue,.16));
        for(const [p,n,c] of [['B','a',gold],['E','b',green],['C','c',pink]])frame.push(edge('A',p,c),label('A',p,n,c),point(p));
        frame.push(point('A'),rt('A','B','E'),rt('A','C','E'),rt('A','B','C'));
        return {...figure(shape,frame,-31,22),formula:'V(ABEC) = abc / 6'};
      }
      if(mode==='body'){
        for(const t of
 [['A','B','C'],['A','B','D'],['A','C','D'],['B','C','D']])items.push(face(t,blue,.16));
        return {...figure(P,items,-31,22),formula:'V(ABCD) = V параллелепипеда / 6'};
      }
      items.push(face(['A','B','F','E'],green,.24),edge('A','B',gold),edge('A','E',pink),edge('C','D',pink));
      if(mode==='base'){
        items.push(arc('A','B','E',{t:'φ',r:35,c:gold}));
        return {...figure(P,items,-31,22),formula:'AE = CD,   S основания = AB · CD · sin φ'};
      }
      const footTop=K.add(C,K.mul(E,-C.y/E.y));
      P.H=V(footTop.x,0,0);P.J=footTop;
      items.push(edge('H','J',green),label('H','J','h',green),line('C','J',pink,1.6,true),point('H'),point('J'),
        rt('H','J','B',{c:green}),rt('J','H','C',{c:green}));
      return {...figure(P,items,-31,22),formula:'V(ABCD) = AB · CD · h · sin φ / 6'};
    });


  models['Ф73']=model('Сечение пирамиды параллельно основанию',
    'Передвиньте сечение. Сравните боковые рёбра малой и исходной пирамид, а затем предскажите отношение площадей.',
    'Любая боковая грань пересекается с плоскостью сечения по прямой, параллельной её стороне в основании. Поэтому общий коэффициент подобия k равен отношению соответствующих боковых рёбер. Площади относятся как k².',
    [['k = 1/4',.25],['k = 1/2',.5],['k = 3/4',.75]],k=>{
      const P={...corners(['A','B','C','D'],zface(1.7,1.3,0)),S:V(.15,.16,3.2)};
      const base=['A','B','C','D'],cut=['K','L','M','N'];
      for(const [i,p] of base.entries())P[cut[i]]=K.lerp(P.S,P[p],k);
      return {...figure(P,[face(base,blue,.18),face(cut,green,.31),...base.map(p=>line(p,'S',gray)),
        ...cyclic(cut,(a,b)=>edge(a,b,green)),edge('S','K',gold),line('K','A',gold,2,true),...Object.keys(P).map(p=>point(p))],-27,21),
        formula:'SK/SA = '+({.25:'1/4',.5:'1/2',.75:'3/4'}[k])+
          ' · S(KLMN)/S(ABCD) = '+({.25:'1/16',.5:'1/4',.75:'9/16'}[k])};
    });


  return models;
})();