(function (root) {
  'use strict';
  const labels = {
    tree: 'Дерево вероятностей', groups: 'Распределение по группам', circle: 'Дети за круглым столом',
    ray: 'Вероятности на прямой', dice: 'Таблица исходов для кубиков', venn: 'Диаграмма Эйлера'
  };
  const names = ['Только A', 'A и B', 'Только B', 'Вне A и B'];
  const fmt = number => String(+number.toFixed(8)).replace('.', ',');
  const svg = (body, width, height, label) =>
    '<svg class="prob-svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+label+'">'+body+'</svg>';
  const text = (x, y, value, cls = '') => '<text x="'+x+'" y="'+y+'" class="'+cls+'">'+value+'</text>';
  const line = (x, y, xx, yy, cls = '') => '<line x1="'+x+'" y1="'+y+'" x2="'+xx+'" y2="'+yy+'" class="'+cls+'"/>';
  const branch = (x, y, xx, yy, label, active) =>
    line(x,y,xx,yy,'prob-edge'+(active?' is-picked':''))+text((x+xx)/2,(y+yy)/2-8,label,'prob-weight');
  const pick = (index, selected, body, interactive = true) => '<g class="'+(selected.has(index)?'is-picked':'')+'"'+
    (interactive?' data-prob-pick="'+index+'"':'')+'>'+body+'</g>';
  const circle = (x,y,r,cls = '') => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" class="'+cls+'"/>';
  const rect = (x,y,w,h,cls = '',rx = 6) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" class="'+cls+'"/>';
  function chainLeaves(probabilities) {
    let stillRed=1;
    const outcomes=probabilities.map((p,i)=>{
      const leaf={name:'Первый синий · шаг '+(i+1),weight:stillRed*(1-p)};
      stillRed*=p;
      return leaf;
    });
    return [...outcomes,{name:'Все красные',weight:stillRed}];
  }
  const treeLeaves = config => config.chain ? chainLeaves(config.chain) : config.levels.reduce((paths, probabilities, depth) =>
    paths.flatMap((path,i) => [0,1].map(side => ({
      name: (path.name ? path.name+' → ' : '')+config.names[depth][side],
      weight: path.weight*(side ? 1-probabilities[i] : probabilities[i])
    }))), [{name:'',weight:1}]);
  function chainTree(config, selected, interactive) {
    const rows=config.chain.length, start=30, spacing=63, left=124, right=315;
    let edges='', vertices=rect(left-51,15,102,30,'prob-node',12)+text(left,35,'Начало');
    config.chain.forEach((p,i)=>{
      const y=start+i*spacing, next=y+spacing;
      edges+=branch(left,y+16,left,next-15,fmt(p),[...selected].some(key=>key>i));
      edges+=branch(left+48,y+4,right-63,next-10,fmt(1-p),selected.has(i));
      const blue=rect(right-61,next-15,122,30,'prob-node',12)+text(right,next+5,'Синий · '+(i+1));
      vertices+=pick(i,selected,blue,interactive);
      const red=rect(left-51,next-15,102,30,'prob-node',12)+text(left,next+5,i+1===rows?'Все красные':'Красный');
      vertices+=i+1===rows?pick(rows,selected,red,interactive):red;
    });
    return svg(edges+vertices,420,start+rows*spacing+25,labels.tree);
  }
  function tree(config, selected, interactive) {
    if(config.chain)return chainTree(config,selected,interactive);
    const depth = config.levels.length;
    const width = depth > 2 ? 600 : 440;
    const x = (level,i) => (i+.5)*width/(2**level);
    const y = level => 27+level*80;
    let edges = '', vertices = circle(x(0,0),y(0),16,'prob-node')+text(x(0,0),y(0)+5,'S');
    config.levels.forEach((probabilities, j) => {
      probabilities.forEach((p, parent) => {
        for(let side=0;side<2;side++){
          const level = j+1, index = parent*2+side, xx=x(level,index), yy=y(level);
          const active = [...selected].some(leaf => Math.floor(leaf/2**(depth-level))===index);
          edges += branch(x(j,parent),y(j)+13,xx,yy-14,fmt(side ? 1-p : p),active);
          const label = config.names[j][side];
          const node = rect(xx-25,yy-15,50,30,'prob-node',14)+text(xx,yy+5,label);
          vertices += level===depth ? pick(index,selected,node,interactive) : node;
        }
      });
    });
    return svg(edges+vertices,width,y(depth)+24,labels.tree);
  }
  const vennPoints = [
    [[83,82],[112,105],[100,131]], [[158,90],[167,121]], [[202,80],[230,114],[200,137],[235,137]], [[286,154]]
  ];
  const vennRegions = [
    'M157 61A76 52 0 1 0 157 143A76 52 0 0 1 157 61Z',
    'M157 61A76 52 0 0 1 157 143A76 52 0 0 1 157 61Z',
    'M157 61A76 52 0 1 1 157 143A76 52 0 0 0 157 61Z'
  ];
  const vennData = [
    {mode:'Точки', counts:[3,2,4,1], weights:[.3,.2,.4,.1]},
    {mode:'Числа исходов', counts:[18,6,12,24], weights:[.3,.1,.2,.4]},
    {mode:'Вероятности областей', values:[.3,.1,.2,.4], weights:[.3,.1,.2,.4]},
    {mode:'Вероятности точек', points:[[.2,.1],[.1,.3],[.05,.1],[.05,.1]], weights:[.3,.4,.15,.15]}
  ];
  function venn(config, selected, interactive) {
    const data=vennData[config.diagram];
    const centers=[[107,104],[157,104],[208,104],[157,30]];
    let body=pick(3,selected,rect(8,9,298,170,'prob-outside'),interactive);
    body+=vennRegions.map((path,i)=>pick(i,selected,'<path d="'+path+'" class="prob-region region-'+i+'"/>',interactive)).join('');
    for(let i=0;i<4;i++){
      const [x,y]=centers[i];
      if(data.values||config.diagram===1){
        body+=text(x,y+3,data.values?fmt(data.values[i]):data.counts[i],'prob-caption');
      }else if(data.points){
        const coords=[[[87,88],[101,126]],[[148,85],[152,116]],[[211,86],[213,122]],[[158,30],[274,158]]][i];
        body+=data.points[i].map((p,j)=>circle(...coords[j],3,'prob-dot')+text(coords[j][0]+15,coords[j][1]+5,fmt(p),'prob-caption')).join('');
      }else{
        body+=vennPoints[i].map(point=>circle(...point,3.8,'prob-dot')).join('');
      }
    }
    return svg(body+text(27,104,'A','prob-caption')+text(284,104,'B','prob-caption'),314,188,labels.venn+' · '+data.mode);
  }
  function groups(config,selected) {
    const size=config.n/config.groups, cols=Math.min(3,config.groups), rows=Math.ceil(config.groups/cols);
    const seatCols=Math.min(size,5), seatRows=Math.ceil(size/seatCols);
    const width=Math.max(150,seatCols*31+22), height=seatRows*32+45;
    let body='';
    for(let g=0;g<config.groups;g++){
      const x=g%cols*width, y=Math.floor(g/cols)*height;
      body+=rect(x+3,y+3,width-6,height-6,'prob-group')+text(x+width/2,y+22,(config.label||'Группа')+' '+(g+1));
      for(let i=0;i<size;i++){
        const key=g*size+i, xx=x+width/2+(i%seatCols-(seatCols-1)/2)*31, yy=y+40+Math.floor(i/seatCols)*32;
        const fixed=key===0&&config.fixed!==false;
        body+=pick(key,selected,circle(xx,yy,12,fixed?'prob-fixed':'prob-node')+text(xx,yy+5,fixed?'1-й':key+1),!fixed);
      }
    }
    return svg(body,width*cols,height*rows,labels.groups);
  }
  function seating(config,selected) {
    const cx=165,cy=150,radius=108;
    let body=circle(cx,cy,81,'prob-group')+text(cx,cy+5,'Стол');
    for(let i=0;i<config.n;i++){
      const angle=Math.PI*2*i/config.n-Math.PI/2, x=cx+radius*Math.cos(angle), y=cy+radius*Math.sin(angle);
      body+=pick(i,selected,circle(x,y,16,i?'prob-node':'prob-fixed')+text(x,y+5,i?i+1:'1-й'),i!==0);
    }
    return svg(body,330,300,labels.circle);
  }
  function ray(config,selected) {
    const xs=[28,135,270,380], y=config.given?181:105, captions=[config.left,config.middle,config.right];
    let body='';
    if(config.given){
      config.given.forEach(({direction,bound,value},i)=>{
        const yy=43+i*48,x=xs[bound], right=direction==='right', end=right?382:27, label=right?(x+end)/2:(end+x)/2;
        const sign=right?'&gt;':'&lt;';
        const caption='P('+config.variable+' '+sign+' '+config.bounds[bound-1]+') = '+fmt(value);
        body+=line(x,yy,end,yy,'prob-given-ray')+circle(x,yy,4,'prob-open-bound')+text(label,yy-9,caption,'prob-weight');
        body+='<path d="M'+end+' '+yy+'l'+(right?-9:9)+' -5v10z" class="prob-given-tip"/>';
      });
    }
    for(let i=0;i<3;i++){
      const x=xs[i], xx=xs[i+1];
      body+=pick(i,selected,rect(x,y-20,xx-x,40,'prob-hit',0)+line(x,y,xx,y,'prob-ray')+text((x+xx)/2,y-39,captions[i],'prob-weight'));
    }
    body+='<path d="M22 '+y+'l11-6v12z M388 '+y+'l-11-6v12z" class="prob-arrow"/>';
    for(let i=0;i<2;i++)body+=line(xs[i+1],y-11,xs[i+1],y+12,'prob-edge')+text(xs[i+1],y+35,config.bounds[i]);
    return svg(body,412,y+52,labels.ray);
  }
  function dice(config,selected) {
    let body='';
    const cols=config.single?3:6, rows=config.single?2:6;
    for(let i=0;i<rows*cols;i++){
      const x=4+i%cols*54,y=4+Math.floor(i/cols)*38;
      body+=pick(i,selected,rect(x,y,49,32,'prob-node')+text(x+24.5,y+21,config.single?i+1:(Math.floor(i/6)+1)+', '+(i%6+1)));
    }
    return svg(body,cols*54+4,rows*38+5,labels.dice);
  }
  function render(config,selected=new Set(),interactive=false) {
    return {tree,venn,groups,circle:seating,ray,dice}[config.kind](config,selected,interactive);
  }
  function choices(config) {
    if(config.kind==='tree')return treeLeaves(config).map(x=>x.name);
    if(config.kind==='venn')return names;
    if(config.kind==='ray')return ['Левый луч','Промежуток','Правый луч'];
    if(config.kind==='dice')return Array.from({length:config.single?6:36},(_,i)=>config.single?'Грань '+(i+1):'Пара '+(1+Math.floor(i/6))+', '+(1+i%6));
    return Array.from({length:config.n},(_,i)=>'Место '+(i+1));
  }
  function total(config,selected) {
    if(config.kind==='tree'){
      const leaves=treeLeaves(config), terms=[...selected].map(i=>leaves[i].weight);
      return 'Сумма вероятностей путей: '+terms.map(fmt).join(' + ')+' = '+fmt(terms.reduce((a,b)=>a+b,0));
    }
    if(config.kind==='venn'){
      const weights=vennData[config.diagram].weights;
      return 'Вероятность выбранных областей: '+fmt([...selected].reduce((sum,i)=>sum+weights[i],0));
    }
    if(config.kind==='ray')return 'Выбрано участков: '+selected.size+'. Сравните их с неравенствами из условия.';
    if(config.kind==='circle'&&config.people===3){
      return 'Выбрано мест для остальных девочек: '+selected.size+' из 2. Проверьте, образуют ли они с первым местом три соседних места по кругу.';
    }
    const all=config.kind==='dice'?(config.single?6:36):config.n-(config.fixed===false?0:1);
    return 'Выбрано исходов: '+selected.size+' из '+all+'  ·  '+selected.size+'/'+all+' = '+fmt(selected.size/all);
  }
  const instructions={
    tree:'Выберите конечные вершины подходящих путей. По каждому пути вероятности на ветвях перемножаются.',
    venn:'Выберите области, которые входят в событие из условия. Можно выбрать и область за обоими кругами.',
    groups:'Выберите подходящие места. Каждое свободное место равновероятно.',
    circle:'Первое место уже занято. Отметьте места по условию задачи.',
    ray:'Отметьте участок или луч, который описан в условии. Засечки показывают границы.',
    dice:'Отметьте подходящие исходы. В паре сначала идут очки первого броска.'
  };
  function mount(host, input) {
    const configs=Array.isArray(input)?input:[input];
    let index=0, selected=new Set();
    function draw() {
      const config=configs[index], options=choices(config);
      const buttons=options.map((label,i)=>i===0&&(config.kind==='circle'||config.kind==='groups'&&config.fixed!==false)?'':
        '<button type="button" class="btn prob-choice" data-prob-pick="'+i+'" aria-pressed="'+selected.has(i)+'">'+label+'</button>').join('');
      host.innerHTML=(configs.length>1?'<div class="actions prob-tabs" aria-label="Вид диаграммы">'+configs.map((c,i)=>
        '<button type="button" class="btn" data-prob-tab="'+i+'" aria-pressed="'+(i===index)+'">'+vennData[c.diagram].mode+'</button>').join('')+'</div>':'')
        +'<p>'+instructions[config.kind]+'</p>'+render(config,selected,true)
        +'<details class="prob-choices"><summary>Выбор кнопками</summary><div class="actions">'+buttons+'</div></details>'
        +'<p role="status">'+(selected.size?total(config,selected):'Пока ничего не выбрано.')+'</p>'
        +'<button type="button" class="btn" data-prob-clear>Сбросить выбор</button>';
    }
    host.onclick=event=>{
      const button=event.target.closest('[data-prob-pick],[data-prob-tab],[data-prob-clear]');
      if(!button)return;
      const keyboardButton=button.matches('.prob-choice'), expanded=host.querySelector('details').open;
      if(button.hasAttribute('data-prob-tab')){index=Number(button.dataset.probTab);selected.clear();}
      else if(button.hasAttribute('data-prob-clear'))selected.clear();
      else {
        const key=Number(button.dataset.probPick);
        if(selected.has(key))selected.delete(key);
        else if(configs[index].people!==3||selected.size<2)selected.add(key);
      }
      draw();
      host.querySelector('details').open=expanded;
      if(keyboardButton)host.querySelector('.prob-choice[data-prob-pick="'+button.dataset.probPick+'"]').focus();
      if(button.hasAttribute('data-prob-tab'))host.querySelector('[data-prob-tab="'+index+'"]').focus();
      if(button.hasAttribute('data-prob-clear'))host.querySelector('[data-prob-clear]').focus();
    };
    draw();
  }
  const tools={labels,render,mount,vennData,treeLeaves};
  if(typeof module==='object')module.exports=tools;else root.OgeProbability=tools;
})(globalThis);
