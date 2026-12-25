/* Учебник № 14. Общий каталог, собственные чертежи и авторские интерактивные модели. */
(() => {
  const params=new URLSearchParams(location.search);
  const standalone=params.get('theory')==='1';
  const base=new URL('./',document.currentScript.src);
  let authored=JSON.parse($('orig-v29').textContent);
  const legacyDocument=new DOMParser().parseFromString(authored,'text/html');
  const legacy=new Map([...legacyDocument.querySelectorAll('#menu button[data-id]')]
    .filter(button=>!button.disabled).map(button=>[button.dataset.id,button.textContent.trim()]));
  const originalSources=new Map(ORIG.map(entry=>[entry.id,entry.src]));
  const chapterOrder=[
    ['T','Планиметрия для стереометрии'],
    ['A','Аксиомы и первые построения'],
    ['I','Пространственный чертёж'],
    ['P','Параллельность и скрещивание'],
    ['N','Перпендикулярность и проекции'],
    ['U','Углы'],
    ['D','Расстояния'],
    ['M','Многогранники'],
    ['S','Сечения'],
    ['R','Тела вращения'],
    ['V','Площади, объёмы и приёмы'],
    ['C','Метод координат'],
  ];
  const originalGroups={
    A:'ax1 ax2 ax3 col1 col2 col3 ways',
    P:'p1 p1b p2 p3 p4 l1 l2 l3 s1 s2a cross1 cross2 cross3 crossPlane crossFromPoint t1 t1b t2 t2b tpQuad',
    N:'block6_p15 block6_lemma block6_definition block6_p16parallel block6_p16perp block6_p17 block6_plane block6_p18 perpTres pp5',
    U:'halfplanes def1 def2 not theorem angle crossAngle crossAngleIndep perpAngle perpDihedral perpPlanePriznak angTetra angCube angPyr',
    D:'perpDist distTetra distCube distPyr',
    M:'triConcept triRegular tetraRegular triEdges triPyth triDihedral triInclination triOpp triPerp quadConcept quadRegular quadEdges quadPyth quadDihedral quadInclination quadDiag quadPerp cubePrism boxPrism generalPrism triPrism quadPrism hexPrism boxProperties generalProperties',
    S:'sectionTrainer sectionTrainer2 perpThroughPoint pyramidSectionTrainer tent',
    V:'cubePyramids hackDist hackAngleProj hackAngleLine hackAngleTTT hackVolRatio',
  };
  const hints={
    ax1:['Плоскость через три точки','Через три точки, не лежащие на одной прямой, проходит ровно одна плоскость.','Проверьте, где лежат все три точки. Если они окажутся на одной прямой, через эту прямую можно провести разные плоскости.'],
    s1:['След плоскости через параллельную прямую','Если плоскость проходит через прямую, параллельную другой плоскости, и обе плоскости пересекаются, линия пересечения параллельна исходной прямой.'],
    cross2:['Признак скрещивающихся прямых','Если первая прямая лежит в плоскости, а вторая пересекает эту плоскость в точке вне первой прямой, то прямые скрещиваются.','Первая прямая ни в одной точке не пересекает вторую. Они также не могут быть параллельны: тогда вторая прямая была бы параллельна плоскости первой.'],
    block6_definition:['Прямая, перпендикулярная плоскости','Перпендикуляр к плоскости образует прямой угол с любой прямой в этой плоскости, проходящей через его основание.','Поверните прямые в плоскости вокруг общего основания. Проверьте, что при каждом положении угол с перпендикуляром остаётся прямым.'],
    block6_p17:['Признак перпендикулярности прямой и плоскости','Достаточно проверить перпендикулярность к двум пересекающимся прямым в данной плоскости.','Убедитесь, что обе опорные прямые лежат в плоскости и пересекаются. Два параллельных направления такой проверки не дают.'],
    block6_p16parallel:['Перпендикулярность плоскости при параллельном переносе','Если одна из двух параллельных прямых перпендикулярна плоскости, то другая тоже перпендикулярна ей.'],
    block6_p16perp:['Два перпендикуляра к одной плоскости','Две различные прямые, перпендикулярные одной плоскости, параллельны.'],
    perpTres:['Теорема о трёх перпендикулярах','Прямая в плоскости, проходящая через конец наклонной, перпендикулярна наклонной тогда и только тогда, когда она перпендикулярна её проекции.','Двигайте точку по плоскости. Перетащите точку по плоскости. Теперь посмотрите на два отрезка, которые выходят из конца наклонной. Один лежит в плоскости, а другой поднимается к вершине. Выберите прямую, перпендикулярную проекции. В пространстве она будет перпендикулярна и самой наклонной.'],
    perpDihedral:['Двугранный и линейный углы','Линейный угол образуют лучи в двух гранях, проведённые из одной точки ребра перпендикулярно этому ребру.','Измените наклон одной из граней. Проследите, как меняется угол между лучами при общем неподвижном ребре.'],
    tent:['Палатка: параллельные следы и общая вершина','Положение подвижной вершины меняет взаимное расположение плоскостей. Следите за общими прямыми и их пересечением.','Передвигайте вершину. Сравните положение, в котором следы параллельны, с положением, в котором они сходятся в общей вершине.'],
    hackDist:['Расстояние от точки до плоскости через объём','Один и тот же объём можно выразить через разные основания. При смене основания меняется высота, а объём остаётся прежним.','Выберите другое основание. Найдите оставшуюся вершину и посмотрите, куда попадает основание нового перпендикуляра. Оно может оказаться на продолжении грани.'],
    'o:ptPlaneT':['Тренажёр: смена основания и высоты','Выберите тело, задайте секущую плоскость и меняйте основание пирамиды. Высота всегда перпендикулярна плоскости выбранного основания.','Постройте сечение тремя точками. Смените выбранное основание. Сравните основания перпендикуляров, в том числе те, которые попали за границу многоугольника.'],
    'o:skewT':['Тренажёр: расстояние между скрещивающимися прямыми','Расстояние между скрещивающимися прямыми измеряется длиной их общего перпендикуляра.','Выберите прямые. Постройте отрезок, который соединяет их и перпендикулярен каждой. Включите проверку, когда предполагаемое построение готово.'],
    'o:clonesT':['Тренажёр: угол между скрещивающимися прямыми','Чтобы построить угол между скрещивающимися прямыми, перенесите одно направление параллельно самому себе до пересечения со вторым.','Выберите куб или призму. Постройте вспомогательное направление и отметьте меньший из двух углов при пересечении.'],
    sectionTrainer:['Тренажёр: сечение через две точки и направление','Через две заданные точки проведите секущую плоскость параллельно данному направлению.','Постройте следы на гранях и проверьте, что получился замкнутый контур.'],
  };
  const corrections={
    'Ф6':['В плоскости проведём через конец наклонной прямую. Она перпендикулярна наклонной тогда и только тогда, когда перпендикулярна её ортогональной проекции.',
      'Наклонную можно представить как сумму двух направленных отрезков: её проекции и перпендикуляра к плоскости. Любая прямая в плоскости перпендикулярна второму направлению. Поэтому прямой угол с наклонной равносилен прямому углу с её проекцией.'],
    'Ф11':['Построим линейный угол между основанием и наклонной плоскостью с помощью теоремы о трёх перпендикулярах.',
      'Пусть AC — общая прямая наклонной плоскости и основания, K — точка наклонной плоскости вне основания, B — её проекция на основание. Из B опустим перпендикуляр BH на AC. Отрезок BH — проекция KH, поэтому KH перпендикулярен AC. Лучи HB и HK образуют линейный угол соответствующих полуплоскостей. Для угла между плоскостями берём меньший угол между прямыми BH и KH.'],
    'Ф21':['В правильной треугольной призме проекция точки пересечения медиан треугольника ABM на основание совпадает с центром основания, если M лежит на ребре CC₁.',
      'Пусть O — центр треугольника ABC. При ортогональном проектировании M переходит в C, а медианы ABM переходят в медианы ABC. Поэтому точка пересечения медиан лежит на высоте над O. Она поднимается на треть отрезка CM.'],
    'Ф26':['Плоскость, параллельная боковой грани правильной четырёхугольной пирамиды и проходящая через внутреннюю точку противоположного бокового ребра, даёт трапециевидное сечение.',
      'Следы сечения на основании и противоположной боковой грани параллельны сторонам основания. Угол между секущей плоскостью и противоположной боковой гранью равен меньшему углу между прямыми, содержащими апофемы этих граней.'],
    'Ф36':['В тетраэдре, где AB = AC и DB = DC, противоположные рёбра AD и BC перпендикулярны.',
      'Пусть N — середина BC. Медианы AN и DN равнобедренных треугольников перпендикулярны BC, поэтому BC перпендикулярна плоскости ADN. В ней можно построить общий перпендикуляр из N к AD. Меньший угол между AD и DN равен углу между прямой AD и плоскостью DBC.'],
    'Ф41':['Если меньшая пирамида целиком вложена в большую, объём оставшейся части находят вычитанием. В сечениях удобно искать общую вспомогательную вершину на продолжении следов.',
      'Продлите нужные следы до точки встречи. Постройте обе пирамиды и проверьте, что меньшая лежит внутри большей, а удаляемая часть совпадает с нужной частью тела. Только после этой проверки вычитайте объёмы.'],
    'Ф42':['Объём части треугольной призмы между двумя плоскими срезами равен площади проекции на плоскость, перпендикулярную боковым рёбрам, умноженной на среднее трёх длин между срезами.',
      'Обе плоскости должны пересекать каждое боковое ребро, причём верхний срез находится выше нижнего по всей проекции. Длина между плоскостями вдоль рёбер меняется линейно. Её среднее по треугольнику равно среднему значений в трёх вершинах.'],
    'Ф46':['Сечение конуса через вершину и хорду — равнобедренный треугольник. Сечение прямого цилиндра плоскостью, параллельной оси и проходящей через его внутренность, — прямоугольник.',
      'Если отрезок между точками на окружностях разных оснований цилиндра пересекает ось, его проекция на основание — диаметр. Этот диаметр виден под прямым углом из любой другой точки окружности.'],
    'Ф77':['Плоское сечение сферы — окружность, плоское сечение шара — круг. При касании остаётся одна точка. Если плоскость дальше радиуса от центра, общих точек нет.',
      'Центр окружности сечения — проекция центра сферы на плоскость. Радиус сферы, расстояние до плоскости и радиус сечения образуют прямоугольный треугольник.'],
  };
  const knownBlocks=Object.fromEntries(chapterOrder.map(([id])=>[id,[]]));
  const cards=new Map();
  const links=new Map();
  const sameFact=new Set('Ф49 Ф50 Ф51 Ф52 Ф53 Ф1 Ф2 Ф3 Ф55 Ф56 Ф57 Ф58 Ф95 Ф5 Ф6 Ф7 Ф61 Ф14 Ф9 Ф10 Ф12 Ф17 Ф27 Ф75 Ф93 Ф90'.split(' '));
  const groupsByName=new Map(COURSE.map(([key,title])=>[title,key]));
  const factChapter=f=>groupsByName.get(f.group)||groupsByName.get(f.legacyGroup)||'T';

  function add(id,chapter,kind,title,statement='',voice=''){
    const row={id,chapter,kind,title,statement,voice};
    cards.set(id,row);
    knownBlocks[chapter].push(row);
    return row;
  }
  const categorized=new Set();
  for(const [chapter,ids] of Object.entries(originalGroups)){
    for(const id of ids.split(' ')){
      if(!legacy.has(id))continue;
      categorized.add(id);
      const [title,statement,voice]=hints[id]||[];
      add(id,chapter,'legacy',title||legacy.get(id).replace(/^п\.\d+\s*·\s*/,'').replace(/^Лайфхак · /,'Приём: '),statement,voice);
    }
  }
  for(const [id,title] of legacy){
    if(categorized.has(id))continue;
    const source=legacyDocument.querySelector('#menu button[data-id="'+CSS.escape(id)+'"]')?.closest('details.main-section');
    const heading=source?.querySelector('summary')?.textContent||'';
    const chapter=/угл/i.test(heading)?'U':/сечен/i.test(heading)?'S':/параллел/i.test(heading)?'P':
      /перпендик/i.test(heading)?'N':/пирамид|призм/i.test(heading)?'M':/объ[её]м/i.test(heading)?'V':'I';
    add(id,chapter,'legacy',title.replace(/^п\.\d+\s*·\s*/,''));
  }
  for(const f of FACTS){
    const chapter=factChapter(f);
    if(chapter==='C'){links.set(f.id,'coordinates');continue;}
    const legacyID=f.id==='Ф49'?'ax1':f.legacyScene;
    if(sameFact.has(f.id)&&legacyID&&cards.has(legacyID)){
      const row=cards.get(legacyID);
      links.set(f.id,row.id);
      if(!row.fact)row.fact=f;
    }else{
      const row=add(f.id,chapter,'fact',f.title,f.st);
      row.fact=f;
      if(legacyID&&cards.has(legacyID))row.related=legacyID;
      links.set(f.id,row.id);
    }
  }
  add('o:areaT','T','source','Метод площадей на плоском чертеже');
  add('o:ppT','M','source','Интерактивная модель параллелепипеда');
  add('o:pyrSecT','S','source','Палатки с треугольным и четырёхугольным основаниями',
    'Меняйте положение секущей плоскости и вершины. Сравните параллельные следы с положением, в котором следы сходятся.');
  for(const id of ['o:skewT','o:clonesT','o:ptPlaneT']){
    const [title,statement,voice]=hints[id];
    add(id,id==='o:clonesT'?'U':'D','source',title,statement,voice);
  }
  add('section-constructor','S','constructor','Конструктор сечений',
    'Выберите тело и способ задания плоскости. Проследите, как пересечение плоскости с рёбрами определяет вершины сечения.',
    'Сначала задайте плоскость. Найдите её пересечения с рёбрами. Соединяйте соседние вершины через общую грань, чтобы замкнуть сечение.');
  add('coordinates','C','coordinates','Метод координат');

  for(const [id,model] of Object.entries(StereoTheoryModels14)){
    const chapters={'tent-volume':'S','section-method':'S','prism-body':'M','sphere-in-cube':'R','cylinder-prism':'R','cone-body':'R','sphere-body':'R'};
    const row=cards.get(id)||add(id,chapters[id],'model',model.title);
    Object.assign(row,{model,kind:'model',title:model.title,statement:model.statement,proof:model.proof});
  }
  cards.get('tent-volume').voice='Найдите диагональ сечения. Проведите через неё плоскость и посмотрите, как палатка распадается на две пирамиды. У каждой новой пирамиды три ребра выходят из общей вершины, поэтому можно сравнить объёмы по отношениям этих рёбер.';
  const equivalents={
    'Ф47':'sphere-body',generalPrism:'boxPrism',triPrism:'prism-body',quadPrism:'prism-body','o:ppT':'boxPrism',
    tetraRegular:'Ф24','Ф33':'Ф24','Ф19':'Ф24','Ф26':'sectionTrainer',tent:'o:pyrSecT',ways:'ax1',
        p1b:'p1','Ф54':'p1','Ф94':'p3','Ф18':'Ф25','Ф21':'triPrism','Ф37':'Ф25','Ф97':'cubePrism',
    'Ф23':'ax1','Ф8':'cubePrism','Ф20':'block6_p17','Ф28':'perpThroughPoint',
    'Ф39':'block6_p17','Ф48':'Ф88','Ф30':'Ф60','Ф31':'o:skewT',
    'Ф15':'o:skewT',perpDist:'Ф64',distTetra:'o:skewT',distCube:'o:skewT',distPyr:'o:skewT',
    angTetra:'o:clonesT',angCube:'o:clonesT',angPyr:'o:clonesT',pp5:'Ф36',
    crossAngleIndep:'crossAngle',cross1:'cross3',def1:'theorem',def2:'theorem',not:'theorem',
    'Ф69':'perpDihedral','Ф68':'angle',
    'Ф4':'section-method','Ф74':'section-method','Ф40':'sectionTrainer',
    'Ф43':'section-constructor','Ф38':'sectionTrainer2',block6_lemma:'Ф96',
    'Ф70':'prism-body','Ф79':'prism-body','Ф80':'cone-body','Ф81':'cylinder-prism','Ф98':'Ф25','Ф71':'boxPrism','Ф76':'cone-body','Ф77':'sphere-body','Ф78':'sphere-body',
    hackAngleLine:'perpAngle',hackAngleTTT:'Ф11','Ф42':'Ф22',


    triConcept:'Ф29',triRegular:'Ф29',triEdges:'Ф29',triPyth:'Ф29',triDihedral:'Ф29',triInclination:'Ф29',triOpp:'Ф29',triPerp:'Ф29',
    quadConcept:'Ф25',quadRegular:'Ф25',quadEdges:'Ф25',quadPyth:'Ф25',quadDihedral:'Ф25',quadInclination:'Ф25',quadDiag:'Ф25',quadPerp:'Ф25',
    boxProperties:'boxPrism','Ф17':'boxPrism',generalProperties:'o:ppT',
  };
  for(const [id,to] of Object.entries(equivalents)){
    links.set(id,to);
    const row=cards.get(id);
    if(row)knownBlocks[row.chapter]=knownBlocks[row.chapter].filter(entry=>entry!==row);
  }
  function move(id,to){
    const row=cards.get(id);
    if(!row||row.chapter===to)return;
    knownBlocks[row.chapter]=knownBlocks[row.chapter].filter(entry=>entry!==row);
    row.chapter=to;
    knownBlocks[to].push(row);
  }
  for(const id of ['Ф34','Ф63'])move(id,'T');
  for(const id of ['Ф96','perpPlanePriznak'])move(id,'N');
  for(const id of ['Ф44','hackAngleProj'])move(id,'U');
  for(const id of ['Ф64','hackDist'])move(id,'D');
  for(const id of ['Ф73','Ф83'])move(id,'S');
  for(const id of ['Ф100'])move(id,'I');
  for(const id of ['Ф91'])move(id,'V');
  for(const id of ['Ф25','Ф29','cubePrism','boxPrism'])move(id,'M');
  for(const id of ['o:pyrSecT','tent-volume'])move(id,'S');
  const order={
    T:'Ф87 Ф84 Ф85 Ф86 Ф92 Ф88 Ф99 Ф32 Ф45 Ф89 Ф63 Ф34 o:areaT',
    P:'cross3 p1 p2 p3 p4 l1 l2 l3 cross2 crossFromPoint crossPlane s1 s2a t1 t1b t2 t2b tpQuad',
    N:'block6_p15 block6_definition block6_p17 Ф96 block6_lemma block6_p16parallel block6_p16perp block6_p18 block6_plane Ф60 perpTres perpPlanePriznak Ф62 Ф36',
    U:'halfplanes theorem angle crossAngle o:clonesT perpAngle perpDihedral Ф11 Ф44 Ф13 hackAngleProj',
    D:'Ф64 Ф65 Ф35 hackDist o:ptPlaneT o:skewT',
    M:'cubePrism boxPrism prism-body hexPrism Ф29 Ф25 Ф72',
    S:'section-method section-constructor Ф83 o:pyrSecT tent-volume',
    R:'cylinder-prism cone-body sphere-body Ф46 sphere-in-cube',
    V:'Ф91 Ф82 cubePyramids Ф24 hackVolRatio Ф22 Ф41',
  };
  for(const [chapter,ids] of Object.entries(order)){
    const indices=new Map(ids.split(' ').map((id,index)=>[id,index]));
    knownBlocks[chapter].sort((a,b)=>(indices.get(a.id)??100)-(indices.get(b.id)??100));
  }

  cards.get('cross3').title='Три положения двух прямых';
  cards.get('cross3').statement='Две различные прямые в пространстве либо пересекаются, либо параллельны, либо скрещиваются.';
  cards.get('ax2').statement='Если две различные точки прямой лежат в плоскости, вся прямая лежит в этой плоскости.';
  cards.get('l2').title='Прямая, параллельная плоскости';
  cards.get('l3').title='Признак параллельности прямой и плоскости';
  cards.get('s2a').title='Две параллельные прямые относительно плоскости';
  cards.get('t2b').title='Равные отрезки между параллельными плоскостями';
  cards.get('block6_plane').statement='Через точку M проходит единственная плоскость, перпендикулярная прямой a. Меняйте наклон вспомогательной плоскости и наблюдайте, как поворачивается её след.';
  cards.get('Ф36').title='Перпендикулярность противоположных рёбер';

  const trainerIds=['sectionTrainer','sectionTrainer2','perpThroughPoint','pyramidSectionTrainer','Ф73'];
  const sectionViews=['section-constructor',...trainerIds];
  knownBlocks.S=knownBlocks.S.filter(row=>!trainerIds.includes(row.id));
  const bookStorage=window.__stereoBookStorage;
  const markerKey='ege14-theory-scene-flags:'+(params.get('profile')||'guest');
  let sceneFlags={};
  try{sceneFlags=JSON.parse(bookStorage?.getItem(markerKey)||'{}')||{};}catch{}
  const flagLabels={done:['Решено','Не решено'],favorite:['Избранное','Не избранное'],homework:['ДЗ','Не ДЗ']};
  const filters=Object.fromEntries(Object.keys(flagLabels).map(key=>[key,'all']));
  const matches=id=>Object.entries(filters).every(([key,value])=>value==='all'||Boolean(sceneFlags[id]?.[key])===(value==='yes'));
  function chapterRows(chapter){
    return knownBlocks[chapter].filter(entry=>matches(entry.id)||
      entry.id==='section-constructor'&&trainerIds.some(matches));
  }
  function filterControls(){
    const area=document.createElement('div');area.className='stereo-theory-filters';
    for(const [key,[yes,no]] of Object.entries(flagLabels)){
      const select=document.createElement('select');select.dataset.theoryFilter=key;
      select.setAttribute('aria-label','Фильтр: '+yes);
      select.append(new Option(yes+' / все','all'),new Option(yes,'yes'),new Option(no,'no'));
      select.onchange=()=>{
        filters[key]=select.value;
        const chapter=chapterRows(selected).length?selected:chapterOrder.find(([id])=>chapterRows(id).length)?.[0]||selected;
        showChapter(chapter);
      };
      area.append(select);
    }
    return area;
  }
  function flagControls(row){
    const controls=document.createElement('div');controls.className='stereo-theory-flags';
    controls.setAttribute('role','group');controls.setAttribute('aria-label','Отметки сцены');
    for(const [key,[label]] of Object.entries(flagLabels)){
      const button=document.createElement('button');button.type='button';button.textContent=label;
      button.dataset.theoryFlag=key;
      button.setAttribute('aria-pressed',String(Boolean(sceneFlags[row.id]?.[key])));
      button.onclick=()=>{
        const flags=sceneFlags[row.id]??={};
        flags[key]=!flags[key];
        button.setAttribute('aria-pressed',String(flags[key]));
        try{bookStorage?.setItem(markerKey,JSON.stringify(sceneFlags));}catch{}
        if(Object.values(filters).some(value=>value!=='all'))showChapter(selected);
      };
      controls.append(button);
    }
    return controls;
  }

  function resolve(id){


    if(!id)return null;
    if(id.startsWith('k:'))return 'section-constructor';
    if(id==='o:v29')return 'ax1';
    if(id==='o:coordT')return 'coordinates';
    let target=id;
    for(let i=0;i<4&&links.has(target)&&links.get(target)!==target;i++)target=links.get(target);
    return cards.has(target)?target:null;
  }

  function scriptConstant(name){
    const matcher=new RegExp('^const '+name+'\\s*=\\s*','m');
    const match=matcher.exec(authored);
    if(!match)return null;
    const tail=authored.slice(match.index+match[0].length);
    if(tail.startsWith('new TextDecoder')){
      const payload=/^.{0,150}?atob\('([A-Za-z0-9+/=]+)'\)/.exec(tail)?.[1];
      return payload?new TextDecoder().decode(Uint8Array.from(atob(payload),code=>code.charCodeAt(0))):null;
    }
    const line=tail.slice(0,tail.indexOf('\n')).trim().replace(/;$/,'');
    try{return JSON.parse(line);}catch{return null;}
  }
  const directModules={
    sectionTrainer:'FRESH_SECTION1_HTML',sectionTrainer2:'FRESH_SECTION2_HTML',
    pyramidSectionTrainer:'FRESH_PYRAMID_SECTION_HTML',perpThroughPoint:'FRESH_PERP_SECTION_HTML',
    cubePyramids:'FRESH_VOLUME_HTML',tent:['FRESH_HACKS_HTML','hackTent'],
    block6_p15:['FRESH_PERP_HTML','perpDef'],block6_p16parallel:['FRESH_PERP_HTML','perpPara'],
    block6_p16perp:['FRESH_PERP_HTML','perpPara'],block6_p17:['FRESH_PERP_HTML','perpPriznak'],
    block6_p18:['FRESH_PERP_HTML','perpExist'],
  };
  const directBlock={block6_lemma:'lemma',block6_definition:'defPlane',block6_plane:'constructedPlane'};
  const prismModes={cubePrism:'cube',boxPrism:'box',generalPrism:'parallelepiped',triPrism:'triPrism',quadPrism:'quadPrism',
    hexPrism:'hexPrism',boxProperties:'propBox',generalProperties:'propGeneral'};
  const pyramids=new Set('triConcept triRegular tetraRegular triEdges triPyth triDihedral triInclination triOpp triPerp quadConcept quadRegular quadEdges quadPyth quadDihedral quadInclination quadDiag quadPerp'.split(' '));
  const perpModes=new Set('perpDef perpLemma perpPara perpPriznak perpExist perpDist perpTres perpAngle perpDihedral perpPlanePriznak perpRectPar'.split(' '));

  function getSource(row){
    if(row.kind==='coordinates')return {html:JSON.parse($('coord-new').textContent),layout:'coordinates'};
    if(row.kind==='source')return {html:JSON.parse($(originalSources.get(row.id.slice(2))).textContent),layout:row.id.slice(2)};
    const id=row.id;
    if(directBlock[id])return {html:scriptConstant('EXISTING_SCENE_HTML')?.[directBlock[id]],layout:'module'};
    let spec=directModules[id];
    if(!spec&&id.startsWith('hack'))spec=['FRESH_HACKS_HTML',id];
    if(!spec&&perpModes.has(id))spec=['FRESH_PERP_HTML',id];
    if(!spec&&pyramids.has(id))spec=['FRESH_PYRAMID_HTML',id];
    if(!spec&&prismModes[id])spec=['FRESH_PRISM_HTML',prismModes[id]];
    if(spec){
      const [name,mode]=Array.isArray(spec)?spec:[spec,''];
      return {html:scriptConstant(name)?.replaceAll('__MODE__',mode),layout:'module'};
    }
    const run='document.querySelector("#menu button[data-id="+JSON.stringify('+JSON.stringify(id)+')+"]").click();loop();';
    return {html:authored.replace("showSingle('ax1');loop();",()=>run),layout:'legacy'};
  }

  const inks={
    'ff6b6b':'b72d60','ff4d5a':'ae2b58','ff5a63':'ae2b58','ff4b61':'b72d60','ff6577':'b72d60','4ecdc4':'16875d',
    'ffd43b':'b57010','ffd93d':'a8751d','ffd166':'b57010','ffa94d':'b57010','74c0fc':'345dd0',
    '4dabf7':'3265be','7fa8ff':'4268bc','90caf9':'5177c0','a78bfa':'7045c4',
    '6ba8ff':'4268bc','24445a':'8ca4db',e6edf7:'28384e',e9eef3:'28384e',eaf2ff:'28384e',f3f7ff:'28384e',
    '0b0d10':'ffffff','0b1018':'ffffff','070a10':'ffffff','1c2740':'ffffff',
  };
  const volumeControl14=[
    "const selector=document.createElement('div');selector.className='theory-source-bases';",
    "selector.setAttribute('role','group');selector.setAttribute('aria-label','Основание тетраэдра');",
    "for(const base of ['ABC','ADC']){const button=document.createElement('button');button.textContent='Основание '+base;",
    "button.setAttribute('aria-pressed',String(base===activeBase14));button.onclick=()=>{activeBase14=base;",
    "for(const option of selector.children)option.setAttribute('aria-pressed',String(option===button));",
    "rebuildStatic('hackDist');};selector.append(button);}document.getElementById('view').append(selector);",
  ].join('\n');
  function sourceDocument({html,layout},row){
    const light=theme==='light';
    if(!html)throw new Error('В источнике отсутствует сцена «'+row.title+'».');
    const assets=new URL('stereo-assets/',base);
    const mathJax=new URL('../mathjax.js',base);
    const themeURL=new URL('stereo-theory14-source.css',base);
    let source=html
      .replaceAll('https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js',mathJax.href)
      .replaceAll('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',new URL('three.module.min.js',assets).href)
      .replaceAll('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/',assets.href)
      .replaceAll('https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js',new URL('three-149.min.js',assets).href);
    if(layout==='coordinates'){
      if(window.__coordPrep)source=window.__coordPrep(source);
    }else{
      source=source
        .replace('const __compactFact=const __stPan=', 'const __stPan=')
        .replace('const m=new THREE.Mesh(new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:op,side:THREE.DoubleSide,depthWrite:false}));m.geometry=geo;return m',
          'return new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:op,side:THREE.DoubleSide,depthWrite:false}))')
        .replace('a=O.clone().add(u.multiplyScalar(.18)),b=O.clone().add(u.clone().multiplyScalar(.18)).add(v.multiplyScalar(.18)),d=O.clone().add(v.multiplyScalar(.18))',
          'a=O.clone().addScaledVector(u,.18),b=a.clone().addScaledVector(v,.18),d=O.clone().addScaledVector(v,.18)')
        .replace(/#([0-9a-f]{6})(?![0-9a-f])|0x([0-9a-f]{6})(?![0-9a-f])/gi,(full,css,gl)=>{
          const map=inks[(css||gl).toLowerCase()];
          return light&&map?(css?'#':'0x')+map:full;
        })
        .replace(/(function\s+point\([^)\n]*\bcolor\s*=[^)\n]*\br\s*=[^)\n]*\)\s*\{)/g,
          light?'$1 r *= .54; if(color===0xffffff)color=0x26364d;':'$1 r *= .54;')
        .replace(/(function\s+label\([^)\n]*\bcolor\s*=[^)\n]*\)\s*\{)/g,
          light?"$1 if(color==='#ffffff')color='#26364d';":"$1")
        .replace(/(function\s+fatLine\([^)\n]*\br\s*=[^)\n]*\)\s*\{)/g,'$1 r *= .58;')
        .replace(/(rightAngleAt\([^);\n]*),\s*0xffffff\)/g,light?'$1, 0x465b77)':'$&')
        .replace('const geo=new THREE.BufferGeometry().setFromPoints([a,b,d]);return new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xffffff}))',
          light?'const geo=new THREE.BufferGeometry().setFromPoints([a,b,d]);return new THREE.Line(geo,new THREE.LineBasicMaterial({color:0x465b77}))':'$&')
        .replace('Если одна прямая лежит в плоскости, а другая имеет точку вне этой плоскости, прямые не могут быть компланарными.',
          'Если вторая прямая пересекает плоскость первой в точке вне первой прямой, эти прямые скрещиваются.')
        .replace('Через точку прямой, параллельной плоскости, можно провести в этой плоскости прямую, параллельную исходной.',
          'Если линия пересечения не была бы параллельна исходной прямой, они пересеклись бы в общей плоскости. Тогда исходная прямая имела бы точку в исходной плоскости, что невозможно.')
        .replace('Параллельные прямые между двумя параллельными плоскостями отсекают равные отрезки.',
          'У двух параллельных прямых одинаковое направление. Если первая параллельна данной плоскости, то вторая либо лежит в этой плоскости, либо не имеет с ней общих точек.');
      source=source.replace(/(<\/style>)[ \t\r\n]*((?:\.caption \.fact-kind[^\n]*\n)+)/gi,'$1\n')
        .replace(/new THREE\.SphereGeometry\((0\.1[1-9]|\.1[1-9]),/g,'new THREE.SphereGeometry(.068,')
        .replace(/(fatLine\(bTop, M, 0x[\da-f]+, )0\.032/gi,'$1.038')
        .replace(/dashedThickLine\(M,\s*bBot,\s*(0x[\da-f]+),\s*0?\.018/gi,'dashedThickLine(M,bBot,$1,.022');
      if(row.id==='block6_definition'){
        source=source.replace('w=.016;const d=','w*=.7;const d=')
          .replace('transparent:true,opacity:.58','transparent:true,opacity:.28')
          .replace('class="controls">','class="controls"><button type="button" id="planeCarousel">Повернуть прямые</button>')
          .replace("document.querySelector('#zoom').oninput",
            "const labelOffset=rightTxt.position.clone();let carouselStep=0;\n"+
            "document.querySelector('#planeCarousel').onclick=()=>{const angle=THREE.MathUtils.degToRad(carouselStep+=18);"+
            "linesGroup.rotation.y=angle;marker.rotation.y=angle;rightTxt.position.copy(labelOffset).applyAxisAngle(V(0,1,0),angle);};\n"+
            "document.querySelector('#zoom').closest('label').hidden=true;\n"+
            "document.querySelector('#zoom').oninput");
      }
      if(row.id==='block6_plane'){
        source=source.replaceAll('const H=v(0,-1.15,-1.15);','const H=a1.clone().addScaledVector(dirA,M.clone().sub(a1).dot(dirA));')
          .replace('if(activeStep===3){if(perp3)','if(perp3){if(perp3)')
          .replace("sphere(M,0xffffff,.055); label('M',v(.18,1.2,.15),", "const movingM14=sphere(M,0xffffff,.055), movingLabel14=label('M',v(.18,1.2,.15),")
          .replace('<button id="reset">', '<button id="movePlaneLeft" type="button">Сдвинуть M ←</button><button id="movePlaneRight" type="button">Сдвинуть M →</button><button id="reset">')
          .replace("function resize(){", [
            "function movePlane14(dx){",
            "  M.x=Math.max(-2.2,Math.min(2.2,M.x+dx));movingM14.position.copy(M);",
            "  movingLabel14.position.copy(M).add(v(.18,.2,.05));",
            "  if(pink){pink.mesh.position.copy(M);pink.outline.position.copy(M);}else setStep(1);",
            "  if(perp3){const step=activeStep;setStep(3);if(step!==3)setStep(step);}",
            "}",
            "document.querySelector('#movePlaneLeft').onclick=()=>movePlane14(-.45);",
            "document.querySelector('#movePlaneRight').onclick=()=>movePlane14(.45);",
            "document.querySelector('#reset').addEventListener('click',()=>{movePlane14(-M.x);setStep(1);});",
            "setStep(1);",
            "function resize(){",
          ].join('\n'));
      }

      if(row.id==='perpTres'){
        source=source.replace('if (r < 0.4){ const k = 0.4 / (r || 1); st.B.x *= k; st.B.z *= k; }',
          'if (r < 1e-8) st.B.set(.4,0,0); else if (r < 0.4){ const k = 0.4 / r; st.B.x *= k; st.B.z *= k; }');
      }
      if(row.id==='hackDist'){
        source=source.replace('function sceneHackDist(){',"let activeBase14='ABC';\nfunction sceneHackDist(){")
          .replace('  g.add(polyhedron([[A,B,C],[D,A,B],[D,B,C],[D,C,A]],',
            "  g.add(triangle3D(...(activeBase14==='ABC'?[A,B,C]:[A,D,C]),0x7045c4,.20));\n  g.add(polyhedron([[A,B,C],[D,A,B],[D,B,C],[D,C,A]],")
          .replace('g.add(fatLine(D, H, 0x3ddc97, 0.030));',
            "g.add(fatLine(D,H,activeBase14==='ABC'?0x137a59:0x96a6b9,0.030));")
          .replace(/g\.add\(dashedThickLine\(B, H2, (?:0x4268bc|0x7fa8ff), 0\.018, 0\.12, 0\.08\)\);/,
            "g.add(dashedThickLine(B,H2,activeBase14==='ADC'?0x137a59:0x96a6b9,0.022,0.12,0.08));")
          .replace("showSingle(MODE&&SCENES[MODE]?MODE:'hackDist');",match=>match+'\n'+volumeControl14);
      }
    }
    const head='<link rel="stylesheet" href="'+themeURL.href+'?v=stereo-theory14-20261217c">'+
      '<script>document.documentElement.dataset.studyLayout='+JSON.stringify(layout)+';document.documentElement.dataset.studyTheme='+JSON.stringify(theme)+';document.documentElement.dataset.studyScene='+JSON.stringify(row.id)+';addEventListener("keydown",event=>{if(event.key==="Escape"&&!event.defaultPrevented&&!document.fullscreenElement)parent.postMessage({type:"stereo-theory-escape"},location.origin);});</scr'+'ipt>';
    return source.replace(/<\/head>/i,()=>head+'</head>');
  }

  const plain=value=>{
    const temp=document.createElement('template');
    temp.innerHTML=value||'';
    return (temp.content.textContent||'').replace(/\\\(|\\\)|\$/g,'').trim();
  };
  function speak(text,control){
    const synth=window.speechSynthesis;
    if(!synth||typeof SpeechSynthesisUtterance!=='function')return;
    if(control.getAttribute('aria-pressed')==='true'){
      synth.cancel();control.setAttribute('aria-pressed','false');return;
    }
    synth.cancel();
    const words={A:'а',B:'бэ',C:'цэ',D:'дэ',E:'е',H:'аш',K:'ка',L:'эль',M:'эм',N:'эн',O:'о́',P:'пэ',S:'эс'};
    const speech=plain(text).replace(/\b[A-Z](?:[A-Z0-9]*)\b/g,value=>
      value.replace(/[A-Z]/g,letter=>(words[letter]||letter)+' ').trim())
      .replace(/\\perp|⟂/g,' перпендикулярна ').replace(/\\parallel|∥/g,' параллельна ');
    const utterance=new SpeechSynthesisUtterance(speech);
    utterance.lang='ru-RU';
    utterance.rate=1.1;
    const voices=synth.getVoices().filter(voice=>/^ru(?:[-_]|$)/i.test(voice.lang));
    if(voices.length)utterance.voice=voices.find(voice=>voice.localService)||voices[0];
    const end=()=>{control.setAttribute('aria-pressed','false');control.textContent='Озвучить';};
    utterance.onend=utterance.onerror=end;
    control.setAttribute('aria-pressed','true');control.textContent='Остановить';
    synth.speak(utterance);
    return end;
  }

  let root, selected, active, originalCtor, marker, spokenEnd, constructorPreset;
  const lastFactByChapter=new Map();
  function stop(){
    if(spokenEnd){window.speechSynthesis?.cancel();spokenEnd();spokenEnd=null;}
  }
  function stopScene(){
    stop();
    if(originalCtor){
      marker.after(originalCtor);
      originalCtor.hidden=true;
      originalCtor=null;
      marker.remove();
    }
    active=null;
  }

  function silhouettePath(points){
    const sorted=points.slice().sort((a,b)=>a.x-b.x||a.y-b.y);
    const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    function hull(list){
      const shape=[];
      for(const p of list){
        while(shape.length>1&&cross(shape.at(-2),shape.at(-1),p)<=0)shape.pop();
        shape.push(p);
      }
      return shape.slice(0,-1);
    }
    const contour=[...hull(sorted),...hull(sorted.reverse())];
    return contour.map((p,index)=>(index?'L':'M')+p.x+' '+p.y).join(' ')+'Z';
  }

  function renderFact(row,container){

    const fact=row.fact;
    const model=row.model;
    let mode=model?.options[0]?.[1],height=2.65,tilt=.20;
    const values=Object.fromEntries((fact?.params||[]).map(([key,,,,,initial])=>[key,initial]));
    let yaw,pitch,drag;
    const controls=document.createElement('div');
    controls.className='stereo-theory-controls';
    const chart=document.createElement('div');
    chart.className='stereo-theory-drawing';
    chart.setAttribute('aria-label','Перетащите, чтобы повернуть чертёж');
    const formula=document.createElement('p');formula.className='stereo-model-formula';formula.hidden=true;
    container.append(chart,controls,formula);
    if(model){
      container.classList.toggle('has-model-options',model.options.length>1||['Ф25','Ф29','tent-volume'].includes(row.id));
      for(const [title,value] of model.options){
        if(model.options.length===1)break;
        const button=document.createElement('button');button.type='button';button.textContent=title;
        button.setAttribute('aria-pressed',String(value===mode));
        button.addEventListener('click',()=>{
          mode=value;
          for(const el of controls.querySelectorAll('[aria-pressed]'))el.setAttribute('aria-pressed',String(el===button));
          if(row.id==='Ф44'){yaw=undefined;pitch=undefined;}
          draw();
        });
        controls.append(button);
      }
      if(['Ф25','Ф29','tent-volume'].includes(row.id)){
        const range=document.createElement('div');range.className='theory-model-adjust';
        for(const [label,step] of (row.id==='tent-volume'?[['Более пологий срез',-.12],['Более крутой срез',.12]]:[['Уменьшить высоту',-.35],['Увеличить высоту',.35]])){
          const button=document.createElement('button');button.type='button';button.textContent=label;
          button.onclick=()=>{
            if(row.id==='tent-volume')tilt=Math.max(0,Math.min(.53,tilt+step));
            else height=Math.max(1.25,Math.min(4.4,height+step));
            draw();
          };
          range.append(button);
        }
        controls.append(range);
      }
    }
    const makeFigure=()=>model?model.fig(mode,height,tilt):fact.fig(values);
    function draw(){
      const g=makeFigure();
      const result=render3d(g.items,g.P,{body:g.body,W:860,H:560,pad:55,yaw:yaw??g.yaw,pitch:pitch??g.pitch,showData:true});
      const center=g.sphere&&result.map(g.sphere.center);
      const solidGradient='<defs><linearGradient id="theorySolidFill" x2="1" y2=".25"><stop stop-color="#abcaff" stop-opacity=".55"/><stop offset="1" stop-color="#3964b8" stop-opacity=".58"/></linearGradient><radialGradient id="theorySphereFill" cx=".36" cy=".33" r=".69"><stop stop-color="#c4d7ff" stop-opacity=".68"/><stop offset=".74" stop-color="#668ac9" stop-opacity=".47"/><stop offset="1" stop-color="#365fac" stop-opacity=".61"/></radialGradient></defs>';
      const silhouette=center?solidGradient+'<circle class="theory-sphere" cx="'+center.x+'" cy="'+center.y+'" r="'+(result.scale*g.sphere.radius)+'"/>':
        g.solid?solidGradient+'<path class="theory-solid" d="'+silhouettePath(g.solid.map(result.map))+'"/>':'';
      formula.textContent=g.formula||'';formula.hidden=!g.formula;
      chart.innerHTML='<svg viewBox="0 0 860 560" role="img" aria-label="'+esc(row.title)+'">'+silhouette+result.svg+'</svg>';
    }
    for(const [key,name,min,max,step] of fact?.params||[]){
      const label=document.createElement('label');
      const input=document.createElement('input');
      input.type='range';input.min=min;input.max=max;input.step=step;input.value=values[key];
      label.append(name,input);
      input.addEventListener('input',()=>{values[key]=Number(input.value);draw();});
      controls.append(label);
    }
    chart.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      const fig=makeFigure();
      drag={x:event.clientX,y:event.clientY,yaw:yaw??fig.yaw??0,pitch:pitch??fig.pitch??20};
      chart.setPointerCapture(event.pointerId);
    });
    chart.addEventListener('pointermove',event=>{
      if(!drag)return;
      yaw=drag.yaw+(drag.x-event.clientX)*.45;
      pitch=Math.max(-80,Math.min(85,drag.pitch+(event.clientY-drag.y)*.45));
      draw();
    });
    chart.addEventListener('lostpointercapture',()=>{drag=null;});
    draw();
  }

  function sectionNavigation(row){
    const panel=document.createElement('section');
    panel.className='stereo-section-navigation';panel.setAttribute('aria-label','Тренажёры сечений');
    const heading=document.createElement('h3');heading.textContent='Тренажёры сечений';panel.append(heading);
    const ids=row.id==='section-constructor'?trainerIds:sectionViews;
    for(const id of ids){
      if(!matches(id)||id===row.id)continue;
      const button=document.createElement('button');
      button.type='button';button.dataset.sectionTrainer=id;button.textContent=cards.get(id).title;
      button.onclick=()=>showChapter('S',id);
      panel.append(button);
    }
    return panel;
  }

  async function openSceneInBook(row,body){

    if(active===row)return;
    active=row;
    try{
      if(trainerIds.includes(row.id)){
        const frameHost=document.createElement('div');
        body.classList.add('stereo-section-view');
        body.append(frameHost,sectionNavigation(row));
        body=frameHost;
      }
      if(row.kind==='fact'||row.kind==='model'){renderFact(row,body);return;}
      if(row.kind==='constructor'){
        originalCtor=$('mainCtor');
        marker=document.createComment('Место конструктора сечений');
        originalCtor.before(marker);
        body.append(originalCtor);
        originalCtor.hidden=false;
        const mount=originalCtor.firstElementChild;
        mount.querySelector('.stereo-section-navigation')?.remove();
        mount.append(sectionNavigation(row));
        if(constructorPreset){ctLoad(constructorPreset);constructorPreset=null;}
        else requestAnimationFrame(()=>ctDraw());
        return;
      }
      const frame=document.createElement('iframe');
      frame.className='stereo-theory-frame';
      frame.title=row.title;
      frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-downloads');
      frame.setAttribute('allow','fullscreen');
      if(row.kind==='coordinates')frame.classList.add('stereo-coordinates-frame');
      if(row.kind!=="coordinates"&&row.kind!=="source"&&typeof loadTextbook14==="function"){
        authored=await loadTextbook14();
        if(active!==row||!body.isConnected)return;
      }
      const source=getSource(row);
      frame.srcdoc=sourceDocument(source,row);
      body.append(frame);
    }catch(error){
      body.textContent=error.message;
      console.error(error);
    }
  }

  function closeBook(){
    stopScene();
    if(standalone&&parent!==window)parent.postMessage({type:'stereo-theory-close'},location.origin);
    else {root.hidden=true;root.querySelector('[data-theory-scene-host]')?.replaceChildren();}
  }

  function showChapter(chapter,desired){
    stopScene();
    selected=chapter;
    root.dataset.chapter=chapter;
    const rows=chapterRows(chapter);
    const preferred=desired||lastFactByChapter.get(chapter);
    const row=rows.find(item=>item.id===preferred&&matches(item.id))||
      (preferred==='section-constructor'&&chapter==='S'&&!matches(preferred)?cards.get(trainerIds.find(matches)):null)||
      (chapter==='S'&&trainerIds.includes(preferred)&&matches(preferred)?cards.get(preferred):null)||
      (chapter==='S'&&rows[0]?.id==='section-constructor'&&!matches('section-constructor')?cards.get(trainerIds.find(matches)):rows[0]);
    if(row)lastFactByChapter.set(chapter,row.id);
    const nav=root.querySelector('nav');
    for(const group of nav.querySelectorAll('details')){
      const isChapter=group.dataset.theoryChapter===chapter;
      group.open=isChapter;
      const list=group.querySelector('.stereo-theory-facts');
      list.replaceChildren();
      group.hidden=!chapterRows(group.dataset.theoryChapter).length;
      if(!isChapter)continue;
      for(const entry of rows){
        const button=document.createElement('button');
        button.type='button';button.textContent=entry.title;
        button.dataset.theoryFact=entry.id;
        if(entry===row||entry.id==='section-constructor'&&trainerIds.includes(row?.id))button.setAttribute('aria-current','page');
        button.addEventListener('click',()=>showChapter(chapter,entry.id));
        list.append(button);
      }
    }
    const navScroll=nav.scrollTop;
    const selectedButton=nav.querySelector('[aria-current=page]');
    if(selectedButton){
      const bounds=nav.getBoundingClientRect();
      const position=selectedButton.getBoundingClientRect();
      if(position.bottom>bounds.bottom)nav.scrollTop=navScroll+position.bottom-bounds.bottom+8;
      if(position.top<bounds.top)nav.scrollTop=navScroll+position.top-bounds.top-8;
    }
    const content=root.querySelector('.stereo-theory-content');
    content.replaceChildren();content.scrollTop=0;
    if(!row){content.textContent='По выбранным отметкам сцен нет.';return;}
    const article=document.createElement('article');
    article.className='stereo-theory-scene';article.dataset.theoryScene=row.id;
    const intro=document.createElement('header');
    const title=document.createElement('h2');title.textContent=row.title;
    const note=document.createElement('div');note.className='stereo-theory-fact';
    const correction=row.fact&&corrections[row.fact.id];
    const statement=row.model?row.statement:(correction?.[0]||row.statement||row.fact?.st);
    note.innerHTML=statement||'';
    note.hidden=!statement;
    intro.append(title,note,flagControls(row));
    const toolbar=document.createElement('div');
    toolbar.className='stereo-theory-controls stereo-theory-explain';
    const proof=document.createElement('details');
    const heading=document.createElement('summary');heading.textContent='Подробнее';
    const explanation=document.createElement('div');
    const steps=row.proof?[{do:row.proof}]:correction?[{do:correction[1]}]:(row.fact?.steps||[]);
    for(const step of steps){
      const p=document.createElement('p');
      p.innerHTML=[step.do||step.t,step.res,step.eq?'\\('+step.eq+'\\)':''].filter(Boolean).join(' ');
      explanation.append(p);
    }
    proof.hidden=!steps.length;proof.append(heading,explanation);toolbar.append(proof);
    if(row.voice&&['perpTres','perpDihedral','hackDist','tent','o:ptPlaneT','o:clonesT','o:skewT','sectionTrainer','section-constructor','tent-volume'].includes(row.id)){
      const button=document.createElement('button');
      button.type='button';button.textContent='Озвучить';button.setAttribute('aria-pressed','false');
      button.addEventListener('click',()=>{
        if(button.getAttribute('aria-pressed')==='true'){stop();return;}
        stop();spokenEnd=speak(row.voice,button);
      });
      toolbar.append(button);
    }
    const connections={
      'cylinder-prism':['prism-body','cone-body','sphere-body'],
      'cone-body':['cylinder-prism','sphere-body'],
      'sphere-body':['sphere-in-cube','cylinder-prism'],
    };
    for(const id of connections[row.id]||[]){
      const button=document.createElement('button');button.type='button';
      button.textContent=cards.get(id).title;
      button.addEventListener('click',()=>open({scene:id}));
      toolbar.append(button);
    }
    const help=document.createElement('details');
    help.className='stereo-theory-help';
    help.innerHTML='<summary aria-label="Управление сценой">?</summary><p>Потяните за свободное место, чтобы повернуть интерактивный чертёж. Колесо изменяет масштаб там, где он предусмотрен. Цветные точки с ручкой можно перемещать в сценах с построениями.</p>';
    toolbar.append(help);
    intro.append(toolbar);
    const scene=document.createElement('div');scene.dataset.theorySceneHost='';
    article.append(intro,scene);
    content.append(article);
    openSceneInBook(row,scene);
    const frame=scene.querySelector('iframe');
    if(frame&&(!statement||!steps.length)){
      frame.addEventListener('load',()=>{
        const doc=frame.contentDocument;
        if(!doc||active!==row)return;
        if(!statement){
          const caption=doc.querySelector('#caption .fact-main,.caption .fact-main,.fact-main,#caption,#sceneDesc,.caption');
          const copy=caption?.cloneNode(true);
          copy?.querySelectorAll('details,button,.fact-kind,.fact-more').forEach(element=>element.remove());
          const label=copy?.textContent.trim();
          if(label&&label!==row.title){note.textContent=label;note.hidden=false;}
        }
        if(!steps.length){
          const text=doc.querySelector('.fact-more')?.textContent.trim();
          if(text){explanation.textContent=text;proof.hidden=false;}
        }
      });
    }
    typeset([intro]);
  }

  let theme='dark';
  try{theme=bookStorage?.getItem('ege14-theory-theme')||'dark';}catch{}
  function applyTheme(){
    root.dataset.theme=theme;
    if(standalone)document.documentElement.dataset.theme=theme;
    root.querySelector('[data-theory-theme]').textContent=theme==='dark'?'Светлая тема':'Тёмная тема';
  }

  function open(request={}){
    const id=resolve(request.scene);
    const preset=typeof request.scene==='string'&&request.scene.startsWith('k:')?KP[request.scene.slice(2)]:null;
    if(preset)constructorPreset=preset;
    const chapter=cards.get(id)?.chapter||selected||'T';
    if(!standalone&&parent!==window){
      parent.postMessage({type:'native-stereo-theory',scene:preset?request.scene:id||''},location.origin);
      return;
    }
    if(!root){
      root=document.createElement('section');
      root.id='stereoTheory14';
      root.innerHTML='<header class="stereo-theory-bar"><strong>Теория стереометрии</strong><button type="button" data-theory-theme></button><button type="button" data-theory-close>К задаче</button></header>'+
        '<nav class="stereo-theory-navigation" aria-label="Разделы учебника"></nav>'+
        '<div class="stereo-theory-content" tabindex="-1"></div>';
      root.querySelector('[data-theory-close]').addEventListener('click',closeBook);
      if(standalone&&parent===window)root.querySelector('[data-theory-close]').hidden=true;
      root.querySelector('[data-theory-theme]').addEventListener('click',()=>{
        theme=theme==='dark'?'light':'dark';
        try{bookStorage?.setItem('ege14-theory-theme',theme);}catch{}
        applyTheme();
        const frame=root.querySelector('.stereo-theory-frame');
        if(frame&&active&&active.kind!=='coordinates'){
          try{frame.srcdoc=sourceDocument(getSource(active),active);}catch(error){console.error(error);}
        }
      });
      const nav=root.querySelector('nav');
      nav.append(filterControls());
      for(const [key,title] of chapterOrder){
        if(!knownBlocks[key].length)continue;
        const group=document.createElement('details');group.dataset.theoryChapter=key;
        const heading=document.createElement('summary');heading.textContent=title;
        const list=document.createElement('div');list.className='stereo-theory-facts';
        heading.addEventListener('click',event=>{
          event.preventDefault();
          if(key===selected){group.open=!group.open;return;}
          showChapter(key);
        });
        group.append(heading,list);nav.append(group);
      }
      document.body.append(root);
      applyTheme();
    }
    root.hidden=false;
    showChapter(chapter,id);
  }

  addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!root||root.hidden)return;
    event.preventDefault();
    closeBook();
  });
  addEventListener('message',event=>{
    const frame=root?.querySelector('.stereo-theory-frame');
    if(frame&&event.source===frame.contentWindow&&event.origin===location.origin&&event.data?.type==='stereo-theory-escape')closeBook();
  });

  window.StereoTheory14={open,resolve};
  if(standalone){
    document.documentElement.classList.add('stereo-theory-only');
    open({scene:params.get('scene')||''});
  }else{
    document.addEventListener('click',event=>{
      const chip=event.target.closest?.('[data-scene]');
      if(!chip||view!=='tasks'||(!resolve(chip.dataset.scene)&&!chip.closest('.stereo-task-theory')))return;
      event.preventDefault();event.stopImmediatePropagation();
      open({scene:chip.dataset.scene});
    },true);
  }
  addEventListener('pagehide',stop);
})();
