const fs=require('node:fs');
const path=require('node:path');
const root=__dirname;
const read=(...parts)=>fs.readFileSync(path.join(root,...parts),'utf8');
const readSource=()=>read('functions','model.template.cjs');
const readRegistry=()=>JSON.parse(read('functions','registry.json'));

function browserModel({includeCardFigures=true}={}) {
  const registry=readRegistry();
  const banks=Object.fromEntries(registry.filter(a=>a.file).map(a=>[a.num,JSON.parse(read('functions','banks',a.num+'.json'))]));
  const serialize=includeCardFigures?null:function(key,value){return key==='figure'&&!this.json?undefined:value;};
  return readSource().replace("require('./registry.json')",()=>JSON.stringify(registry))
    .replace('__BANK_DATA__',()=>JSON.stringify(banks,serialize));
}

if(require.main===module){
  const source=readSource();
  fs.writeFileSync(path.join(root,'functions','model.cjs'),source.replace('__BANK_DATA__',()=> "Object.fromEntries(registry.filter(a=>a.file).map(a=>[a.num,require('./banks/'+a.num+'.json')]))"));
  fs.writeFileSync(path.join(root,'dist','platform-demo.js'),browserModel());
  require('./lazy-assets.cjs').generate(path.join(root,'dist'));
  const util=source.slice(source.indexOf('const zoned ='),source.indexOf('function itemFor('));
  const browser=util.slice(0,util.indexOf('function profile(')).replace(/const bank =[^\n]*\nconst task =[^\n]*\n/,'');
  fs.writeFileSync(path.join(root,'dist','calendar.js'),'(() => {\n'+browser+'\nwindow.PlatformCalendar={week,dateInput,fmtDate,status,count,evaluate};\n})();');
  const registry=readRegistry();
  console.log(registry.filter(a=>a.file).length+' applications; '+registry.reduce((n,a)=>n+a.count,0)+' tasks');
}

module.exports={browserModel};
