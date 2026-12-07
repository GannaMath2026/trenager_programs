const fs=require('node:fs');
const path=require('node:path');
const reg=require('./functions/registry.json');
const originals=path.join(__dirname,'Исходные тренажёры');
const dest=path.join(__dirname,'dist','native');
const transientStorage=`if(new URLSearchParams(location.search).get("ephemeral")==="1"){
  const values=new Map();
  const storage={
    get length(){return values.size;},key:index=>[...values.keys()][index]??null,
    getItem:key=>values.get(String(key))??null,setItem:(key,value)=>values.set(String(key),String(value)),
    removeItem:key=>values.delete(String(key)),clear:()=>values.clear()
  };
  Object.defineProperty(window,"localStorage",{value:storage});
  Object.defineProperty(window,"sessionStorage",{value:storage});
}`;
fs.mkdirSync(dest,{recursive:true});
for(const app of reg.filter(a=>a.file)){
  let html=fs.readFileSync(path.join(originals,app.file),'utf8');
  const head='<script>window.__noLogin=true;window.__nativeScope="ege-part1-native-'+app.num+':"+(new URLSearchParams(location.search).get("profile")||"guest").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,80);'+transientStorage+'</script>';
  html=html.replace(/<head\b[^>]*>/i,tag=>tag+head);
  html=html.replace(/\b(const|let) KEY=([\x22\x27])[^\x22\x27]+\2;/,(_all,type)=>type+' KEY=window.__nativeScope;');
  if(app.num===1) html=html.replace(/'ege1_planimetry_v1'/g,'window.__nativeScope');
  html=html.replace(/^(const EMBED\s*=\s*)(\{[^\r\n]*\}|null);/m,'$1null;');
  html=html.replace(/(<script\b[^>]*\bid=["']app-state["'][^>]*>)[\s\S]*?(<\/script>)/i,'$1{"list":[],"data":{}}$2');
  html=html.replace(/if\(state\.dataset\.copy\)KEY='ege5\.snapshot\.'\+state\.dataset\.copy;/,'');
  html=html.replace(/^(\s*const SOURCE_ROSTER\s*=\s*)\[[^\r\n]*\];/m,'$1[];');
  html=html.replace('if(!DB.list.length)setTimeout(stuModal,300)','if(!window.__noLogin&&!DB.list.length)setTimeout(stuModal,300)');
  html=html.replace(/(<script\b[^>]*\bid=["']embedded-state["'][^>]*>)[\s\S]*?(<\/script>)/i,'$1{}$2');
  html=html.replace(/const storageKey = "ege7-calculations-v1:" \+ \(seed\?\.key \|\| "main"\);/,'const storageKey = window.__nativeScope;');
  const end=html.lastIndexOf('</body>');
  if(end<0) throw new Error('В исходнике нет конца страницы: '+app.file);
  const bridge='<link rel="stylesheet" href="../native-focus.css"><script src="../native-bridge.js" data-num="'+app.num+'"></script>\n';
  fs.writeFileSync(path.join(dest,app.num+'.html'),html.slice(0,end)+bridge+html.slice(end));
}
