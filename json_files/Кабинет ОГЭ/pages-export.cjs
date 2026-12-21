'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash,createCipheriv,randomBytes,randomUUID}=require('node:crypto');
const keys=require('./it1-keys.json');
const files=['app.js','bank24.json','cabinet.css','cabinet-oge.css','draw24.js','it1-bridge.js','it1-catalog.json',
  'it1-trainer.js','it1.html','it2.html','it3.html','it-cabinet.css','it-cabinet.js','it2-catalog.json','it3-catalog.json','math-config.js','mathjax.js','oge.css','pages-client.js','proof24.js','report.js','speech24.js','style.css'];

async function writePages(source,output,state) {
  const pupils={};
  for(const student of Object.values(state.students)){
    const secret=student.access?.pages;
    if(!secret)continue;
    const key=createHash('sha256').update('oge-pages-key:'+secret).digest();
    const id=createHash('sha256').update('oge-pages-id:'+secret).digest('hex');
    const iv=randomBytes(12);
    const cipher=createCipheriv('aes-256-gcm',key,iv);
    const snapshot={id:student.id,name:student.name,group:student.group,homework:student.homework.filter(work=>!work.archived)};
    const bytes=Buffer.concat([cipher.update(JSON.stringify(snapshot),'utf8'),cipher.final(),cipher.getAuthTag()]);
    pupils[id]={iv:iv.toString('base64'),data:bytes.toString('base64')};
  }
  const index=(await fs.readFile(path.join(source,'index.html'),'utf8'))
    .replace('<script defer src="app.js"></script>','<script defer src="pages-client.js"></script>\n  <script defer src="app.js"></script>');
  await fs.mkdir(output,{recursive:true});
  await Promise.all([...files.map(name=>fs.copyFile(path.join(source,name),path.join(output,name))),
    fs.writeFile(path.join(output,'index.html'),index),
    fs.writeFile(path.join(output,'it1-keys.json'),JSON.stringify(keys)),
    fs.writeFile(path.join(output,'.nojekyll'),'')]);
  const temp=path.join(output,'.assignments-'+randomUUID()+'.tmp');
  try{
    await fs.writeFile(temp,JSON.stringify({version:1,pupils}));
    await fs.rename(temp,path.join(output,'assignments.json'));
  }finally{await fs.rm(temp,{force:true});}
}
module.exports={writePages};
