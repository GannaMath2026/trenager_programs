const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');
const {browserModel}=require('./build.cjs');
const registry=require('./functions/registry.json');
async function writeFigures(output){
  const folder=path.join(output,'figures');
  await fs.mkdir(folder,{recursive:true});
  await Promise.all(registry.filter(app=>app.file).map(async app=>{
    const bank=JSON.parse(await fs.readFile(path.join(__dirname,'functions','banks',app.num+'.json'),'utf8'));
    const figures={};
    for(const task of bank){
      const variants=Object.entries(task.variants).filter(([,variant])=>variant.figure);
      if(variants.length)figures[task.id]=Object.fromEntries(variants.map(([id,variant])=>[id,variant.figure]));
    }
    await fs.writeFile(path.join(folder,app.num+'.json'),JSON.stringify(figures));
  }));
}
const publicFiles=['app.js','api.js','pages-data.js','calendar.js','registry.js',
  'style.css','task-figures.css','report.js','math-config.js','mathjax.js','native-bridge.js','native-focus.css'];

async function writePages(source,output,manifest) {
  if(manifest.version!==1||!manifest.pupils||Array.isArray(manifest.pupils)||typeof manifest.pupils!=='object'||
    !Object.entries(manifest.pupils).every(([key,entry])=>/^[0-9a-f]{64}$/.test(key)&&entry&&
      /^[A-Za-z0-9+/]{16}$/.test(entry.iv)&&/^[A-Za-z0-9+/]+={0,2}$/.test(entry.data))){
    throw new Error('Не удалось проверить файл назначений.');
  }
  const [sourceIndex,api]=await Promise.all([
    fs.readFile(path.join(source,'index.html'),'utf8'),
    fs.readFile(path.join(source,'api.js')),
  ]);
  const isOge=path.basename(source)==='oge';
  const apiVersion=createHash('sha256').update(api).digest('hex').slice(0,12);
  const modeIndex=isOge?sourceIndex.replace('src="../mathjax.js"','src="mathjax.js"')
    .replace('src="../informatics/oge/condition-ink.js"','src="informatics-trainers/condition-ink.js"'):sourceIndex;
  const index=modeIndex.replace('<html lang="ru">','<html lang="ru" data-cabinet-mode="pages">')
    .replaceAll(' data-local-sections','')
    .replace('<script defer id="cabinet-mode" src="firebase-config.js"></script>','<script>window.EGE_PAGES = true;</script>')
    .replace('src="api.js"','src="api.js?v='+apiVersion+'"');
  await fs.mkdir(output,{recursive:true});
  await Promise.all([
    ...publicFiles.map(name=>fs.copyFile(path.join(isOge&&name==='mathjax.js'?path.dirname(source):source,name),path.join(output,name))),
    ...(isOge?[fs.cp(path.join(path.dirname(source),'informatics','oge'),path.join(output,'informatics-trainers'),{recursive:true})]:[]),
    ...(!isOge?['cabinet-home.js','cabinet-sections.js','cabinet-sections.css'].map(name=>fs.copyFile(path.join(source,name),path.join(output,name))):[]),
    ...(!isOge?[fs.cp(path.join(source,'informatics','ege'),path.join(output,'informatics','ege'),{recursive:true}),
      ...['index.html','catalog.js'].map(name=>fs.mkdir(path.join(output,'informatics'),{recursive:true}).then(()=>fs.copyFile(path.join(source,'informatics',name),path.join(output,'informatics',name))))]:[]),
    ...(isOge?['informatics-bank.js','drawings.js','lessons.js','speech-oge.js','story-board.css','apartment-plan.js','probability-tools.js','graph11.js'].map(name=>fs.copyFile(path.join(source,name),path.join(output,name))):[]),
    fs.cp(path.join(source,'native'),path.join(output,'native'),{recursive:true}),
    fs.writeFile(path.join(output,'index.html'),index,'utf8'),
    path.basename(source)==='oge'?fs.copyFile(path.join(source,'platform-demo.js'),path.join(output,'platform-demo.js')):fs.writeFile(path.join(output,'platform-demo.js'),browserModel({includeCardFigures:false}),'utf8'),
    fs.writeFile(path.join(output,'.nojekyll'),''),
    path.basename(source)==='oge'?Promise.resolve():writeFigures(output),
  ]);
  if(!isOge)await fs.copyFile(path.join(source,'start-subject.js'),path.join(output,'start-subject.js'));
  else await fs.cp(path.join(source,'lessons'),path.join(output,'lessons'),{recursive:true});
  require('./lazy-assets.cjs').generate(output,isOge);
  if(!isOge){
    const files=await fs.readdir(path.join(source,'lazy'));
    for(const file of files.filter(name=>/^answers-\d+\.json$/.test(name))){
      await fs.copyFile(path.join(source,'lazy',file),path.join(output,'lazy',file));
    }
  }
  const oldMode=path.join(output,'firebase-config.js');
  try{
    if((await fs.readFile(oldMode,'utf8')).trim()==='window.EGE_PAGES = true;')await fs.rm(oldMode);
  }catch(error){if(error.code!=='ENOENT')throw error;}
  const filename=path.join(output,'assignments.json');
  const tmp=path.join(output,'.assignments-'+randomUUID()+'.tmp');
  try{
    await fs.writeFile(tmp,JSON.stringify(manifest),'utf8');
    await fs.rename(tmp,filename);
  }finally{await fs.rm(tmp,{force:true});}
}

module.exports={writePages};
