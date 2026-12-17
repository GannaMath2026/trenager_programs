const additions = require('./equations13.cjs');
const bank = require('./banks/13.json');

function replace(html,before,after) {
  if (!html.includes(before)) throw new Error('В источнике № 13 не найдено: '+before.slice(0,90));
  return html.replace(before,()=>after);
}

module.exports=function updateEquations13(html) {
  const seedPattern=/^const SEED=(.+?);const ACC=/m;
  const seed=JSON.parse(html.match(seedPattern)[1]);
  const cards=new Map(bank.map(task=>[task.id,task]));
  const native=new Map(seed.tasks.map(task=>[task.id,task]));
  const support=new Map(additions.map(task=>[task.id,task]));
  seed.tasks=[...seed.tasks,...additions.filter(task=>!native.has(task.id))].map(task=>{
    const card=cards.get(task.id);
    if(!card)return task;
    const representative=native.get(card.supersededBy);
    return {
      ...(representative||task),
      id:task.id,
      title:task.title,
      ...(support.has(task.id)?{paper:support.get(task.id).paper}:{}),
      source:card.source,
      cabinetSources:['ФИПИ','Реальный ЕГЭ','Ященко','Разное'].filter(label=>card.source.split(' · ').includes(label)),
      supersededBy:card.supersededBy,
      sourceReferences:representative?.sourceReferences||task.sourceReferences||[],
    };
  });
  html=html.replace(seedPattern,()=>'const SEED='+JSON.stringify(seed).replace(/</g,'\\u003c')+';const ACC=');
  html=replace(html,"SEEDV='9'","SEEDV='13-20261217'");
  html=replace(html,"source:o.source||'Разное',links:","source:o.source||'Разное',cabinetSources:o.cabinetSources,supersededBy:o.supersededBy,links:");
  html=replace(html,"[['ФИПИ','ФИПИ'],['Ященко','Ященко'],['Разное','Разное']]",
    "[['ФИПИ','ФИПИ'],['Реальный ЕГЭ','Реальный ЕГЭ'],['Ященко','Ященко'],['Разное','Разное']]");
  html=replace(html,
    "return Object.keys(filters).every(k=>k===skip||!filters[k].length||filters[k].includes(v[k]))",
    "return !t.supersededBy&&Object.keys(filters).every(k=>k===skip||!filters[k].length||(k==='source'?(t.cabinetSources||[t.source]).some(source=>filters.source.includes(source)):filters[k].includes(v[k])))");
  html=replace(html,
    "matchesFilter(t,k)&&filterValue(t,k)===v",
    "matchesFilter(t,k)&&(k==='source'?(t.cabinetSources||[t.source]).includes(v):filterValue(t,k)===v)");
  html=replace(html,
    "label: interval && !data.domain ? 'x' + paperSubscript(index + 1)",
    "label: interval && !data.domain ? (data.variable||'x') + paperSubscript(index + 1)");
  html=replace(html,
    "${examMarks(cur)}<span class=\"tag\">${esc(secName(cur.sec))}</span></div>",
    "${equationSourceTags(cur)}${examMarks(cur)}<span class=\"tag\">${esc(secName(cur.sec))}</span></div>");
  html=replace(html,
    "    ${canOpen ? '<button class=\"pri\" id=\"paperOpen\"",
    "    ${cur.paper?.hints?.length ? '<button id=\"equationTheory\" aria-expanded=\"false\" aria-controls=\"equationTheoryPanel\">Теория</button> ' : ''}\n    ${canOpen ? '<button class=\"pri\" id=\"paperOpen\"");
  html=replace(html,
    "    </article><div id=\"paperPanel\" hidden></div>`;\n  $('paperOpen')?.addEventListener('click', fullShow);",
    "    </article><div id=\"equationTheoryPanel\" hidden></div><div id=\"paperPanel\" hidden></div>`;\n  $('equationTheory')?.addEventListener('click',openEquationTheory);\n  $('paperOpen')?.addEventListener('click', fullShow);");
  html=replace(html,"\nfullShow = function() {", '\n'+theory+'\nfullShow = function() {');
  return html;
};

const theory = `function equationSourceTags(task) {
  return (task.cabinetSources||[]).filter(label=>label!=='Разное'&&(label!=='Реальный ЕГЭ'||!task.exam.length))
    .map(label=>'<span class="tag">'+esc(label)+'</span>').join('');
}
function openEquationTheory() {
  const panel=$('equationTheoryPanel');
  const button=$('equationTheory');
  panel.hidden=!panel.hidden;
  button.setAttribute('aria-expanded',String(!panel.hidden));
  if(panel.hidden||panel.firstElementChild)return;
  const paper=cur.paper;
  panel.innerHTML='<section class="card paper-solution noanim" aria-label="Теория">'+
    '<div class="bar"><button id="equationNextHint">Показать подсказку</button></div><ol id="equationHints"></ol>'+
    '<details id="equationScene"><summary>Сцена решения</summary>'+
    '<div class="bar" role="group" aria-label="Этап сцены">'+
    '<button data-equation-stage="a" aria-pressed="true">а) Решение уравнения</button>'+
    '<button data-equation-stage="b" aria-pressed="false">б) Отбор корней</button>'+
    '</div><div id="equationSceneBody"></div></details></section>';
  let hint=0;
  const hintButton=$('equationNextHint');
  hintButton.addEventListener('click',()=>{
    const list=$('equationHints');
    list.insertAdjacentHTML('beforeend','<li>'+nl2(paper.hints[hint++])+'</li>');
    hintButton.disabled=hint===paper.hints.length;
    hintButton.textContent=hintButton.disabled?'Все подсказки показаны':'Следующая подсказка';
    tx(list.lastElementChild);
  });
  const scene=$('equationScene');
  const body=$('equationSceneBody');
  let stage='a';
  function renderScene() {
    if(!scene.open||body.dataset.stage===stage)return;
    const figure=stage==='b'&&paper.circle?paperCircle(paper.circle):'';
    const rows=paperRows(paper[stage],true);
    body.dataset.stage=stage;
    body.innerHTML=(stage==='b'&&paper.sceneLabel?'<p>'+nl2(paper.sceneLabel)+'</p>':'')+(figure?paperSpread(figure,rows):rows);
    tx(body);
  }
  scene.addEventListener('toggle',renderScene);
  for(const control of scene.querySelectorAll('[data-equation-stage]')){
    control.addEventListener('click',()=>{
      stage=control.dataset.equationStage;
      for(const option of scene.querySelectorAll('[data-equation-stage]'))option.setAttribute('aria-pressed',String(option===control));
      renderScene();
    });
  }
}`;

