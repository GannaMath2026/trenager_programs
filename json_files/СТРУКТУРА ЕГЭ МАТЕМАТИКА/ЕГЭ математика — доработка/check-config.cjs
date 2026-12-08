const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const box={window:{}};
const file=path.join(__dirname,'dist','firebase-config.js');
vm.runInNewContext(fs.readFileSync(file,'utf8'),box,{filename:file,timeout:500});
const {firebase,region}=box.window.EGE_FIREBASE||{};
const fields=['apiKey','authDomain','projectId','appId'];
if(!firebase||fields.some(key=>typeof firebase[key]!=='string'||!firebase[key].trim())){
  process.stderr.write('Заполните публичную конфигурацию в dist/firebase-config.js: '+fields.join(', ')+'.\n');
  process.exitCode=1;
}else if(!process.argv[2]||process.argv[2]!==firebase.projectId){
  process.stderr.write('Укажите тот же projectId, что записан в конфиге.\n');
  process.exitCode=1;
}else if(region!=='europe-west1'){
  process.stderr.write('Регион клиента должен совпасть с регионом функции part1: europe-west1.\n');
  process.exitCode=1;
}else{
  process.stdout.write('Параметры Web SDK заполнены. Проект и регион согласованы.\n');
}
